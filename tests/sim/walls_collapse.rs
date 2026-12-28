//! What happens to a wall that gives way, and to the men on it.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{EventKind, Reason, Troop};
use auenzwist_sim::walls::{Stage, WallPart};
use auenzwist_sim::{Sim, Soldier};
use walls::{assert_nobody_in_walls, level, piece_at, row, run, send, squad, tile};

fn manned() -> (Sim, i32) {
    let mut sim = level(128);
    row(&mut sim, 0, 50..=78, 64);
    let id = squad(&mut sim, 0, Troop::Archer, (64, 60));
    assert_eq!(send(&mut sim, 0, id, (64, 64)), Reason::Ok);
    run(&mut sim, 200);
    let men = sim.soldiers.len();
    assert_eq!(sim.walls.up.len(), men);
    (sim, id)
}

fn men_on(sim: &Sim, x: i32) -> Vec<Soldier> {
    let men = sim.soldiers.iter();
    men.filter(|man| man.pos.tile() == (x, 64))
        .cloned()
        .collect()
}

/// Whoever falls loses half of his full strength. Who has less dies.
#[test]
fn men_on_a_collapsing_piece_lose_half_of_their_strength() {
    let (mut sim, _) = manned();
    let full = Troop::Archer.data().hp;
    let there = men_on(&sim, 64);
    assert_eq!(there.len(), 4);
    let weak = there[0].id;
    let man = sim.soldiers.iter_mut().find(|man| man.id == weak);
    man.expect("the man").hp = full * 2 / 5;
    let others: Vec<i32> = sim
        .soldiers
        .iter()
        .filter(|man| man.pos.tile() != (64, 64))
        .map(|man| man.id)
        .collect();
    let (residents, fallen) = (sim.players[0].residents, sim.players[0].fallen);
    let men = sim.soldiers.len();
    let id = piece_at(&sim, (64, 64));
    sim.hurt_wall(id, 2399);
    assert!(sim.piece(id).is_some());
    sim.hurt_wall(id, 1);
    assert!(sim.piece(id).is_none());
    assert_eq!(sim.walls.rubble, [tile(&sim, (64, 64)) as u32]);
    // The hole is a way for both sides at once.
    assert_eq!(
        [0, 1].map(|side| sim.view(side)[tile(&sim, (64, 64))]),
        [20, 20]
    );
    for man in &there[1..] {
        let now = sim
            .soldiers
            .iter()
            .find(|now| now.id == man.id)
            .expect("alive");
        assert_eq!(now.hp, full - full / 2);
        assert!(!sim.walls.up.contains(&man.id));
    }
    run(&mut sim, 1);
    assert!(sim.soldiers.iter().all(|man| man.id != weak));
    assert_eq!(sim.soldiers.len(), men - 1);
    assert_eq!(sim.players[0].fallen, fallen + 1);
    assert_eq!(sim.players[0].residents, residents - 1);
    // Nothing happens to those beside it.
    for id in others {
        assert_eq!(
            sim.soldiers
                .iter()
                .find(|man| man.id == id)
                .expect("alive")
                .hp,
            full
        );
    }
    let told = |kind| sim.events.iter().find(|event| event.kind == kind);
    assert!(told(EventKind::WallLost).is_some());
    assert_eq!(told(EventKind::MenFellWithWall).expect("told").value, 4);
    for _ in 0..300 {
        sim.tick();
        assert_nobody_in_walls(&sim);
    }
}

/// Nobody stays on a piece that has no stairs any more.
#[test]
fn whoever_is_left_on_the_crown_gets_down_through_the_rubble() {
    let (mut sim, squad) = manned();
    let columns: Vec<i32> = (50..=78).filter(|&x| men_on(&sim, x).is_empty()).collect();
    for x in columns {
        let id = piece_at(&sim, (x, 64));
        sim.hurt_wall(id, 100_000);
    }
    assert!(!sim.walls.up.is_empty());
    assert_eq!(send(&mut sim, 0, squad, (64, 50)), Reason::Ok);
    for _ in 0..300 {
        sim.tick();
        assert_nobody_in_walls(&sim);
    }
    assert!(sim.walls.up.is_empty());
    assert!(sim.soldiers.iter().all(|man| man.pos.tile().1 < 60));
}

/// Tearing down is orderly: everybody walks away unhurt.
#[test]
fn whoever_stands_on_a_wall_that_is_torn_down_is_not_hurt() {
    let (mut sim, _) = manned();
    let full = Troop::Archer.data().hp;
    let id = piece_at(&sim, (64, 64));
    let answer = walls::order(
        &mut sim,
        0,
        auenzwist_sim::data::command::DEMOLISH,
        [id, 0, 0],
    );
    assert_eq!(answer, Reason::Ok);
    run(&mut sim, 20);
    assert!(sim.soldiers.iter().all(|man| man.hp == full));
    assert_nobody_in_walls(&sim);
}

/// More than two thirds, more than one third, something, nothing.
#[test]
fn a_wall_shows_its_damage_in_four_stages() {
    for (hp, stage) in [
        (2400, Stage::Intact),
        (1601, Stage::Intact),
        (1600, Stage::Damaged),
        (801, Stage::Damaged),
        (800, Stage::Brittle),
        (1, Stage::Brittle),
        (0, Stage::Collapsed),
    ] {
        assert_eq!(WallPart::Wall.stage(hp), stage, "{hp}");
    }
}
