//! Matches played by orders alone in which the art of war is studied and used: common marches and
//! charges in one, set spears in the other. Saves in the middle of it go on the same, `prove`
//! accepts them, and `tests/support/native-research.ts` plays the same orders with `sim.wasm`.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{
    Difficulty, Formation, Kind, MINUTE, Order, Reason, SECOND, Troop, Ware, command,
};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use builder::{Builder, STYLES};

const SEED: u32 = 1_809_200;
const LAST: i32 = 45 * MINUTE;

/// The last step of the way, and who fights for the player.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Case {
    advance: Advance,
    own: House,
    foe: House,
}

const CASES: [Case; 2] = [
    Case {
        advance: Advance::LanceCharge,
        own: House::Sturmhut,
        foe: House::Garbenau,
    },
    Case {
        advance: Advance::SpearWall,
        own: House::Garbenau,
        foe: House::Sturmhut,
    },
];

fn lineup(case: Case) -> Lineup {
    Lineup {
        difficulty: Some(Difficulty::Easy),
        houses: Some(Houses::new(case.own, case.foe).expect("two houses")),
        ..Lineup::default()
    }
}

fn land() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

fn order(sim: &mut Sim, kind: i32, [a, b, c]: [i32; 3]) -> Reason {
    sim.command(0, kind, a, b, c, 0)
}

fn has(sim: &Sim, kind: Kind, is_finished: bool) -> bool {
    let mut own = sim.buildings.iter().filter(|b| b.owner == 0);
    own.any(|b| b.kind == kind && (!is_finished || b.is_finished()))
}

fn squads(sim: &Sim, kind: Troop) -> Vec<(i32, Point, Order)> {
    let own = sim.squads.iter();
    own.filter(|squad| squad.owner == 0 && squad.kind == kind && !squad.flees)
        .map(|squad| (squad.id, squad.anchor, squad.order))
        .collect()
}

/// Every four seconds something of the art of war, before the builder thinks.
fn wage_war(sim: &mut Sim, case: Case) {
    if sim.is_truce() {
        order(sim, command::ANSWER_FEUD, [0; 3]);
    }
    if sim.tick % (4 * SECOND) != 0 {
        return;
    }
    for kind in [Kind::Scriptorium, Kind::GrainField] {
        if has(sim, Kind::Barracks, true)
            && !has(sim, kind, false)
            && let Some((x, y)) = sim.find_place(0, kind)
        {
            order(sim, command::BUILD, [kind.id(), x, y]);
        }
    }
    for advance in [Advance::Smithcraft, Advance::MarchOrder, case.advance] {
        order(sim, command::RESEARCH, [advance.id(), 0, 0]);
    }
    let barracks = sim
        .buildings
        .iter()
        .find(|b| b.owner == 0 && b.kind == Kind::Barracks);
    if let Some(barracks) = barracks.map(|b| b.id)
        && case.advance == Advance::LanceCharge
        && sim.has(0, Advance::Smithcraft)
        && squads(sim, Troop::MountedKnight).len() < 4
    {
        order(
            sim,
            command::TRAIN,
            [barracks, Troop::MountedKnight.id(), 0],
        );
    }
    if sim.has(0, Advance::Smithcraft) && sim.stock(0, Ware::Iron) < 60 {
        order(sim, command::BUY, [Ware::Iron.id(), 1, 0]);
    }
    if sim.has(0, Advance::MarchOrder) {
        match case.advance {
            Advance::LanceCharge => ride_out(sim),
            _ => stand_guard(sim),
        }
    }
}

/// Riders gather, form the wedge and charge at whoever stands farthest behind.
fn ride_out(sim: &mut Sim) {
    let riders = squads(sim, Troop::MountedKnight);
    let is_free = |order: Order| matches!(order, Order::Idle);
    if riders.len() < 3 || !riders.iter().all(|&(.., order)| is_free(order)) {
        return;
    }
    let home = sim.castle(0).expect("castle").center();
    let hostile = sim.squads.iter().filter(|squad| squad.owner == 1);
    let goal = hostile.max_by_key(|squad| (squad.kind == Troop::Archer, squad.anchor.dist2(home)));
    let Some(goal) = goal.map(|squad| squad.id) else {
        return;
    };
    for (id, ..) in riders {
        order(sim, command::SET_FORMATION, [id, Formation::Wedge.id(), 0]);
        order(sim, command::ATTACK_SQUAD, [id, goal, 0]);
    }
}

/// Spearmen march out together and plant their spears.
fn stand_guard(sim: &mut Sim) {
    let [home, foe] = [0, 1].map(|player| sim.castle(player).map(|castle| castle.center()));
    let (Some(home), Some(foe)) = (home, foe) else {
        return;
    };
    let post = home.towards(foe, 16 * UNIT);
    for (id, place, now) in squads(sim, Troop::Spearman) {
        if place.within(post, 6 * UNIT) {
            if now != Order::Hold {
                order(sim, command::HOLD, [id, 1, 0]);
            }
        } else if now == Order::Idle {
            order(sim, command::MOVE, [id, post.x, post.y]);
        }
    }
}

fn is_in_the_middle(sim: &Sim, case: Case) -> bool {
    let words = sim.field_craft_words();
    let state = if case.advance == Advance::LanceCharge {
        3
    } else {
        1
    };
    words.chunks(3).any(|entry| entry[1] == state)
}

fn step(sim: &mut Sim, case: Case) {
    wage_war(sim, case);
    let player = Builder {
        knights: false,
        refills: true,
        peace: true,
        style: STYLES[2],
    };
    player.think(sim);
    sim.tick();
    sim.events.clear();
}

struct Played {
    sim: Sim,
    half: Vec<i32>,
    saved_at: i32,
    sums: Vec<Vec<i32>>,
}

/// From a new match until three minutes after the save.
fn play(case: Case) -> Played {
    let mut sim = Sim::with_research(land(), SEED, lineup(case));
    let (mut half, mut saved_at, mut sums) = (Vec::new(), LAST, Vec::new());
    while sim.tick < saved_at + 3 * MINUTE && sim.winner.is_none() {
        if half.is_empty() && is_in_the_middle(&sim, case) {
            (half, saved_at) = (sim.save(), sim.tick);
        }
        assert!(
            !half.is_empty() || sim.tick < LAST,
            "never in the middle of it"
        );
        step(&mut sim, case);
        if sim.tick % 100 == 0 {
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

#[test]
fn a_match_of_war_goes_on_the_same_from_the_middle_of_everything() {
    for case in CASES {
        let Played { sim, half, .. } = play(case);
        assert!(!half.is_empty(), "{case:?}");
        let loaded = Sim::load(&half).expect("sound save");
        assert!(is_in_the_middle(&loaded, case), "{case:?}");
        let proved = Sim::prove(&half).expect("an honest save");
        for mut other in [loaded, proved] {
            assert_eq!(other.save(), half);
            while other.tick < sim.tick {
                step(&mut other, case);
            }
            assert_eq!(other.checksums(), sim.checksums());
            assert_eq!(other.save(), sim.save());
        }
        let played = Sim::replay_with_research(land(), SEED, lineup(case), sim.log(), sim.tick);
        assert_eq!(played.save(), sim.save());
    }
}

#[test]
fn a_charge_that_nobody_rode_does_not_pass_the_replay() {
    let Played { half, .. } = play(CASES[0]);
    let mut sim = Sim::load(&half).expect("sound save");
    let charges = &mut sim.research.as_mut().expect("research").craft.charges;
    let charge = charges.iter_mut().find(|charge| charge.until > 0);
    charge.expect("a charge").until -= 1;
    let forged = sim.save();
    assert!(Sim::load(&forged).is_ok(), "sound in itself");
    assert!(Sim::prove(&forged).is_err());
}

/// `cargo test --test research_field -- --ignored --nocapture`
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
        let start = [
            SEED as i32,
            Difficulty::Easy as i32,
            Land::SMALL,
            2,
            case.own.id(),
            case.foe.id(),
        ];
        format!(
            "{{\"start\":{start:?},\"commands\":{commands:?},\"savedAt\":{saved_at},\"last\":{last},\"half\":{half:?},\"sums\":{sums:?}}}"
        )
    });
    println!("war [{}]", matches.join(","));
}

/// A squad of riders, or spearmen, before foes on a meadow between the castles.
fn scene(case: Case) -> (Sim, i32, i32) {
    // Without a computer, so the foes stay where they are.
    let people = Lineup {
        difficulty: None,
        ..lineup(case)
    };
    let mut sim = Sim::with_research(land(), SEED, people);
    let research = sim.research.as_mut().expect("research");
    for advance in [Advance::Smithcraft, Advance::MarchOrder, case.advance] {
        research.houses[0].learn(advance);
    }
    // The town stands by itself, so nobody starves and nothing is reported meanwhile.
    for player in &mut sim.players {
        player.goods = [900; 5];
        player.residents = 80;
    }
    let [home, foe] = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let place = |tiles: i32| home.towards(foe, tiles * UNIT);
    let (own, other) = if case.advance == Advance::LanceCharge {
        let own = sim.spawn_squad(0, Troop::MountedKnight, place(14));
        sim.spawn_squad(0, Troop::ShieldBearer, place(9));
        (own, sim.spawn_squad(1, Troop::Archer, place(33)))
    } else {
        let own = sim.spawn_squad(0, Troop::Spearman, place(14));
        (own, sim.spawn_squad(1, Troop::ShieldBearer, place(33)))
    };
    if case.advance == Advance::LanceCharge {
        let front = sim.spawn_squad(1, Troop::ShieldBearer, place(29));
        for id in [front, other] {
            assert_eq!(sim.command(1, command::HOLD, id, 1, 0, 0), Reason::Ok);
        }
    }
    (sim, own, other)
}

#[test]
fn the_scenes_of_the_page_are_sound() {
    for case in CASES {
        let (sim, own, other) = scene(case);
        assert!(!sim.is_truce());
        let mut sim = Sim::load(&sim.save()).expect("sound save");
        if case.advance == Advance::SpearWall {
            assert_eq!(order(&mut sim, command::HOLD, [own, 1, 0]), Reason::Ok);
            assert!(is_in_the_middle(&sim, case));
            continue;
        }
        let wedge = Formation::Wedge.id();
        for _ in 0..15 * SECOND {
            sim.tick();
        }
        order(&mut sim, command::SET_FORMATION, [own, wedge, 0]);
        assert_eq!(
            order(&mut sim, command::ATTACK_SQUAD, [own, other, 0]),
            Reason::Ok
        );
        // The page needs a moment as well.
        let mut charged = false;
        for _ in 0..200 {
            sim.tick();
            charged |= is_in_the_middle(&sim, case);
        }
        assert!(charged);
    }
}

/// `cargo test --test research_field -- --ignored --nocapture`
#[test]
#[ignore = "prints two saves"]
fn print_scenes() {
    let scenes = CASES.map(|case| {
        let (sim, own, other) = scene(case);
        let place = |id: i32| {
            let (x, y) = sim.squad(id).expect("squad").anchor.tile();
            [x, y]
        };
        format!(
            "{{\"save\":{:?},\"own\":{:?},\"foe\":{:?},\"size\":{}}}",
            sim.save(),
            place(own),
            place(other),
            sim.map.size
        )
    });
    println!("scenes [{}]", scenes.join(","));
}
