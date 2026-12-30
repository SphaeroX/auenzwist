//! Matches with houses, letter and answer, natively, as a reference for `sim.wasm`:
//! `tests/support/native-houses.ts` starts this file and lets Node and the browsers play the same
//! commands again.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, MINUTE, Reason, SECOND, command};
use auenzwist_sim::houses::{House, Houses};
use auenzwist_sim::map::Land;
use auenzwist_sim::truce::Answer;
use builder::{Builder, STYLES};

const SEED: u32 = 21;
const LAST: i32 = 15 * MINUTE;
const STEP: i32 = 100;
/// From the letter to the answer, and from there to the save: the peace still holds.
const LATER: i32 = 10 * SECOND;

/// Side of the land, the houses of human and computer, level and answer. Every house writes once.
type Case = (i32, House, House, Difficulty, Answer);
const CASES: [Case; 4] = [
    (
        Land::SMALL,
        House::Binsenfurt,
        House::Sturmhut,
        Difficulty::Hard,
        Answer::Cede,
    ),
    (
        Land::SMALL,
        House::Sturmhut,
        House::Garbenau,
        Difficulty::Easy,
        Answer::Accept,
    ),
    (
        Land::LARGE,
        House::Garbenau,
        House::Quendelstein,
        Difficulty::Hard,
        Answer::Accept,
    ),
    (
        Land::LARGE,
        House::Quendelstein,
        House::Binsenfurt,
        Difficulty::Medium,
        Answer::Cede,
    ),
];

struct Played {
    sim: Sim,
    half: Vec<i32>,
    saved_at: i32,
    /// Checksums, letter and houses.
    sums: Vec<Vec<i32>>,
}

/// The player keeps the peace until it is over, then he attacks.
fn play((size, own, foe, difficulty, answer): Case) -> Played {
    let land = Land::new(size, 2).expect("possible land");
    let houses = Houses::new(own, foe).expect("two houses");
    let mut sim = Sim::with_houses(land, SEED, difficulty, houses);
    let (mut half, mut saved_at, mut sums) = (Vec::new(), 0, Vec::new());
    while sim.tick < LAST {
        let arrived = sim.letter().map(|letter| letter.arrived);
        if arrived == Some(sim.tick - LATER) {
            let given = sim.command(0, command::ANSWER_FEUD, answer.id(), 0, 0, 0);
            assert_eq!(given, Reason::Ok, "{foe:?}");
        }
        if arrived == Some(sim.tick - 2 * LATER) {
            assert!(sim.is_truce(), "{foe:?}: no peace any more");
            (half, saved_at) = (sim.save(), sim.tick);
        }
        let player = Builder {
            knights: true,
            refills: true,
            peace: arrived.is_none() || sim.is_truce(),
            style: STYLES[0],
        };
        player.think(&mut sim);
        sim.tick();
        sim.events.clear();
        if sim.tick % STEP == 0 {
            let mut sum = sim.checksums().words().to_vec();
            sum.extend(sim.letter_words());
            sum.extend(sim.house_words());
            sums.push(sum);
        }
    }
    Played {
        sim,
        half,
        saved_at,
        sums,
    }
}

/// The scenes are worth nothing without a feud behind the peace.
#[test]
fn every_letter_is_answered_and_blood_flows_after_the_peace() {
    for case in CASES {
        let (_, _, foe, _, answer) = case;
        let Played { sim, half, .. } = play(case);
        let letter = sim.letter().expect("letter");
        assert_eq!((letter.from, letter.answer), (1, Some(answer)), "{foe:?}");
        assert!(letter.has_grace && !sim.is_truce(), "{foe:?}");
        assert!(!half.is_empty(), "{foe:?}");
        assert!(sim.winner.is_none(), "{foe:?}: ended early");
        let fallen = sim.players[0].fallen + sim.players[1].fallen;
        assert!(fallen > 0, "{foe:?}: nobody fought");
    }
}

/// `cargo test --test houses_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints four matches"]
fn print_matches() {
    let matches = CASES.map(|case| {
        let (size, own, foe, difficulty, _) = case;
        let Played {
            sim,
            half,
            saved_at,
            sums,
        } = play(case);
        let commands: Vec<[i32; 7]> = sim
            .log()
            .iter()
            .map(|command| {
                let [a, b, c, d] = command.operands;
                [command.tick, command.player, command.kind, a, b, c, d]
            })
            .collect();
        let start = [SEED as i32, difficulty as i32, size, 2, own.id(), foe.id()];
        // Lists of integers look the same in Rust and JSON.
        format!(
            "{{\"start\":{start:?},\"commands\":{commands:?},\"savedAt\":{saved_at},\"half\":{half:?},\"sums\":{sums:?}}}"
        )
    });
    println!("houses [{}]", matches.join(","));
}
