//! Puts seats, deposits, markets and woods on a new land.
//!
//! Every deposit has one goal for all seats, measured in walking cost from the gate, so the
//! ways are equal without the land being a mirror image.

use crate::data::{CASTLE_REACH, CASTLE_SIZE};
use crate::map::{Land, Map, Noise, Terrain, gate_row};
use crate::math::UNIT;
use crate::path::{self, FAR, Walk};
use crate::river_net::{Tile, Waters, gap};
use crate::rng::Rng;

/// Tiles of free ground around a castle and to the edge of the land.
const WALL_ROOM: i32 = 4;
const EDGE_ROOM: i32 = 10;
/// Beyond this way woods and deposits belong to nobody, so they cannot spoil the balance.
const NO_MANS_LAND: u32 = 250;
/// Tiles from the middle of a market to its rim.
pub(crate) const MARKET: i32 = 3;

/// Shortest way between two castles.
pub(crate) fn least_gap(size: i32) -> u32 {
    if size > Land::SMALL { 800 } else { 450 }
}

/// No castle stands too near to another one. `fields` are the ways from the gates.
pub(crate) fn are_apart(map: &Map, fields: &[Vec<u32>]) -> bool {
    (0..fields.len()).all(|seat| {
        (0..seat).all(|other| {
            let way = fields[seat][map.before_gate(other)];
            way >= least_gap(map.size)
        })
    })
}

/// Places everything the balance depends on. `None` if the waters leave no fair places.
pub(crate) fn settle(rng: &mut Rng, map: &mut Map, waters: &Waters) -> Option<()> {
    map.starts = choose_seats(map, waters)?;
    map.castles = [map.starts[0], map.starts[1]];
    // Far enough to find a castle that stands too near.
    if !are_apart(map, &map.ways_from_gates(least_gap(map.size))) {
        return None;
    }

    // First wood and stone lie beside the castle, where the first view shows them. From near to
    // far, so that nothing comes to lie on the way to what is already there.
    for (kind, goal, radius, in_sight) in [
        (Terrain::Forest, rng.range(95, 120), 3, true),
        (Terrain::Stone, rng.range(110, 145), 2, true),
        (Terrain::Forest, rng.range(140, 175), 3, false),
        (Terrain::Iron, rng.range(140, 180), 2, false),
    ] {
        // Anew each time, because the way through a wood takes longer.
        let fields = map.ways_from_gates(NO_MANS_LAND);
        for seat in 0..fields.len() {
            let deposit = Deposit {
                kind,
                goal: goal as u32,
                radius,
            };
            let is_placed =
                in_sight && place_deposit(rng, map, &fields, seat, deposit, true).is_some();
            if !is_placed {
                place_deposit(rng, map, &fields, seat, deposit, false)?;
            }
        }
    }
    Some(())
}

/// Counts of tiles that are in the way, for quick questions about whole squares.
struct Obstacles {
    side: i32,
    sums: Vec<i32>,
}

impl Obstacles {
    /// Everything but grass.
    fn new(map: &Map) -> Self {
        Self::of(map, |terrain| terrain != Terrain::Grass)
    }

    fn of(map: &Map, is_obstacle: impl Fn(Terrain) -> bool) -> Self {
        let side = map.size + 1;
        let mut sums = vec![0; (side * side) as usize];
        for y in 1..side {
            let mut row = 0;
            for x in 1..side {
                row += i32::from(map.at(x - 1, y - 1).is_some_and(&is_obstacle));
                sums[(y * side + x) as usize] = sums[((y - 1) * side + x) as usize] + row;
            }
        }
        Self { side, sums }
    }

    /// Nothing is in the way from the first to the last tile, both included, and all on the map.
    fn is_free(&self, first: Tile, last: Tile) -> bool {
        let at = |x: i32, y: i32| self.sums[(y * self.side + x) as usize];
        let (right, low) = (last.0 + 1, last.1 + 1);
        first.0 >= 0
            && first.1 >= 0
            && right < self.side
            && low < self.side
            && at(right, low) - at(first.0, low) - at(right, first.1) + at(first.0, first.1) == 0
    }

    fn is_free_around(&self, (x, y): Tile, reach: i32) -> bool {
        self.is_free((x - reach, y - reach), (x + reach, y + reach))
    }
}

/// The castles slide around their places until all have nearly the same way from the gate to
/// the water. North-west tiles.
fn choose_seats(map: &Map, waters: &Waters) -> Option<Vec<Tile>> {
    /// Places tried per seat. Each one costs a small search for ways.
    const CHOICES: usize = 60;
    const SHORTEST: u32 = 90;
    /// Beyond this no fisher finds a place in reach of the castle.
    const LONGEST: u32 = 185;
    let size = map.size;
    let slide = size / if size > Land::SMALL { 5 } else { 9 };
    let walk = map.walk();
    let mut is_shore = Vec::with_capacity(walk.len());
    let mut shore = Vec::new();
    for y in 0..size {
        for x in 0..size {
            if map.is_shore(x, y) {
                shore.push(is_shore.len());
            }
            is_shore.push(map.is_shore(x, y));
        }
    }
    // Straight through the castle, so never longer than the real way.
    let least_ways = path::distances(&walk, &shore);
    let obstacles = Obstacles::new(map);

    // Way to the shore, distance from the wanted place, north-west tile.
    let mut options: Vec<Vec<(u32, i32, Tile)>> = Vec::new();
    for &(sx, sy) in &waters.seats {
        let mut free = Vec::new();
        let (left, top) = (sx - CASTLE_SIZE / 2, sy - CASTLE_SIZE / 2);
        let last = size - CASTLE_SIZE - EDGE_ROOM;
        for y in (top - slide).max(EDGE_ROOM)..=(top + slide).min(last) {
            for x in (left - slide).max(EDGE_ROOM)..=(left + slide).min(last) {
                let end = x.max(y) + CASTLE_SIZE - 1 + WALL_ROOM;
                let is_free = end < size
                    && obstacles.is_free(
                        (x - WALL_ROOM, y - WALL_ROOM),
                        (
                            x + CASTLE_SIZE - 1 + WALL_ROOM,
                            y + CASTLE_SIZE - 1 + WALL_ROOM,
                        ),
                    );
                let gate = gate_row(size, x, y + CASTLE_SIZE - 1)[0];
                if is_free && least_ways[gate] <= LONGEST {
                    free.push((x, y));
                }
            }
        }
        let step = free.len() / CHOICES + 1;
        let found: Vec<_> = free
            .into_iter()
            .step_by(step)
            .map(|tile| {
                let way = way_to_shore(&walk, &is_shore, tile);
                (way, gap(tile, (left, top)), tile)
            })
            .filter(|(way, ..)| (SHORTEST..=LONGEST).contains(way))
            .collect();
        if found.is_empty() {
            return None;
        }
        options.push(found);
    }

    // For every possible shortest way the nearest places that hardly differ from it.
    let goals = options.iter().flatten().map(|&(way, ..)| way);
    goals
        .filter_map(|goal| {
            let mut moved = 0;
            let mut seats = Vec::new();
            for found in &options {
                let fitting = found
                    .iter()
                    .filter(|(way, ..)| (goal..=goal * 107 / 100).contains(way));
                let best = fitting.min_by_key(|&&(_, moved, tile)| (moved, tile))?;
                moved += best.1;
                seats.push(best.2);
            }
            Some((moved, goal, seats))
        })
        .min()
        .map(|(_, _, seats)| seats)
}

/// Walking cost from the gate of a castle at this place to the nearest shore, around its walls.
/// `FAR` beyond the square that is searched.
fn way_to_shore(walk: &Walk, is_shore: &[bool], (left, top): Tile) -> u32 {
    /// Tiles to each side of the gate, so ways up to ten times as much are certain.
    const AROUND: i32 = 20;
    const SIDE: i32 = 2 * AROUND + 1;
    let (gate_x, gate_y) = (left + CASTLE_SIZE / 2 - 1, top + CASTLE_SIZE - 1);
    let mut costs = Vec::with_capacity((SIDE * SIDE) as usize);
    let mut shores = Vec::new();
    for y in gate_y - AROUND..=gate_y + AROUND {
        for x in gate_x - AROUND..=gate_x + AROUND {
            let is_castle =
                (left..left + CASTLE_SIZE).contains(&x) && (top..top + CASTLE_SIZE).contains(&y);
            let tile = walk.index(x, y).filter(|_| !is_castle);
            if tile.is_some_and(|tile| is_shore[tile]) {
                shores.push(costs.len());
            }
            costs.push(tile.map_or(0, |tile| walk[tile]));
        }
    }
    let gate = (AROUND * SIDE + AROUND) as usize;
    let field = path::distances(&Walk::new(SIDE, costs), &[gate, gate + 1]);
    shores
        .into_iter()
        .map(|tile| field[tile])
        .min()
        .unwrap_or(FAR)
}

#[derive(Clone, Copy)]
struct Deposit {
    kind: Terrain,
    /// Walking cost from the gate to its nearest tile.
    goal: u32,
    radius: i32,
}

/// The first view of a match shows the land beside the castle and above it, but little below.
fn is_in_sight((left, top): Tile, (x, y): Tile) -> bool {
    const ABOVE: i32 = 6;
    const BESIDE: i32 = 14;
    (left - BESIDE..left + CASTLE_SIZE + BESIDE).contains(&x)
        && (top - ABOVE..top + CASTLE_SIZE).contains(&y)
}

/// A round patch on free grass whose nearest tile is `goal` away from the castle of a seat and
/// farther from all others.
fn place_deposit(
    rng: &mut Rng,
    map: &mut Map,
    fields: &[Vec<u32>],
    seat: usize,
    Deposit { kind, goal, radius }: Deposit,
    in_sight: bool,
) -> Option<()> {
    const EDGE: i32 = 3;
    const BETTER: u32 = 40;
    /// Tiles before the gate that stay open.
    const SQUARE: i32 = 6;
    let middle = goal + radius as u32 * 10;
    let field = &fields[seat];
    let mut places = Vec::new();
    // No goal lies farther away.
    const FARTHEST: i32 = 30;
    let (left, top) = map.starts[seat];
    let near = |from: i32| (from - FARTHEST).max(0)..(from + CASTLE_SIZE + FARTHEST).min(map.size);
    for y in near(top) {
        for x in near(left) {
            let tile = (y * map.size + x) as usize;
            let way = field[tile];
            let is_ours = fields
                .iter()
                .enumerate()
                .all(|(other, field)| other == seat || field[tile] >= way.saturating_add(BETTER));
            let is_seen = !in_sight || is_in_sight(map.starts[seat], (x, y));
            if way.abs_diff(middle) <= 12 && is_ours && is_seen {
                places.push((x, y));
            }
        }
    }
    let obstacles = Obstacles::new(map);
    while !places.is_empty() {
        let (cx, cy) = places.swap_remove(rng.range(0, places.len() as i32 - 1) as usize);
        let is_inside = EDGE + radius <= cx.min(cy) && cx.max(cy) + EDGE + radius < map.size;
        // No castle, no gate square and no crossing within reach.
        let is_clear = map.starts.iter().all(|&(sx, sy)| {
            let (left, right) = (sx - radius - EDGE, sx + CASTLE_SIZE + radius + EDGE);
            let (top, bottom) = (sy - radius - EDGE, sy + CASTLE_SIZE + radius + SQUARE);
            !((left..right).contains(&cx) && (top..bottom).contains(&cy))
        });
        if !is_inside
            || !is_clear
            || !obstacles.is_free_around((cx, cy), radius + 1)
            || is_near_crossing(map, (cx, cy), radius + 2)
        {
            continue;
        }
        let patch = draw_patch(rng, map, (cx, cy), radius);
        let nearest = patch.iter().map(|&tile| field[tile]).min()?;
        if nearest.abs_diff(goal) * 25 <= goal {
            for tile in patch {
                map.terrain[tile] = kind;
            }
            return Some(());
        }
    }
    None
}

/// A round spot with a ragged edge.
fn draw_patch(rng: &mut Rng, map: &Map, (cx, cy): Tile, radius: i32) -> Vec<usize> {
    let mut patch = Vec::new();
    for y in cy - radius..=cy + radius {
        for x in cx - radius..=cx + radius {
            let (dx, dy) = (x - cx, y - cy);
            if dx * dx + dy * dy <= radius * radius + rng.range(-1, 1) {
                patch.extend(map.index(x, y));
            }
        }
    }
    patch
}

fn is_near_crossing(map: &Map, (x, y): Tile, reach: i32) -> bool {
    (y - reach..=y + reach).any(|y| {
        (x - reach..=x + reach)
            .any(|x| matches!(map.at(x, y), Some(Terrain::Ford | Terrain::Bridge)))
    })
}

/// Highest difference between the seats in the sum of their ways to the markets, in percent.
/// With more than two seats three markets cannot lie at equal ways for everybody.
pub(crate) fn market_spread(seats: usize) -> u32 {
    if seats == 2 { 10 } else { 40 }
}

/// Free squares near the bridge, in the west and near a ford. Out of many three whose ways
/// together hardly differ between the seats and are short. Clears the wood there. `fields` are
/// the ways from the gates.
pub(crate) fn choose_markets(
    rng: &mut Rng,
    map: &mut Map,
    waters: &Waters,
    fields: &[Vec<u32>],
) -> Option<Vec<Tile>> {
    const CHOICES: usize = 40;
    /// Differences below this many thousandths do not count.
    const EVEN: u32 = 50;
    const NEAR_BRIDGE: i32 = 13;
    const NEAR_FORD: i32 = 11;
    let size = map.size;
    let from_castle = CASTLE_REACH / UNIT - 2;
    let half = CASTLE_SIZE / 2;
    let edge = size / 9;
    let obstacles = Obstacles::of(map, |terrain| {
        !matches!(terrain, Terrain::Grass | Terrain::Forest)
    });
    let mut places: [Vec<Tile>; 3] = [const { Vec::new() }; 3];
    for y in edge..size - edge {
        for x in edge..size - edge {
            let here = (x, y);
            let is_free = obstacles.is_free_around(here, MARKET)
                && !is_near_crossing(map, here, MARKET + 1)
                && map
                    .starts
                    .iter()
                    .all(|&(sx, sy)| gap((sx + half, sy + half), here) >= from_castle);
            if !is_free {
                continue;
            }
            if gap(waters.bridge, here) <= NEAR_BRIDGE {
                places[0].push(here);
            }
            if x < size * 2 / 5 {
                places[1].push(here);
            }
            if waters
                .fords
                .iter()
                .any(|&ford| gap(ford, here) <= NEAR_FORD)
            {
                places[2].push(here);
            }
        }
    }
    for places in &mut places {
        let mut drawn = Vec::new();
        while drawn.len() < CHOICES && !places.is_empty() {
            drawn.push(places.swap_remove(rng.range(0, places.len() as i32 - 1) as usize));
        }
        *places = drawn;
    }

    let way = |field: &[u32], (x, y): Tile| field[(y * size + x) as usize];
    let mut best: Option<(u32, u32, [Tile; 3])> = None;
    for &bridge in &places[0] {
        for &west in &places[1] {
            if gap(bridge, west) < size / 5 || west.0 + size / 16 > bridge.0 {
                continue;
            }
            for &ford in &places[2] {
                if gap(bridge, ford).min(gap(west, ford)) < size / 5 || west.0 + size / 16 > ford.0
                {
                    continue;
                }
                let sums = fields
                    .iter()
                    .map(|field| [bridge, west, ford].map(|market| way(field, market)))
                    .map(|ways| ways.into_iter().fold(0, u32::saturating_add));
                let (low, high) = (sums.clone().min()?, sums.max()?);
                if high == FAR {
                    continue;
                }
                let spread = ((high - low) * 1000 / low).max(EVEN);
                if best.is_none_or(|(least, way, _)| (spread, high) < (least, way)) {
                    best = Some((spread, high, [bridge, west, ford]));
                }
            }
        }
    }
    let most = market_spread(map.starts.len()) * 10;
    let (_, _, markets) = best.filter(|&(spread, ..)| spread <= most)?;
    for (x, y) in markets {
        for tile in map.footprint(x - MARKET, y - MARKET, 2 * MARKET + 1) {
            map.terrain[tile] = Terrain::Grass;
        }
    }
    Some(markets.to_vec())
}

/// Woods and further deposits in no man's land.
pub(crate) fn plant(rng: &mut Rng, map: &mut Map, noise: u64) {
    let size = map.size;
    let mut nearest = vec![FAR; map.terrain.len()];
    for field in map.ways_from_gates(NO_MANS_LAND + 200) {
        for (least, way) in nearest.iter_mut().zip(field) {
            *least = way.min(*least);
        }
    }

    // Nobody walks there, but it is no man's land least of all.
    for tile in (0..map.starts.len()).flat_map(|seat| map.seat_tiles(seat)) {
        nearest[tile] = 0;
    }

    let wanted = size / 32;
    let mut found = 0;
    let mut obstacles = Obstacles::new(map);
    for _ in 0..wanted * 20 {
        let place = (rng.range(6, size - 7), rng.range(6, size - 7));
        let radius = rng.range(2, 3);
        let is_far = map
            .index(place.0, place.1)
            .is_some_and(|tile| nearest[tile] >= NO_MANS_LAND + 60);
        if !is_far
            || !obstacles.is_free_around(place, radius + 1)
            || is_near_crossing(map, place, radius + 3)
        {
            continue;
        }
        let kind = [Terrain::Stone, Terrain::Iron][(found % 2) as usize];
        for tile in draw_patch(rng, map, place, radius) {
            map.terrain[tile] = kind;
        }
        obstacles = Obstacles::new(map);
        found += 1;
        if found == wanted {
            break;
        }
    }

    let mut woods = Vec::new();
    let mut wood = WoodNoise::new(noise);
    let mut edges = Noise::new(noise ^ 7, 5);
    let mut tile = 0;
    for y in 0..size {
        for x in 0..size {
            let ragged = edges.at(x, y);
            let is_ours = nearest[tile] < NO_MANS_LAND + ragged as u32 / 12;
            if map.terrain[tile] == Terrain::Grass
                && !is_ours
                && wood.density(x, y) + ragged / 8 > 640
                && !is_near_crossing(map, (x, y), 4)
            {
                woods.push(tile);
            }
            tile += 1;
        }
    }
    for tile in woods {
        map.terrain[tile] = Terrain::Forest;
    }
}

/// Two noises, the wide one bent by a third, so that no wood shows the grid behind it.
struct WoodNoise {
    wide: Noise,
    small: Noise,
    bends: [Noise; 2],
}

impl WoodNoise {
    fn new(noise: u64) -> Self {
        Self {
            wide: Noise::new(noise ^ 1, 21),
            small: Noise::new(noise ^ 4, 9),
            bends: [Noise::new(noise ^ 8, 17), Noise::new(noise ^ 9, 17)],
        }
    }

    fn density(&mut self, x: i32, y: i32) -> i32 {
        const BEND: i32 = 14;
        let [a, b] = &mut self.bends;
        let (a, b) = (a.at(x, y) * BEND / UNIT, b.at(x, y) * BEND / UNIT);
        (self.wide.at(x + a, y + b) * 2 + self.small.at(x + b, y + a)) / 3
    }
}
