//! Time for one step of a siege of 800 men with a dozen devices, fire and bees. Only
//! meaningful in release: `cargo test --release --test siege_performance -- --nocapture`

#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Kind, Troop, command};
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use walls::{level, order, piece_at, ring, run, send, squad};

/// The clock is only used to measure, never inside the simulation.
#[allow(
    clippy::disallowed_types,
    reason = "measures the simulation from outside"
)]
type Clock = std::time::Instant;

/// Mean and slowest but one percent in microseconds.
fn siege(size: i32, has_gear: bool) -> (u128, u128) {
    let mut sim = level(size);
    let (x, y) = (size / 2, size / 2);
    ring(&mut sim, 0, (x, y), 14, WallPart::Wall);
    let mut turn = 0;
    while sim.soldiers.len() < 800 {
        let (column, row) = (turn % 8, turn / 8);
        let kind = Troop::EVERY[turn as usize % 6];
        let own = if row == 0 { Troop::Spearman } else { kind };
        let place = (x - 12 + column * 3, y + 10 - row * 3);
        let id = squad(&mut sim, 0, own, place);
        if row == 0 {
            send(&mut sim, 0, id, (x - 11 + column * 3, y + 14));
        }
        squad(&mut sim, 1, kind, (x - 12 + column * 3, y + 24 + row * 3));
        turn += 1;
    }
    run(&mut sim, 150);
    let house = sim.add_building(0, Kind::House, x, y, 0, true);
    let foes = sim.squads.iter().filter(|squad| squad.owner == 1);
    let foes: Vec<i32> = foes.map(|squad| squad.id).collect();
    if has_gear {
        for (at, &foe) in foes.iter().take(12).enumerate() {
            let goal = piece_at(&sim, (x - 11 + 2 * at as i32, y + 14));
            let kind = GearKind::ALL[at % 4];
            let place = sim.squad(foe).expect("a squad").anchor;
            let id = sim.put_gear(1, kind, place, foe, goal);
            siege::use_gear(&mut sim, 1, id, goal);
        }
    }
    for &foe in &foes[12..] {
        order(&mut sim, 1, command::ATTACK_BUILDING, [foe, house, 0]);
    }
    let men = sim.soldiers.len();
    let (mut most, mut fires) = (0, 0);
    let mut times = Vec::new();
    for step in 0..600 {
        if has_gear && step % 40 == 0 {
            sim.light(siege::center((x - 12 + step / 40 * 2, y + 18)));
        }
        let start = Clock::now();
        sim.tick();
        std::hint::black_box(sim.snapshot());
        std::hint::black_box(sim.war_words());
        std::hint::black_box(sim.wall_words());
        std::hint::black_box(sim.siege_words());
        times.push(start.elapsed().as_micros());
        most = most.max(sim.walls.craft.gear.len());
        fires = fires.max(sim.walls.craft.fires.len());
    }
    assert!(!has_gear || (most == 12 && fires > 3), "{most}, {fires}");
    assert!(sim.soldiers.len() < men, "nobody fought");
    times.sort_unstable();
    (times.iter().sum::<u128>() / 600, times[594])
}

#[test]
fn a_siege_of_800_men_with_gear_stays_within_its_time() {
    for size in [96, 128, 256] {
        for has_gear in [false, true] {
            let (mean, slow) = siege(size, has_gear);
            println!("{size}, gear {has_gear}: mean {mean} us, 99 % below {slow} us");
            if !cfg!(debug_assertions) {
                assert!(mean < 8_000, "{mean} us");
            }
        }
    }
}
