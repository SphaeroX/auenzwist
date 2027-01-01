//! State of a match, its step and its commands.

use crate::blockade::is_open_store;
use crate::data::{
    self, Activity, DISHES, Difficulty, Dish, EventKind, Formation, Goods, Kind, LineKind, Order,
    Reason, Stall, Troop, Ware, command,
};
use crate::field::{FieldKey, Fields, SharedField};
use crate::folk::{Larder, Parts};
use crate::ground::{Ground, Place};
use crate::houses::{Houses, Lineup};
use crate::lines::{Stretch, unpack_tile};
use crate::map::{Land, Map, castle_center, gate_row};
use crate::math::{Point, UNIT};
use crate::opponent::Opponent;
use crate::orders::{Pending, TimedCommand};
use crate::path::Walk;
use crate::reinforce::Refill;
use crate::research::{Advance, Research};
use crate::rights::Rights;
use crate::rng::Rng;
use crate::save;
use crate::store::{Damaged, Reader, Stored, stored, stored_choice};
use crate::strongholds::MOAT_WALK;
use crate::trade::Trade;
use crate::trails;
use crate::truce::Mail;
use crate::walls::Walls;

#[derive(Clone, Debug)]
pub struct Player {
    pub goods: Goods,
    /// Everybody including soldiers and those in training.
    pub residents: i32,
    /// Always `folk::BASE` plus `mood_parts`.
    pub mood: i32,
    pub mood_flags: i32,
    /// Present effect of each `Cause`.
    pub mood_parts: Parts,
    /// Food in the store by `Dish`, never more than `goods[FOOD]`.
    pub larder: Larder,
    pub fallen: i32,
    pub coins_earned: i32,
    /// Damage done to hostile buildings.
    pub harm_done: i32,
    /// All goods that ever reached or left the storage.
    pub received: Goods,
    pub spent: Goods,
    pub(crate) meal_fund: i32,
    pub(crate) coin_fund: i32,
    pub(crate) next_arrival: i32,
    pub(crate) next_leaving: i32,
    /// The dish that is eaten next.
    pub(crate) next_dish: usize,
    /// When a carrier brought or offered each `Dish` for the last time.
    pub(crate) last_dish: [Option<i32>; DISHES],
    pub(crate) last_feast: Option<i32>,
    /// Since then the mood has been too bad to stay.
    pub(crate) unrest_since: Option<i32>,
    /// Since then somebody has had no bed.
    pub(crate) homeless_since: Option<i32>,
    /// Food places get their workers first, until there are supplies again.
    pub(crate) is_food_short: bool,
    pub(crate) last_loss: Option<i32>,
    pub(crate) last_alert: Option<i32>,
    pub(crate) last_home_alert: Option<i32>,
    pub(crate) is_hungry: bool,
}

stored!(Player {
    goods,
    residents,
    mood,
    mood_flags,
    mood_parts,
    larder,
    fallen,
    coins_earned,
    harm_done,
    received,
    spent,
    meal_fund,
    coin_fund,
    next_arrival,
    next_leaving,
    next_dish,
    last_dish,
    last_feast,
    unrest_since,
    homeless_since,
    is_food_short,
    last_loss,
    last_alert,
    last_home_alert,
    is_hungry
});

#[derive(Clone, Debug)]
pub struct Building {
    pub id: i32,
    pub kind: Kind,
    pub owner: usize,
    /// Tile of the north-west corner.
    pub x: i32,
    pub y: i32,
    pub rotation: i32,
    pub hp: i32,
    /// Work already done, finished at `work_needed`.
    pub built: i32,
    pub priority: bool,
    pub queue: Vec<Troop>,
    pub training_ticks: i32,
    pub stall: Stall,
    pub(crate) cooldown: i32,
    /// Its last loads lie on top of a full store, see `pile_up`.
    pub(crate) is_piled: bool,
    /// Input of the recipe that lies here.
    pub supply: i32,
    /// Finished pieces that wait for a carrier.
    pub ready: i32,
    /// Only for smithies, which else make tools.
    pub makes_arms: bool,
    /// Until then the tool of this workplace holds.
    pub tools_until: i32,
    /// Since then nobody has found anything to work up.
    pub(crate) starving_since: Option<i32>,
    /// Only for landings: what the rafts load and how much of it stays in the store.
    pub cargo: Option<Ware>,
    pub reserve: i32,
    /// Then the next raft lies ready.
    pub next_raft: i32,
}

stored!(Building {
    id,
    kind,
    owner,
    x,
    y,
    rotation,
    hp,
    built,
    priority,
    queue,
    training_ticks,
    stall,
    cooldown,
    is_piled,
    supply,
    ready,
    makes_arms,
    tools_until,
    starving_since,
    cargo,
    reserve,
    next_raft
});

impl Building {
    pub fn work_needed(&self) -> i32 {
        self.kind.data().build_ticks * data::BUILDERS
    }

    pub fn is_finished(&self) -> bool {
        self.built >= self.work_needed()
    }

    pub fn max_workers(&self) -> i32 {
        // A camp is the work of a squad.
        if self.is_finished() || self.kind == Kind::Camp {
            self.kind.data().workers
        } else {
            data::BUILDERS
        }
    }

    pub fn center(&self) -> Point {
        let half = self.kind.data().size * crate::math::UNIT / 2;
        Point::new(
            self.x * crate::math::UNIT + half,
            self.y * crate::math::UNIT + half,
        )
    }

    /// Nearest point of the outer wall.
    pub fn nearest_point(&self, from: Point) -> Point {
        let unit = crate::math::UNIT;
        let size = self.kind.data().size;
        Point::new(
            from.x.clamp(self.x * unit, (self.x + size) * unit),
            from.y.clamp(self.y * unit, (self.y + size) * unit),
        )
    }

    /// On the smallest land, see `map::SIZE`.
    pub fn tiles(&self) -> impl Iterator<Item = usize> + use<> {
        self.tiles_on(crate::map::SIZE)
    }

    /// On a land of `side` tiles.
    pub(crate) fn tiles_on(&self, side: i32) -> impl Iterator<Item = usize> + use<> {
        crate::map::tiles_of(side, self.x, self.y, self.kind.data().size)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Task {
    /// On the way to the place of work.
    Going,
    Working(i32),
    Carrying,
}

impl Stored for Task {
    fn write(&self, out: &mut Vec<i32>) {
        match *self {
            Self::Going => out.push(0),
            Self::Working(left) => out.extend([1, left]),
            Self::Carrying => out.push(2),
        }
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        match input.word()? {
            0 => Ok(Self::Going),
            1 => Ok(Self::Working(input.word()?)),
            2 => Ok(Self::Carrying),
            _ => Err(Damaged),
        }
    }
}

/// A working resident. Carries his load to the storage himself.
#[derive(Clone, Debug)]
pub struct Worker {
    pub id: i32,
    pub owner: usize,
    pub building: i32,
    pub pos: Point,
    pub heading: i32,
    pub task: Task,
    pub load: i32,
    pub good: usize,
    /// Brings the last load home and then becomes free.
    pub leaving: bool,
    pub(crate) waits: bool,
    pub(crate) trips: i32,
    pub(crate) route: Vec<u32>,
    pub(crate) step: usize,
    /// Kind of food he carries.
    pub(crate) dish: Option<Dish>,
    /// Set if he carries something that `good` has no number for.
    pub(crate) ware: Option<Ware>,
}

stored!(Worker {
    id,
    owner,
    building,
    pos,
    heading,
    task,
    load,
    good,
    leaving,
    waits,
    trips,
    route,
    step,
    dish,
    ware
});

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Foe {
    Squad(i32),
    Building(i32),
    Wall(i32),
    Gear(i32),
}

stored_choice!(Foe {
    Squad,
    Building,
    Wall,
    Gear
});

#[derive(Clone, Debug)]
pub struct Squad {
    pub id: i32,
    pub owner: usize,
    pub kind: Troop,
    pub order: Order,
    pub formation: Formation,
    pub morale: i32,
    /// Place the formation belongs to at the moment.
    pub anchor: Point,
    pub facing: i32,
    pub target: Point,
    /// Ordered goal of an attack.
    pub goal: Option<Foe>,
    /// What the squad fights right now.
    pub foe: Option<Foe>,
    /// Set while missing men are being replaced.
    pub refill: Option<Refill>,
    /// Where an ordered attack began, and how far from there the enemy may get.
    pub(crate) post: Point,
    pub(crate) pursuit: i32,
    pub(crate) no_fight_before: i32,
    /// Orders given at almost the same time belong together.
    pub(crate) ordered: i32,
    pub(crate) last_fight: i32,
    pub(crate) shot_by: Option<i32>,
    /// Routed: runs for the castle and obeys nobody.
    pub flees: bool,
    /// Shortest way home since the flight began, and when it last got shorter.
    pub(crate) flight_way: i32,
    pub(crate) flight_since: i32,
    /// Height of the ground in centimetres where the squad stood before the fight.
    pub(crate) stand: i32,
    pub(crate) chase_tile: usize,
    pub(crate) waited: i32,
    /// Fought another squad in the last step.
    pub(crate) is_engaged: bool,
}

stored!(Squad {
    id,
    owner,
    kind,
    order,
    formation,
    morale,
    anchor,
    facing,
    target,
    goal,
    foe,
    refill,
    post,
    pursuit,
    no_fight_before,
    ordered,
    last_fight,
    shot_by,
    flees,
    flight_way,
    flight_since,
    stand,
    chase_tile,
    waited,
    is_engaged
});

#[derive(Clone, Debug)]
pub struct Soldier {
    pub id: i32,
    pub squad: i32,
    pub owner: usize,
    pub kind: Troop,
    pub pos: Point,
    pub heading: i32,
    pub hp: i32,
    pub activity: Activity,
    pub(crate) slot: usize,
    pub(crate) cooldown: i32,
    pub(crate) blocked: i32,
}

stored!(Soldier {
    id,
    squad,
    owner,
    kind,
    pos,
    heading,
    hp,
    activity,
    slot,
    cooldown,
    blocked
});

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mark {
    Soldier(i32),
    Building(i32),
    Wall(i32),
    Gear(i32),
}

stored_choice!(Mark {
    Soldier,
    Building,
    Wall,
    Gear
});

#[derive(Clone, Debug)]
pub struct Projectile {
    pub id: i32,
    pub owner: usize,
    pub from: Point,
    pub to: Point,
    pub flown: i32,
    pub duration: i32,
    /// In hundredths.
    pub damage: i32,
    pub(crate) mark: Mark,
    /// Squad that shot, 0 for buildings.
    pub(crate) squad: i32,
}

stored!(Projectile {
    id,
    owner,
    from,
    to,
    flown,
    duration,
    damage,
    mark,
    squad
});

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Event {
    pub kind: EventKind,
    pub owner: usize,
    pub at: Point,
    pub value: i32,
}

/// Events nobody fetched are dropped above this number.
const EVENT_LIMIT: usize = 256;

pub struct Sim {
    pub(crate) seed: u32,
    pub(crate) land: Land,
    /// At the beginning of the match. `opponent` may change later.
    pub(crate) lineup: Lineup,
    pub map: Map,
    pub(crate) map_sum: u32,
    pub tick: i32,
    pub winner: Option<usize>,
    pub players: [Player; 2],
    /// Who holds the markets, the second way to win.
    pub rights: Rights,
    /// `None` in a match without research. Rules ask `has` instead.
    pub research: Option<Research>,
    pub buildings: Vec<Building>,
    /// Ways that players laid out. Their ids ascend and are shared with everything else.
    pub stretches: Vec<Stretch>,
    /// Wares, market and rafts.
    pub trade: Trade,
    pub workers: Vec<Worker>,
    pub squads: Vec<Squad>,
    /// Sorted by squad.
    pub soldiers: Vec<Soldier>,
    pub projectiles: Vec<Projectile>,
    pub events: Vec<Event>,
    /// Without an opponent player 1 is controlled by commands like player 0.
    pub opponent: Option<Opponent>,
    /// A second computer that plays for player 0. Only for measurements.
    pub rival: Option<Opponent>,
    /// What a computer studies instead of the way of its house. Index = player. Only for
    /// measurements and no part of a save.
    pub trials: [Option<&'static [Advance]>; 2],
    /// The letter that announces the first feud.
    pub(crate) mail: Mail,
    pub(crate) rng: Rng,
    pub(crate) next_id: i32,
    pub(crate) pending: Pending,
    pub(crate) log: Vec<TimedCommand>,
    // Everything from here on can be worked out again and is not saved.
    /// Trodden ways of a new land, of use to everybody. Nobody can tear them down.
    pub trails: Vec<Vec<u32>>,
    /// Another number whenever a stretch was added or removed.
    pub(crate) lines_revision: u32,
    /// The land as each side sees it. Without walls only the first one is kept up to date. With
    /// a moat two more follow, see `strongholds.rs`.
    pub(crate) walks: Vec<Walk>,
    pub(crate) fields: Vec<Fields>,
    /// Whose view counts at the moment, see `look`. Not part of the state.
    pub(crate) side: usize,
    pub walls: Walls,
    pub(crate) output: Vec<i32>,
}

/// The way of the carriers into the castle, in the middle of its south wall.
pub(crate) struct Gate {
    /// Just outside.
    pub threshold: Point,
    /// Behind the gatehouse, where they unload out of sight.
    pub yard: Point,
}

/// Where ways to the nearest store end. The castle is entered through the gate only, unless
/// buildings close the gate off: then goods go over the nearest wall, so that no village starves.
fn storage_sources(
    ground: &Ground,
    buildings: &[Building],
    size: i32,
    player: usize,
) -> Vec<Place> {
    let place = |tile: usize| ground.place(0, tile);
    let mut sources: Vec<Place> = Vec::new();
    let mut castle = None;
    for building in buildings {
        let stores = building.kind.data().storage > 0 && building.is_finished();
        if building.owner != player || !stores {
            continue;
        }
        if building.kind == Kind::Castle {
            castle = Some(building);
            let wall = building.y + data::CASTLE_SIZE - 1;
            sources.extend(gate_row(size, building.x, wall).map(place));
        } else {
            sources.extend(building.tiles_on(size).map(place));
        }
    }
    let Some(castle) = castle else {
        return sources;
    };
    let isles: Vec<u16> = sources
        .iter()
        .flat_map(|&source| ground.isles_from(source))
        .collect();
    let edge = data::CASTLE_SIZE;
    let land = 0..size;
    let is_cut_off = (-1..=edge)
        .flat_map(|dy| (-1..=edge).map(move |dx| (castle.x + dx, castle.y + dy)))
        .filter(|(x, y)| land.contains(x) && land.contains(y))
        .map(|(x, y)| ground.isle(place((y * size + x) as usize)))
        .any(|isle| isle != 0 && !isles.contains(&isle));
    if is_cut_off {
        sources.extend(castle.tiles_on(size).map(place));
    }
    sources
}

impl Sim {
    pub fn new(seed: u32, difficulty: Difficulty) -> Self {
        Self::on(Land::FIRST, seed, Some(difficulty))
    }

    /// Both sides are controlled by commands.
    pub fn without_opponent(seed: u32) -> Self {
        Self::on(Land::FIRST, seed, None)
    }

    /// On any land. Without a difficulty there is no computer player.
    pub fn on(land: Land, seed: u32, difficulty: Option<Difficulty>) -> Self {
        let lineup = Lineup {
            difficulty,
            ..Lineup::default()
        };
        Self::with_lineup(land, seed, lineup)
    }

    /// The match that is played: a human against the computer, both with their houses.
    pub fn with_houses(land: Land, seed: u32, difficulty: Difficulty, houses: Houses) -> Self {
        let lineup = Lineup {
            difficulty: Some(difficulty),
            houses: Some(houses),
            ..Lineup::default()
        };
        Self::with_lineup(land, seed, lineup)
    }

    pub fn with_lineup(land: Land, seed: u32, lineup: Lineup) -> Self {
        Self::on_map(Map::draw(seed, land), land, seed, lineup, false)
    }

    /// The same with research, see `research.rs`.
    pub fn with_research(land: Land, seed: u32, lineup: Lineup) -> Self {
        Self::on_map(Map::draw(seed, land), land, seed, lineup, true)
    }

    /// On the map that this seed and land give.
    pub(crate) fn on_map(
        map: Map,
        land: Land,
        seed: u32,
        lineup: Lineup,
        has_research: bool,
    ) -> Self {
        let walk = map.walk();
        let trails = trails::draw(&map);
        let castles = map.castles;
        let mut sim = Self {
            seed,
            land,
            lineup,
            map_sum: save::map_sum(&map),
            map,
            tick: 0,
            winner: None,
            players: [new_player(), new_player()],
            rights: Rights::default(),
            research: has_research.then(Research::default),
            buildings: Vec::new(),
            stretches: Vec::new(),
            trade: Trade::default(),
            workers: Vec::new(),
            squads: Vec::new(),
            soldiers: Vec::new(),
            projectiles: Vec::new(),
            events: Vec::new(),
            opponent: Opponent::new(1, lineup),
            rival: Opponent::new(0, lineup),
            trials: [None; 2],
            mail: Mail::default(),
            rng: Rng::new(u64::from(seed) ^ 0xa0e2),
            next_id: 1,
            pending: Pending::new(),
            log: Vec::new(),
            trails,
            lines_revision: 0,
            fields: vec![Fields::new(&walk), Fields::new(&walk)],
            walks: vec![walk.clone(), walk],
            side: 0,
            walls: Walls::default(),
            output: Vec::new(),
        };
        for (player, (x, y)) in castles.into_iter().enumerate() {
            sim.add_building(player, Kind::Castle, x, y, 0, true);
        }
        sim
    }

    /// Who took part at the beginning.
    pub fn lineup(&self) -> Lineup {
        self.lineup
    }

    /// One tenth of a second.
    pub fn tick(&mut self) {
        if self.winner.is_some() {
            return;
        }
        self.run_due_commands();
        // A surrender ends the match before the step, as if it was given directly.
        if self.winner.is_some() {
            return;
        }
        self.tick += 1;
        self.deliver_letter();
        for fields in &mut self.fields {
            fields.begin_step(self.tick);
        }
        self.look(0);
        self.step_bastions();
        self.step_walls();
        self.step_siege();
        self.step_lines();
        self.step_strongholds();
        // Always one after the other in the order of the players.
        if let Some(mut rival) = self.rival.take() {
            rival.think(self);
            self.rival = Some(rival);
        }
        if let Some(mut opponent) = self.opponent.take() {
            opponent.think(self);
            self.opponent = Some(opponent);
        }
        self.step_economy();
        self.step_research();
        self.step_masons();
        self.step_trade();
        self.step_training();
        self.step_camps();
        self.step_refill();
        self.step_combat();
        self.step_decay();
        self.remove_lost();
        self.forget_shares();
        self.step_rights();
        self.step_blockade();
    }

    /// Carries out a command without recording it.
    pub(crate) fn execute(
        &mut self,
        player: i32,
        kind: i32,
        a: i32,
        b: i32,
        c: i32,
        d: i32,
    ) -> Reason {
        if self.winner.is_some() {
            return Reason::MatchOver;
        }
        let Some(player) = usize::try_from(player).ok().filter(|player| *player < 2) else {
            return Reason::UnknownTarget;
        };
        if let Err(reason) = self.allows_order(player, kind) {
            return reason;
        }
        self.look(player);
        let result = match kind {
            command::BUILD => self.build(player, a, b, c, d),
            command::BUILD_LINE => self.build_line(player, a, b, c),
            command::DEMOLISH => self.demolish(player, a),
            command::SET_PRIORITY => self.own_building(player, a).map(|at| {
                self.buildings[at].priority = b != 0;
            }),
            command::TRAIN => self.train(player, a, b),
            command::CANCEL_TRAINING => self.cancel_training(player, a),
            command::MOVE => {
                let meant = (d != 0).then(|| {
                    let (x, y) = unpack_tile(d);
                    Point::tile_center(x, y)
                });
                self.order_move(player, a, Point::new(b, c), meant)
            }
            command::ATTACK_SQUAD => self.order_attack(player, a, Foe::Squad(b)),
            command::ATTACK_BUILDING => self.order_attack(player, a, Foe::Building(b)),
            command::ATTACK_WALL => self.order_attack(player, a, Foe::Wall(b)),
            command::ATTACK_GEAR => self.order_attack(player, a, Foe::Gear(b)),
            command::BUILD_GEAR => self.order_gear(player, a, b, c, d),
            command::TAKE_GEAR => self.order_crew(player, a, b),
            command::USE_GEAR => self.use_gear(player, a, b),
            command::THROW => self.throw(player, a, b, c),
            command::DOUSE => self.order_douse(player, a, b),
            command::DROP_STONES => self.order_stones(player, a, b != 0),
            command::BUILD_POSTERN => self.build_postern(player, a),
            command::MEND_WALL => self.order_mend(player, a, b),
            command::BUILD_GATE => self.build_gate(player, a),
            command::BUILD_TOWER => self.build_tower(player, a),
            command::SET_GATE => self.set_gate(player, a, b),
            command::HOLD => self.order_hold(player, a, b != 0),
            command::RETREAT => self.order_retreat(player, a),
            command::SET_FORMATION => self.order_formation(player, a, b),
            command::REFILL => self.order_refill(player, a, b != 0),
            command::MERGE => self.order_merge(player, a, b),
            command::DISMISS => self.order_dismiss(player, a),
            command::BUY => self.buy(player, a, b),
            command::SELL => self.sell(player, a, b),
            command::CARGO => self.order_cargo(player, a, b, c),
            command::MAKE => self.order_make(player, a, b),
            command::ANSWER_FEUD => self.answer_feud(player, a),
            command::RESEARCH => self.begin_research(player, a),
            command::PRESET => self.order_preset(player, [a, b, c, d]),
            command::STAPLE => self.order_staple(player, a, b, c),
            command::CART => self.order_cart(player, a, b, c),
            command::EXCHANGE => self.order_exchange(player, a),
            command::HIRE => self.hire_troop(player, a, b),
            command::MARKET_DAY => self.call_market_day(player),
            command::DROP_GATE => self.drop_gate(player, a),
            command::BUILD_MOAT => self.build_moat(player, a, b),
            command::BUILD_OUTWALL => self.build_outwall(player, a, b),
            command::BUILD_HOARDING => self.order_hoardings(player, a),
            command::GARRISON => self.order_garrison(player, a, b),
            command::BUILD_OUTWORK => self.order_outwork(player, a, b),
            command::BUILD_CAMP => self.order_camp(player, a, b),
            command::SURRENDER => {
                self.winner = Some(1 - player);
                Ok(())
            }
            _ => Err(Reason::UnknownTarget),
        };
        result.err().unwrap_or(Reason::Ok)
    }

    pub(crate) fn lines_revision(&self) -> u32 {
        self.lines_revision
    }

    pub(crate) fn new_id(&mut self) -> i32 {
        self.next_id += 1;
        self.next_id - 1
    }

    pub(crate) fn emit(&mut self, kind: EventKind, owner: usize, at: Point, value: i32) {
        if self.events.len() >= EVENT_LIMIT {
            self.events.remove(0);
        }
        self.events.push(Event {
            kind,
            owner,
            at,
            value,
        });
    }

    /// Walking costs of the ground as it is now, with ways and buildings.
    pub fn walk(&self) -> &Walk {
        &self.walks[self.side]
    }

    pub(crate) fn ground(&self) -> &Ground {
        &self.fields[self.side].ground
    }

    pub fn building(&self, id: i32) -> Option<&Building> {
        self.building_index(id).map(|at| &self.buildings[at])
    }

    pub fn squad(&self, id: i32) -> Option<&Squad> {
        self.squad_index(id).map(|at| &self.squads[at])
    }

    pub fn castle(&self, player: usize) -> Option<&Building> {
        self.buildings
            .iter()
            .find(|building| building.owner == player && building.kind == Kind::Castle)
    }

    pub(crate) fn castle_center(&self, player: usize) -> Point {
        castle_center(self.map.castles[player])
    }

    pub(crate) fn gate(&self, player: usize) -> Gate {
        let (x, y) = self.map.castles[player];
        let middle = x * UNIT + data::CASTLE_SIZE * UNIT / 2;
        let wall = (y + data::CASTLE_SIZE) * UNIT;
        Gate {
            threshold: Point::new(middle, wall + UNIT / 4),
            yard: Point::new(middle, wall - UNIT),
        }
    }

    /// The two tiles before the gate, in the middle of the south wall.
    pub(crate) fn gate_tiles(&self, player: usize) -> [usize; 2] {
        let (x, y) = self.map.castles[player];
        gate_row(self.map.size, x, y + data::CASTLE_SIZE)
    }

    pub(crate) fn building_index(&self, id: i32) -> Option<usize> {
        self.buildings
            .binary_search_by_key(&id, |building| building.id)
            .ok()
    }

    pub(crate) fn squad_index(&self, id: i32) -> Option<usize> {
        self.squads.binary_search_by_key(&id, |squad| squad.id).ok()
    }

    pub(crate) fn own_building(&self, player: usize, id: i32) -> Result<usize, Reason> {
        let at = self.building_index(id).ok_or(Reason::UnknownTarget)?;
        if self.buildings[at].owner == player {
            Ok(at)
        } else {
            Err(Reason::NotYours)
        }
    }

    pub(crate) fn own_squad(&self, player: usize, id: i32) -> Result<usize, Reason> {
        let at = self.squad_index(id).ok_or(Reason::UnknownTarget)?;
        if self.squads[at].owner != player {
            Err(Reason::NotYours)
        } else if self.squads[at].flees {
            Err(Reason::Fleeing)
        } else {
            Ok(at)
        }
    }

    pub(crate) fn field(&mut self, key: FieldKey) -> SharedField {
        let (size, buildings) = (self.map.size, &self.buildings);
        let castles = self.map.castles.map(castle_center);
        self.fields[self.side].get(key, |ground| match key {
            FieldKey::Tile(tile) => vec![ground.place(0, tile)],
            FieldKey::Building(id) => buildings
                .iter()
                .filter(|building| building.id == id)
                .flat_map(|building| building.tiles_on(size))
                .map(|tile| ground.place(0, tile))
                .collect(),
            FieldKey::Storages(player) => storage_sources(ground, buildings, size, player),
            FieldKey::OpenStores(player) => buildings
                .iter()
                .filter(|store| store.owner == player && is_open_store(store, castles[player]))
                .flat_map(|store| store.tiles_on(size))
                .map(|tile| ground.place(0, tile))
                .collect(),
        })
    }

    /// Distance of a tile to the source of a field.
    pub(crate) fn way(&self, field: &SharedField, tile: usize) -> u32 {
        let ground = self.ground();
        field.borrow_mut().way(ground, ground.place(0, tile))
    }

    /// The same up to a limit, `FAR` beyond it.
    pub(crate) fn way_within(&self, field: &SharedField, tile: usize, limit: u32) -> u32 {
        let ground = self.ground();
        field
            .borrow_mut()
            .way_within(ground, ground.place(0, tile), limit)
    }

    pub(crate) fn next_tile(&self, field: &SharedField, tile: usize) -> Option<usize> {
        let ground = self.ground();
        let next = field.borrow_mut().next(ground, ground.place(0, tile));
        next.map(|place| ground.tile(place).1)
    }

    /// Tiles from `from` to the last free tile before the source, both included.
    pub(crate) fn route(&self, field: &SharedField, from: usize) -> Vec<u32> {
        std::iter::successors(Some(from), |&tile| self.next_tile(field, tile))
            .map(|tile| tile as u32)
            .collect()
    }

    /// Whether there is a way between tiles. The first one may be blocked, the second not.
    pub(crate) fn is_way_between(&self, from: usize, to: usize) -> bool {
        let ground = self.ground();
        let isle = ground.isle(ground.place(0, to));
        isle != 0 && ground.isles_from(ground.place(0, from)).contains(&isle)
    }

    /// Ways have changed: buildings or lines were added, finished or removed.
    pub(crate) fn ways_changed(&mut self) {
        // Driveways ask which walls stand beside a gate, and not those of before the change.
        self.walls.count(self.map.terrain.len());
        self.tidy_strongholds();
        self.tidy_bastions();
        let mut walk = self.map.walk();
        let trodden = self.trails.iter().map(|trail| (LineKind::Way, trail));
        let laid = self.stretches.iter().filter(|s| s.is_finished(self.tick));
        for (line, tiles) in trodden.chain(laid.map(|s| (s.line, &s.tiles))) {
            for &tile in tiles {
                // Bridge and ford stay what they are.
                if !self.map.terrain[tile as usize].is_wet() {
                    walk[tile as usize] = line.data().walk_cost;
                }
            }
        }
        for moat in self.moats().iter().filter(|m| m.is_finished(self.tick)) {
            for &tile in &moat.tiles {
                walk[tile as usize] = MOAT_WALK;
            }
        }
        for building in &self.buildings {
            for tile in building.tiles_on(self.map.size) {
                walk[tile] = 0;
            }
        }
        self.show_walls(walk);
    }

    /// A feud that takes too long ruins both castles, so it always comes to an end.
    fn step_decay(&mut self) {
        let left = data::DECAY_FROM - self.tick;
        if left == data::DECAY_NOTICE || left == 0 {
            let castle = self.castle_center(0);
            self.emit(EventKind::Decay, 0, castle, left / data::SECOND);
        }
        if left < 0 && left % data::DECAY_TICKS == 0 {
            for at in 0..self.buildings.len() {
                if self.buildings[at].kind == Kind::Castle {
                    self.harm_building(at, data::DECAY_HP);
                }
            }
        }
        let is_lost = |player| {
            let castle = self.castle(player);
            castle.is_some_and(|castle| !self.still_stands(castle))
        };
        if is_lost(0) && is_lost(1) {
            self.winner = Some(self.better_side());
        }
    }

    /// Who wins if both castles fall in the same moment: the one with the stronger castle, then
    /// the one who did more harm to hostile buildings, then the one with fewer fallen.
    fn better_side(&self) -> usize {
        let merit = |player: usize| {
            let owner = &self.players[player];
            let castle = self.castle(player).map_or(0, |castle| castle.hp);
            (castle, owner.harm_done, -owner.fallen)
        };
        usize::from(merit(1) > merit(0))
    }

    fn remove_lost(&mut self) {
        let lost: Vec<i32> = self
            .buildings
            .iter()
            .filter(|building| !self.still_stands(building))
            .map(|building| building.id)
            .collect();
        for id in lost {
            let Some(building) = self.building(id).cloned() else {
                continue;
            };
            self.emit(
                EventKind::BuildingLost,
                building.owner,
                building.center(),
                building.kind.id(),
            );
            if building.kind == Kind::Castle {
                self.winner.get_or_insert(1 - building.owner);
            }
            self.refund_queue(building.owner, &building.queue);
            self.write_off(&building);
            self.remove_building(id);
        }
    }
}

fn new_player() -> Player {
    Player {
        goods: data::START_GOODS,
        residents: data::START_RESIDENTS,
        mood: data::START_MOOD,
        mood_flags: 0,
        mood_parts: data::START_MOOD_PARTS,
        larder: [0; DISHES],
        fallen: 0,
        coins_earned: 0,
        harm_done: 0,
        received: [0; 5],
        spent: [0; 5],
        meal_fund: 0,
        coin_fund: 0,
        next_arrival: 20 * data::SECOND,
        next_leaving: 0,
        next_dish: 0,
        last_dish: [None; DISHES],
        last_feast: None,
        unrest_since: None,
        homeless_since: None,
        is_food_short: false,
        last_loss: None,
        last_alert: None,
        last_home_alert: None,
        is_hungry: false,
    }
}
