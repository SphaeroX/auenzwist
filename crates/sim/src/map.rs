//! The ground of a match, and the first, smallest land of 96 x 96 tiles. The lands of new
//! matches come from `land.rs`; this one stays as it is for matches that name no land.
//!
//! The land is drawn with the river from north to south and half-turn symmetry of river,
//! crossings and castles. Deposits and woods differ per side; a draft with unfair ways is
//! thrown away. At the end the map is turned and mirrored by chance.

use crate::data::{CASTLE_EXTRA, CASTLE_SIZE, Kind, RESOURCE_REACH, Site};
use crate::math::{Point, UNIT, cos, sin};
use crate::path::{self, FAR, Walk};
use crate::rng::{Rng, mix};
use crate::store::stored;
use std::collections::VecDeque;

/// Side of the smallest land. The size of any other map is in `Map::size`.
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
    /// Tiles per side.
    pub size: i32,
    pub terrain: Vec<Terrain>,
    /// Centimetres per tile corner.
    pub heights: Vec<i32>,
    /// North-west tile per player.
    pub castles: [(i32, i32); 2],
    /// North-west castle tile of every seat, taken or not. The first two are `castles`.
    pub starts: Vec<(i32, i32)>,
    /// Middle tile of the bridge market, the west market and the ford market, in this order.
    /// Empty on the smallest land.
    pub markets: Vec<(i32, i32)>,
    /// Where the water of a tile runs: 0 dry, 1 to 8 a neighbour as in `river_net::COURSE`,
    /// 9 the end at the edge or in the lake. Empty on the smallest land.
    pub flow: Vec<u8>,
}

/// Which land a match is played on. The seed does the rest. Always a possible one.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Land {
    size: i32,
    seats: i32,
}

stored!(Land { size, seats });

impl Land {
    /// The first land with 96 x 96 tiles, drawn by this file.
    pub const FIRST: Self = Self {
        size: SIZE,
        seats: 2,
    };
    pub const SMALL: i32 = 128;
    pub const LARGE: i32 = 256;

    /// `None` if there is no such land. New lands have two to four seats.
    pub fn new(size: i32, seats: i32) -> Option<Self> {
        let land = Self { size, seats };
        land.is_possible().then_some(land)
    }

    /// A stored land may be anything.
    pub(crate) fn is_possible(self) -> bool {
        self == Self::FIRST || self.is_new()
    }

    /// Drawn by `land.rs`. Only these are open to matches with houses.
    pub(crate) fn is_new(self) -> bool {
        matches!(self.size, Self::SMALL | Self::LARGE) && (2..=4).contains(&self.seats)
    }

    /// Tiles per side.
    pub fn size(self) -> i32 {
        self.size
    }

    pub fn seats(self) -> i32 {
        self.seats
    }
}

/// Tile of the smallest land.
pub fn index(x: i32, y: i32) -> Option<usize> {
    ((0..SIZE).contains(&x) && (0..SIZE).contains(&y)).then(|| (y * SIZE + x) as usize)
}

const DRAFTS: u64 = 400;

impl Map {
    /// The same seed and land always give the same map.
    pub fn draw(seed: u32, land: Land) -> Self {
        Self::try_draw(seed, land)
            .unwrap_or_else(|| unreachable!("no fair map for seed {seed} on {land:?}"))
    }

    pub(crate) fn try_draw(seed: u32, land: Land) -> Option<Self> {
        if land == Land::FIRST {
            Self::try_generate(seed)
        } else {
            crate::land::draw(seed, land).map(|(map, _)| map)
        }
    }

    /// The first land.
    pub fn generate(seed: u32) -> Self {
        Self::try_generate(seed)
            .unwrap_or_else(|| unreachable!("no fair map within {DRAFTS} drafts for seed {seed}"))
    }

    /// `None` if no draft is fair. No such seed is known.
    fn try_generate(seed: u32) -> Option<Self> {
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
        self.index(x, y).map(|tile| self.terrain[tile])
    }

    pub fn height(&self, x: i32, y: i32) -> i32 {
        self.heights[(y * (self.size + 1) + x) as usize]
    }

    pub fn index(&self, x: i32, y: i32) -> Option<usize> {
        let inside = 0..self.size;
        (inside.contains(&x) && inside.contains(&y)).then(|| (y * self.size + x) as usize)
    }

    pub fn walk(&self) -> Walk {
        let costs = self.terrain.iter().map(|terrain| terrain.walk_cost());
        Walk::new(self.size, costs.collect())
    }

    /// Tiles of a square plot, row by row.
    pub fn footprint(&self, x: i32, y: i32, size: i32) -> impl Iterator<Item = usize> + use<> {
        tiles_of(self.size, x, y, size)
    }

    /// Tiles at most `reach` away from a plot, without the plot itself.
    pub(crate) fn around(
        &self,
        x: i32,
        y: i32,
        size: i32,
        reach: i32,
    ) -> impl Iterator<Item = (i32, i32)> + use<> {
        let inside = move |at: i32, from: i32| (from..from + size).contains(&at);
        let land = 0..self.size;
        let is_on_map = move |at: i32| land.contains(&at);
        (y - reach..y + size + reach)
            .flat_map(move |ty| (x - reach..x + size + reach).map(move |tx| (tx, ty)))
            .filter(move |&(tx, ty)| !(inside(tx, x) && inside(ty, y)))
            .filter(move |&(tx, ty)| is_on_map(tx) && is_on_map(ty))
    }

    /// Difference between the highest and the lowest corner of a plot.
    pub(crate) fn slope(&self, x: i32, y: i32, size: i32) -> i32 {
        let heights =
            || (0..=size).flat_map(move |dy| (0..=size).map(move |dx| self.height(x + dx, y + dy)));
        heights().max().unwrap_or(0) - heights().min().unwrap_or(0)
    }

    /// Whether a building has next to this plot what it lives on.
    pub(crate) fn has_site(&self, kind: Kind, x: i32, y: i32) -> bool {
        let data = kind.data();
        let (needed, reach) = match data.site {
            Site::Anywhere => return true,
            Site::Near(needed) => (needed, RESOURCE_REACH),
            Site::Shore => (Terrain::Water, 1),
        };
        self.around(x, y, data.size, reach)
            .any(|(x, y)| self.at(x, y) == Some(needed))
    }

    pub fn castle_tiles(&self, player: usize) -> Vec<usize> {
        self.seat_tiles(player)
    }

    /// Tiles of the castle of a seat, taken or not.
    pub fn seat_tiles(&self, seat: usize) -> Vec<usize> {
        let (x, y) = self.starts[seat];
        self.footprint(x, y, CASTLE_SIZE).collect()
    }

    pub fn is_shore(&self, x: i32, y: i32) -> bool {
        self.at(x, y)
            .is_some_and(|terrain| terrain.walk_cost() > 0 && !terrain.is_wet())
            && [(0, 1), (1, 0), (0, -1), (-1, 0)]
                .iter()
                .any(|(dx, dy)| self.at(x + dx, y + dy) == Some(Terrain::Water))
    }

    /// Ways out of the gate of every seat, with all castles in the way: as carriers and squads
    /// walk them in a match. `FAR` beyond `limit`.
    pub(crate) fn ways_from_gates(&self, limit: u32) -> Vec<Vec<u32>> {
        let mut walk = self.walk();
        for seat in 0..self.starts.len() {
            for tile in self.seat_tiles(seat) {
                walk[tile] = 0;
            }
        }
        let gates = self
            .starts
            .iter()
            .map(|&(x, y)| gate_row(self.size, x, y + CASTLE_SIZE - 1));
        gates
            .map(|gate| path::distances_within(&walk, &gate, limit))
            .collect()
    }

    /// The tile before the gate of a seat.
    pub(crate) fn before_gate(&self, seat: usize) -> usize {
        let (x, y) = self.starts[seat];
        gate_row(self.size, x, y + CASTLE_SIZE)[0]
    }

    /// Walking cost from the walls of a castle to the nearest wood, stone, iron and shore. The
    /// first land is balanced by it, new lands by `ways_from_gates`.
    pub fn resource_ways(&self, seat: usize) -> [u32; 4] {
        self.nearest_resources(&path::distances(&self.walk(), &self.seat_tiles(seat)))
    }

    pub(crate) fn nearest_resources(&self, field: &[u32]) -> [u32; 4] {
        let mut ways = [FAR; 4];
        let mut tile = 0;
        for y in 0..self.size {
            for x in 0..self.size {
                let way = field[tile];
                match self.terrain[tile] {
                    Terrain::Forest => ways[0] = ways[0].min(way),
                    Terrain::Stone => ways[1] = ways[1].min(way),
                    Terrain::Iron => ways[2] = ways[2].min(way),
                    _ => {}
                }
                if way < ways[3] && self.is_shore(x, y) {
                    ways[3] = way;
                }
                tile += 1;
            }
        }
        ways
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
        let castles = self.castles.map(|(x, y)| {
            let x = if flip_x { last - x } else { x };
            let y = if flip_y { last - y } else { y };
            if swap { (y, x) } else { (x, y) }
        });
        Self {
            size: SIZE,
            terrain: cells(SIZE)
                .map(|(x, y)| self.terrain[(y * SIZE + x) as usize])
                .collect(),
            heights: cells(CORNERS).map(|(x, y)| self.height(x, y)).collect(),
            castles,
            starts: castles.to_vec(),
            markets: Vec::new(),
            flow: Vec::new(),
        }
    }
}

/// Two tiles beside the axis of the gate in the row `y`, for a castle that begins at `x`.
pub(crate) fn gate_row(side: i32, x: i32, y: i32) -> [usize; 2] {
    let first = (y * side + x + CASTLE_SIZE / 2 - 1) as usize;
    [first, first + 1]
}

/// Middle of a castle with this north-west tile.
pub fn castle_center((x, y): (i32, i32)) -> Point {
    let half = CASTLE_SIZE * UNIT / 2;
    Point::new(x * UNIT + half, y * UNIT + half)
}

/// Tiles of a square plot on a land of `side` tiles, row by row. Without a division on purpose:
/// the optimizer of older browsers crashed on it, see `tests/unit/build-wasm-optimizer.test.ts`.
pub(crate) fn tiles_of(side: i32, x: i32, y: i32, size: i32) -> impl Iterator<Item = usize> {
    let inside = move |at: i32| (0..side).contains(&at);
    (0..size).flat_map(move |down| {
        (0..size)
            .map(move |right| (x + right, y + down))
            .filter(move |&(x, y)| inside(x) && inside(y))
            .map(move |(x, y)| (y * side + x) as usize)
    })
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
        size: SIZE,
        terrain,
        heights,
        castles,
        starts: castles.to_vec(),
        markets: Vec::new(),
        flow: Vec::new(),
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
pub(crate) fn smooth_noise(seed: u64, x: i32, y: i32, wavelength: i32) -> i32 {
    Noise::new(seed, wavelength).at(x, y)
}

/// `smooth_noise` for many places next to each other. Remembers the nodes around the last one.
pub(crate) struct Noise {
    seed: u64,
    wavelength: i32,
    cell: (i32, i32),
    nodes: [i32; 4],
}

impl Noise {
    pub fn new(seed: u64, wavelength: i32) -> Self {
        Self {
            seed,
            wavelength,
            cell: (-1, -1),
            nodes: [0; 4],
        }
    }

    pub fn at(&mut self, x: i32, y: i32) -> i32 {
        let wavelength = self.wavelength;
        let (ix, iy) = (x / wavelength, y / wavelength);
        if self.cell != (ix, iy) {
            let node = |ix: i32, iy: i32| {
                let place = ((ix as u64) << 32) | iy as u64;
                (mix(self.seed.wrapping_mul(31).wrapping_add(place)) % 1025) as i32
            };
            self.nodes = [
                node(ix, iy),
                node(ix + 1, iy),
                node(ix, iy + 1),
                node(ix + 1, iy + 1),
            ];
            self.cell = (ix, iy);
        }
        let ease = |t: i32| {
            let t = t * UNIT / wavelength;
            t * t / UNIT * (3 * UNIT - 2 * t) / UNIT
        };
        let (tx, ty) = (ease(x - ix * wavelength), ease(y - iy * wavelength));
        let blend = |a: i32, b: i32, t: i32| a + (b - a) * t / UNIT;
        let [a, b, c, d] = self.nodes;
        blend(blend(a, b, tx), blend(c, d, tx), ty)
    }
}
