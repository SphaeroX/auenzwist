//! Carriers use the gate of the castle instead of handing their loads over the wall.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{CASTLE_SIZE, Kind, WOOD};
use auenzwist_sim::math::{Point, UNIT};
use common::{quiet, run};

/// Half width of the way through the gate, fixed point.
const PASSAGE: i32 = UNIT / 4;

fn is_inside(sim: &Sim, pos: Point) -> bool {
    let (x, y) = sim.map.castles[0];
    let (tx, ty) = pos.tile();
    (x..x + CASTLE_SIZE).contains(&tx) && (y..y + CASTLE_SIZE).contains(&ty)
}

/// Unloads seen by the gate and elsewhere, while all workers are watched.
fn watch(sim: &mut Sim, ticks: i32) -> (usize, usize) {
    let (x, _) = sim.map.castles[0];
    let middle = x * UNIT + CASTLE_SIZE * UNIT / 2;
    let (mut at_gate, mut elsewhere) = (0, 0);
    for _ in 0..ticks {
        let before: Vec<(i32, i32)> = sim.workers.iter().map(|w| (w.id, w.load)).collect();
        sim.tick();
        for worker in sim.workers.iter().filter(|worker| worker.owner == 0) {
            let inside = is_inside(sim, worker.pos);
            if inside {
                assert!(
                    (worker.pos.x - middle).abs() <= PASSAGE,
                    "worker {} walks through the wall",
                    worker.id
                );
            }
            let had = before
                .iter()
                .find(|(id, _)| *id == worker.id)
                .map_or(0, |(_, load)| *load);
            if had > 0 && worker.load == 0 {
                if inside {
                    at_gate += 1;
                } else {
                    elsewhere += 1;
                }
            }
        }
    }
    (at_gate, elsewhere)
}

#[test]
fn carriers_bring_their_loads_in_through_the_gate() {
    for seed in [7, 11, 23] {
        let mut sim = quiet(seed);
        for kind in [Kind::Woodcutter, Kind::Garden] {
            common::put(&mut sim, 0, kind);
        }
        let (at_gate, elsewhere) = watch(&mut sim, 3000);
        assert!(at_gate > 5, "seed {seed}: {at_gate}");
        assert_eq!(elsewhere, 0, "seed {seed}");
    }
}

#[test]
fn a_blocked_gate_does_not_stop_the_goods() {
    let mut sim = quiet(7);
    common::put(&mut sim, 0, Kind::Woodcutter);
    let (x, y) = sim.map.castles[0];
    let corner = x + CASTLE_SIZE / 2 - 1;
    sim.add_building(0, Kind::House, corner, y + CASTLE_SIZE, 0, true);
    let before = sim.players[0].received[WOOD];
    run(&mut sim, 3000);
    // The castle itself brings one piece in 150 ticks.
    assert!(sim.players[0].received[WOOD] > before + 20 + 30);
}

#[test]
fn a_gate_blocked_while_carriers_are_inside_lets_them_out() {
    let mut sim = quiet(7);
    common::put(&mut sim, 0, Kind::Woodcutter);
    let carriers_inside = |sim: &Sim| {
        let inside = |w: &&auenzwist_sim::Worker| w.owner == 0 && is_inside(sim, w.pos);
        sim.workers.iter().filter(inside).count()
    };
    for _ in 0..3000 {
        sim.tick();
        if carriers_inside(&sim) > 0 {
            break;
        }
    }
    assert!(carriers_inside(&sim) > 0);
    let (x, y) = sim.map.castles[0];
    let corner = x + CASTLE_SIZE / 2 - 1;
    sim.add_building(0, Kind::House, corner, y + CASTLE_SIZE, 0, true);
    run(&mut sim, 300);
    assert_eq!(carriers_inside(&sim), 0);
}

/// A garden is laid out where a carrier is just walking.
#[test]
fn nobody_is_walled_in_by_a_new_building() {
    let mut sim = quiet(7);
    let id = common::put(&mut sim, 0, Kind::Woodcutter);
    let mut buried = None;
    for _ in 0..3000 {
        sim.tick();
        let free = sim.workers.iter().find_map(|worker| {
            let (x, y) = worker.pos.tile();
            // Far enough from the woodcutter that he is on his way.
            let is_free = sim.buildings.iter().all(|b| {
                !b.center()
                    .within(worker.pos, 3 * UNIT + b.kind.data().size * UNIT / 2)
            });
            (worker.building == id && is_free).then_some((worker.id, x - 1, y - 1))
        });
        if let Some((worker, x, y)) = free {
            sim.add_building(0, Kind::Garden, x, y, 0, true);
            buried = Some((worker, x, y));
            break;
        }
    }
    let (worker, x, y) = buried.expect("a carrier on free ground");
    run(&mut sim, 60);
    let place = sim.workers.iter().find(|w| w.id == worker).map(|w| w.pos);
    let (tx, ty) = place.expect("carrier").tile();
    let is_inside = (x..x + 3).contains(&tx) && (y..y + 3).contains(&ty);
    assert!(!is_inside, "still under the garden");
}
