//! Commands with a target step that arrive once the match is decided.

mod common;

use auenzwist_sim::data::{Difficulty, command};
use auenzwist_sim::{Receipt, Sim, TimedCommand};
use common::run;

#[test]
fn nothing_waits_for_a_step_that_never_comes() {
    let mut sim = Sim::without_opponent(3);
    run(&mut sim, 10);
    let castle = sim.castle(0).expect("castle").id;
    let order = |tick| TimedCommand {
        tick,
        player: 0,
        kind: command::SET_PRIORITY,
        operands: [castle, 1, 0, 0],
    };
    sim.command(0, command::SURRENDER, 0, 0, 0, 0);
    let before = sim.save();
    for tick in [10, 11, 5000] {
        assert_eq!(sim.schedule(order(tick), 0), Receipt::MatchOver);
    }
    // What is wrong in any case keeps its name.
    assert_eq!(sim.schedule(order(9), 0), Receipt::TooLate);
    assert_eq!(sim.schedule(order(10), -1), Receipt::Unknown);
    assert_eq!(sim.save(), before);
    assert_eq!(Receipt::MatchOver.id(), 6);

    // The same as its replay, word for word.
    let replay = Sim::replay(3, None, sim.log(), 100);
    assert_eq!(replay.save(), before);
}

#[test]
fn a_surrender_of_the_computer_match_closes_the_list_too() {
    let mut sim = Sim::new(3, Difficulty::Easy);
    let surrender = TimedCommand {
        tick: 5,
        player: 0,
        kind: command::SURRENDER,
        operands: [0; 4],
    };
    assert_eq!(sim.schedule(surrender, 0), Receipt::Accepted);
    run(&mut sim, 20);
    assert_eq!((sim.tick, sim.winner), (5, Some(1)));
    assert_eq!(sim.schedule(surrender, 1), Receipt::MatchOver);
}
