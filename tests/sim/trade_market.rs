//! The market of `docs/research/Task_10-economy.md`, section 5. All prices were calculated by
//! hand from the formula there; no value comes from the code under test.

#[path = "common/town.rs"]
mod town;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{COINS, Kind, MINUTE, Reason, Ware, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::rng::Rng;
use auenzwist_sim::trade::{buy_price, raft_price, sell_price};
use town::{give, order, run, town};

/// Buying at rest, +5 and +10, selling at rest, -5 and -10, by raft, and five lots at once.
type Prices = ([i32; 3], [i32; 3], i32, i32, i32);
const TABLE: [(Ware, Prices); 10] = [
    (Ware::Wood, ([10, 13, 16], [6, 4, 3], 8, 27, 57)),
    (Ware::Food, ([12, 16, 20], [8, 6, 4], 11, 34, 70)),
    (Ware::Stone, ([16, 21, 26], [10, 7, 5], 14, 44, 90)),
    // Section 5.3 begins with 15 for iron, section 11.2 raises it if the market is too strong.
    (Ware::Iron, ([36, 48, 60], [24, 18, 12], 33, 106, 206)),
    (Ware::Grain, ([18, 24, 30], [12, 9, 6], 16, 52, 104)),
    (Ware::Flax, ([18, 24, 30], [12, 9, 6], 16, 52, 104)),
    (Ware::Flour, ([46, 61, 76], [30, 22, 15], 41, 134, 260)),
    (Ware::Tools, ([46, 61, 76], [30, 22, 15], 41, 134, 260)),
    (Ware::Arms, ([46, 61, 76], [30, 22, 15], 41, 134, 260)),
    (Ware::Cloth, ([96, 128, 160], [64, 48, 32], 88, 286, 546)),
];

fn market(coins: i32) -> Sim {
    let mut sim = town(Land::SMALL, 3, &[Kind::Market, Kind::Storehouse]);
    sim.players[0].goods = [100, 100, 100, 100, coins];
    sim.trade.stores[0].wares = [100; 6];
    sim
}

fn coins(sim: &Sim) -> i32 {
    sim.players[0].goods[COINS]
}

#[test]
fn prices_are_those_of_the_table() {
    for (ware, (buy, sell, raft, ..)) in TABLE {
        assert_eq!([0, 5, 10].map(|p| buy_price(ware, p)), buy, "{ware:?}");
        assert_eq!([0, -5, -10].map(|p| sell_price(ware, p)), sell, "{ware:?}");
        assert_eq!(raft_price(ware), raft, "{ware:?}");
        // The other side is not concerned.
        assert_eq!(buy_price(ware, -7), buy[0]);
        assert_eq!(sell_price(ware, 7), sell[0]);
    }
}

#[test]
fn a_large_order_goes_lot_by_lot() {
    for (ware, (.., revenue, price)) in TABLE {
        let mut sim = market(1000);
        assert_eq!(order(&mut sim, command::SELL, ware.id(), 5, 0), Reason::Ok);
        assert_eq!(coins(&sim), 1000 + revenue, "{ware:?}");
        assert_eq!(sim.stock(0, ware), 50);
        assert_eq!(sim.trade.prices[ware as usize], -5);
        let mut sim = market(1000);
        assert_eq!(order(&mut sim, command::BUY, ware.id(), 5, 0), Reason::Ok);
        assert_eq!(coins(&sim), 1000 - price, "{ware:?}");
        assert_eq!(sim.stock(0, ware), 150);
        assert_eq!(sim.trade.prices[ware as usize], 5);
    }
}

#[test]
fn prices_recover_minute_by_minute() {
    let mut sim = market(0);
    run(&mut sim, 1);
    sim.trade.prices[Ware::Cloth as usize] = -10;
    sim.trade.prices[Ware::Wood as usize] = 10;
    for left in [7, 5, 3, 2, 1, 0, 0] {
        run(&mut sim, MINUTE);
        assert_eq!(sim.trade.prices[Ware::Cloth as usize], -left);
        assert_eq!(sim.trade.prices[Ware::Wood as usize], left);
    }
}

#[test]
fn a_refused_order_changes_nothing() {
    let mut sim = market(100);
    sim.trade.stores[0].wares = [9; 6];
    let state = |sim: &Sim| (sim.players[0].goods, format!("{:?}", sim.trade));
    let before = state(&sim);
    for (kind, ware, lots, reason) in [
        // Nine pieces are no lot.
        (command::SELL, Ware::Cloth.id(), 1, Reason::NotEnoughGoods),
        // The first two lots could be paid, the third could not.
        (command::BUY, Ware::Flour.id(), 3, Reason::NotEnoughGoods),
        (command::SELL, Ware::Wood.id(), 11, Reason::NotEnoughGoods),
        (command::BUY, Ware::Coins.id(), 1, Reason::UnknownTarget),
        (command::SELL, Ware::Bread.id(), 1, Reason::UnknownTarget),
        (command::BUY, 12, 1, Reason::UnknownTarget),
        (command::BUY, -1, 1, Reason::UnknownTarget),
        (command::BUY, 0, 0, Reason::UnknownTarget),
        (command::SELL, 0, -3, Reason::UnknownTarget),
        (command::SELL, 0, i32::MAX, Reason::UnknownTarget),
    ] {
        assert_eq!(
            order(&mut sim, kind, ware, lots, 0),
            reason,
            "{ware} {lots}"
        );
        assert_eq!(state(&sim), before);
    }
    // One piece too much for the store.
    sim.players[0].goods[0] = 341;
    sim.players[0].goods[COINS] = 1000;
    let limit: i32 = sim
        .buildings
        .iter()
        .filter(|b| b.owner == 0)
        .map(|b| b.kind.data().storage)
        .sum();
    sim.players[0].goods[0] = limit - 9;
    let before = state(&sim);
    assert_eq!(order(&mut sim, command::BUY, 0, 1, 0), Reason::StoreFull);
    assert_eq!(state(&sim), before);
}

#[test]
fn trade_needs_a_finished_market_of_ones_own() {
    let mut sim = town(Land::SMALL, 3, &[]);
    sim.players[0].goods = [100; 5];
    assert_eq!(order(&mut sim, command::SELL, 0, 1, 0), Reason::NeedsMarket);
    town::put(&mut sim, 1, Kind::Market);
    assert_eq!(order(&mut sim, command::BUY, 0, 1, 0), Reason::NeedsMarket);
    town::put(&mut sim, 0, Kind::Market);
    assert_eq!(order(&mut sim, command::BUY, 0, 1, 0), Reason::Ok);
}

#[test]
fn the_lowest_price_still_pays_and_falls_no_further() {
    let mut sim = market(0);
    sim.trade.prices[Ware::Wood as usize] = -10;
    assert_eq!(order(&mut sim, command::SELL, 0, 1, 0), Reason::Ok);
    assert_eq!((coins(&sim), sim.trade.prices[0]), (3, -10));
}

/// Whatever the state: nothing is ever sold for more than the lowest price of buying it. This is
/// the condition of the proof in section 5.2, so it holds for every length of every sequence.
#[test]
fn no_state_pays_more_than_the_cheapest_purchase() {
    for (ware, ([cheapest, ..], ..)) in TABLE {
        for p in -10..=10 {
            assert!(buy_price(ware, p) >= cheapest);
            assert!(sell_price(ware, p) < cheapest, "{ware:?} {p}");
            assert!(raft_price(ware) < cheapest);
        }
    }
}

/// Everything two players can do one after the other with up to eight orders of every size.
#[test]
fn no_short_sequence_of_two_players_wins_coins() {
    /// (stand, lots of the first, coins of the first, lots of the second, coins)
    fn search(ware: Ware, p: i32, held: [i32; 2], won: [i32; 2], left: i32) {
        for player in 0..2 {
            assert!(held[player] != 0 || won[player] <= 0, "{ware:?} {won:?}");
        }
        if left == 0 {
            return;
        }
        for player in 0..2 {
            for is_buying in [true, false] {
                let (mut held, mut won) = (held, won);
                let step = if is_buying { 1 } else { -1 };
                won[player] += if is_buying {
                    -buy_price(ware, p)
                } else {
                    sell_price(ware, p)
                };
                held[player] += step;
                search(ware, (p + step).clamp(-10, 10), held, won, left - 1);
            }
        }
    }
    for (ware, _) in TABLE {
        for p in -10..=10 {
            search(ware, p, [0, 0], [0, 0], 7);
        }
    }
}

/// Long random trade of two players with real commands, waiting in between. Whoever has the
/// same goods as before never has more coins.
#[test]
fn no_long_trade_with_real_orders_wins_coins() {
    let mut rng = Rng::new(10);
    let mut sim = town(Land::SMALL, 3, &[Kind::Market]);
    for _ in 0..6 {
        town::put(&mut sim, 0, Kind::Storehouse);
    }
    town::put(&mut sim, 1, Kind::Market);
    let mut accepted = 0;
    for _ in 0..3000 {
        for player in 0..2 {
            sim.players[player].goods = [100, 100, 100, 100, 100_000];
            sim.trade.stores[player].wares = [100; 6];
        }
        for _ in 0..60 {
            if rng.range(0, 9) == 0 {
                sim.trade.recover();
            }
            let player = rng.range(0, 1);
            let ware = TABLE[rng.range(0, 9) as usize].0.id();
            let kind = [command::BUY, command::SELL][rng.range(0, 1) as usize];
            let answer = sim.command(player, kind, ware, rng.range(1, 6), 0, 0);
            accepted += i32::from(answer == Reason::Ok);
        }
        for (ware, _) in TABLE {
            for player in 0..2 {
                let lots = (100 - sim.stock(player, ware)) / 10;
                let kind = if lots > 0 {
                    command::BUY
                } else {
                    command::SELL
                };
                for _ in 0..lots.abs() {
                    let answer = sim.command(player as i32, kind, ware.id(), 1, 0, 0);
                    assert_eq!(answer, Reason::Ok);
                }
            }
        }
        for player in &sim.players {
            assert!(player.goods[COINS] <= 100_000, "{}", player.goods[COINS]);
        }
    }
    assert!(accepted > 60_000, "{accepted}");
}

#[test]
fn food_that_is_sold_leaves_the_table() {
    let mut sim = market(0);
    sim.players[0].goods[3] = 60;
    sim.players[0].larder = [20, 20, 0];
    sim.trade.stores[0].bread = 20;
    assert_eq!(
        order(&mut sim, command::SELL, Ware::Food.id(), 5, 0),
        Reason::Ok
    );
    let table = sim.players[0].larder.iter().sum::<i32>() + sim.trade.stores[0].bread;
    assert_eq!((sim.players[0].goods[3], table), (10, 10));
    give(&mut sim, 0, Ware::Cloth, 0);
}
