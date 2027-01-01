//! What the art of fortification adds on its later steps: the outwall, hoardings, the outwork and
//! the garrison of the keep. `docs/research/Task_18-research.md`, section 5.2.

use crate::camp::{BUILD_REACH, ENEMY_GAP};
use crate::data::{
    Activity, DEMOLISH_REFUND_PERCENT, EventKind, FULL_MORALE, Formation, Goods, Kind,
    MAX_SLOPE_PER_TILE, Reason, SECOND, STONE, Spot, Troop, WOOD, command,
};
use crate::lines::{LinePlan, unpack_tile};
use crate::map::Terrain;
use crate::math::{Point, UNIT};
use crate::research::Advance;
use crate::siege::BURN;
use crate::sim::{Sim, Soldier};
use crate::store::{Damaged, Reader, Stored, stored};
use crate::trade_rights::Share;
use crate::walls::{Piece, WallPart};

/// `LineKind` belongs to matches without research as well, so an outwall goes by this number.
pub const OUTWALL_LINE: i32 = 4;
/// What the own people need to climb over it, as much as through a moat.
pub(crate) const OUTWALL_WALK: u8 = 22;
/// Tiles between an outwall and the wall it belongs to, at most.
const OUTWALL_REACH: i32 = 2;

const HOARDING_COST: Goods = [10, 0, 0, 0, 0];
const HOARDING_TICKS: i32 = 8 * SECOND;
/// From the middle of a piece: whoever stands this near is at its foot.
const FOOT: i32 = 3 * UNIT / 2;

const OUTWORK_COST: Goods = [30, 120, 0, 0, 0];
const OUTWORK_TICKS: i32 = 25 * SECOND;
/// Tiles along each side.
const OUTWORK_SIZE: i32 = 2;
const OUTWORK_PIECES: i32 = OUTWORK_SIZE * OUTWORK_SIZE;
/// To the middle of a market: nobody up there reaches who holds the right.
const MARKET_GAP: i32 = 14 * UNIT;
/// To the middle of the hostile castle.
const CASTLE_GAP: i32 = 20 * UNIT;

/// Men who make a garrison, at least.
const GARRISON_LEAST: usize = 4;
/// A squad this near to the gate of the castle moves in.
const GARRISON_REACH: i32 = 3 * UNIT;

/// A gallery of wood on a piece of a wall.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Hoarding {
    pub id: i32,
    pub piece: i32,
    /// Step in which it is finished.
    pub ready: i32,
    /// Step in which it has burned down, 0 if it does not burn.
    pub burns: i32,
}

stored!(Hoarding {
    id,
    piece,
    ready,
    burns
});

impl Hoarding {
    pub fn is_finished(&self, tick: i32) -> bool {
        self.ready <= tick
    }
}

/// Four pieces of a wall far from home that were built with one order.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Outwork {
    pub id: i32,
    pub owner: usize,
    /// `Piece::line` of its pieces.
    pub line: i32,
}

stored!(Outwork { id, owner, line });

/// A man of a garrison. Arms and pay go by his number.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Guard {
    pub id: i32,
    pub hp: i32,
}

stored!(Guard { id, hp });

/// A squad that left the field for the keep of its castle.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Garrison {
    pub owner: usize,
    /// Number of the squad, which it has again when it comes out.
    pub squad: i32,
    pub kind: Troop,
    pub formation: Formation,
    pub morale: i32,
    /// The first one is the next to be hit.
    pub men: Vec<Guard>,
}

stored!(Garrison {
    owner,
    squad,
    kind,
    formation,
    morale,
    men
});

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Bastions {
    /// By id.
    pub hoardings: Vec<Hoarding>,
    /// By id.
    pub outworks: Vec<Outwork>,
    /// By owner.
    pub garrisons: Vec<Garrison>,
}

stored!(Bastions {
    hoardings,
    outworks,
    garrisons
});

impl Bastions {
    /// Begins the block, which no other part of the research begins with.
    const BLOCK: i32 = -7;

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
        let bastions = Self::read(input)?;
        // There is only one way to write nothing.
        (bastions != Self::default())
            .then_some(bastions)
            .ok_or(Damaged)
    }
}

impl Sim {
    fn bastions(&self) -> Option<&Bastions> {
        self.research.as_ref().map(|research| &research.bastions)
    }

    fn bastions_mut(&mut self) -> Result<&mut Bastions, Reason> {
        let research = self.research.as_mut();
        research
            .map(|research| &mut research.bastions)
            .ok_or(Reason::UnknownTarget)
    }

    /// At the beginning of a step: what has burned down is gone, and an outwork without a squad
    /// beside it does not grow.
    pub(crate) fn step_bastions(&mut self) {
        let tick = self.tick;
        if self.bastions().is_none_or(|b| *b == Bastions::default()) {
            return;
        }
        if let Ok(bastions) = self.bastions_mut() {
            let has_burned = |one: &Hoarding| one.burns > 0 && one.burns <= tick;
            bastions.hoardings.retain(|one| !has_burned(one));
        }
        for outwork in self.outworks().to_vec() {
            if !self.has_builders(&outwork) {
                let sites = self.walls.pieces.iter_mut();
                for site in sites.filter(|p| p.line == outwork.line && !p.is_up && p.ready >= tick)
                {
                    site.ready += 1;
                }
            }
        }
    }

    /// Hoardings and outworks go with their pieces.
    pub(crate) fn tidy_bastions(&mut self) {
        let Some(bastions) = self.bastions() else {
            return;
        };
        if bastions.hoardings.is_empty() && bastions.outworks.is_empty() {
            return;
        }
        let (mut hoardings, mut outworks) = (bastions.hoardings.clone(), bastions.outworks.clone());
        hoardings.retain(|one| self.piece(one.piece).is_some());
        outworks.retain(|one| self.pieces_of(one.line).next().is_some());
        if let Ok(bastions) = self.bastions_mut() {
            (bastions.hoardings, bastions.outworks) = (hoardings, outworks);
        }
    }

    fn pieces_of(&self, line: i32) -> impl Iterator<Item = &Piece> {
        let pieces = self.walls.pieces.iter();
        pieces.filter(move |piece| piece.line == line)
    }

    /// Price of a hoarding or an outwork that is still being built under this id.
    pub(crate) fn unfinished_bastion(&self, id: i32) -> Option<Goods> {
        if let Some(one) = self.hoardings().iter().find(|one| one.id == id) {
            return (!one.is_finished(self.tick)).then_some(HOARDING_COST);
        }
        let outwork = self.outworks().iter().find(|one| one.id == id)?;
        let is_open = self.pieces_of(outwork.line).any(|piece| !piece.is_up);
        is_open.then_some(OUTWORK_COST)
    }

    pub(crate) fn owner_of_bastion(&self, id: i32) -> Option<usize> {
        let hoarding = self.hoardings().iter().find(|one| one.id == id);
        if let Some(piece) = hoarding.and_then(|one| self.piece(one.piece)) {
            return Some(piece.owner);
        }
        let outwork = self.outworks().iter().find(|one| one.id == id)?;
        Some(outwork.owner)
    }

    // ---- Hoardings ----

    fn hoardings(&self) -> &[Hoarding] {
        self.bastions().map_or(&[], |bastions| &bastions.hoardings)
    }

    /// Whether a finished hoarding hangs on a piece.
    pub(crate) fn is_hoarded(&self, piece: i32) -> bool {
        let mut all = self.hoardings().iter();
        all.any(|one| one.piece == piece && one.is_finished(self.tick))
    }

    /// The standing pieces of the stretch of a wall that have none yet.
    fn hoardings_for(&self, player: usize, piece: i32) -> Result<Vec<i32>, Reason> {
        self.allows_order(player, command::BUILD_HOARDING)?;
        let piece = self.piece(piece).ok_or(Reason::UnknownTarget)?;
        if piece.owner != player {
            return Err(Reason::NotYours);
        }
        if !piece.part.data().has_crown {
            return Err(Reason::NeedsStoneWall);
        }
        if !piece.is_up {
            return Err(Reason::NotFinished);
        }
        let all = self.hoardings();
        let bare = self.pieces_of(piece.line).filter(|piece| {
            let has_place = piece.owner == player && piece.is_up && piece.part.data().has_crown;
            has_place && !all.iter().any(|one| one.piece == piece.id)
        });
        let bare: Vec<i32> = bare.map(|piece| piece.id).collect();
        if bare.is_empty() {
            return Err(Reason::NothingToBuild);
        }
        Ok(bare)
    }

    pub(crate) fn may_hoard(&self, player: usize, piece: i32) -> Result<(), Reason> {
        let count = self.hoardings_for(player, piece)?.len() as i32;
        let cost = HOARDING_COST.map(|amount| amount * count);
        self.bill(player, &cost)
            .map(|_| ())
            .ok_or(Reason::NotEnoughGoods)
    }

    pub(crate) fn order_hoardings(&mut self, player: usize, piece: i32) -> Result<(), Reason> {
        let pieces = self.hoardings_for(player, piece)?;
        let cost = HOARDING_COST.map(|amount| amount * pieces.len() as i32);
        let bill = self.bill(player, &cost).ok_or(Reason::NotEnoughGoods)?;
        let mut ids = Vec::with_capacity(pieces.len());
        for (at, piece) in pieces.into_iter().enumerate() {
            let id = self.new_id();
            ids.push(id);
            let ready = self.tick + HOARDING_TICKS * (at as i32 + 1);
            self.bastions_mut()?.hoardings.push(Hoarding {
                id,
                piece,
                ready,
                burns: 0,
            });
        }
        self.settle(player, &bill, &ids, &HOARDING_COST);
        Ok(())
    }

    /// Whether an arrow comes from a hoarding down on somebody at the foot of one. Against that
    /// neither a roof nor a raised shield helps.
    pub(crate) fn falls_from_hoarding(&self, owner: usize, from: Point, at: Point) -> bool {
        if self.hoardings().is_empty() {
            return false;
        }
        let shooter = self.piece_at(from);
        shooter.is_some_and(|piece| piece.owner == owner && self.is_hoarded(piece.id))
            && self.hoardings().iter().any(|one| {
                one.is_finished(self.tick)
                    && self.piece(one.piece).is_some_and(|piece| {
                        let middle = self.walks[0].center(piece.tile as usize);
                        piece.owner == owner && at.within(middle, FOOT)
                    })
            })
    }

    /// Pitch on a piece. Result: whether its hoarding caught fire just now.
    pub(crate) fn light_hoarding(&mut self, piece: i32) -> bool {
        let tick = self.tick;
        let Ok(bastions) = self.bastions_mut() else {
            return false;
        };
        let mut all = bastions.hoardings.iter_mut();
        let found = all.find(|one| one.piece == piece && one.is_finished(tick) && one.burns == 0);
        if let Some(one) = found {
            one.burns = tick + BURN;
            return true;
        }
        false
    }

    /// Middles of the pieces whose hoardings burn.
    pub(crate) fn burning_hoardings(&self) -> Vec<(i32, Point)> {
        let burning = self.hoardings().iter().filter(|one| one.burns > 0);
        burning
            .filter_map(|one| {
                let piece = self.piece(one.piece)?;
                Some((one.piece, self.walks[0].center(piece.tile as usize)))
            })
            .collect()
    }

    pub(crate) fn save_hoardings(&mut self, place: Point, reach: i32) {
        let near = self.burning_hoardings();
        let near: Vec<i32> = near
            .into_iter()
            .filter(|(_, at)| at.within(place, reach))
            .map(|(piece, _)| piece)
            .collect();
        if let Ok(bastions) = self.bastions_mut() {
            for one in &mut bastions.hoardings {
                if near.contains(&one.piece) {
                    one.burns = 0;
                }
            }
        }
    }

    /// What comes back for the hoardings on pieces that are torn down: all for those that are
    /// being built, and for the others what stood. Index as in `demolish_wall`.
    pub(crate) fn refund_of_hoardings(&mut self, pieces: &[Piece]) -> [Goods; 2] {
        let mut back = [[0; 5]; 2];
        for one in self.hoardings().to_vec() {
            if !pieces.iter().any(|piece| piece.id == one.piece) {
                continue;
            }
            let is_finished = one.is_finished(self.tick);
            let cost = if is_finished {
                HOARDING_COST
            } else {
                self.refund_of(one.id, &HOARDING_COST)
            };
            let sum = &mut back[usize::from(is_finished)];
            for (good, amount) in cost.iter().enumerate() {
                sum[good] += amount;
            }
        }
        back
    }

    // ---- Outwork ----

    fn outworks(&self) -> &[Outwork] {
        self.bastions().map_or(&[], |bastions| &bastions.outworks)
    }

    pub(crate) fn is_outwork(&self, line: i32) -> bool {
        self.outworks().iter().any(|one| one.line == line)
    }

    fn outwork_middle((x, y): (i32, i32)) -> Point {
        let half = OUTWORK_SIZE * UNIT / 2;
        Point::new(x * UNIT + half, y * UNIT + half)
    }

    /// Whether an own squad on foot stands beside it and is free to build.
    fn has_builders(&self, outwork: &Outwork) -> bool {
        // The pieces are laid row by row.
        let Some(first) = self.pieces_of(outwork.line).next() else {
            return false;
        };
        let middle = Self::outwork_middle(self.walks[0].place_of(first.tile as usize));
        (0..self.squads.len()).any(|at| {
            let squad = &self.squads[at];
            squad.owner == outwork.owner
                && squad.kind.is_on_foot()
                && !squad.flees
                && !squad.is_engaged
                && self.nearest_member(at, middle).within(middle, BUILD_REACH)
        })
    }

    /// Where a squad may build an outwork. For the preview as well as for the order.
    pub(crate) fn outwork_for(
        &self,
        player: usize,
        squad: i32,
        tile: i32,
    ) -> Result<Vec<u32>, Reason> {
        self.allows_order(player, command::BUILD_OUTWORK)?;
        let at = self.own_squad(player, squad)?;
        if !self.squads[at].kind.is_on_foot() {
            return Err(Reason::UnknownTarget);
        }
        if self.outworks().iter().any(|one| one.owner == player) {
            return Err(Reason::OnlyOne);
        }
        let (x, y) = unpack_tile(tile);
        let middle = Self::outwork_middle((x, y));
        let mut tiles = Vec::with_capacity(OUTWORK_PIECES as usize);
        for (x, y) in (y..y + OUTWORK_SIZE).flat_map(|y| (x..x + OUTWORK_SIZE).map(move |x| (x, y)))
        {
            let tile = self.walks[0].index(x, y).ok_or(Reason::OutsideMap)?;
            if self.look_at_ground(player, x, y)? != Spot::New {
                return Err(Reason::Blocked);
            }
            tiles.push(tile as u32);
        }
        if !self.nearest_member(at, middle).within(middle, BUILD_REACH) {
            return Err(Reason::TooFarAway);
        }
        let mut markets = self.map.markets.iter();
        if markets.any(|&(x, y)| middle.within(Point::tile_center(x, y), MARKET_GAP)) {
            return Err(Reason::TooNearMarket);
        }
        if middle.within(self.castle_center(1 - player), CASTLE_GAP) {
            return Err(Reason::TooNearFoe);
        }
        let mut men = self.soldiers.iter().filter(|man| man.owner != player);
        if men.any(|man| man.hp > 0 && man.pos.within(middle, ENEMY_GAP)) {
            return Err(Reason::EnemyNear);
        }
        let closed: Vec<usize> = tiles.iter().map(|&tile| tile as usize).collect();
        if (0..2).any(|side| self.cuts_off(side, &closed)) {
            return Err(Reason::Unreachable);
        }
        if self.bill(player, &OUTWORK_COST).is_none() {
            return Err(Reason::NotEnoughGoods);
        }
        Ok(tiles)
    }

    pub(crate) fn order_outwork(
        &mut self,
        player: usize,
        squad: i32,
        tile: i32,
    ) -> Result<(), Reason> {
        let tiles = self.outwork_for(player, squad, tile)?;
        let bill = self
            .bill(player, &OUTWORK_COST)
            .ok_or(Reason::NotEnoughGoods)?;
        self.clear_rubble(&tiles.iter().map(|&tile| tile as usize).collect::<Vec<_>>());
        let id = self.new_id();
        let pieces = self.lay_walls(player, WallPart::Wall, &tiles);
        let ready = self.tick + OUTWORK_TICKS;
        for piece in &mut self.walls.pieces {
            if pieces.contains(&piece.id) {
                piece.ready = ready;
            }
        }
        self.bastions_mut()?.outworks.push(Outwork {
            id,
            owner: player,
            line: pieces[0],
        });
        self.settle(player, &bill, &[id], &OUTWORK_COST);
        Ok(())
    }

    /// What comes back for an outwork that is torn down with these pieces.
    pub(crate) fn refund_of_outwork(&mut self, pieces: &[Piece]) -> Option<Goods> {
        let line = pieces.first()?.line;
        let id = self.outworks().iter().find(|one| one.line == line)?.id;
        let up = pieces.iter().filter(|piece| piece.is_up).count() as i32;
        let open = pieces.len() as i32 - up;
        let standing = OUTWORK_COST
            .map(|amount| amount * up * DEMOLISH_REFUND_PERCENT / (OUTWORK_PIECES * 100));
        if open == 0 {
            return Some(standing);
        }
        // A piece stays open while somebody stands in its place. It alone is paid back in full.
        let all = self.refund_of(id, &OUTWORK_COST);
        Some(std::array::from_fn(|good| {
            all[good] * open / OUTWORK_PIECES + standing[good]
        }))
    }

    /// The share of a hoarding or an outwork as the player finds it: under the id of a piece, and
    /// of an outwork only what its open pieces would give back.
    pub(crate) fn shown_share(&self, share: &Share) -> Share {
        if let Some(one) = self.hoardings().iter().find(|one| one.id == share.id) {
            return Share {
                id: one.piece,
                ..*share
            };
        }
        let Some(one) = self.outworks().iter().find(|one| one.id == share.id) else {
            return *share;
        };
        let open = self
            .pieces_of(one.line)
            .filter(|piece| !piece.is_up)
            .count() as i32;
        let part = |amount: i32| amount * open / OUTWORK_PIECES;
        // Rounded as in `refund_of_outwork`.
        let missing =
            |good: usize, by: i32| part(OUTWORK_COST[good]) - part(OUTWORK_COST[good] - by);
        Share {
            id: self
                .pieces_of(one.line)
                .next()
                .map_or(share.id, |piece| piece.id),
            wood: missing(WOOD, share.wood),
            stone: missing(STONE, share.stone),
            coins: part(share.coins),
        }
    }

    // ---- Keep ----

    fn garrisons(&self) -> &[Garrison] {
        self.bastions().map_or(&[], |bastions| &bastions.garrisons)
    }

    pub(crate) fn garrison(&self, player: usize) -> Option<&Garrison> {
        self.garrisons().iter().find(|one| one.owner == player)
    }

    /// Everybody who is in a keep, of both sides.
    pub(crate) fn guards(&self) -> impl Iterator<Item = (usize, &Guard)> {
        let all = self.garrisons().iter();
        all.flat_map(|one| one.men.iter().map(|man| (one.owner, man)))
    }

    /// Mercenaries can only be men who fight for pay.
    pub(crate) fn guards_of(&self, is_kind: impl Fn(Troop) -> bool) -> Vec<(i32, usize)> {
        let all = self.garrisons().iter().filter(|one| is_kind(one.kind));
        all.flat_map(|one| one.men.iter().map(|man| (man.id, one.owner)))
            .collect()
    }

    /// Whether a building is still there: a castle falls only with its garrison.
    pub(crate) fn still_stands(&self, building: &crate::sim::Building) -> bool {
        building.hp > 0
            || (building.kind == Kind::Castle && self.garrison(building.owner).is_some())
    }

    /// Harm for a castle as from a hostile weapon. For tests.
    pub fn hurt_castle(&mut self, player: usize, damage: i32) {
        if let Some(id) = self.castle(player).map(|castle| castle.id) {
            self.hurt_building(id, damage);
        }
    }

    /// Takes hit points from a building. What a castle has no points for falls on its garrison,
    /// one man after the other.
    pub(crate) fn harm_building(&mut self, at: usize, damage: i32) {
        let building = &self.buildings[at];
        let (owner, before, center) = (building.owner, building.hp, building.center());
        if building.kind != Kind::Castle || self.garrison(owner).is_none() {
            self.buildings[at].hp -= damage;
            return;
        }
        let hp = (before - damage).max(0);
        self.buildings[at].hp = hp;
        if before > 0 && hp == 0 {
            self.emit(EventKind::KeepHolds, owner, center, 0);
        }
        let mut left = damage - (before - hp);
        let mut fallen = Vec::new();
        let mut lost = None;
        if let Ok(bastions) = self.bastions_mut()
            && let Some(number) = bastions.garrisons.iter().position(|one| one.owner == owner)
        {
            let garrison = &mut bastions.garrisons[number];
            while left > 0
                && let Some(man) = garrison.men.first_mut()
            {
                let taken = left.min(man.hp);
                (man.hp, left) = (man.hp - taken, left - taken);
                if man.hp == 0 {
                    fallen.push(man.id);
                    garrison.men.remove(0);
                }
            }
            if garrison.men.is_empty() {
                lost = Some(garrison.kind);
                bastions.garrisons.remove(number);
            }
        }
        self.buildings[at].hp -= left;
        for id in &fallen {
            let is_hired = self.is_hired(*id);
            let tick = self.tick;
            let player = &mut self.players[owner];
            player.fallen += 1;
            if !is_hired {
                player.residents -= 1;
                player.last_loss = Some(tick);
            }
        }
        if !fallen.is_empty() {
            self.forget_hired();
        }
        if let Some(kind) = lost {
            self.emit(EventKind::SquadLost, owner, center, kind.id());
        }
    }

    /// Whether a squad may move in (1) or the garrison come out (0).
    pub(crate) fn garrison_for(
        &self,
        player: usize,
        squad: i32,
        goes_in: i32,
    ) -> Result<(), Reason> {
        self.allows_order(player, command::GARRISON)?;
        if goes_in == 0 {
            let garrison = self.garrison(player).filter(|one| one.squad == squad);
            let garrison = garrison.ok_or(Reason::UnknownTarget)?;
            if self.castle(player).is_none_or(|castle| castle.hp <= 0) {
                return Err(Reason::NotReady);
            }
            let (_, places) = self.muster(self.gate(player).threshold, garrison.men.len());
            if places.len() < garrison.men.len() {
                return Err(Reason::NoRoomForFormation);
            }
            return Ok(());
        }
        let at = self.own_squad(player, squad)?;
        if goes_in != 1 || !self.squads[at].kind.is_on_foot() {
            return Err(Reason::UnknownTarget);
        }
        if self.garrison(player).is_some() {
            return Err(Reason::OnlyOne);
        }
        if self.members(squad).len() < GARRISON_LEAST {
            return Err(Reason::TooFewMen);
        }
        if self.squads[at].refill.is_some() {
            return Err(Reason::SquadBusy);
        }
        let gate = self.gate(player).threshold;
        if !self.squad_center(at).within(gate, GARRISON_REACH) {
            return Err(Reason::NotNearCastle);
        }
        Ok(())
    }

    pub(crate) fn order_garrison(
        &mut self,
        player: usize,
        squad: i32,
        goes_in: i32,
    ) -> Result<(), Reason> {
        self.garrison_for(player, squad, goes_in)?;
        if goes_in == 0 {
            return self.leave_keep(player);
        }
        let at = self.own_squad(player, squad)?;
        let men = self.soldiers[self.members(squad)].iter();
        let men = men.map(|man| Guard {
            id: man.id,
            hp: man.hp,
        });
        let state = &self.squads[at];
        let garrison = Garrison {
            owner: player,
            squad,
            kind: state.kind,
            formation: state.formation,
            morale: state.morale,
            men: men.collect(),
        };
        let bastions = self.bastions_mut()?;
        bastions.garrisons.push(garrison);
        bastions.garrisons.sort_unstable_by_key(|one| one.owner);
        // Only now, or the mercenaries among them would be forgotten.
        self.remove_squad(at);
        Ok(())
    }

    /// The same squad with the same men stands before the gate again.
    fn leave_keep(&mut self, player: usize) -> Result<(), Reason> {
        let bastions = self.bastions_mut()?;
        let number = bastions.garrisons.iter().position(|o| o.owner == player);
        let garrison = bastions
            .garrisons
            .remove(number.ok_or(Reason::UnknownTarget)?);
        let gate = self.gate(player).threshold;
        let (anchor, places) = self.muster(gate, garrison.men.len());
        let facing = crate::math::heading(0, UNIT);
        let count = garrison.men.len();
        let start = self
            .soldiers
            .partition_point(|man| man.squad < garrison.squad);
        let men = garrison.men.iter().zip(places).enumerate();
        let men: Vec<Soldier> = men
            .map(|(at, (man, pos))| Soldier {
                id: man.id,
                squad: garrison.squad,
                owner: player,
                kind: garrison.kind,
                pos,
                heading: facing,
                hp: man.hp,
                activity: Activity::Stand,
                slot: count - 1 - at,
                cooldown: 0,
                blocked: 0,
            })
            .collect();
        self.soldiers.splice(start..start, men);
        self.add_squad(garrison.squad, player, garrison.kind, anchor, facing);
        // By number again: everybody is found by it.
        self.squads.sort_by_key(|squad| squad.id);
        if let Some(at) = self.squad_index(garrison.squad) {
            self.squads[at].formation = garrison.formation;
            self.squads[at].morale = garrison.morale;
            self.assign_slots(at);
        }
        Ok(())
    }

    // ---- Saves and display ----

    pub(crate) fn are_bastions_sound(&self, bastions: &Bastions) -> bool {
        let Bastions {
            hoardings,
            outworks,
            garrisons,
        } = bastions;
        let tick = i64::from(self.tick);
        let is_id = |id: i32| (1..self.next_id).contains(&id);
        let is_free = |id: i32| {
            is_id(id)
                && self.building_index(id).is_none()
                && self.piece(id).is_none()
                && !self.stretches.iter().any(|stretch| stretch.id == id)
        };
        let is_unique = |mut ids: Vec<i32>| {
            let count = ids.len();
            ids.sort_unstable();
            ids.dedup();
            ids.len() == count
        };
        let is_hoarding_sound = |one: &Hoarding| {
            let has_place = self.piece(one.piece).is_some_and(|piece| {
                piece.is_up
                    && piece.part.data().has_crown
                    && self.has(piece.owner, Advance::Hoardings)
            });
            let longest = i64::from(HOARDING_TICKS) * self.walls.pieces.len() as i64;
            let latest = tick + i64::from(BURN);
            is_free(one.id)
                && has_place
                && (0..=tick + longest.max(i64::from(HOARDING_TICKS)))
                    .contains(&i64::from(one.ready))
                && (one.burns == 0
                    || (one.is_finished(self.tick)
                        && (tick + 1..=latest).contains(&i64::from(one.burns))))
        };
        let is_outwork_sound = |one: &Outwork| {
            let mut pieces = self.pieces_of(one.line).peekable();
            is_free(one.id)
                && one.owner < 2
                && self.has(one.owner, Advance::Outwork)
                && pieces.peek().is_some()
                && pieces.all(|piece| {
                    let latest = tick + i64::from(OUTWORK_TICKS);
                    piece.owner == one.owner
                        && piece.part == WallPart::Wall
                        && i64::from(piece.ready) <= latest
                })
                && self.pieces_of(one.line).count() <= OUTWORK_PIECES as usize
        };
        let is_garrison_sound = |one: &Garrison| {
            let data = one.kind.data();
            one.owner < 2
                && self.has(one.owner, Advance::Keep)
                && one.kind.is_on_foot()
                && is_id(one.squad)
                && self.squad(one.squad).is_none()
                && (0..=FULL_MORALE).contains(&one.morale)
                && (1..=data.figures as usize).contains(&one.men.len())
                && one.men.iter().all(|man| {
                    is_id(man.id)
                        && (1..=data.hp).contains(&man.hp)
                        && !self.soldiers.iter().any(|other| other.id == man.id)
                })
        };
        hoardings.is_sorted_by(|a, b| a.id < b.id)
            && is_unique(hoardings.iter().map(|one| one.piece).collect())
            && hoardings.iter().all(is_hoarding_sound)
            && outworks.is_sorted_by(|a, b| a.id < b.id)
            && is_unique(outworks.iter().map(|one| one.owner as i32).collect())
            && outworks.iter().all(is_outwork_sound)
            && garrisons.is_sorted_by(|a, b| a.owner < b.owner)
            && garrisons.iter().all(is_garrison_sound)
            && is_unique(
                garrisons
                    .iter()
                    .flat_map(|one| one.men.iter().map(|man| man.id))
                    .collect(),
            )
    }

    /// For the display, `BASTIONS` in `src/sim/protocol.ts`. What an outwall costs and how it
    /// looks, then hoarding, outwork and keep. Then the hoardings, outworks and garrisons of both
    /// sides. Empty without research.
    pub fn bastion_words(&self) -> Vec<i32> {
        if self.research.is_none() {
            return Vec::new();
        }
        let outwall = WallPart::Outwall.data();
        let mut out = vec![
            outwall.cost[STONE],
            outwall.hp,
            outwall.build_ticks,
            outwall.height,
            HOARDING_COST[WOOD],
            HOARDING_TICKS,
            OUTWORK_COST[WOOD],
            OUTWORK_COST[STONE],
            OUTWORK_TICKS,
            GARRISON_LEAST as i32,
        ];
        out.push(self.hoardings().len() as i32);
        for one in self.hoardings() {
            out.extend([
                one.piece,
                (one.ready - self.tick).max(0),
                (one.burns - self.tick).max(0),
            ]);
        }
        out.push(self.outworks().len() as i32);
        for one in self.outworks() {
            let sites = self.pieces_of(one.line).filter(|piece| !piece.is_up);
            let left = sites.map(|piece| (piece.ready - self.tick).max(0)).max();
            out.extend([
                one.owner as i32,
                one.line,
                left.unwrap_or(-1),
                i32::from(self.has_builders(one)),
            ]);
        }
        out.push(self.garrisons().len() as i32);
        for one in self.garrisons() {
            let answer = if one.owner == 0 {
                self.garrison_for(0, one.squad, 0)
            } else {
                Err(Reason::NotYours)
            };
            out.extend([
                one.owner as i32,
                one.squad,
                one.kind.id(),
                one.men.len() as i32,
                one.men.iter().map(|man| man.hp).sum(),
                one.kind.data().hp,
                answer.err().unwrap_or(Reason::Ok).id(),
            ]);
        }
        out
    }

    // ---- Outwall ----

    /// What the order would do and cost, the same as for other lines. It shuts no own people out.
    pub(crate) fn plan_outwall(&self, player: usize, from: i32, to: i32) -> LinePlan {
        let refused = |reason| LinePlan::refused(reason, self.map.size);
        if self.research.is_none() {
            return refused(Reason::UnknownTarget);
        }
        if !self.has(player, Advance::Outwall) {
            return refused(Reason::NotResearched);
        }
        self.plan_course(
            player,
            (unpack_tile(from), unpack_tile(to)),
            true,
            &WallPart::Outwall.data().cost,
            |x, y| {
                let spot = self.look_at_ground(player, x, y)?;
                let is_near = |piece: &Piece| {
                    let (px, py) = self.walks[0].place_of(piece.tile as usize);
                    piece.owner == player
                        && piece.part.data().has_crown
                        && (px - x).abs().max((py - y).abs()) <= OUTWALL_REACH
                };
                if spot == Spot::New && !self.walls.pieces.iter().any(is_near) {
                    return Err(Reason::NeedsOwnWall);
                }
                Ok(spot)
            },
        )
    }

    /// Whether a piece of a wall can stand on a tile, however far from the own castle.
    fn look_at_ground(&self, player: usize, x: i32, y: i32) -> Result<Spot, Reason> {
        let tile = (y * self.map.size + x) as usize;
        let is_at_castle = (0..2).any(|owner| self.gate_tiles(owner).contains(&tile));
        if self.has_building_on(x, y)
            || self.moat_on(tile).is_some()
            || is_at_castle
            || self.is_on_market(x, y, 1)
        {
            return Err(Reason::Blocked);
        }
        if let Some(piece) = self.walls.on(tile) {
            return if piece.owner == player {
                Ok(Spot::Paved)
            } else {
                Err(Reason::Blocked)
            };
        }
        match self.map.terrain[tile] {
            Terrain::Water | Terrain::Ford | Terrain::Bridge => return Err(Reason::NotOnWater),
            Terrain::Stone | Terrain::Iron => return Err(Reason::Blocked),
            Terrain::Grass | Terrain::Forest => {}
        }
        if self.map.slope(x, y, 1) > MAX_SLOPE_PER_TILE {
            return Err(Reason::TooSteep);
        }
        Ok(Spot::New)
    }

    pub(crate) fn build_outwall(
        &mut self,
        player: usize,
        from: i32,
        to: i32,
    ) -> Result<(), Reason> {
        let plan = self.plan_line(player as i32, OUTWALL_LINE, from, to);
        if plan.reason != Reason::Ok {
            return Err(plan.reason);
        }
        let bill = self
            .bill(player, &plan.cost)
            .ok_or(Reason::NotEnoughGoods)?;
        let new = plan.tiles.iter().filter(|(_, spot)| *spot == Spot::New);
        let tiles: Vec<u32> = new.map(|&(tile, _)| tile).collect();
        self.clear_rubble(&tiles.iter().map(|&tile| tile as usize).collect::<Vec<_>>());
        let pieces = self.lay_walls(player, WallPart::Outwall, &tiles);
        self.settle(player, &bill, &pieces, &WallPart::Outwall.data().cost);
        Ok(())
    }
}
