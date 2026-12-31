//! Playing a save again instead of trusting it: `Sim::prove`. The numbers P1 to P8 are those of
//! `docs/research/Task_17-full-match.md`, section 5.5.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::checksum::{fold, xxh64};
use auenzwist_sim::data::{
    Difficulty, Kind, LineKind, MINUTE, Order, SECOND, Troop, Ware, command,
};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::{SaveProblem, Sim, TimedCommand, pack_tile};
use builder::{Builder, STYLES};

const SEED: u32 = 21;
const DAMAGED: Option<SaveProblem> = Some(SaveProblem::Damaged);

fn land(size: i32) -> Land {
    Land::new(size, 2).expect("possible land")
}

fn houses() -> Houses {
    Houses::new(House::Garbenau, House::Quendelstein).expect("two houses")
}

fn begin(size: i32, difficulty: Difficulty) -> Sim {
    Sim::with_houses(land(size), SEED, difficulty, houses())
}

// ---- A player who only gives commands, so that they alone are enough ----

/// Answers the letter, draws a palisade and sends idle squads to the markets.
fn think(sim: &mut Sim) {
    let player = Builder {
        knights: true,
        refills: true,
        peace: true,
        style: STYLES[3],
    };
    player.think(sim);
    if sim.is_truce() {
        sim.command(0, command::ANSWER_FEUD, 0, 0, 0, 0);
    }
    if sim.tick % (20 * SECOND) == 5 && sim.walls.pieces.is_empty() {
        let (x, y) = sim.map.castles[0];
        let row = y + 9 + sim.tick / (20 * SECOND) % 9;
        let ends = [pack_tile((x, row)), pack_tile((x + 6, row))];
        sim.command(
            0,
            command::BUILD_LINE,
            LineKind::Palisade.id(),
            ends[0],
            ends[1],
            0,
        );
    }
    if sim.tick % (4 * SECOND) == 0 && sim.rights_words()[0] == 1 {
        claim_markets(sim);
    }
    // Wood, so that nobody has to wait for cloth.
    if sim.tick % MINUTE == 7 {
        let own = sim.buildings.iter().filter(|b| b.owner == 0);
        let landing = own.filter(|b| b.kind == Kind::Landing).map(|b| b.id);
        for id in landing.collect::<Vec<i32>>() {
            sim.command(0, command::CARGO, id, Ware::Wood.id(), 60, 0);
        }
    }
}

fn claim_markets(sim: &mut Sim) {
    for at in 0..3 {
        let (x, y) = sim.map.markets[at];
        let place = Point::tile_center(x, y);
        let mut own = sim.squads.iter().filter(|squad| squad.owner == 0);
        let is_cared_for = own.any(|squad| squad.target.within(place, 5 * UNIT));
        if sim.rights.rights[at].owner == Some(0) || is_cared_for {
            continue;
        }
        let mut own = sim.squads.iter().filter(|squad| squad.owner == 0);
        let idle = own.find(|squad| squad.order == Order::Idle && squad.refill.is_none());
        if let Some(id) = idle.map(|squad| squad.id) {
            sim.command(0, command::MOVE, id, place.x, place.y, 0);
        }
    }
}

fn play(sim: &mut Sim, until: i32) {
    while sim.tick < until && sim.winner.is_none() {
        think(sim);
        sim.tick();
    }
}

// ---- Changing saves, with correct sums ----

const SETUP: usize = 0;
const CORE: usize = 1;
const ORDERS: usize = 8;
/// Places in the setup without a second computer: rules, seed, level, land, rival, houses, map.
const RULES: usize = 0;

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
    assert_eq!(found.len(), 9);
    found
}

fn joined(head: &[i32], sections: &[Vec<i32>]) -> Vec<i32> {
    let mut words = head[..2].to_vec();
    for section in sections {
        words.extend([section.len() as i32, sum_of(section)]);
        words.extend(section);
    }
    words
}

fn changed(words: &[i32], change: impl FnOnce(&mut Vec<Vec<i32>>)) -> Vec<i32> {
    let mut parts = sections(words);
    change(&mut parts);
    joined(words, &parts)
}

fn problem(words: &[i32]) -> Option<SaveProblem> {
    Sim::prove(words).err()
}

/// The map is drawn before anything is played again. If it does not fit and this is not the
/// answer, the save was refused before that.
fn problem_before_the_map(words: &[i32]) -> Option<SaveProblem> {
    let other_map = changed(words, |parts| {
        let sum = parts[SETUP].last_mut().expect("sum of the map");
        *sum = sum.wrapping_add(1);
    });
    problem(&other_map)
}

/// Has built something, and the computer as well.
fn short() -> Sim {
    let mut sim = begin(Land::SMALL, Difficulty::Medium);
    play(&mut sim, 1500);
    assert!(sim.log().len() > 5 && !sim.workers.is_empty());
    sim
}

// ---- P1 ----

/// Saves of a match with letter, palisade, rafts and a market right: one while a raft is on its way
/// and one at the end. `None` if the match had less to show.
fn rich_match(size: i32, seed: u32, difficulty: Difficulty) -> Option<[Vec<i32>; 2]> {
    let mut sim = Sim::with_houses(land(size), seed, difficulty, houses());
    let (mut has_letter, mut has_walls, mut has_right) = (false, false, false);
    let mut afloat = None;
    while sim.tick < 25 * MINUTE && sim.winner.is_none() {
        think(&mut sim);
        sim.tick();
        has_letter |= sim.letter().is_some();
        has_walls |= !sim.walls.pieces.is_empty();
        has_right |= sim.rights.rights.iter().any(|right| right.owner.is_some());
        if afloat.is_none() && !sim.trade.rafts.is_empty() {
            afloat = Some(sim.save());
        }
    }
    let afloat = afloat.filter(|_| has_letter && has_walls && has_right)?;
    Some([afloat, sim.save()])
}

fn assert_proved(difficulty: Difficulty) {
    for size in [Land::SMALL, Land::LARGE] {
        let mut seeds = SEED..SEED + 8;
        let saves = seeds.find_map(|seed| rich_match(size, seed, difficulty));
        for save in saves.expect("a match with everything in it") {
            let proved = Sim::prove(&save).expect("an honest save");
            assert!(proved.save() == save, "{difficulty:?} on {size}");
        }
    }
}

#[test]
fn p1_an_honest_match_on_leicht_is_the_same_again() {
    assert_proved(Difficulty::Easy);
}

#[test]
fn p1_an_honest_match_on_mittel_is_the_same_again() {
    assert_proved(Difficulty::Medium);
}

#[test]
fn p1_an_honest_match_on_schwer_is_the_same_again() {
    assert_proved(Difficulty::Hard);
}

#[test]
fn p1_a_finished_match_is_the_same_again() {
    let mut sim = short();
    sim.command(0, command::SURRENDER, 0, 0, 0, 0);
    let proved = Sim::prove(&sim.save()).expect("an honest save");
    assert_eq!(proved.winner, Some(1));
    assert_eq!(proved.save(), sim.save());
}

// ---- P2 ----

#[test]
fn p2_a_match_of_other_rules_is_accepted_if_they_change_nothing() {
    let save = short().save();
    let older = changed(&save, |parts| parts[SETUP][RULES] ^= 1);
    assert_eq!(Sim::load(&older).err(), Some(SaveProblem::OtherRules));
    let proved = Sim::prove(&older).expect("the same match");
    // With the sum of today's rules.
    assert_eq!(proved.save(), save);
}

/// Then the rules are to blame and not the save.
#[test]
fn p2_a_match_that_goes_another_way_under_todays_rules_is_refused_for_them() {
    let older = changed(&short().save(), |parts| {
        parts[SETUP][RULES] ^= 1;
        *parts[2].first_mut().expect("players") += 1;
    });
    assert_eq!(problem(&older), Some(SaveProblem::OtherRules));
}

// ---- P3 ----

#[test]
fn p3_a_forged_word_never_gets_into_the_match() {
    let save = short().save();
    assert_eq!(problem(&save), None);
    let parts = sections(&save);
    for (at, section) in parts.iter().enumerate() {
        // Eight words of every section, spread over its whole length.
        let step = section.len().div_ceil(8).max(1);
        for word in (0..section.len()).step_by(step) {
            for value in [section[word].wrapping_add(1), i32::MAX, i32::MIN] {
                let forged = changed(&save, |parts| parts[at][word] = value);
                let Ok(proved) = Sim::prove(&forged) else {
                    continue;
                };
                // The house of the player is only a name and a colour, and some commands do the
                // same a step later. The state is always the one that was played.
                assert!(
                    [SETUP, ORDERS].contains(&at),
                    "{at}: word {word} as {value}"
                );
                let state = &sections(&proved.save())[CORE..ORDERS];
                assert!(
                    *state == parts[CORE..ORDERS],
                    "{at}: word {word} as {value}"
                );
            }
        }
    }
}

#[test]
fn p3_words_too_many_or_too_few_are_refused() {
    let save = short().save();
    for at in 0..9 {
        let more = changed(&save, |parts| parts[at].push(0));
        assert_eq!(problem(&more), DAMAGED, "{at}");
        let fewer = changed(&save, |parts| {
            parts[at].pop();
        });
        assert_eq!(problem(&fewer), DAMAGED, "{at}");
    }
    assert_eq!(problem(&[]), Some(SaveProblem::NotASave));
    assert_eq!(problem(&[1, 2, 3]), Some(SaveProblem::NotASave));
    assert_eq!(problem(&save[..1]), DAMAGED);
    assert_eq!(problem(&save[..save.len() - 1]), DAMAGED);
    let mut longer = save.clone();
    longer.push(0);
    assert_eq!(problem(&longer), DAMAGED);
    let mut other = save.clone();
    other[1] = 2;
    assert_eq!(problem(&other), Some(SaveProblem::OtherFormat));
    // A wrong sum.
    let mut torn = save;
    *torn.last_mut().expect("word") ^= 1;
    assert_eq!(problem(&torn), DAMAGED);
}

// ---- P4 ----

/// Number of waiting commands, number of commands, then seven words each.
fn with_log(save: &[i32], change: impl FnOnce(&mut Vec<Vec<i32>>)) -> Vec<i32> {
    changed(save, |parts| {
        let orders = &mut parts[ORDERS];
        assert_eq!(orders[0], 0);
        let mut log: Vec<Vec<i32>> = orders[2..].chunks(7).map(<[i32]>::to_vec).collect();
        assert_eq!(log.len(), orders[1] as usize);
        change(&mut log);
        *orders = vec![0, log.len() as i32];
        orders.extend(log.concat());
    })
}

#[test]
fn p4_a_forged_list_of_commands_is_refused() {
    let sim = short();
    let save = sim.save();
    let last = sim.tick;
    assert_eq!(problem(&with_log(&save, |_| {})), None);
    type Change = fn(&mut Vec<Vec<i32>>, i32);
    let changes: [(&str, Change); 8] = [
        ("first left out", |log, _| drop(log.remove(0))),
        ("last left out", |log, _| drop(log.pop())),
        ("another place", |log, _| log[0][4] += 1),
        ("a minute later", |log, _| log[0][0] += MINUTE),
        ("two in another order", |log, _| log.swap(0, 1)),
        ("nonsense added", |log, last| {
            log.push(vec![last, 0, 999, 0, 0, 0, 0]);
        }),
        ("surrender added", |log, last| {
            log.push(vec![last, 0, command::SURRENDER, 0, 0, 0, 0]);
        }),
        ("command after the end added", |log, last| {
            log.push(vec![last + 1, 0, command::SURRENDER, 0, 0, 0, 0]);
        }),
    ];
    for (what, change) in changes {
        let forged = with_log(&save, |log| change(log, last));
        assert_eq!(problem(&forged), DAMAGED, "{what}");
    }
}

/// The match itself would be a real one, but nobody can have played it.
#[test]
fn p4_commands_in_the_name_of_the_computer_are_refused_without_a_replay() {
    let mut sim = short();
    sim.command(1, command::SURRENDER, 0, 0, 0, 0);
    assert_eq!(sim.winner, Some(0));
    let save = sim.save();
    assert!(Sim::load(&save).is_ok());
    assert_eq!(problem(&save), DAMAGED);
    assert_eq!(problem_before_the_map(&save), DAMAGED);
}

// ---- P5 ----

const LATEST: i32 = 100_000;
const LARGEST: usize = 262_144;

#[test]
fn p5_too_much_is_refused_without_a_replay() {
    let sim = short();
    let save = sim.save();
    let other_map = Some(SaveProblem::OtherMap);
    assert_eq!(problem_before_the_map(&save), other_map);

    let at = |tick| changed(&save, |parts| parts[CORE][0] = tick);
    assert_eq!(problem_before_the_map(&at(LATEST)), other_map);
    assert_eq!(problem_before_the_map(&at(LATEST + 1)), DAMAGED);
    assert_eq!(problem_before_the_map(&at(i32::MAX)), DAMAGED);
    assert_eq!(problem_before_the_map(&at(-1)), DAMAGED);

    let long = |length: usize| {
        let more = length - save.len();
        changed(&save, |parts| parts[2].extend(vec![0; more]))
    };
    assert_eq!(long(LARGEST).len(), LARGEST);
    assert_eq!(problem_before_the_map(&long(LARGEST)), other_map);
    let no_save = Some(SaveProblem::NotASave);
    assert_eq!(problem_before_the_map(&long(LARGEST + 1)), no_save);

    let mut waiting = Sim::load(&save).expect("sound save");
    let command = TimedCommand {
        tick: waiting.tick + 5,
        player: 0,
        kind: command::SURRENDER,
        operands: [0; 4],
    };
    waiting.schedule(command, 0);
    let waiting = waiting.save();
    assert!(Sim::load(&waiting).is_ok());
    assert_eq!(problem_before_the_map(&waiting), DAMAGED);
}

#[test]
fn p5_twenty_thousand_more_soldiers_are_refused() {
    let mut sim = short();
    let place = sim.castle(0).expect("castle").center();
    while sim.soldiers.len() < 20_000 {
        sim.spawn_squad(0, Troop::Spearman, place);
    }
    // Only as many as fit, or the length alone would be the reason.
    let mut save = sim.save();
    while save.len() > LARGEST {
        let squad = sim.squads.pop().expect("squad").id;
        sim.soldiers.retain(|soldier| soldier.squad != squad);
        save = sim.save();
    }
    assert!(sim.soldiers.len() > 15_000, "{}", sim.soldiers.len());
    assert!(Sim::load(&save).is_ok());
    assert_eq!(problem(&save), DAMAGED);
}

// ---- P6 ----

#[test]
fn p6_a_proved_match_goes_on_as_if_it_had_never_stopped() {
    for size in [Land::SMALL, Land::LARGE] {
        let mut sim = begin(size, Difficulty::Hard);
        play(&mut sim, 9 * MINUTE);
        let mut proved = Sim::prove(&sim.save()).expect("an honest save");
        for _ in 0..30 {
            let until = sim.tick + 100;
            play(&mut sim, until);
            play(&mut proved, until);
            assert_eq!(proved.checksums(), sim.checksums(), "{size}: {}", sim.tick);
        }
        assert_eq!(proved.save(), sim.save());
    }
}

// ---- P7 ----

#[test]
fn p7_old_events_are_not_told_again() {
    let mut sim = begin(Land::SMALL, Difficulty::Hard);
    play(&mut sim, 6 * MINUTE);
    assert!(sim.events.len() > 20, "{}", sim.events.len());
    let proved = Sim::prove(&sim.save()).expect("an honest save");
    assert!(proved.events.is_empty());
}

// ---- P8 ----

#[test]
fn p8_only_matches_that_the_game_offers_are_accepted_and_others_not_even_played() {
    let hard = Some(Difficulty::Hard);
    let full = Lineup {
        difficulty: hard,
        rival: None,
        houses: Some(houses()),
    };
    let cases = [
        ("as offered", land(Land::SMALL), full, None),
        (
            "second computer",
            land(Land::SMALL),
            Lineup {
                rival: hard,
                ..full
            },
            DAMAGED,
        ),
        (
            "no houses",
            land(Land::SMALL),
            Lineup {
                houses: None,
                ..full
            },
            DAMAGED,
        ),
        (
            "nobody to play against",
            land(Land::SMALL),
            Lineup {
                difficulty: None,
                ..full
            },
            DAMAGED,
        ),
        ("first land", Land::FIRST, full, DAMAGED),
    ];
    for (what, land, lineup, expected) in cases {
        let mut sim = Sim::with_lineup(land, SEED, lineup);
        for _ in 0..200 {
            sim.tick();
        }
        let save = sim.save();
        assert!(Sim::load(&save).is_ok(), "{what}");
        assert_eq!(problem(&save), expected, "{what}");
        let before = expected.or(Some(SaveProblem::OtherMap));
        assert_eq!(problem_before_the_map(&save), before, "{what}");
    }
}

/// The address offers up to four seats.
#[test]
fn p8_every_new_land_is_offered() {
    for size in [Land::SMALL, Land::LARGE] {
        for seats in 2..=4 {
            let land = Land::new(size, seats).expect("possible land");
            let mut sim = Sim::with_houses(land, SEED, Difficulty::Easy, houses());
            for _ in 0..50 {
                sim.tick();
            }
            assert_eq!(problem(&sim.save()), None, "{size} for {seats}");
        }
    }
}

// ---- For the display ----

#[test]
fn a_match_tells_how_it_was_set_up_also_after_it_was_proved() {
    let sim = begin(Land::LARGE, Difficulty::Hard);
    let [own, foe] = [House::Garbenau.id(), House::Quendelstein.id()];
    let setup = [SEED as i32, 2, 256, 2, own, foe];
    assert_eq!(sim.setup_words(), setup);
    let proved = Sim::prove(&sim.save()).expect("an honest save");
    assert_eq!(proved.setup_words(), setup);
    let alone = Sim::without_opponent(u32::MAX);
    assert_eq!(alone.setup_words(), [-1, -1, 96, 2, -1, -1]);
}

/// Long matches for measuring how long the browser needs:
/// `cargo test --test save_prove -- --ignored --nocapture print_long`
#[test]
#[ignore = "prints two long matches"]
fn print_long() {
    let saves = [Land::SMALL, Land::LARGE].map(|size| {
        let mut sim = begin(size, Difficulty::Hard);
        play(&mut sim, 40 * MINUTE);
        format!("{{\"tick\":{},\"save\":{:?}}}", sim.tick, sim.save())
    });
    println!("long [{}]", saves.join(","));
}
