//! Every single check of `Sim::load` and what the checksum of the map covers.

mod common;
#[path = "common/script.rs"]
mod script;

use auenzwist_sim::checksum::{fold, xxh64};
use auenzwist_sim::data::{Difficulty, Troop};
use auenzwist_sim::math::Point;
use auenzwist_sim::{Part, SaveProblem, Sim};
use common::{SEED, meadow, quiet};

const NOWHERE: Point = Point { x: -1, y: 5 };
/// Place of the squads among the sections of a save.
const SQUADS: usize = 5;

fn sum_of(words: &[i32]) -> u32 {
    let bytes: Vec<u8> = words.iter().flat_map(|word| word.to_le_bytes()).collect();
    fold(xxh64(&bytes, 0))
}

/// Two squads without men, so that nothing but the check in question looks at them. In the
/// match behind them there are workers, soldiers and arrows.
fn busy() -> Sim {
    let mut sim = Sim::new(21, Difficulty::Hard);
    while sim.projectiles.len() < 2 || sim.workers.len() < 2 {
        script::play(&mut sim, &[0], 1);
        assert!(sim.tick < 12_000 && sim.winner.is_none(), "nobody shot");
    }
    let place = meadow(&sim);
    for _ in 0..2 {
        let squad = sim.spawn_squad(0, Troop::Spearman, place);
        sim.soldiers.retain(|soldier| soldier.squad != squad);
    }
    sim
}

type Change = fn(&mut Sim);

#[test]
fn every_contradiction_alone_is_refused() {
    let words = busy().save();
    let changes: [(&str, Change); 21] = [
        ("workers in disorder", |sim| {
            let id = sim.workers[0].id;
            sim.workers[0].id = std::mem::replace(&mut sim.workers[1].id, id);
        }),
        ("worker twice", |sim| sim.workers[1].id = sim.workers[0].id),
        ("worker without id", |sim| sim.workers[0].id = 0),
        ("squads in disorder", |sim| {
            let last = sim.squads.len() - 1;
            let id = sim.squads[last].id;
            sim.squads[last].id = std::mem::replace(&mut sim.squads[last - 1].id, id);
        }),
        ("squad not given yet", |sim| {
            sim.squads.last_mut().expect("squad").id = i32::MAX;
        }),
        ("squad of nobody", |sim| {
            sim.squads.last_mut().expect("squad").owner = 2;
        }),
        ("anchor off the map", |sim| {
            sim.squads.last_mut().expect("squad").anchor = NOWHERE;
        }),
        ("target off the map", |sim| {
            sim.squads.last_mut().expect("squad").target = NOWHERE;
        }),
        ("arrows in disorder", |sim| {
            let id = sim.projectiles[0].id;
            sim.projectiles[0].id = std::mem::replace(&mut sim.projectiles[1].id, id);
        }),
        ("arrow twice", |sim| {
            sim.projectiles[1].id = sim.projectiles[0].id;
        }),
        ("arrow without id", |sim| sim.projectiles[0].id = 0),
        ("arrow of nobody", |sim| sim.projectiles[0].owner = 2),
        ("arrow from nowhere", |sim| {
            sim.projectiles[0].from = NOWHERE;
        }),
        ("arrow to nowhere", |sim| sim.projectiles[0].to = NOWHERE),
        ("soldier without id", |sim| sim.soldiers[0].id = 0),
        ("soldier not given yet", |sim| {
            sim.soldiers[0].id = i32::MAX;
        }),
        ("soldier of nobody", |sim| sim.soldiers[0].owner = 2),
        ("soldier off the map", |sim| {
            sim.soldiers[0].pos = NOWHERE;
        }),
        ("building twice", |sim| {
            sim.buildings[1].id = sim.buildings[0].id;
        }),
        ("winner of nobody", |sim| sim.winner = Some(2)),
        ("step before the first", |sim| sim.tick = -1),
    ];
    assert!(Sim::load(&words).is_ok(), "nothing changed");
    for (what, change) in changes {
        let mut sim = Sim::load(&words).expect("loads");
        change(&mut sim);
        let problem = Sim::load(&sim.save()).err();
        assert_eq!(problem, Some(SaveProblem::Damaged), "{what}");
    }
}

/// Not reachable from outside, so the word itself is changed.
#[test]
fn a_squad_that_began_its_attack_off_the_map_is_refused() {
    let mut sim = quiet(SEED);
    let place = meadow(&sim);
    sim.spawn_squad(0, Troop::Spearman, place);
    let mut words = sim.save();
    let mut start = 2;
    for _ in 0..SQUADS {
        start += 2 + words[start] as usize;
    }
    let content = start + 2..start + 2 + words[start] as usize;
    // Count, 11 words up to the target, no goal, no foe, no filling up, then the post.
    let post = content.start + 15;
    assert_eq!(words[post - 3..post], [0; 3]);
    assert_eq!(words[post..post + 2], [place.x, place.y]);
    for (value, expected) in [(place.x + 1, None), (-1, Some(SaveProblem::Damaged))] {
        words[post] = value;
        words[start + 1] = sum_of(&words[content.clone()]).cast_signed();
        assert_eq!(Sim::load(&words).err(), expected, "{value}");
    }
}

#[test]
fn the_checksum_of_the_map_covers_ground_heights_and_castles() {
    let sim = Sim::without_opponent(SEED);
    let map = &sim.map;
    let mut words: Vec<i32> = map.terrain.iter().map(|&terrain| terrain as i32).collect();
    words.extend(&map.heights);
    words.extend(map.castles.iter().flat_map(|&(x, y)| [x, y]));
    assert_eq!(words.len(), 96 * 96 + 97 * 97 + 4);
    assert_eq!(sim.checksums().of(Part::Map), sum_of(&words));
}
