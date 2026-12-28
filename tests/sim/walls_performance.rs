//! Time for one step of a siege of 800 men with a manned stone wall. Only meaningful in release:
//! `cargo test --release --test walls_performance -- --nocapture`

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Reason, Troop, command};
use auenzwist_sim::walls::WallPart;
use walls::{level, order, piece_at, ring, run, send, squad};

/// The clock is only used to measure, never inside the simulation.
#[allow(
    clippy::disallowed_types,
    reason = "measures the simulation from outside"
)]
type Clock = std::time::Instant;

/// Mean and slowest but one percent in microseconds.
fn siege(size: i32) -> (u128, u128) {
    let mut sim = level(size);
    let (x, y) = (size / 2, size / 2);
    ring(&mut sim, 0, (x, y), 14, WallPart::Wall);
    for east in [-7, 7] {
        sim.put_piece(0, x + east, y + 14, WallPart::Gate);
        sim.put_piece(0, x + 2 * east, y + 14, WallPart::Tower);
    }
    let mut turn = 0;
    while sim.soldiers.len() < 800 {
        let (column, row) = (turn % 8, turn / 8);
        let kind = Troop::EVERY[turn as usize % 6];
        let own = if row == 0 { Troop::Archer } else { kind };
        let id = squad(&mut sim, 0, own, (x - 12 + column * 3, y + 10 - row * 3));
        if row == 0 {
            let up = send(&mut sim, 0, id, (x - 11 + column * 3, y + 14));
            assert_eq!(up, Reason::Ok);
        }
        squad(&mut sim, 1, kind, (x - 12 + column * 3, y + 24 + row * 3));
        turn += 1;
    }
    run(&mut sim, 150);
    assert!(sim.walls.up.len() > 60, "{} men up", sim.walls.up.len());
    let targets = [-3, 0, 3].map(|east| piece_at(&sim, (x + east, y + 14)));
    let foes: Vec<i32> = sim
        .squads
        .iter()
        .filter(|s| s.owner == 1)
        .map(|s| s.id)
        .collect();
    for (at, id) in foes.into_iter().enumerate() {
        order(&mut sim, 1, command::ATTACK_WALL, [id, targets[at % 3], 0]);
    }
    let men = sim.soldiers.len();
    let mut times: Vec<u128> = (0..600)
        .map(|_| {
            let start = Clock::now();
            sim.tick();
            std::hint::black_box(sim.snapshot());
            std::hint::black_box(sim.war_words());
            std::hint::black_box(sim.wall_words());
            start.elapsed().as_micros()
        })
        .collect();
    assert!(sim.soldiers.len() + 60 < men, "nobody fought");
    println!("{size}: {} pieces fell", sim.walls.rubble.len());
    times.sort_unstable();
    (times.iter().sum::<u128>() / 600, times[594])
}

#[test]
fn a_siege_of_800_men_stays_within_its_time() {
    for size in [96, 128, 256] {
        let (mean, slow) = siege(size);
        println!("{size}: mean {mean} us, 99 % below {slow} us");
        if !cfg!(debug_assertions) {
            assert!(mean < 8_000, "{mean} us");
        }
    }
}
