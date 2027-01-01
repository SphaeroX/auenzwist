//! Field camp: a few tents far from home where squads fall back to and recover.
//! `docs/research/Task_18-research.md`, section 5.3, K4.
//!
//! Only a squad builds it, never the people of the town, and it gives nothing but shelter.

use crate::blockade::CLOSING;
use crate::combat::REFUGE;
use crate::data::{BUILDERS, Kind, Order, Reason, command};
use crate::lines::unpack_tile;
use crate::math::{Point, UNIT};
use crate::research::Advance;
use crate::siege::MOST_HANDS;
use crate::sim::{Building, Sim, Soldier};
use crate::snapshot::write_kind;

/// From its middle: whoever stands within is safe there and recovers as at the castle.
pub const CAMP_REFUGE: i32 = 6 * UNIT;
/// The squad that builds it stands no farther away.
pub const BUILD_REACH: i32 = 4 * UNIT;
/// To the middle of the hostile castle.
pub const CASTLE_GAP: i32 = 18 * UNIT;
/// To any enemy while it is ordered.
pub const ENEMY_GAP: i32 = 10 * UNIT;
/// So many enemies this near make it unsafe.
const THREAT: i32 = 7 * UNIT;
const THREATENING: usize = 4;
/// Before the tents, from their middle.
const BEFORE_TENTS: i32 = 5 * UNIT / 2;

impl Sim {
    /// Every house has a single one.
    pub(crate) fn camp(&self, player: usize) -> Option<&Building> {
        self.research.as_ref()?;
        self.buildings
            .iter()
            .find(|building| building.kind == Kind::Camp && building.owner == player)
    }

    /// The middle of a camp that is finished and that nobody threatens.
    fn shelter(&self, player: usize) -> Option<Point> {
        let camp = self.camp(player).filter(|camp| camp.is_finished())?;
        let middle = camp.center();
        (!self.is_threatened(player, middle)).then_some(middle)
    }

    pub(crate) fn is_threatened(&self, player: usize, place: Point) -> bool {
        self.squads.iter().enumerate().any(|(at, squad)| {
            squad.owner != player
                && !squad.flees
                && self.members(squad.id).len() >= THREATENING
                && self.nearest_member(at, place).within(place, THREAT)
        })
    }

    /// Whether squads of this player recover here and do not run.
    pub(crate) fn is_in_refuge(&self, player: usize, place: Point) -> bool {
        place.within(self.castle_center(player), REFUGE) || self.is_in_camp(player, place)
    }

    pub(crate) fn is_in_camp(&self, player: usize, place: Point) -> bool {
        self.shelter(player)
            .is_some_and(|camp| place.within(camp, CAMP_REFUGE))
    }

    /// A place before the camp, if it is nearer than the castle and there is a way to one.
    pub(crate) fn camp_refuge(&self, at: usize) -> Option<Point> {
        let squad = &self.squads[at];
        let (camp, castle) = (self.shelter(squad.owner)?, self.castle_center(squad.owner));
        if squad.anchor.dist2(camp) >= squad.anchor.dist2(castle) {
            return None;
        }
        self.free_target(at, camp.towards(squad.anchor, BEFORE_TENTS))
            .filter(|place| place.within(camp, CAMP_REFUGE))
    }

    /// Whoever is on his way to a camp that is no refuge any more goes on to the castle.
    fn leave_camp(&mut self, player: usize, camp: Point) {
        for at in 0..self.squads.len() {
            let squad = &self.squads[at];
            let goes_there = squad.owner == player
                && squad.order == Order::Retreat
                && squad.target.within(camp, CAMP_REFUGE)
                && !squad.target.within(self.castle_center(player), REFUGE);
            if goes_there {
                self.look(player);
                self.begin_flight_anew(at);
                self.retreat(at);
            }
        }
    }

    /// The new way may be longer than what was left of the old one.
    pub(crate) fn begin_flight_anew(&mut self, at: usize) {
        let tick = self.tick;
        let squad = &mut self.squads[at];
        if squad.flees {
            squad.flight_way = i32::MAX;
            squad.flight_since = tick;
        }
    }

    /// Torn down or burned to the ground.
    pub(crate) fn forget_camp(&mut self, camp: &Building) {
        self.leave_camp(camp.owner, camp.center());
    }

    pub(crate) fn step_camps(&mut self) {
        for player in 0..2 {
            let Some(camp) = self.camp(player).map(|camp| (camp.id, camp.center())) else {
                continue;
            };
            let (id, middle) = camp;
            let Some(at) = self.building_index(id) else {
                continue;
            };
            if !self.buildings[at].is_finished() {
                let builds = |squad: usize| {
                    let state = &self.squads[squad];
                    state.owner == player
                        && self.may_pitch(squad)
                        && !state.flees
                        && !state.is_engaged
                        && self
                            .nearest_member(squad, middle)
                            .within(middle, BUILD_REACH)
                };
                if (0..self.squads.len()).any(builds) {
                    self.raise_camp(at);
                }
            } else if self.is_threatened(player, middle) {
                self.leave_camp(player, middle);
            }
        }
    }

    fn raise_camp(&mut self, at: usize) {
        for _ in 0..BUILDERS {
            if !self.buildings[at].is_finished() {
                self.build_on(at);
            }
        }
    }

    /// Riders do not pitch tents.
    fn may_pitch(&self, squad: usize) -> bool {
        self.squads[squad].kind.is_on_foot()
    }

    // ---- Orders ----

    /// Where a squad may build a camp. For the preview as well as for the order.
    pub(crate) fn camp_for(
        &self,
        player: usize,
        squad: i32,
        tile: i32,
    ) -> Result<(i32, i32), Reason> {
        self.allows_order(player, command::BUILD_CAMP)?;
        let at = self.own_squad(player, squad)?;
        if !self.may_pitch(at) {
            return Err(Reason::UnknownTarget);
        }
        // What is missing for good comes before what is wrong with a place.
        if self.camp(player).is_some() {
            return Err(Reason::OnlyOne);
        }
        let (x, y) = unpack_tile(tile);
        let half = Kind::Camp.data().size * UNIT / 2;
        let middle = Point::new(x * UNIT + half, y * UNIT + half);
        self.check_ground(player, Kind::Camp, x, y)?;
        if !self.nearest_member(at, middle).within(middle, BUILD_REACH) {
            return Err(Reason::TooFarAway);
        }
        if middle.within(self.castle_center(1 - player), CASTLE_GAP) {
            return Err(Reason::TooNearFoe);
        }
        let mut men = self.soldiers.iter().filter(|man| man.owner != player);
        if men.any(|man| man.hp > 0 && man.pos.within(middle, ENEMY_GAP)) {
            return Err(Reason::EnemyNear);
        }
        if !self.leaves_ways_open(player, Kind::Camp, (x, y), None) {
            return Err(Reason::Unreachable);
        }
        if self.bill(player, &Kind::Camp.data().cost).is_none() {
            return Err(Reason::NotEnoughGoods);
        }
        Ok((x, y))
    }

    pub(crate) fn order_camp(
        &mut self,
        player: usize,
        squad: i32,
        tile: i32,
    ) -> Result<(), Reason> {
        let (x, y) = self.camp_for(player, squad, tile)?;
        let cost = Kind::Camp.data().cost;
        let bill = self.bill(player, &cost).ok_or(Reason::NotEnoughGoods)?;
        let id = self.add_building(player, Kind::Camp, x, y, 0, false);
        self.settle(player, &bill, &[id], &cost);
        Ok(())
    }

    // ---- Saves and display ----

    pub(crate) fn are_camps_sound(&self) -> bool {
        (0..2).all(|player| {
            let mut own = self
                .buildings
                .iter()
                .filter(|building| building.owner == player);
            let count = own.by_ref().filter(|b| b.kind == Kind::Camp).count();
            count == 0 || (count == 1 && self.has(player, Advance::FieldCamp))
        })
    }

    /// Own men at the camp who are hurt.
    pub(crate) fn wounded_at(&self, camp: &Building) -> i32 {
        let middle = camp.center();
        let is_hurt = |man: &&Soldier| {
            let full = self
                .squad(man.squad)
                .map_or(0, |squad| squad.kind.data().hp);
            man.owner == camp.owner && man.hp < full && man.pos.within(middle, CAMP_REFUGE)
        };
        self.soldiers.iter().filter(is_hurt).count() as i32
    }

    /// For the display, `CAMPAIGN` in `src/sim/protocol.ts`. Empty without research.
    ///
    /// Steps until a ring is closed. For the own castle and then for the hostile one the sides
    /// that are held as bits, as far as the other house knows what to do with them, steps since
    /// all of them are or -1, and 1 while the castle is encircled. The own camp or -1, how many
    /// are hurt there, and 1 while it is a refuge. Most hands on a site. The words of a camp as
    /// for every building. Last the number of own sites of gear, and for each its number and the
    /// hands that work on it.
    pub fn campaign_words(&self) -> Vec<i32> {
        if self.research.is_none() {
            return Vec::new();
        }
        let mut out = vec![CLOSING];
        for player in 0..2 {
            out.extend(self.ring_words(player));
        }
        let camp = self.camp(0);
        out.extend([
            camp.map_or(-1, |camp| camp.id),
            camp.map_or(0, |camp| self.wounded_at(camp)),
            i32::from(self.shelter(0).is_some()),
            MOST_HANDS,
        ]);
        write_kind(Kind::Camp, &mut out);
        let sites = self.site_hands(0);
        out.push(sites.len() as i32);
        for (gear, hands) in sites {
            out.extend([gear, hands]);
        }
        out
    }
}
