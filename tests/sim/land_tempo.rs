//! Time for drawing a land and for a step on the large one.
//! Only meaningful in release: `cargo test --release --test land_tempo -- --nocapture`

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Troop, command};
use auenzwist_sim::map::{Land, Map};
use auenzwist_sim::math::{Point, UNIT};
use std::sync::{Mutex, MutexGuard, PoisonError};

/// The clock is only used to measure, never inside the simulation.
#[allow(
    clippy::disallowed_types,
    reason = "measures the simulation from outside"
)]
type Clock = std::time::Instant;

/// Side by side the measurements would slow each other down.
static ALONE: Mutex<()> = Mutex::new(());

fn alone() -> MutexGuard<'static, ()> {
    ALONE.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Lands that throw away the most drafts of thousands, and one that once took 3 s.
const SLOW: [u32; 4] = [1_261_955_448, 618_841_057, 1_170_531_749, 2_561_629_420];

#[test]
fn a_large_land_is_drawn_in_less_than_3_s() {
    let _alone = alone();
    for seats in 2..=4 {
        let land = Land::new(Land::LARGE, seats).expect("possible land");
        let mut worst = 0;
        for seed in (0..12).chain(SLOW) {
            let start = Clock::now();
            std::hint::black_box(Map::draw(seed, land));
            worst = worst.max(start.elapsed().as_millis());
        }
        println!("{seats} seats: worst {worst} ms");
        if !cfg!(debug_assertions) {
            assert!(worst < 3000, "{seats} seats: {worst} ms");
        }
    }
}

/// 444 soldiers on their way to the other castle and in battle.
fn check_steps(size: i32, average_limit: u128, limit: u128) {
    let _alone = alone();
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, 7, None);
    for turn in 0..22 {
        for owner in 0..2 {
            let castle = sim.castle(owner).expect("castle").center();
            let goal = sim.castle(1 - owner).expect("castle").center();
            let place = Point::new(castle.x, castle.y + 7 * UNIT);
            let id = sim.spawn_squad(owner, Troop::ALL[turn % 3], place);
            let y = goal.y + 7 * UNIT;
            sim.command(owner as i32, command::MOVE, id, goal.x, y, 0);
        }
    }
    assert!(sim.soldiers.len() > 400);
    let mut times = Vec::new();
    for _ in 0..1500 {
        let start = Clock::now();
        sim.tick();
        std::hint::black_box(sim.snapshot());
        times.push(start.elapsed().as_micros());
    }
    let average = times.iter().sum::<u128>() / times.len() as u128;
    times.sort_unstable();
    let nearly_all = times[times.len() * 99 / 100];
    let worst = times[times.len() - 1];
    println!("{size}: average {average} us, 99 % {nearly_all} us, worst {worst} us");
    if !cfg!(debug_assertions) {
        assert!(average < average_limit, "{average} us");
        assert!(nearly_all < limit, "{nearly_all} us");
    }
}

#[test]
fn a_step_on_the_small_land_takes_less_than_5_ms() {
    check_steps(Land::SMALL, 5000, 5000);
}

/// A new field of ways costs seven times as much as on the first land. A step has 100 ms.
#[test]
fn a_step_on_the_large_land_leaves_room_for_slow_machines() {
    check_steps(Land::LARGE, 5000, 20_000);
}
