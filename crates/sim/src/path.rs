//! Walking costs and shared distance fields.

use crate::map::index;
use crate::math::{Point, UNIT};
use std::ops::{Deref, DerefMut};

pub const FAR: u32 = u32::MAX;
/// Cost of one tile of grass, straight on.
pub const STEP: u32 = 10;

/// Walking cost per tile of a square land, row by row. 0 is impassable.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Walk {
    size: i32,
    costs: Vec<u8>,
    /// Empty without crowns: see `CROWN`.
    crowns: Vec<u8>,
}

impl Deref for Walk {
    type Target = [u8];

    fn deref(&self) -> &[u8] {
        &self.costs
    }
}

impl DerefMut for Walk {
    fn deref_mut(&mut self) -> &mut [u8] {
        &mut self.costs
    }
}

impl Walk {
    pub fn new(size: i32, costs: Vec<u8>) -> Self {
        assert_eq!(costs.len(), (size * size) as usize, "a square land");
        Self {
            size,
            costs,
            crowns: Vec::new(),
        }
    }

    /// What lies above the ground on each tile, or nothing at all if there are no crowns.
    pub fn crowns(&self) -> &[u8] {
        &self.crowns
    }

    pub(crate) fn set_crowns(&mut self, crowns: Vec<u8>) {
        assert!(crowns.is_empty() || crowns.len() == self.costs.len());
        self.crowns = crowns;
    }

    fn crown(&self, tile: usize) -> u8 {
        self.crowns.get(tile).copied().unwrap_or(0)
    }

    pub(crate) fn crown_at(&self, point: Point) -> u8 {
        self.tile_of(point).map_or(0, |tile| self.crown(tile))
    }

    pub(crate) fn is_crown_at(&self, point: Point) -> bool {
        is_top(self.crown_at(point))
    }

    /// Column and row. Not for loops over the whole land.
    pub(crate) fn place_of(&self, tile: usize) -> (i32, i32) {
        (tile as i32 % self.size, tile as i32 / self.size)
    }

    /// Tiles per side.
    pub fn size(&self) -> i32 {
        self.size
    }

    pub fn index(&self, x: i32, y: i32) -> Option<usize> {
        let inside = 0..self.size;
        (inside.contains(&x) && inside.contains(&y)).then(|| (y * self.size + x) as usize)
    }

    /// Not for loops over the whole land, see "Ältere Browser" in `docs/architecture.md`.
    pub fn center(&self, tile: usize) -> Point {
        Point::tile_center(tile as i32 % self.size, tile as i32 / self.size)
    }

    pub fn tile_of(&self, point: Point) -> Option<usize> {
        let (x, y) = point.tile();
        self.index(x, y)
    }

    /// Speed on the ground at a point. Inside a building as on grass.
    pub(crate) fn speed_at(&self, speed: i32, at: Point) -> i32 {
        let cost = self.tile_of(at).map_or(0, |tile| self.costs[tile]);
        let cost = if cost == 0 {
            STEP as i32
        } else {
            i32::from(cost)
        };
        speed * STEP as i32 / cost
    }

    /// Whether somebody stands on ground that is faster than grass.
    pub(crate) fn is_way(&self, at: Point) -> bool {
        let cost = self.tile_of(at).map_or(0, |tile| self.costs[tile]);
        cost > 0 && u32::from(cost) < STEP
    }

    /// The open tile on the ground whose middle is nearest to a point, the first of several.
    pub(crate) fn nearest_open(
        &self,
        point: Point,
        counts: impl Fn(usize) -> bool,
    ) -> Option<usize> {
        let mut best = None;
        let mut tile = 0;
        for y in 0..self.size {
            for x in 0..self.size {
                if self.costs[tile] > 0 && !is_top(self.crown(tile)) && counts(tile) {
                    let distance = Point::tile_center(x, y).dist2(point);
                    if best.is_none_or(|(nearest, _)| distance < nearest) {
                        best = Some((distance, tile));
                    }
                }
                tile += 1;
            }
        }
        best.map(|(_, tile)| tile)
    }
}

/// A tile is the crown of a wall. The low four bits are doors to the ground beside it, in the
/// order of `NEIGHBOURS`.
pub(crate) const CROWN: u8 = 16;
/// Below this crown the own side walks through as well.
pub(crate) const GATE: u8 = 32;

/// The order decides between ways of the same length, so it is part of the rules.
pub(crate) const NEIGHBOURS: [(i32, i32); 8] = [
    (0, 1),
    (1, 0),
    (0, -1),
    (-1, 0),
    (1, 1),
    (1, -1),
    (-1, -1),
    (-1, 1),
];

/// Largest cost of a single step is below this.
const BUCKETS: usize = 32;

pub fn passable(walk: &Walk, x: i32, y: i32) -> bool {
    walk.index(x, y).is_some_and(|tile| walk[tile] > 0)
}

pub fn can_stand(walk: &Walk, point: Point) -> bool {
    let (x, y) = point.tile();
    passable(walk, x, y)
}

pub(crate) fn is_top(crown: u8) -> bool {
    crown & CROWN != 0
}

/// Whether one may go straight from a tile to a neighbour, given what lies above both. Between
/// crown and ground that takes a door.
pub(crate) fn joined(from: u8, to: u8, direction: usize) -> bool {
    const BACK: [usize; 4] = [2, 3, 0, 1];
    match (is_top(from), is_top(to)) {
        (true, false) => from >> direction & 1 == 1,
        (false, true) => to >> BACK[direction] & 1 == 1,
        _ => true,
    }
}

/// A step between two points. Without walls the goal alone counts.
pub(crate) fn can_step(walk: &Walk, from: Point, to: Point) -> bool {
    if !can_stand(walk, to) {
        return false;
    }
    if walk.crowns.is_empty() {
        return true;
    }
    let ((x, y), (to_x, to_y)) = (from.tile(), to.tile());
    let way = (to_x - x, to_y - y);
    if way == (0, 0) {
        return true;
    }
    let (here, there) = (walk.crown_at(from), walk.crown_at(to));
    // Whoever was built in gets out on the ground.
    if !can_stand(walk, from) {
        return !is_top(there);
    }
    match NEIGHBOURS.iter().position(|&next| next == way) {
        Some(direction) if direction < 4 => joined(here, there, direction),
        Some(_) => {
            let is_level = |x: i32, y: i32| {
                walk.index(x, y)
                    .is_some_and(|tile| walk[tile] > 0 && is_top(walk.crown(tile)) == is_top(here))
            };
            is_top(here) == is_top(there) && is_level(to_x, y) && is_level(x, to_y)
        }
        None => false,
    }
}

/// Steps to the neighbours that can be entered from the tile. Corners of obstacles cannot be cut.
fn open_neighbours(walk: &Walk, x: i32, y: i32) -> impl Iterator<Item = (i32, i32)> + '_ {
    NEIGHBOURS.iter().copied().filter(move |&(dx, dy)| {
        let is_diagonal = dx != 0 && dy != 0;
        passable(walk, x + dx, y + dy)
            && (!is_diagonal || (passable(walk, x + dx, y) && passable(walk, x, y + dy)))
    })
}

/// Distance of every tile to the nearest source. Sources may be blocked themselves.
///
/// Works on a copy with a rim of blocked tiles, so no step has to ask for the edge of the land.
/// That halves the time, and a large land has seven times the tiles of the smallest one.
pub fn distances(walk: &Walk, sources: &[usize]) -> Vec<u32> {
    distances_within(walk, sources, FAR - 1)
}

/// Spares the time for everything farther away than `limit`, which is `FAR` then.
pub(crate) fn distances_within(walk: &Walk, sources: &[usize], limit: u32) -> Vec<u32> {
    let size = walk.size as usize;
    let row = size + 2;
    let framed = |x: usize, y: usize| (y + 1) * row + x + 1;
    let mut ground = vec![0_u8; row * row];
    for (y, costs) in walk.chunks_exact(size).enumerate() {
        ground[framed(0, y)..][..size].copy_from_slice(costs);
    }

    let mut field = vec![FAR; row * row];
    let mut buckets: Vec<Vec<u32>> = vec![Vec::new(); BUCKETS];
    for &source in sources {
        let tile = framed(source % size, source / size);
        field[tile] = 0;
        buckets[0].push(tile as u32);
    }
    let mut waiting = sources.len();
    let mut distance = 0_u32;
    while waiting > 0 && distance <= limit {
        let slot = distance as usize % BUCKETS;
        while let Some(tile) = buckets[slot].pop() {
            waiting -= 1;
            let tile = tile as usize;
            if field[tile] != distance {
                continue;
            }
            let mut enter = |next: usize, cost: u32| {
                let total = distance + cost;
                if cost > 0 && total < field[next] {
                    field[next] = total;
                    buckets[total as usize % BUCKETS].push(next as u32);
                    waiting += 1;
                }
            };
            let (south, east, north, west) = (tile + row, tile + 1, tile - row, tile - 1);
            for next in [south, east, north, west] {
                enter(next, u32::from(ground[next]));
            }
            for (side, other, next) in [
                (south, east, south + 1),
                (north, east, north + 1),
                (north, west, north - 1),
                (south, west, south - 1),
            ] {
                if ground[side] > 0 && ground[other] > 0 {
                    enter(next, u32::from(ground[next]) * 14 / 10);
                }
            }
        }
        distance += 1;
    }
    (0..size)
        .flat_map(|y| &field[framed(0, y)..][..size])
        .map(|&way| if way > limit { FAR } else { way })
        .collect()
}

/// Next tile on the way to the source of the field: the cheapest way from here, not the
/// neighbour that is nearest to the source. They differ where ways lie beside grass. Of equal
/// ones the neighbour nearest to the source.
pub fn next_tile(walk: &Walk, field: &[u32], tile: usize) -> Option<usize> {
    let size = walk.size;
    let (x, y) = (tile as i32 % size, tile as i32 / size);
    let straight = u32::from(walk[tile]);
    let mut best = ((FAR, FAR), None);
    for (dx, dy) in open_neighbours(walk, x, y) {
        let next = ((y + dy) * size + x + dx) as usize;
        if field[next] >= field[tile] {
            continue;
        }
        let is_diagonal = dx != 0 && dy != 0;
        let step = if is_diagonal {
            straight * 14 / 10
        } else {
            straight
        };
        let way = (field[next] + step, field[next]);
        if way < best.0 {
            best = (way, Some(next));
        }
    }
    best.1
}

/// Tiles from `from` to the last free tile before the source, both included.
/// `u32`, the size a save has as well.
pub fn route(walk: &Walk, field: &[u32], from: usize) -> Vec<u32> {
    let mut tiles = vec![from as u32];
    let mut tile = from;
    while let Some(next) = next_tile(walk, field, tile) {
        tiles.push(next as u32);
        tile = next;
    }
    tiles
}

pub fn walkable_line(walk: &Walk, from: Point, to: Point) -> bool {
    let steps = from.dist(to) / 200 + 1;
    if !walk.crowns.is_empty() {
        let mut last = from;
        return (1..=steps).all(|step| {
            let next = Point::new(
                from.x + (to.x - from.x) * step / steps,
                from.y + (to.y - from.y) * step / steps,
            );
            can_step(walk, std::mem::replace(&mut last, next), next)
        });
    }
    (1..=steps).all(|step| {
        can_stand(
            walk,
            Point::new(
                from.x + (to.x - from.x) * step / steps,
                from.y + (to.y - from.y) * step / steps,
            ),
        )
    })
}

/// Walking cost of the straight line, in the unit of the fields.
pub(crate) fn straight_cost(walk: &Walk, from: Point, to: Point) -> u32 {
    let length = from.dist(to);
    let steps = length / 200 + 1;
    let sum: i32 = (1..=steps)
        .map(|step| {
            let x = from.x + (to.x - from.x) * step / steps;
            let y = from.y + (to.y - from.y) * step / steps;
            walk.tile_of(Point::new(x, y))
                .map_or(0, |tile| i32::from(walk[tile]))
        })
        .sum();
    (i64::from(sum) * i64::from(length) / i64::from(steps * UNIT)) as u32
}

/// Tile of the smallest land, see `map::SIZE`. A match asks its `Walk`.
pub fn tile_of(point: Point) -> Option<usize> {
    let (x, y) = point.tile();
    index(x, y)
}
