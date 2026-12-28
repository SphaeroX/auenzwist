//! A wall across level ground, and gear before it.
#![allow(dead_code, reason = "not every test file uses every helper")]

use crate::walls::{Tile, level, order, piece_at, run, send, squad};
use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Order, Reason, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::Point;
use auenzwist_sim::pack_tile;
use auenzwist_sim::siege::{Gear, GearKind};
use auenzwist_sim::walls::WallPart;

/// The middle of the wall. Attackers come from the south.
pub const GOAL: Tile = (64, 64);

/// A stone wall of side 0 from west to east with `part` in the middle, and the number of that.
pub fn front(part: WallPart) -> (Sim, i32) {
    let mut sim = level(128);
    for x in 52..=76 {
        let here = if x == GOAL.0 { part } else { WallPart::Wall };
        sim.put_piece(0, x, GOAL.1, here);
    }
    let id = piece_at(&sim, GOAL);
    (sim, id)
}

pub fn gear(sim: &Sim, id: i32) -> Option<&Gear> {
    sim.walls.craft.gear.iter().find(|gear| gear.id == id)
}

/// Draws some numbers, so that the same scene comes out differently.
pub fn shuffle(sim: &mut Sim, seed: u32) {
    for _ in 0..seed {
        sim.draw_number();
    }
}

/// A finished device with its crew on the way to its goal.
pub fn bring(sim: &mut Sim, kind: GearKind, crew: Troop, at: Tile, goal: i32) -> (i32, i32) {
    let id = squad(sim, 1, crew, at);
    run(sim, 10);
    let place = sim.squad(id).expect("a squad").anchor;
    let device = sim.put_gear(1, kind, place, id, goal);
    let answer = use_gear(sim, 1, device, goal);
    assert_eq!(answer, Reason::Ok);
    (id, device)
}

pub fn use_gear(sim: &mut Sim, owner: usize, gear: i32, goal: i32) -> Reason {
    order(sim, owner, command::USE_GEAR, [gear, goal, 0])
}

pub fn take_gear(sim: &mut Sim, owner: usize, squad: i32, gear: i32) -> Reason {
    order(sim, owner, command::TAKE_GEAR, [squad, gear, 0])
}

pub fn build(
    sim: &mut Sim,
    owner: usize,
    squad: i32,
    kind: GearKind,
    at: Tile,
    goal: i32,
) -> Reason {
    let place = pack_tile(at);
    sim.command(
        owner as i32,
        command::BUILD_GEAR,
        squad,
        kind.id(),
        place,
        goal,
    )
}

pub fn pitch(sim: &mut Sim, owner: usize, squad: i32, at: Tile) -> Reason {
    order(sim, owner, command::THROW, [squad, 0, pack_tile(at)])
}

pub fn bees(sim: &mut Sim, owner: usize, squad: i32, at: Tile) -> Reason {
    order(sim, owner, command::THROW, [squad, 1, pack_tile(at)])
}

pub fn douse(sim: &mut Sim, owner: usize, squad: i32, at: Tile) -> Reason {
    order(sim, owner, command::DOUSE, [squad, pack_tile(at), 0])
}

pub fn stones(sim: &mut Sim, owner: usize, squad: i32, on: bool) -> Reason {
    order(sim, owner, command::DROP_STONES, [squad, i32::from(on), 0])
}

/// A squad of side 0 that stands on the wall.
pub fn guard(sim: &mut Sim, kind: Troop, at: Tile) -> i32 {
    let id = squad(sim, 0, kind, (at.0, at.1 - 3));
    assert_eq!(send(sim, 0, id, at), Reason::Ok);
    run(sim, 200);
    assert_eq!(men_up(sim, 0, id), men(sim, id), "all on the crown");
    id
}

pub fn men(sim: &Sim, squad: i32) -> usize {
    sim.soldiers.iter().filter(|man| man.squad == squad).count()
}

pub fn men_up(sim: &Sim, owner: usize, squad: i32) -> usize {
    let men = sim.soldiers.iter();
    men.filter(|man| man.owner == owner && man.squad == squad)
        .filter(|man| sim.walls.up.contains(&man.id))
        .count()
}

/// Sends the men above a number away, as if they had fallen long ago.
pub fn keep_men(sim: &mut Sim, squad: i32, count: usize) {
    let mut left = count;
    let gone: Vec<i32> = sim
        .soldiers
        .iter()
        .filter(|man| man.squad == squad)
        .filter(|_| {
            let goes = left == 0;
            left = left.saturating_sub(1);
            goes
        })
        .map(|man| man.id)
        .collect();
    sim.soldiers.retain(|man| !gone.contains(&man.id));
    sim.walls.up.retain(|id| !gone.contains(id));
}

pub fn is_idle(sim: &Sim, squad: i32) -> bool {
    sim.squad(squad)
        .is_some_and(|squad| squad.order == Order::Idle)
}

pub fn center((x, y): Tile) -> Point {
    Point::tile_center(x, y)
}

/// A land as its seed draws it, because a save keeps no terrain. The tile is the middle of a
/// dry open place in the north of which a ring of seven tiles fits and before it an army.
pub fn drawn() -> (Sim, Tile) {
    let land = Land::new(128, 2).expect("land");
    let mut sim = Sim::on(land, 21, Some(Difficulty::Easy));
    sim.opponent = None;
    for player in &mut sim.players {
        player.goods = [2000; 5];
        player.residents = 260;
    }
    let is_free = |x: i32, y: i32| {
        let size = sim.map.size;
        let is_inside = (1..size - 1).contains(&x) && (1..size - 1).contains(&y);
        let tile = (y * size + x) as usize;
        is_inside && sim.view(0)[tile] > 0 && !sim.map.terrain[tile].is_wet()
    };
    let is_open = |x: i32, y: i32| {
        (x - 8..=x + 8).all(|column| (y - 8..=y + 15).all(|row| is_free(column, row)))
    };
    let mut places = (0..128).flat_map(|y| (0..128).map(move |x| (x, y)));
    let place = places.find(|&(x, y)| is_open(x, y));
    let place = place.expect("an open place");
    (sim, place)
}
