//! Commands with a target step: what counts is the step, the player and the number.

mod common;

use auenzwist_sim::data::{Difficulty, Kind, Reason, command};
use auenzwist_sim::{Receipt, Sim, TimedCommand};
use common::run;

fn at(tick: i32, player: i32, kind: i32, operands: [i32; 4]) -> TimedCommand {
    TimedCommand {
        tick,
        player,
        kind,
        operands,
    }
}

/// Commands of both players that all have an effect, with their numbers.
fn orders(sim: &mut Sim) -> Vec<(TimedCommand, i32)> {
    let mut orders = Vec::new();
    for player in 0..2 {
        let side = player as i32;
        for (number, kind) in [Kind::House, Kind::Woodcutter, Kind::Garden]
            .into_iter()
            .enumerate()
        {
            let (x, y) = sim.find_place(player, kind).expect("place");
            let build = at(20, side, command::BUILD, [kind.id(), x, y, 0]);
            orders.push((build, number as i32));
        }
        let castle = sim.castle(player).expect("castle").id;
        let priority = at(50 + side, side, command::SET_PRIORITY, [castle, 1, 0, 0]);
        orders.push((priority, 3));
    }
    orders
}

fn sum_after(order: &[(TimedCommand, i32)]) -> u32 {
    let mut sim = Sim::without_opponent(3);
    for &(command, number) in order {
        let receipt = sim.schedule(command, number);
        assert!(matches!(receipt, Receipt::Accepted | Receipt::Waiting));
    }
    run(&mut sim, 300);
    sim.checksum()
}

#[test]
fn arrival_does_not_matter() {
    let orders = orders(&mut Sim::without_opponent(3));
    let expected = sum_after(&orders);
    assert_ne!(expected, sum_after(&[]));
    assert_ne!(expected, sum_after(&orders[1..]));
    for shift in 0..orders.len() {
        let mut other = orders.clone();
        other.rotate_left(shift);
        assert_eq!(sum_after(&other), expected, "shifted by {shift}");
        other.reverse();
        assert_eq!(sum_after(&other), expected, "reversed, shifted by {shift}");
        // Some of them arrive twice.
        other.extend_from_within(..shift);
        assert_eq!(sum_after(&other), expected, "{shift} doubled");
    }
}

#[test]
fn a_command_works_like_a_direct_one_at_its_step() {
    let orders = orders(&mut Sim::without_opponent(3));
    let mut sim = Sim::without_opponent(3);
    for step in 0..300 {
        for (order, _) in orders.iter().filter(|(order, _)| order.tick == step) {
            let [a, b, c, d] = order.operands;
            sim.command(order.player, order.kind, a, b, c, d);
        }
        sim.tick();
    }
    assert_eq!(sim.checksum(), sum_after(&orders));
}

#[test]
fn waiting_commands_are_no_part_of_the_checksum() {
    let mut sim = Sim::without_opponent(3);
    let before = sim.checksums();
    let castle = sim.castle(0).expect("castle").id;
    let order = at(9, 0, command::SET_PRIORITY, [castle, 1, 0, 0]);
    assert_eq!(sim.schedule(order, 0), Receipt::Accepted);
    assert_eq!(sim.checksums(), before);
    run(&mut sim, 9);
    let is_set = |sim: &Sim| sim.castle(0).expect("castle").priority;
    assert!(!is_set(&sim), "too early");
    sim.tick();
    assert!(is_set(&sim));
    assert_eq!(sim.log(), [order]);
}

#[test]
fn receipts_name_what_is_wrong() {
    let mut sim = Sim::without_opponent(3);
    run(&mut sim, 100);
    let castle = sim.castle(0).expect("castle").id;
    let order = |tick, player| at(tick, player, command::SET_PRIORITY, [castle, 1, 0, 0]);
    let before = sim.save();
    assert_eq!(sim.schedule(order(99, 0), 0), Receipt::TooLate);
    assert_eq!(sim.schedule(order(-1, 0), 0), Receipt::TooLate);
    assert_eq!(sim.schedule(order(i32::MIN, 0), 0), Receipt::TooLate);
    assert_eq!(sim.schedule(order(3101, 0), 0), Receipt::TooFarAhead);
    assert_eq!(sim.schedule(order(i32::MAX, 0), 0), Receipt::TooFarAhead);
    for player in [-1, 2, i32::MAX, i32::MIN] {
        assert_eq!(sim.schedule(order(100, player), 0), Receipt::Unknown);
    }
    assert_eq!(sim.schedule(order(100, 0), -1), Receipt::Unknown);
    assert_eq!(sim.save(), before, "a refused command changes nothing");

    assert_eq!(sim.schedule(order(3100, 0), 0), Receipt::Accepted);
    assert_eq!(sim.schedule(order(100, 0), 0), Receipt::Accepted);
    let before = sim.save();
    assert_eq!(sim.schedule(order(100, 0), 0), Receipt::Waiting);
    let other = at(100, 0, command::SET_PRIORITY, [castle, 0, 0, 0]);
    assert_eq!(sim.schedule(other, 0), Receipt::Conflict);
    assert_eq!(sim.save(), before);
    let ids = [
        Receipt::Accepted,
        Receipt::Waiting,
        Receipt::TooLate,
        Receipt::Conflict,
        Receipt::TooFarAhead,
        Receipt::Unknown,
    ]
    .map(Receipt::id);
    assert_eq!(ids, [0, 1, 2, 3, 4, 5]);
}

#[test]
fn a_repeated_command_after_its_step_changes_nothing() {
    let mut sim = Sim::without_opponent(3);
    let castle = sim.castle(0).expect("castle").id;
    let order = at(5, 0, command::SET_PRIORITY, [castle, 1, 0, 0]);
    sim.schedule(order, 0);
    run(&mut sim, 6);
    let before = sim.save();
    assert_eq!(sim.schedule(order, 0), Receipt::TooLate);
    assert_eq!(sim.save(), before);
}

#[test]
fn surrender_ends_in_the_same_step_both_ways() {
    let mut direct = Sim::without_opponent(3);
    run(&mut direct, 40);
    direct.command(1, command::SURRENDER, 0, 0, 0, 0);
    run(&mut direct, 5);

    let mut queued = Sim::without_opponent(3);
    queued.schedule(at(40, 1, command::SURRENDER, [0; 4]), 0);
    let castle = queued.castle(0).expect("castle").id;
    // Comes after the surrender and is too late.
    queued.schedule(at(40, 1, command::SET_PRIORITY, [castle, 1, 0, 0]), 1);
    run(&mut queued, 45);
    assert_eq!((queued.tick, queued.winner), (40, Some(0)));
    assert_eq!(queued.checksums(), direct.checksums());
    assert_eq!(queued.log(), direct.log());
}

#[test]
fn only_accepted_commands_from_outside_are_recorded() {
    let mut sim = Sim::new(5, Difficulty::Hard);
    let castle = sim.castle(0).expect("castle").id;
    run(&mut sim, 3);
    assert_eq!(
        sim.command(0, command::DEMOLISH, castle, 0, 0, 0),
        Reason::CannotDemolish
    );
    assert_eq!(sim.command(0, 99, 1, 2, 3, 4), Reason::UnknownTarget);
    assert_eq!(
        sim.command(0, command::SET_PRIORITY, castle, 1, 7, 8),
        Reason::Ok
    );
    // By now the computer player has built.
    run(&mut sim, 1000);
    assert!(sim.buildings.len() > 3);
    let expected = at(3, 0, command::SET_PRIORITY, [castle, 1, 7, 8]);
    assert_eq!(sim.log(), [expected]);
}
