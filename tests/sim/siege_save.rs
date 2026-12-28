//! A siege in saves: loading goes on as if nothing had happened, wherever it was interrupted.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Difficulty, Reason, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{SaveProblem, Sim, differences, pack_tile};
use siege::{bees, build, douse, drawn, pitch, stones, use_gear};
use walls::{level, order, piece_at, ring, run, send, squad};

/// Everything at once: gear under way and under construction, a ladder with men on it, fire,
/// bees, stones and a small gate.
fn siege_at_work() -> Sim {
    let (mut sim, (mx, my)) = drawn();
    ring(&mut sim, 0, (mx, my), 7, WallPart::Wall);
    sim.put_piece(0, mx, my + 7, WallPart::Gate);
    let guards = [
        (-4, Troop::FootKnight),
        (0, Troop::Spearman),
        (4, Troop::Spearman),
    ]
    .map(|(x, kind)| (x, squad(&mut sim, 0, kind, (mx + x, my + 3))));
    for (x, id) in guards {
        assert_eq!(send(&mut sim, 0, id, (mx + x, my + 7)), Reason::Ok);
    }
    let postern = [pack_tile((mx - 7, my)), 0, 0];
    assert_eq!(
        order(&mut sim, 0, command::BUILD_POSTERN, postern),
        Reason::Ok
    );
    run(&mut sim, 200);
    let gate = piece_at(&sim, (mx, my + 7));
    let wall = piece_at(&sim, (mx + 6, my + 7));
    let crews = [-6, -1, 4, 7].map(|x| squad(&mut sim, 1, Troop::Sapper, (mx + x, my + 13)));
    run(&mut sim, 10);
    let place = |sim: &Sim, id| sim.squad(id).expect("a squad").anchor;
    for (at, kind, goal) in [
        (0, GearKind::Sling, gate),
        (1, GearKind::Ram, gate),
        (3, GearKind::Ladder, wall),
    ] {
        let at_place = place(&sim, crews[at]);
        let id = sim.put_gear(1, kind, at_place, crews[at], goal);
        use_gear(&mut sim, 1, id, goal);
    }
    let site = (mx + 4, my + 15);
    assert_eq!(
        build(&mut sim, 1, crews[2], GearKind::Shelter, site, 0),
        Reason::Ok
    );
    assert_eq!(stones(&mut sim, 0, guards[1].1, true), Reason::Ok);
    sim
}

#[test]
fn a_siege_goes_on_after_loading_at_every_moment() {
    let mut sim = siege_at_work();
    let start = sim.tick;
    let mut loaded: Vec<Sim> = Vec::new();
    // What has been seen in one of the saves.
    let mut seen = [false; 9];
    let throwers: Vec<i32> = sim.squads.iter().map(|squad| squad.id).collect();
    let mut given = Vec::new();
    while sim.tick < start + 900 {
        let ram = sim
            .walls
            .craft
            .gear
            .iter()
            .find(|g| g.kind == GearKind::Ram);
        let at = ram.map(|ram| ram.pos.tile());
        given.clear();
        if sim.tick % 50 == 20
            && let Some(at) = at
        {
            given.extend([(0, throwers[1], at, 0), (0, throwers[0], at, 1)]);
        }
        if sim.tick == start + 300 {
            // Before the gate, so that its leaves catch fire.
            let gate = sim.walls.pieces.iter().find(|p| p.part == WallPart::Gate);
            let tile = gate.expect("a gate").tile as i32;
            given.push((0, throwers[1], (tile % 128, tile / 128 + 1), 0));
        }
        if sim.tick % 50 == 40
            && let Some(at) = at
        {
            given.push((1, throwers[4], at, 2));
        }
        for sim in loaded.iter_mut().chain([&mut sim]) {
            for &(owner, id, at, what) in &given {
                match what {
                    0 => pitch(sim, owner, id, at),
                    1 => bees(sim, owner, id, at),
                    _ => douse(sim, owner, id, at),
                };
            }
            sim.tick();
        }
        let sums = sim.checksums();
        for other in &loaded {
            assert_eq!(other.checksums(), sums, "at {}", sim.tick);
        }
        let craft = &sim.walls.craft;
        let has = |test: &dyn Fn(&auenzwist_sim::siege::Gear) -> bool| craft.gear.iter().any(test);
        let now = [
            has(&|gear| gear.site > 0),
            has(&|gear| gear.is_standing() && !gear.climbers.is_empty()),
            has(&|gear| gear.burn > 0),
            !craft.fires.is_empty(),
            !craft.swarms.is_empty(),
            !craft.stones.is_empty(),
            !craft.blazes.is_empty(),
            !craft.dousing.is_empty(),
            !craft.droppers.is_empty() && !craft.posterns.is_empty(),
        ];
        // Often enough, and whenever something new is going on.
        let is_new = seen.iter().zip(now).any(|(seen, now)| now && !seen);
        if sim.tick % 90 == 0 || is_new {
            for (seen, now) in seen.iter_mut().zip(now) {
                *seen |= now;
            }
            let save = sim.save();
            let again = Sim::load(&save).expect("a sound save");
            assert_eq!(again.save(), save);
            assert!(differences(&sim, &again).is_empty());
            // The way is the same as well, not only the state.
            for side in 0..2 {
                assert_eq!(again.view(side), sim.view(side), "at {}", sim.tick);
            }
            loaded.push(again);
        }
    }
    assert_eq!(seen, [true; 9], "every state was in one of the saves");
    for other in &loaded {
        assert_eq!(other.save(), sim.save());
    }
}

#[test]
fn a_difference_in_gear_is_found() {
    let sim = siege_at_work();
    let mut other = Sim::load(&sim.save()).expect("load");
    other.walls.craft.gear[1].work += 1;
    assert_eq!(differences(&sim, &other).len(), 1);
    assert_ne!(sim.checksums(), other.checksums());
}

#[test]
fn gear_that_cannot_be_is_refused() {
    let good = siege_at_work();
    assert!(Sim::load(&good.save()).is_ok());
    type Change = fn(&mut Sim);
    let changes: [(&str, Change); 11] = [
        ("nobody's", |sim| sim.walls.craft.gear[0].owner = 2),
        ("too strong", |sim| sim.walls.craft.gear[0].hp = 9999),
        ("in disorder", |sim| sim.walls.craft.gear.swap(0, 1)),
        ("off the map", |sim| {
            sim.walls.craft.gear[0].pos.x = 200 * 1024;
        }),
        ("more work than there is", |sim| {
            sim.walls.craft.gear[0].site = 99_999;
        }),
        ("on no side", |sim| sim.walls.craft.gear[0].dir = 4),
        ("an endless fire", |sim| {
            let fire = auenzwist_sim::siege::Fire {
                tile: 5,
                until: 99_999,
                by: 0,
            };
            sim.walls.craft.fires.push(fire);
        }),
        ("a fire off the map", |sim| {
            let fire = auenzwist_sim::siege::Fire {
                tile: 128 * 128,
                until: sim.tick + 5,
                by: 0,
            };
            sim.walls.craft.fires.push(fire);
        }),
        ("a fire of a third side", |sim| {
            let fire = auenzwist_sim::siege::Fire {
                tile: 5,
                until: sim.tick + 5,
                by: 2,
            };
            sim.walls.craft.fires.push(fire);
        }),
        ("a small gate nowhere", |sim| {
            sim.walls.craft.posterns.push(i32::MAX);
        }),
        ("stones by order twice", |sim| {
            let id = sim.walls.craft.droppers[0];
            sim.walls.craft.droppers.push(id);
        }),
    ];
    for (what, change) in changes {
        let mut bad = Sim::load(&good.save()).expect("load");
        change(&mut bad);
        let problem = Sim::load(&bad.save()).err();
        assert_eq!(problem, Some(SaveProblem::Damaged), "{what}");
    }
}

/// Without gear nothing of it is written, so older saves stay readable.
#[test]
fn walls_without_gear_keep_their_words() {
    let mut sim = level(128);
    ring(&mut sim, 0, (64, 64), 6, WallPart::Wall);
    let before = sim.save().len();
    sim.light(siege::center((40, 40)));
    assert!(sim.save().len() > before);
    // Until the ground may burn again.
    run(&mut sim, 250);
    assert_eq!(sim.save().len(), before);
}

/// Orders of a siege in the log lead to the same siege. The squads are those of the computer,
/// because it is the first who has some.
#[test]
fn a_replay_leads_to_the_same_siege() {
    const TICKS: i32 = 6000;
    let land = Land::new(128, 2).expect("land");
    let mut sim = Sim::on(land, 21, Some(Difficulty::Hard));
    let mut answers = 0;
    while sim.tick < TICKS {
        let own = sim.squads.iter().find(|squad| squad.owner == 1);
        if sim.tick % 200 == 100
            && let Some((id, (x, y))) = own.map(|squad| (squad.id, squad.anchor.tile()))
        {
            let what = sim.tick / 200 % 2;
            let to = pack_tile((x + 2, y + 2));
            let answer = order(&mut sim, 1, command::THROW, [id, what, to]);
            answers += i32::from(answer == Reason::Ok);
        }
        sim.tick();
    }
    assert!(answers >= 3, "{answers}");
    let again = Sim::replay_on(land, 21, Some(Difficulty::Hard), sim.log(), TICKS);
    assert_eq!(again.save(), sim.save());
}
