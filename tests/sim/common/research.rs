//! Matches with research, and shortcuts to a state in which something can be studied.
#![allow(dead_code, reason = "not every test file uses every helper")]

use auenzwist_sim::Sim;
use auenzwist_sim::data::{COINS, Kind, Reason, command};
use auenzwist_sim::houses::Lineup;
use auenzwist_sim::map::Land;
use auenzwist_sim::research::{Advance, Project};

pub const SEED: u32 = 7;

/// Two people without a computer, on the first land.
pub fn quiet() -> Sim {
    Sim::with_research(Land::FIRST, SEED, Lineup::default())
}

pub fn put(sim: &mut Sim, player: usize, kind: Kind) -> i32 {
    let (x, y) = sim.find_place(player, kind).expect("place");
    sim.add_building(player, kind, x, y, 0, true)
}

/// Both sides have a desk and all the goods they can want.
pub fn ready() -> Sim {
    let mut sim = quiet();
    for player in 0..2 {
        sim.players[player].goods = [2000; 5];
        put(&mut sim, player, Kind::Scriptorium);
    }
    sim
}

pub fn study(sim: &mut Sim, player: usize, advance: Advance) -> Reason {
    sim.command(player as i32, command::RESEARCH, advance.id(), 0, 0, 0)
}

pub fn running(sim: &Sim, player: usize) -> Option<Project> {
    sim.research.as_ref().expect("research").houses[player].running
}

pub fn left(sim: &Sim, player: usize) -> i32 {
    running(sim, player).expect("something is studied").left
}

pub fn coins(sim: &Sim, player: usize) -> i32 {
    sim.players[player].goods[COINS]
}

/// As if it had been studied long ago.
pub fn grant(sim: &mut Sim, player: usize, advances: &[Advance]) {
    let research = sim.research.as_mut().expect("research");
    for &advance in advances {
        research.houses[player].learn(advance);
    }
}

pub fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.tick();
    }
}
