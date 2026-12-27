//! Towns with chains for the tests of the economy.
#![allow(dead_code, reason = "not every test file uses every helper")]

use auenzwist_sim::Sim;
use auenzwist_sim::data::{COINS, FOOD, Kind, MINUTE, Reason, Ware};
use auenzwist_sim::map::Land;

/// A quiet town with many people and little in store.
pub fn town(size: i32, seed: u32, kinds: &[Kind]) -> Sim {
    let land = if size == Land::FIRST.size() {
        Land::FIRST
    } else {
        Land::new(size, 2).expect("possible land")
    };
    let mut sim = Sim::on(land, seed, None);
    for &kind in kinds {
        put(&mut sim, 0, kind);
    }
    for _ in 0..4 {
        put(&mut sim, 0, Kind::House);
    }
    sim.players[0].residents = 40;
    sim.players[0].goods = [50, 50, 0, 100, 0];
    sim
}

/// Finished at once.
pub fn put(sim: &mut Sim, player: usize, kind: Kind) -> i32 {
    let (x, y) = sim
        .find_place(player, kind)
        .unwrap_or_else(|| panic!("no place for {kind:?}"));
    sim.add_building(player, kind, x, y, 0, true)
}

pub fn first(sim: &Sim, kind: Kind) -> i32 {
    let found = sim.buildings.iter().find(|b| b.kind == kind);
    found.unwrap_or_else(|| panic!("no {kind:?}")).id
}

pub fn give(sim: &mut Sim, player: usize, ware: Ware, amount: i32) {
    match ware as usize {
        good @ 0..5 => sim.players[player].goods[good] = amount,
        ware => sim.trade.stores[player].wares[ware - 5] = amount,
    }
}

pub fn order(sim: &mut Sim, kind: i32, a: i32, b: i32, c: i32) -> Reason {
    sim.command(0, kind, a, b, c, 0)
}

/// Runs on; nobody goes hungry and food never fills the store.
pub fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        if sim.tick % MINUTE == 0 {
            sim.players[0].goods[FOOD] = sim.players[0].goods[FOOD].clamp(80, 120);
            sim.players[0].goods[COINS] = sim.players[0].goods[COINS].min(1000);
        }
        sim.tick();
        sim.events.clear();
    }
}
