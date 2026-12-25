//! Saving and loading. Format: `docs/research/Task_05-deterministic-core.md`, section 7.4.

mod common;
#[path = "common/script.rs"]
mod script;

use auenzwist_sim::checksum::{fold, xxh64};
use auenzwist_sim::data::{Difficulty, Kind, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::rng::Rng;
use auenzwist_sim::{Receipt, SaveProblem, Sim, TimedCommand};
use common::{SEED, meadow, put, rich, run};

const SETUP: usize = 0;
const CORE: usize = 1;
const PLAYERS: usize = 2;
const BUILDINGS: usize = 3;
const WORKERS: usize = 4;
const SQUADS: usize = 5;
const PROJECTILES: usize = 6;
const OPPONENT: usize = 7;
const ORDERS: usize = 8;

fn load(words: &[i32]) -> Sim {
    Sim::load(words).unwrap_or_else(|problem| panic!("{problem:?}"))
}

fn problem(words: &[i32]) -> Option<SaveProblem> {
    Sim::load(words).err()
}

fn sum_of(words: &[i32]) -> i32 {
    let bytes: Vec<u8> = words.iter().flat_map(|word| word.to_le_bytes()).collect();
    fold(xxh64(&bytes, 0)).cast_signed()
}

/// Contents of the nine sections, read without the code under test.
fn sections(words: &[i32]) -> Vec<Vec<i32>> {
    let mut rest = &words[2..];
    let mut sections = Vec::new();
    while let [length, sum, content @ ..] = rest {
        let (content, after) = content.split_at(*length as usize);
        assert_eq!(*sum, sum_of(content));
        sections.push(content.to_vec());
        rest = after;
    }
    assert_eq!(sections.len(), 9);
    sections
}

/// A file with correct lengths and sums around any content.
fn packed(sections: &[Vec<i32>]) -> Vec<i32> {
    let mut words = vec![1_313_166_657, 1];
    for content in sections {
        words.extend([content.len() as i32, sum_of(content)]);
        words.extend(content);
    }
    words
}

/// The match goes on exactly the same after loading.
fn check(sim: &mut Sim, players: &[usize], what: &str) {
    let words = sim.save();
    let mut loaded = load(&words);
    assert_eq!(loaded.save(), words, "{what}: saved again");
    assert_eq!(loaded.checksums(), sim.checksums(), "{what}");
    for _ in 0..12 {
        script::play(sim, players, 50);
        script::play(&mut loaded, players, 50);
        assert_eq!(loaded.checksums(), sim.checksums(), "{what}, {}", sim.tick);
        assert_eq!(loaded.log(), sim.log(), "{what}");
    }
    assert_eq!(loaded.save(), sim.save(), "{what}: saved at the end");
    // Without the events: those before loading were already shown.
    sim.events.clear();
    loaded.events.clear();
    assert_eq!(loaded.snapshot(), sim.snapshot(), "{what}: snapshot");
    assert_eq!(loaded.map_words(), sim.map_words(), "{what}: map");
}

#[test]
fn a_new_match_can_be_saved() {
    for &difficulty in Difficulty::ALL {
        check(&mut Sim::new(1, difficulty), &[0], "new match");
    }
    check(&mut Sim::without_opponent(1), &[0, 1], "two people");
    check(&mut common::quiet(1), &[0], "opponent left");
}

#[test]
fn saving_in_the_middle_changes_nothing_later() {
    for (seed, difficulty) in [(31, Difficulty::Hard), (32, Difficulty::Medium)] {
        let mut sim = Sim::new(seed, difficulty);
        let mut feuds = 0;
        for _ in 0..16 {
            check(&mut sim, &[0], "match");
            let feud = sim.opponent.as_ref().and_then(|opponent| opponent.feud);
            feuds += i32::from(feud.is_some());
        }
        let fallen = sim.players[0].fallen + sim.players[1].fallen;
        assert!(fallen > 0 && feuds > 0, "{fallen} fallen, {feuds} feuds");
    }
}

/// Plays until something is under way.
fn wait(sim: &mut Sim, is_there: impl Fn(&Sim) -> bool) {
    while !is_there(sim) {
        sim.tick();
        assert!(sim.tick < 9000 && sim.winner.is_none(), "it never came");
    }
}

#[test]
fn everything_under_way_is_saved() {
    let mut sim = rich(SEED);
    sim.players[0].residents = 60;
    common::build(&mut sim, 0, Kind::House);
    wait(&mut sim, |sim| {
        let site = sim.buildings.last().expect("site");
        site.built > 0 && !site.is_finished()
    });
    check(&mut sim, &[], "building");

    let barracks = put(&mut sim, 0, Kind::Barracks);
    for troop in [Troop::Archer, Troop::Spearman, Troop::Archer] {
        sim.command(0, command::TRAIN, barracks, troop.id(), 0, 0);
    }
    wait(&mut sim, |sim| {
        sim.building(barracks)
            .is_some_and(|camp| camp.training_ticks > 100)
    });
    check(&mut sim, &[], "training");

    let castle = sim.castle(0).expect("castle").center();
    let place = Point::new(castle.x, castle.y + 7 * UNIT);
    let squad = sim.spawn_squad(0, Troop::Spearman, place);
    let at = sim
        .soldiers
        .iter()
        .position(|soldier| soldier.squad == squad)
        .expect("soldier");
    sim.soldiers.drain(at..at + 5);
    run(&mut sim, 5);
    sim.command(0, command::REFILL, squad, 0, 0, 0);
    wait(&mut sim, |sim| {
        let refill = sim.squad(squad).and_then(|squad| squad.refill.as_ref());
        refill.is_some_and(|refill| refill.ticks > 5)
    });
    check(&mut sim, &[], "filling up");

    let place = meadow(&sim);
    let archers = sim.spawn_squad(0, Troop::Archer, place);
    let foes = sim.spawn_squad(1, Troop::Spearman, Point::new(place.x + 4096, place.y));
    sim.command(0, command::ATTACK_SQUAD, archers, foes, 0, 0);
    wait(&mut sim, |sim| !sim.projectiles.is_empty());
    check(&mut sim, &[], "arrows");
}

#[test]
fn waiting_commands_are_saved() {
    let mut sim = Sim::without_opponent(3);
    run(&mut sim, 10);
    let castle = sim.castle(0).expect("castle").id;
    for (number, tick) in [(4, 30), (1, 30), (2, 10), (9, 3000)] {
        let order = TimedCommand {
            tick,
            player: 0,
            kind: command::SET_PRIORITY,
            operands: [castle, number % 2, 0, 0],
        };
        assert_eq!(sim.schedule(order, number), Receipt::Accepted);
    }
    check(&mut sim, &[], "waiting commands");
    assert_eq!(sim.log().len(), 3);
}

#[test]
fn a_finished_match_can_be_saved() {
    let mut sim = Sim::new(3, Difficulty::Easy);
    run(&mut sim, 100);
    sim.command(0, command::SURRENDER, 0, 0, 0, 0);
    check(&mut sim, &[0], "after the victory");
    assert_eq!(load(&sim.save()).winner, Some(1));
}

/// A saved match with something in every section.
fn busy() -> Vec<i32> {
    let mut sim = Sim::new(21, Difficulty::Hard);
    while sim.projectiles.is_empty() || sim.workers.is_empty() {
        script::play(&mut sim, &[0], 1);
        assert!(sim.tick < 12_000 && sim.winner.is_none(), "nobody shot");
    }
    for number in 0..3 {
        let order = TimedCommand {
            tick: sim.tick + number,
            player: 1,
            kind: command::SURRENDER,
            operands: [0; 4],
        };
        sim.schedule(order, number);
    }
    sim.save()
}

#[test]
fn every_problem_has_its_name() {
    let words = busy();
    let mut parts = sections(&words);
    assert_eq!(packed(&parts), words, "the format is as documented");
    assert_eq!(problem(&words), None);

    assert_eq!(problem(&[]), Some(SaveProblem::NotASave));
    assert_eq!(problem(&[1, 2, 3]), Some(SaveProblem::NotASave));
    let mut other = words.clone();
    other[1] = 2;
    assert_eq!(problem(&other), Some(SaveProblem::OtherFormat));

    let content = parts.clone();
    parts[SETUP][0] ^= 1;
    assert_eq!(problem(&packed(&parts)), Some(SaveProblem::OtherRules));
    // Another seed gives another map than the one of the sum.
    parts = content.clone();
    parts[SETUP][1] += 1;
    assert_eq!(problem(&packed(&parts)), Some(SaveProblem::OtherMap));
    parts = content.clone();
    *parts[SETUP].last_mut().expect("sum") ^= 1;
    assert_eq!(problem(&packed(&parts)), Some(SaveProblem::OtherMap));

    let mut damaged = words.clone();
    *damaged.last_mut().expect("word") ^= 1;
    assert_eq!(problem(&damaged), Some(SaveProblem::Damaged));
    let mut longer = words;
    longer.push(0);
    assert_eq!(problem(&longer), Some(SaveProblem::Damaged));

    let ids = [
        SaveProblem::NotASave,
        SaveProblem::OtherFormat,
        SaveProblem::OtherRules,
        SaveProblem::OtherMap,
        SaveProblem::Damaged,
    ]
    .map(SaveProblem::id);
    assert_eq!(ids, [1, 2, 3, 4, 5]);
}

#[test]
fn a_cut_or_changed_file_is_always_refused() {
    let words = busy();
    for length in 0..words.len() {
        assert!(problem(&words[..length]).is_some(), "cut at {length}");
    }
    let mut rng = Rng::new(1);
    for at in 0..words.len() {
        let mut changed = words.clone();
        changed[at] ^= 1 << rng.range(0, 30);
        assert!(problem(&changed).is_some(), "word {at}");
        changed[at] = [i32::MAX, i32::MIN, -1][at % 3];
        assert!(changed == words || problem(&changed).is_some(), "word {at}");
    }
}

#[test]
fn any_words_are_refused_without_a_crash() {
    let mut rng = Rng::new(2);
    for round in 0..3000 {
        let length = rng.range(0, 200) as usize;
        let mut words: Vec<i32> = (0..length)
            .map(|_| match rng.range(0, 3) {
                0 => rng.draw().cast_signed(),
                1 => [i32::MAX, i32::MIN, -1][rng.range(0, 2) as usize],
                _ => rng.range(0, 20),
            })
            .collect();
        if round % 3 > 0 {
            words.splice(..words.len().min(2), [1_313_166_657, 1]);
        }
        assert!(problem(&words).is_some(), "{words:?}");
    }
}

/// Whoever forges a file also puts the sums right. Loading must stand that as well.
#[test]
fn forged_contents_never_crash_the_loading() {
    let content = sections(&busy());
    let mut rng = Rng::new(3);
    let mut refused = 0;
    for section in CORE..content.len() {
        let length = content[section].len();
        for _ in 0..length.min(150) {
            let at = rng.range(0, length as i32 - 1) as usize;
            let mut parts = content.clone();
            parts[section][at] = match rng.range(0, 5) {
                0 => i32::MAX,
                1 => i32::MIN,
                2 => -1,
                3 => rng.draw().cast_signed(),
                4 => 0,
                _ => parts[section][at].wrapping_add(1),
            };
            match rng.range(0, 9) {
                0 => parts[section].truncate(at),
                1 => parts[section].push(0),
                _ => {}
            }
            // What is accepted must be complete enough to be saved again.
            match Sim::load(&packed(&parts)) {
                Ok(sim) => assert_eq!(sim.save(), packed(&parts)),
                Err(problem) => {
                    assert_eq!(problem, SaveProblem::Damaged);
                    refused += 1;
                }
            }
        }
    }
    assert!(refused > 200, "{refused}");
}

#[test]
fn a_huge_list_is_refused_before_memory_is_taken() {
    let content = sections(&busy());
    for section in [BUILDINGS, WORKERS, SQUADS, ORDERS] {
        for length in [i32::MAX, -1, i32::MIN, 1 << 24] {
            let mut parts = content.clone();
            parts[section][0] = length;
            assert_eq!(problem(&packed(&parts)), Some(SaveProblem::Damaged));
            let mut words = vec![1_313_166_657, 1];
            words.extend([length, 0, 0, 0]);
            assert_eq!(problem(&words), Some(SaveProblem::Damaged));
        }
    }
}

#[test]
fn contradictions_are_refused() {
    let content = sections(&busy());
    let next_id = *content[CORE].last().expect("next id");
    // The first worker has one word more while he works.
    let good = 9 + usize::from(content[WORKERS][7] == 1);
    let route = good + 4;
    let step = route + 1 + content[WORKERS][route] as usize;
    let soldiers = load(&packed(&content)).soldiers.len();
    let end_of_squads = content[SQUADS].len() - 1 - 12 * soldiers;
    let last_command = content[ORDERS].len() - 7;
    // First building: count, then id, kind, owner, x, y, rotation.
    // First worker: count, then id, owner, building, x, y, heading, task.
    for (what, section, at, value) in [
        ("negative step", CORE, 0, -1),
        ("unknown winner", CORE, 1, 2),
        ("no next id", CORE, content[CORE].len() - 1, 0),
        ("ids above the next one", CORE, content[CORE].len() - 1, 2),
        (
            "neither hungry nor not",
            PLAYERS,
            content[PLAYERS].len() - 1,
            2,
        ),
        ("id not given yet", BUILDINGS, 1, next_id),
        ("ids in disorder", BUILDINGS, 1, next_id - 1),
        ("id zero", BUILDINGS, 1, 0),
        ("unknown kind", BUILDINGS, 2, 11),
        ("unknown owner", BUILDINGS, 3, 2),
        ("off the map", BUILDINGS, 4, 89),
        ("far off the map", BUILDINGS, 5, i32::MAX),
        ("unknown rotation", BUILDINGS, 6, 4),
        ("unknown owner of a worker", WORKERS, 2, 2),
        ("worker off the map", WORKERS, 4, 96 * 1024),
        ("worker west of the map", WORKERS, 5, -1),
        ("unknown task", WORKERS, 7, 3),
        ("unknown good", WORKERS, good, 5),
        ("way off the map", WORKERS, route + 1, 96 * 96),
        (
            "step behind the way",
            WORKERS,
            step,
            content[WORKERS][route] + 1,
        ),
        ("squad off the map", SQUADS, 7, -1),
        ("chase off the map", SQUADS, end_of_squads - 3, 96 * 96),
        ("arrow from nobody", PROJECTILES, 2, 2),
        ("arrow off the map", PROJECTILES, 5, -1),
        ("unknown computer player", OPPONENT, 1, 2),
        ("command from the future", ORDERS, last_command, i32::MAX),
        ("command of nobody", ORDERS, last_command + 1, -1),
        ("unknown player waits", ORDERS, 2, 2),
        ("waiting for the past", ORDERS, 1, 0),
    ] {
        let mut parts = content.clone();
        parts[section][at] = value;
        let problem = problem(&packed(&parts));
        assert_eq!(problem, Some(SaveProblem::Damaged), "{what}");
    }
}

#[test]
fn soldiers_need_their_squad_and_their_order() {
    let mut sim = common::quiet(SEED);
    let place = meadow(&sim);
    let first = sim.spawn_squad(0, Troop::Spearman, place);
    sim.spawn_squad(0, Troop::Archer, place);
    // The order within a squad is free.
    sim.soldiers.swap(0, 3);
    assert_eq!(problem(&sim.save()), None);
    sim.soldiers[2].squad = first + 1;
    assert_eq!(problem(&sim.save()), Some(SaveProblem::Damaged));
    sim.soldiers[2].squad = first;
    assert_eq!(problem(&sim.save()), None);
    // In order, but no such squad.
    let last = sim.soldiers.len() - 1;
    let second = std::mem::replace(&mut sim.soldiers[last].squad, 10_000);
    assert_eq!(problem(&sim.save()), Some(SaveProblem::Damaged));
    sim.soldiers[last].squad = second;
    assert_eq!(problem(&sim.save()), None);
    sim.soldiers.swap(0, 15);
    assert_eq!(problem(&sim.save()), Some(SaveProblem::Damaged));
}

/// `cargo test --release --test save -- --ignored --nocapture times`
#[test]
#[ignore = "measures, needs release"]
fn times() {
    #[allow(
        clippy::disallowed_types,
        reason = "measures the simulation from outside"
    )]
    type Clock = std::time::Instant;
    let average = |action: &dyn Fn()| {
        action();
        let start = Clock::now();
        (0..200).for_each(|_| action());
        start.elapsed().as_nanos() / 200 / 100
    };
    let mut usual = Sim::new(21, Difficulty::Medium);
    script::play(&mut usual, &[0], 6000);
    let mut crowd = rich(SEED);
    let place = meadow(&crowd);
    for turn in 0..80 {
        crowd.spawn_squad(turn % 2, Troop::ALL[turn % 3], place);
    }
    run(&mut crowd, 20);
    for (name, sim) in [("usual", usual), ("crowd", crowd)] {
        let words = sim.save();
        let times = [
            average(&|| {
                std::hint::black_box(sim.checksums());
            }),
            average(&|| {
                std::hint::black_box(sim.save());
            }),
            average(&|| {
                std::hint::black_box(load(&words));
            }),
        ]
        .map(|tenths| format!("{}.{} us", tenths / 10, tenths % 10));
        println!(
            "{name}: {} soldiers, {} bytes, checksums {}, save {}, load {}",
            sim.soldiers.len(),
            words.len() * 4,
            times[0],
            times[1],
            times[2]
        );
    }
}
