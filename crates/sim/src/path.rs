//! Walking costs and shared distance fields.

use crate::map::{SIZE, TILES, index};
use crate::math::Point;
use std::rc::Rc;

pub const FAR: u32 = u32::MAX;
/// Cost of one tile of grass, straight on.
pub const STEP: u32 = 10;

/// Walking cost per tile, 0 is impassable.
pub type Walk = Vec<u8>;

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

pub fn passable(walk: &[u8], x: i32, y: i32) -> bool {
    index(x, y).is_some_and(|tile| walk[tile] > 0)
}

pub fn can_stand(walk: &[u8], point: Point) -> bool {
    let (x, y) = point.tile();
    passable(walk, x, y)
}

/// Neighbours that can be entered from the tile. Corners of obstacles cannot be cut.
fn open_neighbours(walk: &[u8], tile: usize) -> impl Iterator<Item = (usize, bool)> + '_ {
    let (x, y) = (tile as i32 % SIZE, tile as i32 / SIZE);
    NEIGHBOURS.iter().filter_map(move |&(dx, dy)| {
        let diagonal = dx != 0 && dy != 0;
        let open = passable(walk, x + dx, y + dy)
            && (!diagonal || (passable(walk, x + dx, y) && passable(walk, x, y + dy)));
        open.then(|| (((y + dy) * SIZE + x + dx) as usize, diagonal))
    })
}

/// Distance of every tile to the nearest source. Sources may be blocked themselves.
pub fn distances(walk: &[u8], sources: &[usize]) -> Vec<u32> {
    let mut field = vec![FAR; TILES];
    let mut buckets: Vec<Vec<usize>> = vec![Vec::new(); BUCKETS];
    for &source in sources {
        field[source] = 0;
        buckets[0].push(source);
    }
    let mut waiting = sources.len();
    let mut distance = 0_u32;
    while waiting > 0 {
        let slot = distance as usize % BUCKETS;
        while let Some(tile) = buckets[slot].pop() {
            waiting -= 1;
            if field[tile] != distance {
                continue;
            }
            for (next, diagonal) in open_neighbours(walk, tile) {
                let cost = u32::from(walk[next]) * if diagonal { 14 } else { 10 } / 10;
                let total = distance + cost;
                if total < field[next] {
                    field[next] = total;
                    buckets[total as usize % BUCKETS].push(next);
                    waiting += 1;
                }
            }
        }
        distance += 1;
    }
    field
}

/// Next tile on the way to the source of the field.
pub fn next_tile(walk: &[u8], field: &[u32], tile: usize) -> Option<usize> {
    let mut best = (field[tile], None);
    for (next, _) in open_neighbours(walk, tile) {
        if field[next] < best.0 {
            best = (field[next], Some(next));
        }
    }
    best.1
}

/// Tiles from `from` to the last free tile before the source, both included.
/// `u32`, the size a save has as well.
pub fn route(walk: &[u8], field: &[u32], from: usize) -> Vec<u32> {
    let mut tiles = vec![from as u32];
    let mut tile = from;
    while let Some(next) = next_tile(walk, field, tile) {
        tiles.push(next as u32);
        tile = next;
    }
    tiles
}

pub fn walkable_line(walk: &[u8], from: Point, to: Point) -> bool {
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

pub fn center(tile: usize) -> Point {
    Point::tile_center(tile as i32 % SIZE, tile as i32 / SIZE)
}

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
