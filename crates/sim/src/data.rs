//! All contents and balance values of the match as tables. Rules live in the other modules.
//! Ids and orders match `src/sim/protocol.ts`.

use crate::buildings::{BUILDINGS, LINES};
use crate::map::Land;
use crate::math::UNIT;

pub use crate::buildings::{
    BuildingData, CARRIER_ON_WAY, CASTLE_EXTRA, CASTLE_SIZE, LONGEST_LINE, LineData, Recipe,
    Shooter, Site, Trade,
};
pub use crate::troops::{
    FormationData, HEIGHT_PERCENT, HELP, HIGHER_BY, LOST_AFTER, MEND, MEND_PER_WOOD, RALLY_MORALE,
    Troop, TroopData, WEDGE_ON_SHIELDS, formation_matchup,
};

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

/// Behind `later` stand those that `ALL` leaves out, because its length is part of the state and
/// of what the display reads. `EVERY` has them as well.
macro_rules! ids {
    ($(#[$meta:meta])* $name:ident { $($(#[$note:meta])* $variant:ident),+ $(,)? }
        $(later { $($(#[$hint:meta])* $more:ident),+ $(,)? })?) => {
        $(#[$meta])*
        #[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
        #[repr(i32)]
        pub enum $name { $($(#[$note])* $variant),+ $(, $($(#[$hint])* $more),+)? }

        impl $name {
            pub const ALL: &'static [Self] = &[$(Self::$variant),+];
            pub const EVERY: &'static [Self] = &[$(Self::$variant),+ $(, $(Self::$more),+)?];

            pub fn from_id(id: i32) -> Option<Self> {
                usize::try_from(id).ok().and_then(|index| Self::EVERY.get(index)).copied()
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
pub(crate) use ids;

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
    Dairy,
    Well,
    Green,
    GrainField,
    FlaxField,
    Mill,
    Bakery,
    Weaver,
    Smithy,
    Market,
    Landing,
} later {
    /// Only in matches with research, see `research.rs`.
    Scriptorium,
    /// Built by a squad, see `camp.rs`.
    Camp,
});

/// Kinds in `definition_words`. Later ones are in `folk_definition_words`.
pub const FIRST_KINDS: usize = 11;
/// From here on in `works_definition_words`.
pub const WORKS_FROM: usize = 14;

ids!(
    /// Everything that is stored, carried or traded. The first five are the goods of `Goods` in
    /// the same order. Bread is part of the food, see `trade::Stores`.
    Ware {
        Wood,
        Stone,
        Iron,
        Food,
        Coins,
        Grain,
        Flour,
        Flax,
        Cloth,
        Tools,
        Arms,
        Bread,
    }
);

ids!(
    /// The first cause why a ware does not come.
    Shortage {
        None,
        /// Nobody makes it: `Lack::kind` is missing.
        NoBuilding,
        UnderConstruction,
        NoWorkers,
        NoWay,
        StoreFull,
        /// Less is made than is needed.
        TooLittle,
    }
);

ids!(
    /// Why the computer wants a building. Only shown for finding mistakes.
    Why {
        /// More is eaten than comes in.
        Hunger,
        EmptyStore,
        /// Too little for the people who will still come.
        MoreFood,
        /// Too little for everything that is planned.
        Wood,
        Stone,
        Beds,
        Mood,
        Army,
        Iron,
        /// Needed for the troop that beats the hostile army.
        Answer,
        Trade,
        Room,
        Guard,
        /// Something is left to study, in matches with research.
        Study,
    }
);

ids!(
    /// Kinds of food that somebody gathers. Bread is the fourth one: it comes out of a chain
    /// and lies in `trade::Stores`.
    Dish {
        Fish,
        Vegetables,
        Cheese,
    }
);
pub const DISHES: usize = Dish::ALL.len();

ids!(Need {
    Food,
    Safety,
    Company
});

ids!(
    /// Why the mood is as it is.
    Cause {
        Hunger,
        Variety,
        Supplies,
        Beds,
        Losses,
        Water,
        Tavern,
        Feast,
    }
);

ids!(
    /// Do people come or go, and why not?
    Movement {
        /// The mood is bad, but only the last few are left.
        Loyal,
        /// They will leave soon if nothing changes.
        Restless,
        Leaving,
        /// Nobody comes and nobody goes.
        Wavering,
        Hungry,
        Threatened,
        Full,
        Arriving,
        /// Who has no bed will leave soon, however good the mood is.
        Homeless,
    }
);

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
    LineTooLong,
    NothingToBuild,
    /// Buying and selling need a finished market.
    NeedsMarket,
    StoreFull,
    /// Some troops need a finished building besides the barracks.
    NeedsSmithy,
    NeedsGrainField,
    /// A routed squad obeys nobody.
    Fleeing,
    /// From here on walls: `WALL_REASONS` in `src/sim/protocol.ts`.
    NeedsStraightWall,
    NeedsStoneWall,
    GateStandsHere,
    RidersStayBelow,
    PalisadeNotWalkable,
    WallIsWhole,
    NoRoomOnWall,
    NoRoomForFormation,
    /// From here on sieges: `SIEGE_REASONS`.
    NeedsSappers,
    NoRoomForGear,
    TooNearWall,
    LadderNeedsStone,
    TooFarAway,
    TooFewMen,
    BurnedJustNow,
    BeesStillHere,
    NothingBurns,
    TooFewOnPiece,
    RidersServeNoGear,
    /// `TRUCE_REASONS`: until the grace of the letter is over, see `truce.rs`.
    Truce,
    /// From here on research, see `research.rs`.
    NotResearched,
    NeedsScriptorium,
    ResearchRunning,
    /// Nothing of the step before is known.
    EarlierStep,
    /// The house has chosen the alternative.
    Excluded,
    AlreadyKnown,
    /// It rests after it was used.
    NotReady,
    EnemyNear,
    /// Only close before an own piece of a wall.
    NeedsOwnWall,
    /// Ladders and rams do not get across water.
    MoatStopsGear,
    /// Mercenaries cannot be filled up.
    HiredMen,
    TooNearFoe,
    /// Each house has a single one.
    OnlyOne,
    /// The market sells nothing to a castle that is cut off, see `blockade.rs`.
    Encircled,
    /// From here on the later steps of fortification, see `bastions.rs`.
    TooNearMarket,
});

ids!(
    /// What is laid out in a line.
    LineKind {
        Way,
        Palisade,
        Wall,
    }
);

ids!(
    /// What an order for a line finds on a tile.
    Spot {
        New,
        /// There is one already, it costs nothing.
        Paved,
        /// Bridge or ford, stays as it is.
        Crossing,
        Blocked,
    }
);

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
    UnderConstruction,
    /// What is worked up here has run out.
    NoMaterial,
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
    /// A squad stopped because its way was closed on the march.
    NoWay,
    /// `value` is the part of the wall that gave way.
    WallLost,
    /// `value` men stood on a wall that gave way.
    MenFellWithWall,
    WallAttacked,
    WallMended,
    /// Goods for mending have run out.
    SappersWait,
    /// From here on sieges: `SIEGE_EVENTS`. `value` is the kind of the gear.
    GearReady,
    GearLost,
    GearBurns,
    GearDecays,
    LadderFell,
    /// `value` is the part of the wall.
    WallBurns,
    FireOut,
    MenOnWall,
    /// Gear of the enemy, `value` is its number.
    LadderAtWall,
    RamAtWall,
    SlingAtWall,
    /// `TRUCE_EVENTS`. `owner` has written, `value` is his house.
    FeudLetter,
    /// From here on research. `value` is the `Advance`.
    ResearchDone,
    /// Nobody has written for half a minute.
    ResearchHalted,
    MarketDayOver,
    /// `owner` is the one whose castle it is.
    EncirclementBegins,
    EncirclementEnds,
    /// The castle has no hit points left, but its garrison holds out.
    KeepHolds,
});

ids!(GearKind {
    Ladder,
    Ram,
    Sling,
    Shelter
});

ids!(Thrown { Pitch, Bees });

ids!(
    /// What stands on one tile of a wall.
    WallPart {
        Palisade,
        Wall,
        PalisadeGate,
        Gate,
        Tower,
    } later {
        /// Low, without a crown, and only the own people climb over it, see `bastions.rs`.
        Outwall,
    }
);

ids!(
    /// Whom a gate lets pass.
    GateMode {
        /// The own side, never an enemy.
        Automatic,
        Open,
        Shut,
    }
);

ids!(
    /// How a piece of a wall looks.
    Stage {
        Intact,
        Damaged,
        Brittle,
        Collapsed,
    }
);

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
    pub const BUILD_LINE: i32 = 16;
    pub const BUY: i32 = 17;
    pub const SELL: i32 = 18;
    pub const CARGO: i32 = 19;
    pub const MAKE: i32 = 20;
    pub const BUILD_GATE: i32 = 21;
    pub const BUILD_TOWER: i32 = 22;
    pub const SET_GATE: i32 = 23;
    pub const ATTACK_WALL: i32 = 24;
    pub const MEND_WALL: i32 = 25;
    pub const BUILD_GEAR: i32 = 26;
    pub const TAKE_GEAR: i32 = 27;
    pub const USE_GEAR: i32 = 28;
    pub const ATTACK_GEAR: i32 = 29;
    pub const THROW: i32 = 30;
    pub const DOUSE: i32 = 31;
    pub const DROP_STONES: i32 = 32;
    pub const BUILD_POSTERN: i32 = 33;
    pub const ANSWER_FEUD: i32 = 34;
    pub const RESEARCH: i32 = 35;
    // All further ones need an advance, see `research.rs`.
    pub const PRESET: i32 = 36;
    pub const STAPLE: i32 = 37;
    pub const CART: i32 = 38;
    pub const EXCHANGE: i32 = 39;
    pub const HIRE: i32 = 40;
    pub const MARKET_DAY: i32 = 41;
    pub const DROP_GATE: i32 = 42;
    pub const BUILD_MOAT: i32 = 43;
    pub const BUILD_OUTWALL: i32 = 44;
    pub const BUILD_HOARDING: i32 = 45;
    pub const GARRISON: i32 = 46;
    pub const BUILD_OUTWORK: i32 = 47;
    pub const BUILD_CAMP: i32 = 48;
}

impl Kind {
    pub fn data(self) -> &'static BuildingData {
        &BUILDINGS[self as usize]
    }

    /// Goods per minute with all workers and an average way.
    pub fn per_minute(self) -> i32 {
        let data = self.data();
        let trade = data.trade.or(data.recipe.map(|recipe| recipe.as_trade()));
        trade.map_or(0, |trade| {
            output_per_minute(&trade, data.workers, AVERAGE_WAY)
        })
    }
}

impl LineKind {
    pub fn data(self) -> &'static LineData {
        &LINES[self as usize]
    }
}

/// `way` is the walk to the storage in ticks.
pub fn output_per_minute(trade: &Trade, workers: i32, way: i32) -> i32 {
    trade.load * workers * MINUTE / (trade.work_ticks + 2 * way)
}

/// About eight tiles.
pub(crate) const AVERAGE_WAY: i32 = 64;

pub const START_GOODS: Goods = [130, 30, 0, 60, 40];
pub const START_RESIDENTS: i32 = 12;
pub const START_MOOD: i32 = 62;
/// Supplies in the store and the well of the castle. Index = `Cause`.
pub const START_MOOD_PARTS: [i32; Cause::ALL.len()] = [0, 0, 6, 0, 0, 6, 0, 0];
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
pub const COIN_FUND: i32 = 53_000;
pub const MOOD_STEP_TICKS: i32 = 2 * SECOND;
/// Food of one kind counts as eaten recently for this long.
pub const VARIETY_TICKS: i32 = 2 * MINUTE;
pub const LOSS_MEMORY_TICKS: i32 = 2 * MINUTE;
pub const ARRIVAL_MOOD: i32 = 45;
/// After losses fewer people dare to move in.
pub const SHAKEN_ARRIVAL: i32 = 2;
/// In a long war hardly anybody does.
pub const SLOW_ARRIVAL: i32 = 4;
pub const LEAVING_MOOD: i32 = 35;
/// People put up with a bad mood for so long before the first one leaves.
pub const LEAVING_GRACE: i32 = 20 * SECOND;
pub const LEAVING_TICKS: i32 = 15 * SECOND;
/// So long people without a bed wait for a new house.
pub const BED_GRACE: i32 = 2 * MINUTE;

/// From the middle of a well to the middle of a house, fixed point.
pub const WELL_REACH: i32 = 9 * UNIT;
/// Time between two feasts, and how long people talk about one.
pub const FEAST_PAUSE: i32 = 4 * MINUTE;
pub const FEAST_MEMORY: i32 = 5 * MINUTE;
/// One food for so many residents. At least so much food has to be left after a feast.
pub const PEOPLE_PER_FEAST_MEAL: i32 = 4;
pub const GREEN_RESERVE: i32 = 40;

/// Bits of `Player::mood_flags`. Their effects are in `folk.rs`.
pub mod mood {
    pub const HUNGRY: i32 = 1;
    pub const ONE_SIDED_FOOD: i32 = 2;
    pub const VARIED_FOOD: i32 = 4;
    pub const TAVERN: i32 = 8;
    pub const CROWDED: i32 = 16;
    pub const RECENT_LOSSES: i32 = 32;
    pub const PLENTY_OF_FOOD: i32 = 64;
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
    /// It builds a house when fewer beds than this are free.
    pub spare_beds: i32,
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
    /// Every so many squads one is chosen against the hostile army, 0 for never.
    pub answers: i32,
    /// Keeps its iron for these instead of sending for own knights.
    pub saves_iron: bool,
    /// Answers a market of the other side with one of its own, and iron
    /// bought there with more knights.
    pub trades: bool,
    /// Digs a well for its people once everything else stands.
    pub digs_well: bool,
    /// Puts a palisade with a gate around its castle once it has an army.
    pub fortifies: bool,
    /// The army should grow by one squad in this time.
    pub squad_pace: i32,
    /// More residents per minute in long matches, so that they come to an end.
    pub late_growth: i32,
    /// Breaks a wall where it costs him least instead of where it lies nearest.
    pub seeks_weak_spot: bool,
    /// Every so many ticks he thinks of that place again, 0 for never.
    pub thinks_again: i32,
    /// Raids what lies outside when a storm of the castle has no chance.
    pub raids: bool,
    /// Goes for market rights itself. The lowest level only stops whoever holds all three.
    pub claims_markets: bool,
}

pub const LATE_MATCH: i32 = 15 * MINUTE;

pub const FEUD_NOTICE: i32 = 60 * SECOND;

/// Index = `Difficulty`.
const OPPONENTS: [OpponentData; 3] = [
    OpponentData {
        think_ticks: 50,
        sites_at_once: 1,
        residents: 34,
        spare_beds: 5,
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
        answers: 0,
        saves_iron: false,
        trades: false,
        digs_well: false,
        fortifies: false,
        squad_pace: 5 * MINUTE,
        late_growth: 0,
        seeks_weak_spot: false,
        thinks_again: 0,
        raids: false,
        claims_markets: false,
    },
    OpponentData {
        think_ticks: 25,
        sites_at_once: 2,
        residents: 66,
        spare_beds: 2,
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
        answers: 4,
        saves_iron: false,
        trades: false,
        digs_well: false,
        fortifies: true,
        squad_pace: 2 * MINUTE + 50 * SECOND,
        late_growth: 2,
        seeks_weak_spot: true,
        thinks_again: 0,
        raids: false,
        claims_markets: true,
    },
    OpponentData {
        think_ticks: 10,
        sites_at_once: 2,
        residents: 104,
        spare_beds: 5,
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
        answers: 3,
        saves_iron: false,
        trades: true,
        digs_well: false,
        fortifies: true,
        squad_pace: 2 * MINUTE + 30 * SECOND,
        late_growth: 4,
        seeks_weak_spot: true,
        thinks_again: 5 * SECOND,
        raids: true,
        claims_markets: true,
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
            // It once stood still after ten minutes, with full stores.
            Self::Easy => {
                data.digs_well = true;
                data.late_growth = 2;
            }
            Self::Medium => {
                data.answers = 8;
                data.residents = 52;
                data.knights = 1;
                data.late_growth = 4;
            }
            // Fewer knights among his squads, and none while he has an answer to the hostile army.
            // Seldom an answer and fewer people: with every third squad he won two of three matches.
            Self::Hard => {
                data.knights = 1;
                data.saves_iron = true;
                data.answers = 5;
                data.residents = 60;
            }
        }
        data
    }
}
