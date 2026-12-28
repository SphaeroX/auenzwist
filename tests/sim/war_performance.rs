//! Time for one step of a battle of 800 men. Only meaningful in release:
//! `cargo test --release --test war_performance -- --nocapture`

mod common;

use auenzwist_sim::data::{Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use common::{meadow, quiet};

/// The clock is only used to measure, never inside the simulation.
#[allow(
    clippy::disallowed_types,
    reason = "measures the simulation from outside"
)]
type Clock = std::time::Instant;

/// Mean and slowest but one percent in microseconds.
fn battle(kinds: &[Troop]) -> (u128, u128) {
    let mut sim = quiet(7);
    let middle = meadow(&sim);
    let mut squads = Vec::new();
    let mut turn = 0;
    while sim.soldiers.len() < 800 {
        let row = turn % 7 - 3;
        for (owner, side) in [(0, -1), (1, 1)] {
            let place = Point::new(middle.x + side * 6 * UNIT, middle.y + row * 2 * UNIT);
            let kind = kinds[turn as usize % kinds.len()];
            squads.push((owner, sim.spawn_squad(owner, kind, place)));
        }
        turn += 1;
    }
    for (owner, id) in squads {
        sim.command(owner as i32, command::MOVE, id, middle.x, middle.y, 0);
    }
    let mut times: Vec<u128> = (0..300)
        .map(|_| {
            let start = Clock::now();
            sim.tick();
            std::hint::black_box(sim.snapshot());
            std::hint::black_box(sim.war_words());
            start.elapsed().as_micros()
        })
        .collect();
    assert!(sim.soldiers.len() < 700, "nobody fought");
    times.sort_unstable();
    (times.iter().sum::<u128>() / 300, times[297])
}

#[test]
fn a_battle_of_800_men_stays_within_its_time() {
    for kinds in [Troop::ALL, Troop::EVERY] {
        let (mean, slow) = battle(kinds);
        println!(
            "{} kinds: mean {mean} us, 99 % below {slow} us",
            kinds.len()
        );
        if !cfg!(debug_assertions) {
            assert!(mean < 8_000, "{mean} us");
        }
    }
}
