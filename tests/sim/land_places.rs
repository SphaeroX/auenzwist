//! Every castle has places for the buildings it lives on, and as much ground as the others.
//! Counted here on the finished land, whatever the generator checks itself.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{CASTLE_REACH, CASTLE_SIZE, Kind, Reason};
use auenzwist_sim::map::{Land, Map, Terrain, castle_center};
use auenzwist_sim::math::{Point, UNIT};

/// Less than this is no choice: a few houses and nothing fits any more.
const LEAST: usize = 6;
/// Tiles from the castle to the farthest plot that may count.
const AROUND: i32 = CASTLE_REACH / UNIT;

/// Lands that once lacked a place, or had iron only on a slope.
const ONCE_BAD: [u32; 4] = [3_000_237, 3_001_359, 1_684_746_106, 2_027_808_484];

/// Small lands for two and three with a draft that only the check of the places, or only the one
/// of the ground, throws away. Without these checks the tests here have to fail.
const NEEDS_CHECKS: [u32; 7] = [
    2_182_647_765,
    2_960_350_177,
    3_341_330_138,
    1_710_988_721,
    958_016_968,
    239_965_984,
    374_554_005,
];

fn check(size: i32, seats: i32, first: u32, count: u32) {
    let land = Land::new(size, seats).expect("possible land");
    let seeds = (first..first + count).map(|at| at.wrapping_mul(2_654_435_769));
    let seeds: Vec<u32> = seeds.chain(ONCE_BAD).chain(NEEDS_CHECKS).collect();
    std::thread::scope(|scope| {
        for part in seeds.chunks(seeds.len() / 8 + 1) {
            scope.spawn(move || {
                for &seed in part {
                    check_one(land, seed);
                }
            });
        }
    });
}

fn check_one(land: Land, seed: u32) {
    let sim = Sim::on(land, seed, None);
    let name = format!("seed {seed}, {land:?}");
    for player in 0..2 {
        for kind in [Kind::Woodcutter, Kind::Quarry, Kind::IronMine, Kind::Fisher] {
            let places = count_places(&sim, player, kind);
            assert!(places >= LEAST, "{name}: {player} {kind:?} {places}");
        }
    }
    let ground = (0..sim.map.starts.len()).map(|seat| count_ground(&sim.map, seat));
    let (low, high) = (ground.clone().min().unwrap(), ground.max().unwrap());
    assert!(high * 100 <= low * 130, "{name}: ground {low} to {high}");
}

fn count_places(sim: &Sim, player: usize, kind: Kind) -> usize {
    let (left, top) = sim.map.starts[player];
    let around = |from: i32| from - AROUND..from + CASTLE_SIZE + AROUND;
    around(top)
        .flat_map(|y| around(left).map(move |x| (x, y)))
        .filter(|&(x, y)| {
            // Goods are no matter here.
            let answer = sim.can_place(player as i32, kind.id(), x, y, 0);
            matches!(answer, Reason::Ok | Reason::NotEnoughGoods)
        })
        // Enough is enough, every question costs a search for ways.
        .take(LEAST)
        .count()
}

/// Tiles of grass in reach of a castle.
fn count_ground(map: &Map, seat: usize) -> usize {
    let castle = castle_center(map.starts[seat]);
    (0..map.size)
        .flat_map(|y| (0..map.size).map(move |x| (x, y)))
        .filter(|&(x, y)| {
            map.at(x, y) == Some(Terrain::Grass)
                && castle.within(Point::tile_center(x, y), CASTLE_REACH)
        })
        .count()
}

#[test]
fn small_lands_for_two_have_room_for_everything() {
    check(Land::SMALL, 2, 1000, 400);
}

#[test]
fn small_lands_for_three_and_four_have_room_for_everything() {
    check(Land::SMALL, 3, 2000, 150);
    check(Land::SMALL, 4, 3000, 150);
}

#[test]
fn large_lands_have_room_for_everything() {
    check(Land::LARGE, 2, 4000, 40);
    check(Land::LARGE, 4, 5000, 40);
}
