//! Palisades, stone walls, gates and towers: pieces of one tile each.
//!
//! A piece is no building. Stone pieces carry a crown the own side walks on, so each side has
//! its own view of the land (`Sim::look`). Without walls and rubble both share one view.

use crate::bastions::OUTWALL_WALK;
use crate::buildings::LINES;
use crate::data::{
    ALERT_TICKS, DEMOLISH_REFUND_PERCENT, EventKind, Goods, LineKind, MEND, MORALE_PER_SQUAD_LOST,
    Order, Reason, SECOND, STONE, Spot, Troop, WOOD,
};
use crate::ground::Ground;
use crate::lines::unpack_tile;
use crate::math::{Point, UNIT};
use crate::path::{CROWN, FAR, GATE, NEIGHBOURS, Walk, joined};
use crate::research::Advance;
use crate::siege::{Craft, POSTERN_COST};
use crate::sim::{Foe, Sim, Squad};
use crate::store::{Damaged, Reader, Stored, stored};
use std::cell::RefCell;
use std::cmp::Reverse;
use std::collections::{BTreeMap, BinaryHeap, VecDeque};
use std::rc::Rc;

pub use crate::data::{GateMode, Stage, WallPart};

#[derive(Clone, Copy, Debug)]
pub struct PartData {
    pub cost: Goods,
    pub hp: i32,
    /// Percent of a blow or hit that does harm. Weapons blunt on stone.
    pub harm: i32,
    pub build_ticks: i32,
    /// Centimetres.
    pub height: i32,
    pub has_crown: bool,
}

/// So three squads of spearmen need a minute for a piece, see `tests/sim/walls_strength.rs`.
const STONE_HARM: i32 = 32;

/// Index = `WallPart`. Gates and towers are paid on top of the piece they replace.
const PARTS: [PartData; 6] = [
    PartData {
        cost: LINES[LineKind::Palisade as usize].cost,
        hp: 600,
        harm: 100,
        build_ticks: LINES[LineKind::Palisade as usize].build_ticks,
        height: 300,
        has_crown: false,
    },
    PartData {
        cost: LINES[LineKind::Wall as usize].cost,
        hp: 2400,
        harm: STONE_HARM,
        build_ticks: LINES[LineKind::Wall as usize].build_ticks,
        height: 500,
        has_crown: true,
    },
    PartData {
        cost: [12, 0, 0, 0, 0],
        hp: 450,
        harm: 100,
        build_ticks: 5 * SECOND,
        height: 300,
        has_crown: false,
    },
    PartData {
        cost: [15, 40, 0, 0, 0],
        hp: 1600,
        harm: STONE_HARM,
        build_ticks: 10 * SECOND,
        height: 500,
        has_crown: true,
    },
    PartData {
        cost: [10, 60, 0, 0, 0],
        hp: 3200,
        harm: STONE_HARM,
        build_ticks: 12 * SECOND,
        height: 800,
        has_crown: true,
    },
    // Outwall
    PartData {
        cost: [0, 14, 0, 0, 0],
        hp: 900,
        harm: STONE_HARM,
        build_ticks: 4 * SECOND,
        height: 250,
        has_crown: false,
    },
];

/// Whoever stands on a crown shoots 6 m farther, wherever it is.
pub const CROWN_REACH: i32 = 3 * UNIT / 2;
/// How high the crown is for the advantage of high ground. Towers count like walls.
pub const CROWN_HEIGHT: i32 = 500;
/// Percent of an arrow from below that gets past the parapet.
pub const COVER_PERCENT: i32 = 50;
pub const MEN_PER_PIECE: usize = 4;
/// Whoever falls with a wall loses this share of his full strength.
pub const FALL_PERCENT: i32 = 50;
/// Hit points sappers mend for one piece of wood or stone.
pub const MEND_PER_GOOD: i32 = 40;
/// Every so many pieces of a wall have stairs.
const STAIRS_EVERY: usize = 6;
/// Sappers go on to another damaged piece this near.
const NEXT_PIECE: i32 = 12 * UNIT;

const CROWN_COST: u8 = 14;
const GATE_COST: u8 = 10;
const RUBBLE_COST: u8 = 20;
/// A breach costs an army this much time, and more for whatever still stands.
const BREACH: i32 = 30;
const HP_PER_STEP: i32 = 16;
/// More than any way around costs.
const LAST_RESORT: i32 = 1_000_000;
/// An army that has not come a tile nearer to its goal for so long trusts no gate any more.
const PATIENCE: i32 = 20 * SECOND;
const NEARER: i32 = 10;

impl WallPart {
    pub const fn data(self) -> &'static PartData {
        &PARTS[self as usize]
    }

    pub fn is_gate(self) -> bool {
        matches!(self, Self::PalisadeGate | Self::Gate)
    }

    /// Masons need stone for it, and fire does nothing to it.
    pub(crate) fn is_stone(self) -> bool {
        self.data().has_crown || self == Self::Outwall
    }

    /// Laid out in a line and torn down with it.
    fn is_plain(self) -> bool {
        matches!(self, Self::Palisade | Self::Wall | Self::Outwall)
    }

    pub fn stage(self, hp: i32) -> Stage {
        let whole = self.data().hp;
        match hp * 3 {
            thirds if thirds > 2 * whole => Stage::Intact,
            thirds if thirds > whole => Stage::Damaged,
            thirds if thirds > 0 => Stage::Brittle,
            _ => Stage::Collapsed,
        }
    }

    /// Hit points at most, as far as one can see from outside.
    pub fn left(self, stage: Stage) -> i32 {
        let whole = self.data().hp;
        match stage {
            Stage::Intact => whole,
            Stage::Damaged => whole * 2 / 3,
            Stage::Brittle => whole / 3,
            Stage::Collapsed => 0,
        }
    }
}

#[derive(Clone, Debug)]
pub struct Piece {
    pub id: i32,
    pub owner: usize,
    pub tile: u32,
    pub part: WallPart,
    pub hp: i32,
    /// Pieces of one order go together when they are torn down.
    pub line: i32,
    /// Step in which it is finished, or what it `becomes`.
    pub ready: i32,
    /// Stands and closes its tile. Before that it is only a building site.
    pub is_up: bool,
    /// A gate or tower that is being built in. The piece serves until then.
    pub becomes: Option<WallPart>,
    /// What the player wants, and what holds. A gate never closes on somebody.
    pub mode: GateMode,
    pub state: GateMode,
}

stored!(Piece {
    id,
    owner,
    tile,
    part,
    hp,
    line,
    ready,
    is_up,
    becomes,
    mode,
    state
});

impl Piece {
    /// Whether a side walks through below.
    fn lets_pass(&self, side: usize) -> bool {
        self.is_up
            && self.part.is_gate()
            && match self.state {
                GateMode::Automatic => side == self.owner,
                GateMode::Open => true,
                GateMode::Shut => false,
            }
    }

    /// Whom it does not shut out once it stands.
    fn closing_mode(&self) -> GateMode {
        if self.part == WallPart::Outwall {
            GateMode::Automatic
        } else {
            GateMode::Shut
        }
    }

    pub(crate) fn is_damaged(&self) -> bool {
        self.is_up && self.hp < self.part.data().hp
    }
}

/// An ordered attack behind walls with gates, and how near it has come so far.
#[derive(Clone, Debug)]
pub struct Siege {
    squad: i32,
    goal: Foe,
    /// Shortest way to the goal so far, and when it was found.
    way: i32,
    since: i32,
    /// What is broken after all, whatever the gates do.
    piece: Option<i32>,
}

stored!(Siege {
    squad,
    goal,
    way,
    since,
    piece
});

/// What an army expects of a hostile gate that stands open.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Trust {
    /// It stays open.
    Open,
    /// It is as good as shut.
    Shut,
}

/// Costs of every tile to a goal if hostile walls could be broken.
type Breach = Rc<Vec<u32>>;
/// Whose breach, towards which tiles.
type BreachKey = (usize, Trust, Vec<usize>);

/// Everything about walls that is state, and what is worked out from it.
#[derive(Clone, Debug)]
pub struct Walls {
    /// Sorted by id.
    pub pieces: Vec<Piece>,
    /// Tiles of walls that gave way.
    pub rubble: Vec<u32>,
    /// Soldiers on a crown, sorted. Only on a gate the place alone does not tell.
    pub up: Vec<i32>,
    /// When each player last heard that his sappers wait.
    told: [i32; 2],
    /// Sorted by squad.
    sieges: Vec<Siege>,
    /// Gear, fire, bees and stones.
    pub craft: Craft,

    /// Number of the piece on a tile plus one, 0 without one. Empty without pieces.
    on: Vec<u32>,
    pub(crate) revision: u32,
    pub(crate) craft_revision: u32,
    /// Places of squads on crowns, by the number of the squad.
    places: RefCell<Option<BTreeMap<i32, Vec<Point>>>>,
    breaches: RefCell<Vec<(BreachKey, Breach)>>,
}

impl Default for Walls {
    fn default() -> Self {
        Self {
            pieces: Vec::new(),
            rubble: Vec::new(),
            up: Vec::new(),
            told: [-ALERT_TICKS; 2],
            sieges: Vec::new(),
            craft: Craft::default(),
            on: Vec::new(),
            revision: 0,
            craft_revision: 0,
            places: RefCell::default(),
            breaches: RefCell::default(),
        }
    }
}

/// Without walls nothing is written, and without siege gear nothing of it. So such a match has
/// the words it always had.
impl Stored for Walls {
    fn write(&self, out: &mut Vec<i32>) {
        if self.is_empty() && self.craft.is_empty() {
            return;
        }
        self.pieces.write(out);
        self.rubble.write(out);
        self.up.write(out);
        self.told.write(out);
        self.sieges.write(out);
        if !self.craft.is_empty() {
            self.craft.write(out);
        }
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        if input.is_empty() {
            return Ok(Self::default());
        }
        let mut walls = Self {
            pieces: Stored::read(input)?,
            rubble: Stored::read(input)?,
            up: Stored::read(input)?,
            told: Stored::read(input)?,
            sieges: Stored::read(input)?,
            ..Self::default()
        };
        if !input.is_empty() {
            walls.craft = Stored::read(input)?;
            if walls.craft.is_empty() {
                return Err(Damaged);
            }
        }
        // Nothing is written without walls and gear.
        let is_blank = walls.is_empty() && walls.craft.is_empty();
        (!is_blank).then_some(walls).ok_or(Damaged)
    }
}

impl Walls {
    pub fn is_empty(&self) -> bool {
        self.pieces.is_empty() && self.rubble.is_empty()
    }

    fn at(&self, id: i32) -> Option<usize> {
        self.pieces.binary_search_by_key(&id, |piece| piece.id).ok()
    }

    pub(crate) fn on(&self, tile: usize) -> Option<&Piece> {
        let number = *self.on.get(tile)? as usize;
        self.pieces.get(number.checked_sub(1)?)
    }

    pub(crate) fn is_up(&self, soldier: i32) -> bool {
        !self.up.is_empty() && self.up.binary_search(&soldier).is_ok()
    }

    pub(crate) fn set_up(&mut self, soldier: i32, is_up: bool) {
        match (self.up.binary_search(&soldier), is_up) {
            (Err(at), true) => self.up.insert(at, soldier),
            (Ok(at), false) => {
                self.up.remove(at);
            }
            _ => return,
        }
        self.revision += 1;
    }

    /// Pieces were added or removed.
    pub(crate) fn count(&mut self, tiles: usize) {
        self.on.clear();
        if !self.pieces.is_empty() {
            self.on.resize(tiles, 0);
            for (at, piece) in self.pieces.iter().enumerate() {
                self.on[piece.tile as usize] = at as u32 + 1;
            }
        }
        if self.is_empty() {
            self.up.clear();
            self.told = [-ALERT_TICKS; 2];
            self.sieges.clear();
        }
        self.revision += 1;
        if !self.craft.posterns.is_empty() {
            let pieces = &self.pieces;
            let stands = |id: &i32| pieces.binary_search_by_key(id, |piece| piece.id).is_ok();
            self.craft.posterns.retain(stands);
            self.craft_revision += 1;
        }
    }

    /// The places were worked out for squads that may stand elsewhere by now.
    pub(crate) fn forget_places(&self) {
        self.places.borrow_mut().take();
    }
}

impl Sim {
    // ---- Views ----

    /// From now on the land is seen as this side sees it.
    pub(crate) fn look(&mut self, player: usize) {
        self.side = self.side_of(player);
    }

    pub(crate) fn side_of(&self, player: usize) -> usize {
        if self.walls.is_empty() { 0 } else { player }
    }

    /// Walking costs as a side sees them.
    pub fn view(&self, player: usize) -> &Walk {
        &self.walks[self.side_of(player)]
    }

    pub(crate) fn ground_of(&self, player: usize) -> &Ground {
        &self.fields[self.side_of(player)].ground
    }

    /// Puts walls and rubble into the view of each side. `base` is the land without them.
    pub(crate) fn show_walls(&mut self, base: Walk) {
        self.walls.count(base.len());
        self.walls.forget_places();
        self.walls.breaches.borrow_mut().clear();
        let burning = self.fire_tiles();
        if self.walls.is_empty() {
            let mut base = base;
            for tile in burning {
                base[tile] = 0;
            }
            self.side = 0;
            self.fields[0].ways_changed(&base);
            self.walks[0] = base;
            self.show_moats();
            return;
        }
        let mut bare = base;
        for &tile in &self.walls.rubble {
            if bare[tile as usize] > 0 {
                bare[tile as usize] = RUBBLE_COST;
            }
        }
        for piece in self.walls.pieces.iter().filter(|piece| piece.is_up) {
            bare[piece.tile as usize] = 0;
        }
        for side in 0..2 {
            let mut walk = bare.clone();
            for piece in &self.walls.pieces {
                if piece.lets_pass(side) {
                    walk[piece.tile as usize] = GATE_COST;
                } else if piece.is_up && piece.part == WallPart::Outwall && piece.owner == side {
                    walk[piece.tile as usize] = OUTWALL_WALK;
                }
            }
            let crowns = self.crowns_seen_by(side, &bare);
            for (tile, &crown) in crowns.iter().enumerate() {
                if crown & CROWN != 0 && crown & GATE == 0 {
                    walk[tile] = CROWN_COST;
                } else if crown & GATE != 0 {
                    walk[tile] = GATE_COST;
                }
            }
            for &tile in &burning {
                walk[tile] = 0;
            }
            walk.set_crowns(crowns);
            self.fields[side].ways_changed(&walk);
            self.walks[side] = walk;
        }
        self.show_moats();
        self.let_men_down();
    }

    /// The own crowns, and the hostile ones while a ladder leads there or men are still on them.
    fn crowns_seen_by(&self, side: usize, bare: &Walk) -> Vec<u8> {
        let mut crowns = self.crowns(side, bare);
        if !self.walls.craft.shown[side] {
            return crowns;
        }
        if crowns.is_empty() {
            crowns = vec![0; bare.len()];
        }
        for (own, theirs) in crowns.iter_mut().zip(self.crowns(1 - side, bare)) {
            if theirs & GATE != 0 {
                // Below, a gate is shut, so it is no way down.
                *own = theirs & !15;
            } else if theirs != 0 {
                *own = theirs;
            }
        }
        for ladder in &self.walls.craft.gear {
            if ladder.owner == side
                && ladder.is_standing()
                && let Some(piece) = self.piece(ladder.goal)
            {
                crowns[piece.tile as usize] |= 1 << ladder.dir;
            }
        }
        crowns
    }

    /// Crowns of a side with the doors to the ground beside them. Empty without stone walls.
    fn crowns(&self, side: usize, bare: &Walk) -> Vec<u8> {
        let is_mine =
            |piece: &&Piece| piece.is_up && piece.owner == side && piece.part.data().has_crown;
        let own: Vec<&Piece> = self.walls.pieces.iter().filter(is_mine).collect();
        if own.is_empty() {
            return Vec::new();
        }
        let near = |tile: usize| {
            let (x, y) = bare.place_of(tile);
            NEIGHBOURS[..4]
                .iter()
                .map(move |(dx, dy)| bare.index(x + dx, y + dy))
                .enumerate()
        };
        let mut crowns = vec![0_u8; bare.len()];
        for piece in &own {
            crowns[piece.tile as usize] = CROWN;
        }
        let is_exposed = self.reach_of_enemy(side, bare);
        let home = self.castle_center(side);
        let open = |tile: usize| {
            let open = near(tile).filter_map(|(way, tile)| Some((way, tile?)));
            open.filter(|&(_, tile)| bare[tile] > 0)
        };
        // Stairs lead to where no enemy gets, and only there if the wall has such a side.
        // Otherwise they lead towards the own castle.
        let stairs = |tile: usize, is_closed: bool| {
            open(tile)
                .filter(|&(_, tile)| !(is_closed && is_exposed[tile]))
                .min_by_key(|&(_, tile)| bare.center(tile).dist2(home))
                .map(|(way, _)| 1_u8 << way)
        };
        let mut is_counted = vec![false; bare.len()];
        for first in &own {
            // One wall after the other: each has stairs of its own.
            let mut wall = vec![first.tile as usize];
            if std::mem::replace(&mut is_counted[wall[0]], true) {
                continue;
            }
            let mut at = 0;
            while at < wall.len() {
                for (_, next) in near(wall[at]) {
                    if let Some(next) = next
                        && crowns[next] != 0
                        && !std::mem::replace(&mut is_counted[next], true)
                    {
                        wall.push(next);
                    }
                }
                at += 1;
            }
            let is_closed = wall
                .iter()
                .any(|&tile| open(tile).any(|(_, tile)| !is_exposed[tile]));
            let mut has_stairs = false;
            for (at, &tile) in wall.iter().enumerate() {
                let Some(piece) = self.walls.on(tile) else {
                    continue;
                };
                for (way, next) in near(tile) {
                    let Some(next) = next.filter(|&next| bare[next] > 0) else {
                        continue;
                    };
                    let is_rubble = self.walls.rubble.contains(&(next as u32));
                    if is_rubble || piece.lets_pass(side) {
                        crowns[tile] |= 1 << way;
                    }
                }
                if piece.part.is_gate() {
                    crowns[tile] |= GATE;
                } else if piece.part == WallPart::Tower || at % STAIRS_EVERY == 0 {
                    crowns[tile] |= stairs(tile, is_closed).unwrap_or(0);
                }
                has_stairs |= crowns[tile] & 15 != 0;
            }
            if !has_stairs
                && let Some((tile, door)) =
                    wall.iter().find_map(|&t| Some((t, stairs(t, is_closed)?)))
            {
                crowns[tile] |= door;
            }
        }
        crowns
    }

    /// Tiles the other side gets to on foot while every gate is shut.
    fn reach_of_enemy(&self, side: usize, bare: &Walk) -> Vec<bool> {
        let mut is_reached = vec![false; bare.len()];
        let mut waiting = self.map.castle_tiles(1 - side);
        while let Some(tile) = waiting.pop() {
            let (x, y) = bare.place_of(tile);
            for (dx, dy) in &NEIGHBOURS[..4] {
                if let Some(next) = bare.index(x + dx, y + dy)
                    && bare[next] > 0
                    && !std::mem::replace(&mut is_reached[next], true)
                {
                    waiting.push(next);
                }
            }
        }
        is_reached
    }

    /// Whoever stands where no crown is any more stands on the ground.
    fn let_men_down(&mut self) {
        if self.walls.up.is_empty() {
            return;
        }
        for at in 0..self.soldiers.len() {
            let (id, owner, pos) = {
                let man = &self.soldiers[at];
                (man.id, man.owner, man.pos)
            };
            if self.walls.is_up(id) && !self.walks[owner].is_crown_at(pos) {
                self.walls.set_up(id, false);
            }
        }
    }

    /// Takes a whole squad from the field.
    pub(crate) fn remove_squad(&mut self, at: usize) -> Squad {
        let squad = self.squads.remove(at);
        self.soldiers.retain(|soldier| soldier.squad != squad.id);
        self.forget_hired();
        self.clear_crowns();
        self.forget_charges();
        squad
    }

    /// Whoever is gone leaves the crown.
    pub(crate) fn clear_crowns(&mut self) {
        if self.walls.up.is_empty() {
            return;
        }
        let mut alive: Vec<i32> = self.soldiers.iter().map(|man| man.id).collect();
        alive.sort_unstable();
        self.walls.up.retain(|id| alive.binary_search(id).is_ok());
        self.walls.revision += 1;
    }

    // ---- Pieces ----

    /// Whether a piece closes the place for the side that is looked at.
    pub(crate) fn is_in_wall(&self, place: Point) -> bool {
        !self.walls.pieces.is_empty()
            && self.walk().tile_of(place).is_some_and(|tile| {
                self.walk()[tile] == 0 && self.walls.on(tile).is_some_and(|piece| piece.is_up)
            })
    }

    pub fn piece(&self, id: i32) -> Option<&Piece> {
        self.walls.at(id).map(|at| &self.walls.pieces[at])
    }

    /// A finished piece without any check, in place of whatever wall stands there.
    pub fn put_piece(&mut self, owner: usize, x: i32, y: i32, part: WallPart) -> i32 {
        let id = self.new_id();
        let tile = (y * self.map.size + x) as u32;
        self.walls.pieces.retain(|piece| piece.tile != tile);
        self.walls.rubble.retain(|&rubble| rubble != tile);
        self.walls.pieces.push(Piece {
            id,
            owner,
            tile,
            part,
            hp: part.data().hp,
            line: id,
            ready: self.tick,
            is_up: true,
            becomes: None,
            mode: GateMode::Automatic,
            state: GateMode::Automatic,
        });
        self.ways_changed();
        id
    }

    /// What an order for a line of walls finds on a tile, if a wall is there already.
    pub(crate) fn wall_spot(&self, player: usize, line: LineKind, tile: usize) -> Option<Spot> {
        let piece = self.walls.on(tile)?;
        Some(match line {
            LineKind::Way
                if piece.owner == player
                    && (piece.part.is_gate() || piece.part == WallPart::Outwall) =>
            {
                Spot::Crossing
            }
            LineKind::Palisade | LineKind::Wall if piece.owner == player => Spot::Paved,
            _ => Spot::Blocked,
        })
    }

    /// Result: the ids of the pieces in their order.
    pub(crate) fn lay_walls(&mut self, player: usize, part: WallPart, tiles: &[u32]) -> Vec<i32> {
        let data = part.data();
        let mut ids = Vec::with_capacity(tiles.len());
        for (at, &tile) in tiles.iter().enumerate() {
            let id = self.new_id();
            ids.push(id);
            self.walls.pieces.push(Piece {
                id,
                owner: player,
                tile,
                part,
                hp: data.hp,
                line: ids[0],
                ready: self.tick + data.build_ticks * (at as i32 + 1),
                is_up: false,
                becomes: None,
                mode: GateMode::Automatic,
                state: GateMode::Automatic,
            });
        }
        // With the first piece of a match each side gets a view of its own.
        self.ways_changed();
        ids
    }

    /// Whether a gate or tower could be built into a wall.
    pub fn plan_part(&self, player: i32, part: i32, tile: i32) -> Reason {
        let part =
            WallPart::from_id(part).filter(|&part| part == WallPart::Tower || part.is_gate());
        let owner = usize::try_from(player).ok().filter(|player| *player < 2);
        let (Some(player), Some(part)) = (owner, part) else {
            return Reason::UnknownTarget;
        };
        if self.winner.is_some() {
            return Reason::MatchOver;
        }
        let planned = self.part_for(player, part == WallPart::Tower, tile);
        planned.err().unwrap_or(Reason::Ok)
    }

    /// Number of the piece and what it would become.
    fn part_for(
        &self,
        player: usize,
        is_tower: bool,
        tile: i32,
    ) -> Result<(usize, WallPart), Reason> {
        let (at, becomes) = self.place_for_part(player, is_tower, tile)?;
        if self.bill(player, &becomes.data().cost).is_none() {
            return Err(Reason::NotEnoughGoods);
        }
        Ok((at, becomes))
    }

    /// The same without a look at the price.
    pub(crate) fn place_for_part(
        &self,
        player: usize,
        is_tower: bool,
        tile: i32,
    ) -> Result<(usize, WallPart), Reason> {
        let (x, y) = unpack_tile(tile);
        let tile = self.walks[0].index(x, y).ok_or(Reason::OutsideMap)?;
        let nothing = if is_tower {
            Reason::NeedsStoneWall
        } else {
            Reason::NeedsStraightWall
        };
        let piece = self.walls.on(tile).ok_or(nothing)?;
        if piece.owner != player {
            return Err(Reason::NotYours);
        }
        if piece.part.is_gate() || piece.becomes.is_some_and(WallPart::is_gate) {
            return Err(Reason::GateStandsHere);
        }
        if piece.part == WallPart::Outwall || self.is_outwork(piece.line) {
            return Err(nothing);
        }
        if piece.part == WallPart::Tower || piece.becomes.is_some() {
            return Err(if is_tower {
                Reason::NothingToBuild
            } else {
                Reason::NeedsStraightWall
            });
        }
        if !piece.is_up {
            return Err(Reason::NotFinished);
        }
        let becomes = match (is_tower, piece.part.is_stone()) {
            (true, false) => return Err(Reason::NeedsStoneWall),
            (true, true) => WallPart::Tower,
            (false, true) => WallPart::Gate,
            (false, false) => WallPart::PalisadeGate,
        };
        if !is_tower {
            let is_wall = |&(dx, dy): &(i32, i32)| {
                let near = self.walks[0].index(x + dx, y + dy);
                near.and_then(|tile| self.walls.on(tile))
                    .is_some_and(|near| near.owner == player && near.part != WallPart::Outwall)
            };
            let [south, east, north, west] = [0, 1, 2, 3].map(|at| is_wall(&NEIGHBOURS[at]));
            if south != north || east != west || south == east {
                return Err(Reason::NeedsStraightWall);
            }
        }
        let at = self.walls.at(piece.id).ok_or(Reason::UnknownTarget)?;
        Ok((at, becomes))
    }

    pub(crate) fn build_gate(&mut self, player: usize, tile: i32) -> Result<(), Reason> {
        self.build_in(player, false, tile)
    }

    pub(crate) fn build_tower(&mut self, player: usize, tile: i32) -> Result<(), Reason> {
        self.build_in(player, true, tile)
    }

    fn build_in(&mut self, player: usize, is_tower: bool, tile: i32) -> Result<(), Reason> {
        let (at, becomes) = self.part_for(player, is_tower, tile)?;
        let cost = becomes.data().cost;
        let bill = self.bill(player, &cost).ok_or(Reason::NotEnoughGoods)?;
        let id = self.begin_part(at, becomes);
        self.settle(player, &bill, &[id], &cost);
        Ok(())
    }

    /// Starts the work on a piece and tells its number.
    pub(crate) fn begin_part(&mut self, at: usize, becomes: WallPart) -> i32 {
        let piece = &mut self.walls.pieces[at];
        piece.becomes = Some(becomes);
        piece.ready = self.tick + becomes.data().build_ticks;
        self.walls.revision += 1;
        piece.id
    }

    pub(crate) fn set_gate(&mut self, player: usize, id: i32, mode: i32) -> Result<(), Reason> {
        let at = self.walls.at(id).ok_or(Reason::UnknownTarget)?;
        let is_postern = self.is_postern(id);
        let piece = &mut self.walls.pieces[at];
        if piece.owner != player {
            return Err(Reason::NotYours);
        }
        let mode = GateMode::from_id(mode).filter(|_| piece.part.is_gate() && !is_postern);
        piece.mode = mode.ok_or(Reason::UnknownTarget)?;
        self.walls.revision += 1;
        // At once, so that the next order knows the way.
        if self.turn_gate(at) {
            self.ways_changed();
        }
        Ok(())
    }

    /// `None` if the id belongs to no piece. A gate or tower goes alone, a wall as it was laid.
    pub(crate) fn demolish_wall(&mut self, player: usize, id: i32) -> Option<Result<(), Reason>> {
        let Piece {
            owner, part, line, ..
        } = *self.piece(id)?;
        if owner != player {
            return Some(Err(Reason::NotYours));
        }
        let goes = |piece: &Piece| {
            piece.id == id || (part.is_plain() && piece.part.is_plain() && piece.line == line)
        };
        let going: Vec<Piece> = self
            .walls
            .pieces
            .iter()
            .filter(|p| goes(p))
            .cloned()
            .collect();
        // What does not stand yet is paid back in full.
        let mut back = self.refund_of_hoardings(&going);
        let outwork = self.refund_of_outwork(&going);
        let simple = if outwork.is_some() { &[][..] } else { &going };
        for piece in simple {
            let parts = [(piece.part, piece.is_up)];
            for (part, is_up) in parts
                .into_iter()
                .chain(piece.becomes.map(|part| (part, false)))
            {
                let sum = &mut back[usize::from(is_up)];
                let mut cost = if part == WallPart::Gate && self.is_postern(piece.id) {
                    POSTERN_COST
                } else {
                    part.data().cost
                };
                if !is_up {
                    cost = self.refund_of(piece.id, &cost);
                }
                for (good, amount) in cost.iter().enumerate() {
                    sum[good] += amount;
                }
            }
        }
        self.walls.pieces.retain(|piece| !goes(piece));
        let [sites, standing] = back;
        self.receive(player, &sites);
        if let Some(goods) = outwork {
            self.receive(player, &goods);
        }
        self.receive(
            player,
            &standing.map(|amount| amount * DEMOLISH_REFUND_PERCENT / 100),
        );
        self.ways_changed();
        Some(Ok(()))
    }

    /// Sites that are ready and gates that can close now.
    pub(crate) fn step_walls(&mut self) {
        if self.walls.is_empty() {
            return;
        }
        self.walls.forget_places();
        let squads = &self.squads;
        self.walls
            .sieges
            .retain(|siege| squads.iter().any(|squad| squad.id == siege.squad));
        let mut has_changed = false;
        for at in 0..self.walls.pieces.len() {
            let piece = &self.walls.pieces[at];
            if piece.ready <= self.tick {
                if let Some(part) = piece.becomes {
                    let piece = &mut self.walls.pieces[at];
                    piece.becomes = None;
                    piece.part = part;
                    piece.hp = part.data().hp;
                    has_changed = true;
                } else if !piece.is_up && self.is_empty_for(piece, piece.closing_mode()) {
                    self.walls.pieces[at].is_up = true;
                    has_changed = true;
                }
            }
            has_changed |= self.turn_gate(at);
        }
        if has_changed {
            self.ways_changed();
        }
        if self.tick % SECOND == 0 {
            self.step_aside();
        }
    }

    /// Puts the wanted mode of a gate into force unless it would shut on somebody.
    fn turn_gate(&mut self, at: usize) -> bool {
        let piece = &self.walls.pieces[at];
        let turns = piece.state != piece.mode && self.is_empty_for(piece, piece.mode);
        if turns {
            self.walls.pieces[at].state = piece.mode;
        }
        turns
    }

    /// Idle squads of the owner on a site that is due go a few steps towards the castle, or it
    /// would stay open for ever. Whoever was told to hold his place stays.
    fn step_aside(&mut self) {
        /// Even a broad line then stands beside the wall.
        const CLEAR: i32 = 5 * UNIT / 2;
        const RINGS: i32 = 7;
        let is_due = |piece: &&Piece| !piece.is_up && piece.ready <= self.tick;
        let due: Vec<(usize, usize)> = self
            .walls
            .pieces
            .iter()
            .filter(is_due)
            .map(|piece| (piece.owner, piece.tile as usize))
            .collect();
        if due.is_empty() {
            return;
        }
        for at in 0..self.squads.len() {
            let Squad {
                id,
                owner,
                order,
                foe,
                anchor,
                ..
            } = self.squads[at];
            let stands_on_site = self.soldiers[self.members(id)].iter().any(|man| {
                let tile = self.walks[0].tile_of(man.pos);
                tile.is_some_and(|tile| due.contains(&(owner, tile)))
            });
            if order != Order::Idle || foe.is_some() || self.is_in_battle(at) || !stands_on_site {
                continue;
            }
            self.look(owner);
            let sites = self.walls.pieces.iter().filter(|piece| !piece.is_up);
            let sites: Vec<Point> = sites
                .map(|piece| self.walks[0].center(piece.tile as usize))
                .collect();
            let home = self.castle_center(owner);
            let (x, y) = anchor.tile();
            let mut places: Vec<Point> = (y - RINGS..=y + RINGS)
                .flat_map(|ty| (x - RINGS..=x + RINGS).map(move |tx| Point::tile_center(tx, ty)))
                .filter(|&place| !sites.iter().any(|site| site.within(place, CLEAR)))
                .collect();
            places
                .sort_by_key(|&place| (place.dist(anchor) + place.dist(home), place.dist2(anchor)));
            let place = places
                .into_iter()
                .find(|&place| self.is_free_for(at, place));
            if let Some(place) = place {
                self.give_order(at, Order::Move, None, place);
            }
        }
    }

    /// Nobody stands in a piece whom this mode would lock into it.
    fn is_empty_for(&self, piece: &Piece, mode: GateMode) -> bool {
        let stands = |owner: usize, pos: Point| {
            let is_welcome = match mode {
                GateMode::Automatic => owner == piece.owner,
                GateMode::Open => true,
                GateMode::Shut => false,
            };
            !is_welcome && self.walks[0].tile_of(pos) == Some(piece.tile as usize)
        };
        !self
            .workers
            .iter()
            .any(|worker| stands(worker.owner, worker.pos))
            && !self
                .soldiers
                .iter()
                .any(|man| stands(man.owner, man.pos) && !self.walls.is_up(man.id))
    }

    /// Something new is built on what was rubble. The ways are not worked out again yet.
    pub(crate) fn clear_rubble(&mut self, tiles: &[usize]) {
        self.walls
            .rubble
            .retain(|&rubble| !tiles.contains(&(rubble as usize)));
    }

    /// Whether some tiles, once closed, cut somebody or something of a side off from his castle
    /// who still has a way there now.
    pub(crate) fn cuts_off(&self, player: usize, closed: &[usize]) -> bool {
        let walk = self.view(player);
        let ground = self.ground_of(player);
        let place = |tile: usize| ground.place(0, tile);
        let castle: Vec<usize> = self
            .map
            .castle_tiles(player)
            .into_iter()
            .map(place)
            .collect();
        // Sites close their tile sooner or later, but the own people climb over an outwall.
        let stays_open = |piece: &Piece| piece.part == WallPart::Outwall && piece.owner == player;
        let sites = self.walls.pieces.iter();
        let sites = sites.filter(|piece| !piece.is_up && !stays_open(piece));
        let sites: Vec<usize> = sites.map(|piece| place(piece.tile as usize)).collect();
        let before = ground.reached_without(&castle, &sites);
        let all = closed.iter().map(|&tile| place(tile)).chain(sites);
        let after = ground.reached_without(&castle, &all.collect::<Vec<_>>());
        let around = |x: i32, y: i32, size: i32, reached: &[bool]| {
            self.map
                .around(x, y, size, 1)
                .any(|(x, y)| walk.index(x, y).is_some_and(|tile| reached[place(tile)]))
        };
        let is_lost = |pos: Point| {
            walk.tile_of(pos).is_some_and(|tile| {
                before[place(tile)] && !after[place(tile)] && !closed.contains(&tile)
            })
        };
        let (soldiers, workers) = (self.soldiers.iter(), self.workers.iter());
        self.buildings
            .iter()
            .filter(|building| {
                let is_castle = building.kind == crate::data::Kind::Castle;
                building.owner == player || is_castle
            })
            .any(|building| {
                let (x, y, size) = (building.x, building.y, building.kind.data().size);
                around(x, y, size, &before) && !around(x, y, size, &after)
            })
            || soldiers
                .filter(|man| man.owner == player)
                .any(|man| is_lost(man.pos))
            || workers
                .filter(|man| man.owner == player)
                .any(|man| is_lost(man.pos))
    }

    // ---- On the crown ----

    /// Whether most men of a squad stand on a crown.
    pub(crate) fn is_on_top(&self, squad: usize) -> bool {
        if self.walls.up.is_empty() {
            return false;
        }
        let men = &self.soldiers[self.members(self.squads[squad].id)];
        let up = men.iter().filter(|man| self.walls.is_up(man.id)).count();
        up * 2 > men.len()
    }

    /// Whether the place a squad was sent to is a crown.
    pub(crate) fn belongs_on_top(&self, squad: usize) -> bool {
        let squad = &self.squads[squad];
        !self.walls.pieces.is_empty() && self.view(squad.owner).is_crown_at(squad.target)
    }

    pub(crate) fn range_of(&self, squad: usize) -> i32 {
        let data = self.squads[squad].kind.data();
        let more = data.shoots && self.is_on_top(squad);
        data.range + i32::from(more) * CROWN_REACH
    }

    /// Percent of an arrow that gets through to a man.
    pub(crate) fn cover(&self, soldier: i32, shooter: i32) -> i32 {
        let is_level = || {
            let squad = self.squad_index(shooter);
            squad.is_some_and(|squad| self.is_on_top(squad))
        };
        if self.walls.is_up(soldier) && !is_level() {
            COVER_PERCENT
        } else {
            100
        }
    }

    /// Whether a man stands on a crown after a step. In a gate whoever is up stays up, and
    /// whoever wants up climbs there. A shut gate has no other place than its crown.
    pub(crate) fn is_up_at(&self, soldier: usize, place: Point) -> bool {
        let man = &self.soldiers[soldier];
        match self.walk().crown_at(place) {
            crown if crown & GATE != 0 => {
                let gate = self
                    .walk()
                    .tile_of(place)
                    .and_then(|tile| self.walls.on(tile));
                self.walls.is_up(man.id)
                    || self.wants_up(man.squad)
                    || gate.is_some_and(|gate| !gate.lets_pass(man.owner))
            }
            crown => crown & CROWN != 0,
        }
    }

    /// Whoever only wants through a gate does not step aside onto the wall in the crush.
    pub(crate) fn strays_up(&self, soldier: usize, place: Point) -> bool {
        const STUCK: i32 = 6 * SECOND;
        let man = &self.soldiers[soldier];
        let is_crown = |point: Point| self.walk().crown_at(point) & (CROWN | GATE) == CROWN;
        let is_below = self.walk().crown_at(man.pos) & GATE != 0 && !self.walls.is_up(man.id);
        is_below
            && is_crown(place)
            && man.blocked < STUCK
            && self
                .squad_index(man.squad)
                .is_some_and(|at| !self.belongs_on_top(at) && !is_crown(self.squads[at].anchor))
    }

    fn wants_up(&self, squad: i32) -> bool {
        self.squad_index(squad)
            .is_some_and(|at| self.belongs_on_top(at))
    }

    pub(crate) fn climb(&mut self, soldier: usize, place: Point) {
        if self.walls.pieces.is_empty() {
            return;
        }
        let is_up = self.is_up_at(soldier, place);
        self.walls.set_up(self.soldiers[soldier].id, is_up);
    }

    /// A free piece of an own wall near a point for a whole squad.
    pub(crate) fn place_on_top(&self, at: usize, tile: usize) -> Result<Point, Reason> {
        let squad = &self.squads[at];
        let side = self.side_for(at);
        let (walk, ground) = (&self.walks[side], &self.fields[side].ground);
        if squad.kind.data().spacing > 100 {
            return Err(Reason::RidersStayBelow);
        }
        let from = walk.tile_of(squad.anchor).ok_or(Reason::Unreachable)?;
        let isle = ground.isle(ground.place(0, tile));
        if !ground.isles_from(ground.place(0, from)).contains(&isle) {
            return Err(if self.is_beyond_water(at, walk.center(tile)) {
                Reason::MoatStopsGear
            } else {
                Reason::Unreachable
            });
        }
        self.walls.forget_places();
        let taken: Vec<usize> = self
            .crown_places()
            .iter()
            .filter(|(id, _)| **id != squad.id)
            .flat_map(|(_, places)| places)
            .filter_map(|&place| walk.tile_of(place))
            .collect();
        let free = crown_tiles(walk, tile, |tile| !taken.contains(&tile));
        let men = self.members(squad.id).len();
        let first = free.first().filter(|_| free.len() * MEN_PER_PIECE >= men);
        self.walls.forget_places();
        first
            .map(|&tile| walk.center(tile))
            .ok_or(Reason::NoRoomOnWall)
    }

    fn crown_places(&self) -> BTreeMap<i32, Vec<Point>> {
        let mut taken: [Vec<usize>; 2] = [Vec::new(), Vec::new()];
        let mut places = BTreeMap::new();
        for (at, squad) in self.squads.iter().enumerate() {
            if !self.belongs_on_top(at) {
                continue;
            }
            let walk = self.view(squad.owner);
            let Some(start) = walk.tile_of(squad.target) else {
                continue;
            };
            let men = self.members(squad.id).len();
            let mine = &mut taken[squad.owner];
            let mut tiles = crown_tiles(walk, start, |tile| !mine.contains(&tile));
            tiles.truncate(men.div_ceil(MEN_PER_PIECE).max(1));
            mine.extend(&tiles);
            let corners = [(-256, -200), (256, 200), (-256, 200), (256, -200)];
            let slots = tiles.iter().flat_map(|&tile| {
                let middle = walk.center(tile);
                corners.map(|(x, y)| Point::new(middle.x + x, middle.y + y))
            });
            places.insert(squad.id, slots.collect());
        }
        places
    }

    /// Place of a man on the crown, four on each piece. `None` for squads on the ground.
    pub(crate) fn crown_slot(&self, squad: usize, slot: usize) -> Option<Point> {
        let state = &self.squads[squad];
        if state.anchor != state.target || !self.belongs_on_top(squad) {
            return None;
        }
        let mut places = self.walls.places.borrow_mut();
        let places = places.get_or_insert_with(|| self.crown_places());
        let mine = places.get(&state.id)?;
        mine.get(slot).or(mine.last()).copied()
    }

    // ---- Breaches ----

    /// Whether an army has come no nearer to its goal for a while, because gates open and shut
    /// before it. From then on it trusts none of them until it has broken a piece. A breach
    /// that is open for good ends that at once.
    pub(crate) fn breaks_through(&mut self, at: usize, goal: Foe, way: u32) -> Option<i32> {
        let Squad { id, owner, foe, .. } = self.squads[at];
        let mut pieces = self.walls.pieces.iter();
        if !pieces.any(|piece| piece.owner != owner && piece.part.is_gate()) {
            return None;
        }
        let way = i32::try_from(way).unwrap_or(i32::MAX);
        let fresh = Siege {
            squad: id,
            goal,
            way,
            since: self.tick,
            piece: None,
        };
        let sieges = &mut self.walls.sieges;
        let number = match sieges.binary_search_by_key(&id, |siege| siege.squad) {
            Ok(number) if sieges[number].goal == goal => number,
            Ok(number) => {
                sieges[number] = fresh;
                return None;
            }
            Err(number) => {
                sieges.insert(number, fresh);
                return None;
            }
        };
        let siege = self.walls.sieges[number].clone();
        if siege.piece.is_none() {
            if way <= siege.way.saturating_sub(NEARER) {
                self.walls.sieges[number] = fresh;
                return None;
            }
            if self.tick - siege.since < PATIENCE {
                return None;
            }
        } else if siege.piece.is_some_and(|piece| self.piece(piece).is_none()) {
            self.walls.sieges[number] = fresh;
            return None;
        }
        let Some(next) = self.breach_for(at, goal, Trust::Shut) else {
            self.walls.sieges[number] = fresh;
            return None;
        };
        let begun = match foe {
            Some(Foe::Wall(piece)) if self.piece(piece).is_some() => Some(piece),
            _ => None,
        };
        let piece = siege.piece.or(begun).unwrap_or(next);
        self.walls.sieges[number].piece = Some(piece);
        Some(piece)
    }

    /// Nobody loses patience while he fights.
    pub(crate) fn pause_siege(&mut self, squad: i32) {
        let sieges = &mut self.walls.sieges;
        if let Ok(at) = sieges.binary_search_by_key(&squad, |siege| siege.squad) {
            sieges[at].since = self.tick;
        }
    }

    pub(crate) fn end_siege(&mut self, squad: i32) {
        self.walls.sieges.retain(|siege| siege.squad != squad);
    }

    /// Ways to a goal if hostile walls could be broken. Only the stage of a piece counts, so a
    /// remembered answer always equals a new one.
    pub(crate) fn breach_ways(&self, player: usize, trust: Trust, sources: Vec<usize>) -> Breach {
        const REMEMBERED: usize = 8;
        let mut known = self.walls.breaches.borrow_mut();
        let key = (player, trust, sources);
        if let Some((_, ways)) = known.iter().find(|(known, _)| *known == key) {
            return ways.clone();
        }
        let ways: Breach = Rc::new(self.search_breaches(player, trust, &key.2));
        if known.len() >= REMEMBERED {
            known.remove(0);
        }
        known.push((key, ways.clone()));
        ways
    }

    fn search_breaches(&self, player: usize, trust: Trust, sources: &[usize]) -> Vec<u32> {
        let walk = self.view(player);
        let mut costs: Vec<u32> = walk.iter().map(|&cost| u32::from(cost)).collect();
        for piece in self.walls.pieces.iter().filter(|piece| piece.is_up) {
            let cost = &mut costs[piece.tile as usize];
            if piece.owner != player && (*cost == 0 || trust == Trust::Shut) {
                let left = piece.part.left(piece.part.stage(piece.hp));
                // Without trust any other way is better, however long.
                let last = if trust == Trust::Shut { LAST_RESORT } else { 0 };
                *cost = (last + BREACH + left / HP_PER_STEP).cast_unsigned();
            }
        }
        let crown = |tile: usize| walk.crowns().get(tile).copied().unwrap_or(0);
        let mut ways = vec![FAR; costs.len()];
        let mut waiting = BinaryHeap::new();
        for &source in sources {
            ways[source] = 0;
            waiting.push(Reverse((0, source)));
        }
        while let Some(Reverse((way, tile))) = waiting.pop() {
            if ways[tile] != way {
                continue;
            }
            let (x, y) = walk.place_of(tile);
            for (at, (dx, dy)) in NEIGHBOURS[..4].iter().enumerate() {
                let Some(next) = walk.index(x + dx, y + dy) else {
                    continue;
                };
                let is_open = costs[next] > 0 && joined(crown(tile), crown(next), at);
                let further = way + costs[next];
                if is_open && further < ways[next] {
                    ways[next] = further;
                    waiting.push(Reverse((further, next)));
                }
            }
        }
        ways
    }

    /// The tiles from somewhere to the first closed piece on the way to a goal, and that piece.
    pub(crate) fn breach_route(
        &self,
        player: usize,
        from: usize,
        trust: Trust,
        sources: Vec<usize>,
    ) -> Option<(Vec<usize>, i32)> {
        if self.walls.pieces.is_empty() {
            return None;
        }
        let walk = self.view(player);
        let ways = self.breach_ways(player, trust, sources);
        let mut tile = from;
        if ways[tile] == FAR {
            return None;
        }
        let mut route = vec![tile];
        while ways[tile] > 0 {
            let (x, y) = walk.place_of(tile);
            tile = NEIGHBOURS[..4]
                .iter()
                .filter_map(|(dx, dy)| walk.index(x + dx, y + dy))
                .min_by_key(|&next| ways[next])
                .filter(|&next| ways[next] < ways[tile])?;
            let is_closed = |piece: &&Piece| {
                let is_shut = walk[tile] == 0 || trust == Trust::Shut;
                piece.is_up && piece.owner != player && is_shut
            };
            if let Some(piece) = self.walls.on(tile).filter(is_closed) {
                return Some((route, piece.id));
            }
            route.push(tile);
        }
        None
    }

    /// The first hostile piece on the way to a goal that cannot be reached otherwise.
    pub(crate) fn breach_for(&self, at: usize, goal: Foe, trust: Trust) -> Option<i32> {
        if self.walls.pieces.is_empty() {
            return None;
        }
        let squad = &self.squads[at];
        let walk = self.view(squad.owner);
        let sources = match goal {
            Foe::Building(id) => self.building(id)?.tiles_on(self.map.size).collect(),
            Foe::Squad(id) => vec![walk.tile_of(self.squad(id)?.anchor)?],
            Foe::Gear(id) => vec![walk.tile_of(self.gear(id)?.pos)?],
            Foe::Wall(id) => return Some(id),
        };
        let from = walk.tile_of(squad.anchor)?;
        self.breach_route(squad.owner, from, trust, sources)
            .map(|(_, piece)| piece)
    }

    /// The first hostile piece on the way to a place that cannot be reached otherwise.
    pub(crate) fn breach_towards(&self, at: usize, place: Point) -> Option<i32> {
        let squad = &self.squads[at];
        let walk = self.view(squad.owner);
        let (from, to) = (walk.tile_of(squad.anchor)?, walk.tile_of(place)?);
        self.breach_route(squad.owner, from, Trust::Open, vec![to])
            .map(|(_, piece)| piece)
    }

    /// The piece under an enemy on a crown.
    pub(crate) fn piece_under(&self, squad: i32) -> Option<i32> {
        self.squad_index(squad).filter(|&at| self.is_on_top(at))?;
        let men = &self.soldiers[self.members(squad)];
        let man = men.iter().find(|man| self.walls.is_up(man.id))?;
        let tile = self.walks[0].tile_of(man.pos)?;
        self.walls.on(tile).map(|piece| piece.id)
    }

    /// Whether an own wall lies between a squad at rest and a foe. Nobody leaves it by himself.
    pub(crate) fn is_behind_wall(&self, at: usize, foe: Foe, center: Point) -> bool {
        if self.walls.pieces.is_empty() {
            return false;
        }
        let place = match foe {
            Foe::Squad(id) => self
                .squad_index(id)
                .map(|other| self.nearest_member(other, center)),
            Foe::Building(id) => self
                .building(id)
                .map(|building| building.nearest_point(center)),
            Foe::Gear(id) => self.gear(id).map(|gear| gear.pos),
            Foe::Wall(_) => None,
        };
        let Some(end) = place else {
            return false;
        };
        let squad = &self.squads[at];
        if squad.kind.data().shoots && center.within(end, self.range_of(at)) {
            return false;
        }
        if self.belongs_on_top(at) {
            return true;
        }
        let steps = center.dist(end) / 300 + 1;
        (1..steps).any(|step| {
            let place = Point::new(
                center.x + (end.x - center.x) * step / steps,
                center.y + (end.y - center.y) * step / steps,
            );
            let tile = self.walks[0].tile_of(place);
            tile.and_then(|tile| self.walls.on(tile))
                .is_some_and(|piece| piece.is_up && piece.owner == squad.owner)
        })
    }

    // ---- Damage ----

    /// Takes hit points from a piece. At zero it gives way in this very step.
    pub fn hurt_wall(&mut self, id: i32, damage: i32) {
        let Some(at) = self.walls.at(id).filter(|&at| self.walls.pieces[at].is_up) else {
            return;
        };
        let piece = &mut self.walls.pieces[at];
        let before = piece.part.stage(piece.hp);
        piece.hp -= damage;
        let (owner, part, tile) = (piece.owner, piece.part, piece.tile as usize);
        let after = part.stage(piece.hp);
        let place = self.walks[0].center(tile);
        self.players[1 - owner].harm_done += damage;
        self.walls.revision += 1;
        self.alert(EventKind::WallAttacked, owner, place);
        if after == before {
            return;
        }
        self.walls.breaches.borrow_mut().clear();
        if after != Stage::Collapsed {
            return;
        }
        self.walls.pieces.remove(at);
        self.walls.rubble.push(tile as u32);
        self.emit(EventKind::WallLost, owner, place, part.id());
        let mut fallen = 0;
        for at in 0..self.soldiers.len() {
            let man = &self.soldiers[at];
            if !self.walls.is_up(man.id) || self.walks[0].tile_of(man.pos) != Some(tile) {
                continue;
            }
            fallen += 1;
            let id = man.id;
            self.walls.set_up(id, false);
            self.fall(at);
        }
        if fallen > 0 {
            self.emit(EventKind::MenFellWithWall, owner, place, fallen);
        }
        self.ways_changed();
    }

    pub(crate) fn fall(&mut self, soldier: usize) {
        let man = &mut self.soldiers[soldier];
        let was_alive = man.hp > 0;
        man.hp -= man.kind.data().hp * FALL_PERCENT / 100;
        let (squad, is_dead) = (man.squad, was_alive && man.hp <= 0);
        if let Some(at) = self.squad_index(squad) {
            let squad = &mut self.squads[at];
            squad.last_fight = self.tick;
            if is_dead {
                let loss = MORALE_PER_SQUAD_LOST / squad.kind.data().figures;
                squad.morale = (squad.morale - loss).max(0);
            }
        }
    }

    // ---- Mending ----

    pub(crate) fn order_mend(&mut self, player: usize, squad: i32, id: i32) -> Result<(), Reason> {
        let at = self.own_squad(player, squad)?;
        let piece = self.piece(id).ok_or(Reason::UnknownTarget)?;
        if piece.owner != player {
            return Err(Reason::NotYours);
        }
        if self.squads[at].kind != Troop::Sapper {
            return Err(Reason::UnknownTarget);
        }
        if !piece.is_damaged() {
            return Err(if piece.is_up {
                Reason::WallIsWhole
            } else {
                Reason::NotFinished
            });
        }
        let place = self.walks[0].center(piece.tile as usize);
        self.may_go_to(player, place)?;
        if !self.has_way_to(at, Foe::Wall(id)) {
            return Err(Reason::Unreachable);
        }
        self.give_order(at, Order::Attack, Some(Foe::Wall(id)), place);
        Ok(())
    }

    pub(crate) fn is_own_wall(&self, owner: usize, id: i32) -> bool {
        self.piece(id).is_some_and(|piece| piece.owner == owner)
    }

    pub(crate) fn needs_mending(&self, id: i32) -> bool {
        self.piece(id).is_some_and(Piece::is_damaged)
    }

    /// The nearest other damaged piece, for sappers who have finished one.
    pub(crate) fn next_to_mend(&mut self, at: usize) -> Option<i32> {
        let Some(Foe::Wall(done)) = self.squads[at].goal else {
            return None;
        };
        let Squad {
            owner,
            anchor,
            kind,
            ..
        } = self.squads[at];
        if kind != Troop::Sapper || !self.is_own_wall(owner, done) {
            return None;
        }
        let place = |piece: &Piece| self.walks[0].center(piece.tile as usize);
        let pieces = self.walls.pieces.iter();
        let mut damaged: Vec<(i64, i32)> = pieces
            .filter(|piece| piece.owner == owner && piece.is_damaged())
            .filter(|piece| place(piece).within(anchor, NEXT_PIECE))
            .filter(|piece| self.may_go_to(owner, place(piece)).is_ok())
            .map(|piece| (place(piece).dist2(anchor), piece.id))
            .collect();
        damaged.sort_unstable();
        let next = damaged
            .into_iter()
            .map(|(_, id)| id)
            .find(|&id| self.has_way_to(at, Foe::Wall(id)));
        if next.is_none() {
            self.emit(EventKind::WallMended, owner, anchor, 0);
        }
        next
    }

    /// One blow with the hammer. A piece of wood or stone lasts for `MEND_PER_GOOD`, what was
    /// begun is paid in full.
    pub(crate) fn mend_wall(&mut self, id: i32) {
        let Some(at) = self.walls.at(id).filter(|_| self.needs_mending(id)) else {
            return;
        };
        let piece = &self.walls.pieces[at];
        let owner = piece.owner;
        let good = if piece.part.is_stone() { STONE } else { WOOD };
        if self.players[owner].goods[good] < 1 {
            if self.tick - self.walls.told[owner] >= ALERT_TICKS {
                self.walls.told[owner] = self.tick;
                let place = self.walks[0].center(piece.tile as usize);
                self.emit(EventKind::SappersWait, owner, place, good as i32);
            }
            return;
        }
        self.mend_by(id, MEND);
    }

    /// Gives a damaged piece hit points and takes the material for them, which is there.
    pub(crate) fn mend_by(&mut self, id: i32, points: i32) {
        let Some(at) = self.walls.at(id) else {
            return;
        };
        let piece = &self.walls.pieces[at];
        let (owner, whole) = (piece.owner, piece.part.data().hp);
        let good = if piece.part.is_stone() { STONE } else { WOOD };
        let mended = (piece.hp + points).min(whole);
        let units = |hp: i32| (whole - hp + MEND_PER_GOOD - 1) / MEND_PER_GOOD;
        let mut price = [0; 5];
        price[good] = units(piece.hp) - units(mended);
        let before = piece.part.stage(piece.hp);
        self.walls.pieces[at].hp = mended;
        if self.walls.pieces[at].part.stage(mended) != before {
            self.walls.breaches.borrow_mut().clear();
        }
        self.walls.revision += 1;
        self.pay(owner, &price);
    }

    // ---- Saves and display ----

    /// Only what orders and fights can have left behind.
    pub(crate) fn are_walls_sound(&self) -> bool {
        let Walls {
            pieces,
            rubble,
            up,
            sieges,
            ..
        } = &self.walls;
        let is_dry = |&tile: &u32| {
            let terrain = self.map.terrain.get(tile as usize);
            terrain.is_some_and(|terrain| !terrain.is_wet())
        };
        let mut tiles: Vec<u32> = pieces.iter().map(|piece| piece.tile).collect();
        tiles.extend(rubble);
        let count = tiles.len();
        tiles.sort_unstable();
        tiles.dedup();
        self.is_craft_sound()
            && tiles.len() == count
            && tiles.iter().all(is_dry)
            && pieces.is_sorted_by(|a, b| a.id < b.id)
            && pieces.iter().all(|piece| {
                let is_plain = !piece.part.is_gate();
                let is_outwall = piece.part == WallPart::Outwall;
                piece.owner < 2
                    && (!is_outwall || self.has(piece.owner, Advance::Outwall))
                    && (1..self.next_id).contains(&piece.id)
                    && (1..=piece.id).contains(&piece.line)
                    && (1..=piece.part.data().hp).contains(&piece.hp)
                    && !(is_plain
                        && (piece.mode, piece.state) != (GateMode::Automatic, GateMode::Automatic))
                    && piece.becomes.is_none_or(|part| {
                        let is_built_in = part == WallPart::Tower || part.is_gate();
                        let fits = part.is_stone() == piece.part.is_stone();
                        is_plain && !is_outwall && is_built_in && fits
                    })
            })
            && sieges.is_sorted_by(|a, b| a.squad < b.squad)
            && sieges
                .iter()
                .all(|siege| (0..=self.tick).contains(&siege.since))
            && up.is_sorted_by(|a, b| a < b)
            && up.iter().all(|&id| {
                let man = self.soldiers.iter().find(|man| man.id == id);
                man.is_some_and(|man| {
                    let (x, y) = man.pos.tile();
                    let tile = (y * self.map.size + x).cast_unsigned();
                    pieces.iter().any(|piece| {
                        let is_welcome =
                            piece.owner == man.owner || self.walls.craft.shown[man.owner];
                        let is_there = piece.tile == tile && is_welcome;
                        is_there && piece.is_up && piece.part.data().has_crown
                    })
                })
            })
    }

    pub(crate) fn walls_revision(&self) -> u32 {
        self.walls.revision
    }

    /// Rules and state of all walls. Layout: `WALLS` in `src/sim/protocol.ts`.
    pub fn wall_words(&self) -> Vec<i32> {
        let mut out = vec![
            self.map.size,
            CROWN_REACH,
            COVER_PERCENT,
            MEN_PER_PIECE as i32,
            FALL_PERCENT,
            MEND_PER_GOOD,
            WallPart::ALL.len() as i32,
        ];
        for part in WallPart::ALL {
            let data = part.data();
            out.extend(data.cost);
            out.extend([
                data.hp,
                data.build_ticks,
                data.height,
                i32::from(data.has_crown),
            ]);
        }
        out.push(self.walls.pieces.len() as i32);
        for piece in &self.walls.pieces {
            let tile = piece.tile as usize;
            let crown = self.view(piece.owner).crowns().get(tile).copied();
            out.extend([
                piece.id,
                piece.owner as i32,
                piece.tile.cast_signed(),
                piece.part.id(),
                piece.part.stage(piece.hp).id(),
                piece.hp,
                piece.line,
                i32::from(piece.is_up),
                piece.becomes.map_or(-1, WallPart::id),
                piece.ready,
                piece.mode.id(),
                piece.state.id(),
                i32::from(crown.unwrap_or(0) & 15),
            ]);
        }
        out.push(self.walls.rubble.len() as i32);
        out.extend(self.walls.rubble.iter().map(|tile| tile.cast_signed()));
        out.push(self.walls.up.len() as i32);
        out.extend(&self.walls.up);
        out
    }
}

/// Pieces of a crown that hang together, nearest first, that somebody wants.
fn crown_tiles(walk: &Walk, start: usize, is_wanted: impl Fn(usize) -> bool) -> Vec<usize> {
    let is_crown = |tile: usize| walk.crowns()[tile] & CROWN != 0;
    let mut seen = vec![start];
    let mut waiting = VecDeque::from([start]);
    let mut found = Vec::new();
    // A squad has far fewer men, and the search has to end on the longest wall.
    const ENOUGH: usize = 64;
    while let Some(tile) = waiting.pop_front() {
        if is_wanted(tile) {
            found.push(tile);
        }
        if found.len() >= ENOUGH {
            break;
        }
        let (x, y) = walk.place_of(tile);
        for (dx, dy) in &NEIGHBOURS[..4] {
            if let Some(next) = walk.index(x + dx, y + dy)
                && is_crown(next)
                && !seen.contains(&next)
            {
                seen.push(next);
                waiting.push_back(next);
            }
        }
    }
    found
}
