mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, Troop, command};
use common::run;

fn play(seed: u32, snapshots: bool) -> Vec<u32> {
    let mut sim = Sim::new(seed, Difficulty::Hard);
    let mut sums = Vec::new();
    for step in 0..10_000 {
        if step % 200 == 0 {
            let kind = Kind::ALL[1 + (step / 200) as usize % 10];
            if let Some((x, y)) = sim.find_place(0, kind) {
                sim.command(0, command::BUILD, kind.id(), x, y, step % 4);
            }
        }
        if step % 700 == 0 {
            let barracks = sim
                .buildings
                .iter()
                .find(|b| b.owner == 0 && b.kind == Kind::Barracks);
            if let Some(id) = barracks.map(|building| building.id) {
                sim.command(0, command::TRAIN, id, Troop::Spearman.id(), 0, 0);
            }
        }
        sim.tick();
        if snapshots && step % 3 == 0 {
            sim.snapshot();
        }
        if step % 1000 == 999 {
            sums.push(sim.checksum());
        }
    }
    sums
}

#[test]
fn ten_thousand_steps_give_the_same_checksum() {
    let first = play(11, false);
    // Reading the state must not change it.
    assert_eq!(first, play(11, true));
    assert_ne!(first, play(12, false));
}

#[test]
fn a_single_command_changes_the_checksum() {
    let mut a = Sim::new(5, Difficulty::Easy);
    let mut b = Sim::new(5, Difficulty::Easy);
    assert_eq!(a.checksum(), b.checksum());
    let castle = a.castle(0).expect("castle").id;
    b.command(0, command::SET_PRIORITY, castle, 1, 0, 0);
    run(&mut a, 10);
    run(&mut b, 10);
    assert_ne!(a.checksum(), b.checksum());
}

/// Reference to compare with the WebAssembly build:
/// `cargo test --test determinism -- --ignored --nocapture`
#[test]
#[ignore = "prints a checksum"]
fn print_checksum() {
    let mut sim = Sim::new(42, Difficulty::Hard);
    run(&mut sim, 6000);
    println!("checksum {}", sim.checksum());
}
