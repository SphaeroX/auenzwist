//! Distance fields that grow only as far as somebody asks and are mended after a change.
//!
//! A value below `now` is final, so how far a field has grown changes its cost, never an
//! answer. That is why none of this is part of the state. Reasons and proof:
//! `docs/research/Task_11-pathfinding.md`.

use crate::ground::{Ground, Place};
use crate::path::{FAR, Walk};
use std::cell::{Ref, RefCell};
use std::cmp::Reverse;
use std::collections::BinaryHeap;
use std::rc::Rc;

/// Largest cost of a single step and what `Ground::at_least` changes on it are below this.
const BUCKETS: usize = 64;

#[derive(Clone, Debug)]
pub struct Field {
    sources: Vec<Place>,
    /// Pieces of land with a way to a source.
    isles: Vec<u16>,
    distance: Vec<u32>,
    /// Who asks first. The field grows towards him, so it reaches him with a third of the work.
    aim: Option<Place>,
    /// Places and distances to pass on, by `reach` modulo `BUCKETS`.
    waiting: Vec<Vec<(u32, u32)>>,
    waiting_count: usize,
    /// Everything with a smaller `reach` is final.
    now: u32,
    final_count: usize,
}

impl Field {
    /// Sources may be blocked themselves.
    pub fn new(ground: &Ground, sources: Vec<Place>) -> Self {
        let mut field = Self {
            sources,
            isles: Vec::new(),
            distance: Vec::new(),
            aim: None,
            waiting: vec![Vec::new(); BUCKETS],
            waiting_count: 0,
            now: 0,
            final_count: 0,
        };
        field.begin(ground);
        field
    }

    fn begin(&mut self, ground: &Ground) {
        self.find_isles(ground);
        self.distance.clear();
        self.distance.resize(ground.len(), FAR);
        for bucket in &mut self.waiting {
            bucket.clear();
        }
        self.now = 0;
        self.final_count = 0;
        self.waiting_count = self.sources.len();
        self.aim = None;
        for &source in &self.sources {
            self.distance[source] = 0;
            self.waiting[0].push((source as u32, 0));
        }
    }

    /// The first question decides where the field grows. Any aim gives the same answers.
    /// Several sources may lie too far apart for the buckets, and many ask for them anyway.
    fn start(&mut self, ground: &Ground, aim: Place) {
        if let &[source] = &self.sources[..]
            && self.now == 0
        {
            self.aim = Some(aim);
            self.now = ground.at_least(source, aim);
            self.waiting[0].clear();
            self.waiting[self.now as usize % BUCKETS].push((source as u32, 0));
        }
    }

    /// Length of the shortest thinkable way from the aim over a place to the source.
    #[inline]
    fn reach(&self, ground: &Ground, place: Place) -> u32 {
        let way = self.distance[place];
        match self.aim {
            Some(aim) if way != FAR => way + ground.at_least(place, aim),
            _ => way,
        }
    }

    #[inline]
    fn is_final(&self, ground: &Ground, place: Place) -> bool {
        self.reach(ground, place) < self.now
    }

    fn find_isles(&mut self, ground: &Ground) {
        self.isles.clear();
        for &source in &self.sources {
            for isle in ground.isles_from(source) {
                if !self.isles.contains(&isle) {
                    self.isles.push(isle);
                }
            }
        }
    }

    /// Distance of a place to the nearest source, `FAR` without a way.
    pub fn way(&mut self, ground: &Ground, place: Place) -> u32 {
        if self.distance[place] == 0 || self.is_final(ground, place) {
            return self.distance[place];
        }
        if !self.isles.contains(&ground.isle(place)) {
            return FAR;
        }
        self.start(ground, place);
        while self.waiting_count > 0 && !self.is_final(ground, place) {
            self.grow(ground);
        }
        self.distance[place]
    }

    /// The same, but `FAR` for everything farther away than the limit. Spares the time for it.
    pub fn way_within(&mut self, ground: &Ground, place: Place, limit: u32) -> u32 {
        let last = self
            .aim
            .map_or(limit, |aim| limit + ground.at_least(place, aim));
        while self.waiting_count > 0 && self.now <= last && !self.is_final(ground, place) {
            self.grow(ground);
        }
        let way = self.distance[place];
        if way <= limit { way } else { FAR }
    }

    /// Next place on the way to a source. Same rule as `path::next_tile`.
    pub fn next(&mut self, ground: &Ground, place: Place) -> Option<Place> {
        let own = self.way(ground, place);
        if own == FAR {
            // On blocked ground any neighbour may be the nearest one, so all must be final.
            ground.exits(place, |next, _| {
                self.way(ground, next);
            });
        }
        self.best_step(ground, place, own)
    }

    fn best_step(&self, ground: &Ground, place: Place, own: u32) -> Option<Place> {
        let mut best = ((FAR, FAR), None);
        ground.exits(place, |next, is_diagonal| {
            let there = self.distance[next];
            if there < own {
                let way = (there + ground.price(place, is_diagonal), there);
                if way < best.0 {
                    best = (way, Some(next));
                }
            }
        });
        best.1
    }

    /// For looking at a field: what is final already. Never grows it.
    pub fn known(&self, ground: &Ground, place: Place) -> Option<u32> {
        self.is_final(ground, place).then_some(self.distance[place])
    }

    /// How many places have been worked out so far.
    pub fn grown(&self) -> usize {
        self.final_count
    }

    /// The next place from one that is `known`. Never grows the field either.
    pub fn known_next(&self, ground: &Ground, place: Place) -> Option<Place> {
        let own = self.known(ground, place)?;
        self.best_step(ground, place, own)
    }

    /// Whether there is a way at all, also from a blocked place to the ground beside it.
    pub(crate) fn leads_from(&self, ground: &Ground, place: Place) -> bool {
        let isles = ground.isles_from(place);
        isles.iter().any(|isle| self.isles.contains(isle))
    }

    /// Places at the next distance, in ascending order, empty where none has it, `None` after
    /// the last one. Only for a field nobody asked before.
    pub(crate) fn next_ring(&mut self, ground: &Ground) -> Option<Vec<Place>> {
        if self.waiting_count == 0 {
            return None;
        }
        let distance = self.now;
        let mut ring: Vec<Place> = self.waiting[distance as usize % BUCKETS]
            .iter()
            .filter(|&&(place, way)| self.distance[place as usize] == way)
            .map(|&(place, _)| place as usize)
            .collect();
        ring.sort_unstable();
        ring.dedup();
        self.grow(ground);
        Some(ring)
    }

    /// Makes the places of one more `reach` final.
    #[inline(never)]
    fn grow(&mut self, ground: &Ground) {
        let slot = self.now as usize % BUCKETS;
        let (distance, waiting) = (&mut self.distance[..], &mut self.waiting[..]);
        // A step towards the aim may leave the reach as it is, so this bucket can fill up again.
        while let Some((place, way)) = waiting[slot].pop() {
            self.waiting_count -= 1;
            let place = place as usize;
            if distance[place] != way {
                continue;
            }
            self.final_count += 1;
            ground.exits(place, |next, is_diagonal| {
                let way = way.wrapping_add(ground.price(next, is_diagonal));
                if way < distance[next] {
                    distance[next] = way;
                    let reach = way + self.aim.map_or(0, |aim| ground.at_least(next, aim));
                    waiting[reach as usize % BUCKETS].push((next as u32, way));
                    self.waiting_count += 1;
                }
            });
        }
        self.now += 1;
    }

    /// Shortest way over a neighbour that is final.
    fn way_over_neighbours(&self, ground: &Ground, place: Place) -> u32 {
        let mut best = FAR;
        ground.entrances(place, |before, is_diagonal| {
            if self.is_final(ground, before) {
                let way = self.distance[before];
                best = best.min(way + ground.price(place, is_diagonal));
            }
        });
        best
    }

    /// The costs of some places have changed, `ground` knows it already. Works out anew only
    /// what depends on them (after Ramalingam and Reps), also in a field that still grows.
    pub fn mend(&mut self, ground: &Ground, changed: &[Place]) {
        /// A larger loss is worked out anew from the sources, but only as far as needed.
        const LARGE_PART: usize = 16;
        const ALWAYS_MENDED: usize = 300;
        self.find_isles(ground);
        let mut touched: Vec<Place> = changed.iter().flat_map(|&at| ground.touched(at)).collect();
        touched.sort_unstable();
        touched.dedup();

        // Nearest first: a value counts as long as a neighbour that still counts leads to it.
        let mut doubtful: BinaryHeap<_> = touched
            .iter()
            .filter(|&&place| self.distance[place] != FAR)
            .map(|&place| Reverse((self.distance[place], place)))
            .collect();
        let mut lost = Vec::new();
        while let Some(Reverse((way, place))) = doubtful.pop() {
            let is_out_of_date = self.distance[place] != way;
            if is_out_of_date || way == 0 || self.way_over_neighbours(ground, place) <= way {
                continue;
            }
            self.distance[place] = FAR;
            lost.push(place);
            if lost.len() > self.final_count / LARGE_PART + ALWAYS_MENDED {
                self.begin(ground);
                return;
            }
            for near in ground.touched(place) {
                let farther = self.distance[near];
                if farther != FAR && farther > way {
                    doubtful.push(Reverse((farther, near)));
                }
            }
        }

        let mut better = BinaryHeap::new();
        for place in lost.into_iter().chain(touched) {
            let way = self.way_over_neighbours(ground, place);
            if way < self.distance[place] {
                self.distance[place] = way;
                better.push(Reverse((way, place)));
            }
        }
        while let Some(Reverse((way, place))) = better.pop() {
            if self.distance[place] != way {
                continue;
            }
            let reach = self.reach(ground, place);
            if reach >= self.now {
                self.waiting[reach as usize % BUCKETS].push((place as u32, way));
                self.waiting_count += 1;
                continue;
            }
            ground.exits(place, |next, is_diagonal| {
                let way = way + ground.price(next, is_diagonal);
                if way < self.distance[next] {
                    self.distance[next] = way;
                    better.push(Reverse((way, next)));
                }
            });
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FieldKey {
    Tile(usize),
    Building(i32),
    /// Castle and storehouses of a player.
    Storages(usize),
    /// Only his stores that stay open while his castle is encircled.
    OpenStores(usize),
}

pub(crate) type SharedField = Rc<RefCell<Field>>;

struct CachedField {
    key: FieldKey,
    field: SharedField,
    /// Step in which somebody asked for it last.
    asked: i32,
    /// Number of changes it knows.
    changes: usize,
}

/// Squads with the same goal share one field. The cache never changes a result, only its cost.
pub(crate) struct Fields {
    pub ground: Ground,
    cached: Vec<CachedField>,
    tick: i32,
    /// The last changes of the ground, the first of them has the number `forgotten`.
    changes: Vec<Vec<Place>>,
    forgotten: usize,
}

/// A field nobody asked for in so many steps is dropped.
const FORGET_AFTER: i32 = 50;
/// A field takes a quarter of a megabyte on the largest land.
const MOST_FIELDS: usize = 256;
const MOST_CHANGES: usize = 64;

impl Fields {
    pub fn new(walk: &Walk) -> Self {
        Self {
            ground: Ground::new(walk),
            cached: Vec::new(),
            tick: 0,
            changes: Vec::new(),
            forgotten: 0,
        }
    }

    pub fn begin_step(&mut self, tick: i32) {
        self.tick = tick;
        self.cached
            .retain(|entry| tick - entry.asked <= FORGET_AFTER);
    }

    /// Fields are mended when somebody asks for them again. Also needed if only buildings have
    /// changed: a finished store is a new source.
    pub fn ways_changed(&mut self, walk: &Walk) {
        self.changes.push(self.ground.update(walk));
        if self.changes.len() > MOST_CHANGES {
            self.changes.remove(0);
            self.forgotten += 1;
        }
    }

    /// A field as it is, for looking at it. That is no question, so it changes nothing.
    pub fn peek(&self, key: FieldKey) -> Option<Ref<'_, Field>> {
        let changes = self.forgotten + self.changes.len();
        let is_wanted = |entry: &&CachedField| entry.key == key && entry.changes == changes;
        let entry = self.cached.iter().find(is_wanted)?;
        Some(entry.field.borrow())
    }

    pub fn get(
        &mut self,
        key: FieldKey,
        sources: impl FnOnce(&Ground) -> Vec<Place>,
    ) -> SharedField {
        let changes = self.forgotten + self.changes.len();
        if let Some(entry) = self.cached.iter_mut().find(|entry| entry.key == key) {
            entry.asked = self.tick;
            if entry.changes < changes {
                let sources = sources(&self.ground);
                let mut field = entry.field.borrow_mut();
                if entry.changes >= self.forgotten && field.sources == sources {
                    let missed = &self.changes[entry.changes - self.forgotten..];
                    field.mend(&self.ground, &missed.concat());
                } else {
                    *field = Field::new(&self.ground, sources);
                }
                entry.changes = changes;
            }
            return Rc::clone(&entry.field);
        }
        if self.cached.len() >= MOST_FIELDS {
            let oldest = (0..self.cached.len())
                .min_by_key(|&at| self.cached[at].asked)
                .unwrap_or(0);
            self.cached.swap_remove(oldest);
        }
        let field = Field::new(&self.ground, sources(&self.ground));
        let field = Rc::new(RefCell::new(field));
        self.cached.push(CachedField {
            key,
            field: Rc::clone(&field),
            asked: self.tick,
            changes,
        });
        field
    }
}
