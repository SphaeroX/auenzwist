//! Two computers against each other, matches with houses, and how both are saved and replayed.
//! The second computer plays for player 0 and exists only to measure.

#[path = "common/script.rs"]
mod script;

use auenzwist_sim::checksum::{fold, xxh64};
use auenzwist_sim::data::{Difficulty, MINUTE, Order, Troop};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::{Part, SaveProblem, Sim, differences};
use std::sync::atomic::{AtomicU32, Ordering};

/// The decay ends every match before.
const LIMIT: i32 = 90 * MINUTE;
const SETUP: usize = 0;
const CORE: usize = 1;

fn small() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

fn houses() -> Houses {
    Houses::new(House::Binsenfurt, House::Sturmhut).expect("two houses")
}

fn two(rival: Difficulty, difficulty: Difficulty) -> Lineup {
    Lineup {
        difficulty: Some(difficulty),
        rival: Some(rival),
        houses: None,
    }
}

fn winner(seed: u32, rival: Difficulty, difficulty: Difficulty) -> usize {
    let mut sim = Sim::with_lineup(small(), seed, two(rival, difficulty));
    while sim.winner.is_none() {
        assert!(sim.tick < LIMIT, "seed {seed}: no end");
        sim.tick();
    }
    sim.winner.expect("winner")
}

/// Each side is the hard one in half of the matches. A lower bound: when this was written, hard
/// won all of them.
#[test]
fn hard_beats_easy_in_at_least_85_of_100_matches() {
    const FROM: u32 = 16_000;
    let (next, won) = (AtomicU32::new(0), AtomicU32::new(0));
    std::thread::scope(|scope| {
        for _ in 0..8 {
            scope.spawn(|| {
                loop {
                    let turn = next.fetch_add(1, Ordering::Relaxed);
                    if turn >= 100 {
                        return;
                    }
                    let hard = (turn % 2) as usize;
                    let mut levels = [Difficulty::Easy; 2];
                    levels[hard] = Difficulty::Hard;
                    if winner(FROM + turn, levels[0], levels[1]) == hard {
                        won.fetch_add(1, Ordering::Relaxed);
                    }
                }
            });
        }
    });
    let won = won.into_inner();
    println!("hard won {won} of 100");
    assert!(won >= 85, "hard won only {won} of 100");
}

#[test]
fn both_computers_build_up_a_town_without_a_recorded_command() {
    let lineup = two(Difficulty::Medium, Difficulty::Medium);
    let mut sim = Sim::with_lineup(small(), 5, lineup);
    script::play(&mut sim, &[], 4 * MINUTE);
    for player in 0..2 {
        let count = sim.buildings.iter().filter(|b| b.owner == player).count();
        assert!(count > 5, "player {player}: {count} buildings");
    }
    assert!(sim.log().is_empty());
}

#[test]
fn nobody_plays_for_the_human_unless_asked() {
    let against = Some(Difficulty::Hard);
    let matches = [
        Sim::new(5, Difficulty::Hard),
        Sim::on(small(), 5, against),
        Sim::with_houses(small(), 5, Difficulty::Hard, houses()),
    ];
    for (at, mut sim) in matches.into_iter().enumerate() {
        assert_eq!(sim.lineup().difficulty, against);
        assert_eq!(sim.lineup().rival, None);
        assert_eq!(sim.lineup().houses, (at == 2).then(houses));
        script::play(&mut sim, &[], 2 * MINUTE);
        let own = sim.buildings.iter().filter(|b| b.owner == 0).count();
        assert_eq!(own, 1, "match {at}");
    }
    assert_eq!(Sim::without_opponent(5).lineup(), Lineup::default());
}

#[test]
fn a_house_takes_part_only_once() {
    for (at, &own) in House::ALL.iter().enumerate() {
        assert_eq!(House::from_id(at as i32), Some(own));
        for &foe in House::ALL {
            let both = Houses::new(own, foe);
            assert_eq!(both.is_some(), own != foe, "{own:?} against {foe:?}");
            if let Some(both) = both {
                assert_eq!([both.of(0), both.of(1)], [own, foe]);
            }
        }
    }
    assert_eq!(House::ALL.len(), 4);
}

fn lineups() -> [Lineup; 3] {
    [
        two(Difficulty::Hard, Difficulty::Medium),
        Lineup {
            houses: Some(houses()),
            ..two(Difficulty::Medium, Difficulty::Hard)
        },
        Lineup {
            rival: None,
            houses: Some(houses()),
            ..two(Difficulty::Easy, Difficulty::Medium)
        },
    ]
}

/// The human of a lineup without a second computer follows the script.
fn humans(lineup: Lineup) -> &'static [usize] {
    if lineup.rival.is_some() { &[] } else { &[0] }
}

#[test]
fn a_loaded_match_goes_on_the_same() {
    for lineup in lineups() {
        let mut sim = Sim::with_lineup(small(), 31, lineup);
        let mut feuds = 0;
        for _ in 0..12 {
            script::play(&mut sim, humans(lineup), 1000);
            let words = sim.save();
            let mut loaded = Sim::load(&words).expect("loads");
            assert_eq!(loaded.lineup(), lineup);
            assert_eq!(loaded.save(), words);
            script::play(&mut loaded, humans(lineup), 500);
            script::play(&mut sim, humans(lineup), 500);
            assert_eq!(loaded.save(), sim.save(), "{lineup:?}, step {}", sim.tick);
            let computers = [&sim.rival, &sim.opponent];
            feuds += computers
                .into_iter()
                .flatten()
                .filter(|computer| computer.feud.is_some())
                .count();
        }
        let fallen = sim.players[0].fallen + sim.players[1].fallen;
        assert!(fallen > 0, "{lineup:?}: nobody fought, {feuds} feuds");
    }
}

#[test]
fn a_replay_with_the_same_lineup_gives_the_same_match() {
    for lineup in lineups() {
        let mut sim = Sim::with_lineup(small(), 32, lineup);
        script::play(&mut sim, humans(lineup), 9000);
        let again = Sim::replay_with(small(), 32, lineup, sim.log(), sim.tick);
        assert_eq!(again.save(), sim.save(), "{lineup:?}");
    }
}

#[test]
fn a_different_second_computer_shows_up_in_the_core() {
    let sim = |rival| Sim::with_lineup(small(), 4, two(rival, Difficulty::Easy));
    let (a, b) = (sim(Difficulty::Easy), sim(Difficulty::Hard));
    assert_eq!(a.checksums().differing(&b.checksums()), [Part::Core]);
    let found = differences(&a, &b);
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].part, Part::Core);
}

fn sum_of(words: &[i32]) -> i32 {
    let bytes: Vec<u8> = words.iter().flat_map(|word| word.to_le_bytes()).collect();
    fold(xxh64(&bytes, 0)).cast_signed()
}

/// Changes one word of a section and puts length and sum right.
fn forged(words: &[i32], wanted: usize, at: usize, value: i32) -> Option<SaveProblem> {
    let mut out = words[..2].to_vec();
    let mut rest = &words[2..];
    for section in 0.. {
        let [length, _, content @ ..] = rest else {
            break;
        };
        let (content, after) = content.split_at(*length as usize);
        let mut content = content.to_vec();
        if section == wanted {
            assert_ne!(content[at], value, "nothing forged at {at}");
            content[at] = value;
        }
        out.extend([content.len() as i32, sum_of(&content)]);
        out.extend(content);
        rest = after;
    }
    Sim::load(&out).err()
}

/// Length of a section.
fn length(words: &[i32], wanted: usize) -> usize {
    let mut at = 2;
    for _ in 0..wanted {
        at += 2 + words[at] as usize;
    }
    words[at] as usize
}

#[test]
fn a_forged_second_computer_is_refused() {
    let lineup = two(Difficulty::Hard, Difficulty::Medium);
    let mut sim = Sim::with_lineup(small(), 3, lineup);
    script::play(&mut sim, &[], 500);
    let words = sim.save();
    // Without him the core ends with his mark, 0, and the next id.
    let mut without = Sim::load(&words).expect("loads");
    without.rival = None;
    let without = without.save();
    let mark = length(&without, CORE) - 2;
    let damaged = Some(SaveProblem::Damaged);
    for (what, at, value) in [
        ("neither there nor not", mark, 2),
        ("in the place of the other computer", mark + 1, 1),
        ("unknown player", mark + 1, 2),
        ("unknown difficulty", mark + 2, 3),
    ] {
        assert_eq!(forged(&words, CORE, at, value), damaged, "{what}");
    }
    // Every goal of his town rests until a step that is not too far away.
    let last = length(&words, CORE) - 2;
    assert_eq!(forged(&words, CORE, last, i32::MAX), damaged, "his town");
}

/// The setup: rules, seed, difficulty (2), land (2), second computer (2), houses (3), map.
#[test]
fn a_forged_setup_is_refused() {
    let [_, both, _] = lineups();
    let words = Sim::with_lineup(small(), 3, both).save();
    assert_eq!(length(&words, SETUP), 12);
    let damaged = Some(SaveProblem::Damaged);
    for (what, at, value) in [
        ("unknown difficulty", 7, 3),
        ("unknown house", 9, 4),
        ("the same house twice", 9, House::Sturmhut.id()),
        ("neither houses nor none", 8, 2),
    ] {
        assert_eq!(forged(&words, SETUP, at, value), damaged, "{what}");
    }
    // The state has a second computer that the setup does not know: a replay would drift apart.
    let mut sim = Sim::with_lineup(small(), 3, Lineup::default());
    sim.rival = Sim::with_lineup(small(), 3, both).rival;
    assert_eq!(Sim::load(&sim.save()).err(), damaged);
}

/// The setup has a second computer that the state lacks: a replay would drift apart as well.
#[test]
fn a_state_without_its_second_computer_is_refused() {
    let lineup = two(Difficulty::Hard, Difficulty::Medium);
    let mut sim = Sim::with_lineup(small(), 3, lineup);
    sim.rival = None;
    assert_eq!(Sim::load(&sim.save()).err(), Some(SaveProblem::Damaged));
}

/// Like `forged`, but gives the match if it loads.
fn with_word(words: &[i32], wanted: usize, at: usize, value: i32) -> Option<Sim> {
    let mut out = words.to_vec();
    let mut start = 2;
    for _ in 0..wanted {
        start += 2 + words[start] as usize;
    }
    let content = start + 2..start + 2 + words[start] as usize;
    out[content.start + at] = value;
    out[start + 1] = sum_of(&out[content]);
    Sim::load(&out).ok()
}

/// Whatever is written into the plans of the computer: it is refused or does no harm.
#[test]
fn no_forged_plan_of_the_computer_stops_a_match() {
    const OPPONENT: usize = 7;
    let mut sim = Sim::new(3, Difficulty::Hard);
    let home = sim.castle(1).expect("castle").center();
    for _ in 0..3 {
        sim.spawn_squad(1, Troop::Spearman, Point::new(home.x, home.y + 5 * UNIT));
    }
    sim.tick = Difficulty::Hard.data().first_feud;
    // They have set out and gather.
    let is_gathering = |sim: &Sim| {
        let mut squads = sim.squads.iter();
        squads.any(|squad| {
            squad.owner == 1 && squad.order == Order::Move && !squad.anchor.within(home, 15 * UNIT)
        })
    };
    while !is_gathering(&sim) {
        assert!(sim.tick < 10 * MINUTE, "nobody marches");
        sim.tick();
    }
    let words = sim.save();
    assert!(with_word(&words, OPPONENT, 0, 1).is_some());
    let mut refused = 0;
    for at in 0..length(&words, OPPONENT) {
        for value in [i32::MIN, -1, i32::MAX - 5, i32::MAX] {
            let Some(mut forged) = with_word(&words, OPPONENT, at, value) else {
                refused += 1;
                continue;
            };
            let run = std::panic::AssertUnwindSafe(|| script::play(&mut forged, &[], 60));
            let ended = std::panic::catch_unwind(run);
            assert!(ended.is_ok(), "word {at} = {value}");
        }
    }
    assert!(refused > 0);
}
