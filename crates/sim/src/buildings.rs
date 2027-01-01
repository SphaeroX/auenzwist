//! Every building and every line as a table: size, price, building time, workers, stores and
//! trade. Only numbers live here, the rules are in `construction.rs`, `lines.rs` and
//! `economy.rs`. Everything is available through `data` as well.

use crate::data::{Dish, FOOD, Goods, IRON, SECOND, STONE, WOOD, Ware};
use crate::map::Terrain;
use crate::math::UNIT;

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

/// What a workshop or a field makes in one turn. The input lies in the building before, the
/// output afterwards, until somebody carries it away.
#[derive(Clone, Copy, Debug)]
pub struct Recipe {
    pub input: Option<(Ware, i32)>,
    pub output: Ware,
    pub load: i32,
    pub work_ticks: i32,
}

impl Recipe {
    /// For the output per minute only.
    pub(crate) fn as_trade(self) -> Trade {
        Trade {
            good: self.output as usize,
            load: self.load,
            work_ticks: self.work_ticks,
        }
    }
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
    /// Instead of a trade. A smithy makes arms as well, see `Building::recipe`.
    pub recipe: Option<Recipe>,
    /// What kind of food the trade brings.
    pub dish: Option<Dish>,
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
    recipe: None,
    dish: None,
    shooter: None,
};

const fn trade(good: usize, load: i32, work_ticks: i32) -> Option<Trade> {
    Some(Trade {
        good,
        load,
        work_ticks,
    })
}

const fn recipe(
    input: Option<(Ware, i32)>,
    output: Ware,
    load: i32,
    work_ticks: i32,
) -> Option<Recipe> {
    Some(Recipe {
        input,
        output,
        load,
        work_ticks,
    })
}

/// Edge of the castle in tiles. Maps, reaches and the battle around it follow this number.
pub const CASTLE_SIZE: i32 = 8;
/// Distances from the middle of the castle are meant for walls 2 tiles away. Fixed point.
pub const CASTLE_EXTRA: i32 = (CASTLE_SIZE - 4) * UNIT / 2;

/// Index = `Kind`.
pub(crate) const BUILDINGS: [BuildingData; 24] = [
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
        dish: Some(Dish::Fish),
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
        dish: Some(Dish::Vegetables),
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
    // Dairy
    BuildingData {
        size: 3,
        cost: [40, 15, 0, 0, 0],
        build_ticks: 18 * SECOND,
        workers: 3,
        hp: 450,
        trade: trade(FOOD, 4, 200),
        dish: Some(Dish::Cheese),
        ..PLAIN
    },
    // Well
    BuildingData {
        cost: [10, 20, 0, 0, 0],
        ..PLAIN
    },
    // Green
    BuildingData {
        size: 4,
        cost: [30, 0, 0, 0, 10],
        hp: 300,
        ..PLAIN
    },
    // GrainField
    BuildingData {
        size: 3,
        cost: [20, 0, 0, 0, 0],
        workers: 2,
        hp: 300,
        recipe: recipe(None, Ware::Grain, 3, 272),
        ..PLAIN
    },
    // FlaxField
    BuildingData {
        size: 3,
        cost: [20, 0, 0, 0, 0],
        workers: 2,
        hp: 300,
        recipe: recipe(None, Ware::Flax, 3, 272),
        ..PLAIN
    },
    // Mill
    BuildingData {
        size: 3,
        cost: [80, 40, 0, 0, 0],
        build_ticks: 25 * SECOND,
        workers: 3,
        hp: 600,
        site: Site::Shore,
        recipe: recipe(Some((Ware::Grain, 4)), Ware::Flour, 4, 672),
        ..PLAIN
    },
    // Bakery
    BuildingData {
        cost: [40, 20, 0, 0, 0],
        build_ticks: 20 * SECOND,
        workers: 2,
        recipe: recipe(Some((Ware::Flour, 3)), Ware::Bread, 18, 272),
        ..PLAIN
    },
    // Weaver
    BuildingData {
        cost: [40, 20, 0, 0, 0],
        build_ticks: 20 * SECOND,
        workers: 2,
        recipe: recipe(Some((Ware::Flax, 4)), Ware::Cloth, 2, 352),
        ..PLAIN
    },
    // Smithy
    BuildingData {
        cost: [40, 30, 0, 0, 0],
        build_ticks: 20 * SECOND,
        workers: 2,
        recipe: recipe(Some((Ware::Iron, 2)), Ware::Tools, 2, 272),
        ..PLAIN
    },
    // Market
    BuildingData {
        size: 3,
        cost: [30, 20, 0, 0, 0],
        build_ticks: 20 * SECOND,
        ..PLAIN
    },
    // Landing
    BuildingData {
        cost: [30, 10, 0, 0, 0],
        workers: 1,
        site: Site::Shore,
        ..PLAIN
    },
    // Scriptorium. No coins, research needs them.
    BuildingData {
        cost: [40, 30, 0, 0, 0],
        build_ticks: 20 * SECOND,
        workers: 2,
        hp: 450,
        ..PLAIN
    },
    // Field camp
    BuildingData {
        cost: [40, 0, 0, 0, 0],
        build_ticks: 20 * SECOND,
        hp: 400,
        ..PLAIN
    },
];

/// What a line is made of, for each new tile.
#[derive(Clone, Copy, Debug)]
pub struct LineData {
    pub cost: Goods,
    pub build_ticks: i32,
    /// Grass costs 10.
    pub walk_cost: u8,
}

/// Tiles of one order, 96 m.
pub const LONGEST_LINE: i32 = 24;

/// Speed of carriers on a way in percent of what the ground gives everybody: with it they are
/// twice as fast as on grass, squads four tenths faster. They stop for a moment on every tile, so
/// with 140 the last bit of each one cost a whole step more: 5 instead of 4.
pub const CARRIER_ON_WAY: i32 = 141;

/// Index = `LineKind`.
pub(crate) const LINES: [LineData; 3] = [
    // Way
    LineData {
        cost: [1, 0, 0, 0, 0],
        build_ticks: SECOND,
        walk_cost: 7,
    },
    // Palisade and wall: the rest is in `walls.rs`.
    LineData {
        cost: [4, 0, 0, 0, 0],
        build_ticks: 2 * SECOND,
        walk_cost: 0,
    },
    LineData {
        cost: [0, 28, 0, 0, 0],
        build_ticks: 6 * SECOND,
        walk_cost: 0,
    },
];
