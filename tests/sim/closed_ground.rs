//! Ground that is closed under and around men in a throng.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, Reason, Troop, command};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::path::can_stand;
use std::collections::BTreeSet;

fn meadows() -> Sim {
    let land = Land::new(128, 2).unwrap_or(Land::FIRST);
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

/// Men change places in a throng. Whoever stands on dry ground must not get the place of a
/// comrade whose ground was flooded.
#[test]
fn nobody_changes_places_into_closed_ground() {
    for shift in 0..6 {
        let mut sim = meadows();
        for turn in 0..24 {
            let kind = Troop::ALL[turn % 3];
            let id = sim.spawn_squad(0, kind, Point::tile_center(64, 48 + shift));
            let answer = sim.command(0, command::MOVE, id, 64 * UNIT, 74 * UNIT, 0);
            assert_eq!(answer, Reason::Ok);
        }
        common::run(&mut sim, 60 + 15 * shift);
        // A chequerboard of puddles, one tile each, so nobody is locked in.
        let size = sim.map.size;
        for y in (40..90).step_by(2) {
            for x in (40..90).step_by(2) {
                sim.map.terrain[(y * size + x) as usize] = Terrain::Water;
            }
        }
        refresh(&mut sim);
        let dry = |sim: &Sim| -> BTreeSet<i32> {
            let men = sim.soldiers.iter();
            men.filter(|man| can_stand(sim.walk(), man.pos))
                .map(|man| man.id)
                .collect()
        };
        let mut before = dry(&sim);
        assert!(before.len() < sim.soldiers.len(), "somebody stands in it");
        for _ in 0..400 {
            sim.tick();
            let now = dry(&sim);
            let lost: Vec<_> = before.difference(&now).collect();
            assert!(lost.is_empty(), "{shift}, {}: {lost:?}", sim.tick);
            before = now;
        }
    }
}
