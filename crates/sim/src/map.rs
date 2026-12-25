//! Creates the river land of a match from a seed.
//!
//! The land is drawn with the river from north to south and half-turn symmetry of river,
//! crossings and castles. Deposits and woods differ per side; a draft with unfair ways is
//! thrown away. At the end the map is turned and mirrored by chance.

use crate::data::{CASTLE_EXTRA, CASTLE_SIZE, Kind};
use crate::math::{Point, UNIT, cos, sin};
use crate::path::{self, FAR, Walk};
use crate::rng::{Rng, mix};
use std::collections::VecDeque;

pub const SIZE: i32 = 96;
pub const TILES: usize = (SIZE * SIZE) as usize;
pub const CORNERS: i32 = SIZE + 1;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Terrain {
    Grass,
    Water,
    Ford,
    Bridge,
    Forest,
    Stone,
    Iron,
}

impl Terrain {
    /// 0 is impassable, 10 is grass.
    pub fn walk_cost(self) -> u8 {
        match self {
            Terrain::Water => 0,
            Terrain::Grass | Terrain::Bridge => 10,
            Terrain::Stone | Terrain::Iron => 14,
            Terrain::Forest => 16,
            Terrain::Ford => 20,
        }
    }

    pub fn is_wet(self) -> bool {
        matches!(self, Terrain::Water | Terrain::Ford | Terrain::Bridge)
    }
}

#[derive(Clone, Debug)]
pub struct Map {
    pub terrain: Vec<Terrain>,
    /// Centimetres per tile corner.
    pub heights: Vec<i32>,
    /// North-west tile per player.
    pub castles: [(i32, i32); 2],
}

pub fn index(x: i32, y: i32) -> Option<usize> {
    ((0..SIZE).contains(&x) && (0..SIZE).contains(&y)).then(|| (y * SIZE + x) as usize)
}

const DRAFTS: u64 = 400;

impl Map {
    pub fn generate(seed: u32) -> Self {
        Self::try_generate(seed)
            .unwrap_or_else(|| unreachable!("no fair map within {DRAFTS} drafts for seed {seed}"))
    }

    /// `None` if no draft is fair. No such seed is known.
    pub(crate) fn try_generate(seed: u32) -> Option<Self> {
        for draft in 0..DRAFTS {
            let mut rng = Rng::new(mix(u64::from(seed) + (draft << 32)));
            if let Some(map) = draw(&mut rng)
                && map.is_fair()
            {
                let (swap, flip_x, flip_y) = (rng.range(0, 1), rng.range(0, 1), rng.range(0, 1));
                return Some(map.turned(swap == 1, flip_x == 1, flip_y == 1));
            }
        }
        None
    }

    pub fn at(&self, x: i32, y: i32) -> Option<Terrain> {
        index(x, y).map(|tile| self.terrain[tile])
    }

    pub fn height(&self, x: i32, y: i32) -> i32 {
        self.heights[(y * CORNERS + x) as usize]
    }

    pub fn walk(&self) -> Walk {
        self.terrain
            .iter()
            .map(|terrain| terrain.walk_cost())
            .collect()
    }

    pub fn castle_tiles(&self, player: usize) -> Vec<usize> {
        let (x, y) = self.castles[player];
        footprint(x, y, Kind::Castle.data().size).collect()
    }

    pub fn is_shore(&self, x: i32, y: i32) -> bool {
        self.at(x, y)
            .is_some_and(|terrain| terrain.walk_cost() > 0 && !terrain.is_wet())
            && [(0, 1), (1, 0), (0, -1), (-1, 0)]
                .iter()
                .any(|(dx, dy)| self.at(x + dx, y + dy) == Some(Terrain::Water))
    }

    /// Walking cost from a castle to the nearest wood, stone, iron and shore.
    pub fn resource_ways(&self, player: usize) -> [u32; 4] {
        let field = path::distances(&self.walk(), &self.castle_tiles(player));
        let nearest = |matches: &dyn Fn(i32, i32) -> bool| {
            (0..SIZE * SIZE)
                .filter(|tile| matches(tile % SIZE, tile / SIZE))
                .map(|tile| field[tile as usize])
                .min()
                .unwrap_or(FAR)
        };
        let of = |terrain: Terrain| nearest(&move |x, y| self.at(x, y) == Some(terrain));
        [
            of(Terrain::Forest),
            of(Terrain::Stone),
            of(Terrain::Iron),
            nearest(&|x, y| self.is_shore(x, y)),
        ]
    }

    fn is_fair(&self) -> bool {
        let ways = [self.resource_ways(0), self.resource_ways(1)];
        (0..4).all(|resource| {
            let (a, b) = (ways[0][resource], ways[1][resource]);
            a != FAR && b != FAR && a.max(b) * 4 <= a.min(b) * 5
        })
    }

    fn turned(&self, swap: bool, flip_x: bool, flip_y: bool) -> Self {
        let source = |x: i32, y: i32, last: i32| {
            let (x, y) = if swap { (y, x) } else { (x, y) };
            (
                if flip_x { last - x } else { x },
                if flip_y { last - y } else { y },
            )
        };
        let cells = |length: i32| {
            (0..length * length).map(move |cell| source(cell % length, cell / length, length - 1))
        };
        let last = SIZE - Kind::Castle.data().size;
        Self {
            terrain: cells(SIZE)
                .map(|(x, y)| self.terrain[(y * SIZE + x) as usize])
                .collect(),
            heights: cells(CORNERS).map(|(x, y)| self.height(x, y)).collect(),
            castles: self.castles.map(|(x, y)| {
                let x = if flip_x { last - x } else { x };
                let y = if flip_y { last - y } else { y };
                if swap { (y, x) } else { (x, y) }
            }),
        }
    }
}

/// Middle of a castle with this north-west tile.
pub fn castle_center((x, y): (i32, i32)) -> Point {
    let half = CASTLE_SIZE * UNIT / 2;
    Point::new(x * UNIT + half, y * UNIT + half)
}

/// Row by row. Without a division on purpose: the optimizer of older browsers crashed on it,
/// see `tests/unit/build-wasm-optimizer.test.ts`.
pub fn footprint(x: i32, y: i32, size: i32) -> impl Iterator<Item = usize> {
    (0..size).flat_map(move |down| (0..size).filter_map(move |right| index(x + right, y + down)))
}

fn draw(rng: &mut Rng) -> Option<Map> {
    // The middle of the castle stays in the same place, whatever its size.
    let half = CASTLE_SIZE / 2;
    let castle = (24 - half + rng.range(-1, 2), 33 - half + rng.range(-3, 3));
    let castles = [
        castle,
        (SIZE - CASTLE_SIZE - castle.0, SIZE - CASTLE_SIZE - castle.1),
    ];
    let mut terrain = draw_river(rng);
    draw_crossings(rng, &mut terrain);

    let centers = castles.map(castle_center);
    for center in centers {
        place_patch(rng, &mut terrain, center, Terrain::Stone, 10, 2)?;
        place_patch(rng, &mut terrain, center, Terrain::Iron, 13, 2)?;
        place_patch(rng, &mut terrain, center, Terrain::Forest, 10, 3)?;
        place_patch(rng, &mut terrain, center, Terrain::Forest, 14, 3)?;
    }
    let noise = u64::from(rng.draw());
    scatter_woods(&mut terrain, noise, centers);
    let heights = draw_heights(&terrain, noise, centers);
    Some(Map {
        terrain,
        heights,
        castles,
    })
}

fn draw_river(rng: &mut Rng) -> Vec<Terrain> {
    let bend = rng.range(5 * UNIT, 7 * UNIT);
    let ripple = rng.range(-UNIT, UNIT);
    let length = rng.range(66, 78);
    let half_width = rng.range(2700, 3300);
    let mut terrain = vec![Terrain::Grass; TILES];
    for y in 0..SIZE {
        // Odd around the middle of the map, so both sides get the same river.
        let from_middle = 2 * y + 1 - SIZE;
        let angle = from_middle * 512 / length;
        let center = SIZE / 2 * UNIT + bend * sin(angle) / UNIT + ripple * sin(3 * angle) / UNIT;
        for x in 0..SIZE {
            if (x * UNIT + UNIT / 2 - center).abs() < half_width {
                terrain[(y * SIZE + x) as usize] = Terrain::Water;
            }
        }
    }
    terrain
}

fn draw_crossings(rng: &mut Rng, terrain: &mut [Terrain]) {
    const FORD_ROWS: i32 = 4;
    let ford = rng.range(7, 16);
    let mut cross = |first: i32, rows: i32, kind: Terrain| {
        for y in first..first + rows {
            for x in 0..SIZE {
                let tile = &mut terrain[(y * SIZE + x) as usize];
                if *tile == Terrain::Water {
                    *tile = kind;
                }
            }
        }
    };
    cross(SIZE / 2 - 1, 2, Terrain::Bridge);
    cross(ford, FORD_ROWS, Terrain::Ford);
    cross(SIZE - ford - FORD_ROWS, FORD_ROWS, Terrain::Ford);
}

/// Puts a round patch on free grass, as far from the wall as `distance` tiles from the middle
/// of a castle of 4 tiles.
fn place_patch(
    rng: &mut Rng,
    terrain: &mut [Terrain],
    castle: Point,
    kind: Terrain,
    distance: i32,
    radius: i32,
) -> Option<()> {
    const MARGIN: i32 = 2;
    for _ in 0..40 {
        let angle = rng.range(0, 1023);
        let length = distance * UNIT + CASTLE_EXTRA;
        let center = Point::new(
            castle.x + sin(angle) * length / UNIT,
            castle.y + cos(angle) * length / UNIT,
        );
        let (cx, cy) = center.tile();
        let reach = radius + MARGIN;
        let free = (cy - reach..=cy + reach).all(|y| {
            (cx - reach..=cx + reach)
                .all(|x| index(x, y).is_some_and(|tile| terrain[tile] == Terrain::Grass))
        });
        if !free {
            continue;
        }
        for y in cy - radius..=cy + radius {
            for x in cx - radius..=cx + radius {
                let (dx, dy) = (x - cx, y - cy);
                let edge = radius * radius + rng.range(-1, 1);
                if dx * dx + dy * dy <= edge
                    && let Some(tile) = index(x, y)
                {
                    terrain[tile] = kind;
                }
            }
        }
        return Some(());
    }
    None
}

fn scatter_woods(terrain: &mut [Terrain], noise: u64, castles: [Point; 2]) {
    const THRESHOLD: i32 = 690;
    let near_crossing = |terrain: &[Terrain], x: i32, y: i32| {
        (-4..=4).any(|dy| {
            (-4..=4).any(|dx| {
                index(x + dx, y + dy)
                    .is_some_and(|tile| matches!(terrain[tile], Terrain::Ford | Terrain::Bridge))
            })
        })
    };
    for y in 0..SIZE {
        for x in 0..SIZE {
            let tile = (y * SIZE + x) as usize;
            let here = Point::tile_center(x, y);
            if terrain[tile] == Terrain::Grass
                && smooth_noise(noise ^ 1, x, y, 9) > THRESHOLD
                && castles
                    .iter()
                    .all(|castle| !castle.within(here, 14 * UNIT + CASTLE_EXTRA))
                && !near_crossing(terrain, x, y)
            {
                terrain[tile] = Terrain::Forest;
            }
        }
    }
}

fn draw_heights(terrain: &[Terrain], noise: u64, castles: [Point; 2]) -> Vec<i32> {
    let touches = |x: i32, y: i32, matches: &dyn Fn(Terrain) -> bool| {
        [(-1, -1), (0, -1), (-1, 0), (0, 0)]
            .iter()
            .any(|(dx, dy)| index(x + dx, y + dy).is_some_and(|tile| matches(terrain[tile])))
    };
    let corners = || (0..CORNERS * CORNERS).map(|corner| (corner % CORNERS, corner / CORNERS));
    let wet: Vec<bool> = corners()
        .map(|(x, y)| touches(x, y, &|terrain| terrain.is_wet()))
        .collect();
    let dry_edge: Vec<bool> = corners()
        .map(|(x, y)| touches(x, y, &|terrain| !terrain.is_wet()))
        .collect();
    let to_water = corner_distances(&wet);
    let to_land = corner_distances(&dry_edge);

    corners()
        .enumerate()
        .map(|(corner, (x, y))| {
            if wet[corner] {
                let depth = -(20 + 55 * to_land[corner]).min(200);
                let shallow = touches(x, y, &|terrain| terrain == Terrain::Ford);
                return if shallow { depth.max(-30) } else { depth };
            }
            let from_castle = castles
                .iter()
                .map(|castle| castle.dist(Point::new(x * UNIT, y * UNIT)))
                .min()
                .unwrap_or(0);
            // The town needs even ground, the hills begin behind it.
            let castle_share = ((from_castle - 14 * UNIT - CASTLE_EXTRA) / 8).clamp(0, UNIT);
            let water_share = ((to_water[corner] - 2) * UNIT / 8).clamp(0, UNIT);
            let hills = (smooth_noise(noise ^ 2, x, y, 14) * 480
                + smooth_noise(noise ^ 3, x, y, 7) * 200)
                / UNIT;
            30 + (to_water[corner] * 22).min(170) + hills * castle_share / UNIT * water_share / UNIT
        })
        .collect()
}

fn corner_distances(sources: &[bool]) -> Vec<i32> {
    let mut distance = vec![i32::MAX; sources.len()];
    let mut queue = VecDeque::new();
    for (corner, _) in sources.iter().enumerate().filter(|(_, source)| **source) {
        distance[corner] = 0;
        queue.push_back(corner as i32);
    }
    while let Some(corner) = queue.pop_front() {
        let (x, y) = (corner % CORNERS, corner / CORNERS);
        for (dx, dy) in [(0, 1), (1, 0), (0, -1), (-1, 0)] {
            let (nx, ny) = (x + dx, y + dy);
            if !(0..CORNERS).contains(&nx) || !(0..CORNERS).contains(&ny) {
                continue;
            }
            let next = (ny * CORNERS + nx) as usize;
            if distance[next] == i32::MAX {
                distance[next] = distance[corner as usize] + 1;
                queue.push_back(next as i32);
            }
        }
    }
    distance
}

/// Value noise, 0..1024.
fn smooth_noise(seed: u64, x: i32, y: i32, wavelength: i32) -> i32 {
    let node = |ix: i32, iy: i32| {
        let place = ((ix as u64) << 32) | iy as u64;
        (mix(seed.wrapping_mul(31).wrapping_add(place)) % 1025) as i32
    };
    let ease = |t: i32| {
        let t = t * UNIT / wavelength;
        t * t / UNIT * (3 * UNIT - 2 * t) / UNIT
    };
    let (ix, iy) = (x / wavelength, y / wavelength);
    let (tx, ty) = (ease(x % wavelength), ease(y % wavelength));
    let blend = |a: i32, b: i32, t: i32| a + (b - a) * t / UNIT;
    blend(
        blend(node(ix, iy), node(ix + 1, iy), tx),
        blend(node(ix, iy + 1), node(ix + 1, iy + 1), tx),
        ty,
    )
}
