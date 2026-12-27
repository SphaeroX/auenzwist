//! Saving in the middle of a journey and a turn, repeating a match from its orders, and refusing
//! what no match can have written.

#[path = "common/script.rs"]
mod script;
#[path = "common/town.rs"]
mod town;

use auenzwist_sim::data::{Difficulty, Kind, Ware, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::{Part, SaveProblem, Sim, differences};
use town::{first, give, town};

/// With rafts on the river, half finished work, moved prices, tools and arms.
fn busy(size: i32) -> Sim {
    let kinds = [
        Kind::Market,
        Kind::GrainField,
        Kind::Mill,
        Kind::Bakery,
        Kind::FlaxField,
        Kind::Weaver,
        Kind::Smithy,
        Kind::Woodcutter,
        Kind::Landing,
        Kind::Barracks,
    ];
    let mut sim = town(size, 5, &kinds);
    sim.players[0].goods = [200, 200, 100, 150, 200];
    for ware in [
        Ware::Grain,
        Ware::Flour,
        Ware::Flax,
        Ware::Cloth,
        Ware::Arms,
    ] {
        give(&mut sim, 0, ware, 60);
    }
    for _ in 0..1500 {
        if sim.tick % 400 == 390 {
            sim.command(0, command::SELL, Ware::Flax.id(), 1, 0, 0);
            sim.command(0, command::BUY, Ware::Iron.id(), 1, 0, 0);
        }
        script::play(&mut sim, &[0], 1);
        sim.events.clear();
    }
    while sim.trade.rafts.is_empty() {
        give(&mut sim, 0, Ware::Cloth, 60);
        sim.tick();
    }
    sim
}

fn copy(sim: &Sim) -> Sim {
    Sim::load(&sim.save()).expect("load")
}

#[test]
fn a_loaded_economy_goes_on_in_the_same_way() {
    for size in [Land::SMALL, Land::LARGE] {
        let mut sim = busy(size);
        assert!(sim.buildings.iter().any(|b| b.supply > 0));
        assert!(!sim.trade.armed.is_empty());
        let mut loaded = Sim::load(&sim.save()).expect("load");
        assert_eq!(loaded.save(), sim.save());
        for _ in 0..2500 {
            script::play(&mut sim, &[0], 1);
            script::play(&mut loaded, &[0], 1);
        }
        assert_eq!(loaded.checksums(), sim.checksums());
        assert_eq!(differences(&sim, &loaded), []);
    }
}

/// Every order of the chains counts, and the opponent goes on by itself.
#[test]
fn a_match_with_trade_is_repeated_from_its_orders() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let difficulty = Some(Difficulty::Medium);
    let mut sim = Sim::on(land, 21, difficulty);
    let town = [
        Kind::Woodcutter,
        Kind::Quarry,
        Kind::Market,
        Kind::Landing,
        Kind::FlaxField,
        Kind::Weaver,
        Kind::Smithy,
    ];
    let mut kinds = 0;
    while sim.tick < 9000 && sim.winner.is_none() {
        let own = sim.buildings.iter().filter(|b| b.owner == 0).count();
        if sim.tick % 20 == 3
            && let Some(&kind) = town.get(own - 1)
            && let Some((x, y)) = sim.find_place(0, kind)
        {
            sim.command(0, command::BUILD, kind.id(), x, y, 0);
        }
        if sim.tick % 300 == 7 {
            sim.command(0, command::SELL, Ware::Wood.id(), 1, 0, 0);
            sim.command(0, command::BUY, Ware::Iron.id(), 1, 0, 0);
            for building in sim.buildings.clone().iter().filter(|b| b.owner == 0) {
                let turn = sim.tick / 300 % 2;
                match building.kind {
                    Kind::Smithy => sim.command(0, command::MAKE, building.id, turn, 0, 0),
                    Kind::Landing => sim.command(0, command::CARGO, building.id, 8 * turn, 20, 0),
                    _ => continue,
                };
            }
        }
        sim.tick();
    }
    for kind in [command::BUY, command::SELL, command::CARGO, command::MAKE] {
        kinds += i32::from(sim.log().iter().any(|order| order.kind == kind));
    }
    assert_eq!(kinds, 4);
    let again = Sim::replay_on(land, 21, difficulty, sim.log(), sim.tick);
    assert_eq!(again.checksums(), sim.checksums());
}

/// Changes one thing that no match can have and saves it with correct sums.
#[test]
fn impossible_trade_is_refused() {
    let sim = busy(Land::SMALL);
    let landing = first(&sim, Kind::Landing);
    type Change = fn(&mut Sim, i32);
    let changes: [(&str, Change); 14] = [
        ("price", |sim, _| sim.trade.prices[0] = 11),
        ("price of coins", |sim, _| sim.trade.prices[4] = 1),
        ("less than nothing", |sim, _| {
            sim.trade.stores[1].wares[2] = -1
        }),
        ("too much bread", |sim, _| {
            sim.trade.stores[0].bread = 100_000
        }),
        ("raft on land", |sim, _| {
            sim.trade.rafts[0].tile = usize::try_from(sim.map.size * sim.map.size).unwrap_or(0);
        }),
        ("raft of nobody", |sim, _| sim.trade.rafts[0].owner = 2),
        ("empty raft", |sim, _| sim.trade.rafts[0].amount = 0),
        ("raft with food", |sim, _| {
            sim.trade.rafts[0].ware = Ware::Food
        }),
        ("late raft", |sim, _| {
            sim.trade.rafts[0].due = sim.tick + 301
        }),
        ("arms twice", |sim, _| {
            let first = sim.trade.armed[0];
            sim.trade.armed.push(first);
        }),
        ("cargo of bread", |sim, id| {
            at(sim, id).cargo = Some(Ware::Bread)
        }),
        ("reserve", |sim, id| at(sim, id).reserve = -1),
        ("supply", |sim, id| at(sim, id).supply = 5),
        ("ready", |sim, id| at(sim, id).ready = -5),
    ];
    for (name, change) in changes {
        let mut forged = copy(&sim);
        change(&mut forged, landing);
        let answer = Sim::load(&forged.save()).map(|_| ());
        assert_eq!(answer, Err(SaveProblem::Damaged), "{name}");
    }
}

fn at(sim: &mut Sim, id: i32) -> &mut auenzwist_sim::Building {
    let found = sim.buildings.iter_mut().find(|b| b.id == id);
    found.expect("building")
}

#[test]
fn a_difference_in_trade_is_found() {
    let sim = busy(Land::SMALL);
    let mut other = copy(&sim);
    other.trade.prices[8] += 1;
    let found = differences(&sim, &other);
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].part, Part::Buildings);
    assert_eq!(found[0].entry, sim.buildings.len() + sim.stretches.len());
    assert_eq!(
        sim.checksums().differing(&other.checksums()),
        [Part::Buildings]
    );
}
