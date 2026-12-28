//! Walls on level ground, and a slow search for ways that knows only the rules.
#![allow(dead_code, reason = "not every test file uses every helper")]

use auenzwist_sim::data::{Difficulty, Kind, LineKind, Reason, Troop, command};
use auenzwist_sim::field::Field;
use auenzwist_sim::ground::Ground;
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::Point;
use auenzwist_sim::path::{FAR, Walk};
use auenzwist_sim::walls::{GateMode, WallPart};
use auenzwist_sim::{Sim, pack_tile};

pub type Tile = (i32, i32);

/// Level grass without a computer player. Both castles stand where the seed put them.
pub fn level(size: i32) -> Sim {
    let land = Land::new(size, 2).unwrap_or(Land::FIRST);
    let mut sim = Sim::on(land, 7, Some(Difficulty::Easy));
    sim.opponent = None;
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    for player in &mut sim.players {
        player.goods = [2000; 5];
    }
    // Any change of buildings makes the simulation work out the ground again.
    let id = sim.add_building(0, Kind::House, 1, 1, 0, true);
    sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    sim
}

pub fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.tick();
    }
}

pub fn tile(sim: &Sim, (x, y): Tile) -> usize {
    (y * sim.map.size + x) as usize
}

/// A finished row from west to east.
pub fn row(sim: &mut Sim, owner: usize, columns: std::ops::RangeInclusive<i32>, y: i32) {
    for x in columns {
        sim.put_piece(owner, x, y, WallPart::Wall);
    }
}

/// A closed square around a tile, `reach` tiles away from it.
pub fn ring(sim: &mut Sim, owner: usize, (cx, cy): Tile, reach: i32, part: WallPart) {
    for y in cy - reach..=cy + reach {
        for x in cx - reach..=cx + reach {
            if (x - cx).abs() == reach || (y - cy).abs() == reach {
                sim.put_piece(owner, x, y, part);
            }
        }
    }
}

pub fn order(sim: &mut Sim, owner: usize, kind: i32, operands: [i32; 3]) -> Reason {
    let [a, b, c] = operands;
    sim.command(owner as i32, kind, a, b, c, 0)
}

pub fn drag(sim: &mut Sim, owner: usize, line: LineKind, from: Tile, to: Tile) -> Reason {
    let ends = [line.id(), pack_tile(from), pack_tile(to)];
    order(sim, owner, command::BUILD_LINE, ends)
}

pub fn send(sim: &mut Sim, owner: usize, squad: i32, (x, y): Tile) -> Reason {
    let to = Point::tile_center(x, y);
    order(sim, owner, command::MOVE, [squad, to.x, to.y])
}

pub fn squad(sim: &mut Sim, owner: usize, kind: Troop, (x, y): Tile) -> i32 {
    sim.spawn_squad(owner, kind, Point::tile_center(x, y))
}

pub fn piece_at(sim: &Sim, (x, y): Tile) -> i32 {
    let tile = tile(sim, (x, y)) as u32;
    let mut pieces = sim.walls.pieces.iter();
    pieces.find(|piece| piece.tile == tile).expect("a piece").id
}

pub fn has_piece(sim: &Sim, (x, y): Tile) -> bool {
    let tile = tile(sim, (x, y)) as u32;
    sim.walls.pieces.iter().any(|piece| piece.tile == tile)
}

/// Way between two tiles as one side sees the land, `FAR` without one.
pub fn way(sim: &Sim, player: usize, from: Tile, to: Tile) -> u32 {
    let ground = Ground::new(sim.view(player));
    let place = |at| ground.place(0, tile(sim, at));
    Field::new(&ground, vec![place(to)]).way(&ground, place(from))
}

/// Nobody stands where his side cannot stand.
pub fn assert_nobody_in_walls(sim: &Sim) {
    for man in &sim.soldiers {
        let (x, y) = man.pos.tile();
        let is_open = sim.view(man.owner)[tile(sim, (x, y))] > 0;
        assert!(is_open, "step {}: {man:?}", sim.tick);
        // Below a shut gate is no place either, only on it.
        let is_below = !sim.walls.up.contains(&man.id);
        assert!(
            !(is_below && is_shut_gate(sim, man.owner, (x, y))),
            "step {}, in a shut gate: {man:?}",
            sim.tick
        );
    }
    for worker in &sim.workers {
        let (x, y) = worker.pos.tile();
        let is_open = sim.view(worker.owner)[tile(sim, (x, y))] > 0;
        let is_in_wall = !is_open && has_standing_piece(sim, (x, y));
        assert!(!is_in_wall, "step {}: {worker:?}", sim.tick);
    }
}

fn has_standing_piece(sim: &Sim, at: Tile) -> bool {
    let tile = tile(sim, at) as u32;
    let mut pieces = sim.walls.pieces.iter();
    pieces.any(|piece| piece.is_up && piece.tile == tile)
}

/// Whether a gate on a tile lets this side through below.
fn is_shut_gate(sim: &Sim, owner: usize, at: Tile) -> bool {
    let tile = tile(sim, at) as u32;
    let mut pieces = sim.walls.pieces.iter();
    pieces.any(|piece| {
        let is_shut = match piece.state {
            GateMode::Automatic => owner != piece.owner,
            GateMode::Open => false,
            GateMode::Shut => true,
        };
        piece.tile == tile && piece.is_up && piece.part.is_gate() && is_shut
    })
}

const STRAIGHT: [Tile; 4] = [(0, 1), (1, 0), (0, -1), (-1, 0)];

/// Whether one may go straight from a tile to its neighbour. The high bit of a crown says that
/// one stands above there, the low four bits are doors in the order of `STRAIGHT`.
fn is_joined(walk: &Walk, from: usize, to: usize, direction: usize) -> bool {
    let crown = |tile: usize| walk.crowns().get(tile).copied().unwrap_or(0);
    let (here, there) = (crown(from), crown(to));
    match (here >= 16, there >= 16) {
        (true, false) => here >> direction & 1 == 1,
        (false, true) => there >> ((direction + 2) % 4) & 1 == 1,
        _ => true,
    }
}

/// Distance of every tile to a source, by going round until nothing gets shorter.
pub fn slow_ways(walk: &Walk, source: usize) -> Vec<u32> {
    let size = walk.size();
    let is_top = |tile: usize| walk.crowns().get(tile).is_some_and(|&crown| crown >= 16);
    let mut ways = vec![FAR; walk.len()];
    ways[source] = 0;
    let mut waiting = std::collections::VecDeque::from([source]);
    while let Some(from) = waiting.pop_front() {
        let (x, y) = (from as i32 % size, from as i32 / size);
        let mut enter = |to: usize, cost: u32| {
            if ways[from] + cost < ways[to] {
                ways[to] = ways[from] + cost;
                waiting.push_back(to);
            }
        };
        for (direction, (dx, dy)) in STRAIGHT.into_iter().enumerate() {
            let Some(to) = walk.index(x + dx, y + dy).filter(|&to| walk[to] > 0) else {
                continue;
            };
            let is_open = if walk[from] == 0 {
                // From a blocked source everybody steps down to the ground beside it.
                !is_top(to)
            } else {
                is_joined(walk, from, to, direction)
            };
            if is_open {
                enter(to, u32::from(walk[to]));
            }
        }
        for (dx, dy) in [(1, 1), (1, -1), (-1, -1), (-1, 1)] {
            let beside = [(x + dx, y), (x, y + dy), (x + dx, y + dy)];
            let level = walk[from] > 0 && is_top(from);
            let is_free = beside.iter().all(|&(x, y)| {
                walk.index(x, y)
                    .is_some_and(|tile| walk[tile] > 0 && is_top(tile) == level)
            });
            if is_free {
                let to = walk.index(x + dx, y + dy).expect("on the land");
                enter(to, u32::from(walk[to]) * 14 / 10);
            }
        }
    }
    ways
}
