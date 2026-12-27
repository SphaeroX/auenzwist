//! What chains, market and rafts change for every way of playing against the computer, on the
//! same seeds. Only measures, checks nothing; `STYLES=plain,market` and `LEVELS=Hard` choose:
//! `PACING_SEEDS=2000-2120 cargo test --release --test trade_styles -- --ignored --nocapture wins`

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, MINUTE};
use auenzwist_sim::map::Land;
use builder::{Builder, STYLES};

/// Longer than any sensible match.
const LIMIT: i32 = 90 * MINUTE;

/// Winner and length in minutes.
fn play(seed: u32, difficulty: Difficulty, builder: Builder) -> (Option<usize>, i32) {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(difficulty));
    while sim.winner.is_none() && sim.tick < LIMIT {
        builder.think(&mut sim);
        sim.tick();
        sim.events.clear();
    }
    (sim.winner, sim.tick / MINUTE)
}

/// Victories and the median length.
fn play_all(seeds: std::ops::Range<u32>, level: Difficulty, builder: Builder) -> (usize, i32) {
    let results: Vec<_> = std::thread::scope(|scope| {
        let matches: Vec<_> = seeds
            .map(|seed| scope.spawn(move || play(seed, level, builder)))
            .collect();
        let results = matches.into_iter().map(|result| result.join());
        results.map(|result| result.expect("match")).collect()
    });
    let won = results.iter().filter(|(winner, _)| *winner == Some(0));
    let mut minutes: Vec<i32> = results.iter().map(|(_, minutes)| *minutes).collect();
    minutes.sort_unstable();
    (won.count(), minutes[minutes.len() / 2])
}

#[test]
#[ignore = "report"]
fn wins() {
    let chosen = |name: &str, one: &str| {
        std::env::var(name).map_or(true, |all| all.split(',').any(|part| part == one))
    };
    let range = std::env::var("PACING_SEEDS").unwrap_or_else(|_| "2000-2024".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse().expect("from")..to.parse().expect("to");
    for level in [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard] {
        for style in STYLES {
            if !chosen("LEVELS", &format!("{level:?}")) || !chosen("STYLES", style.name) {
                continue;
            }
            let ways = [
                ("builder", true, false),
                ("refilling", true, true),
                ("beginner", false, false),
            ];
            for (name, knights, refills) in ways {
                let builder = Builder {
                    knights,
                    refills,
                    peace: false,
                    style,
                };
                let (won, minutes) = play_all(seeds.clone(), level, builder);
                let all = seeds.len();
                println!(
                    "{level:?} {} {name}: {won}/{all}, {minutes} min",
                    style.name
                );
            }
        }
    }
}

/// The clock is only used to measure, never inside the simulation.
#[allow(
    clippy::disallowed_types,
    reason = "measures the simulation from outside"
)]
type Clock = std::time::Instant;

/// Mean and longest step of 20 minutes, alone: `trade_styles -- --ignored --nocapture steps`
#[test]
#[ignore = "report"]
fn steps() {
    for style in STYLES {
        let (mut sum, mut worst, mut count) = (0, 0, 0);
        for seed in 2000..2004 {
            let land = Land::new(Land::SMALL, 2).expect("possible land");
            let mut sim = Sim::on(land, seed, None);
            let builder = Builder {
                knights: true,
                refills: false,
                peace: true,
                style,
            };
            while sim.tick < 20 * MINUTE {
                builder.think(&mut sim);
                let start = Clock::now();
                sim.tick();
                let time = start.elapsed().as_micros();
                sim.events.clear();
                sum += time;
                worst = worst.max(time);
                count += 1;
            }
        }
        let mean = sum / count;
        println!("{}: {mean} us per step, at most {worst} us", style.name);
    }
}
