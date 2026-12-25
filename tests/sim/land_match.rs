//! Whole matches on the small new land come to an end by arms.

#[path = "common/script.rs"]
mod script;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{DECAY_FROM, Difficulty, Kind, MINUTE};
use auenzwist_sim::map::Land;

const LAST: i32 = 60 * MINUTE;

struct Outcome {
    tick: i32,
    winner: usize,
    /// Buildings the computer has finished at most at the same time.
    town: usize,
    fallen: i32,
}

fn finish(seed: u32, difficulty: Difficulty, humans: &[usize]) -> Outcome {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(difficulty));
    let mut town = 0;
    while sim.winner.is_none() {
        assert!(sim.tick < LAST, "seed {seed}, {difficulty:?}: no end");
        script::play(&mut sim, humans, 100);
        let built = sim.buildings.iter().filter(|building| {
            building.owner == 1 && building.is_finished() && building.kind != Kind::Castle
        });
        town = town.max(built.count());
    }
    Outcome {
        tick: sim.tick,
        winner: sim.winner.expect("winner"),
        town,
        fallen: sim.players[0].fallen + sim.players[1].fallen,
    }
}

/// Nobody resists, so the computer has to find the way and take the castle before both decay.
fn conquers(difficulty: Difficulty) {
    for seed in 0..8 {
        let end = finish(seed, difficulty, &[]);
        let name = format!("seed {seed}, {difficulty:?}, step {}", end.tick);
        println!("{name}: {} buildings", end.town);
        assert_eq!(end.winner, 1, "{name}");
        assert!(end.tick < DECAY_FROM, "{name}: only the decay ended it");
        assert!(end.town >= 6, "{name}: {} buildings", end.town);
    }
}

#[test]
fn the_easy_computer_conquers_a_sleeping_castle() {
    conquers(Difficulty::Easy);
}

#[test]
fn the_medium_computer_conquers_a_sleeping_castle() {
    conquers(Difficulty::Medium);
}

#[test]
fn the_hard_computer_conquers_a_sleeping_castle() {
    conquers(Difficulty::Hard);
}

#[test]
fn a_match_against_a_player_who_fights_back_ends_as_well() {
    for seed in 20..28 {
        let end = finish(seed, Difficulty::Medium, &[0]);
        println!(
            "seed {seed}: {} wins at step {}, {} fallen",
            end.winner, end.tick, end.fallen
        );
        assert!(end.fallen > 20, "seed {seed}: nobody fought");
    }
}

/// Reference for Node and the browsers, see `tests/support/native-land.ts`.
/// `cargo test --test land_match -- --ignored --nocapture`
#[test]
#[ignore = "prints a match"]
fn print_match() {
    const SEED: u32 = 24;
    const TICKS: i32 = 10_000;
    let difficulty = Difficulty::Medium;
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, SEED, Some(difficulty));
    let mut sums = Vec::new();
    let mut half = Vec::new();
    while sim.tick < TICKS {
        script::play(&mut sim, &[0], 100);
        assert!(sim.winner.is_none(), "the match ended early");
        sums.push(sim.checksums().words());
        if sim.tick == TICKS / 2 {
            half = sim.save();
        }
    }
    // Otherwise only empty matches would be compared.
    assert!(sim.buildings.len() > 10, "nobody built");
    let commands: Vec<[i32; 7]> = sim
        .log()
        .iter()
        .map(|command| {
            let [a, b, c, d] = command.operands;
            [command.tick, command.player, command.kind, a, b, c, d]
        })
        .collect();
    println!(
        "match {{\"seed\":{SEED},\"difficulty\":{},\"commands\":{commands:?},\"sums\":{sums:?},\"half\":{half:?}}}",
        difficulty as i32
    );
}
