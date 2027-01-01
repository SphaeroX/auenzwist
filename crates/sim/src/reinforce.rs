//! Filling up, merging and dismissing squads.

use crate::construction::per_mille;
use crate::data::{
    Activity, FULL_MORALE, Goods, HOME_REACH, Kind, MERGE_REACH, Order, Reason, Troop,
};
use crate::field::FieldKey;
use crate::math::{Point, UNIT};
use crate::movement::Crowd;
use crate::path::STEP;
use crate::sim::{Foe, Sim, Soldier, Squad};
use crate::store::stored;

/// Men are on their way into a squad.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Refill {
    /// Equipment of the next man, ready at `Troop::refill_ticks`.
    pub ticks: i32,
    /// Why nobody comes at the moment, or `Reason::Ok`.
    pub waits_for: Reason,
}

stored!(Refill { ticks, waits_for });

impl Refill {
    pub(crate) fn progress(&self, kind: Troop) -> i32 {
        per_mille(self.ticks, kind.refill_ticks())
    }
}

/// Longest way from the squad to the place where new men come out.
const LONGEST_WAY: u32 = 20 * STEP;

impl Sim {
    // ---- Orders ----

    pub(crate) fn order_refill(
        &mut self,
        player: usize,
        id: i32,
        stop: bool,
    ) -> Result<(), Reason> {
        let at = self.own_squad(player, id)?;
        if stop {
            self.squads[at].refill = None;
            return Ok(());
        }
        let squad = &self.squads[at];
        if self.members(id).len() as i32 >= squad.kind.data().figures {
            return Err(Reason::SquadFull);
        }
        if self.has_hired_men(id) {
            return Err(Reason::HiredMen);
        }
        if !stays(squad) || self.is_in_battle(at) {
            return Err(Reason::SquadBusy);
        }
        if self.places_to_join(at).is_empty() {
            return Err(Reason::NotNearHome);
        }
        self.check_next_man(at)?;
        self.squads[at].refill.get_or_insert(Refill {
            ticks: 0,
            waits_for: Reason::Ok,
        });
        Ok(())
    }

    /// Men of the second squad join the first one until it is full.
    pub(crate) fn order_merge(&mut self, player: usize, id: i32, other: i32) -> Result<(), Reason> {
        let at = self.own_squad(player, id)?;
        let from = self.own_squad(player, other)?;
        if at == from {
            return Err(Reason::UnknownTarget);
        }
        let kind = self.squads[at].kind;
        if self.squads[from].kind != kind {
            return Err(Reason::DifferentTroops);
        }
        let (present, giving) = (self.members(id).len(), self.members(other).len());
        let room = (kind.data().figures as usize).saturating_sub(present);
        if room == 0 {
            return Err(Reason::SquadFull);
        }
        let is_busy = |at: usize| self.squads[at].order == Order::Retreat || self.is_in_battle(at);
        if is_busy(at) || is_busy(from) {
            return Err(Reason::SquadBusy);
        }
        if !self.are_side_by_side(at, from) {
            return Err(Reason::SquadsTooFarApart);
        }

        let count = room.min(giving);
        let middle = self.squad_center(at);
        let mut nearest: Vec<usize> = self.members(other).collect();
        nearest.sort_by_key(|&man| self.soldiers[man].pos.dist2(middle));
        for &man in &nearest[..count] {
            self.soldiers[man].squad = id;
        }
        self.soldiers.sort_by_key(|soldier| soldier.squad);

        let (own, new) = (present as i32, count as i32);
        let morale = self.squads[at].morale * own + self.squads[from].morale * new;
        // Without men on both sides there is nothing to share.
        if own + new > 0 {
            self.squads[at].morale = (morale / (own + new)).min(FULL_MORALE);
        }
        self.assign_slots(at);
        if count < giving {
            self.assign_slots(from);
        } else {
            self.squads.remove(from);
            self.forget_charges();
            self.redirect_foes(other, id);
        }
        Ok(())
    }

    /// The soldiers become residents again.
    pub(crate) fn order_dismiss(&mut self, player: usize, id: i32) -> Result<(), Reason> {
        let at = self.own_squad(player, id)?;
        if self.is_in_battle(at) {
            return Err(Reason::SquadBusy);
        }
        let center = self.squad_center(at);
        let is_near = self
            .castle(player)
            .is_some_and(|castle| castle.nearest_point(center).within(center, HOME_REACH));
        if !is_near {
            return Err(Reason::NotNearCastle);
        }
        self.remove_squad(at);
        Ok(())
    }

    /// Near each other on foot, not only across the river.
    fn are_side_by_side(&mut self, a: usize, b: usize) -> bool {
        let (here, there) = (self.squad_center(a), self.squad_center(b));
        if !here.within(there, MERGE_REACH) {
            return false;
        }
        let (Some(from), Some(to)) = (
            self.walk().tile_of(self.nearest_member(a, there)),
            self.walk().tile_of(self.nearest_member(b, here)),
        ) else {
            return false;
        };
        let field = self.field(FieldKey::Tile(from));
        self.way_within(&field, to, LONGEST_WAY) <= LONGEST_WAY
    }

    /// Whoever was after the dissolved squad follows its men.
    fn redirect_foes(&mut self, old: i32, new: i32) {
        for squad in &mut self.squads {
            for foe in [&mut squad.goal, &mut squad.foe].into_iter().flatten() {
                if *foe == Foe::Squad(old) {
                    *foe = Foe::Squad(new);
                }
            }
        }
    }

    // ---- One step ----

    pub(crate) fn step_refill(&mut self) {
        for at in 0..self.squads.len() {
            let squad = &self.squads[at];
            let kind = squad.kind;
            let Some(mut refill) = squad.refill.clone() else {
                continue;
            };
            let is_full = self.members(squad.id).len() as i32 >= kind.data().figures;
            // Men may have joined who are not filled up.
            let places = if is_full || !stays(squad) || self.has_hired_men(squad.id) {
                Vec::new()
            } else {
                self.places_to_join(at)
            };
            if places.is_empty() {
                self.squads[at].refill = None;
                continue;
            }
            refill.waits_for = if self.is_in_battle(at) {
                Reason::SquadBusy
            } else {
                self.check_next_man(at).err().unwrap_or(Reason::Ok)
            };
            if refill.waits_for != Reason::SquadBusy {
                refill.ticks = (refill.ticks + 1).min(kind.refill_ticks());
            }
            let is_ready = refill.waits_for == Reason::Ok && refill.ticks == kind.refill_ticks();
            if is_ready && self.join(at, &places) {
                refill.ticks = 0;
            }
            let is_full = self.members(self.squads[at].id).len() as i32 >= kind.data().figures;
            self.squads[at].refill = (!is_full).then_some(refill);
        }
    }

    /// Are there goods and a resident for one more man?
    fn check_next_man(&self, at: usize) -> Result<(), Reason> {
        let squad = &self.squads[at];
        let present = self.members(squad.id).len() as i32;
        if !self.can_pay(squad.owner, &squad.kind.price_of_next_man(present)) {
            return Err(Reason::NotEnoughGoods);
        }
        if self.recruits(squad.owner) < 1 {
            return Err(Reason::NotEnoughResidents);
        }
        Ok(())
    }

    /// Tiles at the nearest castle or barracks where new men come out, best first.
    /// Empty if the squad is not near one.
    fn places_to_join(&mut self, at: usize) -> Vec<usize> {
        self.look_as(at);
        let center = self.squad_center(at);
        let owner = self.squads[at].owner;
        let home = (0..self.buildings.len())
            .filter(|&home| {
                let building = &self.buildings[home];
                building.owner == owner
                    && matches!(building.kind, Kind::Castle | Kind::Barracks)
                    && building.is_finished()
                    && building.nearest_point(center).within(center, HOME_REACH)
            })
            .min_by_key(|&home| self.buildings[home].nearest_point(center).dist2(center));
        let (Some(home), Some(here)) = (home, self.walk().tile_of(self.squads[at].anchor)) else {
            return Vec::new();
        };
        let ways = self.field(FieldKey::Tile(here));
        let door = self.door(home);
        let building = &self.buildings[home];
        let mut places: Vec<usize> = self
            .map
            .around(building.x, building.y, building.kind.data().size, 2)
            .filter_map(|(x, y)| self.walk().index(x, y))
            .filter(|&tile| {
                self.walk()[tile] > 0 && self.way_within(&ways, tile, LONGEST_WAY) <= LONGEST_WAY
            })
            .collect();
        places.sort_by_key(|&tile| (self.walk().center(tile).dist2(door), tile));
        places
    }

    /// A resident takes up arms and walks to his squad. False if there is no room for him.
    fn join(&mut self, at: usize, places: &[usize]) -> bool {
        const CORNER: i32 = UNIT / 4;
        let crowd = Crowd::new(self.map.size, &self.soldiers);
        let place = places
            .iter()
            .flat_map(|&tile| {
                let center = self.walk().center(tile);
                [(-1, -1), (1, -1), (-1, 1), (1, 1)]
                    .map(|(x, y)| Point::new(center.x + x * CORNER, center.y + y * CORNER))
            })
            .find(|&pos| crowd.has_room(&self.soldiers, pos, None, |_| true));
        let Some(pos) = place else {
            return false;
        };
        let Squad {
            id,
            owner,
            kind,
            facing,
            ..
        } = self.squads[at];
        let members = self.members(id);
        self.call_to_arms(owner, 1);
        self.pay(owner, &kind.price_of_next_man(members.len() as i32));
        let soldier = Soldier {
            id: self.new_id(),
            squad: id,
            owner,
            kind,
            pos,
            heading: facing,
            hp: kind.data().hp,
            activity: Activity::Stand,
            slot: members.len(),
            cooldown: 0,
            blocked: 0,
        };
        self.arm(owner, soldier.id);
        self.soldiers.insert(members.end, soldier);
        self.assign_slots(at);
        true
    }
}

/// Squads with these orders stand at their place.
pub(crate) fn stays(squad: &Squad) -> bool {
    matches!(squad.order, Order::Idle | Order::Hold)
}

impl Troop {
    /// Time for one more man, as long as his share of the training.
    pub fn refill_ticks(self) -> i32 {
        self.data().train_ticks / self.data().figures
    }

    pub fn price_of_missing_men(self, present: i32) -> Goods {
        let data = self.data();
        data.cost.map(|cost| cost - cost * present / data.figures)
    }

    /// The shares of all men together are exactly the price of the squad.
    pub fn price_of_next_man(self, present: i32) -> Goods {
        let data = self.data();
        data.cost
            .map(|cost| cost * (present + 1) / data.figures - cost * present / data.figures)
    }
}
