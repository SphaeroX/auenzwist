//! Water runs to the edge or into the lake, and can be crossed where it should be.

use auenzwist_sim::map::{Land, Map, Terrain};
use auenzwist_sim::river_net::{COURSE, END};

fn lands() -> impl Iterator<Item = (u32, Map)> {
    let kinds = [
        (128, 2, 40),
        (128, 3, 25),
        (128, 4, 25),
        (256, 2, 8),
        (256, 4, 8),
    ];
    kinds.into_iter().flat_map(|(size, seats, count)| {
        let land = Land::new(size, seats).expect("possible land");
        (1000..1000 + count).map(move |seed| (seed, Map::draw(seed, land)))
    })
}

#[test]
fn all_water_runs_to_the_edge_or_into_the_lake_and_never_in_a_circle() {
    let mut lakes = 0;
    let mut count = 0;
    for (seed, map) in lands() {
        let mut in_lake = 0;
        for y in 0..map.size {
            for x in 0..map.size {
                let tile = map.index(x, y).expect("tile");
                let is_wet = map.terrain[tile].is_wet();
                assert_eq!(is_wet, map.flow[tile] != 0, "seed {seed}: {x}, {y}");
                if !is_wet {
                    continue;
                }
                let (mut at, mut steps) = ((x, y), 0);
                loop {
                    let here = map.index(at.0, at.1).expect("on the map");
                    let course = map.flow[here];
                    assert!(course != 0, "seed {seed}: runs onto dry land at {at:?}");
                    if course == END {
                        break;
                    }
                    let (dx, dy) = COURSE[usize::from(course) - 1];
                    at = (at.0 + dx, at.1 + dy);
                    steps += 1;
                    assert!(steps < map.size * 6, "seed {seed}: circle at {at:?}");
                }
                let last = map.size - 1;
                let at_edge = [at.0, at.1].iter().any(|&side| side == 0 || side == last);
                in_lake += i32::from(!at_edge);
                assert!(at_edge || is_lake(&map, at), "seed {seed}: ends at {at:?}");
            }
        }
        lakes += u32::from(in_lake > 0);
        count += 1;
    }
    // Both kinds of rivers exist.
    assert!(
        lakes > count / 6 && lakes < count * 2 / 3,
        "{lakes} of {count}"
    );
}

/// Open water all around, wider than any river.
fn is_lake(map: &Map, (x, y): (i32, i32)) -> bool {
    let near = (-9..=9).flat_map(|dy| (-9..=9).map(move |dx| (x + dx, y + dy)));
    let still = near.filter(|&(x, y)| map.index(x, y).is_some_and(|tile| map.flow[tile] == END));
    still.count() > 60
}

/// On the first four lands it once did.
#[test]
fn water_never_squeezes_through_between_two_dry_tiles() {
    let once_bad = [
        (128, 2, 3_173_158_986),
        (128, 3, 3_000_963),
        (256, 3, 3_000_263),
        (256, 3, 685_450_488),
    ];
    let known = once_bad.map(|(size, seats, seed)| {
        let land = Land::new(size, seats).expect("possible land");
        (seed, Map::draw(seed, land))
    });
    for (seed, map) in known.into_iter().chain(lands()) {
        for y in 0..map.size {
            for x in 0..map.size {
                let course = map.flow[map.index(x, y).expect("tile")];
                if course == 0 || course == END {
                    continue;
                }
                let (dx, dy) = COURSE[usize::from(course) - 1];
                for (x, y) in [(x + dx, y), (x, y + dy)] {
                    let beside = map.at(x, y).expect("on the map");
                    assert!(beside.is_wet(), "seed {seed}, {}: {x}, {y}", map.size);
                }
            }
        }
    }
}

#[test]
fn water_never_runs_uphill() {
    for (seed, map) in lands() {
        for y in 0..map.size {
            for x in 0..map.size {
                let corners = [(0, 0), (1, 0), (0, 1), (1, 1)];
                let heights = corners.map(|(dx, dy)| map.height(x + dx, y + dy));
                let terrain = map.at(x, y).expect("tile");
                if terrain.is_wet() {
                    // The surface is at 0 everywhere, the bed below it.
                    assert!(heights.iter().all(|&h| h < 0), "seed {seed}: {x}, {y}");
                }
                if terrain == Terrain::Ford {
                    // Nobody drowns in a ford.
                    assert!(heights.iter().all(|&h| h >= -30), "seed {seed}: {x}, {y}");
                }
            }
        }
        // No dry corner lies below the surface, so no water would run out of its bed.
        for y in 0..=map.size {
            for x in 0..=map.size {
                let around = [(-1, -1), (0, -1), (-1, 0), (0, 0)];
                let mut touching = around.iter().filter_map(|(dx, dy)| map.at(x + dx, y + dy));
                if touching.all(|terrain| !terrain.is_wet()) {
                    assert!(map.height(x, y) > 0, "seed {seed}: corner {x}, {y}");
                }
            }
        }
    }
}

#[test]
fn every_land_has_one_bridge_and_at_least_two_fords() {
    for (seed, map) in lands() {
        assert_eq!(patches(&map, Terrain::Bridge), 1, "seed {seed}");
        assert!(patches(&map, Terrain::Ford) >= 2, "seed {seed}");
    }
}

/// Number of connected patches of a terrain.
fn patches(map: &Map, terrain: Terrain) -> usize {
    let mut seen = vec![false; map.terrain.len()];
    let mut count = 0;
    for y in 0..map.size {
        for x in 0..map.size {
            let mut open = vec![(x, y)];
            let mut size = 0;
            while let Some((x, y)) = open.pop() {
                if map.at(x, y) != Some(terrain) {
                    continue;
                }
                let tile = map.index(x, y).expect("tile");
                if std::mem::replace(&mut seen[tile], true) {
                    continue;
                }
                size += 1;
                open.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]);
            }
            count += usize::from(size > 0);
        }
    }
    count
}
