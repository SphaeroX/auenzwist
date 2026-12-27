//! How the hard computer answers the trade of the other side: it follows what was really bought.

#[path = "common/town.rs"]
mod town;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, IRON, Kind, MINUTE, Reason, Troop, Ware, command};
use auenzwist_sim::map::Land;
use town::{first, put};

/// A rich computer with barracks and market; the player owns a market and bought so much iron.
fn rich_computer(bought: i32) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, 2003, Some(Difficulty::Hard));
    put(&mut sim, 0, Kind::Market);
    put(&mut sim, 1, Kind::Barracks);
    put(&mut sim, 1, Kind::Market);
    for _ in 0..12 {
        put(&mut sim, 1, Kind::House);
    }
    for _ in 0..bought / 10 {
        sim.players[0].goods = [0, 0, 0, 100, 200];
        let answer = sim.command(0, command::BUY, Ware::Iron.id(), 1, 0, 0);
        assert_eq!(answer, Reason::Ok);
    }
    sim.trade.prices[IRON] = 0;
    sim
}

/// Knights among the first eight squads of a computer that lacks nothing.
fn knights(bought: i32) -> usize {
    let mut sim = rich_computer(bought);
    let mut seen = Vec::new();
    while seen.len() < 8 {
        assert!(sim.tick < 10 * MINUTE, "{seen:?}");
        sim.players[1].goods = [150; 5];
        sim.players[1].residents = 100;
        sim.tick();
        sim.events.clear();
        for squad in &sim.squads {
            if squad.owner == 1 && !seen.iter().any(|(id, _)| *id == squad.id) {
                seen.push((squad.id, squad.kind));
            }
        }
        // None of them counts against the size of his army.
        sim.soldiers.clear();
        sim.squads.clear();
    }
    seen.truncate(8);
    let knights = seen.iter().filter(|(_, kind)| *kind == Troop::FootKnight);
    knights.count()
}

#[test]
fn a_mere_market_brings_no_further_knights() {
    assert_eq!(knights(0), 2);
    assert_eq!(knights(30), 2);
}

#[test]
fn iron_that_was_bought_is_answered_with_knights() {
    assert_eq!(knights(40), 4);
    assert_eq!(knights(120), 6);
}

#[test]
fn it_sells_what_is_left_over_and_keeps_the_rest() {
    let mut sim = rich_computer(0);
    sim.players[1].goods = [190, 190, 0, 100, 0];
    let mut lowest = [0; 2];
    for _ in 0..2 * MINUTE {
        // Wood beyond 200 is left over, stone is not.
        sim.players[1].goods[0] = 260;
        sim.players[1].goods[1] = 190;
        sim.tick();
        sim.events.clear();
        for (ware, price) in lowest.iter_mut().enumerate() {
            *price = sim.trade.prices[ware].min(*price);
        }
    }
    assert!(lowest[0] < 0, "wood was never sold");
    assert_eq!(lowest[1], 0, "stone was sold");
}

/// The books of the market count what was bought, nothing else.
#[test]
fn purchases_are_counted() {
    let mut sim = rich_computer(120);
    assert_eq!(sim.trade.stores[0].bought[IRON], 120);
    sim.players[0].goods = [100, 0, 0, 100, 0];
    sim.command(0, command::SELL, Ware::Wood.id(), 2, 0, 0);
    let refused = sim.command(0, command::BUY, Ware::Cloth.id(), 1, 0, 0);
    assert_eq!(refused, Reason::NotEnoughGoods);
    assert_eq!(sim.trade.stores[0].bought.iter().sum::<i32>(), 120);
    assert_eq!(sim.trade.stores[1].bought, [0; 12]);
    assert!(sim.building(first(&sim, Kind::Market)).is_some());
}

/// Trade and feasts together would carry the player far ahead, each alone is left unanswered.
#[test]
fn trade_and_feasts_together_are_answered_with_a_green() {
    let greens = |has_market: bool, has_green: bool| {
        let land = Land::new(Land::SMALL, 2).expect("possible land");
        let mut sim = Sim::on(land, 2003, Some(Difficulty::Hard));
        if has_market {
            put(&mut sim, 0, Kind::Market);
        }
        if has_green {
            put(&mut sim, 0, Kind::Green);
        }
        for _ in 0..12 {
            put(&mut sim, 1, Kind::House);
        }
        while sim.tick < 6 * MINUTE {
            sim.players[1].goods = [150; 5];
            sim.players[1].residents = 100;
            sim.tick();
            sim.events.clear();
        }
        let own = sim.buildings.iter().filter(|b| b.owner == 1);
        own.filter(|b| b.kind == Kind::Green).count()
    };
    assert_eq!(greens(true, true), 1);
    assert_eq!(greens(true, false), 0);
    assert_eq!(greens(false, true), 0);
}
