//! Helpers shared by the simulation tests.
#![allow(dead_code, reason = "not every test file uses every helper")]

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, Reason, Troop, command};
use auenzwist_sim::map::SIZE;
use auenzwist_sim::math::Point;

pub const SEED: u32 = 7;

/// A match without the computer player.
pub fn quiet(seed: u32) -> Sim {
    let mut sim = Sim::new(seed, Difficulty::Easy);
    sim.opponent = None;
    sim
}

pub fn rich(seed: u32) -> Sim {
    let mut sim = quiet(seed);
    sim.players[0].goods = [2000; 5];
    sim.players[1].goods = [2000; 5];
    sim
}

pub fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.tick();
    }
}

pub fn build(sim: &mut Sim, player: usize, kind: Kind) -> i32 {
    let (x, y) = sim
        .find_place(player, kind)
        .unwrap_or_else(|| panic!("no place for {kind:?}"));
    let reason = sim.command(player as i32, command::BUILD, kind.id(), x, y, 0);
    assert_eq!(reason, Reason::Ok, "{kind:?} at {x}, {y}");
    sim.buildings.last().expect("building").id
}

/// Finished at once.
pub fn put(sim: &mut Sim, player: usize, kind: Kind) -> i32 {
    let (x, y) = sim
        .find_place(player, kind)
        .unwrap_or_else(|| panic!("no place for {kind:?}"));
    sim.add_building(player, kind, x, y, 0, true)
}

/// First corner that gives exactly this answer.
pub fn place_with(sim: &Sim, kind: Kind, reason: Reason) -> Option<(i32, i32)> {
    (-1..=SIZE)
        .flat_map(|y| (-1..=SIZE).map(move |x| (x, y)))
        .find(|&(x, y)| sim.can_place(0, kind.id(), x, y, 0) == reason)
}

/// Middle of a large flat meadow far away from both castles.
pub fn meadow(sim: &Sim) -> Point {
    let castles = sim.map.castles;
    (0..SIZE * SIZE)
        .map(|tile| (tile % SIZE, tile / SIZE))
        .filter(|&(x, y)| {
            castles
                .iter()
                .all(|&(cx, cy)| (cx - x).abs().max((cy - y).abs()) > 14)
        })
        .find(|&(x, y)| {
            (-6..=6).all(|dy| {
                (-6..=6).all(|dx| {
                    sim.map
                        .at(x + dx, y + dy)
                        .is_some_and(|terrain| terrain.walk_cost() == 10)
                })
            })
        })
        .map(|(x, y)| Point::tile_center(x, y))
        .expect("meadow")
}

/// Two groups face each other on a meadow. Returns the living soldiers of both sides.
pub fn duel(seed: u32, left: &[Troop], right: &[Troop]) -> (usize, usize) {
    let mut sim = quiet(seed);
    let middle = meadow(&sim);
    let place = |sim: &mut Sim, owner: usize, kinds: &[Troop], x: i32| -> Vec<i32> {
        kinds
            .iter()
            .map(|&kind| sim.spawn_squad(owner, kind, Point::new(middle.x + x, middle.y)))
            .collect()
    };
    let ours = place(&mut sim, 0, left, -4 * 1024);
    let theirs = place(&mut sim, 1, right, 4 * 1024);
    // Both sides form up first.
    for _ in 0..60 {
        sim.tick();
    }
    for &id in &ours {
        sim.command(0, command::ATTACK_SQUAD, id, theirs[0], 0, 0);
    }
    for &id in &theirs {
        sim.command(1, command::ATTACK_SQUAD, id, ours[0], 0, 0);
    }
    let count = |sim: &Sim, owner: usize| sim.soldiers.iter().filter(|s| s.owner == owner).count();
    for _ in 0..1500 {
        sim.tick();
        let routed = |owner: usize| {
            sim.squads
                .iter()
                .filter(|squad| squad.owner == owner)
                .all(|squad| squad.morale < 20)
        };
        if routed(0) || routed(1) {
            break;
        }
    }
    (count(&sim, 0), count(&sim, 1))
}
