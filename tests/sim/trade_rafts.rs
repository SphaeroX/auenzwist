//! Rafts by the rules of `docs/research/Task_10-economy.md`, sections 6.3 and 8. The river is
//! followed here once more, step by step.

#[path = "common/town.rs"]
mod town;

use auenzwist_sim::data::{COINS, Kind, MINUTE, Reason, Ware, command};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::river_net::{COURSE, END};
use auenzwist_sim::{Sim, trade::Raft};
use town::{first, give, order, put, run, town};

/// By hand from section 5.3.
const CLOTH: i32 = 88;
const WOOD: i32 = 8;

fn next(sim: &Sim, tile: usize) -> Option<usize> {
    let course = sim.map.flow[tile];
    if course == 0 || course == END {
        return None;
    }
    let (dx, dy) = COURSE[course as usize - 1];
    Some((tile as i32 + dy * sim.map.size + dx) as usize)
}

fn landing(seed: u32) -> (Sim, i32) {
    let mut sim = town(Land::SMALL, seed, &[Kind::Landing]);
    give(&mut sim, 0, Ware::Cloth, 0);
    let id = first(&sim, Kind::Landing);
    run(&mut sim, MINUTE);
    (sim, id)
}

/// Follows every raft of a player tick by tick.
fn follow(sim: &mut Sim, ticks: i32, sent: &mut i32) {
    let mut before: Vec<Raft> = sim.trade.rafts.clone();
    for _ in 0..ticks {
        run(sim, 1);
        for raft in &sim.trade.rafts {
            assert!(raft.amount > 0 && raft.amount % 10 == 0 && raft.amount <= 20);
            let Some(old) = before.iter().find(|old| old.id == raft.id) else {
                *sent += raft.amount;
                assert!(next(sim, raft.tile).is_some(), "no current");
                assert_eq!(raft.due - sim.tick, 300);
                continue;
            };
            assert_eq!(
                (old.amount, old.ware, old.due),
                (raft.amount, raft.ware, raft.due)
            );
            let is_downstream = next(sim, old.tile) == Some(raft.tile);
            assert!(
                old.tile == raft.tile || is_downstream,
                "against the current"
            );
            let (x, y) = (
                raft.tile as i32 % sim.map.size,
                raft.tile as i32 / sim.map.size,
            );
            let ground = sim.map.at(x, y).expect("on the land");
            assert!(matches!(
                ground,
                Terrain::Water | Terrain::Ford | Terrain::Bridge
            ));
        }
        for old in &before {
            let is_there = sim.trade.rafts.iter().any(|raft| raft.id == old.id);
            assert!(is_there || old.due <= sim.tick, "a raft vanished");
        }
        before.clone_from(&sim.trade.rafts);
    }
}

#[test]
fn a_raft_goes_downstream_and_pays_exactly_after_300_steps() {
    for seed in [3, 7, 11] {
        let (mut sim, _) = landing(seed);
        give(&mut sim, 0, Ware::Cloth, 25);
        let mut sent = 0;
        let mut coins = None;
        for _ in 0..20 {
            follow(&mut sim, 1, &mut sent);
            if sent > 0 {
                coins = Some(sim.players[0].goods[COINS]);
                break;
            }
        }
        assert_eq!(sent, 20);
        assert_eq!(sim.stock(0, Ware::Cloth), 5, "only whole lots leave");
        let earned = |sim: &Sim| sim.players[0].coins_earned;
        let taxes = earned(&sim);
        follow(&mut sim, 299, &mut sent);
        let start = coins.expect("departure");
        assert_eq!(sim.players[0].goods[COINS] - start, earned(&sim) - taxes);
        follow(&mut sim, 1, &mut sent);
        let won = sim.players[0].goods[COINS] - start - (earned(&sim) - taxes);
        assert_eq!(won, 2 * CLOTH);
        assert!(sim.trade.rafts.is_empty());
        assert_eq!(sim.trade.prices, [0; 12], "rafts leave the market alone");
    }
}

#[test]
fn the_raft_stops_after_32_tiles_or_at_the_end_of_the_river() {
    let (mut sim, _) = landing(3);
    give(&mut sim, 0, Ware::Cloth, 10);
    while sim.trade.rafts.is_empty() {
        run(&mut sim, 1);
    }
    let mut tile = sim.trade.rafts[0].tile;
    let mut steps = 0;
    while steps < 32
        && let Some(further) = next(&sim, tile)
    {
        tile = further;
        steps += 1;
    }
    run(&mut sim, 128);
    assert_eq!(sim.trade.rafts[0].tile, tile, "{steps} tiles");
    run(&mut sim, 170);
    assert_eq!(sim.trade.rafts[0].tile, tile);
}

#[test]
fn a_landing_keeps_its_reserve_and_sends_the_next_raft_after_two_minutes() {
    let (mut sim, id) = landing(3);
    let cargo =
        |sim: &mut Sim, ware: i32, reserve: i32| order(sim, command::CARGO, id, ware, reserve);
    assert_eq!(cargo(&mut sim, Ware::Wood.id(), 60), Reason::Ok);
    sim.players[0].goods[0] = 69;
    run(&mut sim, 40);
    assert!(sim.trade.rafts.is_empty(), "the reserve is not touched");
    sim.players[0].goods[0] = 200;
    let mut departures = Vec::new();
    let mut known = 0;
    for _ in 0..3 * 1200 {
        run(&mut sim, 1);
        if let Some(raft) = sim.trade.rafts.last()
            && raft.id != known
        {
            known = raft.id;
            departures.push(sim.tick);
            assert_eq!((raft.ware, raft.amount), (Ware::Wood, 20));
        }
    }
    assert_eq!(departures.len(), 3);
    assert!(
        departures.is_sorted_by(|a, b| b - a == 1200),
        "{departures:?}"
    );
    assert_eq!(cargo(&mut sim, -1, 0), Reason::Ok);
    run(&mut sim, 2400);
    assert!(sim.trade.rafts.is_empty(), "nothing chosen, nothing sent");
    for (ware, reserve) in [
        (Ware::Food.id(), 0),
        (Ware::Coins.id(), 0),
        (Ware::Bread.id(), 0),
        (12, 0),
        (-2, 0),
        (0, -1),
        (0, i32::MAX),
    ] {
        assert_eq!(cargo(&mut sim, ware, reserve), Reason::UnknownTarget);
    }
    let house = first(&sim, Kind::House);
    assert_eq!(
        order(&mut sim, command::CARGO, house, 0, 0),
        Reason::UnknownTarget
    );
}

/// Torn down, fallen, or a store without room: what is on the river is always paid.
#[test]
fn no_accident_ashore_loses_a_load() {
    for accident in 0..3 {
        let (mut sim, id) = landing(3);
        order(&mut sim, command::CARGO, id, Ware::Wood.id(), 0);
        sim.players[0].goods[0] = 20;
        while sim.trade.rafts.is_empty() {
            run(&mut sim, 1);
        }
        let sent = sim.trade.rafts[0].amount;
        let before = sim.players[0].goods[COINS] - sim.players[0].coins_earned;
        match accident {
            0 => {
                let answer = order(&mut sim, command::DEMOLISH, id, 0, 0);
                assert_eq!(answer, Reason::Ok);
            }
            1 => {
                sim.buildings
                    .iter_mut()
                    .find(|b| b.id == id)
                    .expect("landing")
                    .hp = 0
            }
            _ => sim.players[0].goods = [200, 200, 200, 200, sim.players[0].goods[COINS]],
        }
        run(&mut sim, 301);
        let after = sim.players[0].goods[COINS] - sim.players[0].coins_earned;
        assert_eq!(after - before, sent / 10 * WOOD, "accident {accident}");
        let shipped = sim.trade.stores[0].shipped[Ware::Wood as usize];
        assert_eq!(shipped, sent);
    }
}

/// Coins do not depend on the length of the river before the landing.
#[test]
fn both_banks_earn_the_same() {
    let mut runs = Vec::new();
    for seed in 1..9 {
        let mut sim = town(Land::SMALL, seed, &[]);
        let ids = [0, 1].map(|player| put(&mut sim, player, Kind::Landing));
        sim.players[1].residents = 40;
        run(&mut sim, MINUTE);
        for player in 0..2 {
            sim.trade.stores[player].wares[3] = 150;
        }
        run(&mut sim, 10 * MINUTE);
        let sent = [0, 1].map(|player: usize| sim.trade.stores[player].shipped[8]);
        assert_eq!(sent[0], sent[1], "seed {seed}");
        runs.push((ids, sent[0]));
    }
    assert!(runs.iter().all(|(_, sent)| *sent == 100), "{runs:?}");
}

#[test]
fn no_raft_starts_without_a_current() {
    let mut sim = town(Land::FIRST.size(), 3, &[Kind::Landing]);
    assert!(sim.map.flow.is_empty());
    give(&mut sim, 0, Ware::Cloth, 50);
    run(&mut sim, 3 * MINUTE);
    assert!(sim.trade.rafts.is_empty());
    assert_eq!(sim.stock(0, Ware::Cloth), 50);
}

/// Some castles only reach a lake. Their rafts are sold where they lie, so they earn the same.
#[test]
fn a_landing_on_a_lake_earns_as_much() {
    let mut sim = town(Land::SMALL, 8, &[Kind::Landing]);
    run(&mut sim, MINUTE);
    give(&mut sim, 0, Ware::Cloth, 20);
    while sim.trade.rafts.is_empty() {
        run(&mut sim, 1);
    }
    let tile = sim.trade.rafts[0].tile;
    assert_eq!(next(&sim, tile), None, "a lake");
    let before = sim.players[0].goods[COINS] - sim.players[0].coins_earned;
    run(&mut sim, 299);
    assert_eq!(sim.trade.rafts[0].tile, tile);
    run(&mut sim, 1);
    let after = sim.players[0].goods[COINS] - sim.players[0].coins_earned;
    assert_eq!(after - before, 2 * CLOTH);
}
