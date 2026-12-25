//! One match as a reference for `sim.wasm`: `tests/support/native-match.ts` starts this file and
//! lets Node and the browsers play the same commands again.

#[path = "common/script.rs"]
mod script;

use auenzwist_sim::Sim;
use auenzwist_sim::data::Difficulty;

const SEED: u32 = 21;
const TICKS: i32 = 10_000;
const HALF: i32 = 5_000;
const STEP: i32 = 100;

/// `cargo test --test recording -- --ignored --nocapture`
#[test]
#[ignore = "prints a match"]
fn print_match() {
    let difficulty = Difficulty::Medium;
    let mut sim = Sim::new(SEED, difficulty);
    let mut sums = Vec::new();
    let mut half = Vec::new();
    let mut arrows = 0;
    while sim.tick < TICKS {
        script::play(&mut sim, &[0], STEP);
        assert!(sim.winner.is_none(), "the match ended early");
        sums.push(sim.checksums().words());
        arrows += sim.projectiles.len();
        if sim.tick == HALF {
            half = sim.save();
        }
    }
    // Otherwise only empty matches would be compared.
    assert!(sim.buildings.len() > 10, "nobody built");
    let fallen = sim.players[0].fallen + sim.players[1].fallen;
    assert!(fallen > 0 && arrows > 0, "nobody fought");
    let commands: Vec<[i32; 7]> = sim
        .log()
        .iter()
        .map(|command| {
            let [a, b, c, d] = command.operands;
            [command.tick, command.player, command.kind, a, b, c, d]
        })
        .collect();
    // Lists of integers look the same in Rust and JSON.
    println!(
        "match {{\"seed\":{SEED},\"difficulty\":{},\"commands\":{commands:?},\"sums\":{sums:?},\"half\":{half:?}}}",
        difficulty as i32
    );
}
