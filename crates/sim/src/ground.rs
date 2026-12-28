//! The land as the search for ways sees it: one or more layers of tiles, each with a rim of
//! blocked tiles, so that no step has to ask for the edge.
//!
//! A place is a number for layer and tile. Today there is only layer 0, the ground. Layers for
//! the tops of walls and the stairs between them (`link`) are prepared, no rule uses them yet.

use crate::path::{NEIGHBOURS as STEPS, Walk, is_top, joined};

/// A tile on a layer, see `Ground::place`.
pub type Place = usize;

/// No ground is cheaper to enter, see `LineKind::Way`.
pub(crate) const LEAST_COST: i32 = 7;

/// Bit in `open` for a place with links.
const LINKED: u16 = 1 << 8;

fn prices(cost: u8) -> [u8; 2] {
    debug_assert!(cost == 0 || i32::from(cost) >= LEAST_COST, "{cost}");
    [cost, (u32::from(cost) * 14 / 10) as u8]
}

#[derive(Clone, Debug)]
pub struct Ground {
    /// Tiles per side of the land and per row with the rim.
    size: usize,
    row: usize,
    /// To the neighbours, in the order of `path::NEIGHBOURS`, which is part of the rules.
    /// Steps to the north and west wrap around.
    steps: [usize; 8],
    /// Cost of entering a place straight on and over a corner, 0 is blocked.
    price: Vec<[u8; 2]>,
    /// Which neighbours can be entered from a place, a bit for each direction of `path`.
    open: Vec<u16>,
    /// Number of the piece of land that hangs together, 0 is blocked.
    isles: Vec<u16>,
    /// Column and row of every place.
    spots: Vec<(i16, i16)>,
    /// Both directions, sorted.
    links: Vec<(Place, Place)>,
    /// As in `Walk`, with the rim. Empty until there is a crown.
    crowns: Vec<u8>,
}

impl Ground {
    pub fn new(walk: &Walk) -> Self {
        let size = walk.size() as usize;
        let mut ground = Self {
            size,
            row: size + 2,
            steps: STEPS.map(|(dx, dy)| {
                (dy as usize)
                    .wrapping_mul(size + 2)
                    .wrapping_add(dx as usize)
            }),
            price: Vec::new(),
            open: Vec::new(),
            isles: Vec::new(),
            spots: Vec::new(),
            links: Vec::new(),
            crowns: Vec::new(),
        };
        if walk.crowns().is_empty() {
            ground.add_layer(walk);
        } else {
            ground.add_layer(&Walk::new(walk.size(), vec![0; walk.len()]));
            ground.update(walk);
        }
        ground
    }

    /// Another layer above the land, of the same size. Returns its number.
    pub fn add_layer(&mut self, walk: &Walk) -> usize {
        assert_eq!(walk.size() as usize, self.size, "layers of the same size");
        let layer = self.price.len() / self.layer_len();
        let length = (layer + 1) * self.layer_len();
        self.price.resize(length, [0; 2]);
        self.open.resize(length, 0);
        for (y, costs) in walk.chunks_exact(self.size).enumerate() {
            let first = self.place_at(layer, 0, y);
            for (price, &cost) in self.price[first..].iter_mut().zip(costs) {
                *price = prices(cost);
            }
        }
        for y in 0..self.row {
            for x in 0..self.row {
                self.spots.push((x as i16, y as i16));
            }
        }
        for y in 0..self.size {
            for x in 0..self.size {
                let place = self.place_at(layer, x, y);
                self.open[place] = self.openings(place);
            }
        }
        self.number_isles();
        layer
    }

    /// A stair or a gate: from each of the two places the other one can be entered. They lie
    /// above or beside each other, or `at_least` would promise too much.
    pub fn link(&mut self, a: Place, b: Place) {
        let ((ax, ay), (bx, by)) = (self.spots[a], self.spots[b]);
        assert!((ax - bx).abs().max((ay - by).abs()) <= 1, "neighbours");
        self.links.extend([(a, b), (b, a)]);
        self.links.sort_unstable();
        self.links.dedup();
        for place in [a, b] {
            self.open[place] |= LINKED;
        }
        self.number_isles();
    }

    fn layer_len(&self) -> usize {
        self.row * self.row
    }

    /// Places of all layers with their rims.
    pub(crate) fn len(&self) -> usize {
        self.price.len()
    }

    pub(crate) fn place_at(&self, layer: usize, x: usize, y: usize) -> Place {
        layer * self.layer_len() + (y + 1) * self.row + x + 1
    }

    /// Not for loops over the whole land, see "Ältere Browser" in `docs/architecture.md`.
    pub fn place(&self, layer: usize, tile: usize) -> Place {
        self.place_at(layer, tile % self.size, tile / self.size)
    }

    /// Layer and tile of a place. Not for loops over the whole land.
    pub fn tile(&self, place: Place) -> (usize, usize) {
        let (layer, at) = (place / self.layer_len(), place % self.layer_len());
        let (x, y) = (at % self.row - 1, at / self.row - 1);
        (layer, y * self.size + x)
    }

    /// How far apart the tiles of two places of one layer are in their list.
    pub(crate) fn offset(&self, from: Place, to: Place) -> i32 {
        let ((ax, ay), (bx, by)) = (self.spots[from], self.spots[to]);
        i32::from(by - ay) * self.size as i32 + i32::from(bx - ax)
    }

    pub(crate) fn is_open(&self, place: Place) -> bool {
        self.price[place][0] > 0
    }

    /// Cost of entering a place straight on or over a corner.
    pub(crate) fn price(&self, place: Place, is_diagonal: bool) -> u32 {
        u32::from(self.price[place][usize::from(is_diagonal)])
    }

    fn around(&self, place: Place) -> [Place; 8] {
        self.steps.map(|step| place.wrapping_add(step))
    }

    /// No way between two places is shorter than this. It never differs by more between two
    /// neighbours than a step costs.
    #[inline]
    pub(crate) fn at_least(&self, a: Place, b: Place) -> u32 {
        const DIAGONAL: i32 = LEAST_COST * 14 / 10;
        let ((ax, ay), (bx, by)) = (self.spots[a], self.spots[b]);
        let (dx, dy) = (i32::from(ax - bx).abs(), i32::from(ay - by).abs());
        (LEAST_COST * dx.max(dy) + (DIAGONAL - LEAST_COST) * dx.min(dy)) as u32
    }

    /// Places that can be entered from here, and whether that is over a corner.
    #[inline(always)]
    pub(crate) fn exits(&self, place: Place, mut visit: impl FnMut(Place, bool)) {
        // The hottest loop of the simulation: only what is open, lowest bit first.
        let open = self.open[place];
        let mut left = open & !LINKED;
        while left != 0 {
            let at = left.trailing_zeros() as usize;
            left &= left - 1;
            visit(place.wrapping_add(self.steps[at & 7]), at >= 4);
        }
        if open & LINKED != 0 {
            for &next in self.linked(place).filter(|&&next| self.is_open(next)) {
                visit(next, false);
            }
        }
    }

    /// Places from which this one can be entered.
    pub(crate) fn entrances(&self, place: Place, mut visit: impl FnMut(Place, bool)) {
        const OPPOSITE: [usize; 8] = [2, 3, 0, 1, 6, 7, 4, 5];
        if !self.is_open(place) {
            return;
        }
        for (at, before) in self.around(place).into_iter().enumerate() {
            if self.open[before] >> OPPOSITE[at] & 1 == 1 {
                visit(before, at >= 4);
            }
        }
        for &before in self.linked(place) {
            visit(before, false);
        }
    }

    fn linked(&self, place: Place) -> impl Iterator<Item = &Place> {
        let start = self.links.partition_point(|&(from, _)| from < place);
        self.links[start..]
            .iter()
            .take_while(move |&&(from, _)| from == place)
            .map(|(_, to)| to)
    }

    /// Everything whose distance may change at once with the cost of a place.
    pub(crate) fn touched(&self, place: Place) -> impl Iterator<Item = Place> {
        self.around(place)
            .into_iter()
            .chain([place])
            .chain(self.linked(place).copied())
    }

    /// Corners of obstacles cannot be cut.
    fn openings(&self, place: Place) -> u16 {
        let around = self.around(place);
        let is_open = |at: usize| self.is_open(around[at]);
        let [south, east, north, west] = [0, 1, 2, 3].map(is_open);
        if !self.crowns.is_empty() {
            return self.openings_between_crowns(place, around);
        }
        let ways = [
            south,
            east,
            north,
            west,
            south && east && is_open(4),
            north && east && is_open(5),
            north && west && is_open(6),
            south && west && is_open(7),
        ];
        let kept = self.open[place] & LINKED;
        ways.iter()
            .enumerate()
            .fold(kept, |bits, (at, &way)| bits | u16::from(way) << at)
    }

    /// Takes over new costs of layer 0. Returns the places that have changed.
    pub fn update(&mut self, walk: &Walk) -> Vec<Place> {
        let mut changed = Vec::new();
        for (y, costs) in walk.chunks_exact(self.size).enumerate() {
            let first = self.place_at(0, 0, y);
            for (x, &cost) in costs.iter().enumerate() {
                let crown = walk.crowns().get(y * self.size + x).copied().unwrap_or(0);
                let was = self.crowns.get(first + x).copied().unwrap_or(0);
                if self.price[first + x][0] != cost || crown != was {
                    self.price[first + x] = prices(cost);
                    if crown != was {
                        if self.crowns.is_empty() {
                            self.crowns = vec![0; self.price.len()];
                        }
                        self.crowns[first + x] = crown;
                    }
                    changed.push(first + x);
                }
            }
        }
        if changed.is_empty() {
            return changed;
        }
        let last = self.size;
        for &place in &changed {
            for near in self.around(place).into_iter().chain([place]) {
                let (x, y) = (near % self.row, near / self.row);
                if (1..=last).contains(&x) && (1..=last).contains(&y) {
                    self.open[near] = self.openings(near);
                }
            }
        }
        self.number_isles();
        changed
    }

    /// Four neighbours are enough: a step over a corner needs both straight ones open.
    fn number_isles(&mut self) {
        let mut isles = vec![0; self.len()];
        let mut count = 0;
        let mut waiting = Vec::new();
        for start in 0..self.len() {
            if !self.is_open(start) || isles[start] != 0 {
                continue;
            }
            count += 1;
            isles[start] = count;
            waiting.push(start);
            while let Some(place) = waiting.pop() {
                let mut enter = |next: Place| {
                    if self.is_open(next) && isles[next] == 0 {
                        isles[next] = count;
                        waiting.push(next);
                    }
                };
                let near = [place + self.row, place + 1, place - self.row, place - 1];
                for (at, next) in near.into_iter().enumerate() {
                    if self.is_joined(place, at) {
                        enter(next);
                    }
                }
                if self.open[place] & LINKED != 0 {
                    self.linked(place).copied().for_each(enter);
                }
            }
        }
        self.isles = isles;
    }

    /// Pieces of land that can be entered from a place, which may be blocked itself.
    pub(crate) fn isles_from(&self, place: Place) -> Vec<u16> {
        let mut isles = Vec::new();
        if !self.crowns.is_empty() && self.is_open(place) {
            return vec![self.isles[place]];
        }
        for near in [
            place,
            place + self.row,
            place + 1,
            place - self.row,
            place - 1,
        ] {
            let isle = self.isles[near];
            // Whoever was built in gets out on the ground.
            if !self.crowns.is_empty() && is_top(self.crowns[near]) {
                continue;
            }
            if isle != 0 && !isles.contains(&isle) {
                isles.push(isle);
            }
        }
        isles
    }

    pub fn isle(&self, place: Place) -> u16 {
        self.isles[place]
    }

    /// Whether one gets from a place to its neighbour, in the order of `around`. Only crowns part
    /// open neighbours.
    fn is_joined(&self, place: Place, direction: usize) -> bool {
        self.crowns.is_empty() || self.open[place] >> direction & 1 == 1
    }

    /// Crown and ground are joined by doors only. A corner leads from ground to ground or from
    /// crown to crown.
    fn openings_between_crowns(&self, place: Place, around: [Place; 8]) -> u16 {
        let own = self.crowns[place];
        let is_level =
            |at: usize| self.is_open(around[at]) && is_top(self.crowns[around[at]]) == is_top(own);
        let door = |at: usize| {
            let near = self.crowns[around[at]];
            self.is_open(around[at])
                && if self.is_open(place) {
                    joined(own, near, at)
                } else {
                    !is_top(near)
                }
        };
        let corner = |a: usize, b: usize, at: usize| is_level(a) && is_level(b) && is_level(at);
        let ways = [
            door(0),
            door(1),
            door(2),
            door(3),
            corner(0, 1, 4),
            corner(2, 1, 5),
            corner(2, 3, 6),
            corner(0, 3, 7),
        ];
        let kept = self.open[place] & LINKED;
        let ways = ways.into_iter().enumerate();
        ways.fold(kept, |bits, (at, way)| bits | u16::from(way) << at)
    }

    /// What can be reached from some places of layer 0 if others were blocked.
    pub(crate) fn reached_without(&self, from: &[Place], blocked: &[Place]) -> Vec<bool> {
        let mut is_closed: Vec<bool> = self.price.iter().map(|price| price[0] == 0).collect();
        for &place in blocked {
            is_closed[place] = true;
        }
        let mut reached = vec![false; self.len()];
        for &place in from {
            reached[place] = true;
        }
        let mut waiting = from.to_vec();
        while let Some(place) = waiting.pop() {
            let mut enter = |next: Place| {
                if !is_closed[next] && !reached[next] {
                    reached[next] = true;
                    waiting.push(next);
                }
            };
            let near = [place + self.row, place + 1, place - self.row, place - 1];
            for (at, next) in near.into_iter().enumerate() {
                if self.is_joined(place, at) {
                    enter(next);
                }
            }
            self.linked(place).copied().for_each(enter);
        }
        reached
    }
}
