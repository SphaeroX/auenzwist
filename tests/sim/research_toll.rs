//! Toll: strange merchants pass the landing and pay, and so do rafts of the other side.
//! `docs/research/Task_18-research.md`, section 5.1, H3a.

#[path = "common/town_with_research.rs"]
mod common;

use auenzwist_sim::commerce::Wagon;
use auenzwist_sim::data::{COINS, Kind, MINUTE, SECOND, Troop, Ware};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use auenzwist_sim::river_net::{COURSE, END};
use auenzwist_sim::trade::{Raft, raft_price};
use auenzwist_sim::{SaveProblem, Sim, Task};
use common::{coins, grant, problem, put, river, without_income};

const TOLL: [Advance; 3] = [Advance::MarketOrder, Advance::Staple, Advance::TollRight];
const ESCORT: [Advance; 3] = [Advance::MarketOrder, Advance::Staple, Advance::EscortRight];
const EVERY: i32 = 450;
const PAYS: i32 = 8;

/// A landing with its man at work. The toll is known from now on.
fn landing(seed: u32) -> (Sim, i32) {
    let mut sim = river(seed);
    let id = put(&mut sim, 0, Kind::Landing);
    man(&mut sim, id);
    grant(&mut sim, 0, &TOLL);
    (sim, id)
}

fn is_manned(sim: &Sim, id: i32) -> bool {
    let mut men = sim.workers.iter().filter(|man| man.building == id);
    men.any(|man| matches!(man.task, Task::Working(_)))
}

fn man(sim: &mut Sim, id: i32) {
    while !is_manned(sim, id) || sim.tick % SECOND != 0 {
        sim.tick();
        assert!(sim.tick < 5 * MINUTE, "nobody came");
    }
}

/// Coins that came in, without the taxes.
fn income(sim: &mut Sim, ticks: i32) -> Vec<(i32, i32)> {
    let mut paid = Vec::new();
    let start = sim.tick;
    for _ in 0..ticks {
        let (before, taxes) = (coins(sim), sim.players[0].coins_earned);
        without_income(sim);
        sim.players[0].goods[3] = 100;
        sim.tick();
        let gain = coins(sim) - before - (sim.players[0].coins_earned - taxes);
        if gain != 0 {
            paid.push((sim.tick - start, gain));
        }
    }
    paid
}

fn merchants(sim: &Sim) -> &[Wagon] {
    &sim.research.as_ref().expect("research").commerce.merchants
}

/// Cuts every river right behind the landing, so that a raft goes a single tile from there.
fn cut_river(sim: &mut Sim, id: i32) {
    let plot = sim.building(id).expect("landing").clone();
    let size = sim.map.size;
    let reach = plot.kind.data().size;
    let ring = (plot.y - 1..=plot.y + reach)
        .flat_map(|y| (plot.x - 1..=plot.x + reach).map(move |x| (x, y)));
    let old = sim.map.flow.clone();
    let water: Vec<usize> = ring
        .map(|(x, y)| (y * size + x) as usize)
        .filter(|&tile| (1..END).contains(&old[tile]))
        .collect();
    let next = |tile: usize| {
        let (dx, dy) = COURSE[usize::from(old[tile]) - 1];
        (tile as i32 + dy * size + dx) as usize
    };
    for &tile in &water {
        if !water.contains(&next(tile)) {
            sim.map.flow[next(tile)] = END;
        } else {
            sim.map.flow[tile] = END;
        }
    }
}

#[test]
fn two_merchants_bring_sixteen_coins_whatever_the_river() {
    for is_short in [false, true] {
        let (mut sim, id) = landing(3);
        if is_short {
            cut_river(&mut sim, id);
        }
        let paid = income(&mut sim, 2 * EVERY + 10);
        let [(first, a), (second, b)] = paid[..] else {
            panic!("{paid:?}");
        };
        assert_eq!((a, b, second - first), (PAYS, PAYS, EVERY));
        assert!((EVERY..=EVERY + SECOND).contains(&first));
    }
}

#[test]
fn rafts_and_carts_take_turns_and_pass_right_when_they_pay() {
    let (mut sim, id) = landing(3);
    let mut kinds = Vec::new();
    let plot = sim.building(id).expect("landing").clone();
    for _ in 0..4 * EVERY + 10 {
        let paid = income(&mut sim, 1);
        if paid.is_empty() {
            continue;
        }
        let tick = sim.tick;
        let passes = |wagon: &&Wagon| wagon.pays_at() == tick;
        let wagon = merchants(&sim).iter().find(passes).expect("merchant");
        let size = sim.map.size;
        let tile = wagon.path[wagon.passing] as i32;
        let here = Point::tile_center(tile % size, tile / size);
        assert!(plot.nearest_point(here).within(here, 2 * UNIT));
        kinds.push(wagon.is_raft);
        let most = if wagon.is_raft { 33 } else { 81 };
        assert!(wagon.path.len() <= most);
    }
    assert_eq!(kinds, [true, false, true, false]);
    // Whoever has gone is forgotten.
    assert!(merchants(&sim).len() <= 2);
}

#[test]
fn without_a_current_every_merchant_comes_by_cart() {
    let (mut sim, _) = landing(3);
    sim.map.flow.fill(0);
    let mut seen = Vec::new();
    for _ in 0..2 * EVERY + 10 {
        income(&mut sim, 1);
        for wagon in merchants(&sim) {
            assert!(!wagon.is_raft);
            if seen.last() != Some(&wagon.start) {
                seen.push(wagon.start);
            }
        }
    }
    assert!(seen.len() >= 2);
}

#[test]
fn nobody_pays_without_a_man_or_with_enemies_around() {
    let (mut sim, id) = landing(3);
    let plot = sim.building(id).expect("landing").clone();
    let place = plot.center();
    let foe = sim.spawn_squad(1, Troop::Spearman, place);
    let stay = |sim: &mut Sim, men: usize, far: i32| {
        // At the north wall, so many steps from it.
        let at = Point::new(place.x, plot.y * UNIT - far);
        sim.soldiers.truncate(men);
        for man in &mut sim.soldiers {
            man.pos = at;
        }
    };
    let blocks = |sim: &Sim| sim.commerce_words()[1];
    let mut near = Sim::load(&sim.save()).expect("save");
    stay(&mut near, 4, 5 * UNIT);
    assert_eq!(blocks(&near), 2);
    stay(&mut near, 4, 5 * UNIT + UNIT / 4);
    assert_eq!(blocks(&near), 0);
    stay(&mut near, 3, UNIT);
    assert_eq!(blocks(&near), 0, "three men stop no trade");

    // A whole minute of them.
    let mut total = 0;
    for _ in 0..2 * EVERY {
        stay(&mut sim, 12, 3 * UNIT);
        let squad = sim.squads.iter_mut().find(|squad| squad.id == foe);
        let squad = squad.expect("squad");
        squad.target = squad.anchor;
        sim.players[0].residents = sim.players[0].residents.max(5);
        for building in &mut sim.buildings {
            building.hp = building.kind.data().hp;
        }
        total += income(&mut sim, 1).len();
    }
    assert_eq!(total, 0);

    let (mut sim, _) = landing(3);
    for _ in 0..2 * EVERY {
        sim.players[0].residents = 0;
        sim.workers.clear();
        assert_eq!(income(&mut sim, 1), []);
    }
    assert_eq!(blocks(&sim), 1);
}

#[test]
fn a_second_landing_brings_nothing_more() {
    let (mut sim, id) = landing(3);
    let second = put(&mut sim, 0, Kind::Landing);
    while !is_manned(&sim, second) {
        income(&mut sim, 1);
        assert!(sim.tick < 5 * MINUTE, "nobody came");
    }
    assert_eq!(sim.commerce_words()[0], id);
    let paid = income(&mut sim, 2 * EVERY);
    assert_eq!(paid.iter().map(|(_, coins)| coins).sum::<i32>(), 16);
}

#[test]
fn without_the_advance_nobody_comes() {
    let mut sim = river(3);
    let id = put(&mut sim, 0, Kind::Landing);
    man(&mut sim, id);
    assert_eq!(income(&mut sim, 2 * EVERY), []);
    assert_eq!(sim.commerce_words()[0], -1);
}

/// Coins of the other side.
fn without_taxes(sim: &Sim) -> i32 {
    sim.players[1].goods[COINS] - sim.players[1].coins_earned
}

/// A raft of the other side right before the landing.
fn strange_raft(sim: &mut Sim, id: i32, ware: Ware) {
    let plot = sim.building(id).expect("landing").clone();
    let size = sim.map.size;
    let ring = (plot.y - 1..plot.y + 4).flat_map(|y| (plot.x - 1..plot.x + 4).map(move |x| (x, y)));
    let tile = ring
        .map(|(x, y)| (y * size + x) as usize)
        .find(|&tile| sim.map.flow[tile] > 0);
    let raft = Raft {
        // Any id that is taken fits.
        id: sim.add_building(1, Kind::House, 1, 1, 0, true),
        owner: 1,
        ware,
        amount: 20,
        tile: tile.expect("water"),
        due: sim.tick + 300,
    };
    sim.trade.rafts.push(raft);
}

#[test]
fn a_strange_raft_leaves_a_tenth_and_brings_home_the_rest() {
    for (ware, toll) in [(Ware::Tools, 8), (Ware::Stone, 2), (Ware::Cloth, 17)] {
        let (mut sim, id) = landing(3);
        strange_raft(&mut sim, id, ware);
        let before = without_taxes(&sim);
        let paid = income(&mut sim, 301);
        assert_eq!(paid.len(), 1, "once for each raft");
        assert_eq!(paid[0].1, toll, "{ware:?}");
        let rest = without_taxes(&sim) - before;
        assert_eq!(rest + toll, 2 * raft_price(ware));
        assert!(
            sim.research
                .as_ref()
                .expect("research")
                .commerce
                .tolled
                .is_empty()
        );
    }
}

#[test]
fn whoever_has_the_right_of_escort_pays_no_toll() {
    let (mut sim, id) = landing(3);
    grant(&mut sim, 1, &ESCORT);
    strange_raft(&mut sim, id, Ware::Tools);
    let before = without_taxes(&sim);
    assert_eq!(income(&mut sim, 301), []);
    assert_eq!(without_taxes(&sim) - before, 2 * raft_price(Ware::Tools));
}

#[test]
fn a_save_keeps_merchants_and_refuses_what_cannot_be() {
    let (mut sim, id) = landing(3);
    // The cart is on its way, and a raft has paid.
    income(&mut sim, EVERY + 200);
    strange_raft(&mut sim, id, Ware::Tools);
    income(&mut sim, 20);
    assert!(!merchants(&sim).is_empty());
    let save = sim.save();
    let mut other = Sim::load(&save).expect("sound save");
    assert_eq!(other.save(), save);
    assert_eq!(income(&mut other, 900), income(&mut sim, 900));
    assert_eq!(other.save(), sim.save());

    type Change = fn(&mut auenzwist_sim::commerce::Commerce);
    let changes: [(&str, Change); 9] = [
        ("no way", |all| all.merchants[0].path.clear()),
        ("off the map", |all| all.merchants[0].path[0] = 1 << 30),
        ("a leap", |all| all.merchants[0].path[1] += 7),
        ("passes never", |all| all.merchants[0].passing = 500),
        ("long gone", |all| all.merchants[0].start = -5_000),
        ("far ahead", |all| all.merchants[0].start += 5_000),
        ("late clock", |all| all.tolls[0].next += 1_000),
        ("unknown raft", |all| all.tolled.push(9_999)),
        ("stranger", |all| all.tolls[1].next = 700),
    ];
    for (what, change) in changes {
        let mut forged = Sim::load(&save).expect("sound save");
        change(&mut forged.research.as_mut().expect("research").commerce);
        assert_eq!(problem(&forged), Some(SaveProblem::Damaged), "{what}");
    }
}
