//! Only meaningful in release: `cargo test --release --test performance -- --nocapture`

mod common;

use auenzwist_sim::data::{Kind, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use common::{SEED, meadow, put, rich};

/// The clock is only used to measure, never inside the simulation.
#[allow(
    clippy::disallowed_types,
    reason = "measures the simulation from outside"
)]
type Clock = std::time::Instant;

#[test]
fn a_step_with_400_figures_takes_less_than_5_ms() {
    let mut sim = rich(SEED);
    let middle = meadow(&sim);
    for player in 0..2 {
        sim.players[player].residents = 60;
        for kind in [
            Kind::Woodcutter,
            Kind::Quarry,
            Kind::Fisher,
            Kind::Garden,
            Kind::IronMine,
        ] {
            put(&mut sim, player, kind);
        }
    }
    let mut squads = Vec::new();
    for turn in 0..22 {
        for (owner, side) in [(0, -1), (1, 1)] {
            let place = Point::new(middle.x + side * 5 * UNIT, middle.y);
            let id = sim.spawn_squad(owner, Troop::ALL[turn % 3], place);
            squads.push((owner, id));
        }
    }
    for (owner, id) in squads {
        sim.command(owner as i32, command::MOVE, id, middle.x, middle.y, 0);
    }
    let mut times = Vec::new();
    for step in 0..400 {
        let figures = sim.soldiers.len() + sim.workers.len();
        if step == 30 {
            assert!(figures >= 400, "{figures}");
        }
        let start = Clock::now();
        sim.tick();
        std::hint::black_box(sim.snapshot());
        times.push(start.elapsed().as_micros());
    }
    let average = times.iter().sum::<u128>() / times.len() as u128;
    let worst = times.iter().max().copied().unwrap_or(0);
    println!("average {average} us, worst {worst} us");
    if !cfg!(debug_assertions) {
        assert!(average < 5000, "{average} us");
        times.sort_unstable();
        let nearly_all = times[times.len() * 99 / 100];
        assert!(nearly_all < 5000, "{nearly_all} us");
    }
}
