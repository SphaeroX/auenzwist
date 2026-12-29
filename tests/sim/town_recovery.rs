//! After the loss of what a town lives on the computer puts it back.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, FOOD, Kind, MINUTE, STONE, WOOD, mood};
use auenzwist_sim::map::Land;
use builder::{Builder, STYLES};

const SEEDS: std::ops::Range<u32> = 62_200..62_206;
const LEVELS: [Difficulty; 2] = [Difficulty::Medium, Difficulty::Hard];
/// Longest time until as much food comes in as is eaten.
const RECOVERED: i32 = 2 * MINUTE;

fn play(sim: &mut Sim, ticks: i32) {
    const PEACEFUL: Builder = Builder {
        knights: true,
        refills: true,
        peace: true,
        style: STYLES[0],
    };
    for _ in 0..ticks {
        PEACEFUL.think(sim);
        sim.tick();
        sim.events.clear();
    }
}

fn grown(seed: u32, difficulty: Difficulty, minutes: i32) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(difficulty));
    play(&mut sim, minutes * MINUTE);
    assert!(sim.winner.is_none());
    sim
}

/// As if the enemy had done it.
fn destroy(sim: &mut Sim, is_hit: impl Fn(Kind) -> bool) {
    for building in &mut sim.buildings {
        if building.owner == 1 && is_hit(building.kind) {
            building.hp = 0;
        }
    }
}

fn count(sim: &Sim, kind: Kind) -> usize {
    let own = sim.buildings.iter().filter(|b| b.owner == 1);
    own.filter(|b| b.kind == kind && b.is_finished()).count()
}

/// Lets it work until enough food comes in again. Nobody may go hungry, now or afterwards.
fn recovers(sim: &mut Sim, what: &str) {
    let (made, eaten) = sim.food_balance(1);
    assert!(
        made < eaten,
        "{what}: nothing is missing, {made} of {eaten}"
    );
    let lost = sim.tick;
    let mut back = None;
    while sim.tick < lost + 4 * MINUTE && sim.winner.is_none() {
        play(sim, 10);
        assert_eq!(
            sim.players[1].mood_flags & mood::HUNGRY,
            0,
            "{what}: hunger"
        );
        let (made, eaten) = sim.food_balance(1);
        if made >= eaten {
            back = back.or(Some(sim.tick - lost));
        }
    }
    let back = back.unwrap_or_else(|| panic!("{what}: never"));
    assert!(back <= RECOVERED, "{what}: {} s", back / 10);
}

#[test]
fn without_any_food_place_it_feeds_its_people_again() {
    for difficulty in LEVELS {
        for seed in SEEDS {
            let mut sim = grown(seed, difficulty, 8);
            destroy(&mut sim, |kind| kind.data().dish.is_some());
            play(&mut sim, 1);
            recovers(&mut sim, &format!("{difficulty:?} {seed}"));
        }
    }
}

/// Three dairies carry the town. The gardens and fishers besides them are gone, so without the
/// dairies there really is too little.
#[test]
fn after_the_loss_of_the_dairies_it_feeds_its_people_again() {
    for difficulty in LEVELS {
        for seed in SEEDS {
            let what = format!("{difficulty:?} {seed}");
            let mut sim = grown(seed, difficulty, 8);
            destroy(&mut sim, |kind| matches!(kind, Kind::Garden | Kind::Fisher));
            for _ in 0..3 {
                let (x, y) = sim.find_place(1, Kind::Dairy).expect("place");
                sim.add_building(1, Kind::Dairy, x, y, 0, true);
            }
            play(&mut sim, 200);
            let (made, eaten) = sim.food_balance(1);
            assert!(made >= eaten, "{what}: the dairies are not enough");
            destroy(&mut sim, |kind| kind.data().dish.is_some());
            play(&mut sim, 1);
            recovers(&mut sim, &what);
        }
    }
}

#[test]
fn it_replaces_every_building_its_town_depends_on() {
    for kind in [Kind::Woodcutter, Kind::Tavern, Kind::Barracks, Kind::House] {
        for seed in SEEDS {
            let mut sim = grown(seed, Difficulty::Medium, 10);
            let before = count(&sim, kind).min(2);
            assert!(before > 0, "{seed}: no {kind:?} so far");
            destroy(&mut sim, |other| other == kind);
            play(&mut sim, 1);
            assert_eq!(count(&sim, kind), 0);
            play(&mut sim, 4 * MINUTE);
            assert!(count(&sim, kind) >= before, "{kind:?} on {seed}");
        }
    }
}

/// Stone is only dug while something is still to be built of it.
#[test]
fn without_quarry_and_stone_it_digs_again_before_it_rebuilds_its_barracks() {
    for seed in SEEDS {
        let mut sim = grown(seed, Difficulty::Medium, 10);
        destroy(&mut sim, |kind| {
            matches!(kind, Kind::Quarry | Kind::Barracks)
        });
        sim.players[1].goods[STONE] = 0;
        play(&mut sim, 1);
        // With a long way to the rocks 40 stone alone take almost five minutes.
        play(&mut sim, 7 * MINUTE);
        let rebuilt = [Kind::Quarry, Kind::Barracks].map(|kind| count(&sim, kind));
        assert_eq!(rebuilt, [1, 1], "{seed}");
    }
}

/// Steps until one of these stands again, at most ten minutes.
fn until_back(sim: &mut Sim, is_wanted: impl Fn(Kind) -> bool) -> i32 {
    let lost = sim.tick;
    let is_back = |sim: &Sim| {
        let mut own = sim.buildings.iter().filter(|b| b.owner == 1);
        own.any(|b| b.is_finished() && is_wanted(b.kind))
    };
    while !is_back(sim) && sim.tick < lost + 10 * MINUTE && sim.winner.is_none() {
        play(sim, 10);
    }
    sim.tick - lost
}

/// The army waits then, however far it lags behind its plan. Without any store the castle alone
/// brings 4 wood a minute: 15 for a woodcutter take 3:45, and a squad that is being filled up
/// already may still take the wood for a few men, two minutes more.
#[test]
fn what_keeps_the_town_alive_comes_before_the_army() {
    const EVERY: [Difficulty; 3] = [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard];
    let mut late = Vec::new();
    for difficulty in EVERY {
        for minute in 4..=8 {
            for seed in 62_220..62_226 {
                for is_empty in [false, true] {
                    let what = format!("{difficulty:?} {seed} minute {minute} empty {is_empty}");
                    let grown = grown(seed, difficulty, minute).save();
                    let after = |good: usize, is_hit: fn(Kind) -> bool| {
                        let mut sim = Sim::load(&grown).expect("loads");
                        destroy(&mut sim, is_hit);
                        if is_empty {
                            sim.players[1].goods[good] = 0;
                        }
                        play(&mut sim, 1);
                        until_back(&mut sim, is_hit)
                    };
                    let wood = after(WOOD, |kind| kind == Kind::Woodcutter);
                    if wood > 6 * MINUTE {
                        late.push(format!("{what}: woodcutter after {} s", wood / 10));
                    }
                    let food = after(FOOD, |kind| kind.data().dish.is_some());
                    if food > 2 * MINUTE {
                        late.push(format!("{what}: food after {} s", food / 10));
                    }
                }
            }
        }
    }
    assert!(late.is_empty(), "{} late: {late:#?}", late.len());
}
