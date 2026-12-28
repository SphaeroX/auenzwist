//! A closed ring keeps enemies out, its gate lets the own side pass.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Kind, Order, Reason, Troop, command};
use auenzwist_sim::math::UNIT;
use auenzwist_sim::path::FAR;
use auenzwist_sim::walls::{GateMode, WallPart};
use walls::{assert_nobody_in_walls, level, order, piece_at, ring, row, run, send, squad, way};

const MIDDLE: (i32, i32) = (64, 64);
const OUTSIDE: (i32, i32) = (64, 80);

fn with_gate(part: WallPart, gate: WallPart) -> (Sim, i32) {
    let mut sim = level(128);
    ring(&mut sim, 0, MIDDLE, 6, part);
    let id = sim.put_piece(0, 64, 70, gate);
    (sim, id)
}

fn set_mode(sim: &mut Sim, id: i32, mode: GateMode) {
    let answer = order(sim, 0, command::SET_GATE, [id, mode.id(), 0]);
    assert_eq!(answer, Reason::Ok);
    run(sim, 1);
}

#[test]
fn a_gate_is_open_for_whom_its_mode_says() {
    for (part, gate) in [
        (WallPart::Wall, WallPart::Gate),
        (WallPart::Palisade, WallPart::PalisadeGate),
    ] {
        let (mut sim, id) = with_gate(part, gate);
        let ways = |sim: &Sim| [0, 1].map(|side| way(sim, side, MIDDLE, OUTSIDE) != FAR);
        assert_eq!(ways(&sim), [true, false], "by itself");
        // 5 to the wall, 1 gate, 10 on grass, each 10.
        assert_eq!(way(&sim, 0, MIDDLE, OUTSIDE), 160);
        set_mode(&mut sim, id, GateMode::Shut);
        assert_eq!(ways(&sim), [false, false], "shut");
        set_mode(&mut sim, id, GateMode::Open);
        assert_eq!(ways(&sim), [true, true], "open");
        set_mode(&mut sim, id, GateMode::Automatic);
        assert_eq!(ways(&sim), [true, false], "by itself again");
        let wall = piece_at(&sim, (60, 58));
        let answer = order(&mut sim, 0, command::SET_GATE, [wall, 1, 0]);
        assert_eq!(answer, Reason::UnknownTarget);
        let answer = order(&mut sim, 1, command::SET_GATE, [id, 1, 0]);
        assert_eq!(answer, Reason::NotYours);
    }
}

#[test]
fn a_closed_ring_keeps_every_enemy_out() {
    let (mut sim, _) = with_gate(WallPart::Wall, WallPart::Gate);
    let foes: Vec<i32> = (0..4)
        .map(|at| squad(&mut sim, 1, Troop::Spearman, (58 + at * 4, 78)))
        .collect();
    let house = sim.add_building(0, Kind::House, 63, 63, 0, true);
    for &id in &foes {
        assert_eq!(send(&mut sim, 1, id, MIDDLE), Reason::Unreachable);
    }
    let own = squad(&mut sim, 0, Troop::Spearman, (60, 60));
    assert_eq!(send(&mut sim, 0, own, (64, 90)), Reason::Ok);
    for _ in 0..600 {
        sim.tick();
        assert_nobody_in_walls(&sim);
        let is_inside = |x: i32, y: i32| (58..=70).contains(&x) && (58..=70).contains(&y);
        for man in sim.soldiers.iter().filter(|man| man.owner == 1) {
            let (x, y) = man.pos.tile();
            assert!(!is_inside(x, y), "step {}: {x}, {y}", sim.tick);
        }
    }
    assert!(sim.building(house).is_some());
}

/// 300 men and one gate. None gets stuck, none is left inside.
#[test]
fn three_hundred_men_go_through_one_gate() {
    for size in [96, 128, 256] {
        let mut sim = level(size);
        let middle = size / 2;
        row(&mut sim, 0, 0..=size - 1, middle);
        sim.put_piece(0, middle, middle, WallPart::Gate);
        let mut number = 0;
        while sim.soldiers.len() < 300 {
            let kind = Troop::EVERY[number % 6];
            let id = squad(&mut sim, 0, kind, (middle, middle - 12));
            assert_eq!(send(&mut sim, 0, id, (middle, middle + 14)), Reason::Ok);
            number += 1;
        }
        let men = sim.soldiers.len();
        let over = |sim: &Sim| {
            let past = |man: &&auenzwist_sim::Soldier| man.pos.y > (middle + 1) * UNIT;
            sim.soldiers.iter().filter(past).count()
        };
        while over(&sim) < men {
            sim.tick();
            assert_nobody_in_walls(&sim);
            assert!(sim.tick < 3000, "{size}: {} of {men}", over(&sim));
        }
        println!("{size}: {men} men through in {} steps", sim.tick);
        run(&mut sim, 900);
        assert!(sim.squads.iter().all(|squad| squad.order == Order::Idle));
        assert_eq!(over(&sim), men);
        assert!(sim.walls.up.is_empty(), "nobody stays above the gate");
    }
}

#[test]
fn a_gate_never_shuts_on_somebody() {
    let (mut sim, id) = with_gate(WallPart::Wall, WallPart::Gate);
    let own = squad(&mut sim, 0, Troop::Spearman, (64, 66));
    assert_eq!(send(&mut sim, 0, own, (64, 78)), Reason::Ok);
    let in_gate = |sim: &Sim| sim.soldiers.iter().any(|man| man.pos.tile() == (64, 70));
    while !in_gate(&sim) {
        sim.tick();
        assert!(sim.tick < 300);
    }
    assert_eq!(
        order(&mut sim, 0, command::SET_GATE, [id, 2, 0]),
        Reason::Ok
    );
    let mut shut = None;
    for _ in 0..600 {
        sim.tick();
        assert_nobody_in_walls(&sim);
        let is_shut = way(&sim, 0, MIDDLE, OUTSIDE) == FAR;
        if is_shut && shut.is_none() {
            assert!(!in_gate(&sim));
            shut = Some(sim.tick);
        }
    }
    assert!(shut.is_some(), "it shuts in the end");
    // Whoever was left behind goes on once it opens.
    set_mode(&mut sim, id, GateMode::Automatic);
    send(&mut sim, 0, own, (64, 78));
    run(&mut sim, 300);
    assert!(sim.soldiers.iter().all(|man| man.pos.y > 71 * UNIT));
}

/// Carriers use the gate of their own side.
#[test]
fn carriers_go_through_the_gate() {
    let mut sim = level(128);
    let (cx, cy) = sim.map.castles[0];
    let south = cy + 12;
    for x in cx - 5..=cx + 12 {
        for y in cy - 5..=south {
            if x == cx - 5 || x == cx + 12 || y == cy - 5 || y == south {
                sim.put_piece(0, x, y, WallPart::Palisade);
            }
        }
    }
    let gate = sim.put_piece(0, cx + 4, south, WallPart::PalisadeGate);
    let wood = walls::tile(&sim, (cx + 4, south + 6));
    sim.map.terrain[wood] = auenzwist_sim::map::Terrain::Forest;
    sim.players[0].goods = [0, 0, 0, 500, 0];
    sim.add_building(0, Kind::Woodcutter, cx + 5, south + 6, 0, true);
    run(&mut sim, 900);
    let wood = sim.players[0].received[0];
    assert!(wood > 10, "{wood}");
    set_mode(&mut sim, gate, GateMode::Shut);
    run(&mut sim, 200);
    let before = sim.players[0].received[0];
    run(&mut sim, 600);
    // Only what the castle brings in by itself: one piece every 15 s.
    let more = sim.players[0].received[0] - before;
    assert!(more <= 4, "{more} came through a shut gate");
    set_mode(&mut sim, gate, GateMode::Automatic);
    run(&mut sim, 900);
    let more = sim.players[0].received[0] - before;
    assert!(more > 14, "nobody works any more: {more}");
}
