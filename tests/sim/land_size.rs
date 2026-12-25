//! Ways, building, walking and fighting do not depend on the size of the land.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{CASTLE_SIZE, Kind, Reason, Troop, command};
use auenzwist_sim::map::{Land, Map};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::path::{self, FAR, Walk};
use std::cmp::Reverse;
use std::collections::BinaryHeap;

fn on(size: i32, seed: u32) -> Sim {
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, None);
    for player in &mut sim.players {
        player.goods = [2000; 5];
    }
    sim
}

/// The plainest way to compute distances: no buckets and no rim.
fn slow_distances(walk: &Walk, source: usize) -> Vec<u32> {
    let mut field = vec![FAR; walk.len()];
    let mut open = BinaryHeap::from([Reverse((0, source))]);
    field[source] = 0;
    while let Some(Reverse((way, tile))) = open.pop() {
        if way > field[tile] {
            continue;
        }
        let (x, y) = walk.center(tile).tile();
        for dy in -1..=1 {
            for dx in -1..=1 {
                let is_open = path::passable(walk, x + dx, y + dy)
                    && path::passable(walk, x + dx, y)
                    && path::passable(walk, x, y + dy);
                let is_straight = dx == 0 || dy == 0;
                let can_enter = if is_straight {
                    path::passable(walk, x + dx, y + dy)
                } else {
                    is_open
                };
                if (dx, dy) == (0, 0) || !can_enter {
                    continue;
                }
                let next = walk.index(x + dx, y + dy).expect("on the map");
                let cost = u32::from(walk[next]);
                let total = way + if is_straight { cost } else { cost * 14 / 10 };
                if total < field[next] {
                    field[next] = total;
                    open.push(Reverse((total, next)));
                }
            }
        }
    }
    field
}

#[test]
fn ways_are_the_shortest_ones_on_every_size() {
    for (size, seats) in [(96, 2), (128, 3), (256, 4)] {
        let map = Map::draw(3, Land::new(size, seats).expect("possible land"));
        let walk = map.walk();
        // A corner and the edge as well, there a rim would show.
        for (x, y) in [(0, 0), (size - 1, size / 2), map.starts[1]] {
            let source = map.index(x, y).expect("tile");
            let fast = path::distances(&walk, &[source]);
            assert!(fast == slow_distances(&walk, source), "{size}: {x}, {y}");
        }
    }
}

#[test]
fn a_squad_walks_across_the_whole_land() {
    for size in [Land::SMALL, Land::LARGE] {
        let mut sim = on(size, 11);
        let start = sim.castle(0).expect("castle").center();
        let goal = sim.castle(1).expect("castle").center();
        let at = Point::new(start.x, start.y + 7 * UNIT);
        let target = Point::new(goal.x, goal.y + 7 * UNIT);
        let squad = sim.spawn_squad(0, Troop::Spearman, at);
        sim.command(0, command::MOVE, squad, target.x, target.y, 0);
        let mut ticks = 0;
        while sim.squad(squad).expect("squad").anchor.dist(target) > 2 * UNIT {
            sim.tick();
            ticks += 1;
            assert!(ticks < 20_000, "{size}: never arrives");
        }
        let far_off = |sim: &Sim| {
            let own = sim.soldiers.iter().filter(|s| s.squad == squad);
            own.filter(|s| s.pos.dist(target) > 6 * UNIT).count()
        };
        for _ in 0..300 {
            sim.tick();
        }
        assert_eq!(far_off(&sim), 0, "{size}: soldiers got lost");
    }
}

#[test]
fn squads_fight_beyond_the_old_edge() {
    let mut sim = on(Land::LARGE, 11);
    let size = sim.map.size;
    let free = |sim: &Sim, x: i32, y: i32| {
        (-5..=5).all(|dy| {
            (-5..=5).all(|dx| {
                let terrain = sim.map.at(x + dx, y + dy);
                terrain.is_some_and(|terrain| terrain.walk_cost() == 10)
            })
        })
    };
    let (x, y) = (100..size - 6)
        .rev()
        .flat_map(|y| (100..size - 6).map(move |x| (x, y)))
        .find(|&(x, y)| free(&sim, x, y))
        .expect("meadow");
    let place = |x| Point::tile_center(x, y);
    let ours = sim.spawn_squad(0, Troop::FootKnight, place(x - 3));
    let theirs = sim.spawn_squad(1, Troop::Archer, place(x + 3));
    sim.command(0, command::ATTACK_SQUAD, ours, theirs, 0, 0);
    for _ in 0..600 {
        sim.tick();
    }
    assert!(sim.players[1].fallen > 0, "nobody fell at {x}, {y}");
}

#[test]
fn building_ends_at_the_edge_of_the_land() {
    let sim = on(Land::LARGE, 11);
    let place = |x, y| sim.can_place(0, Kind::House.id(), x, y, 0);
    let last = sim.map.size - Kind::House.data().size;
    for (x, y) in [(last + 1, 50), (50, last + 1), (-1, 50), (256, 256)] {
        assert_eq!(place(x, y), Reason::OutsideMap, "{x}, {y}");
    }
    assert_ne!(place(last, last), Reason::OutsideMap);
    // Beyond the edge of the first land there is ground as well.
    assert_ne!(place(120, 120), Reason::OutsideMap);
}

#[test]
fn a_place_is_found_whenever_there_is_one() {
    for size in [Land::SMALL, Land::LARGE] {
        for seed in 0..3 {
            let mut sim = on(size, seed);
            for &kind in Kind::ALL.iter().filter(|&&kind| kind != Kind::Castle) {
                let found = sim.find_place(1, kind);
                let fits = |x, y| sim.can_place(1, kind.id(), x, y, 0) == Reason::Ok;
                let any = (0..size).any(|y| (0..size).any(|x| fits(x, y)));
                assert_eq!(found.is_some(), any, "{size}, {seed}: {kind:?}");
                assert!(found.is_none_or(|(x, y)| fits(x, y)), "{kind:?}");
            }
        }
    }
}

fn put(sim: &mut Sim, kind: Kind) -> i32 {
    let (x, y) = sim.find_place(0, kind).expect("place");
    sim.add_building(0, kind, x, y, 0, true)
}

/// Seeds whose first castle stands in rows the first land does not have.
fn far_south(size: i32) -> Sim {
    let mut sim = (0..200)
        .map(|seed| on(size, seed))
        .find(|sim| sim.map.castles[0].1 > size - 45)
        .expect("a castle in the south");
    // Nobody works for a full store.
    sim.players[0].goods = [50; 5];
    sim
}

#[test]
fn carriers_use_the_gate_on_every_size() {
    for size in [Land::SMALL, Land::LARGE] {
        let mut sim = far_south(size);
        put(&mut sim, Kind::Woodcutter);
        put(&mut sim, Kind::Garden);
        let (left, top) = sim.map.castles[0];
        let middle = left * UNIT + CASTLE_SIZE * UNIT / 2;
        let (mut at_gate, mut elsewhere) = (0, 0);
        for _ in 0..3000 {
            let before: Vec<(i32, i32)> = sim.workers.iter().map(|w| (w.id, w.load)).collect();
            sim.tick();
            for worker in &sim.workers {
                let (x, y) = worker.pos.tile();
                let is_inside = (left..left + CASTLE_SIZE).contains(&x)
                    && (top..top + CASTLE_SIZE).contains(&y);
                let is_in_passage = (worker.pos.x - middle).abs() <= UNIT / 4;
                assert!(!is_inside || is_in_passage, "{size}: through the wall");
                let had_load = before.iter().any(|&(id, load)| id == worker.id && load > 0);
                if had_load && worker.load == 0 {
                    if is_inside {
                        at_gate += 1;
                    } else {
                        elsewhere += 1;
                    }
                }
            }
        }
        assert!(at_gate > 5, "{size}: {at_gate}");
        assert_eq!(elsewhere, 0, "{size}");
    }
}

/// A garden is laid out where a carrier is just walking, below the last row of the first land.
#[test]
fn nobody_is_walled_in_beyond_the_old_edge() {
    let mut sim = far_south(Land::LARGE);
    let site = put(&mut sim, Kind::Woodcutter);
    let mut buried = None;
    while buried.is_none() {
        assert!(sim.tick < 3000, "no carrier on free ground");
        sim.tick();
        buried = sim.workers.iter().find_map(|worker| {
            let (x, y) = worker.pos.tile();
            let is_free = sim.buildings.iter().all(|b| {
                let room = 3 * UNIT + b.kind.data().size * UNIT / 2;
                !b.center().within(worker.pos, room)
            });
            (worker.building == site && is_free && y > 100).then_some((worker.id, x, y, worker.pos))
        });
    }
    let (id, x, y, before) = buried.expect("carrier");
    sim.add_building(0, Kind::Garden, x - 1, y - 1, 0, true);
    let place = |sim: &Sim| {
        sim.workers
            .iter()
            .find(|w| w.id == id)
            .expect("carrier")
            .pos
    };
    for step in 0..500 {
        sim.tick();
        // He steps aside and goes on, and does not run off to a far corner.
        assert!(place(&sim).within(before, 30 * UNIT), "lost his way");
        let (now_x, now_y) = place(&sim).tile();
        let is_under = (x - 1..x + 2).contains(&now_x) && (y - 1..y + 2).contains(&now_y);
        assert!(step < 60 || !is_under, "still under the garden");
    }
}
