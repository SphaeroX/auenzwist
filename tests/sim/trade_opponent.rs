//! The hard computer answers a market with one of its own; without one nothing changes.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, MINUTE, Ware};
use auenzwist_sim::map::Land;

/// 14 minutes against somebody who only has a castle that never falls, and perhaps a market.
fn play(difficulty: Difficulty, has_market: bool) -> (Sim, i32) {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, 2003, Some(difficulty));
    if has_market {
        let (x, y) = sim.find_place(0, Kind::Market).expect("place");
        sim.add_building(0, Kind::Market, x, y, 0, true);
    }
    let mut dearest = 0;
    while sim.tick < 14 * MINUTE {
        for building in sim.buildings.iter_mut().filter(|b| b.owner == 0) {
            building.hp = building.kind.data().hp;
        }
        sim.tick();
        sim.events.clear();
        dearest = dearest.max(sim.trade.prices[Ware::Iron as usize]);
    }
    (sim, dearest)
}

fn markets(sim: &Sim) -> usize {
    let own = sim.buildings.iter().filter(|b| b.owner == 1);
    own.filter(|b| b.kind == Kind::Market).count()
}

#[test]
fn the_hard_computer_answers_a_market_and_buys_iron() {
    let (sim, dearest) = play(Difficulty::Hard, true);
    assert_eq!(markets(&sim), 1);
    assert!(dearest > 0, "iron was never bought");
}

#[test]
fn nobody_trades_without_need() {
    for (difficulty, has_market) in [
        (Difficulty::Hard, false),
        (Difficulty::Medium, true),
        (Difficulty::Easy, true),
    ] {
        let (sim, dearest) = play(difficulty, has_market);
        assert_eq!((markets(&sim), dearest), (0, 0), "{difficulty:?}");
    }
}
