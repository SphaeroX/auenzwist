//! A match with ways as a reference for `sim.wasm`: `tests/support/native-ways.ts` starts this
//! file and lets the browsers lay and tear down the same ways.

#[path = "common/script.rs"]
mod script;

use auenzwist_sim::data::{Difficulty, LineKind, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::{Sim, pack_tile};

const SEED: u32 = 21;
const TICKS: i32 = 4_000;
const STEP: i32 = 100;

/// Lays a way before the gate every 13 seconds; of more than four the oldest goes.
fn pave(sim: &mut Sim) {
    if sim.tick % 130 != 11 {
        return;
    }
    let (x, y) = sim.map.castles[0];
    let turn = sim.tick / 130;
    let from = pack_tile((x + 4, y + 10 + turn % 3));
    let to = pack_tile((x + 4 + turn * 7 % 31 - 15, y + 10 + turn * 5 % 23 - 8));
    sim.command(0, command::BUILD_LINE, LineKind::Way.id(), from, to, 0);
    let own: Vec<i32> = sim.stretches.iter().map(|stretch| stretch.id).collect();
    if own.len() > 4 {
        sim.command(0, command::DEMOLISH, own[0], 0, 0, 0);
    }
}

/// `cargo test --test ways_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints a match"]
fn print_match() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let difficulty = Difficulty::Medium;
    let mut sim = Sim::on(land, SEED, Some(difficulty));
    let (mut sums, mut half, mut torn) = (Vec::new(), Vec::new(), 0);
    while sim.tick < TICKS {
        let before = sim.stretches.first().map(|stretch| stretch.id);
        pave(&mut sim);
        torn += i32::from(sim.stretches.first().map(|stretch| stretch.id) != before);
        script::play(&mut sim, &[0], 1);
        if sim.tick % STEP == 0 {
            sums.push(sim.checksums().words());
        }
        if sim.tick == TICKS / 2 {
            half = sim.save();
            assert!(!sim.stretches.is_empty(), "no way in the save");
        }
    }
    assert!(torn > 2, "{torn} ways torn down");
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
