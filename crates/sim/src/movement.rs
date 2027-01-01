//! Formations and steps of soldiers. Two soldiers never stand closer than `BODY`.

use crate::data::{Activity, BODY, ELBOW_ROOM, Formation, Order, Troop};
use crate::field::{Field, FieldKey, SharedField};
use crate::math::{Point, TURN, UNIT, heading, turn_between};
use crate::path::{self, FAR, STEP};
use crate::siege::{BEES_REACH, CARRY_SPEED};
use crate::sim::{Sim, Soldier, Squad};
use std::ops::Range;

/// Side length of a cell, at least `BODY`.
const CELL: i32 = UNIT / 2;
const NOBODY: u16 = u16::MAX;

/// Finds soldiers around a point quickly. Rebuilt every step.
pub struct Crowd {
    /// Cells per side of the land.
    cells: i32,
    first: Vec<u16>,
    next: Vec<u16>,
}

impl Crowd {
    /// `land` is the side of the map in tiles.
    pub fn new(land: i32, soldiers: &[Soldier]) -> Self {
        let cells = land * UNIT / CELL;
        let mut crowd = Self {
            cells,
            first: vec![NOBODY; (cells * cells) as usize],
            next: vec![NOBODY; soldiers.len()],
        };
        for (at, soldier) in soldiers.iter().enumerate() {
            crowd.insert(at, soldier.pos);
        }
        crowd
    }

    fn cell(&self, point: Point) -> usize {
        let at = |value: i32| (value / CELL).clamp(0, self.cells - 1);
        (at(point.y) * self.cells + at(point.x)) as usize
    }

    pub(crate) fn insert(&mut self, at: usize, pos: Point) {
        let cell = self.cell(pos);
        self.next[at] = self.first[cell];
        self.first[cell] = at as u16;
    }

    pub(crate) fn remove(&mut self, at: usize, pos: Point) {
        let cell = self.cell(pos);
        if usize::from(self.first[cell]) == at {
            self.first[cell] = self.next[at];
            return;
        }
        let mut before = usize::from(self.first[cell]);
        while usize::from(self.next[before]) != at {
            before = usize::from(self.next[before]);
        }
        self.next[before] = self.next[at];
    }

    /// Is there room for a soldier, not counting `except`?
    pub(crate) fn has_room(
        &self,
        soldiers: &[Soldier],
        pos: Point,
        except: Option<usize>,
        is_level: impl Fn(&Soldier) -> bool,
    ) -> bool {
        self.find(pos, BODY, |other| {
            let soldier = &soldiers[other];
            Some(other) != except
                && soldier.hp > 0
                && soldier.pos.dist2(pos) < i64::from(BODY * BODY)
                && is_level(soldier)
        })
        .is_none()
    }

    /// First soldier around a point who matches. Sees at least as far as `reach`.
    pub(crate) fn find(
        &self,
        pos: Point,
        reach: i32,
        mut matches: impl FnMut(usize) -> bool,
    ) -> Option<usize> {
        let cells = |value: i32| {
            let at = |value: i32| (value / CELL).clamp(0, self.cells - 1);
            at(value - reach)..=at(value + reach)
        };
        for y in cells(pos.y) {
            for x in cells(pos.x) {
                let mut at = self.first[(y * self.cells + x) as usize];
                while at != NOBODY {
                    let other = usize::from(at);
                    if matches(other) {
                        return Some(other);
                    }
                    at = self.next[other];
                }
            }
        }
        None
    }
}

/// Place of a soldier relative to the middle of the squad: to the right and to the rear.
fn slot_offset(formation: Formation, count: usize, slot: usize) -> (i32, i32) {
    let (slot, count) = (slot as i32, count as i32);
    match formation {
        Formation::Line | Formation::ShieldWall => {
            let (side, depth) = if formation == Formation::Line {
                (340, 380)
            } else {
                (220, 260)
            };
            let width = (count + 1) / 2;
            let (row, column) = (slot / width, slot % width);
            let in_row = if row == 0 { width } else { count - width };
            (
                (2 * column - (in_row - 1)) * side / 2,
                row * depth - depth / 2,
            )
        }
        Formation::Wedge => {
            let mut row = 0;
            let mut before = 0;
            while before + row < slot {
                before += row + 1;
                row += 1;
            }
            let column = slot - before;
            ((2 * column - row) * 340 / 2, row * 320 - 480)
        }
    }
}

impl Sim {
    /// Living soldiers of a squad. They always lie side by side in the list.
    pub(crate) fn members(&self, squad: i32) -> Range<usize> {
        let start = self.soldiers.partition_point(|s| s.squad < squad);
        let end = self.soldiers.partition_point(|s| s.squad <= squad);
        start..end
    }

    pub(crate) fn slot_point(&self, squad: usize, count: usize, slot: usize) -> Point {
        if let Some(place) = self.crown_slot(squad, slot) {
            return place;
        }
        let squad = &self.squads[squad];
        let (right, back) = slot_offset(squad.formation, count, slot);
        // Horses need more room.
        let spacing = squad.kind.data().spacing;
        let (right, back) = (right * spacing / 100, back * spacing / 100);
        squad
            .anchor
            .offset(squad.facing + TURN / 4, right)
            .offset(squad.facing + TURN / 2, back)
    }

    /// Gives every soldier the nearest free place, so that few of them have to cross.
    pub(crate) fn assign_slots(&mut self, squad: usize) {
        let members = self.members(self.squads[squad].id);
        let count = members.len();
        let mut open: Vec<usize> = members.collect();
        for slot in 0..count {
            let place = self.slot_point(squad, count, slot);
            let nearest = (0..open.len())
                .min_by_key(|&at| self.soldiers[open[at]].pos.dist2(place))
                .unwrap_or(0);
            let soldier = open.swap_remove(nearest);
            self.soldiers[soldier].slot = slot;
        }
    }

    /// Turns the squad, at once if it has to turn around.
    pub(crate) fn face(&mut self, squad: usize, goal: i32) {
        const TURN_STEP: i32 = 24;
        let turn = turn_between(self.squads[squad].facing, goal);
        if turn.abs() > TURN / 4 {
            self.squads[squad].facing = goal;
            self.assign_slots(squad);
        } else {
            let facing = self.squads[squad].facing + turn.clamp(-TURN_STEP, TURN_STEP);
            self.squads[squad].facing = facing.rem_euclid(TURN);
        }
    }

    /// Point a few tiles ahead on the way to the source of the field.
    pub(crate) fn way_ahead(&self, field: &SharedField, from: Point) -> Point {
        const LOOK_AHEAD: usize = 5;
        let Some(mut tile) = self.walk().tile_of(from) else {
            return from;
        };
        let mut ahead = from;
        for step in 0..LOOK_AHEAD {
            let Some(next) = self.next_tile(field, tile) else {
                break;
            };
            let center = self.walk().center(next);
            if step > 0 && !path::walkable_line(self.walk(), from, center) {
                break;
            }
            ahead = center;
            tile = next;
        }
        ahead
    }

    /// Whether the way of the field is at least a tenth faster than straight on. Close to the
    /// end always straight on, because a field only knows whole tiles.
    fn saves_time(&self, field: &SharedField, from: Point, end: Point) -> bool {
        const CLOSE: i32 = 4 * UNIT;
        if from.within(end, CLOSE) {
            return false;
        }
        let straight = path::straight_cost(self.walk(), from, end);
        self.walk()
            .tile_of(from)
            .is_some_and(|tile| u64::from(self.way(field, tile)) * 10 < u64::from(straight) * 9)
    }

    /// Moves the middle of the squad towards the source of the field. True if it arrived.
    pub(crate) fn march(&mut self, squad: usize, key: FieldKey, end: Option<Point>) -> bool {
        const LAG: i32 = 3 * UNIT / 2;
        const PATIENCE: i32 = 30;
        let anchor = self.squads[squad].anchor;
        if end == Some(anchor) {
            return true;
        }
        let members = self.members(self.squads[squad].id);
        let count = members.len().max(1) as i32;
        let lag = members
            .map(|at| self.soldiers[at].pos.dist(anchor))
            .sum::<i32>()
            / count;
        let state = &mut self.squads[squad];
        if lag > LAG && state.waited < PATIENCE {
            state.waited += 1;
            return false;
        }
        if lag <= LAG {
            state.waited = 0;
        }

        let field = self.field(key);
        let goal = match end {
            Some(end)
                if path::walkable_line(self.walk(), anchor, end)
                    && !self.saves_time(&field, anchor, end) =>
            {
                end
            }
            _ => self.way_ahead(&field, anchor),
        };
        if goal == anchor {
            // No way or already in front of the building.
            return true;
        }
        let speed = self.pace_together(squad, anchor, &field);
        let next = anchor.towards(goal, speed);
        self.squads[squad].anchor = next;
        self.run_up(self.squads[squad].id, anchor.dist(next));
        self.face(squad, heading(goal.x - anchor.x, goal.y - anchor.y));
        end == Some(next)
    }

    /// Speed of a squad on the ground at a point.
    fn pace(&self, squad: usize, at: Point) -> i32 {
        self.walk().speed_at(self.free_pace(squad), at)
    }

    /// Speed of a squad where nothing slows it down.
    pub(crate) fn free_pace(&self, squad: usize) -> i32 {
        let squad = &self.squads[squad];
        let mut speed = squad.kind.data().speed * squad.formation.data().speed / 100;
        if self.carries(squad.id) {
            speed = speed.min(CARRY_SPEED);
        }
        speed
    }

    /// Whether two squads were sent to the same place at the same time.
    pub(crate) fn marches_with(&self, me: &Squad, partner: &Squad) -> bool {
        const SAME_ORDER_TICKS: i32 = 3;
        const SAME_PLACE: i32 = 16 * UNIT;
        partner.owner == me.owner
            && partner.order == me.order
            && partner.goal == me.goal
            && partner.foe == me.foe
            && (partner.ordered - me.ordered).abs() <= SAME_ORDER_TICKS
            && partner.target.within(me.target, SAME_PLACE)
    }

    /// Squads sent to the same place at the same time go as fast as the slowest of them,
    /// and whoever is far ahead lets the others catch up.
    fn pace_together(&mut self, squad: usize, at: Point, field: &SharedField) -> i32 {
        const AHEAD: u32 = 2 * STEP;
        const TOO_FAR_BEHIND: u32 = 15 * STEP;
        const WAITING_PERCENT: i32 = 50;
        let own = self.pace(squad, at);
        let me = &self.squads[squad];
        if !matches!(me.order, Order::Move | Order::Attack) {
            return own;
        }
        if let Some(pace) = self.common_pace(squad, at) {
            return pace;
        }
        let me = &self.squads[squad];
        let left = self
            .walk()
            .tile_of(at)
            .map_or(FAR, |tile| self.way(field, tile));
        let farthest = left.saturating_add(TOO_FAR_BEHIND - 1);
        let is_behind = |partner: &Squad| {
            let tile = self.walk().tile_of(partner.anchor)?;
            let behind = self.way_within(field, tile, farthest);
            (left..=farthest).contains(&behind).then_some(behind)
        };
        let mut speed = own;
        let mut is_ahead = false;
        for (other, partner) in self.squads.iter().enumerate() {
            let marches_along = other != squad && self.marches_with(me, partner);
            if marches_along
                && left != FAR
                && let Some(behind) = is_behind(partner)
            {
                speed = speed.min(self.pace(other, at));
                is_ahead |= behind > left + AHEAD;
            }
        }
        if is_ahead {
            speed * WAITING_PERCENT / 100
        } else {
            speed
        }
    }

    /// Brings every soldier of a squad to his place in the formation.
    pub(crate) fn keep_formation(&mut self, squad: usize, key: FieldKey, crowd: &mut Crowd) {
        for at in self.members(self.squads[squad].id) {
            self.step_to_slot(squad, at, key, crowd);
        }
    }

    pub(crate) fn step_to_slot(
        &mut self,
        squad: usize,
        at: usize,
        key: FieldKey,
        crowd: &mut Crowd,
    ) {
        /// Near enough to the own place to stand still.
        const LOOSE: i32 = 60;
        /// A soldier who cannot get through accepts this distance.
        const CROWDED: i32 = UNIT;
        /// Beyond this distance he has lost his squad.
        const STRAY: i32 = 2 * UNIT;
        /// In a squad at rest nobody looks for a way to his place for longer than this.
        const GIVES_UP: i32 = 100;
        if self.dodges_bees(squad, at, crowd) {
            return;
        }
        let count = self.members(self.squads[squad].id).len();
        let state = &self.squads[squad];
        let (anchor, facing) = (state.anchor, state.facing);
        let soldier = &self.soldiers[at];
        let pos = soldier.pos;
        let slot = self.slot_point(squad, count, soldier.slot);
        let gap = pos.dist(slot);
        // Two squads can have their places on the same spot. Then not everybody gets his own,
        // and men who push each other away for it would never come to rest.
        let settles = gap <= STRAY
            && state.foe.is_none()
            && anchor == state.target
            && matches!(state.order, Order::Idle | Order::Hold);
        let gives_up =
            (soldier.blocked > 20 && gap <= CROWDED) || (settles && soldier.blocked > GIVES_UP);
        // At the foot of a ladder everybody waits for his turn, however long it takes.
        let waits_for_ladder = self.walls.craft.shown[soldier.owner]
            && self.walk().is_crown_at(slot)
            && !self.walls.is_up(soldier.id);
        if gap <= LOOSE || (gives_up && !waits_for_ladder) {
            let soldier = &mut self.soldiers[at];
            soldier.heading = facing;
            soldier.activity = Activity::Stand;
            return;
        }
        let goal = if path::walkable_line(self.walk(), pos, slot) {
            slot
        } else if path::walkable_line(self.walk(), pos, anchor) {
            anchor
        } else {
            let field = self.field(key);
            self.way_ahead(&field, pos)
        };
        // Those who lag behind hurry.
        let hurry = if gap > UNIT / 4 { 125 } else { 100 };
        // On a way the whole squad is as fast as its middle, not only the men who find room on it.
        let ground = if self.walk().is_way(anchor) {
            anchor
        } else {
            pos
        };
        let speed = self.pace(squad, ground) * hurry / 100;
        let before = self.soldiers[at].blocked;
        let has_moved = self.step_around(at, goal, speed, !settles, crowd);
        let soldier = &mut self.soldiers[at];
        if has_moved && soldier.blocked > before && (gap > STRAY || settles) {
            // At the edge of a tile the next step ahead may lead straight back. So for a straggler
            // a side step weighs more than a step ahead, or he would never count as stuck. The
            // same holds for a man at rest who steps to and fro before his place.
            soldier.blocked += 1;
        }
    }

    /// A step in a fight: with elbow room to the comrades if possible, otherwise close by them.
    pub(crate) fn step_fighter(&mut self, at: usize, goal: Point, speed: i32, crowd: &mut Crowd) {
        const DETOURS: [i32; 7] = [0, 80, -80, 160, -160, 250, -250];
        let soldier = &self.soldiers[at];
        let (pos, side) = (soldier.pos, 1 - 2 * (soldier.id % 2));
        let length = self
            .pace_before_spears(at, goal, speed, crowd)
            .min(pos.dist(goal));
        let direct = heading(goal.x - pos.x, goal.y - pos.y);
        let next = DETOURS
            .into_iter()
            .map(|detour| match detour {
                0 => pos.towards(goal, length),
                _ => pos.offset(direct + detour * side, length),
            })
            .find(|&next| {
                next != pos
                    && path::can_step(self.walk(), pos, next)
                    && self.has_room(crowd, at, next)
                    && self.crowding_comrade(at, next, crowd).is_none()
            });
        match next {
            Some(next) => {
                self.put(at, next, crowd);
                let soldier = &mut self.soldiers[at];
                soldier.heading = direct;
                soldier.activity = Activity::Walk;
                soldier.blocked = 0;
            }
            None => {
                self.step_soldier(at, goal, speed, crowd);
            }
        }
    }

    /// A living comrade closer to a point than the elbow room of a soldier.
    fn crowding_comrade(&self, at: usize, pos: Point, crowd: &Crowd) -> Option<usize> {
        let owner = self.soldiers[at].owner;
        crowd.find(pos, ELBOW_ROOM, |other| {
            let soldier = &self.soldiers[other];
            other != at
                && soldier.owner == owner
                && soldier.hp > 0
                && soldier.pos.dist2(pos) < i64::from(ELBOW_ROOM * ELBOW_ROOM)
        })
    }

    /// Between two strokes a soldier steps away from the throng, but stays in reach of the foe.
    pub(crate) fn make_elbow_room(&mut self, at: usize, foe: Point, crowd: &mut Crowd) {
        const SHUFFLE: i32 = 40;
        let pos = self.soldiers[at].pos;
        let mut push = (0, 0);
        crowd.find(pos, ELBOW_ROOM, |other| {
            let from = self.soldiers[other].pos;
            let distance = from.dist(pos);
            if other != at && self.soldiers[other].hp > 0 && distance < ELBOW_ROOM {
                let weight = ELBOW_ROOM - distance;
                push.0 += (pos.x - from.x) * weight / BODY;
                push.1 += (pos.y - from.y) * weight / BODY;
            }
            false
        });
        if push.0.abs() + push.1.abs() < SHUFFLE {
            return;
        }
        let away = heading(push.0, push.1);
        let reach = self.soldiers[at].kind.data().range;
        let next = [0, 128, -128, 256, -256]
            .into_iter()
            .map(|turn| pos.offset(away + turn, SHUFFLE))
            .find(|&next| {
                next.within(foe, reach)
                    && path::can_step(self.walk(), pos, next)
                    && self.has_room(crowd, at, next)
            });
        if let Some(next) = next {
            self.put(at, next, crowd);
        }
    }

    /// A small step to a point, if there is room.
    pub(crate) fn back_off(&mut self, at: usize, goal: Point, crowd: &mut Crowd) {
        const SHUFFLE: i32 = 60;
        let next = self.soldiers[at].pos.towards(goal, SHUFFLE);
        let is_way = path::can_step(self.walk(), self.soldiers[at].pos, next);
        if is_way && self.has_room(crowd, at, next) {
            self.put(at, next, crowd);
        }
    }

    fn put(&mut self, at: usize, pos: Point, crowd: &mut Crowd) {
        crowd.remove(at, self.soldiers[at].pos);
        crowd.insert(at, pos);
        self.take_ladder(at, pos);
        self.climb(at, pos);
        self.soldiers[at].pos = pos;
    }

    /// Room for a man on the ground or on the crown he would stand on. In a gate one side walks
    /// below while the other one stands above.
    fn has_room(&self, crowd: &Crowd, at: usize, next: Point) -> bool {
        if self.walls.pieces.is_empty() {
            return crowd.has_room(&self.soldiers, next, Some(at), |_| true);
        }
        if self.strays_up(at, next) || self.is_ladder_taken(at, next) {
            return false;
        }
        let is_up = self.is_up_at(at, next);
        crowd.has_room(&self.soldiers, next, Some(at), |other| {
            self.walls.is_up(other.id) == is_up
        })
    }

    /// Out of a swarm, on the same level. Whoever belongs into one waits beside it. True if
    /// bees keep the man from everything else. A squad on the march hurries on.
    pub(crate) fn dodges_bees(&mut self, squad: usize, at: usize, crowd: &mut Crowd) -> bool {
        const AWAY: [i32; 7] = [0, 128, -128, 256, -256, 384, -384];
        const PACE: i32 = 80;
        let Squad { anchor, target, .. } = self.squads[squad];
        let marches =
            anchor != target && matches!(self.squads[squad].order, Order::Move | Order::Retreat);
        if marches || !self.is_stung(squad, at) {
            return false;
        }
        let pos = self.soldiers[at].pos;
        self.soldiers[at].activity = Activity::Stand;
        let Some(swarm) = self.swarm_around(pos) else {
            return true;
        };
        let is_up = self.walls.is_up(self.soldiers[at].id);
        let away = heading(pos.x - swarm.x, pos.y - swarm.y);
        let next = AWAY
            .into_iter()
            .map(|turn| pos.offset(away + turn, PACE))
            .find(|&next| {
                path::can_step(self.walk(), pos, next)
                    && self.walk().is_crown_at(next) == self.walk().is_crown_at(pos)
                    && self.is_up_at(at, next) == is_up
                    && self.has_room(crowd, at, next)
            });
        if let Some(next) = next {
            debug_assert!(next.within(pos, BEES_REACH));
            self.put(at, next, crowd);
            self.soldiers[at].heading = away;
            self.soldiers[at].activity = Activity::Walk;
        }
        true
    }

    /// One step out of burning ground, to the nearest place that is free. The ground under him
    /// is closed for everybody else, so the usual steps do not lead out of it.
    pub(crate) fn leave_fire(&mut self, at: usize, burning: &[usize], crowd: &mut Crowd) {
        const PACE: i32 = 110;
        const RINGS: i32 = 3;
        const DETOURS: [i32; 7] = [0, 100, -100, 200, -200, 300, -300];
        let pos = self.soldiers[at].pos;
        let (x, y) = pos.tile();
        let is_free =
            |place: Point| path::can_stand(self.walk(), place) && !self.walk().is_crown_at(place);
        let goal = (y - RINGS..=y + RINGS)
            .flat_map(|y| (x - RINGS..=x + RINGS).map(move |x| Point::tile_center(x, y)))
            .filter(|&place| is_free(place))
            .min_by_key(|place| place.dist2(pos));
        let Some(goal) = goal else {
            return;
        };
        let direct = heading(goal.x - pos.x, goal.y - pos.y);
        let next = DETOURS
            .into_iter()
            .map(|detour| pos.offset(direct + detour, PACE))
            .find(|&next| {
                let burns = self
                    .walk()
                    .tile_of(next)
                    .is_some_and(|t| burning.contains(&t));
                (burns || is_free(next)) && self.has_room(crowd, at, next)
            });
        if let Some(next) = next {
            self.put(at, next, crowd);
            self.soldiers[at].heading = direct;
            self.soldiers[at].activity = Activity::Walk;
        }
    }

    /// Puts a man on free ground as near to a point as there is room.
    pub(crate) fn set_down(&mut self, at: usize, near: Point, crowd: &mut Crowd) {
        const RINGS: i32 = 6;
        const STEP: i32 = BODY + BODY / 8;
        let next = (0..=RINGS)
            .flat_map(|ring| (0..8 * ring.max(1)).map(move |turn| (ring, turn)))
            .map(|(ring, turn)| near.offset(turn * TURN / (8 * ring.max(1)), ring * STEP))
            .find(|&next| {
                path::can_stand(self.walk(), next)
                    && !self.walk().is_crown_at(next)
                    && self.has_room(crowd, at, next)
            })
            .unwrap_or(near);
        crowd.remove(at, self.soldiers[at].pos);
        crowd.insert(at, next);
        self.soldiers[at].pos = next;
    }

    pub(crate) fn step_soldier(&mut self, at: usize, goal: Point, speed: i32, crowd: &mut Crowd) {
        self.step_around(at, goal, speed, true, crowd);
    }

    /// One step around others. False if there is no room on any side. Whoever `pushes` changes
    /// places with a comrade once he is stuck.
    fn step_around(
        &mut self,
        at: usize,
        goal: Point,
        speed: i32,
        pushes: bool,
        crowd: &mut Crowd,
    ) -> bool {
        const DETOURS: [i32; 9] = [0, 80, -80, 160, -160, 250, -250, 340, -340];
        /// Steps a soldier waits before others have to let him through.
        const POLITE: i32 = 10;
        let speed = self.pace_before_spears(at, goal, speed, crowd);
        let soldier = &self.soldiers[at];
        let pos = soldier.pos;
        let length = speed.min(pos.dist(goal));
        if length == 0 {
            return true;
        }
        let direct = heading(goal.x - pos.x, goal.y - pos.y);
        // Whoever is stuck for a while tries the other side.
        let side = if (soldier.id + soldier.blocked / 8) % 2 == 0 {
            1
        } else {
            -1
        };
        let step = |detour: i32| {
            if detour == 0 {
                pos.towards(goal, length)
            } else {
                pos.offset(direct + detour * side, length)
            }
        };
        if self.rides_through(at, step(0), crowd) {
            return true;
        }
        let soldier = &self.soldiers[at];
        if pushes && soldier.blocked >= POLITE {
            // Around the corner of a wall the way ahead is not the straight one.
            let ahead = DETOURS
                .into_iter()
                .map(step)
                .find(|&next| path::can_step(self.walk(), pos, next));
            if ahead.is_some_and(|next| self.change_places(at, next, goal, crowd)) {
                return true;
            }
        }
        for detour in DETOURS {
            let next = step(detour);
            if next != pos
                && path::can_step(self.walk(), pos, next)
                && self.has_room(crowd, at, next)
            {
                self.put(at, next, crowd);
                let soldier = &mut self.soldiers[at];
                soldier.heading = direct;
                soldier.activity = Activity::Walk;
                // Side steps count as half stuck, also when he comes back in between.
                soldier.blocked = if detour.abs() <= 80 {
                    (soldier.blocked - 1).max(0)
                } else {
                    soldier.blocked + 1
                };
                return true;
            }
        }
        let soldier = &mut self.soldiers[at];
        soldier.blocked += 1;
        soldier.activity = Activity::Stand;
        false
    }

    /// A soldier of another own squad who stands in the way lets him through.
    /// His place must be nearer to the goal and in line with it. Otherwise, at a corner, the two
    /// would change to and fro for ever.
    /// Whoever fights does so only for a comrade who is locked in.
    fn change_places(&mut self, at: usize, next: Point, goal: Point, crowd: &mut Crowd) -> bool {
        const LOCKED_IN: i32 = 40;
        let soldiers = &self.soldiers;
        let me = &soldiers[at];
        // Nobody gets into ground that was closed under somebody.
        if !path::can_stand(self.walk(), me.pos) {
            return false;
        }
        // On a ladder there is no room for two.
        if self.ladder_between(me.owner, me.pos, next).is_some() {
            return false;
        }
        let blocker = crowd.find(next, BODY, |other| {
            let other = &soldiers[other];
            other.owner == me.owner
                && other.squad != me.squad
                && other.hp > 0
                && (me.blocked >= LOCKED_IN
                    || !matches!(other.activity, Activity::Fight | Activity::Shoot))
                && other.pos.dist2(next) < i64::from(BODY * BODY)
                && other.pos.dist2(goal) < me.pos.dist2(goal)
                && path::can_stand(self.walk(), other.pos)
                && path::walkable_line(self.walk(), other.pos, goal)
        });
        let Some(other) = blocker else {
            return false;
        };
        let (mine, theirs) = (self.soldiers[at].pos, self.soldiers[other].pos);
        self.trade_places(at, other, crowd);
        let soldier = &mut self.soldiers[at];
        soldier.heading = heading(theirs.x - mine.x, theirs.y - mine.y);
        soldier.activity = Activity::Walk;
        true
    }

    /// Whoever leaves no room for a man at a point.
    pub(crate) fn in_the_way(&self, at: usize, next: Point, crowd: &Crowd) -> Option<usize> {
        let is_up = self.walls.is_up(self.soldiers[at].id);
        crowd.find(next, BODY, |other| {
            let man = &self.soldiers[other];
            other != at
                && man.hp > 0
                && man.pos.dist2(next) < i64::from(BODY * BODY)
                && self.walls.is_up(man.id) == is_up
        })
    }

    /// Two men stand where the other one stood.
    pub(crate) fn trade_places(&mut self, at: usize, other: usize, crowd: &mut Crowd) {
        let (mine, theirs) = (self.soldiers[at].pos, self.soldiers[other].pos);
        crowd.remove(at, mine);
        crowd.remove(other, theirs);
        crowd.insert(at, theirs);
        crowd.insert(other, mine);
        self.soldiers[other].pos = mine;
        // He does not take his place back at once.
        self.soldiers[other].blocked = 0;
        self.climb(at, theirs);
        self.soldiers[at].pos = theirs;
        self.climb(other, mine);
    }

    /// Creates a squad on free ground around a point.
    pub fn spawn_squad(&mut self, owner: usize, kind: Troop, near: Point) -> i32 {
        self.look(owner);
        let id = self.new_id();
        let enemy = self.castle_center(1 - owner);
        let facing = heading(enemy.x - near.x, enemy.y - near.y);
        let (anchor, places) = self.muster(near, kind.data().figures as usize);
        for (at, &pos) in places.iter().enumerate() {
            let soldier = Soldier {
                id: self.new_id(),
                squad: id,
                owner,
                kind,
                pos,
                heading: facing,
                hp: kind.data().hp,
                activity: Activity::Stand,
                slot: kind.data().figures as usize - 1 - at,
                cooldown: 0,
                blocked: 0,
            };
            self.arm(owner, soldier.id);
            self.soldiers.push(soldier);
        }
        self.add_squad(id, owner, kind, anchor, facing);
        id
    }

    /// Where a new squad gathers and where its men stand: all of them on ground that hangs
    /// together. A yard without room for everybody is passed over for the next open ground,
    /// else the rest would be lost, or cut off from the others.
    pub(crate) fn muster(&self, near: Point, count: usize) -> (Point, Vec<Point>) {
        let crowd = Crowd::new(self.map.size, &self.soldiers);
        let mut seen = vec![false; self.walk().len()];
        let mut best = (near, Vec::new());
        // The door of a barracks can lie deep under another building.
        while let Some(start) = self.walk().nearest_open(near, |tile| !seen[tile]) {
            seen[start] = true;
            let (anchor, places) = self.room_from(start, count, &crowd, &mut seen);
            if places.len() > best.1.len() {
                best = (anchor, places);
            }
            if best.1.len() == count {
                break;
            }
        }
        best
    }

    /// Every tile by walking distance from `start`; the first ones with room are taken.
    fn room_from(
        &self,
        start: usize,
        count: usize,
        crowd: &Crowd,
        seen: &mut [bool],
    ) -> (Point, Vec<Point>) {
        let ground = self.ground();
        let mut field = Field::new(ground, vec![ground.place(0, start)]);
        let mut anchor = None;
        let mut places = Vec::new();
        while let Some(ring) = field.next_ring(ground) {
            for place in ring {
                let tile = ground.tile(place).1;
                seen[tile] = true;
                if self.walk()[tile] == 0 {
                    continue;
                }
                let center = self.walk().center(tile);
                let anchor = *anchor.get_or_insert(center);
                // Farther apart than `BODY`, so they need not mind each other.
                for (dx, dy) in [(-256, -256), (256, -256), (-256, 256), (256, 256)] {
                    let pos = Point::new(center.x + dx, center.y + dy);
                    if crowd.has_room(&self.soldiers, pos, None, |_| true) {
                        places.push(pos);
                    }
                    if places.len() == count {
                        return (anchor, places);
                    }
                }
            }
        }
        (anchor.unwrap_or(self.walk().center(start)), places)
    }
}
