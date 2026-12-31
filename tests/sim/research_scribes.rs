//! Who writes in the scriptorium and how fast: `docs/research/Task_18-research.md`, section 2.

#[path = "common/research.rs"]
mod common;

use auenzwist_sim::data::{EventKind, Kind, Reason, SECOND, Stall, Troop, command};
use auenzwist_sim::research::Advance;
use auenzwist_sim::{Sim, Task};
use common::{coins, left, put, quiet, run, running, study};

/// Steps without a scribe until somebody tells.
const HALTED: i32 = 30 * SECOND;

fn scribes(sim: &Sim, desk: i32) -> usize {
    let at_work = |task: Task| matches!(task, Task::Working(_));
    let own = sim.workers.iter().filter(|w| w.building == desk);
    own.filter(|w| !w.leaving && at_work(w.task)).count()
}

/// A desk with so many scribes in their places and nothing to do yet.
fn staffed(people: i32) -> (Sim, i32) {
    let mut sim = quiet();
    let player = &mut sim.players[0];
    (player.goods, player.residents) = ([150; 5], people);
    let desk = put(&mut sim, 0, Kind::Scriptorium);
    for _ in 0..600 {
        if scribes(&sim, desk) == people as usize {
            return (sim, desk);
        }
        sim.tick();
    }
    panic!("nobody came");
}

/// Steps until the running project is done, and how often that was told.
fn finish(sim: &mut Sim) -> i32 {
    let begin = sim.tick;
    while running(sim, 0).is_some() {
        sim.tick();
        assert!(sim.tick < begin + 10_000, "it never ends");
    }
    sim.tick - begin
}

fn told(sim: &Sim, kind: EventKind) -> Vec<i32> {
    let events = sim.events.iter().filter(|e| e.kind == kind && e.owner == 0);
    events.map(|event| event.value).collect()
}

#[test]
fn two_scribes_need_exactly_the_time_of_the_table() {
    let (mut sim, _) = staffed(2);
    let before = coins(&sim, 0);
    assert_eq!(study(&mut sim, 0, Advance::MarketOrder), Reason::Ok);
    assert_eq!(coins(&sim, 0), before - 40);
    assert_eq!(finish(&mut sim), 600);
    assert!(sim.has(0, Advance::MarketOrder));
    let done = told(&sim, EventKind::ResearchDone);
    assert_eq!(done, [Advance::MarketOrder.id()]);
    assert!(told(&sim, EventKind::ResearchHalted).is_empty());
}

#[test]
fn a_single_scribe_needs_twice_as_long() {
    let (mut sim, desk) = staffed(1);
    study(&mut sim, 0, Advance::MarketOrder);
    let begin = sim.tick;
    let mut steps = 0;
    // A second one may move in later, he is sent away again.
    while running(&sim, 0).is_some() {
        sim.players[0].residents = 1;
        sim.tick();
        assert!(scribes(&sim, desk) <= 1);
        steps += 1;
    }
    assert_eq!((steps, sim.tick - begin), (1200, 1200));
}

#[test]
fn without_a_desk_the_work_rests_and_a_new_one_goes_on_with_it() {
    let (mut sim, desk) = staffed(2);
    study(&mut sim, 0, Advance::MarketOrder);
    run(&mut sim, 300);
    assert_eq!(left(&sim, 0), 600);
    assert_eq!(sim.command(0, command::DEMOLISH, desk, 0, 0, 0), Reason::Ok);
    run(&mut sim, 200);
    assert_eq!(left(&sim, 0), 600);
    let next = put(&mut sim, 0, Kind::Scriptorium);
    // Whoever is on his way does not write. Each scribe counts for himself, so the sum of their
    // steps is what was missing.
    let mut written = 0;
    while running(&sim, 0).is_some() {
        assert_eq!(left(&sim, 0), 600 - written);
        sim.tick();
        written += scribes(&sim, next) as i32;
    }
    assert!((600..=601).contains(&written), "{written}");
}

#[test]
fn what_is_known_stays_known_without_a_desk() {
    let (mut sim, desk) = staffed(2);
    study(&mut sim, 0, Advance::Smithcraft);
    finish(&mut sim);
    sim.command(0, command::DEMOLISH, desk, 0, 0, 0);
    run(&mut sim, 50);
    assert!(sim.has(0, Advance::Smithcraft));
    let (x, y) = sim.find_place(0, Kind::Smithy).expect("place");
    assert_eq!(sim.can_place(0, Kind::Smithy.id(), x, y, 0), Reason::Ok);
}

#[test]
fn an_empty_desk_is_told_once_until_somebody_writes_again() {
    let (mut sim, _) = staffed(2);
    study(&mut sim, 0, Advance::MarketOrder);
    run(&mut sim, 20);
    let rest = left(&sim, 0);
    let idle = |sim: &mut Sim, ticks: i32| {
        for _ in 0..ticks {
            sim.players[0].residents = 0;
            sim.workers.clear();
            sim.tick();
        }
    };
    idle(&mut sim, HALTED - 1);
    assert!(told(&sim, EventKind::ResearchHalted).is_empty());
    idle(&mut sim, 1);
    let halted = [Advance::MarketOrder.id()];
    assert_eq!(told(&sim, EventKind::ResearchHalted), halted);
    idle(&mut sim, 2 * HALTED);
    assert_eq!(told(&sim, EventKind::ResearchHalted), halted);
    assert_eq!(left(&sim, 0), rest);

    sim.players[0].residents = 2;
    while left(&sim, 0) == rest {
        sim.tick();
    }
    idle(&mut sim, HALTED);
    assert_eq!(
        told(&sim, EventKind::ResearchHalted),
        [halted, halted].concat()
    );
}

/// All hands are busy in places with priority, as from the tenth minute on.
fn busy_town() -> (Sim, i32) {
    let mut sim = quiet();
    sim.players[0].residents = 6;
    sim.players[0].goods = [100, 100, 0, 60, 100];
    for _ in 0..3 {
        let id = put(&mut sim, 0, Kind::Fisher);
        sim.command(0, command::SET_PRIORITY, id, 1, 0, 0);
    }
    let desk = put(&mut sim, 0, Kind::Scriptorium);
    run(&mut sim, 20);
    (sim, desk)
}

fn staff(sim: &Sim, building: i32) -> usize {
    let own = sim.workers.iter().filter(|w| w.building == building);
    own.filter(|w| !w.leaving).count()
}

#[test]
fn scribes_come_before_everything_but_building_sites_while_they_are_needed() {
    let (mut sim, desk) = busy_town();
    assert_eq!(staff(&sim, desk), 0, "nothing to write");
    study(&mut sim, 0, Advance::MarketOrder);
    run(&mut sim, SECOND);
    assert_eq!(staff(&sim, desk), 2);

    // With hands for two places a site and the desk get them.
    sim.players[0].residents = 4;
    let (x, y) = sim.find_place(0, Kind::House).expect("place");
    sim.command(0, command::BUILD, Kind::House.id(), x, y, 0);
    let site = sim.buildings.last().expect("site").id;
    run(&mut sim, SECOND);
    assert_eq!((staff(&sim, site), staff(&sim, desk)), (2, 2));
    sim.players[0].residents = 2;
    run(&mut sim, SECOND);
    assert_eq!((staff(&sim, site), staff(&sim, desk)), (2, 0));
}

#[test]
fn idle_scribes_come_last_and_can_be_called_to_arms() {
    let (mut sim, desk) = busy_town();
    // Nobody misses them, so nothing is wrong with an empty desk either.
    assert_eq!(sim.missing_workers(0), 0);
    let stall = |sim: &Sim| sim.building(desk).expect("desk").stall;
    assert_eq!(stall(&sim), Stall::None);
    study(&mut sim, 0, Advance::MarketOrder);
    sim.players[0].residents = 0;
    run(&mut sim, SECOND);
    assert_eq!(stall(&sim), Stall::NoWorkers);

    for is_studying in [false, true] {
        let (mut sim, desk) = staffed(2);
        let barracks = put(&mut sim, 0, Kind::Barracks);
        sim.players[0].residents = 12;
        run(&mut sim, SECOND);
        assert_eq!(staff(&sim, desk), 2);
        if is_studying {
            study(&mut sim, 0, Advance::MarketOrder);
        }
        let men = Troop::Spearman.id();
        let answer = sim.command(0, command::TRAIN, barracks, men, 0, 0);
        let expected = if is_studying {
            Reason::NotEnoughResidents
        } else {
            Reason::Ok
        };
        assert_eq!(answer, expected);
    }
}

#[test]
fn a_second_desk_brings_nothing() {
    let (mut sim, desk) = staffed(2);
    let second = put(&mut sim, 0, Kind::Scriptorium);
    sim.players[0].residents = 12;
    run(&mut sim, 200);
    assert_eq!((scribes(&sim, desk), scribes(&sim, second)), (2, 2));
    study(&mut sim, 0, Advance::MarketOrder);
    assert_eq!(finish(&mut sim), 600);

    // With few people only the first one gets scribes before all others.
    sim.players[0].residents = 4;
    let fisher = put(&mut sim, 0, Kind::Fisher);
    study(&mut sim, 0, Advance::Staple);
    for _ in 0..2 * SECOND {
        // Nobody else moves in.
        sim.players[0].residents = 4;
        sim.tick();
    }
    let people = [desk, fisher, second].map(|id| staff(&sim, id));
    assert_eq!(people, [2, 2, 0]);
}

#[test]
fn both_houses_study_for_themselves() {
    let mut sim = common::ready();
    assert_eq!(study(&mut sim, 0, Advance::MarketOrder), Reason::Ok);
    assert_eq!(study(&mut sim, 1, Advance::Smithcraft), Reason::Ok);
    while running(&sim, 0).is_some() || running(&sim, 1).is_some() {
        sim.tick();
    }
    let known = |player| -> Vec<Advance> {
        let all = Advance::ALL.iter().copied();
        all.filter(|&advance| sim.has(player, advance)).collect()
    };
    assert_eq!(known(0), [Advance::MarketOrder]);
    assert_eq!(known(1), [Advance::Smithcraft]);
}
