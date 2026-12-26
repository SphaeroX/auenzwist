//! A match with dairy, well and green as a reference for `sim.wasm`: `tests/support/native-folk.ts`
//! starts this file and lets the browsers build the same town.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, command};
use auenzwist_sim::map::Land;

const SEED: u32 = 21;
const TICKS: i32 = 6_000;
const STEP: i32 = 100;
const TOWN: [Kind; 8] = [
    Kind::Fisher,
    Kind::Garden,
    Kind::Woodcutter,
    Kind::Quarry,
    Kind::Dairy,
    Kind::Well,
    Kind::House,
    Kind::Green,
];

/// The next building as soon as there is enough for it.
fn settle(sim: &mut Sim) {
    let own = sim.buildings.iter().filter(|b| b.owner == 0).count();
    if sim.tick % 20 != 7 {
        return;
    }
    if let Some(&kind) = TOWN.get(own - 1)
        && let Some((x, y)) = sim.find_place(0, kind)
    {
        sim.command(0, command::BUILD, kind.id(), x, y, 0);
    }
}

/// `cargo test --test folk_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints a match"]
fn print_match() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let difficulty = Difficulty::Medium;
    let mut sim = Sim::on(land, SEED, Some(difficulty));
    let (mut sums, mut half) = (Vec::new(), Vec::new());
    while sim.tick < TICKS {
        settle(&mut sim);
        sim.tick();
        if sim.tick % STEP == 0 {
            sums.push(sim.checksums().words());
        }
        if sim.tick == TICKS / 2 {
            half = sim.save();
        }
    }
    let player = &sim.players[0];
    assert!(player.larder.iter().all(|amount| *amount > 0), "dishes");
    assert!(player.mood_parts[7] > 0, "no feast");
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
