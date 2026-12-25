//! Walking costs and shared distance fields.

use crate::map::index;
use crate::math::Point;
use std::ops::{Deref, DerefMut};
use std::rc::Rc;

pub const FAR: u32 = u32::MAX;
/// Cost of one tile of grass, straight on.
pub const STEP: u32 = 10;

/// Walking cost per tile of a square land, row by row. 0 is impassable.
#[derive(Clone, Debug)]
pub struct Walk {
    size: i32,
    costs: Vec<u8>,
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
        Self { size, costs }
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

    /// The open tile whose middle is nearest to a point, the first of several.
    pub(crate) fn nearest_open(&self, point: Point) -> Option<usize> {
        let mut best = None;
        let mut tile = 0;
        for y in 0..self.size {
            for x in 0..self.size {
                if self.costs[tile] > 0 {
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

/// The order decides between ways of the same length, so it is part of the rules.
const NEIGHBOURS: [(i32, i32); 8] = [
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

/// Neighbours that can be entered from the tile. Corners of obstacles cannot be cut.
fn open_neighbours(walk: &Walk, tile: usize) -> impl Iterator<Item = usize> + '_ {
    let size = walk.size;
    let (x, y) = (tile as i32 % size, tile as i32 / size);
    NEIGHBOURS.iter().filter_map(move |&(dx, dy)| {
        let is_diagonal = dx != 0 && dy != 0;
        let is_open = passable(walk, x + dx, y + dy)
            && (!is_diagonal || (passable(walk, x + dx, y) && passable(walk, x, y + dy)));
        is_open.then(|| ((y + dy) * size + x + dx) as usize)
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

/// Next tile on the way to the source of the field.
pub fn next_tile(walk: &Walk, field: &[u32], tile: usize) -> Option<usize> {
    let mut best = (field[tile], None);
    for next in open_neighbours(walk, tile) {
        if field[next] < best.0 {
            best = (field[next], Some(next));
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

/// Tile of the smallest land, see `map::SIZE`. A match asks its `Walk`.
pub fn tile_of(point: Point) -> Option<usize> {
    let (x, y) = point.tile();
    index(x, y)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FieldKey {
    Tile(usize),
    Building(i32),
    /// Castle and storehouses of a player.
    Storages(usize),
}

struct CachedField {
    key: FieldKey,
    used: u64,
    field: Rc<Vec<u32>>,
}

/// Squads with the same goal share one field. The cache never changes a result, only its cost.
#[derive(Default)]
pub struct Fields {
    cached: Vec<CachedField>,
    clock: u64,
}

const CACHE_LIMIT: usize = 48;

impl Fields {
    pub fn clear(&mut self) {
        self.cached.clear();
    }

    pub fn get(&mut self, key: FieldKey, compute: impl FnOnce() -> Vec<u32>) -> Rc<Vec<u32>> {
        self.clock += 1;
        if let Some(entry) = self.cached.iter_mut().find(|entry| entry.key == key) {
            entry.used = self.clock;
            return Rc::clone(&entry.field);
        }
        if self.cached.len() >= CACHE_LIMIT {
            let oldest = (0..self.cached.len())
                .min_by_key(|&at| self.cached[at].used)
                .unwrap_or(0);
            self.cached.swap_remove(oldest);
        }
        let field = Rc::new(compute());
        self.cached.push(CachedField {
            key,
            used: self.clock,
            field: Rc::clone(&field),
        });
        field
    }
}
