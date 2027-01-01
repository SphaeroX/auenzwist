//! Hired troops: an army that neither lives nor eats in the own town.
//! `docs/research/Task_18-research.md`, section 5.1, H5a.

#[path = "common/town_with_research.rs"]
mod common;

use auenzwist_sim::data::{Kind, MINUTE, Reason, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use auenzwist_sim::{SaveProblem, Sim};
use common::{coins, grant, order, problem, put, river};

const HIRE: [Advance; 5] = [
    Advance::MarketOrder,
    Advance::Staple,
    Advance::EscortRight,
    Advance::Exchange,
    Advance::HiredTroops,
];
const PRICE: i32 = 120;
const REST: i32 = 400;
const SPEARMAN: i32 = Troop::Spearman as i32;

/// A finished barracks beside the castle, both sides rich, no enemy far and wide.
fn barracks() -> (Sim, i32) {
    let mut sim = river(3);
    grant(&mut sim, 0, &HIRE);
    let id = put(&mut sim, 0, Kind::Barracks);
    sim.players[0].goods = [500; 5];
    (sim, id)
}

fn hire(sim: &mut Sim, id: i32, troop: i32) -> Reason {
    order(sim, 0, command::HIRE, [id, troop, 0, 0])
}

fn hired(sim: &Sim) -> &[i32] {
    &sim.research.as_ref().expect("research").commerce.hired
}

fn last_squad(sim: &Sim) -> i32 {
    sim.squads.last().expect("squad").id
}

fn free(sim: &mut Sim) -> i32 {
    sim.snapshot()[10 + 7]
}

fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.tick();
    }
}

#[test]
fn mercenaries_stand_ready_at_once_and_cost_only_coins() {
    let (mut sim, id) = barracks();
    let (residents, food, free_before) =
        (sim.players[0].residents, sim.food_use(0), free(&mut sim));
    assert_eq!(hire(&mut sim, id, SPEARMAN), Reason::Ok);
    assert_eq!(sim.players[0].goods, [500, 500, 500, 500, 500 - PRICE]);
    let men = Troop::Spearman.data().figures as usize;
    assert_eq!((sim.soldiers.len(), hired(&sim).len()), (men, men));
    assert_eq!(sim.players[0].residents, residents);
    assert_eq!(sim.food_use(0), food);
    assert_eq!(free(&mut sim), free_before, "nobody left his work");

    // Each barracks rests for itself.
    let other = put(&mut sim, 0, Kind::Barracks);
    assert_eq!(hire(&mut sim, id, SPEARMAN), Reason::NotReady);
    let archer = Troop::Archer.id();
    assert_eq!(hire(&mut sim, other, archer), Reason::Ok);
    let all = men + Troop::Archer.data().figures as usize;
    assert_eq!((sim.soldiers.len(), hired(&sim).len()), (all, all));
    run(&mut sim, REST - 1);
    assert_eq!(hire(&mut sim, id, SPEARMAN), Reason::NotReady);
    run(&mut sim, 1);
    assert_eq!(hire(&mut sim, id, SPEARMAN), Reason::Ok);
}

#[test]
fn only_plain_troops_of_a_finished_barracks_can_be_hired() {
    let (mut sim, id) = barracks();
    for troop in [
        Troop::FootKnight.id(),
        Troop::MountedKnight.id(),
        Troop::Sapper.id(),
        Troop::ShieldBearer.id(),
        -1,
        99,
    ] {
        assert_eq!(hire(&mut sim, id, troop), Reason::UnknownTarget, "{troop}");
    }
    let castle = sim.castle(0).expect("castle").id;
    assert_eq!(hire(&mut sim, castle, SPEARMAN), Reason::UnknownTarget);
    let stranger = order(&mut sim, 1, command::HIRE, [id, SPEARMAN, 0, 0]);
    assert_eq!(stranger, Reason::NotResearched);
    grant(&mut sim, 1, &HIRE);
    let stranger = order(&mut sim, 1, command::HIRE, [id, SPEARMAN, 0, 0]);
    assert_eq!(stranger, Reason::NotYours);
    sim.players[0].goods[4] = PRICE - 1;
    assert_eq!(hire(&mut sim, id, SPEARMAN), Reason::NotEnoughGoods);
    let (x, y) = sim.find_place(0, Kind::Barracks).expect("place");
    let site = sim.add_building(0, Kind::Barracks, x, y, 0, false);
    sim.players[0].goods[4] = PRICE;
    assert_eq!(hire(&mut sim, site, SPEARMAN), Reason::NotFinished);
    assert!(sim.soldiers.is_empty());
}

#[test]
fn without_the_advance_nobody_is_hired() {
    let mut sim = river(3);
    let id = put(&mut sim, 0, Kind::Barracks);
    sim.players[0].goods = [500; 5];
    assert_eq!(hire(&mut sim, id, SPEARMAN), Reason::NotResearched);
    assert!(sim.soldiers.is_empty());
}

#[test]
fn residents_and_meals_stay_the_same_when_mercenaries_fall() {
    let (mut sim, id) = barracks();
    hire(&mut sim, id, SPEARMAN);
    let (residents, food) = (sim.players[0].residents, sim.food_use(0));
    for man in &mut sim.soldiers[..5] {
        man.hp = 0;
    }
    run(&mut sim, 1);
    assert_eq!((sim.soldiers.len(), hired(&sim).len()), (7, 7));
    assert_eq!(sim.players[0].fallen, 5, "they count as fallen");
    assert_eq!(sim.players[0].residents, residents);
    assert_eq!(sim.food_use(0), food);
    // Nobody at home mourns them.
    run(&mut sim, 20);
    assert_eq!(sim.players[0].mood_flags & 32, 0);

    // An own man is missed.
    let middle = sim.soldiers[0].pos;
    let own = sim.spawn_squad(0, Troop::Spearman, middle);
    let residents = sim.players[0].residents;
    let man = sim.soldiers.iter_mut().find(|man| man.squad == own);
    man.expect("man").hp = 0;
    run(&mut sim, 1);
    assert_eq!(sim.players[0].residents, residents - 1);
}

#[test]
fn a_dismissed_squad_goes_without_anything_back() {
    let (mut sim, id) = barracks();
    hire(&mut sim, id, SPEARMAN);
    let castle = sim.castle(0).expect("castle").center();
    for man in &mut sim.soldiers {
        man.pos = Point::new(castle.x, castle.y + 4 * UNIT);
    }
    let (goods, residents, before) = (
        sim.players[0].goods,
        sim.players[0].residents,
        free(&mut sim),
    );
    let squad = last_squad(&sim);
    let done = order(&mut sim, 0, command::DISMISS, [squad, 0, 0, 0]);
    assert_eq!(done, Reason::Ok);
    assert!(hired(&sim).is_empty());
    assert_eq!(sim.players[0].goods, goods);
    assert_eq!(sim.players[0].residents, residents);
    assert_eq!(free(&mut sim), before, "no mercenary stays as a resident");
}

/// Squads that find no way home are gone, `war_flight.rs`.
#[test]
fn a_flight_takes_no_residents_along() {
    let (mut sim, id) = barracks();
    hire(&mut sim, id, SPEARMAN);
    let squad = sim.squads.last_mut().expect("squad");
    squad.flees = true;
    squad.order = auenzwist_sim::data::Order::Idle;
    squad.morale = 0;
    // Far from home, closed in by houses.
    let (cx, cy) = sim.map.markets[0];
    let place = Point::tile_center(cx, cy);
    let squad = sim.squads.last_mut().expect("squad");
    (squad.anchor, squad.target) = (place, place);
    for man in &mut sim.soldiers {
        man.pos = place;
    }
    for step in -4..=4 {
        for (dx, dy) in [(step * 2, -8), (step * 2, 8), (-8, step * 2), (8, step * 2)] {
            sim.add_building(1, Kind::House, cx + dx, cy + dy, 0, true);
        }
    }
    let mut residents = 0;
    while !sim.squads.is_empty() {
        residents = sim.players[0].residents;
        run(&mut sim, 1);
        assert!(sim.tick < 10 * MINUTE, "still there");
    }
    assert!(hired(&sim).is_empty() && sim.soldiers.is_empty());
    assert!(sim.players[0].residents >= residents);
    assert_eq!(sim.players[0].fallen, 0);
}

#[test]
fn a_squad_with_a_mercenary_is_not_filled_up() {
    let (mut sim, id) = barracks();
    hire(&mut sim, id, SPEARMAN);
    let paid = last_squad(&sim);
    for man in &mut sim.soldiers[3..] {
        man.hp = 0;
    }
    run(&mut sim, 1);
    let refill = |sim: &mut Sim, id| order(sim, 0, command::REFILL, [id, 0, 0, 0]);
    assert_eq!(refill(&mut sim, paid), Reason::HiredMen);

    // Own men of whom some are missing, on their way to be filled up.
    let here = sim.soldiers[0].pos;
    let own = sim.spawn_squad(0, Troop::Spearman, here);
    sim.players[0].residents += 12;
    let mut men = 0;
    sim.soldiers.retain(|man| {
        men += i32::from(man.squad == own);
        man.squad != own || men <= 6
    });
    assert_eq!(refill(&mut sim, own), Reason::Ok);
    let merge = order(&mut sim, 0, command::MERGE, [own, paid, 0, 0]);
    assert_eq!(merge, Reason::Ok, "side by side they join");
    assert_eq!(hired(&sim).len(), 3, "each man for himself");
    run(&mut sim, 1);
    assert!(sim.squad(own).expect("squad").refill.is_none());
    assert_eq!(refill(&mut sim, own), Reason::HiredMen);
    assert_eq!(problem(&sim), None);
}

#[test]
fn a_save_keeps_them_and_refuses_what_cannot_be() {
    let (mut sim, id) = barracks();
    hire(&mut sim, id, SPEARMAN);
    run(&mut sim, 5);
    let save = sim.save();
    let mut other = Sim::load(&save).expect("sound save");
    assert_eq!(other.save(), save);
    assert_eq!(hire(&mut other, id, SPEARMAN), Reason::NotReady);
    run(&mut sim, 500);
    run(&mut other, 500);
    assert_eq!(other.save(), sim.save());
    assert_eq!(hire(&mut other, id, SPEARMAN), Reason::Ok);
    assert_eq!(coins(&other), coins(&sim) - PRICE);

    type Change = fn(&mut Sim);
    let changes: [(&str, Change); 5] = [
        ("nobody", |sim| commerce(sim).hired.push(9_999)),
        ("twice", |sim| {
            let first = commerce(sim).hired[0];
            commerce(sim).hired.insert(0, first);
        }),
        ("too long a rest", |sim| commerce(sim).rests[0].1 += 1_000),
        ("no barracks", |sim| {
            commerce(sim).rests[0].0 = sim.castle(0).expect("castle").id;
        }),
        ("without the advance", |sim| {
            let research = sim.research.as_mut().expect("research");
            research.houses[0].known = 0;
        }),
    ];
    for (what, change) in changes {
        let mut forged = Sim::load(&save).expect("sound save");
        change(&mut forged);
        assert_eq!(problem(&forged), Some(SaveProblem::Damaged), "{what}");
    }
}

fn commerce(sim: &mut Sim) -> &mut auenzwist_sim::commerce::Commerce {
    &mut sim.research.as_mut().expect("research").commerce
}

#[test]
fn a_barracks_that_is_torn_down_rests_no_more() {
    let (mut sim, id) = barracks();
    hire(&mut sim, id, SPEARMAN);
    assert_eq!(
        order(&mut sim, 0, command::DEMOLISH, [id, 0, 0, 0]),
        Reason::Ok
    );
    assert!(commerce(&mut sim).rests.is_empty());
    assert_eq!(problem(&sim), None);
}
