//! Three hundred men at a ford, and ways that are closed on the march.

mod common;

use auenzwist_sim::data::{Difficulty, EventKind, Kind, Order, Reason, Troop, command};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::path::can_stand;
use auenzwist_sim::{Sim, Soldier};
use common::run;

const MEN: usize = 300;

/// First column and width.
type Ford = (i32, i32);

/// Grass and a river of three rows with fords of these columns, seen from the middle.
fn river(size: i32, fords: &[Ford]) -> Sim {
    let land = Land::new(size, 2).unwrap_or(Land::FIRST);
    let mut sim = Sim::on(land, 7, Some(Difficulty::Easy));
    sim.opponent = None;
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    set_fords(&mut sim, fords);
    sim
}

fn set_fords(sim: &mut Sim, fords: &[Ford]) {
    let size = sim.map.size;
    let middle = size / 2;
    for y in middle..middle + 3 {
        for x in 0..size {
            let is_ford = fords
                .iter()
                .any(|&(first, width)| (first..first + width).contains(&(x - middle)));
            sim.map.terrain[(y * size + x) as usize] = if is_ford {
                Terrain::Ford
            } else {
                Terrain::Water
            };
        }
    }
    // Building and tearing down refreshes the ways.
    let id = sim.add_building(0, Kind::House, 2, 2, 0, true);
    let done = sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    sim.events.clear();
}

/// Squads north of the river on their way to the south.
fn march(sim: &mut Sim) -> Vec<(i32, Point)> {
    let middle = sim.map.size / 2;
    let mut goals = Vec::new();
    while sim.soldiers.len() < MEN {
        let kind = Troop::ALL[goals.len() % 3];
        let id = sim.spawn_squad(0, kind, Point::tile_center(middle, middle - 12));
        let (x, y) = (middle * UNIT, (middle + 14) * UNIT);
        assert_eq!(sim.command(0, command::MOVE, id, x, y, 0), Reason::Ok);
        goals.push((id, sim.squad(id).expect("squad").target));
    }
    goals
}

fn at_their_goals(sim: &Sim, goals: &[(i32, Point)]) -> usize {
    let goal = |squad: i32| goals.iter().find(|goal| goal.0 == squad).expect("goal").1;
    let men = sim.soldiers.iter();
    men.filter(|man| man.pos.within(goal(man.squad), 3 * UNIT))
        .count()
}

fn places(sim: &Sim) -> Vec<Point> {
    sim.soldiers.iter().map(|man| man.pos).collect()
}

#[test]
fn three_hundred_men_cross_a_ford() {
    for size in [96, 128, 256] {
        for (width, limit) in [(1, 1000), (3, 850)] {
            let mut sim = river(size, &[(0, width)]);
            let goals = march(&mut sim);
            run(&mut sim, limit);
            let men = sim.soldiers.len();
            assert_eq!(at_their_goals(&sim, &goals), men, "{size}, width {width}");
        }
    }
}

#[test]
fn a_closed_way_is_refused_and_the_squad_stays() {
    let mut sim = river(128, &[]);
    let id = sim.spawn_squad(0, Troop::Spearman, Point::tile_center(64, 52));
    run(&mut sim, 60);
    let before = (places(&sim), sim.squad(id).expect("squad").order);
    let answer = sim.command(0, command::MOVE, id, 64 * UNIT, 78 * UNIT, 0);
    assert_eq!(answer, Reason::Unreachable);
    run(&mut sim, 100);
    assert_eq!((places(&sim), sim.squad(id).expect("squad").order), before);
}

#[test]
fn a_way_closed_on_the_march_is_told_and_nobody_trembles() {
    for size in [96, 128, 256] {
        let mut sim = river(size, &[(0, 3)]);
        march(&mut sim);
        run(&mut sim, 230);
        set_fords(&mut sim, &[]);
        run(&mut sim, 400);
        let before = places(&sim);
        assert!(sim.squads.iter().all(|squad| squad.order == Order::Idle));
        run(&mut sim, 50);
        assert_eq!(places(&sim), before, "{size}");
        // Once for each squad.
        let told = sim.events.iter().filter(|e| e.kind == EventKind::NoWay);
        assert_eq!(told.count(), sim.squads.len(), "{size}");
    }
}

#[test]
fn a_way_closed_on_the_march_leads_to_the_other_ford() {
    let mut sim = river(128, &[(0, 3), (20, 3)]);
    let goals = march(&mut sim);
    run(&mut sim, 60);
    set_fords(&mut sim, &[(20, 3)]);
    run(&mut sim, 1600);
    assert_eq!(at_their_goals(&sim, &goals), sim.soldiers.len());
    assert!(
        sim.events
            .iter()
            .all(|event| event.kind != EventKind::NoWay)
    );
}

/// The middles of the squads lie in the ford, most men stand before it. Whoever is dry goes on.
#[test]
fn a_squad_whose_middle_is_flooded_goes_on_from_its_men() {
    let mut sim = river(128, &[(0, 3), (20, 3)]);
    let goals = march(&mut sim);
    run(&mut sim, 230);
    set_fords(&mut sim, &[(20, 3)]);
    let is_dry = |man: &&Soldier| can_stand(sim.walk(), man.pos);
    let dry: Vec<i32> = sim
        .soldiers
        .iter()
        .filter(is_dry)
        .map(|man| man.id)
        .collect();
    assert!((100..MEN).contains(&dry.len()), "{}", dry.len());
    run(&mut sim, 1600);
    let goal = |squad: i32| goals.iter().find(|goal| goal.0 == squad).expect("goal").1;
    let men = sim.soldiers.iter().filter(|man| dry.contains(&man.id));
    let lost = men.filter(|man| !man.pos.within(goal(man.squad), 3 * UNIT));
    assert_eq!(lost.count(), 0);
}

#[test]
fn an_attack_without_a_way_is_refused() {
    let mut sim = river(128, &[]);
    let id = sim.spawn_squad(0, Troop::Spearman, Point::tile_center(64, 52));
    let archers = sim.spawn_squad(0, Troop::Archer, Point::tile_center(60, 61));
    let foe = sim.spawn_squad(1, Troop::Spearman, Point::tile_center(60, 69));
    let house = sim.add_building(1, Kind::House, 64, 74, 0, true);
    for (order, goal) in [
        (command::ATTACK_SQUAD, foe),
        (command::ATTACK_BUILDING, house),
    ] {
        assert_eq!(sim.command(0, order, id, goal, 0, 0), Reason::Unreachable);
        assert_eq!(sim.squad(id).expect("squad").order, Order::Idle);
    }
    // They need no way to shoot over the water.
    let answer = sim.command(0, command::ATTACK_SQUAD, archers, foe, 0, 0);
    assert_eq!(answer, Reason::Ok);
}

#[test]
fn an_attack_whose_way_is_closed_ends_with_a_word() {
    for is_house in [true, false] {
        let mut sim = river(128, &[(0, 3)]);
        let id = sim.spawn_squad(0, Troop::Spearman, Point::tile_center(64, 50));
        let (order, goal) = if is_house {
            let house = sim.add_building(1, Kind::House, 64, 80, 0, true);
            (command::ATTACK_BUILDING, house)
        } else {
            let foe = sim.spawn_squad(1, Troop::Spearman, Point::tile_center(64, 80));
            (command::ATTACK_SQUAD, foe)
        };
        assert_eq!(sim.command(0, order, id, goal, 0, 0), Reason::Ok);
        run(&mut sim, 60);
        assert_eq!(sim.squad(id).expect("squad").order, Order::Attack);
        set_fords(&mut sim, &[]);
        run(&mut sim, 200);
        let told = sim.events.iter().filter(|e| e.kind == EventKind::NoWay);
        assert_eq!(told.count(), 1);
        assert_eq!(sim.squad(id).expect("squad").order, Order::Idle);
        let before = places(&sim);
        run(&mut sim, 50);
        assert_eq!(places(&sim), before);
    }
}
