//! A quiet town with a river in a match with research. Nobody lives there but whom a test wants,
//! so goods and coins only move by what is under test.
#![allow(dead_code, reason = "not every test file uses every helper")]

use auenzwist_sim::data::{CASTLE_INCOME_TICKS, COINS, Kind, Reason, STONE, WOOD, Ware};
use auenzwist_sim::houses::Lineup;
use auenzwist_sim::map::Land;
use auenzwist_sim::research::Advance;
use auenzwist_sim::{SaveProblem, Sim};

/// Every advance that leads to the exchange.
pub const TRADE: [Advance; 4] = [
    Advance::MarketOrder,
    Advance::Staple,
    Advance::TollRight,
    Advance::Exchange,
];

pub fn river(seed: u32) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    Sim::with_research(land, seed, Lineup::default())
}

pub fn grant(sim: &mut Sim, player: usize, advances: &[Advance]) {
    let research = sim.research.as_mut().expect("research");
    for &advance in advances {
        research.houses[player].learn(advance);
    }
}

pub fn put(sim: &mut Sim, player: usize, kind: Kind) -> i32 {
    let (x, y) = sim.find_place(player, kind).expect("place");
    sim.add_building(player, kind, x, y, 0, true)
}

pub fn order(sim: &mut Sim, player: usize, kind: i32, [a, b, c, d]: [i32; 4]) -> Reason {
    sim.command(player as i32, kind, a, b, c, d)
}

/// The wood that the castle gives each player now and then is taken away right before.
pub fn without_income(sim: &mut Sim) {
    if (sim.tick + 1) % CASTLE_INCOME_TICKS == 0 {
        for player in &mut sim.players {
            player.goods[WOOD] -= 1;
        }
    }
}

/// Steps in which nobody lives in the town of either side, so there are neither taxes nor meals.
pub fn still(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        without_income(sim);
        for player in &mut sim.players {
            player.residents = 0;
        }
        sim.tick();
        sim.events.clear();
    }
}

pub fn set(sim: &mut Sim, player: usize, ware: Ware, amount: i32) {
    match ware as usize {
        good @ 0..5 => sim.players[player].goods[good] = amount,
        ware => sim.trade.stores[player].wares[ware - 5] = amount,
    }
}

pub fn wood(sim: &Sim) -> i32 {
    sim.players[0].goods[WOOD]
}

pub fn stone(sim: &Sim) -> i32 {
    sim.players[0].goods[STONE]
}

pub fn coins(sim: &Sim) -> i32 {
    sim.players[0].goods[COINS]
}

pub fn problem(sim: &Sim) -> Option<SaveProblem> {
    Sim::load(&sim.save()).err()
}
