//! The lowest level promises time to build: no house may come sooner there than the computer
//! without a house, `docs/research/Task_16-opponent-war.md`, section 15, A7.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, MINUTE, Troop};
use auenzwist_sim::houses::{House, Houses};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU32, Ordering};

/// Nobody does anything for player 0. Without a house if there is none.
fn idle(seed: u32, foe: Option<House>) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let Some(foe) = foe else {
        return Sim::on(land, seed, Some(Difficulty::Easy));
    };
    let own = House::ALL.iter().find(|&&house| house != foe);
    let houses = Houses::new(*own.expect("another"), foe).expect("two houses");
    Sim::with_houses(land, seed, Difficulty::Easy, houses)
}

/// First departure of an army that is ready from the start, on level grass.
fn departure(foe: Option<House>) -> i32 {
    let mut sim = idle(7, foe);
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    let home = sim.castle(1).expect("castle").center();
    let place = Point::new(home.x, home.y + 5 * UNIT);
    for _ in 0..3 {
        sim.spawn_squad(1, Troop::Spearman, place);
    }
    let mut was_announced = false;
    loop {
        assert!(sim.tick < 15 * MINUTE, "{foe:?}: no feud");
        sim.tick();
        sim.events.clear();
        let is_announced = sim.opponent.as_ref().expect("computer").feud.is_some();
        if was_announced && !is_announced {
            return sim.tick;
        }
        was_announced = is_announced;
    }
}

#[test]
fn no_house_attacks_sooner_than_the_computer_without_one() {
    let usual = departure(None);
    for &house in House::ALL {
        let own = departure(Some(house));
        assert!(own >= usual, "{house:?}: tick {own} instead of {usual}");
    }
}

/// When the castle of somebody who does nothing falls.
fn fall(seed: u32, foe: Option<House>) -> i32 {
    let mut sim = idle(seed, foe);
    while sim.winner.is_none() {
        sim.tick();
        sim.events.clear();
    }
    assert_eq!(sim.winner, Some(1), "seed {seed}, {foe:?}");
    sim.tick
}

/// Sturmhut is the opponent whom the start page proposes.
#[test]
fn an_idle_castle_does_not_fall_sooner_to_sturmhut() {
    const SEEDS: u32 = 40;
    let next = AtomicU32::new(1);
    let falls = Mutex::new(Vec::new());
    std::thread::scope(|scope| {
        for _ in 0..8 {
            scope.spawn(|| {
                loop {
                    let seed = next.fetch_add(1, Ordering::Relaxed);
                    if seed > SEEDS {
                        return;
                    }
                    let pair = [None, Some(House::Sturmhut)].map(|foe| fall(seed, foe));
                    falls.lock().expect("no panic").push((seed, pair));
                }
            });
        }
    });
    let mut falls = falls.into_inner().expect("no panic");
    falls.sort_unstable();
    println!("ticks without a house, with Sturmhut: {falls:?}");
    let sum = |side: usize| falls.iter().map(|(_, pair)| pair[side]).sum::<i32>();
    let [usual, own] = [sum(0), sum(1)].map(|sum| sum / SEEDS as i32);
    assert!(own >= usual, "after {own} instead of {usual} ticks");
}
