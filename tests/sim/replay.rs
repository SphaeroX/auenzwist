//! Seed and commands alone give the same match again.

mod common;
#[path = "common/script.rs"]
mod script;

use auenzwist_sim::data::{Difficulty, command};
use auenzwist_sim::{Checksums, Sim};
use common::run;

/// Plays 10,000 steps with real building and fighting. Notes the checksums on the way and how
/// many commands had been given by then.
fn played(difficulty: Option<Difficulty>, players: &[usize]) -> (Sim, Vec<(usize, Checksums)>) {
    let mut sim = match difficulty {
        Some(difficulty) => Sim::new(21, difficulty),
        None => Sim::without_opponent(21),
    };
    let mut sums = Vec::new();
    let mut arrows = 0;
    for _ in 0..100 {
        script::play(&mut sim, players, 100);
        sums.push((sim.log().len(), sim.checksums()));
        arrows += sim.projectiles.len();
    }
    assert!(sim.buildings.len() > 10 && sim.log().len() > 20);
    let fallen = sim.players[0].fallen + sim.players[1].fallen;
    assert!(fallen > 0 && arrows > 0, "nobody fought");
    (sim, sums)
}

fn check(difficulty: Option<Difficulty>, players: &[usize]) {
    let (sim, sums) = played(difficulty, players);
    assert_eq!(sim.tick, 10_000, "the match ended early");
    for (commands, expected) in sums.iter().step_by(20).chain(sums.last()) {
        let again = Sim::replay(21, difficulty, &sim.log()[..*commands], expected.tick);
        assert_eq!(again.checksums(), *expected);
    }
    let again = Sim::replay(21, difficulty, sim.log(), sim.tick);
    assert_eq!(again.log(), sim.log());
    assert_eq!(again.save(), sim.save());
}

#[test]
fn a_match_against_the_computer_can_be_replayed() {
    check(Some(Difficulty::Medium), &[0]);
}

#[test]
fn a_match_of_two_people_can_be_replayed() {
    check(None, &[0, 1]);
}

#[test]
fn a_loaded_match_can_be_replayed_from_the_start() {
    let mut sim = Sim::new(4, Difficulty::Hard);
    script::play(&mut sim, &[0], 2500);
    let mut loaded = Sim::load(&sim.save()).expect("loads");
    script::play(&mut loaded, &[0], 2500);
    script::play(&mut sim, &[0], 2500);
    let again = Sim::replay(4, Some(Difficulty::Hard), loaded.log(), 5000);
    assert_eq!(again.save(), loaded.save());
    assert_eq!(again.save(), sim.save());
}

#[test]
fn a_replay_ends_with_the_victory() {
    let mut sim = Sim::new(4, Difficulty::Easy);
    run(&mut sim, 50);
    sim.command(0, command::SURRENDER, 0, 0, 0, 0);
    let again = Sim::replay(4, Some(Difficulty::Easy), sim.log(), i32::MAX);
    assert_eq!((again.tick, again.winner), (50, Some(1)));
    assert_eq!(again.save(), sim.save());
}

#[test]
fn commands_after_the_end_of_the_replay_are_left_out() {
    let mut sim = Sim::without_opponent(4);
    let castle = sim.castle(0).expect("castle").id;
    run(&mut sim, 10);
    let expected = sim.checksums();
    run(&mut sim, 10);
    sim.command(0, command::SET_PRIORITY, castle, 1, 0, 0);
    let log = sim.log().to_vec();
    assert_eq!(Sim::replay(4, None, &log, 10).checksums(), expected);
    // Given in the pause after the last step.
    assert_eq!(Sim::replay(4, None, &log, 20).checksums(), sim.checksums());
}
