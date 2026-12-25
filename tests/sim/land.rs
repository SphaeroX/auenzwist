//! Every new land is fair: the same ways to everything, over many seeds, sizes and seats.
//! One test per kind of land, so that they run side by side.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{CASTLE_SIZE, Difficulty, Kind};
use auenzwist_sim::map::{Land, Map, Terrain};
use auenzwist_sim::path::{self, FAR};

/// Spread over the whole range, so that not only small seeds are tried.
fn seeds(count: u32) -> impl Iterator<Item = u32> {
    seeds_from(0, count)
}

fn seeds_from(first: u32, count: u32) -> impl Iterator<Item = u32> {
    (first..first + count).map(|at| at.wrapping_mul(2_654_435_769))
}

fn land(size: i32, seats: i32) -> Land {
    Land::new(size, seats).expect("possible land")
}

/// Every kind of land gets seeds of its own.
fn check(size: i32, seats: i32, first: u32, count: u32) {
    for seed in seeds_from(first, count) {
        let map = Map::draw(seed, land(size, seats));
        check_map(
            &map,
            seats as usize,
            &format!("seed {seed}, {size}, {seats}"),
        );
    }
}

/// Ways as they are in a match: out of the gate in the south wall, and no way through a castle.
fn ways_from_gates(map: &Map) -> Vec<Vec<u32>> {
    let mut walk = map.walk();
    for seat in 0..map.starts.len() {
        for tile in map.seat_tiles(seat) {
            walk[tile] = 0;
        }
    }
    let gate = |x: i32, y: i32| map.index(x + CASTLE_SIZE / 2, y + CASTLE_SIZE - 1);
    let gates = map.starts.iter().map(|&(x, y)| gate(x, y).expect("gate"));
    gates
        .map(|right| path::distances(&walk, &[right - 1, right]))
        .collect()
}

/// To the nearest wood, stone, iron and shore.
fn nearest(map: &Map, field: &[u32]) -> [u32; 4] {
    let mut ways = [FAR; 4];
    for y in 0..map.size {
        for x in 0..map.size {
            let tile = map.index(x, y).expect("tile");
            let mut found = |resource: usize| ways[resource] = ways[resource].min(field[tile]);
            match map.terrain[tile] {
                Terrain::Forest => found(0),
                Terrain::Stone => found(1),
                Terrain::Iron => found(2),
                _ => {}
            }
            if map.is_shore(x, y) {
                found(3);
            }
        }
    }
    ways
}

fn check_map(map: &Map, seats: usize, name: &str) {
    assert_eq!(map.starts.len(), seats, "{name}");
    assert_eq!(map.castles[..], map.starts[..2], "{name}");
    let walk = map.walk();
    let fields = ways_from_gates(map);
    let castles: Vec<usize> = (0..seats).flat_map(|seat| map.seat_tiles(seat)).collect();

    for &tile in &castles {
        assert_eq!(map.terrain[tile], Terrain::Grass, "{name}: under a castle");
    }

    // All land hangs together, so every seat reaches every other one and all that lies between.
    for tile in 0..walk.len() {
        assert!(
            walk[tile] == 0 || fields[0][tile] != FAR || castles.contains(&tile),
            "{name}: tile {tile} is cut off"
        );
    }
    let least = if map.size == Land::LARGE { 800 } else { 450 };
    for (seat, field) in fields.iter().enumerate() {
        for other in 0..seat {
            let (x, y) = map.starts[other];
            let way = field[map.index(x + 3, y + CASTLE_SIZE).expect("before the gate")];
            assert!(
                way != FAR && way >= least,
                "{name}: {seat} to {other} {way}"
            );
        }
    }

    // Wood, stone, iron, shore.
    let resources: Vec<[u32; 4]> = fields.iter().map(|field| nearest(map, field)).collect();
    for resource in 0..4 {
        let ways = resources.iter().map(|ways| ways[resource]);
        let (low, high) = (ways.clone().min().unwrap(), ways.max().unwrap());
        assert!(high != FAR, "{name}: no resource {resource}");
        assert!(
            high * 100 <= low * 110,
            "{name}: {resource} {low} to {high}"
        );
    }

    assert_eq!(map.markets.len(), 3, "{name}");
    for &(x, y) in &map.markets {
        for down in -3..=3 {
            for right in -3..=3 {
                let tile = map.at(x + right, y + down).expect("on the map");
                assert_eq!(tile.walk_cost(), 10, "{name}: market {x}, {y}");
            }
        }
    }
    let to_markets = |field: &Vec<u32>| -> u32 {
        let ways = map.markets.iter().map(|&(x, y)| map.index(x, y));
        ways.map(|tile| field[tile.expect("on the map")]).sum()
    };
    let sums: Vec<u32> = fields.iter().map(to_markets).collect();
    let (low, high) = (*sums.iter().min().unwrap(), *sums.iter().max().unwrap());
    let spread = if seats == 2 { 110 } else { 140 };
    assert!(high * 100 <= low * spread, "{name}: markets {sums:?}");
    // The west market has its name for a reason.
    let [bridge, west, ford] = map.markets[..] else {
        unreachable!("three markets")
    };
    assert!(west.0 < bridge.0.min(ford.0), "{name}: {:?}", map.markets);
}

#[test]
fn small_lands_for_two_are_fair() {
    check(Land::SMALL, 2, 0, 120);
}

#[test]
fn small_lands_for_three_are_fair() {
    check(Land::SMALL, 3, 120, 100);
}

#[test]
fn small_lands_for_four_are_fair() {
    check(Land::SMALL, 4, 220, 100);
}

#[test]
fn large_lands_for_two_are_fair() {
    check(Land::LARGE, 2, 320, 60);
}

#[test]
fn large_lands_for_three_are_fair() {
    check(Land::LARGE, 3, 380, 60);
}

#[test]
fn large_lands_for_four_are_fair() {
    check(Land::LARGE, 4, 440, 60);
}

#[test]
fn a_seed_always_gives_the_same_land_and_another_seed_another_one() {
    for (size, seats) in [(128, 2), (128, 4), (256, 3)] {
        let draw = |seed| Map::draw(seed, land(size, seats));
        let (first, again, other) = (draw(5), draw(5), draw(6));
        assert_eq!(first.terrain, again.terrain);
        assert_eq!(first.heights, again.heights);
        assert_eq!(first.starts, again.starts);
        assert_eq!(first.markets, again.markets);
        assert_eq!(first.flow, again.flow);
        let tiles = first.terrain.iter().zip(&other.terrain);
        let changed = tiles.filter(|(a, b)| a != b).count();
        assert!(changed > first.terrain.len() / 20, "only {changed} tiles");
    }
}

#[test]
fn only_the_known_lands_exist() {
    assert_eq!(Land::new(96, 2), Some(Land::FIRST));
    for (size, seats) in [(96, 3), (127, 2), (0, 2), (-128, 2), (128, 1), (256, 5)] {
        assert_eq!(Land::new(size, seats), None, "{size}, {seats}");
    }
}

#[test]
fn both_houses_find_room_for_every_building() {
    for (size, seats) in [(128, 2), (128, 3), (128, 4), (256, 2), (256, 4)] {
        for seed in seeds(12) {
            let mut sim = Sim::on(land(size, seats), seed, None);
            for player in 0..2 {
                for &kind in Kind::ALL.iter().filter(|&&kind| kind != Kind::Castle) {
                    let place = sim.find_place(player, kind);
                    let name = format!("seed {seed}, {size}, {seats}");
                    assert!(place.is_some(), "{name}: {player} {kind:?}");
                }
            }
        }
    }
}

/// Reference for Node and the browsers, see `tests/support/native-land.ts`.
/// `cargo test --test land -- --ignored --nocapture`
#[test]
#[ignore = "prints checksums"]
fn print_sums() {
    let mut sums = Vec::new();
    for size in [Land::SMALL, Land::LARGE] {
        for seats in 2..=4 {
            for seed in seeds(8) {
                let sim = Sim::on(land(size, seats), seed, Some(Difficulty::Easy));
                let sum = sim.checksums().words()[1];
                sums.push([seed.cast_signed(), size, seats, sum]);
            }
        }
    }
    println!("lands {sums:?}");
}
