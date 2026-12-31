//! The market rights as numbers for the display, and matches they decide as a reference for
//! `sim.wasm`: `tests/support/native-rights.ts` starts this file and lets Node and the browser
//! play the same commands again. `docs/research/Task_17-full-match.md`, section 2.4.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, MINUTE, Order, SECOND, Troop, command};
use auenzwist_sim::houses::{House, Houses};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::rights::{Right, TAKING, TERM};
use builder::{Builder, STYLES};

fn houses() -> Houses {
    Houses::new(House::Sturmhut, House::Binsenfurt).expect("two houses")
}

/// On "mittel" with Binsenfurt: the letter, and the first step after the peace.
const LETTER: i32 = 3300;
const END: i32 = 4200;

fn small() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

/// The last step in which no right can be won, with a computer that does not think.
fn before_the_end() -> Sim {
    let mut sim = Sim::with_houses(small(), 7, Difficulty::Medium, houses());
    sim.opponent = None;
    sim.tick = LETTER - 1;
    sim.tick();
    assert!(sim.is_truce());
    sim.tick = END - 1;
    sim
}

const NOBODY: [i32; 4] = [-1, -1, 0, 0];

fn words(open: i32, markets: [[i32; 4]; 3], held: [i32; 2]) -> Vec<i32> {
    let mut words = vec![open];
    words.extend(markets.concat());
    words.extend(held);
    words
}

fn market(sim: &Sim, at: usize) -> Point {
    let (x, y) = sim.map.markets[at];
    Point::tile_center(x, y)
}

#[test]
fn nobody_holds_anything_before_the_peace_ends() {
    let mut sim = before_the_end();
    assert_eq!(sim.rights_words().to_vec(), words(0, [NOBODY; 3], [0; 2]));
    sim.tick();
    assert_eq!(sim.rights_words().to_vec(), words(1, [NOBODY; 3], [0; 2]));
}

#[test]
fn a_match_without_houses_never_opens_them() {
    let mut sim = Sim::new(7, Difficulty::Medium);
    sim.tick = 10 * MINUTE;
    // The first land has no markets at all.
    assert_eq!(sim.rights_words().to_vec(), words(0, [NOBODY; 3], [0; 2]));
}

#[test]
fn every_market_tells_owner_claimant_progress_and_whether_both_stand_there() {
    let mut sim = before_the_end();
    let (west, ford) = (market(&sim, 1), market(&sim, 2));
    sim.spawn_squad(0, Troop::Spearman, west);
    sim.tick();
    sim.tick();
    let taken = [NOBODY, [-1, 0, 2, 0], NOBODY];
    assert_eq!(sim.rights_words().to_vec(), words(1, taken, [0; 2]));

    sim.rights.rights[0] = Right {
        owner: Some(1),
        claimant: None,
        progress: 0,
    };
    sim.rights.rights[2] = Right {
        owner: Some(0),
        claimant: Some(1),
        progress: 30,
    };
    sim.rights.held = [17, 4];
    // Close enough to the market, too far from each other to begin a fight at once.
    sim.spawn_squad(0, Troop::Spearman, Point::new(ford.x + 4 * UNIT, ford.y));
    sim.spawn_squad(1, Troop::Spearman, Point::new(ford.x - 4 * UNIT, ford.y));
    let taken = [[1, -1, 0, 0], [-1, 0, 2, 0], [0, 1, 30, 1]];
    assert_eq!(sim.rights_words().to_vec(), words(1, taken, [17, 4]));
}

#[test]
fn they_can_still_be_read_after_the_victory() {
    let mut sim = before_the_end();
    sim.tick();
    for right in &mut sim.rights.rights {
        right.owner = Some(0);
    }
    sim.rights.held[0] = TERM - 1;
    sim.tick();
    assert_eq!(sim.winner, Some(0));
    let all = [[0, -1, 0, 0]; 3];
    assert_eq!(sim.rights_words().to_vec(), words(1, all, [TERM, 0]));
}

// ---- Matches for WebAssembly ----

const SEED: u32 = 21;
const LAST: i32 = 45 * MINUTE;
const STEP: i32 = 100;

/// Side of the land, houses of human and computer, level, and whether the human goes for the
/// markets. If he does not, the computer gets them.
type Case = (i32, House, House, Difficulty, bool);
const CASES: [Case; 2] = [
    (
        Land::SMALL,
        House::Garbenau,
        House::Quendelstein,
        Difficulty::Easy,
        true,
    ),
    (
        Land::SMALL,
        House::Quendelstein,
        House::Sturmhut,
        Difficulty::Medium,
        false,
    ),
];

struct Played {
    sim: Sim,
    half: Vec<i32>,
    saved_at: i32,
    /// Checksums, market rights and winner.
    sums: Vec<Vec<i32>>,
}

/// Sends one idle squad after the other to a market that is not his.
fn claim_markets(sim: &mut Sim) {
    if sim.tick % (4 * SECOND) != 0 || sim.rights_words()[0] == 0 {
        return;
    }
    for at in 0..3 {
        let place = market(sim, at);
        let mut own = sim.squads.iter().filter(|squad| squad.owner == 0);
        let is_cared_for = own.any(|squad| squad.target.within(place, 5 * UNIT));
        if sim.rights.rights[at].owner == Some(0) || is_cared_for {
            continue;
        }
        let idle = sim
            .squads
            .iter()
            .find(|squad| squad.owner == 0 && squad.order == Order::Idle && squad.refill.is_none());
        if let Some(id) = idle.map(|squad| squad.id) {
            sim.command(0, command::MOVE, id, place.x, place.y, 0);
        }
    }
}

fn play((size, own, foe, difficulty, claims): Case) -> Played {
    let land = Land::new(size, 2).expect("possible land");
    let houses = Houses::new(own, foe).expect("two houses");
    let mut sim = Sim::with_houses(land, SEED, difficulty, houses);
    let (mut half, mut saved_at, mut sums) = (Vec::new(), 0, Vec::new());
    while sim.tick < LAST && sim.winner.is_none() {
        // Somebody is about to take a market when the save is written.
        let is_taking = sim
            .rights
            .rights
            .iter()
            .any(|right| right.progress > TAKING / 2);
        if half.is_empty() && is_taking {
            (half, saved_at) = (sim.save(), sim.tick);
        }
        let player = Builder {
            knights: true,
            refills: true,
            peace: true,
            style: STYLES[0],
        };
        player.think(&mut sim);
        if claims {
            claim_markets(&mut sim);
        }
        sim.tick();
        sim.events.clear();
        if sim.tick % STEP == 0 || sim.winner.is_some() {
            let mut sum = sim.checksums().words().to_vec();
            sum.extend(sim.rights_words());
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

/// The scenes are worth nothing if the rights do not decide them.
#[test]
fn each_side_wins_one_match_by_its_rights() {
    for case in CASES {
        let (_, _, foe, _, claims) = case;
        let Played { sim, half, .. } = play(case);
        let winner = usize::from(!claims);
        assert_eq!(sim.winner, Some(winner), "{foe:?}");
        assert_eq!(sim.rights.held[winner], TERM, "{foe:?}");
        assert!(!half.is_empty(), "{foe:?}");
    }
}

/// `cargo test --test rights_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints two matches"]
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
        let last = sim.tick;
        // Lists of integers look the same in Rust and JSON.
        format!(
            "{{\"start\":{start:?},\"commands\":{commands:?},\"savedAt\":{saved_at},\"last\":{last},\"half\":{half:?},\"sums\":{sums:?}}}"
        )
    });
    println!("rights [{}]", matches.join(","));
}

// ---- Matches shortly before their end, for `tests/e2e/rights.spec.ts` ----

/// Before the term ends or the castle falls, the page needs time to appear.
const BEFORE: i32 = 12 * SECOND;

/// A match in which one side holds all three until shortly before the end of its term.
fn before_victory(owner: usize) -> Sim {
    let mut sim = before_the_end();
    sim.tick();
    for right in &mut sim.rights.rights {
        right.owner = Some(owner);
    }
    sim.rights.held[owner] = TERM - BEFORE;
    // Later than the beginning of the term.
    sim.tick = END + TERM;
    sim
}

/// The opponent holds two markets, the player storms his castle.
fn before_conquest() -> Sim {
    let mut sim = before_the_end();
    sim.tick();
    sim.rights.rights[0].owner = Some(0);
    sim.rights.rights[1].owner = Some(1);
    sim.rights.rights[2].owner = Some(1);
    sim.tick = END + TERM;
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

fn run_on(mut sim: Sim) -> Sim {
    let end = sim.tick + 2 * MINUTE;
    while sim.winner.is_none() && sim.tick < end {
        sim.tick();
    }
    sim
}

#[test]
fn the_prepared_matches_end_in_their_way_also_after_loading() {
    for (sim, winner, by_rights) in [
        (before_victory(0), 0, true),
        (before_victory(1), 1, true),
        (before_conquest(), 0, false),
    ] {
        let begin = sim.tick;
        let sim = run_on(Sim::load(&sim.save()).expect("save"));
        assert_eq!(sim.winner, Some(winner));
        assert_eq!(sim.rights.held[winner] == TERM, by_rights);
        assert_eq!((0..2).all(|house| sim.castle(house).is_some()), by_rights);
        let steps = sim.tick - begin;
        assert!((50..=300).contains(&steps), "{steps} steps");
    }
}

/// `cargo test --test rights_recording -- --ignored --nocapture print_saves`
#[test]
#[ignore = "prints saves"]
fn print_saves() {
    let mut open = before_the_end();
    open.tick = END - 5 * SECOND;
    println!(
        "saves {{\"open\":{:?},\"won\":{:?},\"lost\":{:?},\"stormed\":{:?}}}",
        open.save(),
        before_victory(0).save(),
        before_victory(1).save(),
        before_conquest().save()
    );
}
