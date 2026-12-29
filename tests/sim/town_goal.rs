//! Does the computer have a growing, well supplied town after 15 minutes? What that means was
//! laid down before the first line of its new economy was written and is not to be softened:
//! `docs/research/Task_15-opponent-economy.md`, section 9.
//!
//! All 100 maps, by default the ones nobody looked at while tuning, on every size and level:
//! `cargo test --release --test town_goal -- --ignored --nocapture`
//! `TOWN_FROM=60000 TOWN_COUNT=20 TOWN_CASES=256M,128H` chooses others.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{COINS, Difficulty, FOOD, Kind, MINUTE, Stall, WOOD, mood};
use auenzwist_sim::map::Land;
use builder::{Builder, STYLES};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU32, Ordering};

const PEACEFUL: Builder = Builder {
    knights: true,
    refills: true,
    peace: true,
    style: STYLES[0],
};

struct Town {
    seed: u32,
    /// Conditions of the standard that it missed.
    missed: BTreeSet<&'static str>,
    ticks: i32,
    /// People, wood and coins at the end.
    end: [i32; 3],
}

fn land(size: i32) -> Land {
    if size == Land::FIRST.size() {
        Land::FIRST
    } else {
        Land::new(size, 2).expect("possible land")
    }
}

/// The player builds and trains but never attacks. Whatever ends earlier counts so far.
fn town(size: i32, seed: u32, difficulty: Difficulty) -> Town {
    let mut sim = Sim::on(land(size), seed, Some(difficulty));
    // People and fallen in minute 5, 10 and 15.
    let least = if difficulty == Difficulty::Easy {
        [22, 34, 34]
    } else {
        [30, 50, 56]
    };
    let mut missed = BTreeSet::new();
    let (mut present, mut places) = (0, 0);
    let mut sites = BTreeMap::new();
    let mut cut_off = BTreeMap::new();
    while sim.tick < 15 * MINUTE && sim.winner.is_none() {
        PEACEFUL.think(&mut sim);
        sim.tick();
        sim.events.clear();
        if sim.players[1].mood_flags & mood::HUNGRY != 0 {
            missed.insert("V1 hunger");
        }
        for building in sim.buildings.iter().filter(|b| b.owner == 1) {
            let (id, now) = (building.id, sim.tick);
            if !building.is_finished() {
                if now - *sites.entry(id).or_insert(now) > 3 * MINUTE {
                    missed.insert("V5 building site");
                }
            } else if building.stall == Stall::NoPath {
                if now - *cut_off.entry(id).or_insert(now) > 2 * MINUTE {
                    missed.insert("V5 no way");
                }
            } else {
                cut_off.remove(&id);
            }
        }
        if sim.tick % MINUTE != 0 {
            continue;
        }
        let minute = sim.tick / MINUTE;
        let people = sim.players[1].residents + sim.players[1].fallen;
        if minute % 5 == 0 && people < least[minute as usize / 5 - 1] {
            missed.insert("W1 people");
        }
        let (made, eaten) = sim.food_balance(1);
        if minute >= 3 {
            if made < eaten {
                missed.insert("V2 balance");
            }
            if sim.players[1].goods[FOOD] < eaten {
                missed.insert("V2 store");
            }
            if sim.players[1].mood < 60 {
                missed.insert("V3 mood");
            }
        }
        let finished = sim.buildings.iter().filter(|b| b.owner == 1);
        let finished: Vec<(i32, Kind)> = finished
            .filter(|b| b.is_finished())
            .map(|b| (b.id, b.kind))
            .collect();
        if minute >= 5 {
            for &(id, kind) in &finished {
                places += kind.data().workers;
                present += sim.workers.iter().filter(|w| w.building == id).count() as i32;
            }
        }
        if minute == 10 {
            let has = |kind: Kind| finished.iter().any(|(_, other)| *other == kind);
            let needed = [
                Kind::Woodcutter,
                Kind::Quarry,
                Kind::House,
                Kind::Barracks,
                Kind::Tavern,
            ];
            let food = [Kind::Fisher, Kind::Garden, Kind::Dairy];
            let dishes = food.into_iter().filter(|&kind| has(kind)).count();
            if !needed.into_iter().all(has) || dishes < 2 {
                missed.insert("V6 incomplete");
            }
        }
    }
    if present * 100 < places * 85 {
        missed.insert("V4 staff");
    }
    let owner = &sim.players[1];
    Town {
        seed,
        missed,
        ticks: sim.tick,
        end: [owner.residents, owner.goods[WOOD], owner.goods[COINS]],
    }
}

/// Plays all maps on all cores and prints what was missed. Result: how many passed.
fn count(size: i32, difficulty: Difficulty, seeds: std::ops::Range<u32>) -> usize {
    let next = AtomicU32::new(seeds.start);
    let towns = Mutex::new(Vec::new());
    let cores = std::thread::available_parallelism().map_or(4, |cores| cores.get());
    std::thread::scope(|scope| {
        for _ in 0..cores {
            scope.spawn(|| {
                loop {
                    let seed = next.fetch_add(1, Ordering::Relaxed);
                    if seed >= seeds.end {
                        return;
                    }
                    let town = town(size, seed, difficulty);
                    towns.lock().expect("no panic").push(town);
                }
            });
        }
    });
    let mut towns = towns.into_inner().expect("no panic");
    towns.sort_by_key(|town| town.seed);
    let passed = towns.iter().filter(|town| town.missed.is_empty()).count();
    let ended = towns.iter().filter(|town| town.ticks < 15 * MINUTE).count();
    let median = |part: usize| {
        let mut all: Vec<i32> = towns.iter().map(|town| town.end[part]).collect();
        all.sort_unstable();
        all[all.len() / 2]
    };
    println!(
        "{size} {difficulty:?}: {passed} of {}, {ended} ended earlier, at the end {} people, {} wood, {} coins",
        towns.len(),
        median(0),
        median(1),
        median(2)
    );
    for town in towns.iter().filter(|town| !town.missed.is_empty()) {
        println!("  {}: {:?}", town.seed, town.missed);
    }
    passed
}

/// The short form for every run: seeds from tuning, so it only guards what was reached.
#[test]
fn nine_of_ten_towns_grow_and_have_all_they_need() {
    assert!(count(128, Difficulty::Medium, 71_000..71_010) >= 9);
}

#[test]
#[ignore = "plays 700 matches"]
fn ninety_five_of_a_hundred_towns_grow_and_have_all_they_need() {
    let number = |name: &str, or: u32| {
        let given = std::env::var(name).ok();
        given.map_or(or, |text| text.parse().expect("number"))
    };
    let from = number("TOWN_FROM", 910_000);
    let seeds = from..from + number("TOWN_COUNT", 100);
    let cases = std::env::var("TOWN_CASES");
    let cases = cases.unwrap_or_else(|_| "128M,128E,128H,96M,96H,256M,256H".into());
    let mut on_the_small_land = None;
    for case in cases.split(',') {
        let (size, level) = case.split_at(case.len() - 1);
        let difficulty = match level {
            "E" => Difficulty::Easy,
            "M" => Difficulty::Medium,
            _ => Difficulty::Hard,
        };
        let passed = count(size.parse().expect("size"), difficulty, seeds.clone());
        if case == "128M" {
            on_the_small_land = Some(passed);
        }
    }
    if let Some(passed) = on_the_small_land {
        assert!(passed * 100 >= seeds.len() * 95, "{passed}");
    }
}
