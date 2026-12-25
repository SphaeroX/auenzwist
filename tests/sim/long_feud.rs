//! Every feud comes to an end: the castles fall into decay when it takes too long.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{DECAY_FROM, DECAY_NOTICE, EventKind, Kind, MINUTE};
use common::{SEED, put, quiet, run};

fn hp(sim: &Sim, player: usize) -> i32 {
    sim.castle(player).map_or(0, |castle| castle.hp)
}

#[test]
fn castles_do_not_decay_before_their_time() {
    let mut sim = quiet(SEED);
    sim.tick = DECAY_FROM - MINUTE;
    run(&mut sim, MINUTE);
    let full = Kind::Castle.data().hp;
    assert_eq!([hp(&sim, 0), hp(&sim, 1)], [full, full]);
}

#[test]
fn both_castles_decay_alike_and_other_buildings_do_not() {
    let mut sim = quiet(SEED);
    let house = put(&mut sim, 0, Kind::House);
    sim.tick = DECAY_FROM;
    run(&mut sim, 5 * MINUTE);
    let full = Kind::Castle.data().hp;
    assert_eq!(hp(&sim, 0), hp(&sim, 1));
    assert!((full / 2..full * 9 / 10).contains(&hp(&sim, 0)));
    let house = sim.building(house).expect("house");
    assert_eq!(house.hp, Kind::House.data().hp);
}

fn end_after(harm: [i32; 2]) -> (Option<usize>, i32) {
    let mut sim = quiet(SEED);
    sim.tick = DECAY_FROM;
    for (building, harm) in sim.buildings.iter_mut().zip(harm) {
        building.hp -= harm;
    }
    while sim.winner.is_none() && sim.tick < 90 * MINUTE {
        sim.tick();
    }
    (sim.winner, sim.tick)
}

#[test]
fn the_castle_that_was_hit_harder_falls_first() {
    assert_eq!(end_after([300, 0]).0, Some(1));
    assert_eq!(end_after([0, 300]).0, Some(0));
    // Less than one step of the decay decides as well.
    assert_eq!(end_after([1, 2]).0, Some(0));
    assert_eq!(end_after([2, 1]).0, Some(1));
}

#[test]
fn no_feud_lasts_longer_than_an_hour() {
    let (winner, tick) = end_after([0, 0]);
    assert!(winner.is_some());
    assert!(tick <= 60 * MINUTE, "{tick}");
}

/// Two castles without a scratch: whoever carried the feud to the enemy wins.
#[test]
fn waiting_behind_whole_walls_does_not_win() {
    for raider in 0..2 {
        let mut sim = quiet(SEED);
        let victim = 1 - raider;
        put(&mut sim, victim, Kind::House);
        let house = sim.buildings.last().expect("house").clone();
        let squad = sim.spawn_squad(
            raider,
            auenzwist_sim::data::Troop::FootKnight,
            house.center(),
        );
        let attack = auenzwist_sim::data::command::ATTACK_BUILDING;
        sim.command(raider as i32, attack, squad, house.id, 0, 0);
        run(&mut sim, 100);
        assert!(sim.building(house.id).is_none_or(|b| b.hp < 500));
        sim.squads.clear();
        sim.soldiers.clear();
        for building in &mut sim.buildings {
            building.hp = building.kind.data().hp;
        }
        sim.tick = DECAY_FROM;
        run(&mut sim, 21 * MINUTE);
        assert_eq!(sim.winner, Some(raider));
    }
}

#[test]
fn the_decay_is_announced_and_its_begin_is_told() {
    let mut sim = quiet(SEED);
    sim.tick = DECAY_FROM - DECAY_NOTICE - 10;
    let mut told = Vec::new();
    while sim.tick < DECAY_FROM + MINUTE {
        sim.tick();
        for event in sim.events.drain(..) {
            if event.kind == EventKind::Decay {
                told.push((sim.tick, event.value));
            }
        }
    }
    let notice = (DECAY_FROM - DECAY_NOTICE, DECAY_NOTICE / 10);
    assert_eq!(told, [notice, (DECAY_FROM, 0)]);
}

/// Same castles, same harm, same fallen: somebody has to win, and it is always player 0.
#[test]
fn a_perfect_tie_goes_to_the_first_player() {
    assert_eq!(end_after([0, 0]).0, Some(0));
    assert_eq!(end_after([300, 300]).0, Some(0));
}
