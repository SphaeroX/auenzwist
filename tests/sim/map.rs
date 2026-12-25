use auenzwist_sim::map::{CORNERS, Map, SIZE, Terrain, index};
use auenzwist_sim::path::{self, FAR};

const SEEDS: std::ops::Range<u32> = 0..80;

#[test]
fn same_seed_gives_same_map() {
    for seed in 0..5 {
        let (a, b) = (Map::generate(seed), Map::generate(seed));
        assert_eq!(a.terrain, b.terrain);
        assert_eq!(a.heights, b.heights);
        assert_ne!(a.terrain, Map::generate(seed + 1).terrain);
    }
    Map::generate(u32::MAX);
}

#[test]
fn all_crossings_are_reachable_from_both_castles() {
    for seed in SEEDS {
        let map = Map::generate(seed);
        for player in 0..2 {
            let field = path::distances(&map.walk(), &map.castle_tiles(player));
            for (tile, terrain) in map.terrain.iter().enumerate() {
                if matches!(terrain, Terrain::Bridge | Terrain::Ford) {
                    assert_ne!(
                        field[tile], FAR,
                        "seed {seed}, player {player}, tile {tile}"
                    );
                }
            }
            let other = map.castle_tiles(1 - player)[0];
            assert_ne!(field[other], FAR, "seed {seed}");
        }
    }
}

#[test]
fn one_bridge_and_two_fords_cross_the_river() {
    for seed in SEEDS {
        let map = Map::generate(seed);
        assert_eq!(groups(&map, Terrain::Bridge), 1, "seed {seed}");
        assert_eq!(groups(&map, Terrain::Ford), 2, "seed {seed}");
        // Without crossings the river separates the castles.
        let mut walk = map.walk();
        for (tile, terrain) in map.terrain.iter().enumerate() {
            if terrain.is_wet() {
                walk[tile] = 0;
            }
        }
        let field = path::distances(&walk, &map.castle_tiles(0));
        assert_eq!(field[map.castle_tiles(1)[0]], FAR, "seed {seed}");
    }
}

fn groups(map: &Map, kind: Terrain) -> usize {
    let mut open: Vec<bool> = map.terrain.iter().map(|terrain| *terrain == kind).collect();
    let mut groups = 0;
    while let Some(start) = open.iter().position(|is_open| *is_open) {
        groups += 1;
        let mut stack = vec![start];
        open[start] = false;
        while let Some(tile) = stack.pop() {
            let (x, y) = (tile as i32 % SIZE, tile as i32 / SIZE);
            for (dx, dy) in [(0, 1), (1, 0), (0, -1), (-1, 0)] {
                if let Some(next) = index(x + dx, y + dy)
                    && open[next]
                {
                    open[next] = false;
                    stack.push(next);
                }
            }
        }
    }
    groups
}

#[test]
fn resources_are_equally_far_for_both_sides() {
    for seed in SEEDS {
        let map = Map::generate(seed);
        let (a, b) = (map.resource_ways(0), map.resource_ways(1));
        for resource in 0..4 {
            let (short, long) = (a[resource].min(b[resource]), a[resource].max(b[resource]));
            assert!(short > 0 && long != FAR, "seed {seed}");
            assert!(long * 100 <= short * 125, "seed {seed}: {short} and {long}");
            assert!(
                long <= 220,
                "seed {seed}, resource {resource}: {long} is too far"
            );
        }
    }
}

#[test]
fn water_lies_below_the_land() {
    for seed in SEEDS {
        let map = Map::generate(seed);
        assert_eq!(map.heights.len(), (CORNERS * CORNERS) as usize);
        for y in 0..SIZE {
            for x in 0..SIZE {
                let corners = [
                    map.height(x, y),
                    map.height(x + 1, y),
                    map.height(x, y + 1),
                    map.height(x + 1, y + 1),
                ];
                if map.at(x, y).is_some_and(Terrain::is_wet) {
                    assert!(corners.iter().all(|height| *height < 0), "seed {seed}");
                } else {
                    assert!(corners.iter().any(|height| *height > 0) || map.is_shore_like(x, y));
                }
            }
        }
    }
}

trait ShoreLike {
    fn is_shore_like(&self, x: i32, y: i32) -> bool;
}

impl ShoreLike for Map {
    fn is_shore_like(&self, x: i32, y: i32) -> bool {
        (-1..=1).any(|dy| (-1..=1).any(|dx| self.at(x + dx, y + dy).is_some_and(Terrain::is_wet)))
    }
}

#[test]
fn castles_stand_on_free_flat_ground() {
    for seed in SEEDS {
        let map = Map::generate(seed);
        for (x, y) in map.castles {
            for dy in 0..4 {
                for dx in 0..4 {
                    assert_eq!(map.at(x + dx, y + dy), Some(Terrain::Grass), "seed {seed}");
                }
            }
            let heights: Vec<i32> = (0..=4)
                .flat_map(|dy| (0..=4).map(move |dx| (dx, dy)))
                .map(|(dx, dy)| map.height(x + dx, y + dy))
                .collect();
            let (low, high) = (heights.iter().min(), heights.iter().max());
            assert!(high.unwrap() - low.unwrap() <= 60, "seed {seed}");
        }
    }
}

/// `cargo test --test map -- --ignored --nocapture`
#[test]
#[ignore = "prints a map for the eye"]
fn print_map() {
    let map = Map::generate(3);
    for row in map.terrain.chunks(SIZE as usize) {
        let line: String = row
            .iter()
            .map(|terrain| match terrain {
                Terrain::Grass => '.',
                Terrain::Water => '~',
                Terrain::Ford => '-',
                Terrain::Bridge => '=',
                Terrain::Forest => 'T',
                Terrain::Stone => 'S',
                Terrain::Iron => 'I',
            })
            .collect();
        println!("{line}");
    }
    println!(
        "{:?} {:?} {:?}",
        map.castles,
        map.resource_ways(0),
        map.resource_ways(1)
    );
}
