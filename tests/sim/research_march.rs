//! The order of march: squads with one order arrive together, wherever they set out from.
//! `docs/research/Task_18-research.md`, section 5.3, K2.

#[path = "common/field_with_research.rs"]
mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Activity, MINUTE, Order, Troop};
use auenzwist_sim::houses::Lineup;
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use common::{MARCH, at, attack, go, grant, grass, men, refresh, run, squad};

/// Together means within two seconds.
const TOGETHER: i32 = 20;
const EAST: i32 = 256;
const ROW: i32 = 64;
const GOAL: i32 = 96;

fn field(knows: bool) -> Sim {
    let mut sim = grass(5);
    if knows {
        grant(&mut sim, 0, &MARCH);
    }
    sim
}

/// When each of the squads stops for good.
fn arrivals(sim: &mut Sim, squads: &[i32]) -> Vec<i32> {
    let mut times = vec![0; squads.len()];
    while times.contains(&0) {
        sim.tick();
        assert!(sim.tick < 6 * MINUTE, "somebody never arrives: {times:?}");
        for (time, &id) in times.iter_mut().zip(squads) {
            if *time == 0 && sim.squad(id).expect("squad").order == Order::Idle {
                *time = sim.tick;
            }
        }
    }
    times
}

fn spread(times: &[i32]) -> i32 {
    let first = times.iter().min().expect("a time");
    times.iter().max().expect("a time") - first
}

/// Riders set out so many tiles nearer to the goal than the shield bearers.
fn riders_and_shields(knows: bool, nearer: i32) -> Vec<i32> {
    let mut sim = field(knows);
    let riders = squad(
        &mut sim,
        0,
        Troop::MountedKnight,
        at(GOAL - 65 + nearer, ROW),
        EAST,
    );
    let shields = squad(&mut sim, 0, Troop::ShieldBearer, at(GOAL - 65, ROW), EAST);
    let ids = [riders, shields];
    for id in ids {
        go(&mut sim, 0, id, at(GOAL, ROW));
    }
    arrivals(&mut sim, &ids)
}

#[test]
fn riders_wait_for_shield_bearers_from_farther_away() {
    for nearer in [25, 40] {
        let times = riders_and_shields(true, nearer);
        assert!(spread(&times) <= TOGETHER, "{nearer}: {times:?}");
    }
}

#[test]
fn without_the_advance_everybody_comes_when_he_can() {
    for nearer in [25, 40] {
        let times = riders_and_shields(false, nearer);
        assert!(spread(&times) > 400, "{nearer}: {times:?}");
    }
}

#[test]
fn nobody_is_slower_than_the_slowest_would_be_alone() {
    let mut sim = field(true);
    let shields = squad(&mut sim, 0, Troop::ShieldBearer, at(GOAL - 65, ROW), EAST);
    go(&mut sim, 0, shields, at(GOAL, ROW));
    let alone = arrivals(&mut sim, &[shields])[0];
    let times = riders_and_shields(true, 40);
    assert!((times[1] - alone).abs() <= TOGETHER, "{alone} {times:?}");
}

/// From three sides upon one squad.
#[test]
fn a_pincer_closes_at_one_moment() {
    let contact = |knows: bool| {
        let mut sim = field(knows);
        let foe = squad(&mut sim, 1, Troop::ShieldBearer, at(70, 60), EAST);
        let ids = [
            squad(&mut sim, 0, Troop::Spearman, at(28, 60), EAST),
            squad(&mut sim, 0, Troop::MountedKnight, at(70, 86), EAST),
            squad(&mut sim, 0, Troop::ShieldBearer, at(118, 60), EAST),
        ];
        for id in ids {
            attack(&mut sim, 0, id, foe);
        }
        let mut times = [0; 3];
        while times.contains(&0) && sim.tick < 2 * MINUTE {
            sim.tick();
            // Only the ways count here.
            for man in &mut sim.soldiers {
                man.hp = man.kind.data().hp;
            }
            for (time, id) in times.iter_mut().zip(ids) {
                let strikes = men(&sim, id).any(|man| man.activity == Activity::Fight);
                if *time == 0 && strikes {
                    *time = sim.tick;
                }
            }
        }
        times
    };
    let times = contact(true);
    // The last tiles everybody runs at his own pace.
    assert!(spread(&times) <= 4 * TOGETHER, "{times:?}");
    assert!(spread(&contact(false)) > 10 * TOGETHER);
}

/// A fifth of the own pace is the least, however far away the others are.
#[test]
fn nobody_goes_slower_than_a_fifth() {
    let mut sim = field(true);
    let riders = squad(&mut sim, 0, Troop::MountedKnight, at(GOAL - 6, ROW), EAST);
    let shields = squad(&mut sim, 0, Troop::ShieldBearer, at(GOAL - 70, ROW), EAST);
    for id in [riders, shields] {
        go(&mut sim, 0, id, at(GOAL, ROW));
    }
    let before = sim.squad(riders).expect("squad").anchor;
    run(&mut sim, 50);
    let way = sim.squad(riders).expect("squad").anchor.dist(before);
    let least = Troop::MountedKnight.data().speed / 5 * 50;
    assert!(
        (least - UNIT / 4..=least + UNIT / 4).contains(&way),
        "{way}"
    );
}

/// Way of the riders in eight seconds, after something happened to the shield bearers.
fn way_of_riders(change: impl Fn(&mut Sim, i32)) -> i32 {
    let mut sim = field(true);
    let riders = squad(&mut sim, 0, Troop::MountedKnight, at(GOAL - 40, ROW), EAST);
    let shields = squad(&mut sim, 0, Troop::ShieldBearer, at(GOAL - 65, ROW), EAST);
    for id in [riders, shields] {
        go(&mut sim, 0, id, at(GOAL, ROW));
    }
    change(&mut sim, shields);
    // On the march nobody stops for a fight in the first three seconds.
    run(&mut sim, 40);
    let before = sim.squad(riders).expect("squad").anchor;
    run(&mut sim, 80);
    sim.squad(riders).expect("squad").anchor.dist(before)
}

#[test]
fn whoever_fights_or_flees_or_has_no_way_does_not_count() {
    let slow = way_of_riders(|_, _| {});
    let full = Troop::MountedKnight.data().speed * 80;
    assert!(slow < full / 2, "{slow}");
    let flees = way_of_riders(|sim, shields| {
        let squad = sim.squads.iter_mut().find(|squad| squad.id == shields);
        squad.expect("squad").flees = true;
    });
    assert!(flees > full * 9 / 10, "{flees} of {full}");
    let fights = way_of_riders(|sim, shields| {
        let foe = squad(sim, 1, Troop::ShieldBearer, at(GOAL - 64, ROW), EAST);
        for man in sim.soldiers.iter_mut().filter(|man| man.squad == foe) {
            man.hp = 1_000_000;
        }
        assert!(sim.squad(shields).is_some());
    });
    assert!(fights > full * 8 / 10, "{fights} of {full}");
    // On an island: the way there and back is endless, and adding to it must not overflow.
    let cut_off = way_of_riders(|sim, _| {
        let size = sim.map.size;
        let (x, y) = (GOAL - 65, ROW);
        for dy in -5..=5_i32 {
            for dx in -5..=5_i32 {
                if dx.abs().max(dy.abs()) >= 4 {
                    sim.map.terrain[((y + dy) * size + x + dx) as usize] = Terrain::Water;
                }
            }
        }
        refresh(sim);
    });
    assert!(cut_off > full * 9 / 10, "{cut_off} of {full}");
}

#[test]
fn orders_of_another_moment_or_place_are_not_common() {
    let way = |later: i32, goal: Point| {
        let mut sim = field(true);
        let riders = squad(&mut sim, 0, Troop::MountedKnight, at(GOAL - 40, ROW), EAST);
        let shields = squad(&mut sim, 0, Troop::ShieldBearer, at(GOAL - 65, ROW), EAST);
        go(&mut sim, 0, shields, goal);
        run(&mut sim, later);
        go(&mut sim, 0, riders, at(GOAL, ROW));
        let before = sim.squad(riders).expect("squad").anchor;
        run(&mut sim, 60);
        sim.squad(riders).expect("squad").anchor.dist(before)
    };
    let common = way(0, at(GOAL, ROW));
    assert!(way(10, at(GOAL, ROW)) > common * 3 / 2);
    assert!(way(0, at(GOAL, ROW + 24)) > common * 3 / 2);
}

/// Nothing of it is written down, the marches go on from what the squads are.
#[test]
fn a_common_march_goes_on_from_a_save() {
    // On the land of the seed, a save knows no other.
    let mut sim = Sim::with_research(
        Land::new(Land::SMALL, 2).expect("possible land"),
        5,
        Lineup::default(),
    );
    grant(&mut sim, 0, &MARCH);
    let [home, foe] = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let way = home.dist(foe);
    let ids = [
        sim.spawn_squad(0, Troop::MountedKnight, home.towards(foe, way / 3)),
        sim.spawn_squad(0, Troop::ShieldBearer, home.towards(foe, 8 * UNIT)),
    ];
    for player in &mut sim.players {
        player.residents = 60;
    }
    for id in ids {
        go(&mut sim, 0, id, home.towards(foe, way * 2 / 3));
    }
    run(&mut sim, 150);
    let words = sim.save();
    let mut loaded = Sim::load(&words).expect("sound save");
    assert_eq!(loaded.save(), words);
    for _ in 0..300 {
        sim.tick();
        loaded.tick();
        assert_eq!(loaded.checksums().words(), sim.checksums().words());
    }
}
