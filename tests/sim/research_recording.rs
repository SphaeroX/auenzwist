//! Matches with research as a reference for `sim.wasm`, and saves for the page:
//! `tests/support/native-research.ts` starts this file and lets Node and the browser play the same
//! commands again. `docs/research/Task_18-research.md`, section 14.

#[path = "common/builder.rs"]
mod builder;
#[path = "common/research.rs"]
mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, MINUTE, Troop, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use builder::{Builder, STYLES};
use common::{grant, left, put, run, running, study};

const SEED: u32 = 1_809_000;
const LAST: i32 = 20 * MINUTE;
const STEP: i32 = 100;

type Case = (House, House, Difficulty);
const CASES: [Case; 2] = [
    (House::Quendelstein, House::Sturmhut, Difficulty::Medium),
    (House::Garbenau, House::Binsenfurt, Difficulty::Hard),
];

fn begin((own, foe, difficulty): Case) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let houses = Houses::new(own, foe).expect("two houses");
    let lineup = Lineup {
        difficulty: Some(difficulty),
        houses: Some(houses),
        ..Lineup::default()
    };
    Sim::with_research(land, SEED, lineup)
}

/// A scriptorium as soon as the barracks stand, then whatever can be paid.
fn think_and_study(sim: &mut Sim) {
    let player = Builder {
        knights: false,
        refills: false,
        peace: true,
        style: STYLES[2],
    };
    player.think(sim);
    if sim.tick % 40 != 20 || sim.winner.is_some() {
        return;
    }
    let has = |kind: Kind, share: bool| {
        let mut own = sim.buildings.iter().filter(|building| building.owner == 0);
        own.any(|building| building.kind == kind && (share || building.is_finished()))
    };
    if has(Kind::Barracks, false)
        && !has(Kind::Scriptorium, true)
        && let Some((x, y)) = sim.find_place(0, Kind::Scriptorium)
    {
        sim.command(0, command::BUILD, Kind::Scriptorium.id(), x, y, 0);
    }
    for advance in [
        Advance::Smithcraft,
        Advance::MarketOrder,
        Advance::MarchOrder,
    ] {
        if !sim.has(0, advance) && running(sim, 0).is_none() {
            study(sim, 0, advance);
        }
    }
}

struct Played {
    sim: Sim,
    half: Vec<i32>,
    saved_at: i32,
    /// Checksums and what the display learns of the research.
    sums: Vec<Vec<i32>>,
}

fn play(case: Case) -> Played {
    let mut sim = begin(case);
    let (mut half, mut saved_at, mut sums) = (Vec::new(), 0, Vec::new());
    while sim.tick < LAST && sim.winner.is_none() {
        // The scribes are in the middle of their work when the save is written.
        let is_halfway =
            running(&sim, 0).is_some_and(|project| project.left < project.advance.data().ticks);
        if half.is_empty() && is_halfway {
            (half, saved_at) = (sim.save(), sim.tick);
        }
        think_and_study(&mut sim);
        sim.tick();
        sim.events.clear();
        if sim.tick % STEP == 0 || sim.winner.is_some() {
            let mut sum = sim.checksums().words().to_vec();
            sum.extend(sim.research_words());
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

/// The scenes are worth nothing if nobody studies in them.
#[test]
fn both_sides_study_in_the_recorded_matches() {
    for case in CASES {
        let Played { sim, half, .. } = play(case);
        assert!(!half.is_empty(), "{case:?}");
        for player in 0..2 {
            assert!(sim.has(player, Advance::Smithcraft), "{case:?} {player}");
        }
    }
}

/// `cargo test --test research_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints two matches"]
fn print_matches() {
    let matches = CASES.map(|case| {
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
        let (own, foe, difficulty) = case;
        let start = [
            SEED as i32,
            difficulty as i32,
            Land::SMALL,
            2,
            own.id(),
            foe.id(),
        ];
        let last = sim.tick;
        // Lists of integers look the same in Rust and JSON.
        format!(
            "{{\"start\":{start:?},\"commands\":{commands:?},\"savedAt\":{saved_at},\"last\":{last},\"half\":{half:?},\"sums\":{sums:?}}}"
        )
    });
    println!("research [{}]", matches.join(","));
}

// ---- Matches for `tests/e2e/research.spec.ts` ----

/// On "mittel" with Sturmhut: the letter, and the first step after the peace.
const LETTER: i32 = 3300;
const END: i32 = 4200;

/// A town with a scriptorium and scribes, in the peace before the first feud.
fn town() -> Sim {
    let mut sim = begin(CASES[0]);
    sim.opponent = None;
    for kind in [Kind::Scriptorium, Kind::Barracks, Kind::IronMine] {
        put(&mut sim, 0, kind);
    }
    sim.players[0].goods = [120, 90, 10, 80, 60];
    run(&mut sim, 100);
    sim
}

/// The scribes are at work on the third step of trade.
fn busy() -> Sim {
    let mut sim = town();
    grant(&mut sim, 0, &[Advance::MarketOrder, Advance::Staple]);
    sim.players[0].goods[4] = 412;
    study(&mut sim, 0, Advance::TollRight);
    while left(&sim, 0) > 2000 {
        sim.tick();
    }
    sim
}

/// The player storms the castle of the opponent a few seconds after the page has appeared.
fn storm() -> Sim {
    let mut sim = town();
    grant(
        &mut sim,
        0,
        &[Advance::MarketOrder, Advance::Staple, Advance::Smithcraft],
    );
    grant(&mut sim, 1, &[Advance::Smithcraft]);
    // The letter comes and the peace ends in their own steps.
    for step in [LETTER, END] {
        sim.tick = step - 1;
        sim.tick();
    }
    sim.tick = 20 * MINUTE;
    let castle = sim.castle(1).expect("castle");
    let (id, middle) = (castle.id, castle.center());
    let home = sim.castle(0).expect("castle").center();
    let place = middle.towards(home, 7 * UNIT);
    for at in -1..=1 {
        let place = Point::new(place.x + at * 2 * UNIT, place.y);
        let squad = sim.spawn_squad(0, Troop::FootKnight, place);
        sim.command(0, command::ATTACK_BUILDING, squad, id, 0, 0);
    }
    let castle = sim.buildings.iter_mut().find(|building| building.id == id);
    castle.expect("castle").hp = 900;
    sim
}

/// Sturmhut writes at the first possible step: half a minute before its feud at 5:30.
const FIRST_LETTER: i32 = 3000;

/// The letter comes two seconds after the page has appeared, and three squads stand at the castle.
fn muster() -> Sim {
    let mut sim = town();
    let home = sim.castle(0).expect("castle").center();
    let foe = sim.castle(1).expect("castle").center();
    let place = home.towards(foe, 8 * UNIT);
    for at in -1..=1 {
        let place = Point::new(place.x + at * 3 * UNIT, place.y);
        sim.spawn_squad(0, Troop::ShieldBearer, place);
    }
    // What belongs to the later time comes in a step of its own.
    sim.tick = FIRST_LETTER - 21;
    sim.tick();
    sim
}

#[test]
fn the_prepared_matches_go_on_after_loading() {
    let mut calm = Sim::load(&town().save()).expect("save");
    run(&mut calm, 50);
    assert_eq!(study(&mut calm, 0, Advance::Smithcraft).id(), 0);
    let mut at_work = Sim::load(&busy().save()).expect("save");
    let before = left(&at_work, 0);
    run(&mut at_work, 10);
    assert_eq!(left(&at_work, 0), before - 20);
    let mut last = Sim::load(&storm().save()).expect("save");
    let begin = last.tick;
    while last.winner.is_none() && last.tick < begin + 2 * MINUTE {
        last.tick();
    }
    assert_eq!(last.winner, Some(0));
}

/// `cargo test --test research_recording -- --ignored --nocapture print_saves`
#[test]
#[ignore = "prints saves"]
fn print_saves() {
    println!(
        "saves {{\"town\":{:?},\"busy\":{:?},\"storm\":{:?},\"muster\":{:?}}}",
        town().save(),
        busy().save(),
        storm().save(),
        muster().save()
    );
}
