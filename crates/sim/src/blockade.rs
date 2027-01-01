//! Encirclement: who stands on all four sides of a hostile castle starves it instead of storming
//! it. `docs/research/Task_18-research.md`, section 5.3, K5b.
//!
//! Goods still leave the stores inside the ring, but none come in: not from the workers, not from
//! the castle itself, not from the market. Nothing that was made is ever lost by it.

use crate::data::{EventKind, Kind, SECOND};
use crate::field::{FieldKey, SharedField};
use crate::math::{Point, UNIT};
use crate::path::FAR;
use crate::research::Advance;
use crate::sim::{Building, Sim, Task};
use crate::store::{Damaged, Reader, Stored, stored};

/// From the middle of the castle. Who stands farther away holds no side, and stores beyond it
/// stay open.
pub const RING: i32 = 18 * UNIT;
/// Men of a squad that holds a side.
pub const HOLDERS: usize = 4;
/// Steps until the ring is closed.
pub const CLOSING: i32 = 5 * SECOND;
pub const SIDES: usize = 4;

/// Index = player whose castle it is: since when all four sides are held, 0 if they are not.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Blockade {
    pub since: [i32; 2],
}

stored!(Blockade { since });

impl Blockade {
    /// Begins the block, which no other part of the research begins with.
    const BLOCK: i32 = -6;

    pub(crate) fn write_block(&self, out: &mut Vec<i32>) {
        if *self != Self::default() {
            out.push(Self::BLOCK);
            self.write(out);
        }
    }

    pub(crate) fn read_block(input: &mut Reader) -> Result<Self, Damaged> {
        if input.next() != Some(Self::BLOCK) {
            return Ok(Self::default());
        }
        input.word()?;
        let blockade = Self::read(input)?;
        // There is only one way to write nothing.
        (blockade != Self::default())
            .then_some(blockade)
            .ok_or(Damaged)
    }
}

/// North, east, south, west, divided by the diagonals through the castle.
fn side_of(castle: Point, at: Point) -> usize {
    let (dx, dy) = (at.x - castle.x, at.y - castle.y);
    match (dy.abs() >= dx.abs(), dx > 0, dy > 0) {
        (true, _, false) => 0,
        (false, true, _) => 1,
        (true, _, true) => 2,
        (false, false, _) => 3,
    }
}

/// Whether something is taken in here while the castle with this middle is encircled.
pub(crate) fn is_open_store(building: &Building, castle: Point) -> bool {
    building.is_finished()
        && building.kind != Kind::Castle
        && building.kind.data().storage > 0
        && !building.center().within(castle, RING)
}

impl Sim {
    /// Since when all four sides of this castle are held, 0 if they are not.
    fn held_since(&self, player: usize) -> i32 {
        let research = self.research.as_ref();
        research.map_or(0, |research| research.blockade.since[player])
    }

    /// Whether the castle of this player is cut off from the land.
    pub fn is_encircled(&self, player: usize) -> bool {
        let since = self.held_since(player);
        since > 0 && self.tick - since >= CLOSING
    }

    /// The sides of this castle that the other house holds.
    pub(crate) fn held_sides(&self, player: usize) -> [bool; SIDES] {
        self.holders(player).map(|squads| !squads.is_empty())
    }

    /// Who holds the sides of this castle, by their ids.
    pub(crate) fn holders(&self, player: usize) -> [Vec<i32>; SIDES] {
        let castle = self.castle_center(player);
        let mut held = [const { Vec::new() }; SIDES];
        for (at, squad) in self.squads.iter().enumerate() {
            if squad.owner == player || squad.flees || self.members(squad.id).len() < HOLDERS {
                continue;
            }
            let middle = self.squad_center(at);
            if middle.within(castle, RING) {
                held[side_of(castle, middle)].push(squad.id);
            }
        }
        held
    }

    pub(crate) fn step_blockade(&mut self) {
        for player in 0..2 {
            if !self.has(1 - player, Advance::Encirclement) {
                continue;
            }
            let before = self.held_since(player);
            let is_held = !self.is_truce() && self.held_sides(player) == [true; SIDES];
            let since = match before {
                _ if !is_held => 0,
                0 => self.tick,
                before => before,
            };
            if let Some(research) = &mut self.research {
                research.blockade.since[player] = since;
            }
            let castle = self.castle_center(player);
            if since > 0 && self.tick - since == CLOSING {
                self.emit(EventKind::EncirclementBegins, player, castle, 0);
                self.turn_carriers(player);
            } else if since == 0 && before > 0 && self.tick - before > CLOSING {
                self.emit(EventKind::EncirclementEnds, player, castle, 0);
            }
        }
    }

    // ---- Stores ----

    /// Whether nothing is taken in here right now.
    fn is_shut(&self, store: &Building) -> bool {
        self.is_encircled(store.owner) && !is_open_store(store, self.castle_center(store.owner))
    }

    /// The store that somebody stands at.
    fn store_at(&self, player: usize, at: Point) -> Option<&Building> {
        self.finished(player)
            .filter(|building| building.kind.data().storage > 0)
            .min_by_key(|store| (store.nearest_point(at).dist2(at), store.id))
    }

    /// Where carriers go from a tile: to the nearest store that takes something in, or to the
    /// nearest one if none does.
    pub(crate) fn stores_for(&mut self, player: usize, from: usize) -> SharedField {
        self.open_stores(player, from)
            .unwrap_or_else(|| self.field(FieldKey::Storages(player)))
    }

    fn has_open_store(&self, player: usize) -> bool {
        let castle = self.castle_center(player);
        let mut own = self.buildings.iter().filter(|b| b.owner == player);
        own.any(|store| is_open_store(store, castle))
    }

    /// Stores outside the ring, if somebody gets there.
    fn open_stores(&mut self, player: usize, from: usize) -> Option<SharedField> {
        if !self.is_encircled(player) || !self.has_open_store(player) {
            return None;
        }
        let field = self.field(FieldKey::OpenStores(player));
        (self.way(&field, from) != FAR).then_some(field)
    }

    /// A carrier has come to a store that takes nothing in. He waits there with his load, and
    /// once a second he looks for a way to one that does.
    pub(crate) fn is_turned_away(&mut self, at: usize) -> bool {
        let worker = &self.workers[at];
        let (owner, pos, id) = (worker.owner, worker.pos, worker.id);
        if worker.load == 0 || !self.is_encircled(owner) {
            return false;
        }
        if !self
            .store_at(owner, pos)
            .is_some_and(|store| self.is_shut(store))
        {
            return false;
        }
        let was_waiting = std::mem::replace(&mut self.workers[at].waits, true);
        if (!was_waiting || (self.tick + id) % SECOND == 0)
            && self.has_open_store(owner)
            && let Some(here) = self.walk().nearest_open(pos, |_| true)
            && self.open_stores(owner, here).is_some()
        {
            self.find_new_route(at);
            self.workers[at].waits = false;
        }
        true
    }

    /// Everybody with a load on his back looks for an open store as soon as the ring is closed.
    fn turn_carriers(&mut self, player: usize) {
        self.look(player);
        for at in 0..self.workers.len() {
            let worker = &self.workers[at];
            if worker.owner == player && worker.task == Task::Carrying && worker.load > 0 {
                self.find_new_route(at);
            }
        }
    }

    /// Whether rafts of this player may cast off.
    pub(crate) fn may_cast_off(&self, player: usize) -> bool {
        !self.is_encircled(player) || self.has(player, Advance::EscortRight)
    }

    // ---- Saves and display ----

    pub(crate) fn is_blockade_sound(&self, blockade: &Blockade) -> bool {
        blockade.since.iter().enumerate().all(|(player, &since)| {
            since == 0
                || ((1..=self.tick).contains(&since) && self.has(1 - player, Advance::Encirclement))
        })
    }

    /// Three words about the castle of a player, see `Sim::campaign_words`.
    pub(crate) fn ring_words(&self, player: usize) -> [i32; 3] {
        if !self.has(1 - player, Advance::Encirclement) {
            return [0, -1, 0];
        }
        let held = self.held_sides(player).into_iter().enumerate();
        let sides = held.map(|(side, is_held)| i32::from(is_held) << side).sum();
        let since = self.held_since(player);
        let held_for = if since == 0 { -1 } else { self.tick - since };
        [sides, held_for, i32::from(self.is_encircled(player))]
    }
}
