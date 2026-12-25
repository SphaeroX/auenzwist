//! The waters of a new land: one river, its feeders, a lake now and then, a bridge and fords.
//!
//! Drawn with the river from north to south and turned afterwards. All water runs to the mouth
//! at the edge or into the lake.

use crate::data::CASTLE_SIZE;
use crate::map::{Land, Noise, Terrain, smooth_noise};
use crate::math::{Point, UNIT};
use crate::path::{self, FAR, Walk};
use crate::rng::Rng;
use std::cmp::Reverse;

pub(crate) type Tile = (i32, i32);

/// Neighbours a tile of water can run to. `Map::flow` holds the place in this list plus one.
pub const COURSE: [Tile; 8] = [
    (0, 1),
    (1, 1),
    (1, 0),
    (1, -1),
    (0, -1),
    (-1, -1),
    (-1, 0),
    (-1, 1),
];
/// Here the water leaves the land or comes to rest.
pub const END: u8 = 9;

pub(crate) struct Waters {
    size: i32,
    /// Grass, water, fords and the bridge.
    pub terrain: Vec<Terrain>,
    pub bridge: Tile,
    pub fords: Vec<Tile>,
    /// About here the middles of the castles belong.
    pub seats: Vec<Tile>,
    pub mouth: Tile,
    /// Tiles where the water ends.
    ends: Vec<Tile>,
}

/// A line of points with the half width of the water at each of them.
struct Stream {
    points: Vec<Point>,
    widths: Vec<i32>,
}

/// How a crossing has to be.
struct Crossing {
    kind: Terrain,
    /// Tiles across the way, and the longest way through the water.
    wide: i32,
    longest: i32,
}

const BRIDGE: Crossing = Crossing {
    kind: Terrain::Bridge,
    wide: 2,
    longest: 10,
};
const FORD: Crossing = Crossing {
    kind: Terrain::Ford,
    wide: 4,
    longest: 11,
};
const BROOK_FORD: Crossing = Crossing {
    kind: Terrain::Ford,
    wide: 3,
    longest: 8,
};

pub(crate) fn draw(rng: &mut Rng, land: Land) -> Option<Waters> {
    let size = land.size();
    let noise = u64::from(rng.draw());
    let seats = draw_seats(rng, land);
    let costs = valley_costs(size, noise, &seats);

    let sway = if land.seats() == 2 {
        size / 5
    } else {
        size / 10
    };
    let source = (size / 2 + rng.range(-sway, sway), 0);
    let has_lake = rng.range(0, 2) == 0;
    let mouth = if has_lake {
        let row = size * rng.range(76, 84) / 100;
        (size / 2 + rng.range(-size / 12, size / 12), row)
    } else {
        (size / 2 + rng.range(-sway, sway), size - 1)
    };
    // Rivers of a large land are a little wider, but every one can be crossed.
    let extra = if size > Land::SMALL { UNIT / 4 } else { 0 };
    let river = Stream::draw(
        size,
        &follow(size, &ways_to(size, &costs, &[mouth], &[source]), source),
        noise ^ 11,
        rng.range(2300, 2700) + extra,
        rng.range(2900, 3300) + extra,
    );
    let mut waters = Waters {
        size,
        terrain: vec![Terrain::Grass; costs.len()],
        bridge: mouth,
        fords: Vec::new(),
        seats,
        mouth,
        ends: Vec::new(),
    };
    waters.fill(&river);
    if has_lake {
        waters.fill_lake(noise ^ 12, size / 16 + rng.range(0, size / 40));
    } else {
        for x in 0..size {
            if waters.at(x, size - 1) == Some(Terrain::Water) {
                waters.ends.push((x, size - 1));
            }
        }
    }

    // Feeders reach the river below its source and above its end.
    let bed: Vec<Tile> = river.points.iter().map(|point| point.tile()).collect();
    let reach = &bed[bed.len() / 10..bed.len() * 8 / 10];
    let springs = draw_springs(rng, land, &waters.seats);
    let to_river = ways_to(size, &costs, reach, &springs);
    let mut brooks = Vec::new();
    for spring in springs {
        let course = follow(size, &to_river, spring);
        if (course.len() as i32) < size / 7 {
            return None;
        }
        let narrow = rng.range(1050, 1250);
        let wide = rng.range(1500, 2050);
        let brook = Stream::draw(size, &course, noise ^ u64::from(rng.draw()), narrow, wide);
        waters.fill(&brook);
        brooks.push(brook);
    }

    let bridge = if has_lake { 42 } else { 50 };
    waters.bridge = waters.cross(&river, bridge + rng.range(-5, 5), &BRIDGE)?;
    let fords: &[i32] = match (size > Land::SMALL, has_lake) {
        (false, false) => &[19, 81],
        (false, true) => &[16, 68],
        (true, false) => &[13, 32, 68, 87],
        (true, true) => &[12, 27, 58, 74],
    };
    for &place in fords {
        let ford = waters.cross(&river, place + rng.range(-3, 3), &FORD)?;
        waters.fords.push(ford);
    }
    for brook in &brooks {
        let ford = waters.cross(brook, rng.range(35, 60), &BROOK_FORD)?;
        waters.fords.push(ford);
    }
    waters.flood_islands()?;
    Some(waters)
}

/// Middles of the castles, the first two opposite each other.
fn draw_seats(rng: &mut Rng, land: Land) -> Vec<Tile> {
    let size = land.size();
    let (near, far, middle) = (size / 4, size - size / 4, size / 2);
    let slant = rng.range(-size / 6, size / 6);
    let mut seats = match land.seats() {
        2 => vec![(near, middle + slant), (far, middle - slant)],
        3 => vec![(near, near), (far, middle + slant / 2), (near, far)],
        _ => vec![(near, near), (far, far), (far, near), (near, far)],
    };
    for (x, y) in &mut seats {
        *x += rng.range(-size / 24, size / 24);
        *y += rng.range(-size / 24, size / 24);
    }
    seats
}

/// Where the feeders begin: at the side edges or in the hills before them, one between or beside
/// the seats of each side.
fn draw_springs(rng: &mut Rng, land: Land, seats: &[Tile]) -> Vec<Tile> {
    let size = land.size();
    let is_large = size > Land::SMALL;
    let beside = |seat: Tile, rng: &mut Rng| {
        let away = rng.range(size / 6, size / 4);
        // Rather towards the source, so the brook has some way to go.
        let side = if seat.1 > size / 3 { -1 } else { 1 };
        seat.1 + side * away
    };
    let mut rows = match seats {
        [a, b] => vec![(0, beside(*a, rng)), (1, beside(*b, rng))],
        [_, b, _] => vec![(0, size / 2), (1, beside(*b, rng))],
        _ => vec![(0, size / 2), (1, size / 2)],
    };
    if is_large && rng.range(0, 1) == 0 {
        rows.push((rng.range(0, 1), size / 10));
    }
    // On a small land one brook is enough now and then.
    if !is_large && land.seats() < 4 && rng.range(0, 1) == 0 {
        let dropped = if land.seats() == 2 {
            rng.range(0, 1)
        } else {
            1
        };
        rows.remove(dropped as usize);
    }
    rows.into_iter()
        .map(|(side, row)| {
            let depth = rng.range(0, 1) * rng.range(size / 16, size / 9);
            let x = if side == 0 { depth } else { size - 1 - depth };
            (
                x,
                (row + rng.range(-size / 24, size / 24)).clamp(3, size - 4),
            )
        })
        .collect()
}

/// Highest cost of a tile, and more chains than a slanting step onto it can cost.
const MOST: i32 = 1100;
const CHAINS: usize = 1 << 14;

/// What it costs the water to run through a tile. Folds of the noise become winding valleys,
/// the seats and the side edges stay dry.
fn valley_costs(size: i32, noise: u64, seats: &[Tile]) -> Vec<i32> {
    const CLEAR: i32 = CASTLE_SIZE / 2 + 10;
    let mut costs = Vec::with_capacity((size * size) as usize);
    let mut folds = Noise::new(noise ^ 5, size / 7);
    let mut ripples = Noise::new(noise ^ 6, 13);
    for y in 0..size {
        for x in 0..size {
            let fold = (folds.at(x, y) - 512).abs();
            let small = (ripples.at(x, y) - 512).abs();
            let mut cost = 4 + fold / 4 + small / 7;
            for &(sx, sy) in seats {
                let gap = Point::new(x, y).dist_within(Point::new(sx, sy), CLEAR);
                cost += (CLEAR - gap) * 40;
            }
            let edge = x.min(size - 1 - x);
            cost += (size / 7 - edge).max(0);
            costs.push(cost.min(MOST));
        }
    }
    costs
}

/// The next tile on the cheapest way to one of the goals, itself at a goal. Only certain for
/// the places in `from` and the tiles on their ways.
fn ways_to(size: i32, costs: &[i32], goals: &[Tile], from: &[Tile]) -> Vec<Tile> {
    const NONE: u32 = u32::MAX;
    let index = |(x, y): Tile| (y * size + x) as usize;
    let mut best = vec![i32::MAX; costs.len()];
    let mut next = vec![(0, 0); costs.len()];
    // One chain of entries for each cost of the way, used again after `CHAINS` steps. Far
    // quicker than a heap.
    let mut chains = vec![NONE; CHAINS];
    let mut entries: Vec<(Tile, u32)> = Vec::with_capacity(costs.len() * 2);
    let mut open = 0;
    let mut missing = from.len();
    for &goal in goals {
        best[index(goal)] = 0;
        next[index(goal)] = goal;
        entries.push((goal, chains[0]));
        chains[0] = entries.len() as u32 - 1;
        open += 1;
    }
    let mut spent = 0;
    while open > 0 && missing > 0 {
        let chain = spent as usize % CHAINS;
        while chains[chain] != NONE {
            let ((x, y), after) = entries[chains[chain] as usize];
            chains[chain] = after;
            open -= 1;
            if spent > best[index((x, y))] {
                continue;
            }
            missing -= from.iter().filter(|&&place| place == (x, y)).count();
            for (dx, dy) in COURSE {
                let tile = (x + dx, y + dy);
                if !(0..size).contains(&tile.0) || !(0..size).contains(&tile.1) {
                    continue;
                }
                let length = if dx != 0 && dy != 0 { 14 } else { 10 };
                let total = spent + costs[index(tile)] * length;
                if total < best[index(tile)] {
                    best[index(tile)] = total;
                    next[index(tile)] = (x, y);
                    let chain = &mut chains[total as usize % CHAINS];
                    entries.push((tile, *chain));
                    *chain = entries.len() as u32 - 1;
                    open += 1;
                }
            }
        }
        spent += 1;
    }
    next
}

fn follow(size: i32, next: &[Tile], from: Tile) -> Vec<Tile> {
    let mut course = vec![from];
    let mut here = from;
    loop {
        let after = next[(here.1 * size + here.0) as usize];
        if after == here {
            return course;
        }
        course.push(after);
        here = after;
    }
}

impl Stream {
    /// Rounds off the corners of a course and widens it from its first to its last point.
    fn draw(size: i32, course: &[Tile], noise: u64, narrow: i32, wide: i32) -> Self {
        let mut points: Vec<Point> = course
            .iter()
            .map(|&(x, y)| Point::tile_center(x, y))
            .collect();
        let last = points.len() as i32 - 1;
        for _ in 0..3 {
            points = (0..=last)
                .map(|at| {
                    let arm = (size / 40).min(at).min(last - at);
                    let around = &points[(at - arm) as usize..=(at + arm) as usize];
                    let sum = around
                        .iter()
                        .fold((0, 0), |sum, point| (sum.0 + point.x, sum.1 + point.y));
                    let count = 2 * arm + 1;
                    Point::new(sum.0 / count, sum.1 / count)
                })
                .collect();
        }
        let widths = (0..=last)
            .map(|at| {
                let swell = (smooth_noise(noise, at, 0, 11) - 512) * narrow / 5000;
                narrow + (wide - narrow) * at / last.max(1) + swell
            })
            .collect();
        Self { points, widths }
    }
}

impl Waters {
    fn at(&self, x: i32, y: i32) -> Option<Terrain> {
        let inside = 0..self.size;
        (inside.contains(&x) && inside.contains(&y))
            .then(|| self.terrain[(y * self.size + x) as usize])
    }

    fn set(&mut self, (x, y): Tile, terrain: Terrain) {
        self.terrain[(y * self.size + x) as usize] = terrain;
    }

    fn fill(&mut self, stream: &Stream) {
        for (&middle, &width) in stream.points.iter().zip(&stream.widths) {
            let (cx, cy) = middle.tile();
            let reach = width / UNIT + 1;
            for y in cy - reach..=cy + reach {
                for x in cx - reach..=cx + reach {
                    if self.at(x, y).is_some() && Point::tile_center(x, y).within(middle, width) {
                        self.set((x, y), Terrain::Water);
                    }
                }
            }
        }
    }

    /// A lake with bays around the mouth, in one piece: a pool cut off by its shore would
    /// swallow a brook.
    fn fill_lake(&mut self, noise: u64, radius: i32) {
        let middle = Point::tile_center(self.mouth.0, self.mouth.1);
        let mut shape = Noise::new(noise, radius);
        let mut is_lake = |x: i32, y: i32| {
            let here = Point::tile_center(x, y);
            // Wider than deep.
            let flat = Point::new(middle.x + (here.x - middle.x) * 3 / 4, here.y);
            let bay = (shape.at(x, y) - 512) * radius * 3 / 4;
            flat.dist(middle) < radius * UNIT + bay
        };
        let mut seen = vec![false; self.terrain.len()];
        let mut open = vec![self.mouth];
        while let Some((x, y)) = open.pop() {
            if self.at(x, y).is_none()
                || std::mem::replace(&mut seen[(y * self.size + x) as usize], true)
                || !is_lake(x, y)
            {
                continue;
            }
            self.set((x, y), Terrain::Water);
            self.ends.push((x, y));
            open.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]);
        }
    }

    /// Makes a crossing near a place given in percent of the stream. Its middle, if there is
    /// a fitting place.
    fn cross(&mut self, stream: &Stream, place: i32, crossing: &Crossing) -> Option<Tile> {
        const GAP: i32 = 10;
        let count = stream.points.len() as i32;
        let wanted = count * place / 100;
        (0..count / 7)
            .flat_map(|step| [wanted + step, wanted - step])
            .filter(|at| (4..count - 4).contains(at))
            .find_map(|at| {
                let middle = stream.points[at as usize].tile();
                let is_apart = |other: &Tile| gap(*other, middle) >= GAP;
                let is_free = self.fords.iter().all(is_apart)
                    // Not chosen yet: the bridge is the first crossing.
                    && (crossing.kind == Terrain::Bridge || is_apart(&self.bridge));
                (is_free && self.build_crossing(middle, crossing)).then_some(middle)
            })
    }

    /// Straight through the water, along the shorter one of both axes, with dry heads.
    fn build_crossing(&mut self, middle: Tile, crossing: &Crossing) -> bool {
        let turned = |along: bool, a: i32, b: i32| if along { (a, b) } else { (b, a) };
        let span = [true, false]
            .into_iter()
            .filter_map(|along| {
                let (a, b) = turned(along, middle.0, middle.1);
                let first = b - crossing.wide / 2;
                let rows = first..first + crossing.wide;
                let is = |a: i32, b: i32, terrain: Terrain| {
                    let (x, y) = turned(along, a, b);
                    self.at(x, y) == Some(terrain)
                };
                if !rows.clone().all(|row| is(a, row, Terrain::Water)) {
                    return None;
                }
                let end = |step: i32, row: i32| {
                    let ahead = (1..=crossing.longest).map(|way| a + step * way);
                    ahead
                        .take_while(|&a| is(a, row, Terrain::Water))
                        .last()
                        .unwrap_or(a)
                };
                let low = rows.clone().map(|row| end(-1, row)).min()?;
                let high = rows.clone().map(|row| end(1, row)).max()?;
                let mut heads = rows
                    .clone()
                    .flat_map(|row| [low - 2, low - 1, high + 1, high + 2].map(|a| (a, row)));
                let is_dry = heads.all(|(a, row)| is(a, row, Terrain::Grass));
                let is_short = high - low < crossing.longest;
                (is_dry && is_short).then_some((high - low, along, low, high, rows))
            })
            .min_by_key(|(length, ..)| *length);
        let Some((_, along, low, high, rows)) = span else {
            return false;
        };
        for row in rows {
            for a in low..=high {
                let tile = turned(along, a, row);
                // The bridge is a rectangle, a ford ends at the banks.
                let is_wet = self.at(tile.0, tile.1) == Some(Terrain::Water);
                if is_wet || crossing.kind == Terrain::Bridge {
                    self.set(tile, crossing.kind);
                }
            }
        }
        true
    }

    /// Dry spots no way leads to become water. `None` if too much would be lost.
    fn flood_islands(&mut self) -> Option<()> {
        let costs = self.terrain.iter().map(|terrain| terrain.walk_cost());
        let walk = Walk::new(self.size, costs.collect());
        let field = path::distances(&walk, &[walk.index(self.bridge.0, self.bridge.1)?]);
        let lost: Vec<usize> = (0..field.len())
            .filter(|&tile| walk[tile] > 0 && field[tile] == FAR)
            .collect();
        for &tile in &lost {
            self.terrain[tile] = Terrain::Water;
        }
        (lost.len() < field.len() / 200).then_some(())
    }

    /// The way of the water over the wet tiles: each runs to a neighbour nearer to the end, so
    /// never uphill and never in a circle. `None` if some water has no way out.
    pub fn flow(&self) -> Option<Vec<u8>> {
        const RUN: u8 = 10;
        let costs = self
            .terrain
            .iter()
            .map(|terrain| if terrain.is_wet() { RUN } else { 0 });
        let bed = Walk::new(self.size, costs.collect());
        let ends: Vec<usize> = self
            .ends
            .iter()
            .filter_map(|&(x, y)| bed.index(x, y))
            .collect();
        let ranks = path::distances(&bed, &ends);
        let mut flow = Vec::with_capacity(ranks.len());
        for y in 0..self.size {
            for x in 0..self.size {
                let tile = flow.len();
                flow.push(match (bed[tile], ranks[tile]) {
                    (0, _) => 0,
                    (_, FAR) => return None,
                    (_, 0) => END,
                    (_, rank) => {
                        let steps = COURSE.iter().zip(1..).filter_map(|((dx, dy), course)| {
                            let next = ranks[bed.index(x + dx, y + dy)?];
                            // Never around the corner of dry land.
                            if !path::passable(&bed, x + dx, y) || !path::passable(&bed, x, y + dy)
                            {
                                return None;
                            }
                            // As steep as possible: a slanting step is longer.
                            let length = if dx * dy == 0 { 10 } else { 14 };
                            let fall = i64::from(rank) - i64::from(next);
                            (fall > 0).then_some((Reverse(fall * 140 / length), course))
                        });
                        steps.min()?.1
                    }
                });
            }
        }
        Some(flow)
    }

    /// Swaps both axes, then mirrors them.
    pub fn turn(&mut self, swap: bool, flip_x: bool, flip_y: bool) {
        let last = self.size - 1;
        let turned = |(x, y): Tile| {
            let (x, y) = if swap { (y, x) } else { (x, y) };
            (
                if flip_x { last - x } else { x },
                if flip_y { last - y } else { y },
            )
        };
        let old = self.terrain.clone();
        let mut from = old.into_iter();
        for y in 0..self.size {
            for x in 0..self.size {
                if let Some(terrain) = from.next() {
                    self.set(turned((x, y)), terrain);
                }
            }
        }
        let fords = self.fords.iter_mut();
        let places = fords.chain(&mut self.seats).chain(&mut self.ends);
        for place in places.chain([&mut self.bridge, &mut self.mouth]) {
            *place = turned(*place);
        }
    }
}

/// Tiles between two places along the longer axis.
pub(crate) fn gap(a: Tile, b: Tile) -> i32 {
    (a.0 - b.0).abs().max((a.1 - b.1).abs())
}
