//! What the art of war brings to the field: the order of march, the charge with couched lances
//! and spears set against riders. `docs/research/Task_18-research.md`, section 5.3.

use crate::combat::CLOSE_IN;
use crate::data::{Formation, Order, SECOND, Troop};
use crate::math::{Point, TURN, UNIT, heading};
use crate::movement::Crowd;
use crate::path::{self, FAR, STEP};
use crate::research::Advance;
use crate::sim::{Foe, Sim, Squad};
use crate::store::{Damaged, Reader, Stored, stored};

/// On a common march nobody goes slower than this part of his own pace.
const LEAST_PACE: i32 = 5;
/// Way of a squad before its charge can break through.
pub const RUN_UP: i32 = 4 * UNIT;
/// How long a charge breaks through.
pub const CHARGE_TICKS: i32 = 3 * SECOND;
/// Within this distance of men on foot a charge begins, and before set spears riders slow down.
const LANCE_LENGTH: i32 = 3 * UNIT / 2;
/// Riders before set spears go at this part of their pace.
const BEFORE_SPEARS: i32 = 5;

/// A squad of riders on its run-up or in the middle of its charge.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Charge {
    pub squad: i32,
    /// The squad it was sent against.
    pub goal: i32,
    /// How far it has come, at most `RUN_UP`.
    pub way: i32,
    /// First step without the charge, 0 on the run-up.
    pub until: i32,
}

stored!(Charge {
    squad,
    goal,
    way,
    until
});

/// Set spears and common marches follow from the squads, only charges are remembered.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct FieldCraft {
    /// By squad.
    pub charges: Vec<Charge>,
}

stored!(FieldCraft { charges });

impl FieldCraft {
    /// Begins the block, which no other part of the research begins with.
    const BLOCK: i32 = -3;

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
        let craft = Self::read(input)?;
        // There is only one way to write nothing.
        (craft != Self::default()).then_some(craft).ok_or(Damaged)
    }
}

/// Whether two points lie on the same side of a third one.
fn is_towards(from: Point, one: Point, other: Point) -> bool {
    let way = |to: Point| (i64::from(to.x - from.x), i64::from(to.y - from.y));
    let ((ax, ay), (bx, by)) = (way(one), way(other));
    ax * bx + ay * by > 0
}

impl Sim {
    /// Pace of the middle of a squad so that everybody with the same order arrives with the last
    /// of them. None without the order of march.
    pub(crate) fn common_pace(&mut self, squad: usize, at: Point) -> Option<i32> {
        let me = &self.squads[squad];
        if !self.has(me.owner, Advance::MarchOrder) {
            return None;
        }
        let (own, order) = (self.free_pace(squad), me.order);
        let partners: Vec<usize> = (0..self.squads.len())
            .filter(|&other| {
                let partner = &self.squads[other];
                other != squad
                    && self.marches_with(me, partner)
                    && !partner.is_engaged
                    && !partner.flees
            })
            .collect();
        let left = self.way_left(squad);
        let mut pace = own;
        if left != FAR && (left > 0 || order == Order::Move) {
            for other in partners {
                let theirs = self.way_left(other);
                if theirs == FAR || theirs == 0 {
                    continue;
                }
                // As much of the own way in the same time as the partner needs for his.
                let same_time = u64::from(left) * self.free_pace(other) as u64 / u64::from(theirs);
                pace = pace.min(i32::try_from(same_time).unwrap_or(i32::MAX));
            }
        }
        let pace = pace.max(own / LEAST_PACE);
        Some(self.walk().speed_at(pace, at))
    }

    /// What is left of the way of a squad to its own goal. An attack is there as soon as the
    /// fight begins, from then on everybody goes on his own.
    fn way_left(&mut self, squad: usize) -> u32 {
        let state: &Squad = &self.squads[squad];
        let (key, tile) = (self.way_key(state), self.walk().tile_of(state.anchor));
        let (Some(key), Some(tile)) = (key, tile) else {
            return FAR;
        };
        let reach = match state.order {
            Order::Attack if state.kind.data().shoots => self.range_of(squad),
            Order::Attack => CLOSE_IN,
            _ => 0,
        };
        let field = self.field(key);
        match self.way(&field, tile) {
            FAR => FAR,
            way => way.saturating_sub(reach as u32 * STEP / UNIT as u32),
        }
    }

    // ---- Charge ----

    fn charge(&self, squad: i32) -> Option<&Charge> {
        let charges = &self.research.as_ref()?.craft.charges;
        let at = charges.binary_search_by_key(&squad, |charge| charge.squad);
        at.ok().map(|at| &charges[at])
    }

    /// The squad that riders in the middle of a charge go for.
    pub(crate) fn charges_at(&self, squad: i32) -> Option<i32> {
        self.charge(squad)
            .filter(|charge| charge.until > 0)
            .map(|charge| charge.goal)
    }

    /// Whom a squad could charge at, if it had room for a run-up.
    fn charge_goal(&self, squad: &Squad) -> Option<i32> {
        let is_ready = squad.kind == Troop::MountedKnight
            && squad.formation == Formation::Wedge
            && squad.order == Order::Attack
            && !squad.flees
            && squad.foe.is_none_or(|foe| squad.goal == Some(foe))
            && self.has(squad.owner, Advance::LanceCharge);
        match squad.goal {
            Some(Foe::Squad(goal)) if is_ready => Some(goal),
            _ => None,
        }
    }

    /// Begins run-ups and charges, and ends those that are over.
    pub(crate) fn step_charges(&mut self, crowd: &Crowd) {
        if !(0..2).any(|player| self.has(player, Advance::LanceCharge)) {
            return;
        }
        let mut charges = Vec::new();
        for (at, squad) in self.squads.iter().enumerate() {
            let Some(goal) = self.charge_goal(squad) else {
                continue;
            };
            let mut charge = match self.charge(squad.id) {
                Some(&charge) if charge.goal == goal => charge,
                _ if self.has_just_fought(at) => continue,
                _ => Charge {
                    squad: squad.id,
                    goal,
                    way: 0,
                    until: 0,
                },
            };
            if charge.until > 0 && charge.until <= self.tick {
                continue;
            }
            if charge.until == 0 && charge.way == RUN_UP && self.meets_foot(at, goal, crowd) {
                charge.until = self.tick + CHARGE_TICKS;
            }
            charges.push(charge);
        }
        charges.sort_unstable_by_key(|charge| charge.squad);
        if let Some(research) = &mut self.research {
            research.craft.charges = charges;
        }
    }

    /// Whether men on foot stand between the riders and the squad they are after.
    fn meets_foot(&self, at: usize, goal: i32, crowd: &Crowd) -> bool {
        let Some(place) = self.squad_index(goal).map(|goal| self.squad_center(goal)) else {
            return false;
        };
        let owner = self.squads[at].owner;
        self.members(self.squads[at].id).any(|rider| {
            let pos = self.soldiers[rider].pos;
            let before = crowd.find(pos, LANCE_LENGTH, |other| {
                let man = &self.soldiers[other];
                man.owner != owner
                    && man.hp > 0
                    && man.squad != goal
                    && man.kind != Troop::MountedKnight
                    && man.pos.within(pos, LANCE_LENGTH)
                    && is_towards(pos, place, man.pos)
            });
            before.is_some()
        })
    }

    /// The middle of a squad has come this far.
    pub(crate) fn run_up(&mut self, squad: i32, way: i32) {
        self.change_charge(squad, |charge| {
            charge.way = (charge.way + way).min(RUN_UP);
            true
        });
    }

    /// Whoever strikes on his run-up has none any more.
    pub(crate) fn end_run_up(&mut self, squad: i32) {
        self.change_charge(squad, |charge| charge.until > 0);
    }

    fn end_charge(&mut self, squad: i32) {
        self.change_charge(squad, |_| false);
    }

    /// Changes a charge and drops it if the change says no.
    fn change_charge(&mut self, squad: i32, change: impl FnOnce(&mut Charge) -> bool) {
        if let Some(research) = &mut self.research {
            let charges = &mut research.craft.charges;
            if let Ok(at) = charges.binary_search_by_key(&squad, |charge| charge.squad)
                && !change(&mut charges[at])
            {
                charges.remove(at);
            }
        }
    }

    /// Squads that are gone charge no more.
    pub(crate) fn forget_charges(&mut self) {
        if let Some(research) = &mut self.research {
            let squads = &self.squads;
            let is_there = |charge: &Charge| squads.iter().any(|squad| squad.id == charge.squad);
            research.craft.charges.retain(is_there);
        }
    }

    /// A rider in a charge changes places with a man on foot before him, after a moment. True if
    /// this was his step. A shield wall holds, and so do set spears.
    pub(crate) fn rides_through(&mut self, at: usize, next: Point, crowd: &mut Crowd) -> bool {
        let rider = &self.soldiers[at];
        let (squad, owner, pos) = (rider.squad, rider.owner, rider.pos);
        if self.charges_at(squad).is_none()
            || self.walls.is_up(rider.id)
            || !path::can_step(self.walk(), pos, next)
        {
            return false;
        }
        let Some(other) = self.in_the_way(at, next, crowd) else {
            return false;
        };
        let man = &self.soldiers[other];
        if man.owner == owner || man.kind == Troop::MountedKnight || self.walls.is_up(man.id) {
            return false;
        }
        let holds = self.squad_index(man.squad).is_some_and(|squad| {
            self.squads[squad].formation == Formation::ShieldWall || self.has_set_spears(squad)
        });
        if holds {
            self.end_charge(squad);
            return false;
        }
        let place = man.pos;
        if !path::can_stand(self.walk(), pos)
            || !path::can_stand(self.walk(), place)
            || !path::walkable_line(self.walk(), pos, place)
            || self.ladder_between(owner, pos, place).is_some()
        {
            return false;
        }
        if self.soldiers[at].blocked == 0 {
            self.soldiers[at].blocked = 1;
            return true;
        }
        self.trade_places(at, other, crowd);
        self.soldiers[at].heading = heading(place.x - pos.x, place.y - pos.y);
        self.soldiers[at].blocked = 0;
        true
    }

    // ---- Set spears ----

    /// Spearmen who hold their ground plant their spears.
    pub(crate) fn has_set_spears(&self, at: usize) -> bool {
        let squad = &self.squads[at];
        squad.kind == Troop::Spearman
            && squad.order == Order::Hold
            && !squad.flees
            && self.has(squad.owner, Advance::SpearWall)
            && !self.is_on_top(at)
    }

    /// Pace of a man on his way to a point. Riders before set spears are slow, and their charge
    /// ends there. From behind and on the way back nothing holds them.
    pub(crate) fn pace_before_spears(
        &mut self,
        at: usize,
        goal: Point,
        speed: i32,
        crowd: &Crowd,
    ) -> i32 {
        let rider = &self.soldiers[at];
        let (squad, owner, pos) = (rider.squad, rider.owner, rider.pos);
        if rider.kind != Troop::MountedKnight
            || !self.has(1 - owner, Advance::SpearWall)
            || self.is_truce()
        {
            return speed;
        }
        let spear = crowd.find(pos, LANCE_LENGTH, |other| {
            let man = &self.soldiers[other];
            man.owner != owner
                && man.kind == Troop::Spearman
                && man.hp > 0
                && man.pos.within(pos, LANCE_LENGTH)
                && is_towards(pos, goal, man.pos)
                && self.squad_index(man.squad).is_some_and(|squad| {
                    let behind = man.pos.offset(self.squads[squad].facing + TURN / 2, UNIT);
                    self.has_set_spears(squad) && !is_towards(man.pos, behind, pos)
                })
        });
        if spear.is_none() {
            return speed;
        }
        self.end_charge(squad);
        (speed / BEFORE_SPEARS).max(1)
    }

    // ---- For saves and the display ----

    pub(crate) fn is_field_craft_sound(&self, craft: &FieldCraft) -> bool {
        craft.charges.is_sorted_by(|a, b| a.squad < b.squad)
            && craft.charges.iter().all(|charge| {
                let is_rider = self.squad(charge.squad).is_some_and(|squad| {
                    squad.kind == Troop::MountedKnight
                        && self.has(squad.owner, Advance::LanceCharge)
                });
                let latest = i64::from(self.tick) + i64::from(CHARGE_TICKS);
                let is_charge = charge.way == RUN_UP
                    && charge.until > self.tick
                    && i64::from(charge.until) <= latest;
                is_rider
                    && charge.goal > 0
                    && (0..=RUN_UP).contains(&charge.way)
                    && (charge.until == 0 || is_charge)
            })
    }

    /// For the display, `FIELD_CRAFT` in `docs/architecture.md`: squad, state and value. 1 are
    /// set spears, 2 a run-up of player 0 with the way that is missing, 3 a charge with the
    /// steps that are left. Empty without research.
    pub fn field_craft_words(&self) -> Vec<i32> {
        let mut out = Vec::new();
        for (at, squad) in self.squads.iter().enumerate() {
            if self.has_set_spears(at) {
                out.extend([squad.id, 1, 0]);
            }
            match self.charge(squad.id) {
                Some(charge) if charge.until > 0 => {
                    out.extend([squad.id, 3, charge.until - self.tick]);
                }
                Some(charge) if squad.owner == 0 => {
                    out.extend([squad.id, 2, RUN_UP - charge.way]);
                }
                _ => {}
            }
        }
        out
    }
}
