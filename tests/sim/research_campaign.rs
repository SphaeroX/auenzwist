//! Matches played by orders alone in which the whole art of war is studied and used: a camp and
//! a ring around the hostile castle in the first, a camp and gear with many hands in the second.
//! Saves in the middle of it go on the same, `prove` accepts them, and
//! `tests/support/native-research.ts` plays the same orders with `sim.wasm`.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::data::{Difficulty, Kind, MINUTE, Order, Reason, SECOND, Troop, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::{Advance, Research};
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::{Sim, pack_tile};
use builder::{Builder, STYLES};

const LAST: i32 = 55 * MINUTE;
const START: [Advance; 4] = [
    Advance::Smithcraft,
    Advance::MarchOrder,
    Advance::SpearWall,
    Advance::FieldCamp,
];
/// North, east, south, west.
const SIDES: [(i32, i32); 4] = [(0, -1), (1, 0), (0, 1), (-1, 0)];
const SIZE: i32 = Land::SMALL;

#[derive(Clone, Copy)]
struct Case {
    seed: u32,
    houses: (House, House),
    last_step: Advance,
}

const CASES: [Case; 2] = [
    Case {
        seed: 1_809_400,
        houses: (House::Garbenau, House::Quendelstein),
        last_step: Advance::Encirclement,
    },
    Case {
        seed: 1_809_401,
        houses: (House::Garbenau, House::Binsenfurt),
        last_step: Advance::MasterArmourer,
    },
];

fn land() -> Land {
    Land::new(SIZE, 2).expect("possible land")
}

impl Case {
    fn lineup(&self) -> Lineup {
        let (own, foe) = self.houses;
        Lineup {
            difficulty: Some(Difficulty::Easy),
            houses: Some(Houses::new(own, foe).expect("two houses")),
            ..Lineup::default()
        }
    }

    fn begin(&self) -> Sim {
        Sim::with_research(land(), self.seed, self.lineup())
    }
}

fn first(sim: &Sim, kind: Kind) -> Option<i32> {
    let mut own = sim.buildings.iter().filter(|b| b.owner == 0);
    own.find(|b| b.kind == kind && b.is_finished())
        .map(|b| b.id)
}

fn order(sim: &mut Sim, kind: i32, [a, b, c, d]: [i32; 4]) -> Reason {
    sim.command(0, kind, a, b, c, d)
}

fn center(sim: &Sim, player: usize) -> Point {
    sim.castle(player).expect("castle").center()
}

/// Own squads on foot that do as they are told.
fn army(sim: &Sim) -> Vec<(i32, Troop, Point)> {
    let own = sim.squads.iter().filter(|s| s.owner == 0 && !s.flees);
    own.map(|s| (s.id, s.kind, s.anchor)).collect()
}

/// Places before a side of the hostile castle, the best ones first.
fn post(sim: &Sim, side: usize, turn: i32) -> Point {
    let castle = center(sim, 1);
    let (x, y) = SIDES[side];
    let (far, across) = (14 - turn % 4, (turn / 4 % 5 - 2) * 3);
    Point::new(
        castle.x + (x * far + y * across) * UNIT,
        castle.y + (y * far + x * across) * UNIT,
    )
}

fn pitch_camp(sim: &mut Sim) {
    let home = center(sim, 0);
    for (id, _, at) in army(sim) {
        if at.within(home, 20 * UNIT) {
            continue;
        }
        let (x, y) = at.tile();
        for (dx, dy) in [(2, -1), (-3, -1), (-1, 2), (-1, -3)] {
            let place = pack_tile((x + dx, y + dy));
            if order(sim, command::BUILD_CAMP, [id, place, 0, 0]) == Reason::Ok {
                // It stays until the tents stand.
                order(sim, command::HOLD, [id, 1, 0, 0]);
                return;
            }
        }
    }
}

/// Squads that set out together.
const HOST: usize = 8;

/// A host goes to the four sides, the builder of the camp later than the others.
fn surround(sim: &mut Sim) {
    let camp = sim
        .buildings
        .iter()
        .find(|b| b.owner == 0 && b.kind == Kind::Camp);
    let site = camp
        .filter(|camp| !camp.is_finished())
        .map(|camp| camp.center());
    let squads = army(sim);
    let castle = center(sim, 1);
    let are_there = squads
        .iter()
        .filter(|(_, _, at)| at.within(castle, 30 * UNIT));
    if squads.len() < HOST && are_there.count() < SIDES.len() {
        return;
    }
    for (number, &(id, _, at)) in squads.iter().enumerate() {
        let side = number % SIDES.len();
        if site.is_some_and(|site| site.within(at, 5 * UNIT)) {
            continue;
        }
        let (dx, dy) = (at.x - castle.x, at.y - castle.y);
        let (x, y) = SIDES[side];
        let ahead = dx * x + dy * y;
        let across = (dx * y + dy * x).abs();
        if ahead > across && at.within(castle, 17 * UNIT) {
            continue;
        }
        if sim.squad(id).expect("squad").order == Order::Move {
            continue;
        }
        let place = post(sim, side, sim.tick / (4 * SECOND));
        order(sim, command::MOVE, [id, place.x, place.y, 0]);
    }
}

/// Sappers build a ram beside everybody else.
fn arm(sim: &mut Sim) {
    let squads = army(sim);
    let Some(&(sappers, _, at)) = squads.iter().find(|(_, kind, _)| *kind == Troop::Sapper) else {
        if let Some(barracks) = first(sim, Kind::Barracks) {
            order(sim, command::TRAIN, [barracks, Troop::Sapper.id(), 0, 0]);
        }
        return;
    };
    if !sim.walls.craft.gear.is_empty() {
        let place = sim.walls.craft.gear[0].pos;
        for &(id, kind, at) in squads.iter().take(4) {
            if kind != Troop::Sapper && !at.within(place, 2 * UNIT) {
                order(sim, command::MOVE, [id, place.x, place.y, 0]);
            }
        }
        return;
    }
    let (x, y) = at.tile();
    for (dx, dy) in [(0, 2), (2, 0), (-2, 0), (0, -2)] {
        let place = pack_tile((x + dx, y + dy));
        let ram = [sappers, GearKind::Ram.id(), place, 0];
        if order(sim, command::BUILD_GEAR, ram) == Reason::Ok {
            return;
        }
    }
}

fn wage(sim: &mut Sim, case: &Case) {
    if sim.is_truce() {
        order(sim, command::ANSWER_FEUD, [0; 4]);
    }
    if sim.tick % (4 * SECOND) != 2 * SECOND {
        return;
    }
    let has_desk = sim
        .buildings
        .iter()
        .any(|b| b.owner == 0 && b.kind == Kind::Scriptorium);
    if first(sim, Kind::Barracks).is_some()
        && !has_desk
        && let Some((x, y)) = sim.find_place(0, Kind::Scriptorium)
    {
        order(sim, command::BUILD, [Kind::Scriptorium.id(), x, y, 0]);
    }
    for advance in START.into_iter().chain([case.last_step]) {
        order(sim, command::RESEARCH, [advance.id(), 0, 0, 0]);
    }
    if !sim.has(0, case.last_step) {
        return;
    }
    pitch_camp(sim);
    surround(sim);
    if case.last_step == Advance::MasterArmourer {
        arm(sim);
    }
}

fn research(sim: &Sim) -> &Research {
    sim.research.as_ref().expect("research")
}

fn has_camp(sim: &Sim) -> bool {
    sim.buildings
        .iter()
        .any(|b| b.owner == 0 && b.kind == Kind::Camp)
}

/// Hands on the first own site.
fn hands(sim: &Sim) -> i32 {
    let words = sim.campaign_words();
    if words[24] > 0 { words[26] } else { 0 }
}

fn is_in_the_middle(sim: &Sim, case: &Case) -> bool {
    has_camp(sim)
        && match case.last_step {
            Advance::Encirclement => sim.is_encircled(1),
            _ => hands(sim) > 12,
        }
}

struct Played {
    sim: Sim,
    half: Vec<i32>,
    saved_at: i32,
    sums: Vec<Vec<i32>>,
}

fn step(sim: &mut Sim, case: &Case) {
    let player = Builder {
        knights: false,
        refills: true,
        peace: true,
        style: STYLES[2],
    };
    player.think(sim);
    wage(sim, case);
    sim.tick();
    sim.events.clear();
}

/// From a new match until three minutes after the save.
fn play(case: &Case) -> Played {
    let mut sim = case.begin();
    let (mut half, mut saved_at, mut sums) = (Vec::new(), LAST, Vec::new());
    while sim.tick < saved_at + 3 * MINUTE && sim.winner.is_none() {
        if half.is_empty() && is_in_the_middle(&sim, case) {
            (half, saved_at) = (sim.save(), sim.tick);
        }
        assert!(
            !half.is_empty() || sim.tick < LAST,
            "never in the middle of it: {:?} {:?}",
            sim.campaign_words(),
            army(&sim)
        );
        step(&mut sim, case);
        if sim.tick % 100 == 0 {
            let mut sum = sim.checksums().words().to_vec();
            sum.extend(sim.research_words());
            sums.push(sum);
        }
    }
    assert!(!half.is_empty(), "over too early");
    Played {
        sim,
        half,
        saved_at,
        sums,
    }
}

#[test]
fn matches_go_on_the_same_from_the_middle_of_everything() {
    for case in &CASES {
        let Played { sim, half, .. } = play(case);
        let loaded = Sim::load(&half).expect("sound save");
        let proved = Sim::prove(&half).expect("an honest save");
        for mut other in [loaded, proved] {
            assert_eq!(other.save(), half);
            while other.tick < sim.tick {
                step(&mut other, case);
            }
            assert_eq!(other.checksums(), sim.checksums());
            assert_eq!(other.save(), sim.save());
        }
        let (log, tick) = (sim.log(), sim.tick);
        let played = Sim::replay_with_research(land(), case.seed, case.lineup(), log, tick);
        assert_eq!(played.save(), sim.save());
    }
}

#[test]
fn what_nobody_ordered_does_not_pass_the_replay() {
    let halves = CASES.each_ref().map(|case| play(case).half);
    type Change = fn(&mut Sim);
    let changes: [(usize, &str, Change); 3] = [
        (0, "an earlier ring", |sim| {
            sim.research.as_mut().expect("research").blockade.since[1] -= 1;
        }),
        (0, "no ring", |sim| {
            sim.research.as_mut().expect("research").blockade.since[1] = 0;
        }),
        (1, "a stronger camp", |sim| {
            let mut all = sim.buildings.iter_mut();
            all.find(|b| b.kind == Kind::Camp).expect("camp").hp += 1;
        }),
    ];
    for (case, what, change) in changes {
        let mut sim = Sim::load(&halves[case]).expect("sound save");
        change(&mut sim);
        let forged = sim.save();
        assert_ne!(forged, halves[case], "{what}");
        assert!(Sim::load(&forged).is_ok(), "{what}: sound in itself");
        assert!(Sim::prove(&forged).is_err(), "{what}");
    }
}

/// Layout: `CAMPAIGN` in `src/sim/protocol.ts`.
#[test]
fn the_display_learns_of_everything() {
    let plain = Sim::with_lineup(land(), CASES[0].seed, CASES[0].lineup());
    assert_eq!(plain.campaign_words(), []);
    let fresh = CASES[0].begin().campaign_words();
    assert_eq!(fresh[..11], [50, 0, -1, 0, 0, -1, 0, -1, 0, 0, 24]);
    let camp = [2, 40, 0, 0, 0, 0, 200, 0, 400, 0, 0, -1, 0];
    assert_eq!(fresh[11..24], camp);
    assert_eq!(fresh[24..], [0]);

    let halves = CASES.each_ref().map(|case| play(case).half);
    let sim = Sim::load(&halves[0]).expect("sound save");
    let words = sim.campaign_words();
    let since = research(&sim).blockade.since[1];
    assert_eq!(words[1..7], [0, -1, 0, 15, sim.tick - since, 1]);
    let mut own = sim.buildings.iter().filter(|b| b.kind == Kind::Camp);
    assert_eq!(Some(words[7]), own.next().map(|b| b.id));

    let sim = Sim::load(&halves[1]).expect("sound save");
    let words = sim.campaign_words();
    assert_eq!(words[1..7], [0, -1, 0, 0, -1, 0]);
    let gear = &sim.walls.craft.gear[0];
    assert_eq!(words[24..26], [1, gear.id]);
    assert!((13..=24).contains(&words[26]));
}

/// `cargo test --test research_campaign -- --ignored --nocapture`
#[test]
#[ignore = "prints matches"]
fn print_matches() {
    let matches = CASES.each_ref().map(|case| {
        let Played {
            sim,
            half,
            saved_at,
            sums,
        } = play(case);
        let last = sim.tick / 100 * 100;
        let commands: Vec<[i32; 7]> = sim
            .log()
            .iter()
            // The replay ends with the last sum.
            .filter(|command| command.tick <= last)
            .map(|command| {
                let [a, b, c, d] = command.operands;
                [command.tick, command.player, command.kind, a, b, c, d]
            })
            .collect();
        let (own, foe) = case.houses;
        let level = Difficulty::Easy as i32;
        let start = [
            case.seed as i32,
            level,
            SIZE,
            2,
            own.id(),
            foe.id(),
        ];
        format!(
            "{{\"start\":{start:?},\"commands\":{commands:?},\"savedAt\":{saved_at},\"last\":{last},\"half\":{half:?},\"sums\":{sums:?}}}"
        )
    });
    println!("campaign [{}]", matches.join(","));
}

/// A hurt squad on a meadow between the castles, and a computer that is still at peace.
fn camp_scene() -> (Sim, i32) {
    let mut sim = CASES[0].begin();
    settle(&mut sim);
    let home = center(&sim, 0).tile();
    // The ground is free all around.
    let spots = (-30..=30).flat_map(|y| (-30..=30).map(move |x| (x, y)));
    let own = spots
        .filter(|(x, y)| x * x + y * y > 20 * 20)
        .find_map(|(dx, dy)| {
            let (x, y) = (home.0 + dx, home.1 + dy);
            if !(6..SIZE - 6).contains(&x) || !(6..SIZE - 6).contains(&y) {
                return None;
            }
            let own = sim.spawn_squad(0, Troop::Spearman, Point::new(x * UNIT, y * UNIT));
            let is_free = [(1, -1), (-3, -1), (0, 2), (0, -4), (3, 2)]
                .into_iter()
                .all(|(dx, dy)| {
                    let place = pack_tile((x + dx, y + dy));
                    sim.plan_siege(0, command::BUILD_CAMP, [own, place, 0, 0]) == Reason::Ok
                });
            if !is_free {
                sim.squads.clear();
                sim.soldiers.clear();
            }
            is_free.then_some(own)
        })
        .expect("a meadow");
    for man in sim.soldiers.iter_mut().take(3) {
        man.hp -= 50;
    }
    (sim, own)
}

/// Three squads on three sides of the hostile castle and a fourth that is on its way with sappers
/// beside it. The own castle is surrounded. Nobody else gives orders here.
fn ring_scene() -> (Sim, i32) {
    let people = Lineup {
        difficulty: None,
        ..CASES[0].lineup()
    };
    let mut sim = Sim::with_research(land(), CASES[0].seed, people);
    settle(&mut sim);
    let mut last = 0;
    for player in 0..2 {
        let middle = center(&sim, 1 - player);
        for (side, (x, y)) in SIDES.into_iter().enumerate() {
            // The own squad for the west waits in the north.
            let is_last = player == 0 && side == 3;
            let (dx, dy) = if is_last { (-7, -14) } else { (x * 14, y * 14) };
            let place = Point::new(middle.x + dx * UNIT, middle.y + dy * UNIT);
            last = match sim.spawn_squad(player, Troop::Spearman, place) {
                id if is_last => id,
                _ => last,
            };
        }
    }
    (sim, last)
}

/// The town stands by itself, so nobody starves and nothing is reported meanwhile.
fn settle(sim: &mut Sim) {
    let research = sim.research.as_mut().expect("research");
    for house in &mut research.houses {
        for advance in START.into_iter().chain([Advance::Encirclement]) {
            house.learn(advance);
        }
    }
    for player in &mut sim.players {
        player.goods = [400; 5];
        player.residents = 60;
    }
}

#[test]
fn the_scenes_of_the_page_are_sound() {
    let (sim, own) = camp_scene();
    let mut sim = Sim::load(&sim.save()).expect("sound save");
    let (x, y) = sim.squad(own).expect("squad").anchor.tile();
    let place = pack_tile((x + 1, y - 1));
    assert_eq!(
        order(&mut sim, command::BUILD_CAMP, [own, place, 0, 0]),
        Reason::Ok
    );
    for _ in 0..25 * SECOND {
        sim.tick();
    }
    let words = sim.campaign_words();
    assert_eq!(words[9], 1, "a refuge");
    assert!(words[8] > 0, "somebody is hurt");

    let (sim, last) = ring_scene();
    let mut sim = Sim::load(&sim.save()).expect("sound save");
    for _ in 0..10 * SECOND {
        sim.tick();
    }
    assert!(sim.is_encircled(0) && !sim.is_encircled(1));
    assert_eq!(sim.campaign_words()[4], 0b0111);
    let castle = center(&sim, 1);
    let west = [last, castle.x - 14 * UNIT, castle.y, 0];
    assert_eq!(order(&mut sim, command::MOVE, west), Reason::Ok);
    for _ in 0..40 * SECOND {
        sim.tick();
    }
    assert!(sim.is_encircled(0) && sim.is_encircled(1));
}

/// `cargo test --test research_campaign -- --ignored --nocapture`
#[test]
#[ignore = "prints two saves"]
fn print_scenes() {
    let scenes = [camp_scene(), ring_scene()].map(|(sim, squad)| {
        let (x, y) = sim.squad(squad).expect("squad").anchor.tile();
        let castle = [0, 1].map(|player| {
            let (x, y) = center(&sim, player).tile();
            [x, y]
        });
        format!(
            "{{\"save\":{:?},\"squad\":{:?},\"castles\":{castle:?},\"size\":{SIZE}}}",
            sim.save(),
            [x, y],
        )
    });
    println!("camps [{}]", scenes.join(","));
}
