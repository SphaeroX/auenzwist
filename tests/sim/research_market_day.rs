//! Market day: a minute of better prices and a feast, called by the player.
//! `docs/research/Task_18-research.md`, section 5.1, H5b.

#[path = "common/town_with_research.rs"]
mod common;

use auenzwist_sim::data::{Cause, EventKind, Kind, MINUTE, Reason, Troop, Ware, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use auenzwist_sim::{SaveProblem, Sim};
use common::{coins, grant, order, problem, put, river, set, still};

const DAY: [Advance; 5] = [
    Advance::MarketOrder,
    Advance::Staple,
    Advance::EscortRight,
    Advance::Exchange,
    Advance::MarketDay,
];
const LONG: i32 = 600;
const REST: i32 = 8 * MINUTE;

fn town() -> (Sim, i32) {
    let mut sim = river(3);
    grant(&mut sim, 0, &DAY);
    let id = put(&mut sim, 0, Kind::Market);
    sim.players[0].goods = [200, 200, 0, 100, 100];
    (sim, id)
}

fn call(sim: &mut Sim) -> Reason {
    order(sim, 0, command::MARKET_DAY, [0; 4])
}

fn sell(sim: &mut Sim) -> i32 {
    let before = coins(sim);
    sim.trade.prices = [0; 12];
    let wood = Ware::Wood.id();
    assert_eq!(order(sim, 0, command::SELL, [wood, 1, 0, 0]), Reason::Ok);
    coins(sim) - before
}

fn days_over(sim: &Sim) -> usize {
    let told = sim.events.iter();
    told.filter(|event| event.kind == EventKind::MarketDayOver)
        .count()
}

#[test]
fn a_lot_of_wood_brings_eight_coins_until_the_day_is_over() {
    let (mut sim, _) = town();
    assert_eq!(sell(&mut sim), 6);
    set(&mut sim, 0, Ware::Coins, 100);
    set(&mut sim, 0, Ware::Food, 100);
    assert_eq!(call(&mut sim), Reason::Ok);
    assert_eq!((coins(&sim), sim.players[0].goods[3]), (60, 80));
    assert_eq!(sell(&mut sim), 8);
    still(&mut sim, LONG - 1);
    assert_eq!(sell(&mut sim), 8);
    sim.events.clear();
    sim.players[0].residents = 0;
    sim.tick();
    assert_eq!(days_over(&sim), 1);
    assert_eq!(sell(&mut sim), 6);

    // The other side sells as always, and nobody calls a second one too early.
    set(&mut sim, 0, Ware::Coins, 100);
    assert_eq!(call(&mut sim), Reason::NotReady);
    still(&mut sim, REST - 1);
    assert_eq!(call(&mut sim), Reason::NotReady);
    still(&mut sim, 1);
    assert_eq!(call(&mut sim), Reason::Ok);
}

#[test]
fn the_steps_of_the_price_go_on_and_only_the_caller_gains() {
    let (mut sim, _) = town();
    put(&mut sim, 1, Kind::Market);
    sim.players[1].goods = [200, 0, 0, 100, 0];
    assert_eq!(call(&mut sim), Reason::Ok);
    let before = coins(&sim);
    let wood = Ware::Wood.id();
    order(&mut sim, 0, command::SELL, [wood, 5, 0, 0]);
    // 110, 106, 102, 98 and 94 percent of 8.
    assert_eq!(coins(&sim) - before, 8 + 8 + 8 + 7 + 7);
    assert_eq!(sim.trade.prices[0], -5);
    sim.trade.prices = [0; 12];
    order(&mut sim, 1, command::SELL, [wood, 1, 0, 0]);
    assert_eq!(sim.players[1].goods[4], 6);
}

#[test]
fn a_market_day_needs_a_market_peace_around_it_and_its_price() {
    let mut sim = river(3);
    grant(&mut sim, 0, &DAY);
    sim.players[0].goods = [200; 5];
    assert_eq!(call(&mut sim), Reason::NeedsMarket);
    let id = put(&mut sim, 0, Kind::Market);
    let place = sim.building(id).expect("market").center();
    let foe = sim.spawn_squad(1, Troop::Spearman, place);
    let stand = |sim: &mut Sim, far: i32| {
        let castle = sim.castle(0).expect("castle").center();
        let side = if castle.x > place.x { -1 } else { 1 };
        for man in &mut sim.soldiers {
            man.pos = Point::new(place.x + side * far, place.y);
        }
    };
    stand(&mut sim, 14 * UNIT);
    assert_eq!(call(&mut sim), Reason::EnemyNear);
    stand(&mut sim, 14 * UNIT + UNIT / 4);
    sim.players[0].goods[4] = 39;
    assert_eq!(call(&mut sim), Reason::NotEnoughGoods);
    sim.players[0].goods[4] = 40;
    sim.players[0].goods[3] = 19;
    assert_eq!(call(&mut sim), Reason::NotEnoughGoods);
    sim.players[0].goods[3] = 20;
    assert_eq!(call(&mut sim), Reason::Ok);
    assert_eq!(sim.players[0].goods, [200, 200, 200, 0, 0]);
    assert!(sim.squad(foe).is_some());

    let mut plain = river(3);
    put(&mut plain, 0, Kind::Market);
    assert_eq!(call(&mut plain), Reason::NotResearched);
}

#[test]
fn the_people_celebrate_without_a_green() {
    let (mut sim, _) = town();
    let feast = |sim: &Sim| sim.players[0].mood_parts[Cause::Feast as usize] > 0;
    for _ in 0..20 {
        sim.tick();
    }
    assert!(!feast(&sim));
    assert_eq!(call(&mut sim), Reason::Ok);
    for _ in 0..100 {
        sim.tick();
    }
    assert!(feast(&sim));
}

#[test]
fn a_save_in_the_middle_of_the_day_goes_on_the_same() {
    let (mut sim, _) = town();
    call(&mut sim);
    still(&mut sim, 250);
    let save = sim.save();
    let mut other = Sim::load(&save).expect("sound save");
    assert_eq!(other.save(), save);
    assert_eq!(sell(&mut other), 8);
    let mut other = Sim::load(&save).expect("sound save");
    for ticks in [349, 1, 1, REST, 1] {
        still(&mut sim, ticks);
        still(&mut other, ticks);
        assert_eq!(other.save(), sim.save());
    }
    // Nothing is left of it in the save.
    let commerce = |sim: &Sim| sim.research.as_ref().expect("research").commerce.clone();
    assert_eq!(commerce(&sim), Default::default());

    for (what, until) in [("too long", 250 + LONG + 1), ("never", -1)] {
        let mut forged = Sim::load(&save).expect("sound save");
        let research = forged.research.as_mut().expect("research");
        research.commerce.days[0] = until;
        assert_eq!(problem(&forged), Some(SaveProblem::Damaged), "{what}");
    }
    let mut forged = Sim::load(&save).expect("sound save");
    let research = forged.research.as_mut().expect("research");
    research.commerce.days[1] = 700;
    assert_eq!(problem(&forged), Some(SaveProblem::Damaged), "other side");
}
