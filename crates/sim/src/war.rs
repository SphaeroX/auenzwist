//! What a fight needs besides blows: high ground, the arc of arrows, flight and rallying, and
//! the work of sappers.

use crate::combat::CASTLE_ALARM;
use crate::data::{
    DECAY_FROM, EventKind, Formation, HEIGHT_PERCENT, HELP, HIGHER_BY, Kind, LOST_AFTER, MEND,
    MEND_PER_WOOD, Order, PROTOCOL_VERSION, RALLY_MORALE, SECOND, Troop, WEDGE_ON_SHIELDS,
};
use crate::field::FieldKey;
use crate::math::{Point, UNIT};
use crate::sim::{Foe, Projectile, Sim, Squad};
use crate::walls::{CROWN_HEIGHT, Trust};

/// The way of an arrow through the air, in centimetres of height.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Arc {
    pub start: i32,
    pub end: i32,
    /// Halfway it is so far above the straight line.
    pub apex: i32,
}

impl Arc {
    pub fn height(self, flown: i32, duration: i32) -> i32 {
        let line = self.start + (self.end - self.start) * flown / duration;
        line + 4 * self.apex * flown * (duration - flown) / (duration * duration)
    }
}

impl Sim {
    // ---- High ground ----

    /// Height in centimetres between the four corners of a tile.
    pub fn ground_at(&self, at: Point) -> i32 {
        let last = self.map.size - 1;
        let (x, y) = at.tile();
        let (x, y) = (x.clamp(0, last), y.clamp(0, last));
        let east = i64::from((at.x - x * UNIT).clamp(0, UNIT));
        let south = i64::from((at.y - y * UNIT).clamp(0, UNIT));
        let unit = i64::from(UNIT);
        let corner = |x, y| i64::from(self.map.height(x, y));
        let north_edge = corner(x, y) * (unit - east) + corner(x + 1, y) * east;
        let south_edge = corner(x, y + 1) * (unit - east) + corner(x + 1, y + 1) * east;
        ((north_edge * (unit - south) + south_edge * south) / (unit * unit)) as i32
    }

    /// Where a squad stands counts until the fight begins. In the scuffle nobody loses the
    /// advantage by a step downhill.
    pub(crate) fn survey_ground(&mut self, centers: &[Point]) {
        for (at, &center) in centers.iter().enumerate() {
            if self.is_on_top(at) {
                self.squads[at].stand = self.ground_at(center) + CROWN_HEIGHT;
            } else if !self.squads[at].is_engaged {
                self.squads[at].stand = self.ground_at(center);
            }
        }
    }

    fn stands_higher(&self, squad: &Squad, foe: &Squad) -> bool {
        squad.stand - foe.stand >= HIGHER_BY
    }

    /// Damage in percent of one squad against another.
    pub(crate) fn height_percent(&self, squad: usize, foe: i32) -> i32 {
        let foe = self.squad(foe);
        let is_higher = foe.is_some_and(|foe| self.stands_higher(&self.squads[squad], foe));
        if is_higher { HEIGHT_PERCENT } else { 100 }
    }

    /// Worked out from the ground whenever somebody asks, so it takes no place in the state.
    pub fn arc(&self, arrow: &Projectile) -> Arc {
        /// Shoulder of an archer, chest of a target and top of a tower or castle.
        const SHOULDER: i32 = 140;
        const CHEST: i32 = 110;
        const BATTLEMENT: i32 = 600;
        const CENTIMETRES_PER_TILE: i32 = 400;
        const FLATTEST: i32 = 60;
        let from = if arrow.squad == 0 {
            BATTLEMENT
        } else {
            SHOULDER
        };
        let distance = arrow.from.dist(arrow.to) * CENTIMETRES_PER_TILE / UNIT;
        Arc {
            start: self.ground_at(arrow.from) + from,
            end: self.ground_at(arrow.to) + CHEST,
            apex: (distance / 8).max(FLATTEST),
        }
    }

    // ---- Flight ----

    /// The squad has lost its nerve and runs for the castle.
    pub(crate) fn rout(&mut self, at: usize) {
        let tick = self.tick;
        let squad = &mut self.squads[at];
        squad.flees = true;
        squad.flight_way = i32::MAX;
        squad.flight_since = tick;
        squad.formation = Formation::Line;
        squad.refill = None;
        let id = squad.id;
        self.let_go(id);
        self.retreat(at);
    }

    /// Every flight ends: at home with new courage, or somewhere out there without a way home.
    /// The way only ever gets shorter, so no squad runs around for ever.
    pub(crate) fn step_flight(&mut self) {
        for at in (0..self.squads.len()).rev() {
            if !self.squads[at].flees {
                continue;
            }
            self.look(self.squads[at].owner);
            if self.is_safe(at) {
                let tick = self.tick;
                let is_in_camp = self.is_in_camp(self.squads[at].owner, self.squads[at].anchor);
                let squad = &mut self.squads[at];
                squad.flight_since = tick;
                squad.flees = squad.morale < RALLY_MORALE;
                if is_in_camp {
                    // The camp may fall, and then the castle is farther away.
                    squad.flight_way = i32::MAX;
                }
                continue;
            }
            // The way was closed and may be open again.
            let is_stopped = self.squads[at].order != Order::Retreat;
            if is_stopped && (self.tick + self.squads[at].id) % SECOND == 0 && self.has_refuge(at) {
                self.retreat(at);
            }
            let way = self.way_of_flight(at);
            let tick = self.tick;
            let squad = &mut self.squads[at];
            if way < squad.flight_way {
                squad.flight_way = way;
                squad.flight_since = tick;
            } else if tick - squad.flight_since >= LOST_AFTER {
                if self.is_walled_in(at) {
                    self.turn_at_bay(at);
                } else {
                    self.leave_field(at);
                }
            }
        }
    }

    /// At the castle, or beside it when there is no more room.
    fn is_safe(&self, at: usize) -> bool {
        let squad = &self.squads[at];
        let castle = self.castle_center(squad.owner);
        let has_stopped = squad.order != Order::Retreat;
        self.is_in_refuge(squad.owner, squad.anchor)
            || (has_stopped && squad.anchor.within(castle, CASTLE_ALARM))
    }

    fn way_of_flight(&mut self, at: usize) -> i32 {
        let squad = &self.squads[at];
        // Whoever has stopped has his target where he stands.
        if squad.order != Order::Retreat {
            return i32::MAX;
        }
        let tiles = self.walk().tile_of(squad.target);
        let tiles = tiles.zip(self.walk().tile_of(squad.anchor));
        tiles.map_or(i32::MAX, |(target, here)| {
            let field = self.field(FieldKey::Tile(target));
            i32::try_from(self.way(&field, here)).unwrap_or(i32::MAX)
        })
    }

    /// Only walls keep the squad from its castle.
    fn is_walled_in(&self, at: usize) -> bool {
        let squad = &self.squads[at];
        !self.has_refuge(at)
            && self
                .breach_for(
                    at,
                    Foe::Building(self.castle(squad.owner).map_or(0, |b| b.id)),
                    Trust::Open,
                )
                .is_some()
    }

    /// Between walls there is nowhere to run, so they fight again.
    fn turn_at_bay(&mut self, at: usize) {
        let anchor = self.squads[at].anchor;
        let squad = &mut self.squads[at];
        squad.flees = false;
        squad.morale = squad.morale.max(RALLY_MORALE);
        self.give_order(at, Order::Idle, None, anchor);
    }

    /// The men are gone for good, but nobody has slain them.
    fn leave_field(&mut self, at: usize) {
        let owner = self.squads[at].owner;
        let men = self.levied(owner);
        let squad = self.remove_squad(at);
        self.players[owner].residents -= men - self.levied(owner);
        self.emit(
            EventKind::SquadLost,
            squad.owner,
            squad.anchor,
            squad.kind.id(),
        );
    }

    // ---- Sappers ----

    /// A site, or damage that may be mended.
    pub(crate) fn needs_hands(&self, building: i32) -> bool {
        self.building(building).is_some_and(|building| {
            // Whoever mended faster than the decay would keep a match going for ever.
            let decays = building.kind == Kind::Castle && self.tick >= DECAY_FROM;
            !building.is_finished() || (building.hp < building.kind.data().hp && !decays)
        })
    }

    /// Whether an ordered attack, or work on an own building, still has a purpose.
    pub(crate) fn is_work_left(&self, owner: usize, goal: Foe) -> bool {
        match goal {
            Foe::Squad(_) | Foe::Gear(_) => true,
            Foe::Building(id) => !self.is_own_building(owner, id) || self.needs_hands(id),
            Foe::Wall(id) => !self.is_own_wall(owner, id) || self.needs_mending(id),
        }
    }

    pub(crate) fn is_own_building(&self, owner: usize, id: i32) -> bool {
        self.building(id)
            .is_some_and(|building| building.owner == owner)
    }

    /// One blow with the hammer. Without wood nothing is mended.
    pub(crate) fn lend_a_hand(&mut self, building: i32) {
        let Some(at) = self.building_index(building) else {
            return;
        };
        if !self.buildings[at].is_finished() {
            for _ in 0..HELP {
                if !self.buildings[at].is_finished() {
                    self.build_on(at);
                }
            }
            return;
        }
        if !self.needs_hands(building) {
            return;
        }
        let (owner, hp) = (self.buildings[at].owner, self.buildings[at].hp);
        let mended = (hp + MEND).min(self.buildings[at].kind.data().hp);
        // Paid whenever the next piece of the wall begins.
        let wood = [mended / MEND_PER_WOOD - hp / MEND_PER_WOOD, 0, 0, 0, 0];
        if self.can_pay(owner, &wood) {
            self.pay(owner, &wood);
            self.buildings[at].hp = mended;
        }
    }

    // ---- For the display ----

    /// State of the squads and the arcs of the arrows. Layout: `WAR`.
    pub fn war_words(&self) -> Vec<i32> {
        const FLEES: i32 = 1;
        const HIGHER: i32 = 2;
        const LOWER: i32 = 4;
        const WORKS: i32 = 8;
        const ARMED: i32 = 16;
        let mut out = vec![
            PROTOCOL_VERSION,
            self.squads.len() as i32,
            self.projectiles.len() as i32,
        ];
        for squad in &self.squads {
            let foe = match squad.foe {
                Some(Foe::Squad(id)) => self.squad(id),
                _ => None,
            };
            let works = match squad.foe {
                Some(Foe::Building(id)) => self.is_own_building(squad.owner, id),
                Some(Foe::Wall(id)) => self.is_own_wall(squad.owner, id),
                _ => false,
            };
            let men = &self.soldiers[self.members(squad.id)];
            let armed = men.iter().filter(|man| self.is_armed(man.id)).count();
            let flags = [
                (squad.flees, FLEES),
                (
                    foe.is_some_and(|foe| self.stands_higher(squad, foe)),
                    HIGHER,
                ),
                (foe.is_some_and(|foe| self.stands_higher(foe, squad)), LOWER),
                (works, WORKS),
                (armed > 0 && armed * 2 >= men.len(), ARMED),
            ];
            let flags = flags.iter().filter(|(is_set, _)| *is_set);
            out.extend([squad.id, flags.map(|(_, flag)| flag).sum(), squad.stand]);
        }
        for arrow in &self.projectiles {
            let arc = self.arc(arrow);
            out.extend([arrow.id, arc.start, arc.end, arc.apex]);
        }
        out
    }
}

/// All kinds of troops, formations and rules of war. Layout: `WAR_DEFINITIONS`.
pub fn war_definition_words() -> Vec<i32> {
    let mut out = vec![
        PROTOCOL_VERSION,
        Troop::EVERY.len() as i32,
        HIGHER_BY,
        HEIGHT_PERCENT,
        RALLY_MORALE,
        LOST_AFTER,
        MEND,
        HELP,
        MEND_PER_WOOD,
        WEDGE_ON_SHIELDS,
    ];
    for troop in Troop::EVERY {
        let data = troop.data();
        troop.write_words(&mut out);
        let formations = data.formations.iter().map(|formation| 1 << formation.id());
        out.extend([
            data.damage,
            data.cooldown,
            data.close_damage,
            data.siege,
            data.arrow_harm,
            i32::from(data.shoots),
            formations.sum(),
            data.counter.id(),
        ]);
        out.extend([0, 1].map(|at| data.needs.get(at).map_or(-1, |kind| kind.id())));
        out.extend(data.against);
    }
    for formation in Formation::ALL {
        let data = formation.data();
        out.extend([data.speed, data.attack, data.close_harm, data.arrow_harm]);
    }
    out
}
