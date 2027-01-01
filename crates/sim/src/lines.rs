//! What players lay out in a line from tile to tile: ways here, walls in `walls.rs`.
//!
//! A line is planned and built by the same function, so the preview never promises anything
//! else than what the order does.

use crate::bastions::OUTWALL_LINE;
use crate::data::{
    DEMOLISH_REFUND_PERCENT, Goods, LONGEST_LINE, LineKind, MAX_SLOPE_PER_TILE, Reason, Spot,
};
use crate::map::Terrain;
use crate::path::passable;
use crate::sim::Sim;
use crate::store::stored;
use crate::strongholds::MOAT_LINE;
use crate::walls::WallPart;

type Tile = (i32, i32);

/// A line that was laid out with one order. Every tile belongs to one stretch only.
#[derive(Clone, Debug)]
pub struct Stretch {
    pub id: i32,
    pub owner: usize,
    pub line: LineKind,
    /// Only those that were new and paid, in their order.
    pub tiles: Vec<u32>,
    /// Step of the order.
    pub begun: i32,
}

stored!(Stretch {
    id,
    owner,
    line,
    tiles,
    begun
});

impl Stretch {
    pub fn build_ticks(&self) -> i32 {
        self.line.data().build_ticks * self.tiles.len() as i32
    }

    /// Helps as a whole, not tile by tile.
    pub fn is_finished(&self, tick: i32) -> bool {
        tick - self.begun >= self.build_ticks()
    }
}

/// What an order for a line would do.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LinePlan {
    pub reason: Reason,
    /// Tiles per side of the land, to turn a tile into its place.
    pub size: i32,
    /// For the new tiles only, also if something is in the way.
    pub cost: Goods,
    /// The whole course from start to end. Empty if there is none.
    pub tiles: Vec<(u32, Spot)>,
    /// A wall that would cut own people or the castle off. That is a warning, not a ban.
    pub locks_in: bool,
}

/// What comes back for something that was in use.
pub(crate) fn refund_of_finished(cost: &Goods) -> Goods {
    cost.map(|amount| amount * DEMOLISH_REFUND_PERCENT / 100)
}

impl LinePlan {
    pub(crate) fn refused(reason: Reason, size: i32) -> Self {
        Self {
            reason,
            size,
            cost: [0; 5],
            tiles: Vec::new(),
            locks_in: false,
        }
    }

    /// Layout: `LINE_PLAN` in `src/sim/protocol.ts`.
    pub(crate) fn words(&self) -> Vec<i32> {
        let mut out = vec![self.reason.id()];
        out.extend(self.cost);
        out.push(self.size);
        out.push(self.tiles.len() as i32);
        for &(tile, spot) in &self.tiles {
            out.extend([tile.cast_signed(), spot.id()]);
        }
        out.push(i32::from(self.locks_in));
        out
    }
}

/// A tile as one operand of a command.
pub fn pack_tile((x, y): Tile) -> i32 {
    (x & 0xffff) | (y << 16)
}

pub(crate) fn unpack_tile(packed: i32) -> Tile {
    (packed & 0xffff, packed >> 16)
}

/// The straight line between two tiles, the same one from both ends.
pub(crate) fn straight(from: Tile, to: Tile) -> Vec<Tile> {
    let is_turned = to < from;
    let (start, end) = if is_turned { (to, from) } else { (from, to) };
    let (dx, dy) = (end.0 - start.0, end.1 - start.1);
    let steps = dx.abs().max(dy.abs());
    let along = |way: i32, step: i32| (2 * way * step + steps).div_euclid(2 * steps.max(1));
    let mut tiles: Vec<Tile> = (0..=steps)
        .map(|step| (start.0 + along(dx, step), start.1 + along(dy, step)))
        .collect();
    if is_turned {
        tiles.reverse();
    }
    tiles
}

impl Sim {
    /// What the order would do and cost, or why it would be refused. Changes nothing.
    pub fn plan_line(&self, player: i32, line: i32, from: i32, to: i32) -> LinePlan {
        if self.winner.is_some() {
            return LinePlan::refused(Reason::MatchOver, self.map.size);
        }
        let owner = usize::try_from(player).ok().filter(|player| *player < 2);
        if let (Some(player), MOAT_LINE) = (owner, line) {
            return self.plan_moat(player, from, to);
        }
        if let (Some(player), OUTWALL_LINE) = (owner, line) {
            return self.plan_outwall(player, from, to);
        }
        let (Some(player), Some(line)) = (owner, LineKind::from_id(line)) else {
            return LinePlan::refused(Reason::UnknownTarget, self.map.size);
        };
        let ends = (unpack_tile(from), unpack_tile(to));
        let (is_wall, cost) = (line != LineKind::Way, &line.data().cost);
        let mut plan = self.plan_course(player, ends, is_wall, cost, |x, y| {
            self.look_at(player, line, x, y)
        });
        let is_new = |&(tile, spot): &(u32, Spot)| (spot == Spot::New).then_some(tile as usize);
        plan.locks_in = is_wall
            && matches!(plan.reason, Reason::Ok | Reason::NotEnoughGoods)
            && self.cuts_off(
                player,
                &plan.tiles.iter().filter_map(is_new).collect::<Vec<_>>(),
            );
        plan
    }

    /// Any line, given what an order finds on a tile and what a new one costs. A `closed` one
    /// leaves no gap at its corners.
    pub(crate) fn plan_course(
        &self,
        player: usize,
        (from, to): (Tile, Tile),
        is_closed: bool,
        price: &Goods,
        look: impl Fn(i32, i32) -> Result<Spot, Reason>,
    ) -> LinePlan {
        if self.map.at(from.0, from.1).is_none() || self.map.at(to.0, to.1).is_none() {
            return LinePlan::refused(Reason::OutsideMap, self.map.size);
        }

        let mut troubles = Vec::new();
        let mut tiles = Vec::new();
        for (x, y) in self.course(is_closed, from, to) {
            let tile = y * self.map.size + x;
            let mut spot = look(x, y);
            if tiles.len() as i32 >= LONGEST_LINE {
                spot = spot.and(Err(Reason::LineTooLong));
            }
            troubles.extend(spot.err());
            tiles.push((tile.cast_unsigned(), spot.unwrap_or(Spot::Blocked)));
        }
        let new = tiles.iter().filter(|(_, spot)| *spot == Spot::New).count() as i32;
        let cost = price.map(|amount| amount * new);
        // The ground first, then reach and length, missing goods last.
        let reason = [
            Reason::Blocked,
            Reason::NotOnWater,
            Reason::TooSteep,
            Reason::TooFarFromCastle,
            Reason::NeedsOwnWall,
            Reason::LineTooLong,
        ]
        .into_iter()
        .find(|reason| troubles.contains(reason))
        .unwrap_or(if new == 0 {
            Reason::NothingToBuild
        } else if self.bill(player, &cost).is_some() {
            Reason::Ok
        } else {
            Reason::NotEnoughGoods
        });
        LinePlan {
            reason,
            size: self.map.size,
            cost,
            tiles,
            locks_in: false,
        }
    }

    /// The straight line. Nobody can walk past the corner of an obstacle, so there it takes one
    /// more tile. A wall takes one at every corner, or men would slip through.
    fn course(&self, is_closed: bool, from: Tile, to: Tile) -> Vec<Tile> {
        let straight = straight(from, to);
        let mut course = vec![from];
        for pair in straight.windows(2) {
            let (a, b) = (pair[0], pair[1]);
            // In the same order from both ends.
            let mut corners = [(a.0, b.1), (b.0, a.1)];
            corners.sort_unstable();
            let is_open = |&(x, y): &Tile| passable(&self.walks[0], x, y);
            let is_corner = a.0 != b.0 && a.1 != b.1;
            if is_corner && (is_closed || !corners.iter().all(is_open)) {
                course.push(corners.into_iter().find(is_open).unwrap_or(corners[0]));
            }
            course.push(b);
        }
        course
    }

    pub(crate) fn look_at(
        &self,
        player: usize,
        line: LineKind,
        x: i32,
        y: i32,
    ) -> Result<Spot, Reason> {
        let tile = (y * self.map.size + x) as usize;
        if self.has_building_on(x, y) || self.moat_on(tile).is_some() {
            return Err(Reason::Blocked);
        }
        let is_wall = line != LineKind::Way;
        // Right before the gate of a castle its carriers would stand in the wall.
        if is_wall && (0..2).any(|owner| self.gate_tiles(owner).contains(&tile)) {
            return Err(Reason::Blocked);
        }
        if is_wall && self.is_on_market(x, y, 1) {
            return Err(Reason::Blocked);
        }
        match self.wall_spot(player, line, tile) {
            Some(Spot::Blocked) => return Err(Reason::Blocked),
            Some(spot) => return Ok(spot),
            None => {}
        }
        match self.map.terrain[tile] {
            Terrain::Ford | Terrain::Bridge if is_wall => return Err(Reason::NotOnWater),
            Terrain::Water => return Err(Reason::NotOnWater),
            Terrain::Ford | Terrain::Bridge => return Ok(Spot::Crossing),
            _ if !is_wall && self.is_paved(tile as u32) => return Ok(Spot::Paved),
            Terrain::Stone | Terrain::Iron => return Err(Reason::Blocked),
            Terrain::Grass | Terrain::Forest => {}
        }
        if self.map.slope(x, y, 1) > MAX_SLOPE_PER_TILE {
            return Err(Reason::TooSteep);
        }
        if !self.is_in_reach(player, x, y, 1) {
            return Err(Reason::TooFarFromCastle);
        }
        Ok(Spot::New)
    }

    pub(crate) fn has_building_on(&self, x: i32, y: i32) -> bool {
        self.buildings.iter().any(|building| {
            let size = building.kind.data().size;
            (building.x..building.x + size).contains(&x)
                && (building.y..building.y + size).contains(&y)
        })
    }

    /// Trodden, laid out or being laid out, by whomever.
    pub(crate) fn is_paved(&self, tile: u32) -> bool {
        let trodden = self.trails.iter();
        let laid = self.stretches.iter().map(|stretch| &stretch.tiles);
        trodden.chain(laid).any(|tiles| tiles.contains(&tile))
    }

    pub(crate) fn build_line(
        &mut self,
        player: usize,
        line: i32,
        from: i32,
        to: i32,
    ) -> Result<(), Reason> {
        let plan = self.plan_line(player as i32, line, from, to);
        if plan.reason != Reason::Ok {
            return Err(plan.reason);
        }
        let line = LineKind::from_id(line).ok_or(Reason::UnknownTarget)?;
        let bill = self
            .bill(player, &plan.cost)
            .ok_or(Reason::NotEnoughGoods)?;
        let share = line.data().cost;
        let new = plan.tiles.into_iter().filter(|(_, s)| *s == Spot::New);
        let tiles: Vec<u32> = new.map(|(tile, _)| tile).collect();
        self.clear_rubble(&tiles.iter().map(|&tile| tile as usize).collect::<Vec<_>>());
        let part = match line {
            LineKind::Way => None,
            LineKind::Palisade => Some(WallPart::Palisade),
            LineKind::Wall => Some(WallPart::Wall),
        };
        if let Some(part) = part {
            let pieces = self.lay_walls(player, part, &tiles);
            self.settle(player, &bill, &pieces, &share);
            return Ok(());
        }
        let stretch = Stretch {
            id: self.new_id(),
            owner: player,
            line,
            tiles,
            begun: self.tick,
        };
        self.settle(player, &bill, &[stretch.id], &plan.cost);
        self.stretches.push(stretch);
        self.lines_revision += 1;
        self.ways_changed();
        Ok(())
    }

    /// `None` if the id belongs to no stretch.
    pub(crate) fn demolish_line(&mut self, player: usize, id: i32) -> Option<Result<(), Reason>> {
        let at = self.stretches.iter().position(|s| s.id == id)?;
        if self.stretches[at].owner != player {
            return Some(Err(Reason::NotYours));
        }
        let stretch = self.stretches.remove(at);
        let is_finished = stretch.is_finished(self.tick);
        let count = stretch.tiles.len() as i32;
        let cost = stretch.line.data().cost.map(|amount| amount * count);
        let refund = if is_finished {
            refund_of_finished(&cost)
        } else {
            self.refund_of(id, &cost)
        };
        self.receive(player, &refund);
        self.lines_revision += 1;
        if is_finished {
            self.ways_changed();
        }
        Some(Ok(()))
    }

    pub(crate) fn step_lines(&mut self) {
        let is_ready = |s: &Stretch| self.tick - s.begun == s.build_ticks();
        if self.stretches.iter().any(is_ready) {
            self.ways_changed();
        }
    }

    /// Only what `build_line` can have left behind.
    pub(crate) fn are_lines_sound(&self) -> bool {
        let mut taken: Vec<u32> = self.trails.iter().flatten().copied().collect();
        taken.sort_unstable();
        taken.dedup();
        let is_ground = |&tile: &u32| {
            let terrain = self.map.terrain.get(tile as usize);
            matches!(terrain, Some(Terrain::Grass | Terrain::Forest))
        };
        let laid = || self.stretches.iter().flat_map(|stretch| &stretch.tiles);
        let count = taken.len() + laid().count();
        taken.extend(laid());
        taken.sort_unstable();
        taken.dedup();
        taken.len() == count
            && laid().all(is_ground)
            && self.stretches.iter().all(|stretch| {
                stretch.owner < 2
                    && stretch.line == LineKind::Way
                    && (1..=LONGEST_LINE as usize).contains(&stretch.tiles.len())
                    && (0..=self.tick).contains(&stretch.begun)
                    && self.building_index(stretch.id).is_none()
            })
    }

    /// Rules of the lines, trodden ways and stretches. Layout: `WAYS` in `src/sim/protocol.ts`.
    pub(crate) fn lines_words(&self) -> Vec<i32> {
        let mut out = vec![self.map.size, LONGEST_LINE];
        out.extend(LineKind::Way.data().cost);
        out.push(self.trails.len() as i32);
        let push_tiles = |out: &mut Vec<i32>, tiles: &[u32]| {
            out.push(tiles.len() as i32);
            out.extend(tiles.iter().map(|tile| tile.cast_signed()));
        };
        for trail in &self.trails {
            push_tiles(&mut out, trail);
        }
        out.push(self.stretches.len() as i32);
        for stretch in &self.stretches {
            out.extend([
                stretch.id,
                stretch.owner as i32,
                stretch.line.id(),
                stretch.begun,
                stretch.build_ticks(),
            ]);
            push_tiles(&mut out, &stretch.tiles);
        }
        out
    }
}
