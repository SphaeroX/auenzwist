//! Matches played by orders alone in which the whole art of fortification is studied and used:
//! outwall, hoardings and a garrison in the keep in the first, hoardings and an outwork in the
//! second. Saves in the middle of it go on the same, `prove` accepts them, and
//! `tests/support/native-research.ts` plays the same orders with `sim.wasm`.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::bastions::{Bastions, OUTWALL_LINE};
use auenzwist_sim::data::{
    Difficulty, Kind, LineKind, MINUTE, Reason, SECOND, Spot, Troop, command,
};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};
use builder::{Builder, STYLES};

const LAST: i32 = 70 * MINUTE;
const SIZE: i32 = Land::SMALL;
/// Tiles from the middle of the wall to each end, and to the outwall before it.
const HALF: i32 = 2;
const GAP: i32 = 2;

type Tile = (i32, i32);

#[derive(Clone, Copy)]
struct Case {
    seed: u32,
    houses: (House, House),
    art: [Advance; 5],
}

const CASES: [Case; 2] = [
    Case {
        seed: 1_810_012,
        houses: (House::Garbenau, House::Quendelstein),
        art: [
            Advance::MasonsLodge,
            Advance::Portcullis,
            Advance::Outwall,
            Advance::Hoardings,
            Advance::Keep,
        ],
    },
    Case {
        seed: 1_810_011,
        houses: (House::Garbenau, House::Binsenfurt),
        art: [
            Advance::MasonsLodge,
            Advance::Portcullis,
            Advance::Moat,
            Advance::Hoardings,
            Advance::Outwork,
        ],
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
            houses: Houses::new(own, foe),
            ..Lineup::default()
        }
    }

    fn begin(&self) -> Sim {
        Sim::with_research(land(), self.seed, self.lineup())
    }

    fn holds_keep(&self) -> bool {
        self.art[4] == Advance::Keep
    }
}

fn order(sim: &mut Sim, kind: i32, [a, b, c]: [i32; 3]) -> Reason {
    sim.command(0, kind, a, b, c, 0)
}

fn bastions(sim: &Sim) -> &Bastions {
    &sim.research.as_ref().expect("research").bastions
}

fn has(sim: &Sim, kind: Kind, is_finished: bool) -> bool {
    let mut own = sim.buildings.iter().filter(|b| b.owner == 0);
    own.any(|b| b.kind == kind && (!is_finished || b.is_finished()))
}

fn ends((x, y): Tile) -> (i32, i32) {
    (pack_tile((x - HALF, y)), pack_tile((x + HALF, y)))
}

/// The middle of a free row near the castle, not above `top`, with room for an outwall below it.
fn place_of_wall(sim: &Sim, top: i32) -> Option<Tile> {
    let is_free = |at: Tile| {
        let (from, to) = ends(at);
        let plan = sim.plan_line(0, LineKind::Palisade.id(), from, to);
        plan.reason == Reason::Ok
            && !plan.locks_in
            && plan.tiles.iter().all(|(_, spot)| *spot == Spot::New)
            && sim
                .trails
                .iter()
                .flatten()
                .all(|&tile| plan.tiles.iter().all(|(other, _)| *other != tile))
    };
    let (cx, cy) = sim.map.castles[0];
    let mut places: Vec<Tile> = (top..=cy + 18)
        .flat_map(|y| (cx - 14..=cx + 18).map(move |x| (x, y)))
        .collect();
    places.sort_by_key(|&(x, y)| ((x - cx).pow(2) + (y - cy).pow(2), y, x));
    let mut places = places.into_iter();
    places.find(|&(x, y)| (0..=GAP).all(|down| is_free((x, y + down))))
}

/// Own pieces with a crown.
fn high(sim: &Sim) -> Vec<(i32, Tile, bool)> {
    let own = sim.walls.pieces.iter().filter(|piece| {
        let is_outwork = bastions(sim)
            .outworks
            .iter()
            .any(|one| one.line == piece.line);
        piece.owner == 0 && piece.part == WallPart::Wall && !is_outwork
    });
    own.map(|piece| {
        let tile = piece.tile.cast_signed();
        (piece.id, (tile % SIZE, tile / SIZE), piece.is_up)
    })
    .collect()
}

/// Before the gate of the own castle.
fn gate(sim: &Sim) -> Point {
    let (x, y) = sim.map.castles[0];
    Point::new((x + 4) * UNIT, (y + 9) * UNIT)
}

fn guard_keep(sim: &mut Sim) {
    if !bastions(sim).garrisons.is_empty() {
        return;
    }
    let own = sim.squads.iter().filter(|s| s.owner == 0 && !s.flees);
    let own: Vec<(i32, Point)> = own
        .filter(|s| s.kind != Troop::MountedKnight)
        .map(|s| (s.id, s.anchor))
        .collect();
    let gate = gate(sim);
    for &(id, _) in &own {
        if order(sim, command::GARRISON, [id, 1, 0]) == Reason::Ok {
            return;
        }
    }
    if let Some((id, _)) = own.into_iter().min_by_key(|(id, at)| (at.dist(gate), *id)) {
        order(sim, command::MOVE, [id, gate.x, gate.y]);
    }
}

fn raise_outwork(sim: &mut Sim) {
    let own = sim.squads.iter().filter(|s| s.owner == 0 && !s.flees);
    let own: Vec<(i32, Tile)> = own.map(|s| (s.id, s.anchor.tile())).collect();
    for (id, (x, y)) in own {
        for (dx, dy) in [(1, -1), (-2, -1), (0, 1), (0, -3), (2, 2), (-3, 2)] {
            let place = pack_tile((x + dx, y + dy));
            if order(sim, command::BUILD_OUTWORK, [id, place, 0]) == Reason::Ok {
                order(sim, command::HOLD, [id, 1, 0]);
                return;
            }
        }
    }
}

fn fortify(sim: &mut Sim, case: &Case) {
    if sim.is_truce() {
        order(sim, command::ANSWER_FEUD, [0; 3]);
    }
    if sim.tick % (4 * SECOND) != 2 * SECOND {
        return;
    }
    if has(sim, Kind::Barracks, true)
        && !has(sim, Kind::Scriptorium, false)
        && let Some((x, y)) = sim.find_place(0, Kind::Scriptorium)
    {
        order(sim, command::BUILD, [Kind::Scriptorium.id(), x, y]);
    }
    for advance in case.art {
        order(sim, command::RESEARCH, [advance.id(), 0, 0]);
    }
    if !sim.has(0, case.art[4]) {
        return;
    }
    let wall = high(sim);
    let Some(&(id, ..)) = wall.first() else {
        if let Some(place) = place_of_wall(sim, sim.map.castles[0].1 - 14) {
            let (from, to) = ends(place);
            order(sim, command::BUILD_LINE, [LineKind::Wall.id(), from, to]);
        }
        return;
    };
    if case.holds_keep() {
        let (x, y) = wall[wall.len() / 2].1;
        let (from, to) = ends((x, y + GAP));
        if sim.plan_line(0, OUTWALL_LINE, from, to).reason == Reason::Ok {
            order(sim, command::BUILD_OUTWALL, [from, to, 0]);
        }
        guard_keep(sim);
    } else if bastions(sim).outworks.is_empty() {
        raise_outwork(sim);
    }
    let is_ready = if case.holds_keep() {
        !bastions(sim).garrisons.is_empty() && has_outwall(sim)
    } else {
        !bastions(sim).outworks.is_empty()
    };
    if is_ready {
        order(sim, command::BUILD_HOARDING, [id, 0, 0]);
    }
}

fn has_outwall(sim: &Sim) -> bool {
    let mut all = sim.walls.pieces.iter();
    all.any(|piece| piece.part == WallPart::Outwall)
}

/// Hoardings are under construction; a garrison is in the keep, or a squad builds an outwork.
fn is_in_the_middle(sim: &Sim, case: &Case) -> bool {
    let all = bastions(sim);
    let rises = all.hoardings.iter().any(|one| !one.is_finished(sim.tick));
    let is_open = all.outworks.iter().any(|one| {
        let mut pieces = sim.walls.pieces.iter();
        pieces.any(|piece| piece.line == one.line && !piece.is_up)
    });
    rises
        && if case.holds_keep() {
            !all.garrisons.is_empty() && has_outwall(sim)
        } else {
            is_open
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
    fortify(sim, case);
    player.think(sim);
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
            "never in the middle of it: {:?} {:?} {:?}",
            sim.bastion_words(),
            sim.players[0].goods,
            sim.research_words()
        );
        step(&mut sim, case);
        if sim.tick % 100 == 0 {
            let mut sum = sim.checksums().words().to_vec();
            sum.extend(sim.research_words());
            sum.extend(sim.bastion_words());
            sums.push(sum);
        }
    }
    assert!(!half.is_empty(), "over too early, at {}", sim.tick);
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
        assert!(is_in_the_middle(&loaded, case));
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
    type Change = fn(&mut Bastions);
    let changes: [(usize, &str, Change); 3] = [
        (0, "hoardings that stand earlier", |all| {
            let last = all.hoardings.last_mut();
            last.expect("hoardings").ready -= 1;
        }),
        (0, "a hurt man in the keep", |all| {
            all.garrisons[0].men[0].hp -= 1;
        }),
        (1, "no outwork", |all| all.outworks.clear()),
    ];
    for (case, what, change) in changes {
        let mut sim = Sim::load(&halves[case]).expect("sound save");
        change(&mut sim.research.as_mut().expect("research").bastions);
        let forged = sim.save();
        assert_ne!(forged, halves[case], "{what}");
        assert!(Sim::prove(&forged).is_err(), "{what}");
    }
}

/// `cargo test --test research_bastions -- --ignored --nocapture`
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
        let start = [case.seed as i32, level, SIZE, 2, own.id(), foe.id()];
        // The page compares the checksums and the words of the research.
        let words = sim.checksums().words().len() + sim.research_words().len();
        let sums: Vec<&[i32]> = sums.iter().map(|sum| &sum[..words]).collect();
        format!(
            "{{\"start\":{start:?},\"commands\":{commands:?},\"savedAt\":{saved_at},\"last\":{last},\"half\":{half:?},\"sums\":{sums:?}}}"
        )
    });
    println!("bastions [{}]", matches.join(","));
}

/// A quiet town in which every art is known and nobody else gives orders.
fn town(case: &Case) -> Sim {
    // Only a match against the computer is saved by the page.
    town_of(case, case.lineup())
}

fn town_of(case: &Case, lineup: Lineup) -> Sim {
    let mut sim = Sim::with_research(land(), case.seed, lineup);
    let research = sim.research.as_mut().expect("research");
    for advance in case.art {
        research.houses[0].learn(advance);
    }
    for player in &mut sim.players {
        player.goods = [900; 5];
        player.residents = 80;
    }
    sim
}

/// A stone wall near the castle and a squad at its gate.
fn keep_scene() -> (Sim, Tile, Tile) {
    keep_in(town(&CASES[0]))
}

fn keep_in(mut sim: Sim) -> (Sim, Tile, Tile) {
    // Before the castle, or its towers would hide the wall.
    let below = sim.map.castles[0].1 + Kind::Castle.data().size + 4;
    let (x, y) = place_of_wall(&sim, below).expect("a place");
    let mut line = None;
    for column in x - HALF..=x + HALF {
        let id = sim.put_piece(0, column, y, WallPart::Wall);
        let piece = sim.walls.pieces.iter_mut().find(|piece| piece.id == id);
        piece.expect("a piece").line = *line.get_or_insert(id);
    }
    let gate = gate(&sim);
    let squad = sim.spawn_squad(0, Troop::Spearman, gate);
    // Until it stands in rank and file.
    run(&mut sim, 10 * SECOND);
    let (mut x0, mut y0, mut count) = (0, 0, 0);
    for man in sim.soldiers.iter().filter(|man| man.squad == squad) {
        (x0, y0, count) = (x0 + man.pos.x, y0 + man.pos.y, count + 1);
    }
    let middle = Point::new(x0 / count, y0 / count);
    (sim, (x, y), middle.tile())
}

/// A squad on a wide meadow far from everything.
fn outwork_scene() -> (Sim, Tile, Tile) {
    // There are wide meadows on this land.
    let mut sim = town(&Case {
        seed: 1_810_001,
        ..CASES[1]
    });
    let home = sim.castle(0).expect("castle").center().tile();
    let spots = (-40..=40).flat_map(|y| (-40..=40).map(move |x| (x, y)));
    let (place, own) = spots
        .filter(|(x, y)| x * x + y * y > 20 * 20)
        .find_map(|(dx, dy)| {
            let (x, y) = (home.0 + dx, home.1 + dy);
            if !(8..SIZE - 8).contains(&x) || !(8..SIZE - 8).contains(&y) {
                return None;
            }
            let own = sim.spawn_squad(0, Troop::Spearman, Point::new(x * UNIT, y * UNIT));
            let is_free = (-3..=3).all(|dy| {
                (1..=3).all(|dx| {
                    let place = pack_tile((x + dx, y + dy));
                    let order = [own, place, 0, 0];
                    sim.plan_siege(0, command::BUILD_OUTWORK, order) == Reason::Ok
                })
            });
            if !is_free {
                sim.squads.clear();
                sim.soldiers.clear();
            }
            is_free.then_some(((x, y), own))
        })
        .expect("a meadow");
    assert!(sim.squad(own).is_some());
    (sim, place, place)
}

/// The first scene with the damaged castle surrounded; the squad still stands at its gate. Nobody
/// else gives orders here.
fn surrounded_scene() -> (Sim, Tile, Tile) {
    let people = Lineup {
        difficulty: None,
        ..CASES[0].lineup()
    };
    let (mut sim, place, squad) = keep_in(town_of(&CASES[0], people));
    let research = sim.research.as_mut().expect("research");
    for advance in [
        Advance::Smithcraft,
        Advance::MarchOrder,
        Advance::SpearWall,
        Advance::FieldCamp,
        Advance::Encirclement,
    ] {
        research.houses[1].learn(advance);
    }
    let castle = sim.castle(0).expect("castle");
    let (middle, harm) = (castle.center(), castle.hp * 22 / 100);
    sim.hurt_castle(0, harm);
    for (x, y) in [(0, -1), (1, 0), (0, 1), (-1, 0)] {
        let place = Point::new(middle.x + x * 14 * UNIT, middle.y + y * 14 * UNIT);
        sim.spawn_squad(1, Troop::Spearman, place);
    }
    (sim, place, squad)
}

fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.tick();
    }
}

#[test]
fn the_scenes_of_the_page_are_sound() {
    let (sim, (x, y), _) = keep_scene();
    let mut sim = Sim::load(&sim.save()).expect("sound save");
    let id = high(&sim)[0].0;
    assert_eq!(
        order(&mut sim, command::BUILD_HOARDING, [id, 0, 0]),
        Reason::Ok
    );
    let (from, to) = ends((x, y + GAP));
    let plan = sim.plan_line(0, OUTWALL_LINE, from, to);
    assert_eq!(
        (plan.reason, plan.cost[1]),
        (Reason::Ok, 14 * (2 * HALF + 1))
    );
    let squad = sim.squads[0].id;
    assert_eq!(
        order(&mut sim, command::GARRISON, [squad, 1, 0]),
        Reason::Ok
    );
    run(&mut sim, 5 * SECOND);
    // A page that is loaded anew goes on from here.
    let mut sim = Sim::load(&sim.save()).expect("sound save");
    run(&mut sim, 36 * SECOND);
    let all = bastions(&sim);
    assert!(all.hoardings.iter().all(|one| one.is_finished(sim.tick)));
    assert_eq!(all.garrisons[0].men.len(), 12);

    let (sim, (x, y), _) = outwork_scene();
    let mut sim = Sim::load(&sim.save()).expect("sound save");
    let squad = sim.squads[0].id;
    let place = pack_tile((x + 1, y - 1));
    assert_eq!(
        order(&mut sim, command::BUILD_OUTWORK, [squad, place, 0]),
        Reason::Ok
    );
    run(&mut sim, 26 * SECOND);
    assert!(sim.walls.pieces.iter().all(|piece| piece.is_up));

    let (sim, _, _) = surrounded_scene();
    let mut sim = Sim::load(&sim.save()).expect("sound save");
    let squad = sim.squads.iter().find(|squad| squad.owner == 0);
    let squad = squad.expect("squad").id;
    assert_eq!(
        order(&mut sim, command::GARRISON, [squad, 1, 0]),
        Reason::Ok
    );
    run(&mut sim, 30 * SECOND);
    assert!(sim.is_encircled(0));
    assert_eq!(bastions(&sim).garrisons[0].men.len(), 12);
}

/// `cargo test --test research_bastions -- --ignored --nocapture`
#[test]
#[ignore = "prints three saves"]
fn print_scenes() {
    let scenes = [keep_scene(), outwork_scene(), surrounded_scene()].map(|(sim, place, squad)| {
        let (x, y) = sim.castle(0).expect("castle").center().tile();
        format!(
            "{{\"save\":{:?},\"place\":{:?},\"squad\":{:?},\"castle\":[{x},{y}],\"size\":{SIZE}}}",
            sim.save(),
            [place.0, place.1],
            [squad.0, squad.1],
        )
    });
    println!("forts [{}]", scenes.join(","));
}
