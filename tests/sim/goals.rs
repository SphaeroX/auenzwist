//! Goals that are built on during the march, and goals beside a point that nobody can reach.

mod common;

use auenzwist_sim::data::{Difficulty, EventKind, Kind, Order, Reason, Troop, command};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::{Sim, pack_tile};
use common::run;

/// Grass everywhere, no computer player.
fn meadows(size: i32) -> Sim {
    let land = Land::new(size, 2).unwrap_or(Land::FIRST);
    let mut sim = Sim::on(land, 7, Some(Difficulty::Easy));
    sim.opponent = None;
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    refresh(&mut sim);
    sim
}

/// Building and tearing down refreshes the ways.
fn refresh(sim: &mut Sim) {
    let id = sim.add_building(0, Kind::House, 2, 2, 0, true);
    let done = sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    sim.events.clear();
}

fn target_of(sim: &Sim, id: i32) -> Point {
    sim.squad(id).expect("squad").target
}

/// Three tiles by three with the goal in the middle: no neighbour of the goal stays open.
fn build_on(sim: &mut Sim, goal: Point) {
    let (x, y) = goal.tile();
    sim.add_building(0, Kind::Barracks, x - 1, y - 1, 0, true);
    let around = (y - 1..=y + 1).flat_map(|y| (x - 1..=x + 1).map(move |x| (x, y)));
    let walk = sim.walk();
    let is_shut = |(x, y)| walk.index(x, y).is_some_and(|tile| walk[tile] == 0);
    assert!(around.into_iter().all(is_shut), "all around is built on");
}

/// Everybody stands around the building, as after the same order given anew.
fn assert_beside(sim: &Sim, id: i32, goal: Point) {
    let squad = sim.squad(id).expect("squad");
    assert_eq!(squad.order, Order::Idle);
    assert!(squad.anchor.within(goal, 4 * UNIT), "{:?}", squad.anchor);
    let mut men = sim.soldiers.iter().filter(|man| man.squad == id);
    assert!(men.all(|man| man.pos.within(goal, 6 * UNIT)));
    let is_no_way = |kind| kind == EventKind::NoWay;
    assert!(!sim.events.iter().any(|event| is_no_way(event.kind)));
}

#[test]
fn a_march_ends_beside_a_building_on_its_goal() {
    for size in [96, 128, 256] {
        let mut sim = meadows(size);
        let middle = size / 2;
        let id = sim.spawn_squad(0, Troop::Spearman, Point::tile_center(middle, middle - 15));
        let goal = Point::tile_center(middle, middle + 5);
        let answer = sim.command(0, command::MOVE, id, goal.x, goal.y, 0);
        assert_eq!(answer, Reason::Ok);
        run(&mut sim, 40);
        build_on(&mut sim, goal);
        run(&mut sim, 900);
        assert_beside(&sim, id, goal);
    }
}

#[test]
fn a_retreat_ends_beside_a_building_on_its_goal() {
    let mut sim = meadows(128);
    let id = sim.spawn_squad(0, Troop::Spearman, Point::tile_center(64, 64));
    assert_eq!(sim.command(0, command::RETREAT, id, 0, 0, 0), Reason::Ok);
    let goal = target_of(&sim, id);
    run(&mut sim, 40);
    build_on(&mut sim, goal);
    run(&mut sim, 1500);
    assert_beside(&sim, id, goal);
}

/// Squads that march side by side get places beside the point that was meant. No way there
/// means that all of them stay, also those whose own place could be reached.
#[test]
fn a_place_beside_a_point_without_a_way_is_refused() {
    let mut sim = meadows(128);
    let size = sim.map.size;
    // A lake of 40 tiles.
    for y in 40..80 {
        for x in 60..100 {
            sim.map.terrain[(y * size + x) as usize] = Terrain::Water;
        }
    }
    refresh(&mut sim);
    let id = sim.spawn_squad(0, Troop::Spearman, Point::tile_center(40, 60));
    let shore = Point::tile_center(56, 60);
    let order = |sim: &mut Sim, meant: (i32, i32)| {
        let meant = pack_tile(meant);
        sim.command(0, command::MOVE, id, shore.x, shore.y, meant)
    };
    let before = target_of(&sim, id);
    assert_eq!(order(&mut sim, (80, 60)), Reason::Unreachable);
    assert_eq!(order(&mut sim, (-4, 60)), Reason::OutsideMap);
    let squad = sim.squad(id).expect("squad");
    assert_eq!((squad.order, squad.target), (Order::Idle, before));
    // The edge of the lake counts as meant when somebody points just into it.
    assert_eq!(order(&mut sim, (62, 60)), Reason::Ok);
    assert_eq!(target_of(&sim, id), shore);
    assert_eq!(order(&mut sim, (50, 50)), Reason::Ok);
}
