//! The computer builds its town, natively, as a reference for `sim.wasm`:
//! `tests/support/native-town.ts` starts this file and lets the browsers go on from the same
//! saves.
#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, MINUTE};
use auenzwist_sim::map::Land;
use builder::{Builder, STYLES};

const STEP: i32 = 10;

/// `cargo test --test town_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints four towns"]
fn print_towns() {
    let mut towns = Vec::new();
    for size in [Land::SMALL, Land::LARGE] {
        for minute in [0, 10] {
            towns.push(print_town(size, minute));
        }
    }
    println!("towns [{}]", towns.join(","));
}

/// The scene is worth nothing if the computer has nothing to decide.
#[test]
fn it_decides_in_both_lands() {
    for size in [Land::SMALL, Land::LARGE] {
        let (_, sums) = go_on(&mut begin(size, 0));
        let goals = sums.iter().map(|sum| sum.last().expect("goal"));
        let goals: std::collections::BTreeSet<&i32> = goals.collect();
        assert!(goals.len() >= 6, "{size}: {goals:?}");
    }
}

/// Up to this minute against a player who builds, then nobody commands any more.
fn begin(size: i32, minute: i32) -> Sim {
    let player = Builder {
        knights: true,
        refills: true,
        peace: true,
        style: STYLES[0],
    };
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, 7, Some(Difficulty::Hard));
    while sim.tick < minute * MINUTE {
        player.think(&mut sim);
        sim.tick();
        sim.events.clear();
    }
    sim
}

/// Save and, every 10 steps, the checksums, the plan and the kind of the goal.
fn go_on(sim: &mut Sim) -> (Vec<i32>, Vec<Vec<i32>>) {
    let save = sim.save();
    let mut sums = Vec::new();
    for tick in 1..=4 * MINUTE {
        sim.tick();
        sim.events.clear();
        if tick % STEP == 0 {
            let mut sum = sim.checksums().words().to_vec();
            let plan = sim.town_plan_words();
            sum.extend(&plan);
            sum.push(plan[9]);
            sums.push(sum);
        }
    }
    (save, sums)
}

fn print_town(size: i32, minute: i32) -> String {
    let (save, sums) = go_on(&mut begin(size, minute));
    format!("{{\"size\":{size},\"minute\":{minute},\"save\":{save:?},\"sums\":{sums:?}}}")
}
