//! Orders, fights, arrows and morale.

use crate::data::{
    self, ALERT_TICKS, ARROW_SPEED, ARROW_TOLERANCE, Activity, CASTLE_EXTRA, ELBOW_ROOM, EventKind,
    FEW_MEN, FEW_MEN_STORM_PERCENT, FULL_MORALE, FULL_STORM_PERCENT, Formation, Kind, MINUTE,
    MORALE_PER_SQUAD_LOST, Order, ROUT_MORALE, Reason, SECOND, STORM_PERCENT_PER_MAN, Troop,
    WEAR_FROM, WEAR_MOST_PERCENT, WEAR_PERCENT_PER_MINUTE,
};
use crate::field::FieldKey;
use crate::math::{Point, UNIT, heading};
use crate::movement::Crowd;
use crate::path::{self, FAR};
use crate::sim::{Building, Foe, Mark, Projectile, Sim, Squad};

/// Idle squads notice enemies at this distance.
const SIGHT: i32 = 7 * UNIT;
/// On the march only enemies on the way matter.
const MARCH_SIGHT: i32 = 7 * UNIT / 2;
/// Idle squads do not follow further than this from their place.
const LEASH: i32 = 10 * UNIT;
/// Within this distance everybody looks for his own opponent.
const CLOSE_IN: i32 = 9 * UNIT / 2;
/// Whoever is in the thick of it goes on while any enemy is within this distance.
const LET_GO: i32 = 11 * UNIT / 2;
/// After a new order squads get away from the enemy for a moment.
const BREAK_AWAY_TICKS: i32 = 3 * SECOND;
/// Range around the castle where squads recover and do not flee.
pub(crate) const REFUGE: i32 = 9 * UNIT + CASTLE_EXTRA;
const RECOVER_AFTER: i32 = 8 * SECOND;
/// Around the castle: idle squads with their place in here attack every enemy in here.
pub(crate) const CASTLE_ALARM: i32 = 14 * UNIT + CASTLE_EXTRA;
/// An ordered attack ends when the enemy gets this much further away than he was.
const PURSUIT: i32 = 6 * UNIT;
/// Soldiers within this distance of each other form a group.
const GROUP: i32 = 4 * UNIT;

impl Sim {
    pub(crate) fn add_squad(
        &mut self,
        id: i32,
        owner: usize,
        kind: Troop,
        anchor: Point,
        facing: i32,
    ) {
        self.squads.push(Squad {
            id,
            owner,
            kind,
            order: Order::Idle,
            formation: Formation::Line,
            morale: FULL_MORALE,
            anchor,
            facing,
            target: anchor,
            goal: None,
            foe: None,
            refill: None,
            post: anchor,
            pursuit: 0,
            no_fight_before: 0,
            ordered: 0,
            last_fight: -RECOVER_AFTER,
            shot_by: None,
            flees: false,
            flight_way: 0,
            flight_since: 0,
            stand: self.ground_at(anchor),
            chase_tile: 0,
            waited: 0,
            is_engaged: false,
        });
        let at = self.squads.len() - 1;
        let target = self.free_target(at, anchor).unwrap_or(anchor);
        self.squads[at].target = target;
        self.assign_slots(at);
    }

    // ---- Orders ----

    /// `meant` is the point the player chose, if the squad gets a place beside it. Without a
    /// way there nobody goes to a place that only happens to lie nearby.
    pub(crate) fn order_move(
        &mut self,
        player: usize,
        id: i32,
        to: Point,
        meant: Option<Point>,
    ) -> Result<(), Reason> {
        let at = self.own_squad(player, id)?;
        let is_outside = |point: Point| self.walk.tile_of(point).is_none();
        if is_outside(to) || meant.is_some_and(is_outside) {
            return Err(Reason::OutsideMap);
        }
        if meant.is_some_and(|meant| self.free_target(at, meant).is_none()) {
            return Err(Reason::Unreachable);
        }
        let target = self.free_target(at, to).ok_or(Reason::Unreachable)?;
        self.give_order(at, Order::Move, None, target);
        Ok(())
    }

    pub(crate) fn order_attack(&mut self, player: usize, id: i32, goal: Foe) -> Result<(), Reason> {
        let at = self.own_squad(player, id)?;
        let (owner, place) = match goal {
            Foe::Squad(id) => self.squad(id).map(|squad| (squad.owner, squad.anchor)),
            Foe::Building(id) => self
                .building(id)
                .map(|building| (building.owner, building.center())),
        }
        .ok_or(Reason::UnknownTarget)?;
        if owner == player && !self.can_work_at(at, goal) {
            return Err(Reason::UnknownTarget);
        }
        if !self.has_way_to(at, goal) && !self.can_shoot_at(at, goal) {
            return Err(Reason::Unreachable);
        }
        self.give_order(at, Order::Attack, Some(goal), place);
        let post = self.squads[at].anchor;
        self.squads[at].post = post;
        self.squads[at].pursuit = post.dist(self.foe_place(goal, post)) + PURSUIT;
        Ok(())
    }

    /// Sappers mend own buildings and help on own sites.
    fn can_work_at(&self, at: usize, goal: Foe) -> bool {
        let Foe::Building(id) = goal else {
            return false;
        };
        self.squads[at].kind == Troop::Sapper && self.needs_hands(id)
    }

    fn has_way_to(&mut self, at: usize, foe: Foe) -> bool {
        let anchor = self.squads[at].anchor;
        let key = match foe {
            Foe::Building(id) => Some(FieldKey::Building(id)),
            Foe::Squad(_) => {
                let place = self.foe_place(foe, anchor);
                self.walk.tile_of(place).map(FieldKey::Tile)
            }
        };
        key.is_some_and(|key| self.leads_to(at, key))
    }

    /// Whether any way leads from the middle of a squad to the source of a field.
    fn leads_to(&mut self, at: usize, key: FieldKey) -> bool {
        let field = self.field(key);
        let ground = &self.fields.ground;
        let here = self.walk.tile_of(self.squads[at].anchor);
        here.is_some_and(|tile| field.borrow().leads_from(ground, ground.place(0, tile)))
    }

    /// Archers do not need a way to whoever stands on the other bank.
    fn can_shoot_at(&self, at: usize, foe: Foe) -> bool {
        let Squad { kind, anchor, .. } = self.squads[at];
        kind.data().shoots && anchor.within(self.foe_place(foe, anchor), kind.data().range)
    }

    pub(crate) fn order_hold(&mut self, player: usize, id: i32, hold: bool) -> Result<(), Reason> {
        let at = self.own_squad(player, id)?;
        let order = if hold { Order::Hold } else { Order::Idle };
        let here = self.squads[at].anchor;
        self.give_order(at, order, None, here);
        Ok(())
    }

    pub(crate) fn order_retreat(&mut self, player: usize, id: i32) -> Result<(), Reason> {
        let at = self.own_squad(player, id)?;
        self.retreat(at);
        Ok(())
    }

    pub(crate) fn order_formation(
        &mut self,
        player: usize,
        id: i32,
        formation: i32,
    ) -> Result<(), Reason> {
        let at = self.own_squad(player, id)?;
        let formation = Formation::from_id(formation)
            .filter(|formation| self.squads[at].kind.data().formations.contains(formation))
            .ok_or(Reason::UnknownTarget)?;
        self.squads[at].formation = formation;
        self.assign_slots(at);
        Ok(())
    }

    fn give_order(&mut self, at: usize, order: Order, goal: Option<Foe>, target: Point) {
        self.gather(at);
        let tick = self.tick;
        let squad = &mut self.squads[at];
        squad.order = order;
        squad.goal = goal;
        squad.foe = None;
        squad.shot_by = None;
        squad.waited = 0;
        squad.ordered = tick;
        squad.target = target;
        squad.no_fight_before = if order == Order::Move {
            tick + BREAK_AWAY_TICKS
        } else {
            0
        };
        if order == Order::Hold || order == Order::Idle {
            squad.target = squad.anchor;
        }
        self.assign_slots(at);
    }

    /// A place before the castle, if there is a way to one.
    fn refuge(&self, at: usize) -> Option<Point> {
        let squad = &self.squads[at];
        let castle = self.castle_center(squad.owner);
        self.free_target(at, castle.towards(squad.anchor, 4 * UNIT + CASTLE_EXTRA))
    }

    pub(crate) fn has_refuge(&self, at: usize) -> bool {
        self.refuge(at).is_some()
    }

    pub(crate) fn retreat(&mut self, at: usize) {
        let castle = self.castle_center(self.squads[at].owner);
        let target = self.refuge(at).unwrap_or(castle);
        self.give_order(at, Order::Retreat, None, target);
    }

    /// Nearest point to `to` that can be reached and is not the place of another own squad.
    fn free_target(&self, at: usize, to: Point) -> Option<Point> {
        const ROOM: i32 = 7 * UNIT / 4;
        let squad = &self.squads[at];
        let (id, owner) = (squad.id, squad.owner);
        let from = self.walk.tile_of(squad.anchor)?;
        let is_free = |point: Point| {
            self.walk.tile_of(point).is_some_and(|tile| {
                self.walk[tile] > 0 && (tile == from || self.is_way_between(from, tile))
            })
        };
        let is_taken = |point: Point| {
            self.squads.iter().any(|other| {
                other.id != id && other.owner == owner && other.target.within(point, ROOM)
            })
        };
        if is_free(to) && !is_taken(to) {
            return Some(to);
        }
        const RINGS: i32 = 9;
        let (x, y) = to.tile();
        let mut places: Vec<Point> = (y - RINGS..=y + RINGS)
            .flat_map(|ty| (x - RINGS..=x + RINGS).map(move |tx| Point::tile_center(tx, ty)))
            .filter(|&point| is_free(point))
            .collect();
        places.sort_by_key(|point| point.dist2(to));
        let nearest = places.first().copied().filter(|point| {
            // A click into the river or a wall means the edge of it, not the other side.
            point.within(to, 4 * UNIT + CASTLE_EXTRA)
        })?;
        Some(
            places
                .into_iter()
                .find(|&point| !is_taken(point))
                .unwrap_or(nearest),
        )
    }

    /// The formation starts again from where the soldiers are now.
    fn gather(&mut self, at: usize) {
        let center = self.squad_center(at);
        let members = self.members(self.squads[at].id);
        let anchor = if path::can_stand(&self.walk, center) {
            Some(center)
        } else {
            members
                .map(|soldier| self.soldiers[soldier].pos)
                .min_by_key(|pos| pos.dist2(center))
        };
        if let Some(anchor) = anchor {
            self.squads[at].anchor = anchor;
        }
    }

    /// Middle of the largest group, so stragglers do not move it to where nobody stands.
    pub(crate) fn squad_center(&self, at: usize) -> Point {
        let members = &self.soldiers[self.members(self.squads[at].id)];
        let middle = |around: Option<Point>| {
            let group = || {
                members
                    .iter()
                    .map(|soldier| soldier.pos)
                    .filter(move |pos| around.is_none_or(|center| center.within(*pos, GROUP)))
            };
            let count = group().count() as i32;
            let sum = group().fold((0, 0), |sum, pos| (sum.0 + pos.x, sum.1 + pos.y));
            (count, Point::new(sum.0 / count, sum.1 / count))
        };
        if members.is_empty() {
            return self.squads[at].anchor;
        }
        let (_, center) = middle(None);
        if members.iter().all(|s| s.pos.within(center, GROUP)) {
            return center;
        }
        members
            .iter()
            .map(|soldier| middle(Some(soldier.pos)))
            .reduce(|best, group| if group.0 > best.0 { group } else { best })
            .map_or(center, |(_, center)| center)
    }

    /// The soldier of a squad who stands nearest to a point.
    pub(crate) fn nearest_member(&self, squad: usize, from: Point) -> Point {
        self.members(self.squads[squad].id)
            .map(|soldier| self.soldiers[soldier].pos)
            .min_by_key(|pos| pos.dist2(from))
            .unwrap_or(self.squads[squad].anchor)
    }

    /// Fighting, or not yet at rest after a fight.
    pub(crate) fn is_in_battle(&self, at: usize) -> bool {
        let squad = &self.squads[at];
        squad.foe.is_some() || self.tick - squad.last_fight < RECOVER_AFTER
    }

    // ---- One step ----

    pub(crate) fn step_combat(&mut self) {
        let centers: Vec<Point> = (0..self.squads.len())
            .map(|at| self.squad_center(at))
            .collect();
        let mut crowd = Crowd::new(self.map.size, &self.soldiers);
        for soldier in &mut self.soldiers {
            soldier.cooldown = (soldier.cooldown - 1).max(0);
        }
        self.survey_ground(&centers);
        // Nobody always strikes first.
        let count = self.squads.len();
        for turn in 0..count {
            let at = if self.tick % 2 == 0 {
                turn
            } else {
                count - 1 - turn
            };
            if (self.tick + self.squads[at].id) % 5 == 0 || self.foe_is_gone(at) {
                self.choose_foe(at, &centers);
            }
            self.step_squad(at, &centers, &mut crowd);
            self.recover(at, centers[at]);
        }
        self.shoot_from_buildings();
        self.fly_projectiles();
        self.bury();
        self.step_flight();
    }

    fn foe_is_gone(&self, at: usize) -> bool {
        self.squads[at].foe.is_some_and(|foe| !self.exists(foe))
    }

    fn exists(&self, foe: Foe) -> bool {
        match foe {
            Foe::Squad(id) => self.squad(id).is_some(),
            Foe::Building(id) => self.building(id).is_some_and(|building| building.hp > 0),
        }
    }

    fn has_purpose(&self, owner: usize, goal: Foe) -> bool {
        self.exists(goal) && self.is_work_left(owner, goal)
    }

    fn choose_foe(&mut self, at: usize, centers: &[Point]) {
        let squad = &self.squads[at];
        let center = centers[at];
        let foe = match squad.order {
            Order::Retreat | Order::Hold => None,
            _ if squad.flees => None,
            Order::Move if self.tick < squad.no_fight_before => None,
            Order::Move => self.enemy_in_sight(at, centers, MARCH_SIGHT),
            Order::Idle => {
                let target = squad.target;
                // Each on its own: whoever is too far away must not hide what is near enough.
                let on_leash = |sim: &Self, foe: Option<Foe>| {
                    foe.filter(|&foe| sim.foe_place(foe, target).within(target, LEASH))
                };
                on_leash(self, self.enemy_in_sight(at, centers, SIGHT))
                    .or_else(|| {
                        let archers = self.archers_in_reach(at);
                        on_leash(self, archers)
                    })
                    .or_else(|| on_leash(self, self.building_in_sight(at, center)))
                    .or_else(|| self.attacker_of_castle(at, centers))
            }
            Order::Attack => match squad
                .goal
                .filter(|&goal| self.has_purpose(squad.owner, goal))
            {
                None => {
                    // The work is done, stay here.
                    self.give_order(at, Order::Idle, None, center);
                    None
                }
                Some(Foe::Building(id)) => self
                    .enemy_in_sight(at, centers, CLOSE_IN)
                    .or(Some(Foe::Building(id))),
                Some(goal) if !self.is_worth_following(at, goal) => {
                    let post = squad.post;
                    self.give_order(at, Order::Idle, None, post);
                    self.squads[at].target = post;
                    None
                }
                goal => goal,
            },
        };
        let had = self.squads[at].foe;
        self.squads[at].foe = foe;
        if foe.is_none() && had.is_some() && self.squads[at].order != Order::Attack {
            self.gather(at);
            self.assign_slots(at);
        }
    }

    /// Nobody chases a fleeing enemy to the other end of the land.
    fn is_worth_following(&self, at: usize, goal: Foe) -> bool {
        let Squad { post, pursuit, .. } = self.squads[at];
        self.foe_place(goal, post).within(post, pursuit)
    }

    /// Where the foe stands, seen from a point.
    fn foe_place(&self, foe: Foe, from: Point) -> Point {
        match foe {
            Foe::Squad(id) => self.squad_index(id).map(|at| self.nearest_member(at, from)),
            Foe::Building(id) => self.building(id).map(|building| building.center()),
        }
        .unwrap_or(Point::new(0, 0))
    }

    fn enemy_in_sight(&self, at: usize, centers: &[Point], sight: i32) -> Option<Foe> {
        let squad = &self.squads[at];
        let is_archer = squad.kind.data().shoots;
        let sight = if is_archer {
            sight.max(squad.kind.data().range)
        } else {
            sight
        };
        (0..self.squads.len())
            .filter(|&other| self.squads[other].owner != squad.owner)
            .map(|other| (other, self.nearest_member(other, centers[at])))
            .filter(|(_, place)| centers[at].within(*place, sight))
            .filter(|(_, place)| is_archer || path::walkable_line(&self.walk, centers[at], *place))
            .min_by_key(|(_, place)| centers[at].dist2(*place))
            .map(|(other, _)| Foe::Squad(self.squads[other].id))
    }

    /// Nobody watches from his place how his own castle falls.
    fn attacker_of_castle(&self, at: usize, centers: &[Point]) -> Option<Foe> {
        let squad = &self.squads[at];
        let castle = self.castle_center(squad.owner);
        if !squad.target.within(castle, CASTLE_ALARM) {
            return None;
        }
        (0..self.squads.len())
            .filter(|&other| self.squads[other].owner != squad.owner)
            .filter(|&other| {
                self.nearest_member(other, castle)
                    .within(castle, CASTLE_ALARM)
            })
            .min_by_key(|&other| centers[at].dist2(self.nearest_member(other, castle)))
            .map(|other| Foe::Squad(self.squads[other].id))
    }

    /// Archers who shot at the squad, if the way to them is not too long.
    fn archers_in_reach(&mut self, at: usize) -> Option<Foe> {
        const LONGEST_WAY: u32 = 160;
        let id = self.squads[at].shot_by?;
        let shooter = self.squad_index(id)?;
        let here = self.walk.tile_of(self.squads[at].anchor)?;
        let there = self
            .walk
            .tile_of(self.nearest_member(shooter, self.squads[at].anchor))?;
        let field = self.field(FieldKey::Tile(there));
        let way = self.way_within(&field, here, LONGEST_WAY);
        (way <= LONGEST_WAY).then_some(Foe::Squad(id))
    }

    fn building_in_sight(&self, at: usize, center: Point) -> Option<Foe> {
        let owner = self.squads[at].owner;
        self.buildings
            .iter()
            .filter(|building| building.owner != owner && building.hp > 0)
            .map(|building| (center.dist(building.nearest_point(center)), building))
            .filter(|(distance, building)| {
                *distance <= SIGHT - UNIT
                    && path::walkable_line(
                        &self.walk,
                        center,
                        building.nearest_point(center).towards(center, UNIT / 4),
                    )
            })
            .min_by_key(|(distance, building)| (*distance, building.id))
            .map(|(_, building)| Foe::Building(building.id))
    }

    fn step_squad(&mut self, at: usize, centers: &[Point], crowd: &mut Crowd) {
        let was_engaged = std::mem::take(&mut self.squads[at].is_engaged);
        match self.squads[at].foe {
            Some(Foe::Squad(id)) => {
                let Some(other) = self.squad_index(id) else {
                    return;
                };
                let place = self.nearest_member(other, centers[at]);
                let near = centers[at].within(place, CLOSE_IN)
                    && path::walkable_line(&self.walk, centers[at], place);
                // Around a corner, but already among each other.
                let in_melee = centers[at].within(place, 2 * UNIT);
                let in_range = self.squads[at].kind.data().shoots
                    && centers[at].within(place, self.squads[at].kind.data().range);
                // In a fight everybody goes for the nearest enemy, who may stand on another side
                // than the foe. Without this the squad would turn around at every step.
                let goes_on = was_engaged && self.enemy_in_sight(at, centers, LET_GO).is_some();
                if near || in_range || in_melee || goes_on {
                    self.squads[at].is_engaged = true;
                    self.fight(at, centers, crowd);
                } else {
                    self.chase(at, place, crowd);
                }
            }
            Some(Foe::Building(id)) => {
                let Some(building) = self.building_index(id) else {
                    return;
                };
                let wall = self.buildings[building].nearest_point(centers[at]);
                if centers[at].within(wall, CLOSE_IN) {
                    self.storm(at, building, crowd);
                } else if !self.gives_up(at, FieldKey::Building(id)) {
                    self.march(at, FieldKey::Building(id), None);
                    self.keep_formation(at, FieldKey::Building(id), crowd);
                }
            }
            None => self.follow_order(at, centers, crowd),
        }
    }

    fn chase(&mut self, at: usize, prey: Point, crowd: &mut Crowd) {
        let known = self.walk.center(self.squads[at].chase_tile);
        if !known.within(prey, 2 * UNIT)
            && let Some(tile) = self.walk.tile_of(prey)
        {
            self.squads[at].chase_tile = tile;
        }
        let key = FieldKey::Tile(self.squads[at].chase_tile);
        if self.gives_up(at, key) {
            return;
        }
        self.march(at, key, None);
        self.keep_formation(at, key, crowd);
    }

    /// Ends an attack whose way was closed on the march.
    fn gives_up(&mut self, at: usize, key: FieldKey) -> bool {
        let Squad {
            order,
            goal,
            foe,
            owner,
            ..
        } = self.squads[at];
        if order != Order::Attack || goal != foe || self.leads_to(at, key) {
            return false;
        }
        if self.leave_blocked_ground(at) {
            return false;
        }
        let anchor = self.squads[at].anchor;
        self.emit(EventKind::NoWay, owner, anchor, 0);
        self.give_order(at, Order::Idle, None, anchor);
        let place = self.free_target(at, anchor).unwrap_or(anchor);
        self.squads[at].target = place;
        true
    }

    /// The field that leads a squad at the moment.
    pub(crate) fn way_key(&self, squad: &Squad) -> Option<FieldKey> {
        match squad.foe {
            Some(Foe::Squad(_)) => Some(FieldKey::Tile(squad.chase_tile)),
            Some(Foe::Building(id)) => Some(FieldKey::Building(id)),
            None => self.walk.tile_of(squad.target).map(FieldKey::Tile),
        }
    }

    fn follow_order(&mut self, at: usize, centers: &[Point], crowd: &mut Crowd) {
        let squad = &self.squads[at];
        let target = squad.target;
        let Some(tile) = self.walk.tile_of(target) else {
            return;
        };
        let key = FieldKey::Tile(tile);
        let arrived = self.march(at, key, Some(target));
        let order = self.squads[at].order;
        if arrived && matches!(order, Order::Move | Order::Retreat) {
            self.end_march(at, key);
        }
        let fights = matches!(order, Order::Hold | Order::Idle);
        let enemies = if fights {
            self.enemies_near(at, centers)
        } else {
            Vec::new()
        };
        for soldier in self.members(self.squads[at].id) {
            let in_reach = self
                .nearest_enemy(soldier, &enemies)
                .filter(|&enemy| self.reaches(soldier, enemy));
            match in_reach {
                Some(enemy) => self.attack(at, soldier, enemy),
                None => self.step_to_slot(at, soldier, key, crowd),
            }
        }
    }

    /// At the goal, or as near as the ways allow. Whoever stops elsewhere gets a place of his
    /// own: several squads on one spot before a closed way would push each other for ever.
    fn end_march(&mut self, at: usize, key: FieldKey) {
        if self.leave_blocked_ground(at) {
            return;
        }
        let Squad {
            anchor,
            target,
            owner,
            ..
        } = self.squads[at];
        let place = if anchor == target {
            target
        } else {
            let field = self.field(key);
            let here = self.walk.tile_of(anchor);
            if here.is_some_and(|tile| self.way(&field, tile) == FAR) {
                // The goal itself was built on: go on to its edge, as after a new order.
                if let Some(beside) = self.free_target(at, target) {
                    self.squads[at].target = beside;
                    return;
                }
                self.emit(EventKind::NoWay, owner, anchor, 0);
            }
            self.free_target(at, anchor).unwrap_or(anchor)
        };
        self.squads[at].target = place;
        if place == anchor {
            self.squads[at].order = Order::Idle;
        }
    }

    /// The middle of a squad can be built on or flooded while its men stand beside it. Then the
    /// march goes on from the nearest of them.
    fn leave_blocked_ground(&mut self, at: usize) -> bool {
        let Squad { id, anchor, .. } = self.squads[at];
        if path::can_stand(&self.walk, anchor) {
            return false;
        }
        let nearest = self
            .members(id)
            .map(|soldier| self.soldiers[soldier].pos)
            .filter(|&pos| path::can_stand(&self.walk, pos))
            .min_by_key(|pos| pos.dist2(anchor));
        if let Some(pos) = nearest {
            self.squads[at].anchor = pos;
            self.assign_slots(at);
        }
        nearest.is_some()
    }

    /// Members of all hostile squads close enough to matter this step.
    fn enemies_near(&self, at: usize, centers: &[Point]) -> Vec<usize> {
        let reach = self.squads[at].kind.data().range + 5 * UNIT;
        (0..self.squads.len())
            .filter(|&other| {
                self.squads[other].owner != self.squads[at].owner
                    && centers[at].within(self.nearest_member(other, centers[at]), reach)
            })
            .flat_map(|other| self.members(self.squads[other].id))
            .collect()
    }

    fn nearest_enemy(&self, soldier: usize, enemies: &[usize]) -> Option<usize> {
        let pos = self.soldiers[soldier].pos;
        enemies
            .iter()
            .copied()
            .filter(|&enemy| self.soldiers[enemy].hp > 0)
            .min_by_key(|&enemy| self.soldiers[enemy].pos.dist2(pos))
    }

    fn reaches(&self, soldier: usize, enemy: usize) -> bool {
        let soldier = &self.soldiers[soldier];
        soldier
            .pos
            .within(self.soldiers[enemy].pos, soldier.kind.data().range)
    }

    /// Everybody looks for the nearest enemy.
    fn fight(&mut self, at: usize, centers: &[Point], crowd: &mut Crowd) {
        let enemies = self.enemies_near(at, centers);
        let speed =
            self.squads[at].kind.data().speed * self.squads[at].formation.data().speed / 100;
        for soldier in self.members(self.squads[at].id) {
            let Some(enemy) = self.nearest_enemy(soldier, &enemies) else {
                self.soldiers[soldier].activity = Activity::Stand;
                continue;
            };
            if self.reaches(soldier, enemy) {
                self.attack(at, soldier, enemy);
                self.make_elbow_room(soldier, self.soldiers[enemy].pos, crowd);
                continue;
            }
            let (pos, goal) = (self.soldiers[soldier].pos, self.soldiers[enemy].pos);
            let goal = if path::walkable_line(&self.walk, pos, goal) {
                goal
            } else if let Some(tile) = self.walk.tile_of(goal) {
                let field = self.field(FieldKey::Tile(tile));
                self.way_ahead(&field, pos)
            } else {
                pos
            };
            self.step_soldier(soldier, goal, speed, crowd);
        }
        self.gather(at);
    }

    /// Attacks a building from all sides. Everybody looks for a free piece of the wall.
    fn storm(&mut self, at: usize, building: usize, crowd: &mut Crowd) {
        /// Whoever cannot get to his piece strikes where he stands.
        const HEMMED_IN: i32 = 30;
        /// From behind his comrades he reaches this far.
        const SECOND_ROW: i32 = 3 * UNIT / 4;
        let target = self.buildings[building].clone();
        let speed = self.squads[at].kind.data().speed;
        let mut wall = Wall::new(&target);
        for squad in &self.squads {
            let is_other = squad.id != self.squads[at].id;
            if squad.foe == Some(Foe::Building(target.id)) && is_other {
                for man in &self.soldiers[self.members(squad.id)] {
                    if man.activity == Activity::Fight {
                        wall.take(man.pos);
                    }
                }
            }
        }
        let mut men: Vec<usize> = self.members(self.squads[at].id).collect();
        // Whoever already strikes keeps his place.
        men.sort_by_key(|&man| (self.soldiers[man].activity != Activity::Fight, man));
        for soldier in men {
            let pos = self.soldiers[soldier].pos;
            let range = self.soldiers[soldier].kind.data().range;
            let nearest = target.nearest_point(pos);
            let shoots = self.soldiers[soldier].kind.data().shoots;
            let is_hemmed_in = self.soldiers[soldier].blocked >= HEMMED_IN;
            let range = if is_hemmed_in {
                range.max(SECOND_ROW)
            } else {
                range
            };
            let place = if shoots || is_hemmed_in {
                nearest
            } else {
                wall.take(pos)
            };
            if pos.within(place, range) {
                let blocked = self.soldiers[soldier].blocked;
                self.attack_building(at, soldier, target.id, nearest);
                if pos.within(nearest, UNIT / 5) {
                    self.back_off(soldier, wall.outside(nearest), crowd);
                } else {
                    self.make_elbow_room(soldier, nearest, crowd);
                }
                if is_hemmed_in {
                    self.soldiers[soldier].blocked = blocked;
                }
                continue;
            }
            let before_wall = place.towards(wall.outside(place), UNIT / 5);
            let goal = if path::walkable_line(&self.walk, pos, before_wall) {
                before_wall
            } else if pos.within(nearest, 2 * UNIT) {
                wall.corner_towards(pos, place)
            } else {
                let field = self.field(FieldKey::Building(target.id));
                self.way_ahead(&field, pos)
            };
            let tries = self.soldiers[soldier].blocked + 1;
            self.step_fighter(soldier, goal, speed, crowd);
            // At the wall nobody looks for a better place for long.
            if pos.within(nearest, UNIT) {
                self.soldiers[soldier].blocked = tries;
            }
        }
        self.gather(at);
    }

    // ---- Damage ----

    fn attack(&mut self, squad: usize, soldier: usize, enemy: usize) {
        let kind = self.squads[squad].kind;
        let data = kind.data();
        let (pos, goal) = (self.soldiers[soldier].pos, self.soldiers[enemy].pos);
        let shoots = data.shoots && !pos.within(goal, UNIT / 2);
        self.squads[squad].last_fight = self.tick;
        let attacker = &mut self.soldiers[soldier];
        attacker.heading = heading(goal.x - pos.x, goal.y - pos.y);
        attacker.activity = if shoots {
            Activity::Shoot
        } else {
            Activity::Fight
        };
        attacker.blocked = 0;
        if attacker.cooldown > 0 {
            return;
        }
        attacker.cooldown = data.cooldown + self.rng.range(-2, 2);
        let id = self.squads[squad].id;
        let height = self.height_percent(squad, self.soldiers[enemy].squad);
        if shoots {
            let owner = self.squads[squad].owner;
            let mark = Mark::Soldier(self.soldiers[enemy].id);
            let damage = self.with_arms(soldier, data.damage * height);
            self.shoot(owner, id, pos, goal, mark, damage);
            return;
        }
        let (Some(other), defender) = (
            self.squad_index(self.soldiers[enemy].squad),
            self.soldiers[enemy].kind,
        ) else {
            return;
        };
        let (ours, theirs) = (self.squads[squad].formation, self.squads[other].formation);
        let formations =
            ours.data().attack * theirs.data().close_harm * data::formation_matchup(ours, theirs)
                / 10_000;
        let damage = data.close_damage * data.against[defender as usize] * formations / 100;
        self.hurt(enemy, self.with_arms(soldier, damage * height / 100));
    }

    fn attack_building(&mut self, squad: usize, soldier: usize, building: i32, wall: Point) {
        let kind = self.squads[squad].kind;
        let data = kind.data();
        let pos = self.soldiers[soldier].pos;
        let is_work = self.is_own_building(self.squads[squad].owner, building);
        if !is_work {
            self.squads[squad].last_fight = self.tick;
        }
        let attacker = &mut self.soldiers[soldier];
        attacker.heading = heading(wall.x - pos.x, wall.y - pos.y);
        attacker.activity = if data.shoots {
            Activity::Shoot
        } else {
            Activity::Fight
        };
        attacker.blocked = 0;
        if attacker.cooldown > 0 {
            return;
        }
        attacker.cooldown = data.cooldown + self.rng.range(-2, 2);
        if is_work {
            self.lend_a_hand(building);
            return;
        }
        let worn_minutes = (self.tick - WEAR_FROM).max(0) / MINUTE;
        let wear = (worn_minutes * WEAR_PERCENT_PER_MINUTE).min(WEAR_MOST_PERCENT);
        let storm = self.storm_percent(self.squads[squad].owner, building);
        let damage = data.damage * data.siege * (100 + wear) / 100 * storm;
        let damage = (damage / 10_000).max(1);
        if data.shoots {
            let (owner, id) = (self.squads[squad].owner, self.squads[squad].id);
            self.shoot(owner, id, pos, wall, Mark::Building(building), damage * 100);
        } else {
            self.hurt_building(building, damage);
        }
    }

    /// Damage in percent, depending on how many men storm the same castle.
    fn storm_percent(&self, owner: usize, building: i32) -> i32 {
        if self
            .building(building)
            .is_none_or(|building| building.kind != Kind::Castle)
        {
            return 100;
        }
        let men: usize = self
            .squads
            .iter()
            .filter(|squad| squad.owner == owner && squad.foe == Some(Foe::Building(building)))
            .map(|squad| self.members(squad.id).len())
            .sum();
        let more = (men as i32 - FEW_MEN).max(0) * STORM_PERCENT_PER_MAN;
        (FEW_MEN_STORM_PERCENT + more).min(FULL_STORM_PERCENT)
    }

    /// `damage` in hundredths.
    fn shoot(&mut self, owner: usize, squad: i32, from: Point, to: Point, mark: Mark, damage: i32) {
        let id = self.new_id();
        self.projectiles.push(Projectile {
            id,
            owner,
            from,
            to,
            flown: 0,
            duration: from.dist(to) / ARROW_SPEED + 1,
            damage,
            mark,
            squad,
        });
    }

    fn shoot_from_buildings(&mut self) {
        for at in 0..self.buildings.len() {
            let building = &mut self.buildings[at];
            let Some(shooter) = building.kind.data().shooter else {
                continue;
            };
            building.cooldown = (building.cooldown - 1).max(0);
            if building.cooldown > 0 || !building.is_finished() {
                continue;
            }
            let building = &self.buildings[at];
            let (owner, center) = (building.owner, building.center());
            let mut targets: Vec<(i64, usize)> = (0..self.squads.len())
                .filter(|&squad| self.squads[squad].owner != owner)
                .flat_map(|squad| self.members(self.squads[squad].id))
                .filter(|&soldier| self.soldiers[soldier].hp > 0)
                .map(|soldier| {
                    let pos = self.soldiers[soldier].pos;
                    (building.nearest_point(pos).dist2(pos), soldier)
                })
                .filter(|(distance, _)| {
                    *distance <= i64::from(shooter.range) * i64::from(shooter.range)
                })
                .collect();
            if targets.is_empty() {
                continue;
            }
            targets.sort_unstable();
            self.buildings[at].cooldown = shooter.cooldown;
            for arrow in 0..shooter.arrows as usize {
                let (_, soldier) = targets[arrow % targets.len()];
                let (to, mark) = (
                    self.soldiers[soldier].pos,
                    Mark::Soldier(self.soldiers[soldier].id),
                );
                self.shoot(owner, 0, center, to, mark, shooter.damage * 100);
            }
        }
    }

    fn fly_projectiles(&mut self) {
        for projectile in &mut self.projectiles {
            projectile.flown += 1;
        }
        let (landed, flying) = std::mem::take(&mut self.projectiles)
            .into_iter()
            .partition(|projectile| projectile.flown >= projectile.duration);
        self.projectiles = flying;
        let landed: Vec<Projectile> = landed;
        for arrow in landed {
            match arrow.mark {
                Mark::Building(id) => self.hurt_building(id, arrow.damage / 100),
                Mark::Soldier(id) => {
                    // Not sorted by id, because men change their squad.
                    let Some(at) = self.soldiers.iter().position(|s| s.id == id) else {
                        continue;
                    };
                    let soldier = &self.soldiers[at];
                    let Some(squad) = self.squad_index(soldier.squad) else {
                        continue;
                    };
                    if arrow.squad != 0 {
                        self.squads[squad].shot_by = Some(arrow.squad);
                    }
                    if soldier.pos.within(arrow.to, ARROW_TOLERANCE) {
                        let mut harm = self.squads[squad].formation.data().arrow_harm;
                        // Whoever hacks at a wall does not hold his shield up.
                        let is_at_wall = matches!(self.squads[squad].foe, Some(Foe::Building(_)))
                            && soldier.activity == Activity::Fight;
                        if is_at_wall {
                            harm = harm.max(100);
                        }
                        let damage = arrow.damage * soldier.kind.data().arrow_harm * harm;
                        self.hurt(at, damage / 10_000);
                    }
                }
            }
        }
    }

    /// Damage in hundredths varies by a fifth. Only here it is rounded.
    fn hurt(&mut self, soldier: usize, damage: i32) {
        let damage = ((damage * self.rng.range(80, 120) + 5_000) / 10_000).max(1);
        let victim = &mut self.soldiers[soldier];
        let was_alive = victim.hp > 0;
        victim.hp -= damage;
        let (squad, owner, pos) = (victim.squad, victim.owner, victim.pos);
        let falls = was_alive && victim.hp <= 0;
        self.alert(owner, pos);
        let Some(at) = self.squad_index(squad) else {
            return;
        };
        self.squads[at].last_fight = self.tick;
        if falls {
            let squad = &mut self.squads[at];
            let loss = MORALE_PER_SQUAD_LOST / squad.kind.data().figures;
            squad.morale = (squad.morale - loss).max(0);
        }
    }

    fn hurt_building(&mut self, id: i32, damage: i32) {
        let Some(at) = self.building_index(id) else {
            return;
        };
        self.buildings[at].hp -= damage;
        let (owner, center) = (self.buildings[at].owner, self.buildings[at].center());
        self.players[1 - owner].harm_done += damage;
        self.alert(owner, center);
    }

    /// A fight far away must not hide that the own town is attacked.
    fn alert(&mut self, player: usize, at: Point) {
        let is_home = self.is_at_home(player, at);
        let owner = &mut self.players[player];
        let last = if is_home {
            owner.last_home_alert
        } else {
            owner.last_alert
        };
        if last.is_none_or(|last| self.tick - last >= ALERT_TICKS) {
            owner.last_alert = Some(self.tick);
            if is_home {
                owner.last_home_alert = Some(self.tick);
            }
            self.emit(EventKind::UnderAttack, player, at, 0);
        }
    }

    // ---- Afterwards ----

    /// Takes the fallen from the field and lets shaken squads retreat.
    fn bury(&mut self) {
        let mut shaken: Vec<i32> = Vec::new();
        for soldier in self.soldiers.iter().filter(|soldier| soldier.hp <= 0) {
            let owner = &mut self.players[soldier.owner];
            owner.fallen += 1;
            owner.residents -= 1;
            owner.last_loss = Some(self.tick);
            if shaken.last() != Some(&soldier.squad) {
                shaken.push(soldier.squad);
            }
        }
        if shaken.is_empty() {
            return;
        }
        self.soldiers.retain(|soldier| soldier.hp > 0);
        for id in shaken {
            let Some(at) = self.squad_index(id) else {
                continue;
            };
            let squad = &self.squads[at];
            if self.members(id).is_empty() {
                let (owner, kind, anchor) = (squad.owner, squad.kind, squad.anchor);
                self.emit(EventKind::SquadLost, owner, anchor, kind.id());
                self.squads.remove(at);
                continue;
            }
            let castle = self.castle_center(squad.owner);
            let flees = squad.morale < ROUT_MORALE
                && squad.order != Order::Retreat
                && !squad.anchor.within(castle, REFUGE);
            self.assign_slots(at);
            if flees {
                self.rout(at);
            }
        }
    }

    /// Morale returns slowly in peace, faster and with fresh strength at the own castle.
    fn recover(&mut self, at: usize, center: Point) {
        let squad = &self.squads[at];
        if self.tick - squad.last_fight < RECOVER_AFTER {
            return;
        }
        let (id, owner, full) = (squad.id, squad.owner, squad.kind.data().hp);
        let at_home = center.within(self.castle_center(owner), REFUGE);
        let pause = if at_home { 5 } else { 20 };
        if self.tick % pause == 0 {
            let squad = &mut self.squads[at];
            squad.morale = (squad.morale + 1).min(FULL_MORALE);
        }
        if at_home && self.tick % SECOND == 0 {
            for soldier in self.members(id) {
                let hp = &mut self.soldiers[soldier].hp;
                *hp = (*hp + 1).min(full);
            }
        }
    }

    /// Hostile squads near the castle or another building of the player, nearest first.
    pub(crate) fn intruders(&self, player: usize) -> Vec<i32> {
        let castle = self.castle_center(player);
        let mut found: Vec<(i64, i32)> = (0..self.squads.len())
            .filter(|&at| self.squads[at].owner != player)
            .map(|at| (self.nearest_member(at, castle), self.squads[at].id))
            .filter(|(place, _)| self.is_at_home(player, *place))
            .map(|(place, id)| (place.dist2(castle), id))
            .collect();
        found.sort_unstable();
        found.into_iter().map(|(_, id)| id).collect()
    }

    /// Near the castle or another building of the player.
    fn is_at_home(&self, player: usize, place: Point) -> bool {
        const NEAR_BUILDING: i32 = 7 * UNIT;
        place.within(self.castle_center(player), CASTLE_ALARM)
            || self.buildings.iter().any(|building| {
                building.owner == player && building.center().within(place, NEAR_BUILDING)
            })
    }
}

/// The outside of a building, divided into places for one man each.
struct Wall {
    /// North-west corner and length of an edge, fixed point.
    corner: Point,
    edge: i32,
    is_taken: Vec<bool>,
}

impl Wall {
    fn new(building: &Building) -> Self {
        let edge = building.kind.data().size * UNIT;
        Self {
            corner: Point::new(building.x * UNIT, building.y * UNIT),
            edge,
            is_taken: vec![false; (4 * edge / ELBOW_ROOM) as usize],
        }
    }

    /// Point of the wall, `way` along it clockwise from the north-west corner.
    fn point(&self, way: i32) -> Point {
        let (side, along) = (way / self.edge, way % self.edge);
        let (x, y) = match side {
            0 => (along, 0),
            1 => (self.edge, along),
            2 => (self.edge - along, self.edge),
            _ => (0, self.edge - along),
        };
        Point::new(self.corner.x + x, self.corner.y + y)
    }

    fn place(&self, number: usize) -> Point {
        self.point(number as i32 * ELBOW_ROOM + ELBOW_ROOM / 2)
    }

    /// Takes the nearest free place, or shares the nearest one if all are taken.
    fn take(&mut self, from: Point) -> Point {
        let nearest = (0..self.is_taken.len())
            .min_by_key(|&number| (self.is_taken[number], self.place(number).dist2(from)))
            .unwrap_or(0);
        self.is_taken[nearest] = true;
        self.place(nearest)
    }

    /// A point well before this piece of the wall.
    fn outside(&self, place: Point) -> Point {
        let (x, y) = (place.x - self.corner.x, place.y - self.corner.y);
        let out = |at: i32| match at {
            0 => -UNIT / 2,
            _ if at == self.edge => UNIT / 2,
            _ => 0,
        };
        // On a corner this is the diagonal.
        Point::new(place.x + out(x), place.y + out(y))
    }

    /// The corner to walk around on the way from here to a place on another side.
    fn corner_towards(&self, from: Point, place: Point) -> Point {
        [
            (0, 0),
            (self.edge, 0),
            (0, self.edge),
            (self.edge, self.edge),
        ]
        .map(|(x, y)| self.outside(Point::new(self.corner.x + x, self.corner.y + y)))
        .into_iter()
        .filter(|corner| !corner.within(from, UNIT / 4))
        .min_by_key(|corner| corner.dist(from) + corner.dist(place))
        .unwrap_or(from)
    }
}
