//! The letter that announces the first feud, the peace until its grace is over and the answers:
//! `docs/research/Task_16-opponent-war.md`, section 7. The expected steps are from its section 9.
//! How often a player wins who cedes the pastures:
//! `cargo test --release --test truce -- --ignored --nocapture`, `CEDE_SEEDS=1200000-1200100`
//! and `CEDE_LEVELS=medium,hard` choose others.

#[path = "common/builder.rs"]
mod builder;
#[path = "common/script.rs"]
mod script;
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::checksum::{fold, xxh64};
use auenzwist_sim::data::{
    COINS, Difficulty, EventKind, FOOD, Kind, MINUTE, Order, Reason, Troop, WOOD, command,
};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::siege::{Blaze, GearKind};
use auenzwist_sim::truce::{Answer, Letter};
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Foe, Part, SaveProblem, Sim, pack_tile};
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicU32, Ordering};
use walls::{Tile, order, piece_at, run, squad};

/// First feud on "mittel", and what follows from it.
const FEUD: i32 = 3600;
const LETTER: i32 = 3300;
const END: i32 = 4200;
const CEDED_END: i32 = 4800;
const ACCEPT: i32 = 0;
const CEDE: i32 = 1;
/// Tiles around a hostile castle where nobody may march to.
const NEAR: i32 = 16;
/// Far away from both castles.
const MIDDLE: Tile = (64, 64);

fn small() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

/// Binsenfurt is the house whose first feud comes in the time of its level.
fn houses() -> Houses {
    Houses::new(House::Sturmhut, House::Binsenfurt).expect("two houses")
}

fn drawn(difficulty: Difficulty) -> Sim {
    Sim::with_houses(small(), 7, difficulty, houses())
}

/// Level grass, and nobody who thinks.
fn level() -> Sim {
    let mut sim = drawn(Difficulty::Medium);
    sim.opponent = None;
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    for player in &mut sim.players {
        player.goods = [2000; 5];
    }
    // Any change of buildings makes the simulation work out the ground again.
    let id = sim.add_building(0, Kind::House, 1, 1, 0, true);
    order(&mut sim, 0, command::DEMOLISH, [id, 0, 0]);
    for player in 0..2 {
        let (x, y) = (MIDDLE.0 * UNIT, MIDDLE.1 * UNIT);
        let castle = center(&sim, player);
        assert!(!Point::new(x, y).within(castle, 30 * UNIT));
    }
    sim
}

/// The step in which the letter comes.
fn arrive(sim: &mut Sim) {
    sim.tick = LETTER - 1;
    sim.tick();
}

/// Level grass in the first step of the peace.
fn peace() -> Sim {
    let mut sim = level();
    arrive(&mut sim);
    assert!(sim.is_truce());
    sim
}

fn center(sim: &Sim, player: usize) -> Point {
    sim.castle(player).expect("castle").center()
}

/// So many tiles from the middle of a castle towards the middle of the land.
fn off(sim: &Sim, player: usize, tiles: i32) -> Point {
    off_units(sim, player, tiles * UNIT)
}

fn off_units(sim: &Sim, player: usize, way: i32) -> Point {
    let castle = center(sim, player);
    let inwards = if castle.x < MIDDLE.0 * UNIT { 1 } else { -1 };
    Point::new(castle.x + inwards * way, castle.y)
}

fn move_to(sim: &mut Sim, player: usize, squad: i32, to: Point) -> Reason {
    order(sim, player, command::MOVE, [squad, to.x, to.y])
}

fn answer(sim: &mut Sim, player: usize, value: i32) -> Reason {
    order(sim, player, command::ANSWER_FEUD, [value, 0, 0])
}

fn letters(sim: &Sim) -> Vec<(usize, i32)> {
    let events = sim.events.iter();
    let letters = events.filter(|event| event.kind == EventKind::FeudLetter);
    letters.map(|event| (event.owner, event.value)).collect()
}

/// Hit points of everybody and everything.
fn health(sim: &Sim) -> BTreeMap<i32, i32> {
    let men = sim.soldiers.iter().map(|man| (man.id, man.hp));
    let buildings = sim.buildings.iter().map(|b| (b.id, b.hp));
    let pieces = sim.walls.pieces.iter().map(|piece| (piece.id, piece.hp));
    let gear = sim.walls.craft.gear.iter().map(|gear| (gear.id, gear.hp));
    men.chain(buildings).chain(pieces).chain(gear).collect()
}

/// Whoever lost something, or is gone.
fn harmed(before: &BTreeMap<i32, i32>, sim: &Sim) -> Vec<i32> {
    let now = health(sim);
    let is_harmed = |id: &i32, hp: &i32| now.get(id).is_none_or(|left| left < hp);
    let harmed = before.iter().filter(|(id, hp)| is_harmed(id, hp));
    harmed.map(|(&id, _)| id).collect()
}

// ---- The letter ----

#[test]
fn a_letter_comes_thirty_seconds_before_the_first_feud() {
    for (difficulty, feud) in [
        (Difficulty::Easy, 4800),
        (Difficulty::Medium, FEUD),
        (Difficulty::Hard, 3300),
    ] {
        let mut sim = drawn(difficulty);
        sim.tick = feud - 302;
        sim.tick();
        assert_eq!((sim.letter(), sim.truce_end()), (None, None));
        assert!(letters(&sim).is_empty() && !sim.is_truce());
        sim.tick();
        let letter = sim.letter().expect("a letter");
        let expected = Letter {
            from: 1,
            arrived: feud - 300,
            has_grace: true,
            answer: None,
        };
        assert_eq!(letter, expected, "{difficulty:?}");
        assert_eq!(sim.truce_end(), Some(feud + 600));
        assert!(sim.is_truce());
        assert_eq!(letters(&sim), [(1, House::Binsenfurt.id())]);
        run(&mut sim, 1500);
        assert_eq!(sim.letter(), Some(expected), "one letter in a match");
        assert_eq!(letters(&sim).len(), 1);
    }
}

#[test]
fn a_letter_that_comes_late_does_not_make_the_peace_longer() {
    let mut sim = level();
    sim.tick = FEUD - 1;
    sim.tick();
    assert_eq!(sim.letter().expect("a letter").arrived, FEUD);
    assert_eq!(sim.truce_end(), Some(END));
    assert!(sim.is_truce());
    let mut sim = level();
    sim.tick = END;
    sim.tick();
    assert!(sim.letter().is_some_and(|letter| !letter.has_grace));
    assert!(!sim.is_truce());
}

#[test]
fn a_match_without_houses_knows_neither_letter_nor_peace() {
    let level = Some(Difficulty::Medium);
    let matches = [
        Sim::new(7, Difficulty::Medium),
        Sim::on(small(), 7, level),
        Sim::with_lineup(
            small(),
            7,
            Lineup {
                difficulty: level,
                rival: level,
                houses: None,
            },
        ),
        // Two people write no letters.
        Sim::with_lineup(
            small(),
            7,
            Lineup {
                houses: Some(houses()),
                ..Lineup::default()
            },
        ),
    ];
    for (at, mut sim) in matches.into_iter().enumerate() {
        let place = off(&sim, 0, 6);
        let id = sim.spawn_squad(0, Troop::Spearman, place);
        let castle = sim.castle(1).expect("castle").id;
        for tick in [LETTER - 1, LETTER, FEUD, END - 1, END] {
            sim.tick = tick;
            assert_eq!(answer(&mut sim, 0, CEDE), Reason::UnknownTarget);
            let reason = order(&mut sim, 0, command::ATTACK_BUILDING, [id, castle, 0]);
            assert_ne!(reason, Reason::Truce, "match {at}, step {tick}");
            sim.tick();
            assert!(sim.letter().is_none() && !sim.is_truce(), "match {at}");
            assert!(letters(&sim).is_empty(), "match {at}");
        }
    }
}

/// Only in measurements. Whoever feuds first writes, and no computer answers.
#[test]
fn of_two_computers_only_the_first_one_writes() {
    // Both of these come a minute later than their level, so they are equally early.
    let late = Houses::new(House::Garbenau, House::Quendelstein).expect("two houses");
    for (rival, difficulty, pair, from, feud) in [
        (Difficulty::Hard, Difficulty::Easy, houses(), 0, 3300 - 600),
        (Difficulty::Easy, Difficulty::Hard, houses(), 1, 3300),
        (Difficulty::Hard, Difficulty::Hard, late, 0, 3300 + 600),
    ] {
        let lineup = Lineup {
            difficulty: Some(difficulty),
            rival: Some(rival),
            houses: Some(pair),
        };
        let mut sim = Sim::with_lineup(small(), 7, lineup);
        script::play(&mut sim, &[], feud + 700);
        let letter = sim.letter().expect("a letter");
        assert_eq!((letter.from, letter.arrived), (from, feud - 300));
        assert_eq!(letter.answer, None);
        assert_eq!(sim.truce_end(), Some(feud + 600));
        assert_eq!(letters(&sim).len(), 1);
    }
}

// ---- Peace ----

/// Two sides in the middle of the land with something of everything.
struct Front {
    sim: Sim,
    /// Of both sides, one squad for each kind of order.
    spears: [i32; 2],
    sappers: [i32; 2],
    houses: [i32; 2],
    pieces: [i32; 2],
    rams: [i32; 2],
    shelters: [i32; 2],
}

/// In a step of the peace, or after it. The first side holds the north.
fn front(tick: i32) -> Front {
    let mut sim = peace();
    sim.tick = tick;
    let both = |of: &mut dyn FnMut(usize, i32) -> i32| [of(0, -1), of(1, 1)];
    let (x, y) = MIDDLE;
    let spears = both(&mut |side, way| squad(&mut sim, side, Troop::Spearman, (x, y + 3 * way)));
    let sappers = both(&mut |side, way| squad(&mut sim, side, Troop::Sapper, (x - 8, y + 7 * way)));
    let houses = both(&mut |side, way| {
        let y = y + 9 * way;
        sim.add_building(side, Kind::House, x + 9, y, 0, true)
    });
    let pieces = both(&mut |side, way| sim.put_piece(side, x - 8, y + 2 * way, WallPart::Wall));
    let rams = both(&mut |side, way| {
        let (kind, at) = (GearKind::Ram, (x + 3, y + 5 * way));
        let crew = squad(&mut sim, side, Troop::Spearman, at);
        sim.put_gear(side, kind, Point::tile_center(at.0, at.1), crew, 0)
    });
    let shelters = both(&mut |side, way| {
        let place = Point::tile_center(x - 3, y + 5 * way);
        sim.put_gear(side, GearKind::Shelter, place, 0, 0)
    });
    Front {
        sim,
        spears,
        sappers,
        houses,
        pieces,
        rams,
        shelters,
    }
}

/// Every order that harms the other side, with its operands.
fn attacks(front: &Front, side: usize) -> Vec<(&'static str, i32, [i32; 4])> {
    let foe = 1 - side;
    let way = if side == 0 { -1 } else { 1 };
    let (x, y) = MIDDLE;
    let spears = front.spears[side];
    let foe_piece = front.pieces[foe];
    let near = pack_tile((x, y + 2 * way));
    let site = pack_tile((x - 8, y + 4 * way));
    let ram = GearKind::Ram.id();
    let sappers = front.sappers[side];
    vec![
        (
            "squad",
            command::ATTACK_SQUAD,
            [spears, front.spears[foe], 0, 0],
        ),
        (
            "building",
            command::ATTACK_BUILDING,
            [spears, front.houses[foe], 0, 0],
        ),
        ("wall", command::ATTACK_WALL, [spears, foe_piece, 0, 0]),
        (
            "gear",
            command::ATTACK_GEAR,
            [spears, front.shelters[foe], 0, 0],
        ),
        (
            "ram",
            command::USE_GEAR,
            [front.rams[side], foe_piece, 0, 0],
        ),
        (
            "new ram",
            command::BUILD_GEAR,
            [sappers, ram, site, foe_piece],
        ),
        ("pitch", command::THROW, [spears, 0, near, 0]),
        ("bees", command::THROW, [spears, 1, near, 0]),
    ]
}

/// The same answer as `plan_siege` gives, and a refused order changes nothing.
fn give(sim: &mut Sim, side: usize, kind: i32, operands: [i32; 4]) -> Reason {
    let is_planned = matches!(
        kind,
        command::BUILD_GEAR
            | command::USE_GEAR
            | command::TAKE_GEAR
            | command::THROW
            | command::DOUSE
    );
    let planned = is_planned.then(|| sim.plan_siege(side as i32, kind, operands));
    let before = sim.save();
    let [a, b, c, d] = operands;
    let answer = sim.command(side as i32, kind, a, b, c, d);
    if let Some(planned) = planned {
        assert_eq!(planned, answer, "planned, order {kind} of {side}");
    }
    if answer != Reason::Ok {
        assert_eq!(sim.save(), before, "refused, order {kind} of {side}");
    }
    answer
}

#[test]
fn nobody_may_attack_until_the_last_step_of_the_peace() {
    for side in 0..2 {
        let count = attacks(&front(END), side).len();
        for at in 0..count {
            for (tick, expected) in [
                (LETTER, Reason::Truce),
                (END - 1, Reason::Truce),
                (END, Reason::Ok),
            ] {
                let mut front = front(tick);
                let (what, kind, operands) = attacks(&front, side)[at];
                let answer = give(&mut front.sim, side, kind, operands);
                assert_eq!(answer, expected, "{what} of side {side}, step {tick}");
            }
        }
    }
}

/// What makes no sense has its old answer also in peace.
#[test]
fn the_peace_hides_no_other_reason() {
    let mut front = front(LETTER);
    let [own, foe] = front.spears;
    let sim = &mut front.sim;
    for (squad, goal, expected) in [
        (own, 999_999, Reason::UnknownTarget),
        (999_999, foe, Reason::UnknownTarget),
        (foe, own, Reason::NotYours),
        (own, own, Reason::UnknownTarget),
    ] {
        let answer = give(sim, 0, command::ATTACK_SQUAD, [squad, goal, 0, 0]);
        assert_eq!(answer, expected);
    }
}

#[test]
fn stones_may_be_kept_ready_but_not_thrown_in_peace() {
    let mut sim = peace();
    for x in 60..=68 {
        sim.put_piece(0, x, 64, WallPart::Wall);
    }
    let id = siege::guard(&mut sim, Troop::Spearman, MIDDLE);
    assert!(sim.is_truce());
    let plan = |sim: &mut Sim| sim.plan_siege(0, command::DROP_STONES, [id, 1, 0, 0]);
    assert_eq!(plan(&mut sim), Reason::Truce);
    assert_eq!(siege::stones(&mut sim, 0, id, true), Reason::Truce);
    assert_eq!(siege::stones(&mut sim, 0, id, false), Reason::Ok);
    sim.tick = END;
    assert_eq!(plan(&mut sim), Reason::Ok);
    assert_eq!(siege::stones(&mut sim, 0, id, true), Reason::Ok);
}

#[test]
fn nobody_marches_to_the_hostile_castle_in_peace() {
    for side in 0..2 {
        let mut sim = peace();
        let place = off(&sim, side, 8);
        let id = sim.spawn_squad(side, Troop::Spearman, place);
        let foe = 1 - side;
        let edge = off_units(&sim, foe, NEAR * UNIT);
        let beyond = off_units(&sim, foe, NEAR * UNIT + 1);
        for tick in [LETTER, END - 1] {
            sim.tick = tick;
            for tiles in [6, 10, NEAR] {
                let place = off(&sim, foe, tiles);
                let answer = give(&mut sim, side, command::MOVE, [id, place.x, place.y, 0]);
                assert_eq!(answer, Reason::Truce, "{tiles} tiles, step {tick}");
            }
            // The same with the tile that the player chose.
            let meant = pack_tile(edge.tile());
            let answer = give(&mut sim, side, command::MOVE, [id, edge.x, edge.y, meant]);
            assert_eq!(answer, Reason::Truce);
            assert_eq!(move_to(&mut sim, side, id, beyond), Reason::Ok);
            let place = off(&sim, foe, NEAR + 1);
            assert_eq!(move_to(&mut sim, side, id, place), Reason::Ok);
            // At home everybody goes where he likes.
            let home = off(&sim, side, 7);
            assert_eq!(move_to(&mut sim, side, id, home), Reason::Ok);
            assert_eq!(
                order(&mut sim, side, command::RETREAT, [id, 0, 0]),
                Reason::Ok
            );
        }
        sim.tick = END;
        assert_eq!(move_to(&mut sim, side, id, edge), Reason::Ok);
    }
}

/// A click on something blocked means a place beside it. That place counts.
#[test]
fn the_place_that_a_squad_really_gets_counts() {
    let (mut pushed_in, mut pushed_out) = (0, 0);
    // Four tiles wide, more on this or on that side of the line that nobody may cross.
    for shift in -3..=-1 {
        let mut sim = peace();
        let start = off(&sim, 0, 8);
        let id = sim.spawn_squad(0, Troop::Spearman, start);
        let castle = center(&sim, 1);
        let edge = off(&sim, 1, NEAR);
        let (x, y) = edge.tile();
        sim.add_building(1, Kind::Barracks, x + shift, y - 2, 0, true);
        let is_near = |place: Point| place.within(castle, NEAR * UNIT);
        for step_y in -14..=14 {
            for step_x in -14..=14 {
                let click = Point::new(edge.x + step_x * UNIT / 4, edge.y + step_y * UNIT / 4);
                let before = sim.squad(id).expect("squad").target;
                let answer = move_to(&mut sim, 0, id, click);
                let target = sim.squad(id).expect("squad").target;
                if answer == Reason::Ok {
                    assert!(!is_near(target), "{click:?} leads to {target:?}");
                    pushed_out += i32::from(is_near(click));
                } else {
                    assert_eq!((answer, target), (Reason::Truce, before));
                    pushed_in += i32::from(!is_near(click));
                }
            }
        }
    }
    assert!(
        pushed_in > 0 && pushed_out > 0,
        "{pushed_in}, {pushed_out}: nothing was shifted"
    );
}

/// Every other order that sends a squad there. `near` and `far` are places of the other side.
#[test]
fn no_other_order_leads_to_the_hostile_castle_in_peace() {
    let kinds = [
        "shelter", "ram", "crew", "fire", "mend", "crown", "site", "fight",
    ];
    for what in kinds {
        for (tiles, tick, expected) in [
            (NEAR - 2, LETTER, Reason::Truce),
            (NEAR + 4, LETTER, Reason::Ok),
            (NEAR - 2, END, Reason::Ok),
        ] {
            let mut sim = peace();
            sim.tick = tick;
            let place = off(&sim, 1, tiles);
            let start = off(&sim, 1, 24);
            let id = sim.spawn_squad(0, Troop::Sapper, start);
            let (x, y) = place.tile();
            let tile = pack_tile((x, y));
            let (kind, operands) = match what {
                "shelter" | "ram" => {
                    let gear = if what == "ram" {
                        GearKind::Ram
                    } else {
                        GearKind::Shelter
                    };
                    (command::BUILD_GEAR, [id, gear.id(), tile, 0])
                }
                "crew" => {
                    let gear = sim.put_gear(0, GearKind::Ram, place, 0, 0);
                    (command::TAKE_GEAR, [id, gear, 0, 0])
                }
                "fire" => {
                    sim.light(place);
                    (command::DOUSE, [id, tile, 0, 0])
                }
                "mend" => {
                    let piece = sim.put_piece(0, x, y, WallPart::Wall);
                    let mut pieces = sim.walls.pieces.iter_mut();
                    let found = pieces.find(|found| found.id == piece).expect("piece");
                    found.hp /= 2;
                    (command::MEND_WALL, [id, piece, 0, 0])
                }
                "crown" => {
                    for y in y - 3..=y + 3 {
                        sim.put_piece(0, x, y, WallPart::Tower);
                    }
                    (command::MOVE, [id, place.x, place.y, 0])
                }
                "site" => {
                    let site = sim.add_building(0, Kind::House, x, y, 0, false);
                    (command::ATTACK_BUILDING, [id, site, 0, 0])
                }
                _ => {
                    let foe = sim.spawn_squad(1, Troop::Spearman, place);
                    let expected = if tick < END {
                        Reason::Truce
                    } else {
                        Reason::Ok
                    };
                    let operands = [id, foe, 0, 0];
                    let answer = give(&mut sim, 0, command::ATTACK_SQUAD, operands);
                    assert_eq!(answer, expected, "fight, {tiles} tiles");
                    continue;
                }
            };
            let answer = give(&mut sim, 0, kind, operands);
            assert_eq!(answer, expected, "{what}, {tiles} tiles, step {tick}");
        }
    }
}

/// Gear and the place beside it where its crew stands: neither may lie at the hostile castle. A
/// building pushes the crew aside, to this or to that side of the line.
#[test]
fn neither_gear_nor_its_crew_comes_to_the_hostile_castle_in_peace() {
    let (mut only_gear, mut only_crew) = (0, 0);
    for shift in -4..=0 {
        for step in 0..4 {
            let send = |tick: i32| {
                let mut sim = peace();
                let start = off(&sim, 1, 26);
                let id = sim.spawn_squad(0, Troop::Spearman, start);
                let (x, y) = off(&sim, 1, NEAR).tile();
                sim.add_building(1, Kind::Barracks, x + shift, y - 2, 0, true);
                let place = Point::tile_center(x + shift + step, y);
                let gear = sim.put_gear(0, GearKind::Ram, place, 0, 0);
                sim.tick = tick;
                let answer = give(&mut sim, 0, command::TAKE_GEAR, [id, gear, 0, 0]);
                let is_near = |place: Point| place.within(center(&sim, 1), NEAR * UNIT);
                let target = sim.squad(id).expect("squad").target;
                (answer, is_near(place), is_near(target))
            };
            let (answer, is_gear_near, is_crew_near) = send(END);
            assert_eq!(answer, Reason::Ok);
            let expected = if is_gear_near || is_crew_near {
                Reason::Truce
            } else {
                Reason::Ok
            };
            assert_eq!(send(LETTER).0, expected, "{shift}, {step}");
            only_gear += i32::from(is_gear_near && !is_crew_near);
            only_crew += i32::from(is_crew_near && !is_gear_near);
        }
    }
    assert!(only_gear > 0 && only_crew > 0, "{only_gear}, {only_crew}");
}

/// Else it would burn before their eyes. Nobody goes anywhere for it.
#[test]
fn whoever_stands_beside_a_fire_puts_it_out_in_peace() {
    let mut sim = peace();
    let place = off(&sim, 1, 10);
    let id = sim.spawn_squad(0, Troop::Spearman, place);
    let start = off(&sim, 1, 24);
    let far = sim.spawn_squad(0, Troop::Spearman, start);
    sim.light(place);
    let tile = pack_tile(place.tile());
    let from_afar = give(&mut sim, 0, command::DOUSE, [far, tile, 0, 0]);
    assert_eq!(from_afar, Reason::Truce);
    let beside = give(&mut sim, 0, command::DOUSE, [id, tile, 0, 0]);
    assert_eq!(beside, Reason::Ok);
}

/// Both sides see their own gate open and that of the other one shut. What the display asks
/// counts for whoever asks, whoever was thought about last.
#[test]
fn a_plan_sees_the_land_with_the_eyes_of_whoever_asks() {
    for side in 0..2 {
        let mut sim = peace();
        walls::ring(&mut sim, side, MIDDLE, 9, WallPart::Wall);
        sim.put_piece(side, MIDDLE.0, MIDDLE.1 + 9, WallPart::Gate);
        let own = squad(&mut sim, side, Troop::Sapper, MIDDLE);
        let foe = squad(&mut sim, 1 - side, Troop::Sapper, (MIDDLE.0, MIDDLE.1 + 18));
        run(&mut sim, 2);
        let ram = GearKind::Ram.id();
        let outside = pack_tile((MIDDLE.0 + 14, MIDDLE.1));
        let inside = pack_tile((MIDDLE.0 + 2, MIDDLE.1));
        for _ in 0..2 {
            let mut plan = |side: usize, squad: i32, tile: i32| {
                sim.plan_siege(side as i32, command::BUILD_GEAR, [squad, ram, tile, 0])
            };
            assert_eq!(plan(side, own, outside), Reason::Ok, "{side}");
            assert_eq!(plan(1 - side, foe, inside), Reason::Unreachable, "{side}");
            // The other squad is looked at last in every other step.
            sim.tick();
        }
    }
}

/// A ring with its own gate reaches up to the circle around the hostile castle, and the ram is to
/// stand right outside of both. Through a gate that is shut the crew would have to stay inside,
/// too near the castle.
#[test]
fn a_plan_in_peace_does_not_depend_on_whom_the_land_was_shown_to() {
    for side in 0..2 {
        let mut sim = peace();
        let (x, y) = off(&sim, 1 - side, 11).tile();
        walls::ring(&mut sim, side, (x, y), 5, WallPart::Wall);
        sim.put_piece(side, x, y + 5, WallPart::Gate);
        let own = squad(&mut sim, side, Troop::Sapper, (x, y));
        squad(&mut sim, 1 - side, Troop::Sapper, MIDDLE);
        let place = off(&sim, 1 - side, 18).tile();
        // The other squad is looked at last in every other step.
        for _ in 0..4 {
            sim.tick();
            let build = [own, GearKind::Ram.id(), pack_tile(place), 0];
            let answer = sim.plan_siege(side as i32, command::BUILD_GEAR, build);
            assert_eq!(answer, Reason::Ok, "{side} in {}", sim.tick);
        }
    }
}

/// Sends a squad past the castle of the other side, from one free place to another, and lets it
/// walk until it is before the gate.
fn walk_past(sim: &mut Sim, side: usize, kind: Troop) -> i32 {
    let gate = off(sim, 1 - side, 8);
    let start = Point::new(gate.x, gate.y - 20 * UNIT);
    let id = sim.spawn_squad(side, kind, start);
    let goal = Point::new(gate.x, gate.y + 20 * UNIT);
    assert_eq!(move_to(sim, side, id, goal), Reason::Ok);
    walk_to_gate(sim, side, id);
    id
}

fn walk_to_gate(sim: &mut Sim, side: usize, id: i32) {
    let castle = center(sim, 1 - side);
    while !sim
        .squad(id)
        .expect("squad")
        .anchor
        .within(castle, 10 * UNIT)
    {
        assert!(sim.is_truce(), "never before the gate");
        sim.tick();
    }
}

/// Whoever goes past may not halt before the gate and wait there for the end.
#[test]
fn nobody_halts_before_the_hostile_castle_in_peace() {
    for side in 0..2 {
        for holds in [1, 0] {
            let mut sim = peace();
            let id = walk_past(&mut sim, side, Troop::Spearman);
            let halt = [id, holds, 0, 0];
            assert_eq!(give(&mut sim, side, command::HOLD, halt), Reason::Truce);
            // On its way home it is the same.
            let home = order(&mut sim, side, command::RETREAT, [id, 0, 0]);
            assert_eq!(home, Reason::Ok);
            assert_eq!(give(&mut sim, side, command::HOLD, halt), Reason::Truce);
            sim.tick = END;
            assert_eq!(give(&mut sim, side, command::HOLD, halt), Reason::Ok);

            // Anywhere else everybody halts where he likes.
            let mut sim = peace();
            let id = squad(&mut sim, side, Troop::Spearman, MIDDLE);
            let away = Point::tile_center(MIDDLE.0, MIDDLE.1 + 10);
            assert_eq!(move_to(&mut sim, side, id, away), Reason::Ok);
            run(&mut sim, 20);
            let halt = [id, holds, 0, 0];
            assert_eq!(give(&mut sim, side, command::HOLD, halt), Reason::Ok);
        }
    }
}

/// Work beyond the castle that is called off is no way to halt there either.
#[test]
fn whoever_has_nothing_to_do_any_more_goes_home_from_the_hostile_castle() {
    for (tick, goes_home) in [(LETTER, true), (END, false)] {
        let mut sim = peace();
        let id = walk_past(&mut sim, 0, Troop::Sapper);
        let place = sim.squad(id).expect("squad").anchor;
        let (x, y) = Point::new(place.x, place.y + 24 * UNIT).tile();
        let site = sim.add_building(0, Kind::House, x, y, 0, false);
        let work = order(&mut sim, 0, command::ATTACK_BUILDING, [id, site, 0]);
        assert_eq!(work, Reason::Ok);
        let torn = order(&mut sim, 0, command::DEMOLISH, [site, 0, 0]);
        assert_eq!(torn, Reason::Ok);
        sim.tick = sim.tick.max(tick);
        // Everybody looks for something to do every five steps.
        run(&mut sim, 5);
        let order = sim.squad(id).expect("squad").order;
        assert_eq!(order == Order::Retreat, goes_home, "{order:?}");
        assert_eq!(order == Order::Idle, !goes_home, "{order:?}");
    }
}

/// Sappers who have mended a piece go on to the next one by themselves, but not there.
#[test]
fn nobody_goes_on_to_the_hostile_castle_by_himself_in_peace() {
    for (tick, goes_on) in [(LETTER, false), (END, true)] {
        let mut sim = peace();
        sim.tick = tick;
        let edge = off(&sim, 1, NEAR);
        let (x, y) = edge.tile();
        let castle = center(&sim, 1);
        // Two pieces outside, two inside.
        let away = if edge.x > castle.x { 1 } else { -1 };
        let pieces =
            [3, 2, -1, -2].map(|step| sim.put_piece(0, x + step * away, y, WallPart::Wall));
        for piece in &mut sim.walls.pieces {
            piece.hp -= 60;
        }
        let start = off(&sim, 1, 22);
        let id = sim.spawn_squad(0, Troop::Sapper, start);
        let answer = order(&mut sim, 0, command::MEND_WALL, [id, pieces[0], 0]);
        assert_eq!(answer, Reason::Ok);
        let mut goals = Vec::new();
        for _ in 0..700 {
            sim.tick();
            if let Some(Foe::Wall(piece)) = sim.squad(id).expect("squad").goal
                && goals.last() != Some(&piece)
            {
                goals.push(piece);
            }
        }
        assert!(goals.contains(&pieces[1]), "{goals:?}");
        let is_inside = |goal: &i32| pieces[2..].contains(goal);
        assert_eq!(goals.iter().any(is_inside), goes_on, "{goals:?}");
    }
}

/// Everything that can do harm by itself, each in a scene of its own.
fn danger(sim: &mut Sim, what: &str) {
    let (x, y) = MIDDLE;
    let wall = |sim: &mut Sim, part: WallPart| {
        for x in 58..=70 {
            let here = if x == MIDDLE.0 { part } else { WallPart::Wall };
            sim.put_piece(0, x, MIDDLE.1, here);
        }
        piece_at(sim, MIDDLE)
    };
    let manned = |sim: &mut Sim, kind: GearKind, at: Tile, goal: i32| {
        let crew = squad(sim, 1, Troop::Spearman, at);
        let place = Point::tile_center(at.0, at.1);
        sim.put_gear(1, kind, place, crew, goal);
    };
    match what {
        "men" => {
            squad(sim, 0, Troop::Spearman, (x, y));
            squad(sim, 1, Troop::FootKnight, (x, y + 2));
        }
        "holding men" => {
            for (side, y) in [(0, y), (1, y + 1)] {
                let id = squad(sim, side, Troop::Spearman, (x, y));
                order(sim, side, command::HOLD, [id, 1, 0]);
            }
        }
        "archers" => {
            squad(sim, 0, Troop::Archer, (x, y));
            let id = squad(sim, 1, Troop::Spearman, (x, y + 6));
            order(sim, 1, command::HOLD, [id, 1, 0]);
        }
        "castle" => {
            let place = off(sim, 0, 8);
            let id = sim.spawn_squad(1, Troop::Spearman, place);
            order(sim, 1, command::HOLD, [id, 1, 0]);
        }
        "tower" => {
            sim.add_building(0, Kind::Tower, x, y, 0, true);
            let id = squad(sim, 1, Troop::Spearman, (x, y + 5));
            order(sim, 1, command::HOLD, [id, 1, 0]);
        }
        "house" => {
            sim.add_building(0, Kind::House, x, y, 0, true);
            squad(sim, 1, Troop::Spearman, (x, y + 5));
        }
        "ram" => {
            let gate = wall(sim, WallPart::Gate);
            manned(sim, GearKind::Ram, (x, y + 1), gate);
        }
        "ram without a goal" => {
            wall(sim, WallPart::Gate);
            manned(sim, GearKind::Ram, (x, y + 1), 0);
        }
        "sling" => {
            let gate = wall(sim, WallPart::Gate);
            manned(sim, GearKind::Sling, (x, y + 9), gate);
        }
        "sling without a goal" => {
            let id = squad(sim, 0, Troop::Spearman, (x, y));
            order(sim, 0, command::HOLD, [id, 1, 0]);
            manned(sim, GearKind::Sling, (x, y + 10), 0);
        }
        "gear" => {
            manned(sim, GearKind::Sling, (x, y), 0);
            let id = squad(sim, 0, Troop::Sapper, (x, y + 1));
            order(sim, 0, command::HOLD, [id, 1, 0]);
        }
        "stones" => {
            wall(sim, WallPart::Wall);
            let id = siege::guard(sim, Troop::Spearman, MIDDLE);
            sim.walls.craft.droppers.push(id);
            let id = squad(sim, 1, Troop::Sapper, (x, y + 1));
            order(sim, 1, command::HOLD, [id, 1, 0]);
        }
        _ => unreachable!("{what}"),
    }
}

#[test]
fn nobody_and_nothing_is_harmed_in_peace() {
    for what in [
        "men",
        "holding men",
        "archers",
        "castle",
        "tower",
        "house",
        "ram",
        "ram without a goal",
        "sling",
        "sling without a goal",
        "gear",
        "stones",
    ] {
        let mut sim = peace();
        danger(&mut sim, what);
        let before = health(&sim);
        while sim.tick < END - 1 {
            sim.tick();
            let harmed = harmed(&before, &sim);
            assert!(harmed.is_empty(), "{what}, step {}: {harmed:?}", sim.tick);
            assert!(sim.projectiles.is_empty(), "{what}: arrows");
            assert!(sim.walls.craft.stones.is_empty(), "{what}: stones");
        }
        run(&mut sim, 400);
        assert!(!harmed(&before, &sim).is_empty(), "{what} is no danger");
    }
}

/// The ram stands ready and has its goal, but its crew takes it nowhere.
#[test]
fn a_crew_waits_with_its_ram_until_the_end_of_the_peace() {
    let mut sim = peace();
    let (x, y) = MIDDLE;
    let gate = sim.put_piece(0, x, y, WallPart::Gate);
    let crew = squad(&mut sim, 1, Troop::Spearman, (x, y + 8));
    let place = Point::tile_center(x, y + 8);
    sim.put_gear(1, GearKind::Ram, place, crew, gate);
    let target = |sim: &Sim| sim.squad(crew).expect("squad").target;
    let stays = target(&sim);
    while sim.tick < END - 1 {
        sim.tick();
        assert_eq!(target(&sim), stays, "step {}", sim.tick);
    }
    run(&mut sim, 20);
    assert_ne!(target(&sim), stays);
}

/// Hostile men nearby are no reason to lay down the tools.
#[test]
fn sappers_work_on_beside_hostile_men_in_peace() {
    let mut sim = peace();
    let (x, y) = MIDDLE;
    let site = sim.add_building(0, Kind::Barracks, x, y, 0, false);
    let id = squad(&mut sim, 0, Troop::Sapper, (x + 2, y + 5));
    let foe = squad(&mut sim, 1, Troop::Spearman, (x + 2, y + 7));
    order(&mut sim, 1, command::HOLD, [foe, 1, 0]);
    let work = order(&mut sim, 0, command::ATTACK_BUILDING, [id, site, 0]);
    assert_eq!(work, Reason::Ok);
    run(&mut sim, 30);
    let built = |sim: &Sim| sim.building(site).expect("site").built;
    let before = built(&sim);
    run(&mut sim, 30);
    let foe = sim.squad(id).expect("squad").foe;
    assert_eq!(foe, Some(Foe::Building(site)));
    assert!(built(&sim) > before);
}

#[test]
fn nobody_leans_a_ladder_against_a_hostile_wall_in_peace() {
    let mut sim = peace();
    for x in 58..=70 {
        sim.put_piece(0, x, MIDDLE.1, WallPart::Wall);
    }
    let goal = piece_at(&sim, MIDDLE);
    let at = (MIDDLE.0, MIDDLE.1 + 1);
    let crew = squad(&mut sim, 1, Troop::Spearman, at);
    let place = Point::tile_center(at.0, at.1);
    let id = sim.put_gear(1, GearKind::Ladder, place, crew, goal);
    let is_up = |sim: &Sim| siege::gear(sim, id).is_some_and(|gear| gear.is_standing());
    while sim.tick < END - 1 {
        sim.tick();
        assert!(!is_up(&sim) && sim.walls.craft.shown == [false; 2]);
    }
    run(&mut sim, 60);
    assert!(is_up(&sim));
}

/// Whoever was sent off before keeps away. Whoever only goes past may.
#[test]
fn gear_is_not_brought_to_the_hostile_castle_in_peace() {
    let mut sim = peace();
    let start = off(&sim, 1, 24);
    let crew = sim.spawn_squad(0, Troop::Spearman, start);
    let place = off(&sim, 1, 12);
    sim.put_gear(0, GearKind::Shelter, place, crew, 0);
    let castle = center(&sim, 1);
    while sim.tick < LETTER + 300 {
        sim.tick();
        let target = sim.squad(crew).expect("squad").target;
        assert!(!target.within(castle, NEAR * UNIT), "step {}", sim.tick);
    }
}

/// Any orders of both sides, over and over. Nothing is harmed and nobody is sent to a castle.
#[test]
fn whatever_is_ordered_the_peace_holds() {
    for seed in 0..4_u32 {
        let mut front = front(LETTER);
        for (side, way) in [(0, -1), (1, 1)] {
            for (at, kind) in [Troop::Archer, Troop::FootKnight, Troop::MountedKnight]
                .into_iter()
                .enumerate()
            {
                let x = MIDDLE.0 + 10 + 3 * at as i32;
                squad(&mut front.sim, side, kind, (x, MIDDLE.1 + 2 * way));
            }
            let near = off(&front.sim, side, 10);
            front.sim.spawn_squad(side, Troop::Spearman, near);
        }
        let sim = &mut front.sim;
        let before = health(sim);
        let mut state = seed.wrapping_mul(7919).wrapping_add(17);
        let mut draw = |below: i32| {
            state = state.wrapping_mul(1_103_515_245).wrapping_add(12_345);
            ((state >> 8) % below as u32) as i32
        };
        let mut accepted = 0;
        while sim.tick < END - 1 {
            for side in 0..2 {
                let kind = 5 + draw(29);
                // These take people or walls away for good.
                let is_loss = matches!(kind, command::SURRENDER | command::DISMISS);
                if is_loss {
                    continue;
                }
                let ids: Vec<i32> = before.keys().copied().collect();
                let squads: Vec<i32> = sim.squads.iter().map(|squad| squad.id).collect();
                let own = sim.squads.iter().filter(|squad| squad.owner == side);
                let own: Vec<i32> = own.map(|squad| squad.id).collect();
                let squad = own[draw(own.len() as i32) as usize];
                let other = squads[draw(squads.len() as i32) as usize];
                let thing = ids[draw(ids.len() as i32) as usize];
                let own = center(sim, draw(2) as usize);
                let place = Point::new(
                    (own.x + (draw(60) - 30) * UNIT).clamp(0, 127 * UNIT),
                    (own.y + (draw(60) - 30) * UNIT).clamp(0, 127 * UNIT),
                );
                let tile = pack_tile(place.tile());
                let goal = if draw(2) == 0 { other } else { thing };
                let operands = match kind {
                    command::MOVE => [squad, place.x, place.y, draw(2) * tile],
                    command::BUILD_GEAR => [squad, draw(4), tile, draw(2) * goal],
                    command::THROW => [squad, draw(2), tile, 0],
                    command::DOUSE => [squad, tile, 0, 0],
                    command::USE_GEAR => [thing, goal, 0, 0],
                    _ => [squad, goal, draw(3), 0],
                };
                let [a, b, c, d] = operands;
                let targets: BTreeMap<i32, Point> =
                    sim.squads.iter().map(|s| (s.id, s.target)).collect();
                if sim.command(side as i32, kind, a, b, c, d) != Reason::Ok {
                    continue;
                }
                accepted += 1;
                let castle = center(sim, 1 - side);
                for squad in sim.squads.iter().filter(|squad| squad.owner == side) {
                    let is_sent = targets.get(&squad.id) != Some(&squad.target);
                    let is_there = squad.target.within(castle, NEAR * UNIT);
                    assert!(!(is_sent && is_there), "order {kind}: {operands:?}");
                }
            }
            sim.tick();
            let mut harmed = harmed(&before, sim);
            // Gear that nobody serves falls apart, also in peace.
            harmed.retain(|id| !front.shelters.contains(id) && !front.rams.contains(id));
            assert!(harmed.is_empty(), "seed {seed}, step {}", sim.tick);
            assert_eq!(sim.players.each_ref().map(|p| p.harm_done), [0; 2]);
        }
        assert!(accepted > 200, "only {accepted} orders");
    }
}

// ---- Whoever has taken up arms before ----

#[test]
fn an_attack_before_the_letter_costs_the_grace() {
    for side in 0..2 {
        let mut sim = level();
        let (x, y) = MIDDLE;
        let house = sim.add_building(1 - side, Kind::House, x, y, 0, true);
        let id = squad(&mut sim, side, Troop::Spearman, (x, y + 14));
        sim.tick = LETTER - 10;
        let answer = order(&mut sim, side, command::ATTACK_BUILDING, [id, house, 0]);
        assert_eq!(answer, Reason::Ok);
        run(&mut sim, 10);
        let letter = sim.letter().expect("a letter");
        assert!(!letter.has_grace && !sim.is_truce());
        assert_eq!(sim.truce_end(), None);
        assert_eq!(letters(&sim).len(), 1);
        for value in [ACCEPT, CEDE] {
            let refused = self::answer(&mut sim, 0, value);
            assert_eq!(refused, Reason::UnknownTarget);
        }
        run(&mut sim, 300);
        assert!(sim.players[side].harm_done > 0, "the attack goes on");
        assert_eq!(sim.letter(), Some(letter));
    }
}

#[test]
fn whoever_stands_at_the_hostile_castle_or_marches_there_gets_no_grace() {
    for side in 0..2 {
        for (tiles, goal, has_grace) in [
            (10, None, false),
            (NEAR - 1, None, false),
            (NEAR + 6, None, true),
            (NEAR + 20, Some(NEAR - 1), false),
            (NEAR + 20, Some(NEAR + 2), true),
        ] {
            let mut sim = level();
            let place = off(&sim, 1 - side, tiles);
            let id = sim.spawn_squad(side, Troop::Spearman, place);
            order(&mut sim, side, command::HOLD, [id, 1, 0]);
            sim.tick = LETTER - 1;
            if let Some(goal) = goal {
                let to = off(&sim, 1 - side, goal);
                assert_eq!(move_to(&mut sim, side, id, to), Reason::Ok);
            }
            sim.tick();
            let letter = sim.letter().expect("a letter");
            assert_eq!(letter.has_grace, has_grace, "{side}: {tiles}, {goal:?}");
        }
    }
}

/// The middle of the squad is still outside, but not all of its men.
#[test]
fn a_single_man_at_the_hostile_castle_costs_the_grace() {
    for (tiles, has_grace) in [(NEAR - 1, false), (NEAR + 1, true)] {
        let mut sim = level();
        let place = off(&sim, 1, NEAR + 3);
        let id = sim.spawn_squad(0, Troop::Spearman, place);
        let man = off(&sim, 1, tiles);
        sim.tick = LETTER - 1;
        let mut men = sim.soldiers.iter_mut();
        men.find(|man| man.squad == id).expect("a man").pos = man;
        sim.tick();
        let letter = sim.letter().expect("a letter");
        assert_eq!(letter.has_grace, has_grace, "{tiles} tiles");
    }
}

/// What may still come of a fight that nobody has fallen in, each by itself.
#[test]
fn what_is_left_of_a_fight_costs_the_grace() {
    for side in 0..2 {
        for (what, has_grace) in [
            ("nothing", true),
            ("just fought", false),
            ("fought long ago", true),
            ("burning gear", false),
            ("burning wall", false),
            ("man on a hostile wall", false),
        ] {
            let mut sim = level();
            let (x, y) = MIDDLE;
            // Eight seconds after its last blow a squad is no longer in battle.
            sim.tick = LETTER - if what == "fought long ago" { 120 } else { 40 };
            match what {
                "just fought" | "fought long ago" => {
                    let id = squad(&mut sim, side, Troop::Spearman, (x, y));
                    let foe = squad(&mut sim, 1 - side, Troop::Spearman, (x, y + 1));
                    let hp: i32 = sim.soldiers.iter().map(|man| man.hp).sum();
                    let until = sim.tick + 30;
                    while sim.soldiers.iter().map(|man| man.hp).sum::<i32>() == hp {
                        assert!(sim.tick < until, "no blow");
                        sim.tick();
                    }
                    // The others are gone before anybody falls.
                    sim.squads.retain(|squad| squad.id != foe);
                    sim.soldiers.retain(|man| man.squad != foe);
                    assert!(sim.squad(id).is_some());
                }
                "burning gear" => {
                    let place = Point::tile_center(x, y);
                    sim.put_gear(side, GearKind::Shelter, place, 0, 0);
                    sim.tick = LETTER - 1;
                    sim.walls.craft.gear[0].burn = 50;
                }
                "burning wall" => {
                    let piece = sim.put_piece(side, x, y, WallPart::Palisade);
                    // It has done no harm yet.
                    sim.tick = LETTER - 1;
                    let until = LETTER + 50;
                    sim.walls.craft.blazes.push(Blaze { piece, until });
                }
                "man on a hostile wall" => {
                    // No ladder leads there any more.
                    for x in 60..=68 {
                        sim.put_piece(1 - side, x, y, WallPart::Wall);
                    }
                    sim.tick = LETTER - 1;
                    sim.walls.craft.shown[side] = true;
                }
                _ => {}
            }
            let left = LETTER - sim.tick;
            run(&mut sim, left);
            let quiet = sim.players.iter().all(|p| p.fallen == 0);
            assert!(quiet && sim.projectiles.is_empty(), "{what}");
            let letter = sim.letter().expect("a letter");
            assert_eq!(letter.has_grace, has_grace, "{side}: {what}");
        }
    }
}

/// Every trace of a fight, on both sides.
#[test]
fn whatever_still_harms_somebody_costs_the_grace() {
    for side in 0..2 {
        for what in [
            "nothing", "fallen", "harm", "arrow", "pitch", "bees", "stone", "ram", "ladder",
        ] {
            let mut sim = level();
            sim.tick = LETTER - 20;
            let (x, y) = MIDDLE;
            let id = squad(&mut sim, side, Troop::Spearman, (x, y + 3));
            match what {
                "nothing" => {}
                "fallen" => sim.players[side].fallen = 1,
                "harm" => sim.players[side].harm_done = 1,
                "arrow" => {
                    squad(&mut sim, side, Troop::Archer, (x, y - 4));
                    squad(&mut sim, 1 - side, Troop::Spearman, (x, y - 10));
                }
                "pitch" => assert_eq!(siege::pitch(&mut sim, side, id, (x, y)), Reason::Ok),
                "bees" => assert_eq!(siege::bees(&mut sim, side, id, (x, y)), Reason::Ok),
                "stone" => {
                    sim.drop_stone(side, Point::tile_center(x, y));
                    let stone = sim.walls.craft.stones.last_mut().expect("a stone");
                    stone.lands = LETTER + 30;
                }
                "ram" => {
                    let piece = sim.put_piece(1 - side, x + 20, y, WallPart::Gate);
                    let place = Point::tile_center(x, y + 3);
                    let ram = sim.put_gear(side, GearKind::Ram, place, id, piece);
                    assert_eq!(siege::use_gear(&mut sim, side, ram, piece), Reason::Ok);
                }
                _ => {
                    for x in 60..=68 {
                        sim.put_piece(1 - side, x, y, WallPart::Wall);
                    }
                    let piece = piece_at(&sim, MIDDLE);
                    let place = Point::tile_center(x, y + 1);
                    let ladder = sim.put_gear(side, GearKind::Ladder, place, 0, piece);
                    assert!(sim.raise_ladder(ladder));
                }
            }
            run(&mut sim, 20);
            assert_eq!(sim.tick, LETTER);
            let letter = sim.letter().expect("a letter");
            assert_eq!(letter.has_grace, what == "nothing", "{side}: {what}");
        }
    }
}

/// A fire that nobody threw is no act of war, and both may still put it out.
#[test]
fn men_at_work_and_fires_of_nobody_do_not_cost_the_grace() {
    let mut sim = level();
    let (x, y) = MIDDLE;
    sim.tick = LETTER - 20;
    sim.light(Point::tile_center(x, y));
    let site = sim.add_building(0, Kind::House, x + 6, y, 0, false);
    let id = squad(&mut sim, 0, Troop::Sapper, (x + 4, y + 4));
    let answer = order(&mut sim, 0, command::ATTACK_BUILDING, [id, site, 0]);
    assert_eq!(answer, Reason::Ok);
    run(&mut sim, 20);
    assert!(sim.is_truce());
    let built = sim.building(site).map(|site| site.built);
    run(&mut sim, 30);
    assert!(sim.building(site).map(|site| site.built) > built);
    assert_eq!(
        sim.squad(id).expect("squad").goal,
        Some(Foe::Building(site))
    );
}

// ---- Answers ----

#[test]
fn whoever_accepts_changes_nothing_but_cannot_cede_any_more() {
    let mut sim = peace();
    assert_eq!(answer(&mut sim, 0, ACCEPT), Reason::Ok);
    assert_eq!(sim.letter().and_then(|l| l.answer), Some(Answer::Accept));
    assert_eq!(sim.truce_end(), Some(END));
    for value in [CEDE, ACCEPT] {
        assert_eq!(answer(&mut sim, 0, value), Reason::UnknownTarget);
    }
    sim.tick = END - 1;
    assert!(sim.is_truce());
    sim.tick();
    assert!(!sim.is_truce());
    assert_eq!(income(&mut sim, 600), [[4, 4], [4, 4]]);
}

/// Wood and food that the castles of both sides bring in so many steps.
fn income(sim: &mut Sim, ticks: i32) -> [[i32; 2]; 2] {
    // The people must not eat it.
    for player in &mut sim.players {
        player.goods = [50; 5];
    }
    let got = |sim: &Sim| {
        let of = |player: usize| sim.players[player].received;
        [0, 1].map(|player| [of(player)[WOOD], of(player)[FOOD]])
    };
    let before = got(sim);
    run(sim, ticks);
    let now = got(sim);
    [0, 1].map(|side| [0, 1].map(|good| now[side][good] - before[side][good]))
}

#[test]
fn whoever_cedes_has_two_days_more_and_no_food_from_his_castle() {
    let mut sim = peace();
    assert_eq!(income(&mut sim, 600), [[4, 4], [4, 4]]);
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::Ok);
    assert_eq!(sim.letter().and_then(|l| l.answer), Some(Answer::Cede));
    assert_eq!(sim.truce_end(), Some(CEDED_END));
    for value in [CEDE, ACCEPT] {
        assert_eq!(answer(&mut sim, 0, value), Reason::UnknownTarget);
    }
    assert_eq!(income(&mut sim, 600), [[4, 0], [4, 4]]);
    // The peace holds until then, and the price is paid for ever.
    let place = off(&sim, 0, 8);
    let id = sim.spawn_squad(0, Troop::Spearman, place);
    let castle = sim.castle(1).expect("castle").id;
    for (tick, expected) in [(CEDED_END - 1, Reason::Truce), (CEDED_END, Reason::Ok)] {
        sim.tick = tick;
        let answer = order(&mut sim, 0, command::ATTACK_BUILDING, [id, castle, 0]);
        assert_eq!(answer, expected);
    }
    order(&mut sim, 0, command::RETREAT, [id, 0, 0]);
    sim.tick = 20 * MINUTE;
    assert_eq!(income(&mut sim, 600), [[4, 0], [4, 4]]);
}

/// Without a price ceding won 7.6 more matches of 100 on "schwer", and 5 are allowed.
#[test]
fn ceding_costs_forty_coins_and_accepting_nothing() {
    let mut sim = peace();
    sim.players[0].goods[COINS] = 39;
    let before = sim.save();
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::NotEnoughGoods);
    assert_eq!(sim.save(), before, "refused");
    // What is asked first counts first.
    assert_eq!(answer(&mut sim, 1, CEDE), Reason::NotYours);
    sim.players[0].goods[COINS] = 40;
    let theirs = sim.players[1].goods;
    let mut left = sim.players[0].goods;
    left[COINS] = 0;
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::Ok);
    assert_eq!(sim.players[0].goods, left);
    assert_eq!(sim.players[1].goods, theirs, "nobody gets them");
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::UnknownTarget);

    let mut sim = peace();
    sim.players[0].goods = [0; 5];
    assert_eq!(answer(&mut sim, 0, ACCEPT), Reason::Ok);
    assert_eq!(sim.players[0].goods, [0; 5]);
}

#[test]
fn only_the_receiver_answers_and_only_in_time() {
    let mut sim = level();
    sim.tick = LETTER - 1;
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::UnknownTarget);
    sim.tick();
    assert_eq!(answer(&mut sim, 1, CEDE), Reason::NotYours);
    assert_eq!(answer(&mut sim, 1, ACCEPT), Reason::NotYours);
    assert_eq!(answer(&mut sim, 2, CEDE), Reason::UnknownTarget);
    for value in [-1, 2, i32::MIN, i32::MAX] {
        assert_eq!(answer(&mut sim, 0, value), Reason::UnknownTarget);
    }
    assert_eq!(sim.letter().expect("a letter").answer, None);
    sim.tick = END;
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::UnknownTarget);
    assert_eq!(sim.truce_end(), Some(END));
    sim.tick = END - 1;
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::Ok);
}

// ---- The computer ----

/// Medium computer with an army at home that is large enough for its first feud. It does not
/// grow, and nobody is there to defend himself.
fn ready_to_march(difficulty: Difficulty) -> (Sim, Vec<i32>) {
    let mut sim = drawn(difficulty);
    sim.players[1].goods = [0; 5];
    let place = off(&sim, 1, 6);
    let ids = [0; 4].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
    (sim, ids.to_vec())
}

/// Squads of the computer far from home, or with an order that leads away.
fn leaves(sim: &Sim, ids: &[i32]) -> bool {
    let home = center(sim, 1);
    ids.iter().filter_map(|&id| sim.squad(id)).any(|squad| {
        let is_away = matches!(squad.order, Order::Move | Order::Attack);
        !squad.anchor.within(home, 14 * UNIT) || (is_away && !squad.target.within(home, 14 * UNIT))
    })
}

fn departure(sim: &mut Sim, ids: &[i32], until: i32) -> i32 {
    while !leaves(sim, ids) {
        assert!(sim.tick < until && sim.winner.is_none(), "nobody marches");
        sim.tick();
    }
    sim.tick
}

#[test]
fn without_an_answer_the_feud_begins_exactly_at_the_end() {
    for difficulty in [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard] {
        let end = difficulty.data().first_feud + 600;
        let (mut sim, ids) = ready_to_march(difficulty);
        sim.tick = end - 901;
        assert_eq!(departure(&mut sim, &ids, end + 10), end, "{difficulty:?}");
    }
}

/// The computer comes no later than in a match without houses.
#[test]
fn the_letter_does_not_put_the_first_attack_off() {
    let (mut sim, ids) = ready_to_march(Difficulty::Medium);
    let mut old = Sim::on(small(), 7, Some(Difficulty::Medium));
    old.players[1].goods = [0; 5];
    let place = off(&old, 1, 6);
    for _ in 0..4 {
        old.spawn_squad(1, Troop::Spearman, place);
    }
    (sim.tick, old.tick) = (LETTER - 1, LETTER - 1);
    let first = departure(&mut sim, &ids, END + 10);
    assert_eq!(departure(&mut old, &ids, END + 10), first);
}

/// Told by the snapshot as well.
#[test]
fn ceding_puts_off_a_departure_that_was_announced_already() {
    const FEUD_AT: usize = 9;
    let (mut sim, ids) = ready_to_march(Difficulty::Medium);
    arrive(&mut sim);
    sim.opponent.as_mut().expect("computer").feud = Some(4000);
    assert_eq!(sim.snapshot()[FEUD_AT], END, "not before the end");
    run(&mut sim, 400);
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::Ok);
    assert_eq!(sim.snapshot()[FEUD_AT], CEDED_END);
    let departure = departure(&mut sim, &ids, CEDED_END + 10);
    assert_eq!(departure, CEDED_END);
    // Later ones are announced a minute before, without peace.
    sim.opponent.as_mut().expect("computer").feud = Some(CEDED_END + 500);
    assert_eq!(sim.snapshot()[FEUD_AT], CEDED_END + 500);
    assert!(!sim.is_truce());
}

/// The announcement names the seconds until he really marches.
#[test]
fn an_announcement_in_a_longer_peace_tells_the_true_time() {
    let (mut sim, _) = ready_to_march(Difficulty::Medium);
    arrive(&mut sim);
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::Ok);
    while sim.opponent.as_ref().expect("computer").feud.is_none() {
        assert!(sim.tick < END, "no announcement");
        sim.tick();
    }
    let news = sim
        .events
        .iter()
        .find(|event| event.kind == EventKind::Feud);
    assert_eq!(news.expect("news").value, (CEDED_END - sim.tick) / 10);
}

/// The first squad of a hostile army near a village keeps the weaker side at its castle. In
/// peace nobody is a danger: it lets go, and announces its feud.
#[test]
fn a_computer_that_kept_together_lets_go_in_peace() {
    let mut sim = drawn(Difficulty::Hard);
    sim.players[1].goods = [0; 5];
    let place = off(&sim, 1, 6);
    let ids = [0; 3].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
    let village = off(&sim, 1, 24).tile();
    sim.add_building(1, Kind::Well, village.0, village.1, 0, true);
    let camp = off(&sim, 1, 26);
    for _ in 0..6 {
        let id = sim.spawn_squad(0, Troop::FootKnight, camp);
        order(&mut sim, 0, command::HOLD, [id, 1, 0]);
    }
    let holds = |sim: &Sim| {
        let mut squads = ids.iter().filter_map(|&id| sim.squad(id));
        squads.any(|squad| squad.order == Order::Hold)
    };
    let (letter, end) = (3000, 3900);
    sim.tick = letter - 200;
    while sim.tick < letter - 1 {
        sim.tick();
    }
    assert!(holds(&sim), "nobody keeps together");
    run(&mut sim, 20);
    assert!(sim.is_truce(), "{:?}", sim.letter());
    assert!(!holds(&sim), "they still hold in peace");
    while sim.tick < end - 1 {
        sim.tick();
        assert!(!leaves(&sim, &ids), "step {}", sim.tick);
    }
    assert!(sim.opponent.as_ref().expect("computer").feud.is_some());
    // The danger is there again, so the army waits as in any other feud.
    run(&mut sim, 60);
    assert!(holds(&sim) && !leaves(&sim, &ids));
}

/// An announced army waits for a safe castle two minutes at most. They count from the end.
#[test]
fn the_army_waits_for_a_safe_castle_from_the_end_of_the_peace() {
    let mut sim = drawn(Difficulty::Hard);
    sim.players[1].goods = [0; 5];
    let place = off(&sim, 1, 6);
    for _ in 0..2 {
        sim.spawn_squad(1, Troop::Spearman, place);
    }
    sim.tick = 2999;
    sim.tick();
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::Ok);
    let end = sim.truce_end().expect("an end");
    assert_eq!(end, 4500);
    sim.opponent.as_mut().expect("computer").feud = Some(3100);
    sim.tick = end - 20;
    // Strangers may stand there without a march, for example from barracks nearby.
    let camp = off(&sim, 1, 15);
    for _ in 0..6 {
        let id = sim.spawn_squad(0, Troop::FootKnight, camp);
        order(&mut sim, 0, command::HOLD, [id, 1, 0]);
    }
    let feud = |sim: &Sim| sim.opponent.as_ref().expect("computer").feud;
    while sim.tick < end + 2 * MINUTE - 1 {
        sim.tick();
        assert_eq!(feud(&sim), Some(3100), "called off at {}", sim.tick);
    }
    run(&mut sim, 1);
    assert_eq!(feud(&sim), None);
}

// ---- Saves ----

#[test]
fn a_match_loaded_in_the_middle_of_the_peace_goes_on_the_same() {
    for value in [None, Some(ACCEPT), Some(CEDE)] {
        let mut sim = drawn(Difficulty::Medium);
        for _ in 0..13 {
            script::play(&mut sim, &[], 300);
            if sim.tick == 3600
                && let Some(value) = value
            {
                assert_eq!(answer(&mut sim, 0, value), Reason::Ok);
            }
            let words = sim.save();
            let mut loaded = Sim::load(&words).expect("loads");
            assert_eq!(loaded.letter(), sim.letter());
            assert_eq!(loaded.save(), words);
            run(&mut loaded, 300);
            let mut other = Sim::load(&words).expect("loads");
            run(&mut other, 300);
            assert_eq!(loaded.checksums(), other.checksums());
        }
        assert_eq!(sim.tick, 3900);
        assert!(sim.is_truce());
        let mut loaded = Sim::load(&sim.save()).expect("loads");
        run(&mut sim, 1500);
        run(&mut loaded, 1500);
        assert_eq!(loaded.checksums(), sim.checksums(), "{value:?}");
        assert_eq!(loaded.save(), sim.save());
    }
}

#[test]
fn a_replay_answers_the_letter_again() {
    let lineup = Lineup {
        difficulty: Some(Difficulty::Hard),
        rival: None,
        houses: Some(houses()),
    };
    let mut sim = Sim::with_lineup(small(), 32, lineup);
    script::play(&mut sim, &[], 3200);
    assert_eq!(answer(&mut sim, 0, CEDE), Reason::Ok);
    script::play(&mut sim, &[0], 4000);
    let again = Sim::replay_with(small(), 32, lineup, sim.log(), sim.tick);
    assert_eq!(again.save(), sim.save());
    let letter = again.letter().expect("a letter");
    assert_eq!(
        (letter.has_grace, letter.answer),
        (true, Some(Answer::Cede))
    );
}

/// The letter counts for the checksum of the core, like the second computer. Its price is a
/// matter of the players.
#[test]
fn an_answer_shows_up_in_the_core() {
    let answered = |value: Option<i32>| {
        let mut sim = drawn(Difficulty::Medium);
        sim.players[0].goods[COINS] = 40;
        arrive(&mut sim);
        if let Some(value) = value {
            assert_eq!(answer(&mut sim, 0, value), Reason::Ok);
        }
        sim.checksums()
    };
    let none = answered(None);
    assert_eq!(answered(Some(ACCEPT)).differing(&none), [Part::Core]);
    let ceded = answered(Some(CEDE));
    assert_eq!(ceded.differing(&none), [Part::Core, Part::Players]);
}

fn sum_of(words: &[i32]) -> i32 {
    let bytes: Vec<u8> = words.iter().flat_map(|word| word.to_le_bytes()).collect();
    fold(xxh64(&bytes, 0)).cast_signed()
}

/// Loads a save whose core was changed, with length and sum put right.
fn with_core(words: &[i32], change: impl Fn(&mut Vec<i32>)) -> Result<Sim, SaveProblem> {
    let start = 2 + 2 + words[2] as usize;
    let end = start + 2 + words[start] as usize;
    let mut core = words[start + 2..end].to_vec();
    change(&mut core);
    let mut out = words[..start].to_vec();
    out.extend([core.len() as i32, sum_of(&core)]);
    out.extend(core);
    out.extend(&words[end..]);
    Sim::load(&out)
}

/// The letter is the end of the core before the next id: sender, step, grace, answer (0, or 1
/// and its id).
#[test]
fn a_forged_letter_is_refused() {
    let mut sim = drawn(Difficulty::Medium);
    arrive(&mut sim);
    run(&mut sim, 10);
    let unanswered = sim.save();
    assert_eq!(answer(&mut sim, 0, ACCEPT), Reason::Ok);
    let accepted = sim.save();
    let refused = |words: &[i32], what: &str, change: &dyn Fn(&mut Vec<i32>)| {
        let problem = with_core(words, change).err();
        assert_eq!(problem, Some(SaveProblem::Damaged), "{what}");
    };
    assert!(with_core(&unanswered, |_| {}).is_ok());
    assert!(with_core(&accepted, |_| {}).is_ok());
    let end = |core: &Vec<i32>| core.len();
    for (what, back, value) in [
        ("from the human", 5, 0),
        ("from nobody", 5, 2),
        ("before its time", 4, LETTER - 1),
        ("from the future", 4, LETTER + 11),
        ("neither grace nor none", 3, 2),
        ("neither answer nor none", 2, 2),
    ] {
        refused(&unanswered, what, &|core| {
            let at = end(core) - back;
            core[at] = value;
        });
    }
    refused(&unanswered, "no letter", &|core| {
        let at = end(core) - 5;
        core.drain(at..at + 4);
    });
    refused(&unanswered, "an answer nobody gave", &|core| {
        let at = end(core) - 2;
        core.splice(at..=at, [1, CEDE]);
    });
    refused(&accepted, "another answer", &|core| {
        let at = end(core) - 2;
        core[at] = CEDE;
    });
    refused(&accepted, "an unknown answer", &|core| {
        let at = end(core) - 2;
        core[at] = 2;
    });
    refused(&accepted, "an answer without grace", &|core| {
        let at = end(core) - 4;
        core[at] = 0;
    });
    refused(&accepted, "without the answer that was given", &|core| {
        let at = end(core) - 3;
        core.splice(at..at + 2, [0]);
    });
    // A letter too early, and one in a match without houses.
    let letter = [1, 0, 1, 0];
    for sim in [drawn(Difficulty::Medium), Sim::new(7, Difficulty::Medium)] {
        refused(&sim.save(), "where none can be", &|core| {
            let at = end(core) - 1;
            core.splice(at..at, letter);
        });
    }
}

/// With grace a letter comes before the peace would be over.
#[test]
fn a_forged_letter_with_grace_after_the_end_of_the_peace_is_refused() {
    let mut sim = drawn(Difficulty::Medium);
    arrive(&mut sim);
    run(&mut sim, END + 10 - LETTER);
    let words = sim.save();
    for (arrived, is_sound) in [(END - 1, true), (END, false), (END + 5, false)] {
        let loaded = with_core(&words, |core| {
            let at = core.len() - 4;
            core[at] = arrived;
        });
        assert_eq!(loaded.is_ok(), is_sound, "{arrived}");
    }
}

/// Peace and war at once: a letter with grace, but men who fall upon each other.
#[test]
fn a_forged_peace_in_the_middle_of_a_fight_is_refused() {
    let mut sim = drawn(Difficulty::Medium);
    sim.opponent = None;
    let place = off(&sim, 0, 26);
    let id = sim.spawn_squad(0, Troop::Spearman, place);
    sim.tick = LETTER - 1;
    let castle = sim.castle(1).expect("castle").id;
    let answer = order(&mut sim, 0, command::ATTACK_BUILDING, [id, castle, 0]);
    assert_eq!(answer, Reason::Ok);
    sim.tick();
    let words = sim.save();
    assert!(Sim::load(&words).is_ok_and(|sim| !sim.is_truce()));
    let forged = with_core(&words, |core| {
        let at = core.len() - 3;
        core[at] = 1;
    });
    assert_eq!(forged.err(), Some(SaveProblem::Damaged));
}

// ---- For the display ----

/// Layout: `FEUD_LETTER` in `src/sim/protocol.ts`.
#[test]
fn the_display_learns_all_about_the_letter() {
    let none = [0, -1, -1, -1, -1, -1, 0, 0];
    let house = House::Binsenfurt.id();
    let mut sim = level();
    assert_eq!(sim.letter_words(), none);
    assert_eq!(Sim::new(7, Difficulty::Hard).letter_words(), none);
    arrive(&mut sim);
    assert_eq!(sim.letter_words(), [1, 1, house, LETTER, END, -1, 1, 1]);
    answer(&mut sim, 0, CEDE);
    let ceded = [0, 1, house, LETTER, CEDED_END, 1, 1, 1];
    assert_eq!(sim.letter_words(), ceded);
    sim.tick = CEDED_END;
    let over = [0, 1, house, LETTER, CEDED_END, 1, 1, 0];
    assert_eq!(sim.letter_words(), over);

    let mut sim = level();
    sim.players[0].harm_done = 1;
    arrive(&mut sim);
    assert_eq!(sim.letter_words(), [0, 1, house, LETTER, -1, -1, 0, 0]);
}

#[test]
fn the_display_learns_the_houses_of_a_match() {
    let [own, foe] = [House::Sturmhut.id(), House::Binsenfurt.id()];
    let sim = drawn(Difficulty::Easy);
    assert_eq!(sim.house_words(), [own, foe]);
    let loaded = Sim::load(&sim.save()).expect("loads");
    assert_eq!(loaded.house_words(), [own, foe]);
    assert_eq!(Sim::new(7, Difficulty::Easy).house_words(), [-1, -1]);
}

// ---- What ceding is worth ----

/// The same match with this answer, given as soon as he can pay for it: whether the player wins,
/// and whether he could answer. The players of the balance reports in turn.
fn played(seed: u32, difficulty: Difficulty, foe: House, value: i32) -> (bool, bool) {
    const LONGEST: i32 = 60 * MINUTE;
    let builder = builder::Builder {
        knights: seed.is_multiple_of(2),
        refills: (seed / 2).is_multiple_of(2),
        peace: false,
        style: builder::STYLES[seed as usize / 4 % builder::STYLES.len()],
    };
    let own = House::ALL.iter().find(|&&house| house != foe);
    let houses = Houses::new(*own.expect("another house"), foe).expect("two houses");
    let mut sim = Sim::with_houses(small(), seed, difficulty, houses);
    while sim.winner.is_none() && sim.tick < LONGEST {
        if sim.is_truce() && sim.letter().is_some_and(|letter| letter.answer.is_none()) {
            answer(&mut sim, 0, value);
        }
        builder.think(&mut sim);
        sim.tick();
        sim.events.clear();
    }
    let has_answered = sim.letter().is_some_and(|letter| letter.answer.is_some());
    (sim.winner == Some(0), has_answered)
}

/// Every seed against every house. Eight threads, whatever the machine has.
#[test]
#[ignore = "long balance report"]
fn what_ceding_is_worth() {
    let range = std::env::var("CEDE_SEEDS").unwrap_or_else(|_| "1200000-1200240".into());
    let levels = std::env::var("CEDE_LEVELS").unwrap_or_else(|_| "medium,hard".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let from = from.parse::<u32>().expect("from");
    let to = to.parse::<u32>().expect("to");
    for level in levels.split(',') {
        let difficulty = match level {
            "easy" => Difficulty::Easy,
            "medium" => Difficulty::Medium,
            "hard" => Difficulty::Hard,
            _ => panic!("no level {level}"),
        };
        let count = House::ALL.len() as u32;
        let next = AtomicU32::new(0);
        // Wins of who accepts and who cedes, of only one of them, and how many could cede.
        let sums = [0; 5].map(AtomicU32::new);
        std::thread::scope(|scope| {
            for _ in 0..8 {
                scope.spawn(|| {
                    loop {
                        let turn = next.fetch_add(1, Ordering::Relaxed);
                        let seed = from + turn / count;
                        if seed >= to {
                            break;
                        }
                        let foe = House::ALL[(turn % count) as usize];
                        let (accepts, _) = played(seed, difficulty, foe, ACCEPT);
                        let (cedes, has_ceded) = played(seed, difficulty, foe, CEDE);
                        let only = [accepts && !cedes, cedes && !accepts];
                        let found = [accepts, cedes, only[0], only[1], has_ceded];
                        for (sum, is_so) in sums.iter().zip(found) {
                            sum.fetch_add(u32::from(is_so), Ordering::Relaxed);
                        }
                    }
                });
            }
        });
        let [accepts, cedes, one, other, ceded] = sums.map(AtomicU32::into_inner);
        println!(
            "{level}: of {} won {accepts} accepting, {cedes} ceding; only one way {one} and {other}; {ceded} could cede",
            (to - from) * count
        );
    }
}
