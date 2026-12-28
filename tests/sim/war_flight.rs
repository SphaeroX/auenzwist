//! A routed squad runs for its castle. There it rallies, or it leaves the field: nobody hangs
//! around for ever.

mod common;
#[path = "common/war.rs"]
mod war;

use auenzwist_sim::data::{
    Difficulty, EventKind, Formation, Kind, LOST_AFTER, Order, RALLY_MORALE, Reason, Troop, command,
};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::{Sim, Squad};
use common::{SEED, meadow, quiet, run};
use std::collections::BTreeMap;
use war::{attack_nearest, set_formation};

/// Spearmen who have just lost their nerve. Their enemies are gone.
fn routed() -> (Sim, i32) {
    let mut sim = quiet(SEED);
    let middle = meadow(&sim);
    let id = sim.spawn_squad(0, Troop::Spearman, middle);
    set_formation(&mut sim, 0, id, Formation::Wedge);
    let beside = Point::new(middle.x + 2 * UNIT, middle.y);
    let foe = sim.spawn_squad(1, Troop::ShieldBearer, beside);
    for _ in 0..3 {
        sim.spawn_squad(1, Troop::ShieldBearer, beside);
    }
    sim.command(0, command::ATTACK_SQUAD, id, foe, 0, 0);
    for _ in 0..2_000 {
        run(&mut sim, 1);
        if squad(&sim, id).flees {
            sim.squads.retain(|squad| squad.owner == 0);
            sim.soldiers.retain(|man| man.owner == 0);
            return (sim, id);
        }
    }
    panic!("nobody fled");
}

fn squad(sim: &Sim, id: i32) -> &Squad {
    sim.squad(id).expect("squad")
}

fn way_home(sim: &Sim, id: i32) -> i32 {
    let castle = sim.castle(0).expect("castle").center();
    squad(sim, id).anchor.dist(castle)
}

#[test]
fn a_routed_squad_hears_no_orders_until_it_has_rallied() {
    let (mut sim, id) = routed();
    let there = squad(&sim, id).anchor;
    assert_eq!(squad(&sim, id).order, Order::Retreat);
    assert_eq!(squad(&sim, id).formation, Formation::Line);
    let before = sim.checksum();
    for (kind, a, b) in [
        (command::MOVE, there.x, there.y),
        (command::HOLD, 1, 0),
        (command::RETREAT, 0, 0),
        (command::SET_FORMATION, 1, 0),
        (command::REFILL, 0, 0),
        (command::DISMISS, 0, 0),
        (
            command::ATTACK_BUILDING,
            sim.castle(1).expect("castle").id,
            0,
        ),
    ] {
        let answer = sim.command(0, kind, id, a, b, 0);
        assert_eq!(answer, Reason::Fleeing, "order {kind}");
    }
    assert_eq!(sim.checksum(), before);
    // The other player learns nothing about it.
    assert_eq!(sim.command(1, command::HOLD, id, 1, 0, 0), Reason::NotYours);

    let start = way_home(&sim, id);
    let mut last_morale = 0;
    while squad(&sim, id).flees {
        last_morale = squad(&sim, id).morale;
        run(&mut sim, 1);
        assert!(sim.tick < 6_000, "still running");
    }
    assert!(way_home(&sim, id) < start / 2);
    assert_eq!(last_morale, RALLY_MORALE - 1);
    assert!(squad(&sim, id).morale >= RALLY_MORALE);
    let answer = sim.command(0, command::HOLD, id, 1, 0, 0);
    assert_eq!(answer, Reason::Ok);
}

/// Walls of houses all around: there is no way home any more.
fn wall_in(sim: &mut Sim, id: i32) {
    let (x, y) = squad(sim, id).anchor.tile();
    for step in -4..=4 {
        for (dx, dy) in [(step * 2, -8), (step * 2, 8), (-8, step * 2), (8, step * 2)] {
            sim.add_building(1, Kind::House, x + dx, y + dy, 0, true);
        }
    }
}

#[test]
fn whoever_finds_no_way_leaves_the_field_with_all_men() {
    let (mut sim, id) = routed();
    wall_in(&mut sim, id);
    let start = sim.tick;
    let men = sim.soldiers.len() as i32;
    let fallen = sim.players[0].fallen;
    let mut residents = 0;
    sim.events.clear();
    while sim.squad(id).is_some() {
        assert!(squad(&sim, id).flees, "rallied out in the field");
        // Newcomers may arrive in the meantime, but not in the very same step.
        residents = sim.players[0].residents;
        run(&mut sim, 1);
        assert!(sim.tick <= start + 3 * LOST_AFTER, "still there");
    }
    assert!(sim.tick >= start + LOST_AFTER);
    assert!(sim.soldiers.is_empty());
    // They are gone, but nobody has slain them.
    assert_eq!(sim.players[0].residents, residents - men);
    assert_eq!(sim.players[0].fallen, fallen);
    let count = |kind| sim.events.iter().filter(|event| event.kind == kind).count();
    assert_eq!(count(EventKind::SquadLost), 1);
    assert!(count(EventKind::NoWay) <= 1, "one message is enough");
}

/// The way was only closed for a moment.
#[test]
fn whoever_was_held_up_runs_on_once_the_way_is_open() {
    let (mut sim, id) = routed();
    wall_in(&mut sim, id);
    run(&mut sim, LOST_AFTER / 2);
    let houses: Vec<i32> = sim
        .buildings
        .iter()
        .filter(|building| building.owner == 1 && building.kind == Kind::House)
        .map(|building| building.id)
        .collect();
    for house in houses {
        assert_eq!(
            sim.command(1, command::DEMOLISH, house, 0, 0, 0),
            Reason::Ok
        );
    }
    while squad(&sim, id).flees {
        run(&mut sim, 1);
        assert!(sim.tick < 6_000, "still running");
    }
    assert!(squad(&sim, id).morale >= RALLY_MORALE);
}

#[test]
fn a_retreat_by_order_is_no_flight() {
    let mut sim = quiet(SEED);
    let place = meadow(&sim);
    let id = sim.spawn_squad(0, Troop::Archer, place);
    assert_eq!(sim.command(0, command::RETREAT, id, 0, 0, 0), Reason::Ok);
    run(&mut sim, 5);
    assert!(!squad(&sim, id).flees);
    let answer = sim.command(0, command::MOVE, id, place.x, place.y, 0);
    assert_eq!(answer, Reason::Ok);
}

/// Many squads of all kinds on several lands. Every flight ends, and none takes longer than the
/// way home and the time for the nerves.
#[test]
fn no_flight_lasts_for_ever() {
    const LONGEST: i32 = 4_000;
    let (mut rallied, mut gone, mut slain) = (0, 0, 0);
    for (seed, size) in [
        (1, 96),
        (2, Land::SMALL),
        (3, Land::SMALL),
        (4, Land::LARGE),
    ] {
        let land = if size == 96 {
            Land::FIRST
        } else {
            Land::new(size, 2).expect("possible land")
        };
        let mut sim = Sim::on(land, seed, Some(Difficulty::Easy));
        sim.opponent = None;
        let homes = [0, 1].map(|player| sim.castle(player).expect("castle").center());
        for turn in 0..36 {
            let owner = turn % 2;
            let part = 14 + turn as i32 / 6 * 2;
            let place = homes[owner].towards(homes[1 - owner], part * UNIT);
            let kind = Troop::EVERY[turn / 2 % 6];
            sim.spawn_squad(owner, kind, place);
        }
        let mut began: BTreeMap<i32, i32> = BTreeMap::new();
        for _ in 0..9_000 {
            if sim.tick % 20 == 0 && sim.tick < 4_000 {
                attack_nearest(&mut sim);
            }
            run(&mut sim, 1);
            let lost: Vec<i32> = sim.players.iter().map(|player| player.fallen).collect();
            assert!(lost.iter().all(|&men| men >= 0));
            for squad in sim.squads.iter().filter(|squad| squad.flees) {
                let start = *began.entry(squad.id).or_insert(sim.tick);
                assert!(sim.tick - start < LONGEST, "seed {seed}, {squad:?}");
            }
            began.retain(|&id, _| match sim.squad(id) {
                Some(squad) if squad.flees => true,
                Some(_) => {
                    rallied += 1;
                    false
                }
                None => {
                    gone += 1;
                    false
                }
            });
            slain += sim
                .events
                .drain(..)
                .filter(|e| e.kind == EventKind::SquadLost)
                .count();
            if sim.winner.is_some() {
                break;
            }
        }
        let is_over = sim.winner.is_some();
        assert!(is_over || sim.squads.iter().all(|squad| !squad.flees));
    }
    assert!(rallied > 3, "{rallied} rallied, {gone} gone, {slain} lost");
}
