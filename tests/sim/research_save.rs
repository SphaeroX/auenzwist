//! Research in saves: the mark in the setup, the block behind the market rights, and what is
//! refused. `docs/research/Task_18-research.md`, section 6.2.

#[path = "common/builder.rs"]
mod builder;
#[path = "common/research.rs"]
mod common;

use auenzwist_sim::checksum::{fold, xxh64};
use auenzwist_sim::data::{Difficulty, EventKind, Kind, MINUTE, Reason, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::research::{Advance, Project, Study};
use auenzwist_sim::{Part, SaveProblem, Sim, differences};
use builder::{Builder, STYLES};
use common::{grant, left, put, ready, run, running, study};

const SEED: u32 = 21;
const DAMAGED: Option<SaveProblem> = Some(SaveProblem::Damaged);
const SETUP: usize = 0;
const PLAYERS: usize = 2;

fn land() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

fn offered(difficulty: Difficulty) -> Lineup {
    Lineup {
        difficulty: Some(difficulty),
        rival: None,
        houses: Houses::new(House::Garbenau, House::Quendelstein),
    }
}

/// Builds a town by orders alone, with a desk, and studies the first thing it can pay for.
fn think(sim: &mut Sim) {
    let player = Builder {
        knights: true,
        refills: true,
        peace: true,
        style: STYLES[1],
    };
    player.think(sim);
    if sim.tick % 40 != 20 || sim.tick < 3 * MINUTE {
        return;
    }
    let has_desk = sim
        .buildings
        .iter()
        .any(|b| b.owner == 0 && b.kind == Kind::Scriptorium);
    if !has_desk && let Some((x, y)) = sim.find_place(0, Kind::Scriptorium) {
        let id = Kind::Scriptorium.id();
        sim.command(0, command::BUILD, id, x, y, 0);
    }
    for advance in Advance::ALL {
        study(sim, 0, *advance);
    }
}

fn play(sim: &mut Sim, until: i32) {
    while sim.tick < until && sim.winner.is_none() {
        think(sim);
        sim.tick();
    }
}

/// In the middle of a project, after at least one other is done.
fn studying(difficulty: Difficulty) -> Sim {
    let mut sim = Sim::with_research(land(), SEED, offered(difficulty));
    while !sim.has(0, Advance::MarketOrder) || running(&sim, 0).is_none() || sim.tick % 97 != 0 {
        let next = sim.tick + 1;
        play(&mut sim, next);
        assert!(sim.tick < 20 * MINUTE && sim.winner.is_none(), "too slow");
    }
    sim
}

// ---- Changing saves, with correct sums ----

fn sum_of(words: &[i32]) -> i32 {
    let bytes: Vec<u8> = words.iter().flat_map(|word| word.to_le_bytes()).collect();
    fold(xxh64(&bytes, 0)).cast_signed()
}

fn sections(words: &[i32]) -> Vec<Vec<i32>> {
    let mut at = 2;
    let mut found = Vec::new();
    while at < words.len() {
        let length = words[at] as usize;
        found.push(words[at + 2..at + 2 + length].to_vec());
        at += 2 + length;
    }
    found
}

fn changed(words: &[i32], change: impl FnOnce(&mut Vec<Vec<i32>>)) -> Vec<i32> {
    let mut parts = sections(words);
    change(&mut parts);
    let mut out = words[..2].to_vec();
    for section in parts {
        out.extend([section.len() as i32, sum_of(&section)]);
        out.extend(section);
    }
    out
}

fn problem(words: &[i32]) -> Option<SaveProblem> {
    Sim::load(words).err()
}

// ---- The mark ----

#[test]
fn only_the_mark_tells_a_new_match_with_research_from_one_without() {
    let plain = Sim::with_lineup(land(), SEED, offered(Difficulty::Hard)).save();
    let marked = Sim::with_research(land(), SEED, offered(Difficulty::Hard)).save();
    let expected = changed(&plain, |parts| {
        let before_last = parts[SETUP].len() - 1;
        parts[SETUP].insert(before_last, 1);
    });
    assert_eq!(marked, expected);
    assert_eq!(plain[1], 1, "same format");
    assert!(Sim::load(&plain).expect("loads").research.is_none());
    assert!(Sim::load(&marked).expect("loads").research.is_some());
    for prove in [plain, marked] {
        let proved = Sim::prove(&prove).expect("an honest save");
        assert_eq!(proved.save(), prove);
    }
}

#[test]
fn any_other_mark_is_refused() {
    let save = Sim::with_research(land(), SEED, offered(Difficulty::Easy)).save();
    let mark = sections(&save)[SETUP].len() - 2;
    for value in [0, 2, -1, i32::MAX] {
        let forged = changed(&save, |parts| parts[SETUP][mark] = value);
        assert_eq!(problem(&forged), DAMAGED, "{value}");
        assert_eq!(Sim::prove(&forged).err(), DAMAGED, "{value}");
    }
    let twice = changed(&save, |parts| parts[SETUP].insert(mark, 1));
    assert_eq!(problem(&twice), DAMAGED);
    assert_eq!(Sim::prove(&twice).err(), DAMAGED);
}

#[test]
fn the_mark_decides_what_a_replay_allows() {
    let sim = studying(Difficulty::Easy);
    let save = sim.save();
    let unmarked = changed(&save, |parts| {
        let mark = parts[SETUP].len() - 2;
        parts[SETUP].remove(mark);
    });
    assert_eq!(problem(&unmarked), DAMAGED);
    assert_eq!(Sim::prove(&unmarked).err(), DAMAGED);
}

// ---- In the middle of it ----

#[test]
fn a_match_goes_on_the_same_from_the_middle_of_a_project() {
    for difficulty in [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard] {
        let mut sim = studying(difficulty);
        let save = sim.save();
        let mut loaded = Sim::load(&save).expect("sound save");
        let mut proved = Sim::prove(&save).expect("an honest save");
        assert_eq!(loaded.save(), save);
        assert_eq!(proved.save(), save);
        let mut played =
            Sim::replay_with_research(land(), SEED, offered(difficulty), sim.log(), sim.tick);
        assert_eq!(played.save(), save);
        let until = sim.tick + 3 * MINUTE;
        for other in [&mut loaded, &mut proved, &mut played] {
            play(other, until);
        }
        play(&mut sim, until);
        let known = |sim: &Sim| sim.research.as_ref().expect("research").houses[0].known;
        assert!(known(&sim).count_ones() >= 2, "nothing was finished");
        for other in [&loaded, &proved, &played] {
            assert_eq!(other.checksums(), sim.checksums(), "{difficulty:?}");
            assert_eq!(other.save(), sim.save());
        }
    }
}

#[test]
fn a_halted_project_is_told_at_the_same_step_after_loading() {
    let nobody = |sim: &mut Sim, ticks: i32| {
        for _ in 0..ticks {
            // Else people would move in and write.
            sim.players[0].residents = 0;
            sim.tick();
        }
    };
    let halts = |sim: &Sim| {
        let told = sim.events.iter();
        told.filter(|event| event.kind == EventKind::ResearchHalted)
            .count()
    };
    let mut sim = ready();
    study(&mut sim, 0, Advance::MarketOrder);
    nobody(&mut sim, 200);
    let mut loaded = Sim::load(&sim.save()).expect("sound save");
    for sim in [&mut sim, &mut loaded] {
        nobody(sim, 99);
        assert_eq!(halts(sim), 0);
        nobody(sim, 1);
        assert_eq!(halts(sim), 1);
    }
}

#[test]
fn a_difference_in_research_is_found() {
    let first = ready();
    let mut second = Sim::load(&first.save()).expect("loads");
    study(&mut second, 1, Advance::MarketOrder);
    second.players[1] = first.players[1].clone();
    let sums = [&first, &second].map(Sim::checksums);
    assert_eq!(sums[0].differing(&sums[1]), [Part::Players]);
    let found = differences(&first, &second);
    assert_eq!(found.len(), 1);
    assert_eq!((found[0].part, found[0].entry), (Part::Players, 3));
}

// ---- What cannot come from a match ----

type Change = fn(&mut Study);

#[test]
fn contradictions_are_refused() {
    let mut sim = ready();
    grant(&mut sim, 0, &[Advance::MarketOrder, Advance::Staple]);
    study(&mut sim, 0, Advance::TollRight);
    run(&mut sim, 20);
    let save = sim.save();
    assert_eq!(problem(&save), None);
    let changes: [(&str, Change); 14] = [
        ("both alternatives", |study| {
            study.learn(Advance::EscortRight);
            study.learn(Advance::TollRight);
            study.running = None;
        }),
        ("alternative of what runs", |study| {
            study.learn(Advance::EscortRight)
        }),
        ("known and running", |study| study.learn(Advance::TollRight)),
        ("step left out", |study| study.learn(Advance::Portcullis)),
        ("fifth before the fourth", |study| {
            study.learn(Advance::TollRight);
            study.running = None;
            study.learn(Advance::MarketDay);
        }),
        ("runs without the step before", |study| {
            study.running = Some(Project {
                advance: Advance::Moat,
                left: 5,
            });
        }),
        ("unknown bit", |study| study.known |= 1 << 21),
        ("highest bit", |study| study.known |= 1 << 31),
        ("nothing left", |study| {
            study.running.as_mut().expect("project").left = 0;
        }),
        ("less than nothing left", |study| {
            study.running.as_mut().expect("project").left = -1;
        }),
        ("more left than it takes", |study| {
            study.running.as_mut().expect("project").left = 2401;
        }),
        ("silent for less than no time", |study| study.silent = -1),
        ("silent for too long", |study| study.silent = 301),
        ("silent without a project", |study| {
            study.running = None;
            study.silent = 5;
        }),
    ];
    for (what, change) in changes {
        let mut sim = Sim::load(&save).expect("loads");
        change(&mut sim.research.as_mut().expect("research").houses[0]);
        assert_eq!(problem(&sim.save()), DAMAGED, "{what}");
    }
    let mut sim = Sim::load(&save).expect("loads");
    sim.research.as_mut().expect("research").houses[0].running = Some(Project {
        advance: Advance::TollRight,
        left: 2400,
    });
    assert_eq!(problem(&sim.save()), None, "just begun");
}

#[test]
fn a_smithy_without_its_research_is_refused() {
    let mut sim = ready();
    grant(&mut sim, 1, &[Advance::Smithcraft]);
    put(&mut sim, 1, Kind::Smithy);
    assert_eq!(problem(&sim.save()), None);
    // What the other house knows does not help.
    put(&mut sim, 0, Kind::Smithy);
    assert_eq!(problem(&sim.save()), DAMAGED);
    grant(&mut sim, 0, &[Advance::Smithcraft]);
    assert_eq!(problem(&sim.save()), None);
    // Without the mark everybody may have one.
    let mut plain = Sim::with_lineup(Land::FIRST, SEED, Lineup::default());
    put(&mut plain, 0, Kind::Smithy);
    assert_eq!(problem(&plain.save()), None);
}

#[test]
fn a_forged_block_is_refused_without_a_crash() {
    let sim = studying(Difficulty::Easy);
    let save = sim.save();
    let parts = sections(&save);
    let players = &parts[PLAYERS];
    let known = sim.research.as_ref().expect("research").houses[0].known;
    // Mark, bits, 1, advance, left, silent, then the other house.
    let project = running(&sim, 0).expect("project");
    let block = [
        -1,
        known.cast_signed(),
        1,
        project.advance.id(),
        project.left,
    ];
    let start = players.len() - 9;
    assert_eq!(players[start..start + 5], block);
    for at in start..players.len() {
        for value in [i32::MIN, -2, 1 << 30, i32::MAX] {
            let forged = changed(&save, |parts| parts[PLAYERS][at] = value);
            assert_eq!(problem(&forged), DAMAGED, "{at} as {value}");
            assert_eq!(Sim::prove(&forged).err(), DAMAGED, "{at} as {value}");
        }
    }
    for length in start + 1..players.len() {
        let forged = changed(&save, |parts| parts[PLAYERS].truncate(length));
        assert_eq!(problem(&forged), DAMAGED, "{length} words");
    }
    // One word less in the state, but a sound one: only a replay notices.
    let forged = changed(&save, |parts| parts[PLAYERS][start + 4] -= 1);
    assert_eq!(problem(&forged), None);
    assert_eq!(Sim::prove(&forged).err(), DAMAGED);
    let without = changed(&save, |parts| parts[PLAYERS].truncate(start));
    assert_eq!(problem(&without), None);
    assert_eq!(Sim::prove(&without).err(), DAMAGED);
}

#[test]
fn a_beginning_has_only_one_way_to_be_written() {
    let save = Sim::with_research(land(), SEED, offered(Difficulty::Easy)).save();
    let forged = changed(&save, |parts| {
        parts[PLAYERS].extend([-1, 0, 0, 0, 0, 0, 0]);
    });
    assert_eq!(problem(&forged), DAMAGED);
}

#[test]
fn without_the_mark_there_is_neither_a_block_nor_a_scriptorium() {
    let mut sim = Sim::with_lineup(land(), SEED, offered(Difficulty::Easy));
    let block = [-1, 1, 0, 0, 0, 0, 0];
    let forged = changed(&sim.save(), |parts| parts[PLAYERS].extend(block));
    assert_eq!(problem(&forged), DAMAGED);
    put(&mut sim, 0, Kind::Scriptorium);
    assert_eq!(problem(&sim.save()), DAMAGED);

    let mut sim = Sim::with_research(land(), SEED, offered(Difficulty::Easy));
    let allowed = changed(&sim.save(), |parts| parts[PLAYERS].extend(block));
    assert!(
        Sim::load(&allowed)
            .expect("loads")
            .has(0, Advance::MarketOrder)
    );
    put(&mut sim, 0, Kind::Scriptorium);
    assert_eq!(problem(&sim.save()), None);
}

// ---- Once and not twice ----

#[test]
fn loading_neither_pays_nor_finishes_anything_twice() {
    let mut sim = ready();
    study(&mut sim, 0, Advance::Smithcraft);
    while left(&sim, 0) > 2 {
        sim.tick();
    }
    let mut loaded = Sim::load(&sim.save()).expect("loads");
    run(&mut loaded, 5);
    let again = study(&mut loaded, 0, Advance::Smithcraft);
    assert_eq!(again, Reason::AlreadyKnown);
    let known = loaded.research.as_ref().expect("research").houses[0].known;
    assert_eq!(known, 1 << Advance::Smithcraft.id());
    assert_eq!(loaded.players[0].spent[4], 40);
}
