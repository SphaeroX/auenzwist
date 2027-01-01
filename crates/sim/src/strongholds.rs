//! What the art of fortification adds to walls: masons who mend by themselves, the portcullis
//! and the moat. `docs/research/Task_18-research.md`, section 5.2.
//!
//! A moat slows everybody down, but ladders and rams do not get across. So whoever carries one
//! sees the land with the water as an obstacle (`Sim::look_as`). Without a finished moat there
//! are no such views.

use crate::data::{
    CASTLE_SIZE, Goods, LONGEST_LINE, MAX_SLOPE_PER_TILE, Reason, SECOND, STONE, Spot, WOOD,
};
use crate::field::Fields;
use crate::lines::{LinePlan, refund_of_finished, unpack_tile};
use crate::map::{Terrain, gate_row};
use crate::math::{Point, UNIT};
use crate::movement::Crowd;
use crate::path::NEIGHBOURS;
use crate::research::Advance;
use crate::siege::{Gear, GearKind};
use crate::sim::{Sim, Soldier};
use crate::store::{Damaged, Reader, Stored, stored};
use crate::walls::{GateMode, MEND_PER_GOOD, Piece, WallPart};

/// Masons work once in so many steps, on so many pieces.
const MASONS_EVERY: i32 = 10 * SECOND;
const MASONS_PIECES: usize = 3;
/// Nobody mends with an enemy this near.
const MASONS_FEAR: i32 = 14 * UNIT;
/// So much of a good stays in the store for other work.
const MASONS_RESERVE: i32 = 20;
/// A portcullis is wound up again for so long after it was dropped.
pub const GATE_REST: i32 = 20 * SECOND;
/// Tiles to which whoever stands below a portcullis gets out of the way.
const GATE_ROOM: usize = 3;
/// `LineKind` belongs to matches without research as well, so a moat goes by this number.
pub const MOAT_LINE: i32 = 3;
const MOAT_COST: Goods = [4, 0, 0, 0, 0];
const MOAT_TICKS: i32 = 2 * SECOND;
/// Tiles between a moat and the wall it belongs to, at most.
const MOAT_REACH: i32 = 2;
/// Tiles that stay dry before each gate.
const DRIVEWAY: i32 = 3;
/// Between the crown of a wall and `BUCKETS` in `path.rs`, with the way over a corner.
pub(crate) const MOAT_WALK: u8 = 22;

/// A portcullis that cannot be dropped again yet.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct GateRest {
    pub piece: i32,
    /// First step in which it falls again.
    pub until: i32,
    /// Enemies who stood below it.
    pub thrown: i32,
}

stored!(GateRest {
    piece,
    until,
    thrown
});

/// Dug with one order and of use as a whole.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Moat {
    pub id: i32,
    pub owner: usize,
    pub tiles: Vec<u32>,
    /// Step of the order.
    pub begun: i32,
}

stored!(Moat {
    id,
    owner,
    tiles,
    begun
});

impl Moat {
    pub fn build_ticks(&self) -> i32 {
        MOAT_TICKS * self.tiles.len() as i32
    }

    pub fn is_finished(&self, tick: i32) -> bool {
        tick - self.begun >= self.build_ticks()
    }

    pub(crate) fn cost(&self) -> Goods {
        MOAT_COST.map(|amount| amount * self.tiles.len() as i32)
    }
}

/// Masons need no memory of their own.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Strongholds {
    /// By piece.
    pub rests: Vec<GateRest>,
    /// By id.
    pub moats: Vec<Moat>,
}

stored!(Strongholds { rests, moats });

impl Strongholds {
    /// Begins the block, which no other part of the research begins with.
    const BLOCK: i32 = -4;

    pub(crate) fn write_block(&self, out: &mut Vec<i32>) {
        if *self != Self::default() {
            out.push(Self::BLOCK);
            self.write(out);
        }
    }

    pub(crate) fn read_block(input: &mut Reader) -> Result<Self, Damaged> {
        if input.next() != Some(Self::BLOCK) {
            return Ok(Self::default());
        }
        input.word()?;
        let strongholds = Self::read(input)?;
        // There is only one way to write nothing.
        (strongholds != Self::default())
            .then_some(strongholds)
            .ok_or(Damaged)
    }
}

/// What a portcullis would do to those below it.
struct Drop {
    at: usize,
    /// Everybody with his new place, enemies not hurt yet.
    soldiers: Vec<Soldier>,
    hurt: Vec<usize>,
    workers: Vec<(usize, Point)>,
    gear: Vec<(usize, Point)>,
}

impl Sim {
    fn strongholds(&self) -> Option<&Strongholds> {
        self.research.as_ref().map(|research| &research.strongholds)
    }

    pub(crate) fn moats(&self) -> &[Moat] {
        self.strongholds()
            .map_or(&[], |strongholds| &strongholds.moats)
    }

    fn rests(&self) -> &[GateRest] {
        self.strongholds()
            .map_or(&[], |strongholds| &strongholds.rests)
    }

    // ---- Masons ----

    pub(crate) fn step_masons(&mut self) {
        if self.tick % MASONS_EVERY != 0 {
            return;
        }
        for player in 0..2 {
            if !self.has(player, Advance::MasonsLodge) {
                continue;
            }
            let share = |piece: &Piece| (i64::from(piece.hp), i64::from(piece.part.data().hp));
            let pieces = self.walls.pieces.iter();
            let mut damaged: Vec<&Piece> = pieces
                .filter(|piece| piece.owner == player && piece.is_damaged())
                .collect();
            damaged.sort_by(|one, other| {
                let ((a, whole), (b, other_whole)) = (share(one), share(other));
                (a * other_whole)
                    .cmp(&(b * whole))
                    .then(one.id.cmp(&other.id))
            });
            let ids: Vec<i32> = damaged.into_iter().map(|piece| piece.id).collect();
            let mut mended = 0;
            for id in ids {
                if mended < MASONS_PIECES && self.can_masons_mend(id).is_ok() {
                    self.mend_by(id, MEND_PER_GOOD);
                    mended += 1;
                }
            }
        }
    }

    /// Why masons leave a damaged piece as it is.
    fn can_masons_mend(&self, id: i32) -> Result<(), Reason> {
        let piece = self.piece(id).ok_or(Reason::UnknownTarget)?;
        let center = self.walks[0].center(piece.tile as usize);
        let mut men = self.soldiers.iter();
        if men.any(|man| {
            man.owner != piece.owner && man.hp > 0 && man.pos.within(center, MASONS_FEAR)
        }) {
            return Err(Reason::EnemyNear);
        }
        let good = if piece.part.is_stone() { STONE } else { WOOD };
        if self.players[piece.owner].goods[good] <= MASONS_RESERVE {
            return Err(Reason::NotEnoughGoods);
        }
        Ok(())
    }

    // ---- Portcullis ----

    pub(crate) fn drop_gate(&mut self, player: usize, id: i32) -> Result<(), Reason> {
        let Drop {
            at,
            soldiers,
            hurt,
            workers,
            gear,
        } = self.plan_drop(player, id)?;
        // Out of the way first, or they would stand on the gate instead of below it.
        self.soldiers = soldiers;
        let thrown = hurt.len() as i32;
        for man in hurt {
            self.fall(man);
        }
        let tile = self.walls.pieces[at].tile as usize;
        for squad in 0..self.squads.len() {
            let state = &self.squads[squad];
            let stands_there = self.walks[0].tile_of(state.anchor) == Some(tile);
            if stands_there && !self.is_on_top(squad) {
                let place = self.nearest_member(squad, state.anchor);
                let state = &mut self.squads[squad];
                if state.target == state.anchor {
                    state.target = place;
                }
                state.anchor = place;
            }
        }
        for (number, place) in gear {
            self.walls.craft.gear[number].pos = place;
            self.walls.craft_revision += 1;
        }
        for (worker, place) in workers {
            self.workers[worker].pos = place;
        }
        let piece = &mut self.walls.pieces[at];
        (piece.mode, piece.state) = (GateMode::Shut, GateMode::Shut);
        self.walls.revision += 1;
        self.walls.forget_places();
        let until = self.tick + GATE_REST;
        if let Some(research) = &mut self.research {
            let rests = &mut research.strongholds.rests;
            rests.push(GateRest {
                piece: id,
                until,
                thrown,
            });
            rests.sort_unstable_by_key(|rest| rest.piece);
        }
        self.ways_changed();
        let side = self.side;
        for worker in 0..self.workers.len() {
            let state = &self.workers[worker];
            if state.route[state.step..].contains(&(tile as u32)) {
                self.look(state.owner);
                self.find_new_route(worker);
            }
        }
        self.side = side;
        Ok(())
    }

    /// Everything the order would do, or why nothing happens at all.
    fn plan_drop(&self, player: usize, id: i32) -> Result<Drop, Reason> {
        let pieces = &self.walls.pieces;
        let at = pieces
            .binary_search_by_key(&id, |piece| piece.id)
            .map_err(|_| Reason::UnknownTarget)?;
        let piece = &pieces[at];
        if piece.owner != player {
            return Err(Reason::NotYours);
        }
        let is_shut = (piece.mode, piece.state) == (GateMode::Shut, GateMode::Shut);
        if !piece.is_up || !piece.part.is_gate() || self.is_postern(id) || is_shut {
            return Err(Reason::UnknownTarget);
        }
        if self.rests().iter().any(|rest| rest.piece == id) {
            return Err(Reason::NotReady);
        }
        let tile = piece.tile as usize;
        let is_below = |pos: Point| self.walks[0].tile_of(pos) == Some(tile);
        let men: Vec<usize> = (0..self.soldiers.len())
            .filter(|&at| {
                let man = &self.soldiers[at];
                is_below(man.pos) && !self.walls.is_up(man.id)
            })
            .collect();
        let hurt: Vec<usize> = men
            .iter()
            .copied()
            .filter(|&at| self.soldiers[at].owner != player)
            .collect();
        if !hurt.is_empty() {
            self.needs_war()?;
        }
        let mut drop = Drop {
            at,
            soldiers: Vec::new(),
            hurt,
            workers: Vec::new(),
            gear: Vec::new(),
        };
        let (inside, outside) = self.sides_of_gate(piece);
        let room = |owner: usize| {
            let start = if owner == player { inside } else { outside };
            self.room_beside_gate(owner, tile, start)
        };
        let rooms = [room(0), room(1)];
        // One after the other: whoever has a new place takes it up.
        let mut soldiers = self.soldiers.clone();
        let mut crowd = Crowd::new(self.map.size, &soldiers);
        for &at in &men {
            crowd.remove(at, soldiers[at].pos);
        }
        for &at in &men {
            let (owner, pos) = (soldiers[at].owner, soldiers[at].pos);
            let corners = [(0, 0), (-256, -256), (256, -256), (-256, 256), (256, 256)];
            let mut places: Vec<Point> = rooms[owner]
                .iter()
                .flat_map(|&tile| {
                    let middle = self.walks[0].center(tile);
                    corners.map(|(x, y)| Point::new(middle.x + x, middle.y + y))
                })
                .collect();
            places.sort_by_key(|place| place.dist2(pos));
            let is_free = |place: &Point| {
                crowd.has_room(&soldiers, *place, None, |other| {
                    !self.walls.is_up(other.id) && !is_below(other.pos)
                })
            };
            let place = places.into_iter().find(is_free).ok_or(Reason::Blocked)?;
            soldiers[at].pos = place;
            soldiers[at].blocked = 0;
            crowd.insert(at, place);
        }
        drop.soldiers = soldiers;
        let nearest = |owner: usize| {
            let tile = rooms[owner].first().ok_or(Reason::Blocked)?;
            Ok(self.walks[0].center(*tile))
        };
        for (at, worker) in self.workers.iter().enumerate() {
            if is_below(worker.pos) {
                drop.workers.push((at, nearest(worker.owner)?));
            }
        }
        for (at, gear) in self.walls.craft.gear.iter().enumerate() {
            let is_above = || {
                self.squad_index(gear.squad)
                    .is_some_and(|squad| self.is_on_top(squad))
            };
            if is_below(gear.pos) && !(gear.kind == GearKind::Shelter && is_above()) {
                drop.gear.push((at, nearest(gear.owner)?));
            }
        }
        Ok(drop)
    }

    /// The tiles before and behind a gate: towards the castle of its owner, and away from it.
    fn sides_of_gate(&self, gate: &Piece) -> (Option<usize>, Option<usize>) {
        let home = self.castle_center(gate.owner);
        let [one, other] = self.way_through(gate);
        let way = |tile: Option<usize>| {
            tile.map_or(i64::MAX, |tile| self.walks[0].center(tile).dist2(home))
        };
        if way(one) <= way(other) {
            (one, other)
        } else {
            (other, one)
        }
    }

    /// The neighbours one walks to through a gate. Its wall goes on beside it.
    fn way_through(&self, gate: &Piece) -> [Option<usize>; 2] {
        let (x, y) = self.walks[0].place_of(gate.tile as usize);
        let [south, east, north, west] = [0, 1, 2, 3]
            .map(|way: usize| self.walks[0].index(x + NEIGHBOURS[way].0, y + NEIGHBOURS[way].1));
        let walls = |tiles: [Option<usize>; 2]| {
            let mut count = 0;
            for tile in tiles.into_iter().flatten() {
                let wall = self.walls.on(tile);
                count += i32::from(wall.is_some_and(|piece| piece.part != WallPart::Outwall));
            }
            count
        };
        if walls([north, south]) > walls([east, west]) {
            [west, east]
        } else {
            [north, south]
        }
    }

    /// Free ground on one side of a gate, nearest first. It never leads through the gate.
    fn room_beside_gate(&self, owner: usize, gate: usize, start: Option<usize>) -> Vec<usize> {
        let walk = self.view(owner);
        let is_free =
            |tile: usize| tile != gate && walk[tile] > 0 && !walk.is_crown_at(walk.center(tile));
        let mut found: Vec<(usize, usize)> = Vec::new();
        found.extend(start.filter(|&tile| is_free(tile)).map(|tile| (1, tile)));
        let mut next = 0;
        while let Some(&(depth, tile)) = found.get(next) {
            next += 1;
            if depth == GATE_ROOM {
                continue;
            }
            let (x, y) = walk.place_of(tile);
            for (dx, dy) in &NEIGHBOURS[..4] {
                if let Some(near) = walk.index(x + dx, y + dy).filter(|&near| is_free(near))
                    && !found.iter().any(|&(_, known)| known == near)
                {
                    found.push((depth + 1, near));
                }
            }
        }
        found.into_iter().map(|(_, tile)| tile).collect()
    }

    // ---- Moat: laying it out ----

    /// What the order would do and cost, the same as for other lines.
    pub(crate) fn plan_moat(&self, player: usize, from: i32, to: i32) -> LinePlan {
        let refused = |reason| LinePlan::refused(reason, self.map.size);
        if self.research.is_none() {
            return refused(Reason::UnknownTarget);
        }
        if !self.has(player, Advance::Moat) {
            return refused(Reason::NotResearched);
        }
        self.plan_course(
            player,
            (unpack_tile(from), unpack_tile(to)),
            true,
            &MOAT_COST,
            |x, y| self.look_at_moat(player, x, y),
        )
    }

    pub(crate) fn look_at_moat(&self, player: usize, x: i32, y: i32) -> Result<Spot, Reason> {
        let tile = (y * self.map.size + x) as usize;
        if self.has_building_on(x, y) || self.is_on_market(x, y, 1) {
            return Err(Reason::Blocked);
        }
        if let Some(moat) = self.moat_on(tile) {
            return if moat.owner == player {
                Ok(Spot::Paved)
            } else {
                Err(Reason::Blocked)
            };
        }
        if let Some(piece) = self.walls.on(tile) {
            let is_own_gate = piece.owner == player && piece.part.is_gate();
            return if is_own_gate {
                Ok(Spot::Crossing)
            } else {
                Err(Reason::Blocked)
            };
        }
        match self.map.terrain[tile] {
            Terrain::Water | Terrain::Ford | Terrain::Bridge => return Err(Reason::NotOnWater),
            Terrain::Stone | Terrain::Iron => return Err(Reason::Blocked),
            Terrain::Grass | Terrain::Forest => {}
        }
        // The line goes on beyond a way, only the way itself stays dry.
        if self.is_paved(tile as u32) || self.is_driveway(tile, true) {
            return Ok(Spot::Crossing);
        }
        if self.map.slope(x, y, 1) > MAX_SLOPE_PER_TILE {
            return Err(Reason::TooSteep);
        }
        let is_near = |piece: &Piece| {
            let (px, py) = self.walks[0].place_of(piece.tile as usize);
            piece.owner == player && (px - x).abs().max((py - y).abs()) <= MOAT_REACH
        };
        if !self.walls.pieces.iter().any(is_near) {
            return Err(Reason::NeedsOwnWall);
        }
        Ok(Spot::New)
    }

    /// Right before a gate of a castle or of a wall, on both sides of it. Gates that are only
    /// `coming` count when something is laid out.
    fn is_driveway(&self, tile: usize, coming: bool) -> bool {
        let size = self.map.size;
        let (x, y) = self.walks[0].place_of(tile);
        let is_at_castle = self.map.castles.iter().any(|&(cx, cy)| {
            let first = cy + CASTLE_SIZE;
            (first..first + DRIVEWAY).any(|row| gate_row(size, cx, row).contains(&tile))
        });
        is_at_castle
            || self.walls.pieces.iter().any(|piece| {
                let (gx, gy) = self.walks[0].place_of(piece.tile as usize);
                let (dx, dy) = ((x - gx).abs(), (y - gy).abs());
                let is_coming = coming && piece.becomes.is_some_and(WallPart::is_gate);
                let is_gate = piece.part.is_gate() || is_coming;
                is_gate && (dx == 0 || dy == 0) && dx + dy <= DRIVEWAY && {
                    let leads_sideways = self
                        .way_through(piece)
                        .into_iter()
                        .flatten()
                        .any(|next| self.walks[0].place_of(next).1 == gy);
                    if leads_sideways { dy == 0 } else { dx == 0 }
                }
            })
    }

    pub(crate) fn moat_on(&self, tile: usize) -> Option<&Moat> {
        let mut moats = self.moats().iter();
        moats.find(|moat| moat.tiles.contains(&(tile as u32)))
    }

    fn has_water(&self, tile: usize) -> bool {
        self.moat_on(tile)
            .is_some_and(|moat| moat.is_finished(self.tick))
    }

    pub(crate) fn build_moat(&mut self, player: usize, from: i32, to: i32) -> Result<(), Reason> {
        let plan = self.plan_line(player as i32, MOAT_LINE, from, to);
        if plan.reason != Reason::Ok {
            return Err(plan.reason);
        }
        let bill = self
            .bill(player, &plan.cost)
            .ok_or(Reason::NotEnoughGoods)?;
        let new = plan.tiles.iter().filter(|(_, spot)| *spot == Spot::New);
        let tiles: Vec<u32> = new.map(|&(tile, _)| tile).collect();
        self.clear_rubble(&tiles.iter().map(|&tile| tile as usize).collect::<Vec<_>>());
        let id = self.new_id();
        self.settle(player, &bill, &[id], &plan.cost);
        if let Some(research) = &mut self.research {
            research.strongholds.moats.push(Moat {
                id,
                owner: player,
                tiles,
                begun: self.tick,
            });
        }
        self.ways_changed();
        Ok(())
    }

    /// Filled up again. `None` if the id belongs to no moat.
    pub(crate) fn demolish_moat(&mut self, player: usize, id: i32) -> Option<Result<(), Reason>> {
        let at = self.moats().iter().position(|moat| moat.id == id)?;
        if self.moats()[at].owner != player {
            return Some(Err(Reason::NotYours));
        }
        let moat = self.research.as_mut()?.strongholds.moats.remove(at);
        let refund = if moat.is_finished(self.tick) {
            refund_of_finished(&moat.cost())
        } else {
            self.refund_of(id, &moat.cost())
        };
        self.receive(player, &refund);
        self.ways_changed();
        Some(Ok(()))
    }

    // ---- One step ----

    pub(crate) fn step_strongholds(&mut self) {
        let tick = self.tick;
        let Some(research) = &mut self.research else {
            return;
        };
        let Strongholds { rests, moats } = &mut research.strongholds;
        rests.retain(|rest| rest.until > tick);
        // The water comes in, but not over a device that stands there.
        let gear: Vec<u32> = self
            .walls
            .craft
            .gear
            .iter()
            .filter(|gear| is_stopped_by_water(gear))
            .filter_map(|gear| self.walks[0].tile_of(gear.pos))
            .map(|tile| tile as u32)
            .collect();
        let mut has_changed = false;
        for moat in moats {
            if tick - moat.begun == moat.build_ticks() {
                moat.tiles.retain(|tile| !gear.contains(tile));
                has_changed = true;
            }
        }
        if has_changed {
            self.ways_changed();
        }
    }

    /// Gates that are gone rest no longer, and water leaves what was built or opened since.
    pub(crate) fn tidy_strongholds(&mut self) {
        let Some(strongholds) = self.strongholds() else {
            return;
        };
        if *strongholds == Strongholds::default() {
            return;
        }
        let Strongholds {
            mut rests,
            mut moats,
        } = strongholds.clone();
        rests.retain(|rest| self.piece(rest.piece).is_some());
        for moat in &mut moats {
            if moat.is_finished(self.tick) {
                moat.tiles.retain(|&tile| {
                    let tile = tile as usize;
                    let (x, y) = self.walks[0].place_of(tile);
                    let is_covered = self.has_building_on(x, y)
                        || self
                            .walls
                            .pieces
                            .iter()
                            .any(|piece| piece.tile as usize == tile);
                    !is_covered && !self.is_driveway(tile, false)
                });
            }
        }
        moats.retain(|moat| !moat.tiles.is_empty());
        if let Some(research) = &mut self.research {
            research.strongholds = Strongholds { rests, moats };
        }
    }

    // ---- Views without a way through water ----

    /// Makes the views for ladders and rams from those of both sides, or drops them.
    pub(crate) fn show_moats(&mut self) {
        let tick = self.tick;
        let moats = self.moats().iter().filter(|moat| moat.is_finished(tick));
        let water: Vec<u32> = moats.flat_map(|moat| moat.tiles.iter().copied()).collect();
        if water.is_empty() {
            self.walks.truncate(2);
            self.fields.truncate(2);
            self.side %= 2;
            return;
        }
        for side in 0..2 {
            let mut dry = self.walks[side].clone();
            for &tile in &water {
                dry[tile as usize] = 0;
            }
            if self.walks.len() <= 2 + side {
                self.fields.push(Fields::new(&dry));
                self.walks.push(dry);
            } else {
                self.fields[2 + side].ways_changed(&dry);
                self.walks[2 + side] = dry;
            }
        }
    }

    /// The view of whoever moves a ladder or a ram of this player.
    pub(crate) fn dry_side(&self, player: usize) -> usize {
        let side = self.side_of(player);
        if self.walks.len() > 2 { side + 2 } else { side }
    }

    /// The view of a squad: that of its house, or the dry one with a device in its hands.
    pub(crate) fn side_for(&self, at: usize) -> usize {
        let squad = &self.squads[at];
        let side = self.side_of(squad.owner);
        if self.walks.len() <= 2 {
            return side;
        }
        // Whoever is still on his way to a device crosses the water.
        let mut gear = self.walls.craft.gear.iter();
        let carries = gear.any(|gear| {
            gear.squad == squad.id
                && gear.is_ready()
                && is_stopped_by_water(gear)
                && gear.is_in_hand(squad.anchor)
        });
        if carries { side + 2 } else { side }
    }

    pub(crate) fn look_as(&mut self, at: usize) {
        self.side = self.side_for(at);
    }

    /// Looks through the eyes of whoever moves this device.
    pub(crate) fn look_with(&mut self, gear: &Gear) {
        self.side = if is_stopped_by_water(gear) {
            self.dry_side(gear.owner)
        } else {
            self.side_of(gear.owner)
        };
    }

    /// Whether a ladder or ram gets from a point to a tile without crossing water.
    pub(crate) fn is_dry_way(&self, player: usize, from: Point, tile: usize) -> bool {
        if self.walks.len() <= 2 {
            return true;
        }
        let ground = &self.fields[self.dry_side(player)].ground;
        let isle = ground.isle(ground.place(0, tile));
        let from = self.walks[0].tile_of(from);
        isle != 0
            && from.is_some_and(|from| {
                !self.has_water(from) && ground.isles_from(ground.place(0, from)).contains(&isle)
            })
    }

    /// Whether only water keeps a squad with a device from a point.
    pub(crate) fn is_beyond_water(&self, at: usize, to: Point) -> bool {
        if self.side < 2 {
            return false;
        }
        let owner = self.squads[at].owner;
        let (Some(from), Some(tile)) = (
            self.walks[0].tile_of(self.squads[at].anchor),
            self.walks[0].tile_of(to),
        ) else {
            return false;
        };
        let gets_there = |side: usize| {
            let ground = &self.fields[side].ground;
            let isle = ground.isle(ground.place(0, tile));
            isle != 0 && ground.isles_from(ground.place(0, from)).contains(&isle)
        };
        gets_there(self.side_of(owner)) && !gets_there(self.side)
    }

    /// Whether a device can be set up on this tile, as far as water is concerned.
    pub(crate) fn may_stand_dry(&self, kind: GearKind, tile: usize) -> Result<(), Reason> {
        if !self.has_water(tile) {
            Ok(())
        } else if matches!(kind, GearKind::Ladder | GearKind::Ram) {
            Err(Reason::MoatStopsGear)
        } else {
            Err(Reason::NoRoomForGear)
        }
    }

    // ---- For saves and the display ----

    pub(crate) fn are_strongholds_sound(&self, strongholds: &Strongholds) -> bool {
        let Strongholds { rests, moats } = strongholds;
        let is_rest_sound = |rest: &GateRest| {
            let latest = i64::from(self.tick) + i64::from(GATE_REST);
            let is_own_gate = self.piece(rest.piece).is_some_and(|piece| {
                piece.is_up
                    && piece.part.is_gate()
                    && !self.is_postern(piece.id)
                    && self.has(piece.owner, Advance::Portcullis)
            });
            is_own_gate
                && rest.thrown >= 0
                && rest.until > self.tick
                && i64::from(rest.until) <= latest
        };
        let is_ground = |&tile: &u32| {
            let terrain = self.map.terrain.get(tile as usize);
            matches!(terrain, Some(Terrain::Grass | Terrain::Forest)) && {
                let size = self.map.size;
                let (x, y) = (tile as i32 % size, tile as i32 / size);
                let mut pieces = self.walls.pieces.iter();
                !self.has_building_on(x, y)
                    && !self.is_paved(tile)
                    && !self.walls.rubble.contains(&tile)
                    && !pieces.any(|piece| piece.tile == tile)
            }
        };
        let mut tiles: Vec<u32> = moats.iter().flat_map(|moat| &moat.tiles).copied().collect();
        let count = tiles.len();
        tiles.sort_unstable();
        tiles.dedup();
        tiles.len() == count
            && tiles.iter().all(is_ground)
            && rests.is_sorted_by(|a, b| a.piece < b.piece)
            && rests.iter().all(is_rest_sound)
            && moats.is_sorted_by(|a, b| a.id < b.id)
            && moats.iter().all(|moat| {
                (1..self.next_id).contains(&moat.id)
                    && moat.owner < 2
                    && self.has(moat.owner, Advance::Moat)
                    && (1..=LONGEST_LINE as usize).contains(&moat.tiles.len())
                    && (0..=self.tick).contains(&moat.begun)
                    && self.building_index(moat.id).is_none()
                    && self.piece(moat.id).is_none()
                    && !self.stretches.iter().any(|stretch| stretch.id == moat.id)
            })
    }

    /// For the display, `STRONGHOLDS` in `src/sim/protocol.ts`. Rest of a portcullis, wood and
    /// steps for a tile of a moat. Then for player 0 his gates with the steps they still rest and
    /// the answer to an order, and his damaged pieces with what keeps the masons from them.
    /// Then all moats. Last the hostile gates that rest, each with its steps, but only if there
    /// are any. Empty without research.
    pub fn stronghold_words(&self) -> Vec<i32> {
        if self.research.is_none() {
            return Vec::new();
        }
        let mut out = vec![GATE_REST, MOAT_COST[WOOD], MOAT_TICKS, self.map.size];
        let own = |advance: Advance, is_wanted: &dyn Fn(&Piece) -> bool| -> Vec<i32> {
            let pieces = self.walls.pieces.iter().filter(|piece| piece.owner == 0);
            pieces
                .filter(|piece| self.has(0, advance) && is_wanted(piece))
                .map(|piece| piece.id)
                .collect()
        };
        let gates = own(Advance::Portcullis, &|piece| {
            piece.is_up && piece.part.is_gate() && !self.is_postern(piece.id)
        });
        out.push(gates.len() as i32);
        for id in gates {
            let rest = self.rests().iter().find(|rest| rest.piece == id);
            let answer = self.plan_drop(0, id).err().unwrap_or(Reason::Ok);
            out.extend([
                id,
                rest.map_or(0, |rest| rest.until - self.tick),
                answer.id(),
                rest.map_or(0, |rest| rest.thrown),
            ]);
        }
        let damaged = own(Advance::MasonsLodge, &Piece::is_damaged);
        out.push(damaged.len() as i32);
        for id in damaged {
            let answer = self.can_masons_mend(id).err().unwrap_or(Reason::Ok);
            out.extend([id, answer.id()]);
        }
        out.push(self.moats().len() as i32);
        for moat in self.moats() {
            out.extend([
                moat.id,
                moat.owner as i32,
                moat.begun,
                moat.build_ticks(),
                moat.tiles.len() as i32,
            ]);
            out.extend(moat.tiles.iter().map(|tile| tile.cast_signed()));
        }
        let is_hostile = |rest: &&GateRest| {
            let mut pieces = self.walls.pieces.iter();
            pieces.any(|piece| piece.id == rest.piece && piece.owner != 0)
        };
        let hostile: Vec<&GateRest> = self.rests().iter().filter(is_hostile).collect();
        if !hostile.is_empty() {
            out.push(hostile.len() as i32);
            out.extend(hostile.iter().flat_map(|r| [r.piece, r.until - self.tick]));
        }
        out
    }
}

/// Shelters are light enough, and slings do not move.
fn is_stopped_by_water(gear: &Gear) -> bool {
    matches!(gear.kind, GearKind::Ladder | GearKind::Ram)
}
