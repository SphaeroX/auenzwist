//! Wood and stone lie where the player sees them at the start, beside the castle and not behind
//! the edge of the picture before its gate: the guide asks for a woodcutter first.

use auenzwist_sim::data::CASTLE_SIZE;
use auenzwist_sim::map::{Land, Map, Terrain};

/// Tiles beside the castle, above it and below its lower wall that the first view shows.
const BESIDE: i32 = 15;
const ABOVE: i32 = 7;
const BELOW: i32 = 2;

fn sees(map: &Map, (left, top): (i32, i32), kind: Terrain) -> bool {
    let bottom = top + CASTLE_SIZE + BELOW;
    (top - ABOVE..bottom).any(|y| {
        (left - BESIDE..left + CASTLE_SIZE + BESIDE).any(|x| {
            map.index(x, y)
                .is_some_and(|tile| map.terrain[tile] == kind)
        })
    })
}

fn check(kind: Terrain) {
    let (mut seen, mut all) = (0, 0);
    for (size, seats, count) in [(128, 2, 60), (128, 4, 20), (256, 2, 6)] {
        let land = Land::new(size, seats).expect("possible land");
        for seed in 0..count {
            let map = Map::draw(seed, land);
            for &start in &map.starts {
                all += 1;
                seen += i32::from(sees(&map, start, kind));
            }
        }
    }
    assert!(seen * 100 >= all * 90, "{seen} of {all}");
}

#[test]
fn nearly_every_castle_sees_wood_at_the_start() {
    check(Terrain::Forest);
}

#[test]
fn nearly_every_castle_sees_stone_at_the_start() {
    check(Terrain::Stone);
}
