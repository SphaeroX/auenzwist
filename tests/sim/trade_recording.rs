//! A match with chains, market and rafts as a reference for `sim.wasm`:
//! `tests/support/native-trade.ts` starts this file and lets the browsers play the same.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, Ware, command};
use auenzwist_sim::map::Land;

const SEED: u32 = 21;
const TICKS: i32 = 9_000;
const STEP: i32 = 100;
const TOWN: [Kind; 14] = [
    Kind::Woodcutter,
    Kind::Garden,
    Kind::Quarry,
    Kind::Woodcutter,
    Kind::House,
    Kind::Market,
    Kind::FlaxField,
    Kind::Weaver,
    Kind::Landing,
    Kind::Smithy,
    Kind::GrainField,
    Kind::Mill,
    Kind::House,
    Kind::Bakery,
];

/// The next building as soon as there is enough for it, and a little trade.
fn settle(sim: &mut Sim) {
    let own = sim.buildings.iter().filter(|b| b.owner == 0).count();
    if sim.tick % 20 == 7
        && let Some(&kind) = TOWN.get(own - 1)
        && let Some((x, y)) = sim.find_place(0, kind)
    {
        sim.command(0, command::BUILD, kind.id(), x, y, 0);
    }
    if sim.tick % 500 == 11 {
        sim.command(0, command::BUY, Ware::Iron.id(), 1, 0, 0);
        sim.command(0, command::SELL, Ware::Flax.id(), 1, 0, 0);
        let smithy = sim.buildings.iter().find(|b| b.kind == Kind::Smithy);
        if let Some(id) = smithy.map(|b| b.id) {
            sim.command(0, command::MAKE, id, sim.tick / 1000 % 2, 0, 0);
        }
        let landing = sim.buildings.iter().find(|b| b.kind == Kind::Landing);
        if let Some(id) = landing.map(|b| b.id) {
            let ware = [Ware::Wood, Ware::Cloth][(sim.tick / 1500 % 2) as usize];
            sim.command(0, command::CARGO, id, ware.id(), 0, 0);
        }
    }
}

/// `cargo test --test trade_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints a match"]
fn print_match() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let difficulty = Difficulty::Easy;
    let mut sim = Sim::on(land, SEED, Some(difficulty));
    let (mut sums, mut half) = (Vec::new(), Vec::new());
    while sim.tick < TICKS {
        assert_eq!(sim.winner, None, "over after {} steps", sim.tick);
        settle(&mut sim);
        sim.tick();
        if sim.tick % STEP == 0 {
            sums.push(sim.checksums().words());
        }
        if sim.tick == TICKS / 2 {
            half = sim.save();
        }
    }
    let stores = &sim.trade.stores[0];
    assert!(stores.shipped.iter().any(|amount| *amount > 0), "no raft");
    assert!(stores.made[Ware::Cloth as usize] > 0, "no cloth");
    assert!(stores.made[Ware::Flour as usize] > 0, "no flour");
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
