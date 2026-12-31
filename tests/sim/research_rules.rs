//! What can be studied, in which order, and what is locked until then:
//! `docs/research/Task_18-research.md`, sections 2 to 4 and 6.1.

#[path = "common/research.rs"]
mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{COINS, Kind, Reason, SECOND, command};
use auenzwist_sim::houses::Lineup;
use auenzwist_sim::map::Land;
use auenzwist_sim::research::{Advance, Way, research_definition_words};
use common::{coins, grant, left, put, quiet, ready, run, running, study};

/// Coins and seconds of the five steps.
const STEPS: [(i32, i32); 5] = [(40, 60), (70, 90), (110, 120), (150, 150), (200, 180)];
/// Step of each place in a way, and how far away its alternative is.
const PLACES: [(i32, i32); 7] = [(1, 0), (2, 0), (3, 1), (3, -1), (4, 0), (5, 1), (5, -1)];
const FIRST_ORDER: i32 = 36;
const LAST_ORDER: i32 = 48;

fn plain() -> Sim {
    Sim::with_lineup(Land::FIRST, common::SEED, Lineup::default())
}

/// Coins, both houses and everything else that a refused order must leave alone.
fn assert_untouched(sim: &mut Sim, order: impl FnOnce(&mut Sim) -> Reason, expected: Reason) {
    let before = sim.save();
    assert_eq!(order(sim), expected);
    assert!(sim.save() == before, "{expected:?} changed something");
}

#[test]
fn the_table_has_three_ways_of_five_steps_with_two_choices() {
    assert_eq!(Advance::ALL.len(), 21);
    for (id, &advance) in Advance::ALL.iter().enumerate() {
        let data = advance.data();
        let (step, twin) = PLACES[id % 7];
        let (coins, seconds) = STEPS[step as usize - 1];
        assert_eq!(advance.id(), id as i32);
        assert_eq!(data.way, Way::ALL[id / 7], "{advance:?}");
        assert_eq!(data.step, step, "{advance:?}");
        assert_eq!(data.coins, coins, "{advance:?}");
        assert_eq!(data.ticks, seconds * SECOND, "{advance:?}");
        let other = (twin != 0).then(|| Advance::ALL[(id as i32 + twin) as usize]);
        assert_eq!(data.alternative, other, "{advance:?}");
    }
    let ids = [
        (Advance::MarketOrder, 0),
        (Advance::TollRight, 2),
        (Advance::EscortRight, 3),
        (Advance::MarketDay, 6),
        (Advance::MasonsLodge, 7),
        (Advance::Outwork, 13),
        (Advance::Smithcraft, 14),
        (Advance::Encirclement, 20),
    ];
    for (advance, id) in ids {
        assert_eq!(advance.id(), id, "{advance:?}");
    }
}

#[test]
fn the_scriptorium_costs_what_the_plan_says() {
    let data = Kind::Scriptorium.data();
    assert_eq!(Kind::Scriptorium.id(), 22);
    assert_eq!(data.cost, [40, 30, 0, 0, 0]);
    assert_eq!((data.build_ticks, data.size), (200, 2));
    assert_eq!((data.hp, data.workers), (450, 2));
    assert!(!Kind::ALL.contains(&Kind::Scriptorium));
    assert_eq!(Kind::from_id(22), Some(Kind::Scriptorium));
}

#[test]
fn without_the_mark_everything_is_as_it_was() {
    let mut sim = plain();
    sim.players[0].goods = [2000; 5];
    assert!(sim.research.is_none() && sim.research_words().is_empty());
    let (x, y) = sim.find_place(0, Kind::Scriptorium).expect("place");
    let id = Kind::Scriptorium.id();
    assert_eq!(sim.can_place(0, id, x, y, 0), Reason::UnknownTarget);
    for (kind, a) in [
        (command::BUILD, id),
        (command::RESEARCH, Advance::MarketOrder.id()),
    ] {
        let order = |sim: &mut Sim| sim.command(0, kind, a, x, y, 0);
        assert_untouched(&mut sim, order, Reason::UnknownTarget);
    }
    for kind in FIRST_ORDER..=LAST_ORDER {
        let order = |sim: &mut Sim| sim.command(0, kind, 0, 0, 0, 0);
        assert_untouched(&mut sim, order, Reason::UnknownTarget);
    }
    // Nobody has to study anything for a smithy.
    let (x, y) = sim.find_place(0, Kind::Smithy).expect("place");
    let answer = sim.command(0, command::BUILD, Kind::Smithy.id(), x, y, 0);
    assert_eq!(answer, Reason::Ok);
}

#[test]
fn a_scriptorium_is_built_like_any_other_house() {
    let mut sim = quiet();
    let (x, y) = sim.find_place(0, Kind::Scriptorium).expect("place");
    let id = Kind::Scriptorium.id();
    assert_eq!(sim.command(0, command::BUILD, id, x, y, 0), Reason::Ok);
    assert_eq!(sim.players[0].goods[..2], [90, 0]);
    let early = study(&mut sim, 0, Advance::MarketOrder);
    assert_eq!(early, Reason::NeedsScriptorium, "still a building site");
    run(&mut sim, 400);
    assert_eq!(study(&mut sim, 0, Advance::MarketOrder), Reason::Ok);
}

#[test]
fn every_refusal_comes_in_its_order_and_costs_nothing() {
    let mut sim = quiet();
    sim.players[0].goods[COINS] = 0;
    let refuse = |sim: &mut Sim, advance: i32, expected: Reason| {
        let answer = sim.can_research(0, advance);
        assert_eq!(answer, expected, "{advance}");
        let order = |sim: &mut Sim| sim.command(0, command::RESEARCH, advance, 0, 0, 0);
        assert_untouched(sim, order, expected);
    };
    for unknown in [-1, 21, i32::MAX, i32::MIN] {
        refuse(&mut sim, unknown, Reason::UnknownTarget);
    }
    // Without a desk and without coins the first thing in the way is told.
    grant(
        &mut sim,
        0,
        &[Advance::MarketOrder, Advance::Staple, Advance::TollRight],
    );
    refuse(&mut sim, Advance::TollRight.id(), Reason::AlreadyKnown);
    refuse(&mut sim, Advance::EscortRight.id(), Reason::Excluded);
    refuse(&mut sim, Advance::HiredTroops.id(), Reason::EarlierStep);
    refuse(&mut sim, Advance::Portcullis.id(), Reason::EarlierStep);
    refuse(&mut sim, Advance::Exchange.id(), Reason::NeedsScriptorium);
    put(&mut sim, 0, Kind::Scriptorium);
    refuse(&mut sim, Advance::Exchange.id(), Reason::NotEnoughGoods);
    sim.players[0].goods[COINS] = 149;
    refuse(&mut sim, Advance::Exchange.id(), Reason::NotEnoughGoods);
    sim.players[0].goods[COINS] = 150;
    assert_eq!(study(&mut sim, 0, Advance::Exchange), Reason::Ok);
    assert_eq!(coins(&sim, 0), 0);
    refuse(&mut sim, Advance::Exchange.id(), Reason::ResearchRunning);
    refuse(&mut sim, Advance::Smithcraft.id(), Reason::ResearchRunning);
    refuse(&mut sim, Advance::HiredTroops.id(), Reason::EarlierStep);
}

#[test]
fn an_alternative_is_out_as_soon_as_the_other_one_begins() {
    for (first, second) in [
        (Advance::Moat, Advance::Outwall),
        (Advance::Outwall, Advance::Moat),
    ] {
        let mut sim = ready();
        grant(&mut sim, 0, &[Advance::MasonsLodge, Advance::Portcullis]);
        assert_eq!(study(&mut sim, 0, first), Reason::Ok);
        let order = |sim: &mut Sim| study(sim, 0, second);
        assert_untouched(&mut sim, order, Reason::Excluded);
        while running(&sim, 0).is_some() {
            sim.tick();
        }
        assert!(sim.has(0, first) && !sim.has(0, second));
        assert_untouched(&mut sim, order, Reason::Excluded);
    }
}

#[test]
fn either_choice_opens_the_next_step_of_its_own_way_only() {
    for way in 0..3 {
        let advance = |place: usize| Advance::ALL[way * 7 + place];
        for (third, fifth) in [(2, 5), (3, 6), (2, 6), (3, 5)] {
            let mut sim = ready();
            for place in [0, 1, third, 4, fifth] {
                for (id, &other) in Advance::ALL.iter().enumerate() {
                    if other.data().step > 1 && id / 7 != way {
                        assert_eq!(sim.can_research(0, other.id()), Reason::EarlierStep);
                    }
                }
                let before = coins(&sim, 0);
                assert_eq!(study(&mut sim, 0, advance(place)), Reason::Ok);
                assert_eq!(coins(&sim, 0), before - advance(place).data().coins);
                // Nobody is there yet, so nothing is won.
                assert_eq!(left(&sim, 0), 2 * advance(place).data().ticks);
                assert!(!sim.has(0, advance(place)));
                let research = sim.research.as_mut().expect("research");
                research.houses[0].running.as_mut().expect("project").left = 1;
                while running(&sim, 0).is_some() {
                    sim.tick();
                }
                assert!(sim.has(0, advance(place)));
            }
            let known = Advance::ALL.iter().filter(|&&advance| sim.has(0, advance));
            assert_eq!(known.count(), 5);
        }
    }
}

#[test]
fn a_second_order_neither_pays_nor_counts_twice() {
    let mut sim = ready();
    let before = coins(&sim, 0);
    assert_eq!(study(&mut sim, 0, Advance::Smithcraft), Reason::Ok);
    assert_eq!(coins(&sim, 0), before - 40);
    let again = |sim: &mut Sim| study(sim, 0, Advance::Smithcraft);
    assert_untouched(&mut sim, again, Reason::ResearchRunning);
    while running(&sim, 0).is_some() {
        sim.tick();
    }
    assert_untouched(&mut sim, again, Reason::AlreadyKnown);
    assert!(!sim.has(1, Advance::Smithcraft), "the other house has not");
}

#[test]
fn a_smithy_waits_for_its_craft_before_ground_and_goods() {
    let mut sim = quiet();
    let id = Kind::Smithy.id();
    let (x, y) = sim.find_place(0, Kind::Smithy).expect("place");
    sim.players[0].goods = [0; 5];
    for (x, y) in [(x, y), (-5, -5), sim.map.castles[0], sim.map.castles[1]] {
        assert_eq!(sim.can_place(0, id, x, y, 0), Reason::NotResearched);
        let order = |sim: &mut Sim| sim.command(0, command::BUILD, id, x, y, 0);
        assert_untouched(&mut sim, order, Reason::NotResearched);
    }
    grant(&mut sim, 0, &[Advance::Smithcraft]);
    assert_eq!(sim.can_place(0, id, x, y, 0), Reason::NotEnoughGoods);
    sim.players[0].goods = [200; 5];
    assert_eq!(sim.command(0, command::BUILD, id, x, y, 0), Reason::Ok);
    let (x, y) = sim.find_place(1, Kind::Smithy).expect("place");
    assert_eq!(sim.can_place(1, id, x, y, 0), Reason::NotResearched);
    // Nothing else is locked.
    for &kind in Kind::ALL.iter().filter(|kind| **kind != Kind::Smithy) {
        let answer = sim.can_place(1, kind.id(), x, y, 0);
        assert_ne!(answer, Reason::NotResearched, "{kind:?}");
    }
}

#[test]
fn a_smithy_that_stands_already_works_on() {
    let mut sim = quiet();
    sim.players[0].goods = [100; 5];
    put(&mut sim, 0, Kind::Smithy);
    run(&mut sim, 1500);
    assert!(sim.players[0].goods[2] < 100, "no iron was used");
}

#[test]
fn orders_of_later_steps_are_locked_until_their_advance() {
    let mut sim = ready();
    let orders = [
        (command::PRESET, Advance::MarketOrder),
        (command::STAPLE, Advance::Staple),
        (command::CART, Advance::EscortRight),
        (command::EXCHANGE, Advance::Exchange),
        (command::HIRE, Advance::HiredTroops),
        (command::MARKET_DAY, Advance::MarketDay),
        (command::DROP_GATE, Advance::Portcullis),
        (command::BUILD_MOAT, Advance::Moat),
        (command::BUILD_OUTWALL, Advance::Outwall),
        (command::BUILD_HOARDING, Advance::Hoardings),
        (command::GARRISON, Advance::Keep),
        (command::BUILD_OUTWORK, Advance::Outwork),
        (command::BUILD_CAMP, Advance::FieldCamp),
    ];
    let numbers: Vec<i32> = orders.iter().map(|(kind, _)| *kind).collect();
    assert_eq!(command::RESEARCH, FIRST_ORDER - 1);
    assert_eq!(numbers, (FIRST_ORDER..=LAST_ORDER).collect::<Vec<i32>>());
    for (kind, advance) in orders {
        let order = |sim: &mut Sim| sim.command(0, kind, 1, 1, 1, 1);
        assert_untouched(&mut sim, order, Reason::NotResearched);
        // The other house does not help.
        grant(&mut sim, 1, &[advance]);
        assert_untouched(&mut sim, order, Reason::NotResearched);
        grant(&mut sim, 0, &[advance]);
        assert_ne!(sim.command(0, kind, 1, 1, 1, 1), Reason::NotResearched);
    }
}

#[test]
fn nobody_studies_after_the_end() {
    let mut sim = ready();
    sim.command(1, command::SURRENDER, 0, 0, 0, 0);
    let answer = study(&mut sim, 0, Advance::MarketOrder);
    assert_eq!(answer, Reason::MatchOver);
    assert_eq!(
        sim.can_research(0, Advance::MarketOrder.id()),
        Reason::MatchOver
    );
}

// ---- For the display ----

#[test]
fn the_definitions_name_every_advance_and_the_scriptorium() {
    let words = research_definition_words();
    // Version, advances, their words, first new kind, new kinds, their words, scribes.
    assert_eq!(words[..7], [1, 21, 5, 22, 1, 13, 2]);
    let (advances, kinds) = words[7..].split_at(21 * 5);
    assert_eq!(advances[..5], [0, 1, -1, 40, 600]);
    assert_eq!(
        advances[2 * 5..4 * 5],
        [0, 3, 3, 110, 1200, 0, 3, 2, 110, 1200]
    );
    assert_eq!(advances[20 * 5..], [2, 5, 19, 200, 1800]);
    assert_eq!(kinds, [2, 40, 30, 0, 0, 0, 200, 2, 450, 0, 0, -1, 0]);
}

#[test]
fn the_display_learns_of_the_other_house_only_after_the_end() {
    let mut sim = ready();
    grant(&mut sim, 1, &[Advance::MasonsLodge]);
    grant(&mut sim, 0, &[Advance::MarketOrder, Advance::Smithcraft]);
    study(&mut sim, 0, Advance::Staple);
    let words = sim.research_words();
    assert_eq!(words.len(), 6 + 21);
    let known = 1 | 1 << 14;
    let project = Advance::Staple.id();
    assert_eq!(words[..6], [known, project, 1800, 0, 1, -1]);
    for (id, &word) in words[6..].iter().enumerate() {
        assert_eq!(word, sim.can_research(0, id as i32).id(), "{id}");
    }
    while left(&sim, 0) == 1800 {
        sim.tick();
    }
    let words = sim.research_words();
    assert!(words[2] < 1800 && (1..=2).contains(&words[3]));
    sim.command(1, command::SURRENDER, 0, 0, 0, 0);
    assert_eq!(sim.research_words()[5], 1 << 7);
}
