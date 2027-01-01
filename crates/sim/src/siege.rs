//! Siege gear, fire, bees and stones, and what helps against each of them.
//!
//! A ladder joins the ground to a hostile crown as long as it stands. Everything here is part
//! of `Walls`, so a match without it keeps the words it always had.

use crate::data::{
    Activity, EventKind, Goods, MORALE_PER_SQUAD_LOST, Order, PROTOCOL_VERSION, Reason, SECOND,
    Troop, command,
};
use crate::field::FieldKey;
use crate::lines::unpack_tile;
use crate::math::{Point, UNIT};
use crate::movement::Crowd;
use crate::path::{self, CROWN, GATE, NEIGHBOURS};
use crate::research::Advance;
use crate::sim::{Sim, Soldier, Squad};
use crate::store::stored;
use crate::walls::{CROWN_REACH, Piece, WallPart};

pub use crate::data::{GearKind, Thrown};

#[derive(Clone, Copy, Debug)]
pub struct GearData {
    pub cost: Goods,
    /// Work of one man in one tick.
    pub work: i32,
    pub hp: i32,
}

/// Index = `GearKind`.
const GEAR: [GearData; 4] = [
    // Ladder: brings men onto a stone wall. Pushed over by whoever stands above.
    GearData {
        cost: [10, 0, 0, 0, 0],
        work: 1500,
        hp: 100,
    },
    // Ram: breaks gates and walls. Stopped by stones with fire, and by a sally.
    GearData {
        cost: [90, 0, 0, 0, 0],
        work: 4500,
        hp: 600,
    },
    // Sling: hits walls and groups from afar. Stopped by a sally, best on horseback.
    GearData {
        cost: [80, 0, 0, 0, 0],
        work: 6000,
        hp: 300,
    },
    // Shelter: keeps arrows off. Stopped by fire, stones and the sling.
    GearData {
        cost: [30, 0, 0, 0, 0],
        work: 2500,
        hp: 400,
    },
];

impl GearKind {
    pub const fn data(self) -> &'static GearData {
        &GEAR[self as usize]
    }
}

/// Men who build or serve stand this near.
pub const HANDS: i32 = 5 * UNIT / 2;
/// So many find room around a site.
pub const MOST_HANDS: i32 = 24;
pub const CREW_MIN: i32 = 4;
/// More men find no place to take hold.
pub const CREW_MOST: i32 = 8;
/// Fixed point per tick. A crew walks no faster than this.
pub const CARRY_SPEED: i32 = 90;
/// Gear nobody mans falls apart after so long.
pub const DECAY: i32 = 60 * SECOND;
/// The owner hears of it this long after it was left.
const DECAY_NOTICE: i32 = 5 * SECOND;

pub const RAISE: i32 = 3 * SECOND;
/// One man after the other.
pub const CLIMB_EVERY: i32 = SECOND;
/// For so long a man has his hands on the ladder and falls with it.
pub const CLIMB: i32 = 4 * SECOND;
/// Pushes of one man above in one tick that throw an empty ladder over, and more for each
/// climber.
pub const TOPPLE: i32 = 240;
pub const TOPPLE_PER_CLIMBER: i32 = 80;

/// Man-ticks for a blow, and what it takes from a piece, whatever it is made of.
pub const RAM_WORK: i32 = 240;
pub const RAM_HIT: i32 = 200;
/// How near a ram stands to what it hits.
const RAM_REACH: i32 = 3 * UNIT / 2;

pub const SLING_EVERY: i32 = 20 * SECOND;
pub const SLING_HIT: i32 = 300;
pub const SLING_NEAR: i32 = 5 * UNIT;
pub const SLING_FAR: i32 = 12 * UNIT;
/// Percent of stones that come down where they should. The others land beside it.
pub const SLING_AIM: i32 = 60;
const SPLASH: [(i32, i32); 2] = [(3 * UNIT / 4, 40), (3 * UNIT / 2, 20)];
const SPLASH_ON_GEAR: i32 = 150;

pub const THROW_REACH: i32 = 5 * UNIT;
/// Two fires, or two swarms, of the same side keep this distance. Those of the other side do not
/// count: otherwise a fire beside the own ram would keep all others off it.
const APART: i32 = 3 * UNIT;
pub const PITCH_COST: Goods = [5, 0, 0, 0, 4];
pub const FIRE: i32 = 15 * SECOND;
pub const FIRE_REST: i32 = 10 * SECOND;
/// Hit points per tick of whoever stands in it.
pub const FIRE_HARM: i32 = 1;
/// Burning gear and wooden walls lose so much per tick for so long.
pub const BURN: i32 = 20 * SECOND;
pub const BURN_HARM: i32 = 2;
/// Gear this near to the middle of a fire catches it.
const CATCHES: i32 = 3 * UNIT / 2;
pub const BEES_COST: Goods = [0, 0, 0, 12, 0];
pub const BEES: i32 = 12 * SECOND;
pub const BEES_REST: i32 = 20 * SECOND;
pub const BEES_REACH: i32 = 3 * UNIT / 2;

pub const STONES_EVERY: i32 = 6 * SECOND;
pub const STONES_MEN: usize = 3;
pub const STONES_HARM: i32 = 40;
/// So many men are hit by one load of stones.
const STONES_MOST: usize = 3;
const STONES_REACH: i32 = 3 * UNIT / 2;

pub const DOUSE: i32 = 3 * SECOND;
pub const DOUSE_REACH: i32 = 3 * UNIT / 2;

/// Percent of an arrow that gets through a shelter, on the ground and on a crown.
pub const SHELTER_GROUND: i32 = 5;
pub const SHELTER_CROWN: i32 = 25;
/// It covers its own crew farther than others.
const SHELTER_CREW: i32 = 3 * UNIT;
const SHELTER_OTHERS: i32 = 3 * UNIT / 2;

pub const POSTERN_COST: Goods = [10, 20, 0, 0, 0];

/// Nobody builds gear nearer to a hostile wall.
const WALL_GAP: i32 = 3 * UNIT;
const GEAR_GAP: i32 = 3 * UNIT / 2;
/// Whoever hacks at gear stands this near.
const HACK_REACH: i32 = 5 * UNIT / 4;
/// Hands that are full are not free for a blow.
const BUSY: i32 = SECOND / 2;
const STUNG: i32 = 3;
/// A fire of nobody keeps both sides off.
pub const NOBODY: i32 = -1;

#[derive(Clone, Debug)]
pub struct Gear {
    pub id: i32,
    pub owner: usize,
    pub kind: GearKind,
    /// The squad that builds, carries or serves it, 0 without one.
    pub squad: i32,
    pub pos: Point,
    pub hp: i32,
    /// Work left until it is finished.
    pub site: i32,
    /// Ticks or man-ticks towards the next blow or shot, or of raising a ladder.
    pub work: i32,
    /// Piece, squad or other gear it is meant for, 0 without one.
    pub goal: i32,
    /// Side of the piece where a ladder stands, in the order of `NEIGHBOURS`.
    pub dir: usize,
    /// Ticks it still burns.
    pub burn: i32,
    /// How far a ladder has been pushed.
    pub push: i32,
    /// Then the next man may climb.
    pub next: i32,
    /// Men who went up, and when.
    pub climbers: Vec<(i32, i32)>,
    /// When somebody was with it for the last time.
    pub manned: i32,
    /// The enemy has heard of it.
    pub is_told: bool,
}

stored!(Gear {
    id,
    owner,
    kind,
    squad,
    pos,
    hp,
    site,
    work,
    goal,
    dir,
    burn,
    push,
    next,
    climbers,
    manned,
    is_told
});

impl Gear {
    /// A ladder that leans against its wall.
    pub fn is_standing(&self) -> bool {
        self.kind == GearKind::Ladder && self.site == 0 && self.work >= RAISE
    }

    pub(crate) fn is_ready(&self) -> bool {
        self.site == 0 && !self.is_standing()
    }

    /// Whether a crew that stands there has it in its hands.
    pub(crate) fn is_in_hand(&self, crew: Point) -> bool {
        self.pos.within(crew, HANDS)
    }

    fn is_untouched(&self) -> bool {
        self.site == self.kind.data().work
    }

    /// Pushes that throw it over at the moment.
    pub fn topples_at(&self, tick: i32) -> i32 {
        let climbers = self.climbers.iter();
        let on_it = climbers.filter(|climber| tick - climber.1 < CLIMB).count();
        TOPPLE + TOPPLE_PER_CLIMBER * on_it as i32
    }
}

/// Burning pitch on a tile and the four beside it.
#[derive(Clone, Debug)]
pub struct Fire {
    pub tile: u32,
    pub until: i32,
    /// Side that threw it, `NOBODY` for scenes.
    pub by: i32,
}

stored!(Fire { tile, until, by });

#[derive(Clone, Debug)]
pub struct Swarm {
    pub at: Point,
    pub until: i32,
    pub by: i32,
}

stored!(Swarm { at, until, by });

/// A stone in the air.
#[derive(Clone, Debug)]
pub struct Stone {
    pub id: i32,
    pub owner: usize,
    pub from: Point,
    pub to: Point,
    pub start: i32,
    pub lands: i32,
}

stored!(Stone {
    id,
    owner,
    from,
    to,
    start,
    lands
});

/// A piece of wood in a wall that burns.
#[derive(Clone, Debug)]
pub struct Blaze {
    pub piece: i32,
    pub until: i32,
}

stored!(Blaze { piece, until });

/// A squad that puts out what burns around a tile.
#[derive(Clone, Debug)]
pub struct Dousing {
    pub squad: i32,
    pub tile: u32,
    pub done: i32,
}

stored!(Dousing { squad, tile, done });

#[derive(Clone, Debug, Default)]
pub struct Craft {
    /// Sorted by id.
    pub gear: Vec<Gear>,
    /// Fires and swarms stay in their lists until their place may be hit again.
    pub fires: Vec<Fire>,
    pub swarms: Vec<Swarm>,
    pub stones: Vec<Stone>,
    pub blazes: Vec<Blaze>,
    pub dousing: Vec<Dousing>,
    /// Pieces that are gates only for their owner, small and always shut for others. Sorted.
    pub posterns: Vec<i32>,
    /// Squads that drop stones, sorted.
    pub droppers: Vec<i32>,
    /// Which sides see the crowns of the other one, because men of theirs get there.
    pub shown: [bool; 2],
}

stored!(Craft {
    gear,
    fires,
    swarms,
    stones,
    blazes,
    dousing,
    posterns,
    droppers,
    shown
});

impl Craft {
    pub(crate) fn is_empty(&self) -> bool {
        !self.is_busy() && self.posterns.is_empty() && self.droppers.is_empty()
    }

    /// Something of it changes from step to step.
    fn is_busy(&self) -> bool {
        !(self.gear.is_empty()
            && self.fires.is_empty()
            && self.swarms.is_empty()
            && self.stones.is_empty()
            && self.blazes.is_empty()
            && self.dousing.is_empty()
            && self.shown == [false; 2])
    }
}

/// What an order for new gear comes to.
struct Site {
    squad: usize,
    kind: GearKind,
    place: Point,
    goal: i32,
}

/// What happens to others after all gear had its turn.
#[derive(Default)]
struct Outcome {
    /// Pieces and the hit points they lose.
    blows: Vec<(i32, i32)>,
    lost: Vec<Gear>,
    finished: Vec<i32>,
    raised: Vec<i32>,
}

impl Sim {
    // ---- For tests and scenes ----

    /// Finished gear without any check.
    pub fn put_gear(
        &mut self,
        owner: usize,
        kind: GearKind,
        pos: Point,
        squad: i32,
        goal: i32,
    ) -> i32 {
        let id = self.new_id();
        self.add_gear(id, owner, kind, pos, squad, goal);
        if let Some(gear) = self.walls.craft.gear.last_mut() {
            gear.site = 0;
        }
        id
    }

    /// Leans a ladder against its goal at once. False without a place for it.
    pub fn raise_ladder(&mut self, id: i32) -> bool {
        let Some(at) = self.gear_index(id) else {
            return false;
        };
        let gear = &self.walls.craft.gear[at];
        let Some((dir, foot)) = self.foot_of(gear.owner, gear.goal, gear.pos) else {
            return false;
        };
        let gear = &mut self.walls.craft.gear[at];
        (gear.dir, gear.pos, gear.work) = (dir, foot, RAISE);
        self.walls.craft.shown[gear.owner] = true;
        self.ways_changed();
        true
    }

    /// As if so many men had pushed against it.
    pub fn push_ladder(&mut self, id: i32, pushes: i32) {
        if let Some(at) = self.gear_index(id) {
            self.walls.craft.gear[at].push += pushes;
        }
    }

    /// A stone of a sling that comes down in the next step.
    pub fn drop_stone(&mut self, owner: usize, to: Point) {
        let id = self.new_id();
        self.walls.craft.stones.push(Stone {
            id,
            owner,
            from: to,
            to,
            start: self.tick,
            lands: self.tick,
        });
    }

    /// Uses up a number of the match, which goes on differently from here.
    pub fn draw_number(&mut self) -> i32 {
        self.rng.range(0, 99)
    }

    fn add_gear(
        &mut self,
        id: i32,
        owner: usize,
        kind: GearKind,
        pos: Point,
        squad: i32,
        goal: i32,
    ) {
        self.walls.craft.gear.push(Gear {
            id,
            owner,
            kind,
            squad,
            pos,
            hp: kind.data().hp,
            site: kind.data().work,
            work: 0,
            goal,
            dir: 0,
            burn: 0,
            push: 0,
            next: 0,
            climbers: Vec::new(),
            manned: self.tick,
            is_told: false,
        });
        self.walls.craft_revision += 1;
    }

    // ---- Looking things up ----

    fn gear_index(&self, id: i32) -> Option<usize> {
        let gear = &self.walls.craft.gear;
        gear.binary_search_by_key(&id, |gear| gear.id).ok()
    }

    pub(crate) fn gear(&self, id: i32) -> Option<&Gear> {
        self.gear_index(id).map(|at| &self.walls.craft.gear[at])
    }

    fn own_gear(&self, player: usize, id: i32) -> Result<usize, Reason> {
        let at = self.gear_index(id).ok_or(Reason::UnknownTarget)?;
        if self.walls.craft.gear[at].owner == player {
            Ok(at)
        } else {
            Err(Reason::NotYours)
        }
    }

    /// Whether a squad has its hands full and looks for no fight.
    pub(crate) fn serves(&self, squad: i32) -> bool {
        let craft = &self.walls.craft;
        if craft.dousing.iter().any(|dousing| dousing.squad == squad) {
            return true;
        }
        craft
            .gear
            .iter()
            .filter(|gear| gear.squad == squad)
            .any(|gear| match gear.kind {
                _ if gear.site > 0 => true,
                GearKind::Ladder | GearKind::Sling => true,
                GearKind::Ram => self.piece(gear.goal).is_some(),
                // Archers shoot from under their roof.
                GearKind::Shelter => self
                    .squad_index(squad)
                    .is_some_and(|at| !self.squads[at].kind.data().shoots && !self.is_on_top(at)),
            })
    }

    /// Whether a squad carries something heavy.
    pub(crate) fn carries(&self, squad: i32) -> bool {
        let mut gear = self.walls.craft.gear.iter();
        gear.any(|gear| gear.squad == squad && gear.site == 0 && gear.kind != GearKind::Sling)
    }

    /// Men of the crew with a hand on it. A shelter goes along on a crown as well.
    fn hands(&self, gear: &Gear) -> Vec<usize> {
        self.members(gear.squad)
            .filter(|&at| {
                let man = &self.soldiers[at];
                man.hp > 0
                    && man.pos.within(gear.pos, HANDS)
                    && (gear.kind == GearKind::Shelter || !self.walls.is_up(man.id))
            })
            .collect()
    }

    /// Hands on a site. With a master armourer everybody of the house on foot who stands by lends
    /// one, whatever else he does, as long as a sapper of the crew is there to tell him how.
    fn workforce(&self, gear: &Gear, crew: i32) -> i32 {
        if crew == 0 || !self.has(gear.owner, Advance::MasterArmourer) {
            return crew;
        }
        let helps = |man: &&Soldier| {
            man.owner == gear.owner
                && man.hp > 0
                && man.pos.within(gear.pos, HANDS)
                && !self.walls.is_up(man.id)
                && self
                    .squad(man.squad)
                    .is_some_and(|squad| !squad.flees && squad.kind.is_on_foot())
        };
        let all = self.soldiers.iter().filter(helps).count() as i32;
        all.clamp(crew, MOST_HANDS.max(crew))
    }

    /// Own sites with the hands that work on them right now.
    pub(crate) fn site_hands(&self, player: usize) -> Vec<(i32, i32)> {
        let gear = self.walls.craft.gear.iter();
        gear.filter(|gear| gear.owner == player && gear.site > 0)
            .map(|gear| {
                let crew = self.hands(gear).len() as i32;
                (gear.id, self.workforce(gear, crew))
            })
            .collect()
    }

    fn is_swarm_at(&self, at: Point) -> bool {
        let mut swarms = self.walls.craft.swarms.iter();
        swarms.any(|swarm| swarm.until > self.tick && swarm.at.within(at, BEES_REACH))
    }

    fn is_fire_lit(&self) -> bool {
        let mut fires = self.walls.craft.fires.iter();
        fires.any(|fire| fire.until > self.tick)
    }

    /// While anything burns, a closed way may open again.
    pub(crate) fn may_way_open(&self) -> bool {
        self.is_fire_lit()
    }

    /// Tiles closed by fire. Stone gates and walls stay as they are.
    pub(crate) fn fire_tiles(&self) -> Vec<usize> {
        let mut tiles = Vec::new();
        for fire in &self.walls.craft.fires {
            if fire.until <= self.tick {
                continue;
            }
            for tile in self.around_fire(fire.tile as usize) {
                let is_stone = |piece: &Piece| piece.is_up && piece.part.is_stone();
                if !self.walls.on(tile).is_some_and(is_stone) {
                    tiles.push(tile);
                }
            }
        }
        tiles
    }

    fn around_fire(&self, tile: usize) -> impl Iterator<Item = usize> + '_ {
        let (x, y) = self.walks[0].place_of(tile);
        std::iter::once((0, 0))
            .chain(NEIGHBOURS[..4].iter().copied())
            .filter_map(move |(dx, dy)| self.walks[0].index(x + dx, y + dy))
    }

    /// Where a ladder can stand before a piece: free ground beside it, nearest to a point.
    fn foot_of(&self, owner: usize, piece: i32, near: Point) -> Option<(usize, Point)> {
        let piece = self
            .piece(piece)
            .filter(|piece| piece.is_up && piece.owner != owner && piece.part.data().has_crown)?;
        self.ground_before(owner, piece, near)
    }

    /// Ground beside a piece to which a device gets from a point without crossing water.
    fn ground_before(&self, owner: usize, piece: &Piece, near: Point) -> Option<(usize, Point)> {
        self.places_before(owner, piece)
            .filter(|&(_, tile, _)| self.is_dry_way(owner, near, tile))
            .map(|(dir, _, place)| (dir, place))
            .min_by_key(|(_, place)| place.dist2(near))
    }

    /// Why there is no such ground: the water, if there is any behind it, or another reason.
    fn water_before(&self, owner: usize, piece: &Piece, other: Reason) -> Reason {
        let has_moat = self.walks.len() > 2;
        if has_moat && piece.is_up && self.places_before(owner, piece).next().is_some() {
            Reason::MoatStopsGear
        } else {
            other
        }
    }

    /// Free ground beside a piece: direction, tile and middle.
    fn places_before(
        &self,
        owner: usize,
        piece: &Piece,
    ) -> impl Iterator<Item = (usize, usize, Point)> + '_ {
        let walk = self.view(owner);
        let (x, y) = walk.place_of(piece.tile as usize);
        let is_taken = move |place: Point| {
            let mut gear = self.walls.craft.gear.iter();
            gear.any(|gear| gear.is_standing() && gear.pos == place)
        };
        (0..4).filter_map(move |dir| {
            let (dx, dy) = NEIGHBOURS[dir];
            let tile = walk.index(x + dx, y + dy)?;
            let place = Point::tile_center(x + dx, y + dy);
            let is_free = walk[tile] > 0 && !walk.is_crown_at(place) && !is_taken(place);
            is_free.then_some((dir, tile, place))
        })
    }

    /// Where something a sling can be aimed at is now.
    fn aim_at(&self, owner: usize, goal: i32) -> Option<Point> {
        if let Some(piece) = self.piece(goal) {
            return (piece.is_up && piece.owner != owner)
                .then(|| self.walks[0].center(piece.tile as usize));
        }
        if let Some(squad) = self.squad(goal) {
            return (squad.owner != owner).then_some(squad.anchor);
        }
        self.gear(goal)
            .filter(|gear| gear.owner != owner)
            .map(|gear| gear.pos)
    }

    // ---- Orders ----

    /// What an order of a siege would be answered with. The same checks as for the order. The
    /// state stays as it is, only the view of the land is that of the player meanwhile.
    pub fn plan_siege(&mut self, player: i32, kind: i32, operands: [i32; 4]) -> Reason {
        let Some(player) = usize::try_from(player).ok().filter(|player| *player < 2) else {
            return Reason::UnknownTarget;
        };
        if self.winner.is_some() {
            return Reason::MatchOver;
        }
        let side = self.side;
        self.look(player);
        let [a, b, c, d] = operands;
        let answer = match kind {
            command::BUILD_GEAR => self.site_for(player, a, b, c, d).map(|_| ()),
            command::USE_GEAR => self.goal_for(player, a, b).map(|_| ()),
            command::TAKE_GEAR => self.crew_for(player, a, b).map(|_| ()),
            command::THROW => self.throw_for(player, a, b, c).map(|_| ()),
            command::DOUSE => self.douse_for(player, a, b).map(|_| ()),
            command::DROP_STONES => self.stones_for(player, a).map(|_| ()),
            command::BUILD_POSTERN => self.postern_for(player, a).map(|_| ()),
            command::BUILD_CAMP => self.camp_for(player, a, b).map(|_| ()),
            command::BUILD_HOARDING => self.may_hoard(player, a),
            command::GARRISON => self.garrison_for(player, a, b),
            command::BUILD_OUTWORK => self.outwork_for(player, a, b).map(|_| ()),
            _ => Err(Reason::UnknownTarget),
        };
        self.side = side;
        answer.err().unwrap_or(Reason::Ok)
    }

    fn site_for(
        &self,
        player: usize,
        squad: i32,
        kind: i32,
        tile: i32,
        goal: i32,
    ) -> Result<Site, Reason> {
        let at = self.own_squad(player, squad)?;
        let kind = GearKind::from_id(kind).ok_or(Reason::UnknownTarget)?;
        if self.squads[at].kind != Troop::Sapper {
            return Err(Reason::NeedsSappers);
        }
        let (x, y) = unpack_tile(tile);
        let walk = self.view(player);
        let tile = walk.index(x, y).ok_or(Reason::OutsideMap)?;
        let place = Point::tile_center(x, y);
        self.may_stand_dry(kind, tile)?;
        let is_own_crown = self
            .walls
            .on(tile)
            .is_some_and(|piece| piece.owner == player && piece.part.data().has_crown);
        let has_ground = walk[tile] > 0
            && (!walk.is_crown_at(place) || (kind == GearKind::Shelter && is_own_crown));
        let mut others = self.walls.craft.gear.iter();
        let is_mine = |gear: &Gear| gear.squad == squad && gear.is_untouched();
        if self.map.terrain[tile].is_wet()
            || !has_ground
            || others.any(|gear| !is_mine(gear) && gear.pos.within(place, GEAR_GAP))
        {
            return Err(Reason::NoRoomForGear);
        }
        let mut pieces = self.walls.pieces.iter();
        if pieces.any(|piece| {
            let wall = self.walks[0].center(piece.tile as usize);
            piece.is_up && piece.owner != player && wall.within(place, WALL_GAP)
        }) {
            return Err(Reason::TooNearWall);
        }
        if goal != 0 {
            self.check_goal(player, kind, place, goal)?;
            self.needs_war()?;
        }
        self.may_serve_at(at, place)?;
        let from = walk.tile_of(self.squads[at].anchor);
        let ground = self.ground_of(player);
        let isle = ground.isle(ground.place(0, tile));
        let has_way =
            from.is_some_and(|from| ground.isles_from(ground.place(0, from)).contains(&isle));
        if !has_way {
            return Err(Reason::Unreachable);
        }
        if !self.can_pay(player, &kind.data().cost) {
            return Err(Reason::NotEnoughGoods);
        }
        Ok(Site {
            squad: at,
            kind,
            place,
            goal,
        })
    }

    /// Whether gear at a place can be used against something.
    fn check_goal(
        &self,
        player: usize,
        kind: GearKind,
        from: Point,
        goal: i32,
    ) -> Result<(), Reason> {
        let piece = self.piece(goal);
        if piece.is_some_and(|piece| piece.owner == player) {
            return Err(Reason::UnknownTarget);
        }
        match kind {
            GearKind::Shelter => Err(Reason::UnknownTarget),
            GearKind::Ladder => {
                let piece = piece.ok_or(Reason::LadderNeedsStone)?;
                if !piece.part.data().has_crown {
                    return Err(Reason::LadderNeedsStone);
                }
                let foot = self.foot_of(player, goal, from);
                foot.map(|_| ())
                    .ok_or_else(|| self.water_before(player, piece, Reason::NoRoomForGear))
            }
            GearKind::Ram => {
                let piece = piece.filter(|piece| piece.is_up);
                let piece = piece.ok_or(Reason::UnknownTarget)?;
                let before = self.ground_before(player, piece, from);
                before
                    .map(|_| ())
                    .ok_or_else(|| self.water_before(player, piece, Reason::Unreachable))
            }
            GearKind::Sling => {
                let place = self.aim_at(player, goal).ok_or(Reason::UnknownTarget)?;
                let way = place.dist(from);
                ((SLING_NEAR..=SLING_FAR).contains(&way))
                    .then_some(())
                    .ok_or(Reason::TooFarAway)
            }
        }
    }

    pub(crate) fn order_gear(
        &mut self,
        player: usize,
        squad: i32,
        kind: i32,
        tile: i32,
        goal: i32,
    ) -> Result<(), Reason> {
        let site = self.site_for(player, squad, kind, tile, goal)?;
        self.leave_gear(squad, |gear| is_same_hand(gear.kind, site.kind));
        self.pay(player, &site.kind.data().cost);
        let id = self.new_id();
        self.add_gear(id, player, site.kind, site.place, squad, site.goal);
        self.go_to(site.squad, site.place);
        Ok(())
    }

    /// The squad goes to a place on the ground or on an own crown and keeps its gear.
    fn go_to(&mut self, squad: usize, place: Point) {
        if self.may_serve_at(squad, place).is_err() {
            return;
        }
        if let Some(target) = self.place_beside(squad, place) {
            self.give_order(squad, Order::Move, None, target);
        }
    }

    /// Where a squad stands that serves gear at a place.
    fn place_beside(&self, squad: usize, place: Point) -> Option<Point> {
        let tile = self.walk().tile_of(place);
        match tile.filter(|_| self.walk().crown_at(place) & (CROWN | GATE) == CROWN) {
            Some(tile) => self.place_on_top(squad, tile).ok(),
            None => self.free_target(squad, place),
        }
    }

    /// In peace neither gear nor its crew comes near the hostile castle.
    fn may_serve_at(&self, squad: usize, place: Point) -> Result<(), Reason> {
        self.needs_war().or_else(|_| {
            let player = self.squads[squad].owner;
            let beside = self.place_beside(squad, place).unwrap_or(place);
            self.may_go_to(player, place)?;
            self.may_go_to(player, beside)
        })
    }

    fn crew_for(&self, player: usize, squad: i32, gear: i32) -> Result<(usize, usize), Reason> {
        let at = self.own_squad(player, squad)?;
        let number = self.own_gear(player, gear)?;
        let gear = &self.walls.craft.gear[number];
        let kind = self.squads[at].kind;
        if !kind.is_on_foot() {
            return Err(Reason::RidersServeNoGear);
        }
        if gear.site > 0 && kind != Troop::Sapper {
            return Err(Reason::NeedsSappers);
        }
        if gear.is_standing() {
            return Err(Reason::UnknownTarget);
        }
        if (self.members(squad).len() as i32) < CREW_MIN {
            return Err(Reason::TooFewMen);
        }
        self.may_serve_at(at, gear.pos)?;
        Ok((at, number))
    }

    /// Without a number the squad leaves what it has.
    pub(crate) fn order_crew(&mut self, player: usize, squad: i32, id: i32) -> Result<(), Reason> {
        if id == 0 {
            self.own_squad(player, squad)?;
            self.leave_gear(squad, |_| true);
            return Ok(());
        }
        let (at, number) = self.crew_for(player, squad, id)?;
        let Gear { kind, pos, .. } = self.walls.craft.gear[number];
        self.leave_gear(squad, |gear| gear.id != id && is_same_hand(gear.kind, kind));
        // Leaving may have taken another one out of the list.
        let Some(number) = self.gear_index(id) else {
            return Err(Reason::UnknownTarget);
        };
        self.walls.craft.gear[number].squad = squad;
        self.go_to(at, pos);
        Ok(())
    }

    /// Lets go of gear. What nobody has worked on yet is taken back.
    pub(crate) fn leave_gear(&mut self, squad: i32, goes: impl Fn(&Gear) -> bool) {
        let craft = &mut self.walls.craft;
        if craft.gear.is_empty() {
            return;
        }
        let mut back = Vec::new();
        let tick = self.tick;
        craft.gear.retain_mut(|gear| {
            if gear.squad != squad || !goes(gear) {
                return true;
            }
            gear.squad = 0;
            gear.manned = tick;
            if gear.is_untouched() {
                back.push((gear.owner, gear.kind));
            }
            !gear.is_untouched()
        });
        self.walls.craft_revision += 1;
        for (owner, kind) in back {
            self.receive(owner, &kind.data().cost);
        }
    }

    /// Whoever goes to fight or away lets go of everything but the roof archers shoot from.
    pub(crate) fn let_go(&mut self, squad: i32) {
        let shoots = self
            .squad(squad)
            .is_some_and(|squad| squad.kind.data().shoots);
        self.leave_gear(squad, |gear| {
            !(shoots && gear.kind == GearKind::Shelter && gear.site == 0)
        });
    }

    /// Sites and slings stay behind when the squad is sent elsewhere.
    pub(crate) fn walk_away(&mut self, squad: i32) {
        self.leave_gear(squad, |gear| gear.site > 0 || gear.kind == GearKind::Sling);
        for gear in &mut self.walls.craft.gear {
            if gear.squad == squad {
                // Whoever leads his ram away does not want it back at the wall by itself.
                gear.goal = 0;
            }
        }
    }

    fn goal_for(&self, player: usize, gear: i32, goal: i32) -> Result<usize, Reason> {
        let number = self.own_gear(player, gear)?;
        let gear = &self.walls.craft.gear[number];
        if gear.is_standing() {
            return Err(Reason::UnknownTarget);
        }
        self.check_goal(player, gear.kind, gear.pos, goal)?;
        if (self.members(gear.squad).len() as i32) < CREW_MIN {
            return Err(Reason::TooFewMen);
        }
        self.own_squad(player, gear.squad)?;
        self.needs_war()?;
        Ok(number)
    }

    pub(crate) fn use_gear(&mut self, player: usize, id: i32, goal: i32) -> Result<(), Reason> {
        let number = self.goal_for(player, id, goal)?;
        let gear = &mut self.walls.craft.gear[number];
        let is_new = std::mem::replace(&mut gear.goal, goal) != goal;
        if gear.kind == GearKind::Ladder && is_new {
            gear.work = 0;
        }
        self.walls.craft_revision += 1;
        self.bring_gear(id);
        Ok(())
    }

    /// Sends the crew where its gear is needed. In peace that is nowhere.
    fn bring_gear(&mut self, id: i32) {
        if self.is_truce() {
            return;
        }
        let Some(gear) = self.gear(id).filter(|gear| gear.site == 0) else {
            return;
        };
        let (kind, owner, goal, pos) = (gear.kind, gear.owner, gear.goal, gear.pos);
        let Some(at) = self.squad_index(gear.squad) else {
            return;
        };
        let place = match kind {
            GearKind::Ladder => self.foot_of(owner, goal, pos).map(|(_, foot)| foot),
            GearKind::Ram => self
                .piece(goal)
                .and_then(|piece| self.ground_before(owner, piece, pos))
                .map(|(_, foot)| foot),
            GearKind::Sling => (!self.squads[at].anchor.within(pos, HANDS / 2)).then_some(pos),
            GearKind::Shelter => None,
        };
        let is_there = |place: &Point| place.within(self.squads[at].anchor, UNIT / 2);
        if let Some(place) = place.filter(|place| !is_there(place)) {
            self.look_as(at);
            self.go_to(at, place);
        }
    }

    fn throw_for(
        &self,
        player: usize,
        squad: i32,
        what: i32,
        tile: i32,
    ) -> Result<(Thrown, Point), Reason> {
        let at = self.own_squad(player, squad)?;
        let what = Thrown::from_id(what).ok_or(Reason::UnknownTarget)?;
        if self.squads[at].kind.data().spacing > 100 {
            return Err(Reason::RidersServeNoGear);
        }
        let (x, y) = unpack_tile(tile);
        let walk = &self.walks[0];
        let tile = walk.index(x, y).ok_or(Reason::OutsideMap)?;
        let place = Point::tile_center(x, y);
        let reach = THROW_REACH + i32::from(self.is_on_top(at)) * CROWN_REACH;
        let side = player as i32;
        let is_near = |rests: bool, by: i32, other: Point| {
            rests && (by == side || by == NOBODY) && other.within(place, APART)
        };
        let price = match what {
            Thrown::Pitch => {
                let is_open = match self.walls.on(tile).filter(|piece| piece.is_up) {
                    Some(piece) => has_wood(piece.part) || self.is_hoarded(piece.id),
                    None => walk[tile] > 0,
                };
                if self.map.terrain[tile].is_wet() || !is_open {
                    // What burns already is not simply blocked.
                    let burns = self.fire_tiles().contains(&tile);
                    return Err(if burns {
                        Reason::BurnedJustNow
                    } else {
                        Reason::NoRoomForGear
                    });
                }
                let mut fires = self.walls.craft.fires.iter();
                if fires.any(|fire| {
                    let rests = fire.until + FIRE_REST > self.tick;
                    is_near(rests, fire.by, walk.center(fire.tile as usize))
                }) {
                    return Err(Reason::BurnedJustNow);
                }
                PITCH_COST
            }
            Thrown::Bees => {
                let mut swarms = self.walls.craft.swarms.iter();
                if swarms.any(|swarm| {
                    let rests = swarm.until + BEES_REST > self.tick;
                    is_near(rests, swarm.by, swarm.at)
                }) {
                    return Err(Reason::BeesStillHere);
                }
                BEES_COST
            }
        };
        if !self.nearest_member(at, place).within(place, reach) {
            return Err(Reason::TooFarAway);
        }
        if !self.can_pay(player, &price) {
            return Err(Reason::NotEnoughGoods);
        }
        self.needs_war()?;
        Ok((what, place))
    }

    pub(crate) fn throw(
        &mut self,
        player: usize,
        squad: i32,
        what: i32,
        tile: i32,
    ) -> Result<(), Reason> {
        let (what, place) = self.throw_for(player, squad, what, tile)?;
        self.walls.craft_revision += 1;
        match what {
            Thrown::Bees => {
                self.pay(player, &BEES_COST);
                let until = self.tick + BEES;
                let by = player as i32;
                let at = place;
                self.walls.craft.swarms.push(Swarm { at, until, by });
            }
            Thrown::Pitch => {
                self.pay(player, &PITCH_COST);
                self.light_by(player as i32, place);
            }
        }
        Ok(())
    }

    /// Burning pitch on a tile that nobody threw.
    pub fn light(&mut self, place: Point) {
        self.light_by(NOBODY, place);
    }

    fn light_by(&mut self, by: i32, place: Point) {
        let Some(tile) = self.walks[0].tile_of(place) else {
            return;
        };
        self.walls.craft.fires.push(Fire {
            tile: tile as u32,
            until: self.tick + FIRE,
            by,
        });
        let mut news = Vec::new();
        for gear in &mut self.walls.craft.gear {
            if gear.site == 0 && gear.pos.within(place, CATCHES) {
                gear.burn = BURN;
                news.push((EventKind::GearBurns, gear.owner, gear.pos, gear.kind.id()));
            }
        }
        for tile in self.around_fire(tile).collect::<Vec<_>>() {
            let Some(piece) = self.walls.on(tile) else {
                continue;
            };
            let (id, owner, part) = (piece.id, piece.owner, piece.part.id());
            let catches = piece.is_up && has_wood(piece.part);
            let has_hoarding = self.light_hoarding(id);
            let blazes = &mut self.walls.craft.blazes;
            let is_new = catches && !blazes.iter().any(|blaze| blaze.piece == id);
            if is_new {
                blazes.push(Blaze {
                    piece: id,
                    until: self.tick + BURN,
                });
            }
            if is_new || has_hoarding {
                let at = self.walks[0].center(tile);
                news.push((EventKind::WallBurns, owner, at, part));
            }
        }
        for (kind, owner, at, value) in news {
            self.emit(kind, owner, at, value);
        }
        self.ways_changed();
    }

    /// Whether anything around a place can be put out.
    fn burns_around(&self, place: Point) -> bool {
        let craft = &self.walls.craft;
        let is_near = |at: Point| at.within(place, DOUSE_REACH);
        craft
            .fires
            .iter()
            .any(|fire| fire.until > self.tick && is_near(self.walks[0].center(fire.tile as usize)))
            || craft
                .gear
                .iter()
                .any(|gear| gear.burn > 0 && is_near(gear.pos))
            || craft
                .blazes
                .iter()
                .any(|blaze| self.piece_center(blaze.piece).is_some_and(is_near))
            || self
                .burning_hoardings()
                .into_iter()
                .any(|(_, at)| is_near(at))
    }

    fn piece_center(&self, id: i32) -> Option<Point> {
        self.piece(id)
            .map(|piece| self.walks[0].center(piece.tile as usize))
    }

    fn douse_for(&self, player: usize, squad: i32, tile: i32) -> Result<(usize, usize), Reason> {
        let at = self.own_squad(player, squad)?;
        if self.squads[at].kind.data().spacing > 100 {
            return Err(Reason::RidersServeNoGear);
        }
        let (x, y) = unpack_tile(tile);
        let tile = self.walks[0].index(x, y).ok_or(Reason::OutsideMap)?;
        let place = Point::tile_center(x, y);
        if !self.burns_around(place) {
            return Err(Reason::NothingBurns);
        }
        // Whoever stands beside it already may put it out.
        if !self.nearest_member(at, place).within(place, HANDS) {
            self.may_serve_at(at, place)?;
        }
        Ok((at, tile))
    }

    pub(crate) fn order_douse(
        &mut self,
        player: usize,
        squad: i32,
        tile: i32,
    ) -> Result<(), Reason> {
        let (at, tile) = self.douse_for(player, squad, tile)?;
        let place = self.walks[0].center(tile);
        // Told twice, they do not begin anew.
        let has_begun = self.walls.craft.dousing.iter().any(|dousing| {
            let at = self.walks[0].center(dousing.tile as usize);
            dousing.squad == squad && at.within(place, DOUSE_REACH)
        });
        if has_begun {
            return Ok(());
        }
        if !self.nearest_member(at, place).within(place, HANDS) {
            let target = self.free_target(at, place).ok_or(Reason::Unreachable)?;
            self.give_order(at, Order::Move, None, target);
        }
        self.end_dousing(squad);
        self.walls.craft.dousing.push(Dousing {
            squad,
            tile: tile as u32,
            done: 0,
        });
        self.walls.craft_revision += 1;
        Ok(())
    }

    /// A new order ends it.
    pub(crate) fn end_dousing(&mut self, squad: i32) {
        let dousing = &mut self.walls.craft.dousing;
        dousing.retain(|dousing| dousing.squad != squad);
    }

    fn stones_for(&self, player: usize, squad: i32) -> Result<(), Reason> {
        self.own_squad(player, squad)?;
        let men = self.men_on_pieces(player, |id| id == squad);
        let is_enough = men.iter().any(|load| self.is_load(load));
        is_enough.then_some(()).ok_or(Reason::TooFewOnPiece)?;
        self.needs_war()
    }

    pub(crate) fn order_stones(
        &mut self,
        player: usize,
        squad: i32,
        is_on: bool,
    ) -> Result<(), Reason> {
        if is_on {
            self.stones_for(player, squad)?;
        } else {
            self.own_squad(player, squad)?;
        }
        let droppers = &mut self.walls.craft.droppers;
        match (droppers.binary_search(&squad), is_on) {
            (Err(at), true) => droppers.insert(at, squad),
            (Ok(at), false) => {
                droppers.remove(at);
            }
            _ => {}
        }
        self.walls.craft_revision += 1;
        Ok(())
    }

    fn postern_for(&self, player: usize, tile: i32) -> Result<usize, Reason> {
        let (at, becomes) = self.place_for_part(player, false, tile)?;
        if becomes != WallPart::Gate {
            return Err(Reason::NeedsStoneWall);
        }
        if self.bill(player, &POSTERN_COST).is_none() {
            return Err(Reason::NotEnoughGoods);
        }
        Ok(at)
    }

    pub(crate) fn build_postern(&mut self, player: usize, tile: i32) -> Result<(), Reason> {
        let at = self.postern_for(player, tile)?;
        let bill = self
            .bill(player, &POSTERN_COST)
            .ok_or(Reason::NotEnoughGoods)?;
        let id = self.begin_part(at, WallPart::Gate);
        self.settle(player, &bill, &[id], &POSTERN_COST);
        let posterns = &mut self.walls.craft.posterns;
        if let Err(at) = posterns.binary_search(&id) {
            posterns.insert(at, id);
        }
        self.walls.craft_revision += 1;
        Ok(())
    }

    pub(crate) fn is_postern(&self, piece: i32) -> bool {
        self.walls.craft.posterns.binary_search(&piece).is_ok()
    }

    // ---- One step ----

    pub(crate) fn step_siege(&mut self) {
        if self.walls.craft.is_empty() {
            return;
        }
        let squads = &self.squads;
        let droppers = &mut self.walls.craft.droppers;
        droppers.retain(|&id| squads.binary_search_by_key(&id, |squad| squad.id).is_ok());
        if !self.walls.craft.is_busy() && self.walls.craft.droppers.is_empty() {
            return;
        }
        self.walls.craft_revision += 1;
        let tick = self.tick;
        let fires = &mut self.walls.craft.fires;
        let mut has_changed = fires.iter().any(|fire| fire.until == tick);
        fires.retain(|fire| fire.until + FIRE_REST > tick);
        self.walls
            .craft
            .swarms
            .retain(|swarm| swarm.until + BEES_REST > tick);
        has_changed |= self.step_dousing();
        if has_changed {
            // The men below know at once where they can go.
            self.ways_changed();
        }
        self.burn_men();
        self.sting_men();
        self.step_gear();
        if tick % STONES_EVERY == 0 {
            self.drop_stones();
        }
        self.land_stones();
        let shown = [0, 1].map(|side| self.gets_onto_foreign_crowns(side));
        if shown != self.walls.craft.shown {
            self.walls.craft.shown = shown;
            self.ways_changed();
        }
    }

    /// A ladder leads up, or men of this side are still up there.
    fn gets_onto_foreign_crowns(&self, side: usize) -> bool {
        let mut gear = self.walls.craft.gear.iter();
        gear.any(|gear| gear.owner == side && gear.is_standing())
            || (!self.walls.up.is_empty()
                && self.soldiers.iter().any(|man| {
                    man.owner == side
                        && self.walls.is_up(man.id)
                        && self
                            .piece_at(man.pos)
                            .is_some_and(|piece| piece.owner != side)
                }))
    }

    pub(crate) fn piece_at(&self, place: Point) -> Option<&Piece> {
        let tile = self.walks[0].tile_of(place)?;
        self.walls.on(tile)
    }

    /// True if a fire on the ground went out.
    fn step_dousing(&mut self) -> bool {
        let mut has_changed = false;
        for mut dousing in std::mem::take(&mut self.walls.craft.dousing) {
            let place = self.walks[0].center(dousing.tile as usize);
            let Some(at) = self.squad_index(dousing.squad) else {
                continue;
            };
            if self.squads[at].flees || !self.burns_around(place) {
                continue;
            }
            let man = self.nearest_member(at, place);
            if man.within(place, HANDS) && !self.is_swarm_at(man) {
                dousing.done += 1;
            }
            if dousing.done < DOUSE {
                self.walls.craft.dousing.push(dousing);
                continue;
            }
            has_changed |= self.put_out(place);
            let owner = self.squads[at].owner;
            self.emit(EventKind::FireOut, owner, place, 0);
        }
        has_changed
    }

    fn put_out(&mut self, place: Point) -> bool {
        let tick = self.tick;
        let is_near = |at: Point| at.within(place, DOUSE_REACH);
        let mut has_changed = false;
        for fire in &mut self.walls.craft.fires {
            if fire.until > tick && is_near(self.walks[0].center(fire.tile as usize)) {
                fire.until = tick;
                has_changed = true;
            }
        }
        for gear in &mut self.walls.craft.gear {
            if is_near(gear.pos) {
                gear.burn = 0;
            }
        }
        let mut blazes = std::mem::take(&mut self.walls.craft.blazes);
        blazes.retain(|blaze| !self.piece_center(blaze.piece).is_some_and(is_near));
        self.walls.craft.blazes = blazes;
        self.save_hoardings(place, DOUSE_REACH);
        has_changed
    }

    /// Whoever stands in the fire is hurt and gets out as fast as he can.
    fn burn_men(&mut self) {
        let tiles = self.fire_tiles();
        if tiles.is_empty() {
            return;
        }
        let burning: Vec<usize> = (0..self.soldiers.len())
            .filter(|&at| {
                let man = &self.soldiers[at];
                let tile = self.walks[0].tile_of(man.pos);
                tile.is_some_and(|tile| tiles.contains(&tile)) && !self.walls.is_up(man.id)
            })
            .collect();
        if burning.is_empty() {
            return;
        }
        let mut crowd = Crowd::new(self.map.size, &self.soldiers);
        for at in burning {
            self.wound(at, FIRE_HARM);
            self.look(self.soldiers[at].owner);
            self.leave_fire(at, &tiles, &mut crowd);
        }
    }

    /// Whoever has bees around him strikes no blow and shoots no arrow.
    fn sting_men(&mut self) {
        let tick = self.tick;
        if !self
            .walls
            .craft
            .swarms
            .iter()
            .any(|swarm| swarm.until > tick)
        {
            return;
        }
        for squad in 0..self.squads.len() {
            for at in self.members(self.squads[squad].id) {
                if self.is_stung(squad, at) {
                    let man = &mut self.soldiers[at];
                    man.cooldown = man.cooldown.max(STUNG);
                }
            }
        }
    }

    /// Bees around a man, or around the place he belongs to.
    pub(crate) fn is_stung(&self, squad: usize, at: usize) -> bool {
        if self.walls.craft.swarms.is_empty() {
            return false;
        }
        if self.is_swarm_at(self.soldiers[at].pos) {
            return true;
        }
        let Squad {
            anchor, target, id, ..
        } = &self.squads[squad];
        let rests = anchor == target;
        rests && {
            let count = self.members(*id).len();
            self.is_swarm_at(self.slot_point(squad, count, self.soldiers[at].slot))
        }
    }

    /// The nearest swarm around a man.
    pub(crate) fn swarm_around(&self, at: Point) -> Option<Point> {
        let swarms = self.walls.craft.swarms.iter();
        swarms
            .filter(|swarm| swarm.until > self.tick && swarm.at.within(at, BEES_REACH))
            .map(|swarm| swarm.at)
            .min_by_key(|swarm| swarm.dist2(at))
    }

    /// Every device has its turn. What it does to others happens afterwards.
    fn step_gear(&mut self) {
        let mut outcome = Outcome::default();
        for at in 0..self.walls.craft.gear.len() {
            let mut gear = self.walls.craft.gear[at].clone();
            self.step_device(&mut gear, &mut outcome);
            self.walls.craft.gear[at] = gear;
        }
        let tick = self.tick;
        let mut blazes = std::mem::take(&mut self.walls.craft.blazes);
        blazes.retain(|blaze| blaze.until >= tick && self.piece(blaze.piece).is_some());
        for blaze in &blazes {
            outcome.blows.push((blaze.piece, BURN_HARM));
        }
        self.walls.craft.blazes = blazes;

        self.remove_gear(outcome.lost);
        for (piece, damage) in outcome.blows {
            self.hurt_wall(piece, damage);
        }
        if !outcome.raised.is_empty() {
            self.ways_changed();
        }
        for id in outcome.raised {
            self.climb_up(id);
        }
        for id in outcome.finished {
            self.bring_gear(id);
        }
        if tick % SECOND == 0 {
            self.tend_gear();
        }
    }

    /// A crew that bees or fire drove away goes back to its gear, and on to its goal with it.
    fn tend_gear(&mut self) {
        let mut left = Vec::new();
        for gear in &self.walls.craft.gear {
            let Some(at) = self.squad_index(gear.squad) else {
                continue;
            };
            let rests = self.squads[at].order == Order::Idle && !self.squads[at].flees;
            if !rests || gear.is_standing() || self.is_swarm_at(gear.pos) {
                continue;
            }
            let is_manned = self.hands(gear).len() as i32 >= CREW_MIN;
            if !is_manned {
                left.push((gear.id, Some((at, gear.pos))));
            } else if gear.goal != 0 && gear.site == 0 && gear.work == 0 {
                left.push((gear.id, None));
            }
        }
        for (id, back) in left {
            match back {
                Some((at, place)) if !self.squads[at].anchor.within(place, HANDS / 2) => {
                    self.look_as(at);
                    self.go_to(at, place);
                }
                Some(_) => {}
                None => self.bring_gear(id),
            }
        }
    }

    fn step_device(&mut self, gear: &mut Gear, outcome: &mut Outcome) {
        let tick = self.tick;
        if self.squad_index(gear.squad).is_none() {
            gear.squad = 0;
        }
        let hands = self.hands(gear);
        let is_stung = self.is_swarm_at(gear.pos);
        let crew = if is_stung { 0 } else { hands.len() as i32 };
        let is_manned = if gear.is_standing() {
            const NEAR: i32 = 4 * UNIT;
            self.soldiers
                .iter()
                .any(|man| man.owner == gear.owner && man.hp > 0 && man.pos.within(gear.pos, NEAR))
        } else {
            !hands.is_empty()
        };
        if is_manned {
            gear.manned = tick;
        }
        let alone = tick - gear.manned;
        if alone == DECAY_NOTICE {
            let kind = gear.kind.id();
            self.emit(EventKind::GearDecays, gear.owner, gear.pos, kind);
        }
        if gear.burn > 0 {
            gear.burn -= 1;
            gear.hp -= BURN_HARM;
        }
        if gear.site > 0 {
            for &man in &hands {
                self.keep_busy(man);
            }
            gear.site = (gear.site - self.workforce(gear, crew)).max(0);
            if gear.site == 0 {
                self.emit(EventKind::GearReady, gear.owner, gear.pos, gear.kind.id());
                outcome.finished.push(gear.id);
            }
        } else {
            match gear.kind {
                GearKind::Ladder if gear.is_standing() => self.lean(gear),
                GearKind::Ladder => self.raise(gear, crew, outcome),
                GearKind::Ram => {
                    self.carry(gear, crew);
                    self.ram(gear, crew, outcome);
                }
                GearKind::Sling => {
                    for &man in hands.iter().take(CREW_MOST as usize) {
                        self.keep_busy(man);
                    }
                    self.sling(gear, crew);
                }
                GearKind::Shelter => self.carry(gear, crew),
            }
        }
        self.hack_at(gear);
        let is_leaning = gear.is_standing();
        let has_no_wall = is_leaning && self.piece(gear.goal).is_none();
        let is_pushed = is_leaning && gear.push >= gear.topples_at(tick);
        if gear.hp <= 0 || has_no_wall || is_pushed || alone >= DECAY {
            outcome.lost.push(gear.clone());
        }
    }

    fn keep_busy(&mut self, man: usize) {
        let man = &mut self.soldiers[man];
        man.cooldown = man.cooldown.max(BUSY);
    }

    /// Follows its crew, on ground where it can stand.
    fn carry(&mut self, gear: &mut Gear, crew: i32) {
        /// It catches up with whoever is a little ahead.
        const HURRY: i32 = 5 * CARRY_SPEED / 4;
        const LOOSE: i32 = UNIT / 8;
        let Some(squad) = self.squad_index(gear.squad).filter(|_| crew >= CREW_MIN) else {
            return;
        };
        let center = self.squad_center(squad);
        if gear.pos.within(center, LOOSE) {
            return;
        }
        self.look_with(gear);
        let goal = if path::walkable_line(self.walk(), gear.pos, center) {
            center
        } else {
            let anchor = self.nearest_member(squad, center);
            let Some(tile) = self.walk().tile_of(anchor) else {
                return;
            };
            let field = self.field(FieldKey::Tile(tile));
            self.way_ahead(&field, gear.pos)
        };
        let next = gear.pos.towards(goal, HURRY);
        let is_plain_crown = self.walk().crown_at(next) & (CROWN | GATE) == CROWN;
        if path::can_step(self.walk(), gear.pos, next)
            && (!is_plain_crown || gear.kind == GearKind::Shelter)
        {
            gear.pos = next;
        }
    }

    fn ram(&mut self, gear: &mut Gear, crew: i32, outcome: &mut Outcome) {
        if crew < CREW_MIN || self.is_truce() {
            return;
        }
        let reach = i64::from(RAM_REACH).pow(2);
        let target = self
            .walls
            .pieces
            .iter()
            .filter(|piece| piece.is_up && piece.owner != gear.owner)
            .map(|piece| {
                let place = self.walks[0].center(piece.tile as usize);
                (piece.id != gear.goal, place.dist2(gear.pos), piece.id)
            })
            .filter(|&(_, way, _)| way <= reach)
            .min();
        let Some((_, _, piece)) = target else {
            gear.work = 0;
            return;
        };
        gear.work += crew.min(CREW_MOST);
        if gear.work < RAM_WORK {
            return;
        }
        gear.work = 0;
        outcome.blows.push((piece, RAM_HIT));
        self.tell(gear, EventKind::RamAtWall);
    }

    /// Lets the enemy know once.
    fn tell(&mut self, gear: &mut Gear, kind: EventKind) {
        if !std::mem::replace(&mut gear.is_told, true) {
            self.emit(kind, 1 - gear.owner, gear.pos, gear.id);
        }
    }

    fn sling(&mut self, gear: &mut Gear, crew: i32) {
        /// Centimetres of a tile, and the pull of the earth in centimetres per second squared.
        const TILE: i32 = 400;
        const PULL: i32 = 981;
        const SHORTEST: i32 = SECOND;
        if crew < CREW_MIN || self.is_truce() {
            return;
        }
        gear.work = (gear.work + 1).min(SLING_EVERY);
        let Some(goal) = self.sling_goal(gear).filter(|_| gear.work == SLING_EVERY) else {
            return;
        };
        gear.work = 0;
        let way = goal.dist(gear.pos) * TILE / UNIT;
        let flight = (200 * way / PULL).isqrt().max(SHORTEST);
        let roll = self.rng.range(0, 99);
        let beside = if roll < SLING_AIM {
            0
        } else if roll < (100 + SLING_AIM) / 2 {
            UNIT
        } else {
            -UNIT
        };
        let is_flat = (goal.x - gear.pos.x).abs() > (goal.y - gear.pos.y).abs();
        let to = if is_flat {
            Point::new(goal.x, goal.y + beside)
        } else {
            Point::new(goal.x + beside, goal.y)
        };
        let id = self.new_id();
        self.walls.craft.stones.push(Stone {
            id,
            owner: gear.owner,
            from: gear.pos,
            to,
            start: self.tick,
            lands: self.tick + flight,
        });
        self.tell(gear, EventKind::SlingAtWall);
    }

    /// What it was aimed at. When that is gone or out of reach, the nearest group of the enemy.
    fn sling_goal(&self, gear: &Gear) -> Option<Point> {
        let in_reach = |place: &Point| (SLING_NEAR..=SLING_FAR).contains(&place.dist(gear.pos));
        self.aim_at(gear.owner, gear.goal)
            .filter(in_reach)
            .or_else(|| {
                let squads = self.squads.iter();
                squads
                    .filter(|squad| squad.owner != gear.owner)
                    .map(|squad| squad.anchor)
                    .filter(in_reach)
                    .min_by_key(|place| place.dist2(gear.pos))
            })
    }

    fn raise(&mut self, gear: &mut Gear, crew: i32, outcome: &mut Outcome) {
        let foot = self.foot_of(gear.owner, gear.goal, gear.pos);
        let foot = foot.filter(|(_, foot)| foot.within(gear.pos, HANDS));
        let Some((dir, foot)) = foot else {
            gear.work = 0;
            self.carry(gear, crew);
            return;
        };
        if crew < CREW_MIN || self.is_truce() {
            return;
        }
        gear.work += 1;
        if gear.is_standing() {
            (gear.dir, gear.pos) = (dir, foot);
            self.walls.craft.shown[gear.owner] = true;
            self.tell(gear, EventKind::LadderAtWall);
            outcome.raised.push(gear.id);
        }
    }

    /// The crew that raised a ladder goes up first. From then on it is free for everybody.
    fn climb_up(&mut self, id: i32) {
        let Some(number) = self.gear_index(id) else {
            return;
        };
        let gear = &mut self.walls.craft.gear[number];
        let (squad, goal) = (std::mem::take(&mut gear.squad), gear.goal);
        let owner = gear.owner;
        let tile = self.piece(goal).map(|piece| piece.tile as usize);
        let Some((at, tile)) = self.squad_index(squad).zip(tile) else {
            return;
        };
        self.look(owner);
        if let Ok(target) = self.place_on_top(at, tile) {
            self.give_order(at, Order::Move, None, target);
        }
    }

    /// Men above push against a ladder. Without them it is set upright again.
    fn lean(&mut self, gear: &mut Gear) {
        let tick = self.tick;
        gear.climbers.retain(|climber| tick - climber.1 < CLIMB);
        let men = self.soldiers.iter().filter(|man| {
            man.owner != gear.owner
                && man.hp > 0
                && self.walls.is_up(man.id)
                && self
                    .piece_at(man.pos)
                    .is_some_and(|piece| piece.id == gear.goal)
                && !self.is_swarm_at(man.pos)
        });
        let pushing = men.count() as i32;
        gear.push = if pushing > 0 {
            gear.push + pushing
        } else {
            (gear.push - 1).max(0)
        };
    }

    /// Hostile men with free hands beside it strike at it.
    fn hack_at(&mut self, gear: &mut Gear) {
        if self.is_truce() {
            return;
        }
        let is_above = self.piece_at(gear.pos).is_some_and(|piece| piece.is_up);
        for at in 0..self.soldiers.len() {
            let man = &self.soldiers[at];
            if man.owner == gear.owner
                || man.hp <= 0
                || man.cooldown > 0
                || man.activity == Activity::Fight
                || !man.pos.within(gear.pos, HACK_REACH)
                || self.walls.is_up(man.id) != is_above
            {
                continue;
            }
            gear.hp -= hack(man.kind);
            let man = &mut self.soldiers[at];
            man.cooldown = man.kind.data().cooldown;
            man.activity = Activity::Fight;
        }
    }

    /// Takes hit points from gear. It is gone in the next step.
    pub fn hurt_gear(&mut self, id: i32, damage: i32) {
        if let Some(at) = self.gear_index(id) {
            let gear = &mut self.walls.craft.gear[at];
            gear.hp -= damage;
            let (owner, pos) = (gear.owner, gear.pos);
            self.alert(EventKind::UnderAttack, owner, pos);
        }
    }

    fn remove_gear(&mut self, lost: Vec<Gear>) {
        if lost.is_empty() {
            return;
        }
        let gone = |gear: &Gear| lost.iter().any(|lost| lost.id == gear.id);
        self.walls.craft.gear.retain(|gear| !gone(gear));
        let mut has_closed = false;
        for gear in lost {
            let is_ladder = gear.is_standing();
            has_closed |= is_ladder;
            if gear.is_untouched() && gear.hp > 0 {
                self.receive(gear.owner, &gear.kind.data().cost);
            } else {
                let news = if is_ladder {
                    EventKind::LadderFell
                } else {
                    EventKind::GearLost
                };
                self.emit(news, gear.owner, gear.pos, gear.kind.id());
            }
            if is_ladder {
                self.drop_climbers(&gear);
            }
        }
        if has_closed {
            self.walls.craft.shown = [0, 1].map(|side| self.gets_onto_foreign_crowns(side));
            self.ways_changed();
        }
    }

    /// Whoever has just come up a ladder falls with it.
    fn drop_climbers(&mut self, gear: &Gear) {
        let mut crowd = None;
        for &(id, since) in &gear.climbers {
            if self.tick - since >= CLIMB || !self.walls.is_up(id) {
                continue;
            }
            let Some(at) = self.soldiers.iter().position(|man| man.id == id) else {
                continue;
            };
            let crowd = crowd.get_or_insert_with(|| Crowd::new(self.map.size, &self.soldiers));
            self.walls.set_up(id, false);
            self.look(gear.owner);
            self.set_down(at, gear.pos, crowd);
            self.fall(at);
        }
    }

    /// Men of a side who stand on its pieces, by piece.
    fn men_on_pieces(&self, side: usize, counts: impl Fn(i32) -> bool) -> Vec<(i32, usize)> {
        let mut found: Vec<(i32, usize)> = Vec::new();
        for man in &self.soldiers {
            if man.owner != side || man.hp <= 0 || !counts(man.squad) || !self.walls.is_up(man.id) {
                continue;
            }
            let Some(piece) = self.piece_at(man.pos).filter(|piece| piece.owner == side) else {
                continue;
            };
            match found.binary_search_by_key(&piece.id, |entry| entry.0) {
                Ok(at) => found[at].1 += 1,
                Err(at) => found.insert(at, (piece.id, 1)),
            }
        }
        found
    }

    /// Whether the men on a piece can drop a stone. From a hoarding a single one does.
    fn is_load(&self, &(piece, men): &(i32, usize)) -> bool {
        men >= STONES_MEN || (men > 0 && self.is_hoarded(piece))
    }

    fn drop_stones(&mut self) {
        if self.walls.craft.droppers.is_empty() || self.is_truce() {
            return;
        }
        for side in 0..2 {
            let droppers = &self.walls.craft.droppers;
            let mut loads = self.men_on_pieces(side, |id| droppers.binary_search(&id).is_ok());
            loads.retain(|load| self.is_load(load));
            for (piece, _) in loads {
                let Some(above) = self.piece_center(piece).filter(|&at| !self.is_swarm_at(at))
                else {
                    continue;
                };
                self.drop_load(side, above);
            }
        }
    }

    /// First on gear, a roof before what is under it. Otherwise on the nearest men.
    fn drop_load(&mut self, side: usize, above: Point) {
        let gear = self.walls.craft.gear.iter_mut();
        let below = gear
            .filter(|gear| gear.owner != side && gear.kind != GearKind::Ladder)
            .filter(|gear| gear.pos.within(above, STONES_REACH))
            .min_by_key(|gear| {
                let is_roof = gear.kind == GearKind::Shelter;
                (!is_roof, gear.pos.dist2(above), gear.id)
            });
        if let Some(gear) = below {
            gear.hp -= STONES_HARM;
            return;
        }
        let mut men: Vec<(i64, usize)> = (0..self.soldiers.len())
            .filter(|&at| {
                let man = &self.soldiers[at];
                man.owner != side
                    && man.hp > 0
                    && man.pos.within(above, STONES_REACH)
                    && !self.walls.is_up(man.id)
            })
            .map(|at| (self.soldiers[at].pos.dist2(above), at))
            .collect();
        men.sort_unstable();
        for (_, at) in men.into_iter().take(STONES_MOST) {
            if !self.is_sheltered(at) {
                self.wound(at, STONES_HARM);
            }
        }
    }

    /// Stones of slings hit whoever is there, friend or foe.
    fn land_stones(&mut self) {
        let tick = self.tick;
        let (landed, flying): (Vec<Stone>, Vec<Stone>) =
            std::mem::take(&mut self.walls.craft.stones)
                .into_iter()
                .partition(|stone| stone.lands <= tick);
        self.walls.craft.stones = flying;
        for stone in landed {
            if let Some(piece) = self.piece_at(stone.to).map(|piece| piece.id) {
                self.hurt_wall(piece, SLING_HIT);
            }
            for at in 0..self.soldiers.len() {
                let man = &self.soldiers[at];
                let way = man.pos.dist(stone.to);
                let harm = SPLASH.iter().find(|(reach, _)| way <= *reach);
                if let Some(&(_, harm)) = harm.filter(|_| man.hp > 0) {
                    self.wound(at, harm);
                }
            }
            for gear in &mut self.walls.craft.gear {
                if gear.pos.within(stone.to, UNIT) {
                    gear.hp -= SPLASH_ON_GEAR;
                }
            }
        }
    }

    /// Hit points and courage a man loses to fire and stones.
    fn wound(&mut self, soldier: usize, harm: i32) {
        let man = &mut self.soldiers[soldier];
        let was_alive = man.hp > 0;
        man.hp -= harm;
        let is_dead = was_alive && man.hp <= 0;
        let (squad, owner, pos) = (man.squad, man.owner, man.pos);
        self.alert(EventKind::UnderAttack, owner, pos);
        if let Some(at) = self.squad_index(squad) {
            let squad = &mut self.squads[at];
            squad.last_fight = self.tick;
            if is_dead {
                let loss = MORALE_PER_SQUAD_LOST / squad.kind.data().figures;
                squad.morale = (squad.morale - loss).max(0);
            }
        }
    }

    /// Percent of an arrow that gets through to a man beneath a roof, 100 without one.
    pub(crate) fn roof_over(&self, soldier: usize) -> i32 {
        if !self.is_sheltered(soldier) {
            100
        } else if self.walls.is_up(self.soldiers[soldier].id) {
            SHELTER_CROWN
        } else {
            SHELTER_GROUND
        }
    }

    fn is_sheltered(&self, soldier: usize) -> bool {
        let man = &self.soldiers[soldier];
        self.walls.craft.gear.iter().any(|gear| {
            let reach = if gear.squad == man.squad {
                SHELTER_CREW
            } else {
                SHELTER_OTHERS
            };
            gear.kind == GearKind::Shelter
                && gear.site == 0
                && gear.owner == man.owner
                && gear.pos.within(man.pos, reach)
        })
    }

    // ---- The way up ----

    /// Number of the ladder a man takes with a step.
    pub(crate) fn ladder_between(&self, owner: usize, from: Point, to: Point) -> Option<usize> {
        if self.walls.craft.gear.is_empty() || from.tile() == to.tile() {
            return None;
        }
        let gear = self.walls.craft.gear.iter();
        let mut gear = gear.enumerate().filter(|(_, gear)| {
            gear.owner == owner && gear.is_standing() && gear.pos.tile() == from.tile()
        });
        let goal = self.piece_at(to).filter(|piece| piece.owner != owner)?.id;
        gear.find(|(_, gear)| gear.goal == goal).map(|(at, _)| at)
    }

    /// One man after the other.
    pub(crate) fn is_ladder_taken(&self, soldier: usize, to: Point) -> bool {
        let man = &self.soldiers[soldier];
        self.ladder_between(man.owner, man.pos, to)
            .is_some_and(|at| self.walls.craft.gear[at].next > self.tick)
    }

    /// A man goes up. He strikes no blow until he has both feet on the wall.
    pub(crate) fn take_ladder(&mut self, soldier: usize, to: Point) {
        let man = &self.soldiers[soldier];
        let Some(at) = self.ladder_between(man.owner, man.pos, to) else {
            return;
        };
        let (id, owner) = (man.id, man.owner);
        let gear = &mut self.walls.craft.gear[at];
        let is_first = gear.next == 0;
        gear.next = self.tick + CLIMB_EVERY;
        gear.climbers.push((id, self.tick));
        self.soldiers[soldier].cooldown = CLIMB;
        // Having waited below, he still makes room for the next one above.
        self.soldiers[soldier].blocked = 0;
        if is_first {
            self.emit(EventKind::MenOnWall, owner, to, 0);
        }
    }

    /// Whether gear, fire, bees or stones do harm at the moment, or gear is on its way to do it.
    pub(crate) fn is_siege_on(&self) -> bool {
        let craft = &self.walls.craft;
        let tick = self.tick;
        craft
            .fires
            .iter()
            .any(|fire| fire.by != NOBODY && fire.until > tick)
            || craft.swarms.iter().any(|swarm| swarm.until > tick)
            || !craft.stones.is_empty()
            || !craft.blazes.is_empty()
            // A ladder stands, or men who came over one are still up there.
            || craft.shown != [false; 2]
            || craft.gear.iter().any(|gear| {
                let is_aimed = gear.squad != 0 && self.aim_at(gear.owner, gear.goal).is_some();
                gear.burn > 0 || is_aimed
            })
    }

    // ---- What the computer sees ----

    pub(crate) fn is_under_siege(&self) -> bool {
        self.walls.craft.is_busy() || !self.walls.craft.droppers.is_empty()
    }

    /// Gear of the enemy around a place, the sling before all others. Ladders that lean are
    /// left to those above.
    pub(crate) fn hostile_gear(&self, player: usize, around: Point, reach: i32) -> Vec<i32> {
        let gear = self.walls.craft.gear.iter();
        let mut found: Vec<(bool, bool, i64, i32)> = gear
            .filter(|gear| gear.owner != player && !gear.is_standing())
            .filter(|gear| gear.pos.within(around, reach))
            .map(|gear| {
                let is_sling = gear.kind == GearKind::Sling;
                let is_ram = gear.kind == GearKind::Ram;
                (!is_sling, !is_ram, gear.pos.dist2(around), gear.id)
            })
            .collect();
        found.sort_unstable();
        found.into_iter().map(|gear| gear.3).collect()
    }

    /// Where something of a side burns and nobody is at it yet.
    pub(crate) fn burning_places(&self, player: usize, around: Point, reach: i32) -> Vec<Point> {
        let craft = &self.walls.craft;
        let gear = craft.gear.iter();
        let gear = gear
            .filter(|gear| gear.owner == player && gear.burn > 0)
            .map(|gear| gear.pos);
        let pieces = craft.blazes.iter().filter_map(|blaze| {
            let piece = self.piece(blaze.piece)?;
            (piece.owner == player).then(|| self.walks[0].center(piece.tile as usize))
        });
        gear.chain(pieces)
            .filter(|place| place.within(around, reach))
            .filter(|&place| {
                let mut dousing = craft.dousing.iter();
                dousing.all(|dousing| {
                    let at = self.walks[0].center(dousing.tile as usize);
                    !at.within(place, DOUSE_REACH)
                })
            })
            .collect()
    }

    /// Squads of a side on its walls that should begin or cease to drop stones.
    pub(crate) fn stones_wanted(&self, player: usize) -> Vec<(i32, bool)> {
        const BELOW: i32 = 5 * UNIT;
        let droppers = &self.walls.craft.droppers;
        let squads = self.squads.iter().filter(|squad| squad.owner == player);
        squads
            .filter_map(|squad| {
                let drops = droppers.binary_search(&squad.id).is_ok();
                let is_ready = self.stones_for(player, squad.id).is_ok();
                let mut gear = self.walls.craft.gear.iter();
                let has_target = is_ready
                    && (gear
                        .any(|gear| gear.owner != player && gear.pos.within(squad.anchor, BELOW))
                        || self.squads.iter().any(|foe| {
                            foe.owner != player && foe.anchor.within(squad.anchor, BELOW)
                        }));
                (drops != has_target).then_some((squad.id, has_target))
            })
            .collect()
    }

    // ---- Saves and display ----

    pub(crate) fn is_craft_sound(&self) -> bool {
        let craft = &self.walls.craft;
        let is_id = |id: i32| (1..self.next_id).contains(&id);
        let is_place = |at: Point| self.walks[0].tile_of(at).is_some();
        let is_side = |side: i32| (NOBODY..2).contains(&side);
        let is_tile = |tile: u32| (tile as usize) < self.map.terrain.len();
        let ends = |until: i32, longest: i32| until <= self.tick.saturating_add(longest);
        craft.gear.is_sorted_by(|a, b| a.id < b.id)
            && craft.gear.iter().all(|gear| {
                let data = gear.kind.data();
                is_id(gear.id)
                    && gear.owner < 2
                    && is_place(gear.pos)
                    && gear.hp <= data.hp
                    && (0..=data.work).contains(&gear.site)
                    && (0..=RAM_WORK.max(SLING_EVERY)).contains(&gear.work)
                    && gear.dir < 4
                    && (0..=BURN).contains(&gear.burn)
                    && gear.push >= 0
                    && ends(gear.next, CLIMB_EVERY)
                    && (0..=self.tick).contains(&gear.manned)
                    && gear.climbers.iter().all(|climber| climber.1 <= self.tick)
            })
            && craft
                .fires
                .iter()
                .all(|fire| is_tile(fire.tile) && ends(fire.until, FIRE) && is_side(fire.by))
            && craft
                .swarms
                .iter()
                .all(|swarm| is_place(swarm.at) && ends(swarm.until, BEES) && is_side(swarm.by))
            && craft.stones.iter().all(|stone| {
                stone.owner < 2 && stone.start <= self.tick && ends(stone.lands, 10 * SECOND)
            })
            && craft.blazes.iter().all(|blaze| ends(blaze.until, BURN))
            && craft
                .dousing
                .iter()
                .all(|dousing| is_tile(dousing.tile) && (0..DOUSE).contains(&dousing.done))
            && craft.droppers.is_sorted_by(|a, b| a < b)
            && craft.posterns.is_sorted_by(|a, b| a < b)
            && craft.posterns.iter().all(|&id| {
                self.piece(id).is_some_and(|piece| {
                    piece.part == WallPart::Gate || piece.becomes == Some(WallPart::Gate)
                })
            })
    }

    pub(crate) fn siege_revision(&self) -> u32 {
        self.walls.craft_revision
    }

    /// State of all siege gear, fire and bees. Layout: `SIEGE` in `src/sim/protocol.ts`.
    pub fn siege_words(&self) -> Vec<i32> {
        let craft = &self.walls.craft;
        let tick = self.tick;
        let mut out = vec![self.map.size, tick, craft.gear.len() as i32];
        for gear in &craft.gear {
            let is_stung = self.is_swarm_at(gear.pos);
            out.extend([
                gear.id,
                gear.owner as i32,
                gear.kind.id(),
                gear.squad,
                gear.pos.x,
                gear.pos.y,
                gear.hp,
                gear.site,
                self.hands(gear).len() as i32,
                gear.work,
                gear.goal,
                gear.dir as i32,
                gear.burn,
                gear.push,
                gear.topples_at(tick),
                gear.climbers.len() as i32,
                DECAY - (tick - gear.manned),
                i32::from(is_stung),
                i32::from(gear.is_standing()),
            ]);
        }
        out.push(craft.fires.len() as i32);
        for fire in &craft.fires {
            let left = fire.until - tick;
            out.extend([
                fire.tile.cast_signed(),
                left.max(0),
                left + FIRE_REST,
                fire.by,
            ]);
        }
        out.push(craft.swarms.len() as i32);
        for swarm in &craft.swarms {
            let left = swarm.until - tick;
            out.extend([swarm.at.x, swarm.at.y, left.max(0), left + BEES_REST]);
        }
        out.push(craft.stones.len() as i32);
        for stone in &craft.stones {
            let Stone { from, to, .. } = stone;
            out.extend([stone.id, stone.owner as i32, from.x, from.y, to.x, to.y]);
            out.extend([stone.start, stone.lands]);
        }
        out.push(craft.blazes.len() as i32);
        for blaze in &craft.blazes {
            out.extend([blaze.piece, blaze.until - tick]);
        }
        out.push(craft.dousing.len() as i32);
        for dousing in &craft.dousing {
            out.extend([dousing.squad, dousing.tile.cast_signed(), dousing.done]);
        }
        out.push(craft.posterns.len() as i32);
        out.extend(&craft.posterns);
        out.push(craft.droppers.len() as i32);
        out.extend(&craft.droppers);
        out
    }
}

/// A squad has one device at a time, and a roof besides.
fn is_same_hand(one: GearKind, other: GearKind) -> bool {
    (one == GearKind::Shelter) == (other == GearKind::Shelter)
}

/// The leaves of a gate burn in a stone wall as well.
fn has_wood(part: WallPart) -> bool {
    !part.is_stone() || part == WallPart::Gate
}

/// What one blow of a man does to gear of wood.
pub(crate) fn hack(kind: Troop) -> i32 {
    const WORST: i32 = 60;
    let data = kind.data();
    (data.close_damage * data.siege.max(WORST) / 100).max(1)
}

/// Values of all gear and what is thrown. Layout: `SIEGE_DEFINITIONS`.
pub fn siege_definition_words() -> Vec<i32> {
    let mut out = vec![
        PROTOCOL_VERSION,
        CREW_MIN,
        CREW_MOST,
        DECAY,
        RAISE,
        CLIMB_EVERY,
        RAM_WORK,
        RAM_HIT,
        SLING_EVERY,
        SLING_HIT,
        SLING_NEAR,
        SLING_FAR,
        THROW_REACH,
        CROWN_REACH,
        FIRE,
        FIRE_REST,
        BEES,
        BEES_REST,
        BEES_REACH,
        STONES_EVERY,
        STONES_MEN as i32,
        STONES_HARM,
        DOUSE,
        DOUSE_REACH,
    ];
    for cost in [PITCH_COST, BEES_COST, POSTERN_COST] {
        out.extend(cost);
    }
    out.push(GearKind::ALL.len() as i32);
    for kind in GearKind::ALL {
        let data = kind.data();
        out.extend(data.cost);
        out.extend([data.work, data.hp]);
    }
    out
}
