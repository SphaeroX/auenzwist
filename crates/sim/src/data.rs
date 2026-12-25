//! All contents and balance values of the match as tables. Rules live in the other modules.
//! Ids and orders match `src/sim/protocol.ts`.

use crate::map::{Land, Terrain};
use crate::math::UNIT;

pub const PROTOCOL_VERSION: i32 = 1;
pub const SECOND: i32 = 10;
pub const MINUTE: i32 = 60 * SECOND;

/// Wood, stone, iron, food, coins.
pub type Goods = [i32; 5];
pub const WOOD: usize = 0;
pub const STONE: usize = 1;
pub const IRON: usize = 2;
pub const FOOD: usize = 3;
pub const COINS: usize = 4;

macro_rules! ids {
    ($(#[$meta:meta])* $name:ident { $($variant:ident),+ $(,)? }) => {
        $(#[$meta])*
        #[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
        #[repr(i32)]
        pub enum $name { $($variant),+ }

        impl $name {
            pub const ALL: &'static [Self] = &[$(Self::$variant),+];

            pub fn from_id(id: i32) -> Option<Self> {
                usize::try_from(id).ok().and_then(|index| Self::ALL.get(index)).copied()
            }

            pub fn id(self) -> i32 {
                self as i32
            }
        }

        impl crate::store::Stored for $name {
            fn write(&self, out: &mut Vec<i32>) {
                out.push(self.id());
            }

            fn read(
                input: &mut crate::store::Reader,
            ) -> Result<Self, crate::store::Damaged> {
                Self::from_id(input.word()?).ok_or(crate::store::Damaged)
            }
        }
    };
}

ids!(Difficulty { Easy, Medium, Hard });

ids!(Kind {
    Castle,
    House,
    Woodcutter,
    Quarry,
    IronMine,
    Fisher,
    Garden,
    Storehouse,
    Tavern,
    Barracks,
    Tower,
});

ids!(Troop {
    Spearman,
    Archer,
    FootKnight
});

ids!(Reason {
    Ok,
    OutsideMap,
    Blocked,
    TooSteep,
    NotOnWater,
    NeedsForest,
    NeedsStone,
    NeedsIron,
    NeedsShore,
    TooFarFromCastle,
    NotEnoughGoods,
    NotEnoughResidents,
    UnknownTarget,
    NotYours,
    QueueFull,
    NotFinished,
    Unreachable,
    MatchOver,
    CannotDemolish,
    SquadFull,
    SquadBusy,
    NotNearHome,
    NotNearCastle,
    SquadsTooFarApart,
    DifferentTroops,
});

ids!(Formation {
    Line,
    Wedge,
    ShieldWall
});

ids!(Order {
    Idle,
    Move,
    Attack,
    Hold,
    Retreat
});

ids!(Activity {
    Stand,
    Walk,
    Work,
    Fight,
    Shoot
});

ids!(Stall {
    None,
    NoWorkers,
    StorageFull,
    NoPath,
    UnderConstruction
});

ids!(EventKind {
    BuildingFinished,
    BuildingLost,
    SquadReady,
    SquadLost,
    UnderAttack,
    Feud,
    Hungry,
    ResidentLeft,
    ResidentArrived,
    Decay,
});

/// Command ids start at 1.
pub mod command {
    pub const BUILD: i32 = 1;
    pub const DEMOLISH: i32 = 2;
    pub const SET_PRIORITY: i32 = 3;
    pub const TRAIN: i32 = 4;
    pub const CANCEL_TRAINING: i32 = 5;
    pub const MOVE: i32 = 6;
    pub const ATTACK_SQUAD: i32 = 7;
    pub const ATTACK_BUILDING: i32 = 8;
    pub const HOLD: i32 = 9;
    pub const RETREAT: i32 = 10;
    pub const SET_FORMATION: i32 = 11;
    pub const SURRENDER: i32 = 12;
    pub const REFILL: i32 = 13;
    pub const MERGE: i32 = 14;
    pub const DISMISS: i32 = 15;
}

/// Where a building has to stand.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Site {
    Anywhere,
    Near(Terrain),
    Shore,
}

/// A worker works, picks up the load and carries it to the nearest storage himself.
#[derive(Clone, Copy, Debug)]
pub struct Trade {
    pub good: usize,
    pub load: i32,
    pub work_ticks: i32,
}

#[derive(Clone, Copy, Debug)]
pub struct Shooter {
    pub arrows: i32,
    pub damage: i32,
    pub cooldown: i32,
    /// From the outer wall, so that no corner is a blind spot. Fixed point.
    pub range: i32,
}

#[derive(Clone, Copy, Debug)]
pub struct BuildingData {
    pub size: i32,
    pub cost: Goods,
    /// With both builders on the site.
    pub build_ticks: i32,
    pub workers: i32,
    pub hp: i32,
    pub housing: i32,
    pub storage: i32,
    pub site: Site,
    pub trade: Option<Trade>,
    pub shooter: Option<Shooter>,
}

const PLAIN: BuildingData = BuildingData {
    size: 2,
    cost: [0; 5],
    build_ticks: 15 * SECOND,
    workers: 0,
    hp: 500,
    housing: 0,
    storage: 0,
    site: Site::Anywhere,
    trade: None,
    shooter: None,
};

const fn trade(good: usize, load: i32, work_ticks: i32) -> Option<Trade> {
    Some(Trade {
        good,
        load,
        work_ticks,
    })
}

/// Edge of the castle in tiles. Maps, reaches and the battle around it follow this number.
pub const CASTLE_SIZE: i32 = 8;
/// Distances from the middle of the castle are meant for walls 2 tiles away. Fixed point.
pub const CASTLE_EXTRA: i32 = (CASTLE_SIZE - 4) * UNIT / 2;

/// Index = `Kind`.
const BUILDINGS: [BuildingData; 11] = [
    // Castle
    BuildingData {
        size: CASTLE_SIZE,
        hp: 5000,
        housing: 14,
        storage: 200,
        shooter: Some(Shooter {
            arrows: 2,
            damage: 11,
            cooldown: 16,
            range: 5 * UNIT,
        }),
        ..PLAIN
    },
    // House
    BuildingData {
        cost: [25, 0, 0, 0, 0],
        housing: 8,
        ..PLAIN
    },
    // Woodcutter
    BuildingData {
        cost: [15, 0, 0, 0, 0],
        build_ticks: 12 * SECOND,
        workers: 3,
        site: Site::Near(Terrain::Forest),
        trade: trade(WOOD, 5, 200),
        ..PLAIN
    },
    // Quarry
    BuildingData {
        cost: [25, 0, 0, 0, 0],
        workers: 3,
        site: Site::Near(Terrain::Stone),
        trade: trade(STONE, 3, 200),
        ..PLAIN
    },
    // IronMine
    BuildingData {
        cost: [30, 15, 0, 0, 0],
        build_ticks: 20 * SECOND,
        workers: 3,
        site: Site::Near(Terrain::Iron),
        trade: trade(IRON, 3, 220),
        ..PLAIN
    },
    // Fisher
    BuildingData {
        cost: [20, 0, 0, 0, 0],
        build_ticks: 12 * SECOND,
        workers: 2,
        site: Site::Shore,
        trade: trade(FOOD, 5, 160),
        ..PLAIN
    },
    // Garden
    BuildingData {
        size: 3,
        cost: [20, 0, 0, 0, 0],
        build_ticks: 12 * SECOND,
        workers: 2,
        hp: 350,
        trade: trade(FOOD, 3, 180),
        ..PLAIN
    },
    // Storehouse
    BuildingData {
        size: 3,
        cost: [40, 20, 0, 0, 0],
        build_ticks: 20 * SECOND,
        hp: 700,
        storage: 150,
        ..PLAIN
    },
    // Tavern
    BuildingData {
        cost: [35, 20, 0, 0, 20],
        build_ticks: 20 * SECOND,
        workers: 1,
        ..PLAIN
    },
    // Barracks
    BuildingData {
        size: 3,
        cost: [50, 40, 0, 0, 0],
        build_ticks: 25 * SECOND,
        hp: 900,
        ..PLAIN
    },
    // Tower
    BuildingData {
        cost: [20, 50, 0, 0, 0],
        build_ticks: 25 * SECOND,
        hp: 1200,
        shooter: Some(Shooter {
            arrows: 2,
            damage: 13,
            cooldown: 14,
            range: 7 * UNIT,
        }),
        ..PLAIN
    },
];

impl Kind {
    pub fn data(self) -> &'static BuildingData {
        &BUILDINGS[self as usize]
    }

    /// Goods per minute with all workers and an average way.
    pub fn per_minute(self) -> i32 {
        self.data().trade.map_or(0, |trade| {
            output_per_minute(&trade, self.data().workers, AVERAGE_WAY)
        })
    }
}

/// `way` is the walk to the storage in ticks.
pub fn output_per_minute(trade: &Trade, workers: i32, way: i32) -> i32 {
    trade.load * workers * MINUTE / (trade.work_ticks + 2 * way)
}

/// About eight tiles.
const AVERAGE_WAY: i32 = 64;

#[derive(Clone, Copy, Debug)]
pub struct TroopData {
    pub cost: Goods,
    pub train_ticks: i32,
    pub figures: i32,
    pub hp: i32,
    /// Fixed point.
    pub range: i32,
    /// Fixed point per tick.
    pub speed: i32,
    pub damage: i32,
    pub cooldown: i32,
    /// Damage against buildings in percent.
    pub siege: i32,
    /// Only for archers: strike with the knife when an enemy stands next to them.
    pub close_damage: i32,
}

/// Index = `Troop`.
const TROOPS: [TroopData; 3] = [
    // Spearman
    TroopData {
        cost: [30, 0, 0, 20, 15],
        train_ticks: 25 * SECOND,
        figures: 12,
        hp: 60,
        range: 420,
        speed: 112,
        damage: 9,
        cooldown: 12,
        siege: 60,
        close_damage: 9,
    },
    // Archer
    TroopData {
        cost: [35, 0, 0, 20, 20],
        train_ticks: 28 * SECOND,
        figures: 10,
        hp: 45,
        range: 7 * UNIT,
        speed: 116,
        damage: 14,
        cooldown: 17,
        siege: 20,
        close_damage: 4,
    },
    // FootKnight
    TroopData {
        cost: [0, 0, 40, 30, 40],
        train_ticks: 40 * SECOND,
        figures: 8,
        hp: 130,
        range: 340,
        speed: 98,
        damage: 17,
        cooldown: 12,
        siege: 60,
        close_damage: 17,
    },
];

impl Troop {
    pub fn data(self) -> &'static TroopData {
        &TROOPS[self as usize]
    }
}

/// Damage in percent by attacker and defender in close combat.
pub fn close_matchup(attacker: Troop, defender: Troop) -> i32 {
    match (attacker, defender) {
        (Troop::Spearman, Troop::FootKnight) => 250,
        _ => 100,
    }
}

/// Damage of an arrow in percent.
pub fn arrow_matchup(defender: Troop) -> i32 {
    match defender {
        Troop::FootKnight => 50,
        _ => 100,
    }
}

/// All values in percent.
#[derive(Clone, Copy, Debug)]
pub struct FormationData {
    pub speed: i32,
    pub attack: i32,
    pub close_harm: i32,
    pub arrow_harm: i32,
}

/// Index = `Formation`.
const FORMATIONS: [FormationData; 3] = [
    FormationData {
        speed: 100,
        attack: 100,
        close_harm: 100,
        arrow_harm: 100,
    },
    FormationData {
        speed: 115,
        attack: 125,
        close_harm: 130,
        arrow_harm: 130,
    },
    FormationData {
        speed: 65,
        attack: 88,
        close_harm: 85,
        arrow_harm: 35,
    },
];

impl Formation {
    pub fn data(self) -> &'static FormationData {
        &FORMATIONS[self as usize]
    }
}

/// Damage in percent by the formations of attacker and defender in close combat.
pub fn formation_matchup(attacker: Formation, defender: Formation) -> i32 {
    match (attacker, defender) {
        // The wedge has to break in. Closed shields do not let it.
        (Formation::Wedge, Formation::ShieldWall) => WEDGE_ON_SHIELDS,
        _ => 100,
    }
}
const WEDGE_ON_SHIELDS: i32 = 97;

pub const START_GOODS: Goods = [130, 30, 0, 60, 40];
pub const START_RESIDENTS: i32 = 12;
pub const START_MOOD: i32 = 60;
/// Nobody leaves when only so many besides the soldiers are left, so a match can always go on.
pub const MIN_RESIDENTS: i32 = 6;

/// The castle brings in one wood and one food each time.
pub const CASTLE_INCOME_TICKS: i32 = 15 * SECOND;
pub const DEMOLISH_REFUND_PERCENT: i32 = 50;
pub const BUILDERS: i32 = 2;
pub const QUEUE_LIMIT: usize = 5;

/// Building range around the castle and around each storehouse, fixed point.
pub const CASTLE_REACH: i32 = 22 * UNIT + CASTLE_EXTRA;
pub const STOREHOUSE_REACH: i32 = 11 * UNIT;
/// Distance between a workplace and its raw material, in tiles.
pub const RESOURCE_REACH: i32 = 3;
/// Largest height difference under a building in cm, per tile of its edge.
pub const MAX_SLOPE_PER_TILE: i32 = 55;

/// A squad this near to the wall of the castle or of barracks can be filled up.
pub const HOME_REACH: i32 = 7 * UNIT;
/// Squads whose middles are this close can merge.
pub const MERGE_REACH: i32 = 6 * UNIT;

pub const WORKER_SPEED: i32 = 128;

/// One resident eats one food in this time.
pub const MEAL_TICKS: i32 = 100 * SECOND;
/// Residents times mood times ticks for one coin.
pub const COIN_FUND: i32 = 60_000;
pub const MOOD_STEP_TICKS: i32 = 2 * SECOND;
/// Food of one kind counts as eaten recently for this long.
pub const VARIETY_TICKS: i32 = 2 * MINUTE;
pub const LOSS_MEMORY_TICKS: i32 = 2 * MINUTE;
pub const ARRIVAL_MOOD: i32 = 45;
/// After losses fewer people dare to move in.
pub const SHAKEN_ARRIVAL: i32 = 2;
/// In a long war hardly anybody does.
pub const SLOW_ARRIVAL: i32 = 4;
pub const LEAVING_MOOD: i32 = 25;
pub const LEAVING_TICKS: i32 = 15 * SECOND;

pub mod mood {
    pub const BASE: i32 = 50;

    pub const HUNGRY: i32 = 1;
    pub const ONE_SIDED_FOOD: i32 = 2;
    pub const VARIED_FOOD: i32 = 4;
    pub const TAVERN: i32 = 8;
    pub const CROWDED: i32 = 16;
    pub const RECENT_LOSSES: i32 = 32;
    pub const PLENTY_OF_FOOD: i32 = 64;

    /// Flag and its effect on the mood.
    pub const EFFECTS: [(i32, i32); 7] = [
        (HUNGRY, -40),
        (ONE_SIDED_FOOD, -5),
        (VARIED_FOOD, 15),
        (TAVERN, 15),
        (CROWDED, -10),
        (RECENT_LOSSES, -8),
        (PLENTY_OF_FOOD, 10),
    ];
}

/// The war has exhausted the land: hardly anybody moves in.
/// So a victory in the field decides a long match.
pub const LONG_WAR: i32 = 30 * MINUTE;
/// From now on walls give way more easily.
pub const WEAR_FROM: i32 = 22 * MINUTE;
pub const WEAR_PERCENT_PER_MINUTE: i32 = 20;
pub const WEAR_MOST_PERCENT: i32 = 100;

/// After so long nobody mends the walls any more: both castles fall into decay,
/// and the one that was hit harder falls first. A whole one stands for 20 minutes.
pub const DECAY_FROM: i32 = 40 * MINUTE;
/// So long before the decay is announced.
pub const DECAY_NOTICE: i32 = 5 * MINUTE;
pub const DECAY_TICKS: i32 = 10 * SECOND;
pub const DECAY_HP: i32 = 42;

/// Damage to a castle in percent. A handful of men has no use for ladders and a ram,
/// every further man at the wall makes the storm stronger.
pub const FEW_MEN: i32 = 8;
pub const FEW_MEN_STORM_PERCENT: i32 = 50;
pub const STORM_PERCENT_PER_MAN: i32 = 15;
pub const FULL_STORM_PERCENT: i32 = 100;

pub const FULL_MORALE: i32 = 100;
pub const ROUT_MORALE: i32 = 20;
/// Morale lost when a whole squad falls, spread over its figures.
pub const MORALE_PER_SQUAD_LOST: i32 = 115;
pub const ARROW_SPEED: i32 = 700;
/// An arrow misses if its target moved further than this.
pub const ARROW_TOLERANCE: i32 = 700;
/// Smallest distance between two soldiers.
pub const BODY: i32 = 150;
/// Distance men of one side keep in a fight where there is room for it.
pub const ELBOW_ROOM: i32 = 320;
pub const ALERT_TICKS: i32 = 15 * SECOND;

/// The computer plays by the same rules, only these values differ.
#[derive(Clone, Copy, Debug)]
pub struct OpponentData {
    pub think_ticks: i32,
    pub sites_at_once: i32,
    pub residents: i32,
    pub first_feud: i32,
    pub feud_pause: i32,
    /// So long after the pause it waits for a good chance, then it marches with what it has.
    pub patience: i32,
    pub first_wave: i32,
    pub largest_wave: i32,
    pub max_squads: i32,
    pub towers: i32,
    pub barracks: i32,
    pub iron_mines: i32,
    /// Squads of knights among four new ones at most, one is always archers.
    pub knights: i32,
    /// The army should grow by one squad in this time.
    pub squad_pace: i32,
    /// More residents per minute in long matches, so that they come to an end.
    pub late_growth: i32,
}

pub const LATE_MATCH: i32 = 15 * MINUTE;

pub const FEUD_NOTICE: i32 = 60 * SECOND;

/// Index = `Difficulty`.
const OPPONENTS: [OpponentData; 3] = [
    OpponentData {
        think_ticks: 50,
        sites_at_once: 1,
        residents: 34,
        first_feud: 8 * MINUTE,
        feud_pause: 2 * MINUTE + 15 * SECOND,
        patience: 2 * MINUTE,
        first_wave: 1,
        largest_wave: 3,
        max_squads: 3,
        towers: 1,
        barracks: 1,
        iron_mines: 0,
        knights: 3,
        squad_pace: 5 * MINUTE,
        late_growth: 0,
    },
    OpponentData {
        think_ticks: 25,
        sites_at_once: 2,
        residents: 66,
        first_feud: 6 * MINUTE,
        feud_pause: MINUTE + 30 * SECOND,
        patience: 3 * MINUTE,
        first_wave: 2,
        largest_wave: 5,
        max_squads: 5,
        towers: 0,
        barracks: 1,
        iron_mines: 1,
        knights: 3,
        squad_pace: 2 * MINUTE + 50 * SECOND,
        late_growth: 2,
    },
    OpponentData {
        think_ticks: 10,
        sites_at_once: 2,
        residents: 104,
        first_feud: 5 * MINUTE + 30 * SECOND,
        feud_pause: MINUTE + 30 * SECOND,
        patience: 3 * MINUTE,
        first_wave: 2,
        largest_wave: 6,
        max_squads: 8,
        towers: 1,
        barracks: 1,
        iron_mines: 2,
        knights: 2,
        squad_pace: 2 * MINUTE + 30 * SECOND,
        late_growth: 4,
    },
];

impl Difficulty {
    pub fn data(self) -> &'static OpponentData {
        &OPPONENTS[self as usize]
    }

    /// The same for a land of this many tiles per side. The new lands were measured on their own,
    /// `docs/demo.md` has the results.
    pub fn data_on(self, size: i32) -> OpponentData {
        let mut data = *self.data();
        if size == Land::FIRST.size() {
            return data;
        }
        match self {
            Self::Easy => {}
            Self::Medium => data.residents = 54,
            // Fewer knights among his squads.
            Self::Hard => data.knights = 1,
        }
        data
    }
}
