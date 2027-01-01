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
use crate::reinforce::stays;
use crate::siege;
use crate::sim::{Building, Foe, Mark, Projectile, Sim, Squad};
use crate::walls::{CROWN_REACH, Piece, Trust};

/// Idle squads notice enemies at this distance.
const SIGHT: i32 = 7 * UNIT;
/// On the march only enemies on the way matter.
const MARCH_SIGHT: i32 = 7 * UNIT / 2;
/// Idle squads do not follow further than this from their place.
const LEASH: i32 = 10 * UNIT;
/// Within this distance everybody looks for his own opponent.
pub(crate) const CLOSE_IN: i32 = 9 * UNIT / 2;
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
        self.look_as(at);
        let is_outside = |point: Point| self.walk().tile_of(point).is_none();
        if is_outside(to) || meant.is_some_and(is_outside) {
            return Err(Reason::OutsideMap);
        }
        if let Some(tile) = self.walk().tile_of(to)
            && let Some(piece) = self.walls.on(tile)
            && (piece.owner == player || self.walk().is_crown_at(to))
            && piece.is_up
        {
            if !piece.part.data().has_crown {
                return Err(Reason::PalisadeNotWalkable);
            }
            let target = self.place_on_top(at, tile)?;
            self.may_go_to(player, target)?;
            self.squads[at].formation = Formation::Line;
            self.walk_away(id);
            self.give_order(at, Order::Move, None, target);
            return Ok(());
        }
        if self.is_beyond_water(at, meant.unwrap_or(to)) {
            return Err(Reason::MoatStopsGear);
        }
        if meant.is_some_and(|meant| self.free_target(at, meant).is_none()) {
            return Err(Reason::Unreachable);
        }
        let target = self.free_target(at, to).ok_or(Reason::Unreachable)?;
        self.may_go_to(player, target)?;
        self.walk_away(id);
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
            Foe::Wall(id) => self
                .piece(id)
                .filter(|piece| piece.is_up)
                .map(|piece| (piece.owner, self.walk().center(piece.tile as usize))),
            Foe::Gear(id) => self.gear(id).map(|gear| (gear.owner, gear.pos)),
        }
        .ok_or(Reason::UnknownTarget)?;
        if owner == player && !self.can_work_at(at, goal) {
            return Err(Reason::UnknownTarget);
        }
        if owner != player {
            self.needs_war()?;
        }
        self.may_go_to(player, place)?;
        let is_possible = self.has_way_to(at, goal)
            || self.can_shoot_at(at, goal)
            || (!matches!(goal, Foe::Wall(_)) && self.breach_for(at, goal, Trust::Open).is_some());
        if !is_possible {
            return Err(Reason::Unreachable);
        }
        self.let_go(id);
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

    pub(crate) fn has_way_to(&mut self, at: usize, foe: Foe) -> bool {
        self.key_to(at, foe)
            .is_some_and(|key| self.leads_to(at, key))
    }

    /// `FAR` without a way.
    fn way_to(&mut self, at: usize, foe: Foe) -> u32 {
        let here = self.walk().tile_of(self.squads[at].anchor);
        let Some((key, here)) = self.key_to(at, foe).zip(here) else {
            return FAR;
        };
        if !self.leads_to(at, key) {
            return FAR;
        }
        let field = self.field(key);
        self.way(&field, here)
    }

    fn key_to(&self, at: usize, foe: Foe) -> Option<FieldKey> {
        let anchor = self.squads[at].anchor;
        match foe {
            Foe::Building(id) => Some(FieldKey::Building(id)),
            Foe::Wall(id) => self
                .piece(id)
                .map(|piece| FieldKey::Tile(piece.tile as usize)),
            Foe::Squad(_) | Foe::Gear(_) => {
                let place = self.foe_place(foe, anchor);
                self.walk().tile_of(place).map(FieldKey::Tile)
            }
        }
    }

    /// Whether any way leads from the middle of a squad to the source of a field.
    fn leads_to(&mut self, at: usize, key: FieldKey) -> bool {
        let field = self.field(key);
        let ground = self.ground();
        let here = self.walk().tile_of(self.squads[at].anchor);
        here.is_some_and(|tile| field.borrow().leads_from(ground, ground.place(0, tile)))
    }

    /// Archers do not need a way to whoever stands on the other bank.
    fn can_shoot_at(&self, at: usize, foe: Foe) -> bool {
        let Squad { kind, anchor, .. } = self.squads[at];
        kind.data().shoots && anchor.within(self.foe_place(foe, anchor), self.range_of(at))
    }

    pub(crate) fn order_hold(&mut self, player: usize, id: i32, hold: bool) -> Result<(), Reason> {
        let at = self.own_squad(player, id)?;
        let order = if hold { Order::Hold } else { Order::Idle };
        let here = self.squads[at].anchor;
        // In peace nobody halts at the hostile castle on his way past it.
        if !stays(&self.squads[at]) {
            self.may_go_to(player, here)?;
        }
        self.give_order(at, order, None, here);
        Ok(())
    }

    pub(crate) fn order_retreat(&mut self, player: usize, id: i32) -> Result<(), Reason> {
        let at = self.own_squad(player, id)?;
        self.let_go(id);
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
        if formation != Formation::Line && self.belongs_on_top(at) {
            return Err(Reason::NoRoomForFormation);
        }
        self.squads[at].formation = formation;
        self.assign_slots(at);
        Ok(())
    }

    pub(crate) fn give_order(&mut self, at: usize, order: Order, goal: Option<Foe>, target: Point) {
        self.end_dousing(self.squads[at].id);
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
        self.walls.forget_places();
        self.assign_slots(at);
    }

    /// A place before the castle, or before a camp that is nearer, if there is a way to one.
    fn refuge(&self, at: usize) -> Option<Point> {
        if let Some(place) = self.camp_refuge(at) {
            return Some(place);
        }
        let squad = &self.squads[at];
        let castle = self.castle_center(squad.owner);
        self.free_target(at, castle.towards(squad.anchor, 4 * UNIT + CASTLE_EXTRA))
    }

    pub(crate) fn has_refuge(&self, at: usize) -> bool {
        self.refuge(at).is_some()
    }

    /// Whether a squad stands where `retreat` would send it, or as near as it gets.
    pub(crate) fn is_at_refuge(&self, at: usize) -> bool {
        const ROOM: i32 = UNIT;
        let anchor = self.squads[at].anchor;
        self.refuge(at)
            .is_none_or(|place| place.within(anchor, ROOM))
    }

    /// A place on the far side of the castle for a squad that is shot at, unless it is there.
    pub(crate) fn cover_behind_castle(&self, at: usize) -> Option<Point> {
        let squad = &self.squads[at];
        let archers = self.squad(squad.shot_by?)?.anchor;
        let castle = self.castle_center(squad.owner);
        let beyond = Point::new(2 * castle.x - archers.x, 2 * castle.y - archers.y);
        let place = castle.towards(beyond, 4 * UNIT + CASTLE_EXTRA);
        let place = self.free_target(at, place)?;
        (!place.within(squad.anchor, 4 * UNIT)).then_some(place)
    }

    pub(crate) fn retreat(&mut self, at: usize) {
        let castle = self.castle_center(self.squads[at].owner);
        let target = self.refuge(at).unwrap_or(castle);
        self.give_order(at, Order::Retreat, None, target);
    }

    /// Nearest point to `to` that can be reached and is not the place of another own squad.
    pub(crate) fn free_target(&self, at: usize, to: Point) -> Option<Point> {
        self.walk().tile_of(self.squads[at].anchor)?;
        if self.is_free_for(at, to) {
            return Some(to);
        }
        const RINGS: i32 = 9;
        let (x, y) = to.tile();
        let mut places: Vec<Point> = (y - RINGS..=y + RINGS)
            .flat_map(|ty| (x - RINGS..=x + RINGS).map(move |tx| Point::tile_center(tx, ty)))
            .filter(|&point| self.gets_to(at, point))
            .collect();
        places.sort_by_key(|point| point.dist2(to));
        let nearest = places.first().copied().filter(|point| {
            // A click into the river or a wall means the edge of it, not the other side.
            point.within(to, 4 * UNIT + CASTLE_EXTRA)
        })?;
        Some(
            places
                .into_iter()
                .find(|&point| !self.is_taken(at, point))
                .unwrap_or(nearest),
        )
    }

    /// Whether a squad gets to a point and no other own squad has its place there.
    pub(crate) fn is_free_for(&self, at: usize, point: Point) -> bool {
        self.gets_to(at, point) && !self.is_taken(at, point)
    }

    fn gets_to(&self, at: usize, point: Point) -> bool {
        let walk = self.walk();
        let from = walk.tile_of(self.squads[at].anchor);
        from.zip(walk.tile_of(point)).is_some_and(|(from, tile)| {
            walk[tile] > 0
                && !walk.is_crown_at(point)
                && (tile == from || self.is_way_between(from, tile))
        })
    }

    fn is_taken(&self, at: usize, point: Point) -> bool {
        const ROOM: i32 = 7 * UNIT / 4;
        let Squad { id, owner, .. } = self.squads[at];
        self.squads
            .iter()
            .any(|other| other.id != id && other.owner == owner && other.target.within(point, ROOM))
    }

    /// The formation starts again from where the soldiers are now.
    fn gather(&mut self, at: usize) {
        // On a crown the men stand in a row that may turn a corner.
        if self.squads[at].anchor == self.squads[at].target
            && self.is_on_top(at)
            && self.belongs_on_top(at)
        {
            return;
        }
        let center = self.squad_center(at);
        let members = self.members(self.squads[at].id);
        if !self.walk().crowns().is_empty() {
            // The middle between men on both sides of a wall is a place none of them can get to.
            let nearest = self.nearest_member(at, center);
            let is_level = path::can_stand(self.walk(), center)
                && path::walkable_line(self.walk(), nearest, center);
            self.squads[at].anchor = if is_level { center } else { nearest };
            return;
        }
        let anchor = if path::can_stand(self.walk(), center) {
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
        squad.foe.is_some() || self.has_just_fought(at)
    }

    pub(crate) fn has_just_fought(&self, at: usize) -> bool {
        self.tick - self.squads[at].last_fight < RECOVER_AFTER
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
        self.step_charges(&crowd);
        // Nobody always strikes first.
        let count = self.squads.len();
        for turn in 0..count {
            let at = if self.tick % 2 == 0 {
                turn
            } else {
                count - 1 - turn
            };
            self.look_as(at);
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
            Foe::Building(id) => self
                .building(id)
                .is_some_and(|building| self.still_stands(building)),
            Foe::Wall(id) => self.piece(id).is_some(),
            Foe::Gear(id) => self.gear(id).is_some(),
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
            _ if self.serves(squad.id) => None,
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
                    .or_else(|| on_leash(self, self.gear_in_sight(at, center)))
                    .or_else(|| on_leash(self, self.building_in_sight(at, center)))
                    .or_else(|| self.attacker_of_castle(at, centers))
                    .filter(|&foe| !self.is_behind_wall(at, foe, centers[at]))
            }
            Order::Attack => match squad
                .goal
                .filter(|&goal| self.has_purpose(squad.owner, goal))
            {
                None => {
                    // The work is done, stay here. Sappers go on with the same wall.
                    let next = self.next_to_mend(at).map(Foe::Wall);
                    let Squad { owner, anchor, .. } = self.squads[at];
                    if next.is_none() && self.may_go_to(owner, anchor).is_err() {
                        self.retreat(at);
                        return;
                    }
                    let place = next.map_or(center, |next| self.foe_place(next, center));
                    let order = next.map_or(Order::Idle, |_| Order::Attack);
                    self.give_order(at, order, next, place);
                    next
                }
                Some(Foe::Building(id)) => self
                    .enemy_in_sight(at, centers, CLOSE_IN)
                    .or(Some(Foe::Building(id))),
                Some(goal @ Foe::Squad(_)) if !self.is_worth_following(at, goal) => {
                    let post = squad.post;
                    self.give_order(at, Order::Idle, None, post);
                    self.squads[at].target = post;
                    None
                }
                goal => goal,
            },
        };
        let owner = self.squads[at].owner;
        let foe = self
            .or_wall(at, foe)
            .filter(|&foe| !(self.is_truce() && self.is_hostile(owner, foe)));
        let had = self.squads[at].foe;
        self.squads[at].foe = foe;
        if foe.is_none() && had.is_some() && self.squads[at].order != Order::Attack {
            self.gather(at);
            self.assign_slots(at);
        }
    }

    /// Whoever cannot get to his goal breaks the wall before it, or the one his goal stands on.
    fn or_wall(&mut self, at: usize, foe: Option<Foe>) -> Option<Foe> {
        if self.walls.pieces.is_empty() {
            return foe;
        }
        let squad = &self.squads[at];
        let id = squad.id;
        let goal = squad.goal.filter(|_| squad.order == Order::Attack);
        let Some(goal @ (Foe::Squad(_) | Foe::Building(_))) = goal else {
            self.end_siege(id);
            return foe;
        };
        if foe != Some(goal) {
            self.pause_siege(id);
            return foe;
        }
        let begun = squad.foe.filter(|&had| match had {
            Foe::Wall(id) => self.piece(id).is_some(),
            _ => false,
        });
        // Over a ladder he gets there as well, and by his own stairs to whoever came over one.
        let under = match goal {
            Foe::Squad(id) => self.piece_under(id),
            _ => None,
        };
        let is_own = under
            .and_then(|id| self.piece(id))
            .is_some_and(|piece| piece.owner == squad.owner);
        let is_way_up =
            is_own || self.walls.craft.shown[squad.owner] && self.way_to(at, goal) != FAR;
        let squad = &self.squads[at];
        if let Some(under) = under.filter(|_| !is_way_up) {
            let is_archer = squad.kind.data().shoots;
            return (!is_archer)
                .then(|| begun.unwrap_or(Foe::Wall(under)))
                .or(foe);
        }
        if self.can_shoot_at(at, goal) {
            self.end_siege(id);
            return foe;
        }
        let way = self.way_to(at, goal);
        if let Some(piece) = self.breaks_through(at, goal, way) {
            return Some(Foe::Wall(piece));
        }
        if way != FAR {
            return foe;
        }
        begun
            .or_else(|| self.breach_for(at, goal, Trust::Open).map(Foe::Wall))
            .or(foe)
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
            Foe::Wall(id) => self
                .piece(id)
                .map(|piece| self.walks[0].center(piece.tile as usize)),
            Foe::Gear(id) => self.gear(id).map(|gear| gear.pos),
        }
        .unwrap_or(Point::new(0, 0))
    }

    fn enemy_in_sight(&self, at: usize, centers: &[Point], sight: i32) -> Option<Foe> {
        if self.is_truce() {
            return None;
        }
        let squad = &self.squads[at];
        let is_archer = squad.kind.data().shoots;
        let sight = if is_archer {
            sight.max(self.range_of(at))
        } else {
            sight
        };
        (0..self.squads.len())
            .filter(|&other| self.squads[other].owner != squad.owner)
            .map(|other| (other, self.nearest_member(other, centers[at])))
            .filter(|(_, place)| centers[at].within(*place, sight))
            .filter(|(_, place)| is_archer || path::walkable_line(self.walk(), centers[at], *place))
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
        let here = self.walk().tile_of(self.squads[at].anchor)?;
        let there = self
            .walk()
            .tile_of(self.nearest_member(shooter, self.squads[at].anchor))?;
        let field = self.field(FieldKey::Tile(there));
        let way = self.way_within(&field, here, LONGEST_WAY);
        (way <= LONGEST_WAY).then_some(Foe::Squad(id))
    }

    /// Nobody watches how gear is brought to his walls.
    fn gear_in_sight(&self, at: usize, center: Point) -> Option<Foe> {
        let owner = self.squads[at].owner;
        let gear = self.walls.craft.gear.iter();
        gear.filter(|gear| gear.owner != owner && gear.pos.within(center, SIGHT))
            .filter(|gear| path::walkable_line(self.walk(), center, gear.pos))
            .min_by_key(|gear| (gear.pos.dist2(center), gear.id))
            .map(|gear| Foe::Gear(gear.id))
    }

    fn building_in_sight(&self, at: usize, center: Point) -> Option<Foe> {
        let owner = self.squads[at].owner;
        self.buildings
            .iter()
            .filter(|building| building.owner != owner && self.still_stands(building))
            .map(|building| (center.dist(building.nearest_point(center)), building))
            .filter(|(distance, building)| {
                *distance <= SIGHT - UNIT
                    && path::walkable_line(
                        self.walk(),
                        center,
                        building.nearest_point(center).towards(center, UNIT / 4),
                    )
            })
            .min_by_key(|(distance, building)| (*distance, building.id))
            .map(|(_, building)| Foe::Building(building.id))
    }

    /// Whether the men stay on the crown they were sent to. Whoever was told to attack somebody
    /// on a crown goes there instead of waiting for him.
    fn keeps_crown(&self, at: usize) -> bool {
        self.squads[at].order != Order::Attack && self.belongs_on_top(at)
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
                    && path::walkable_line(self.walk(), centers[at], place);
                // Around a corner, but already among each other.
                let in_melee = centers[at].within(place, 2 * UNIT);
                let in_range = self.squads[at].kind.data().shoots
                    && centers[at].within(place, self.range_of(at));
                // In a fight everybody goes for the nearest enemy, who may stand on another side
                // than the foe. Without this the squad would turn around at every step.
                let goes_on = was_engaged && self.enemy_in_sight(at, centers, LET_GO).is_some();
                // Nobody leaves the crown without an order.
                if near || in_range || in_melee || goes_on || self.keeps_crown(at) {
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
                let block = Block::building(&self.buildings[building]);
                if centers[at].within(block.nearest_point(centers[at]), CLOSE_IN) {
                    self.storm(at, block, crowd);
                } else if !self.gives_up(at, FieldKey::Building(id)) {
                    self.march(at, FieldKey::Building(id), None);
                    self.keep_formation(at, FieldKey::Building(id), crowd);
                }
            }
            Some(Foe::Wall(id)) => {
                let Some(piece) = self.piece(id) else {
                    return;
                };
                let block = Block::piece(piece, self.walks[0].place_of(piece.tile as usize));
                let wall = block.nearest_point(centers[at]);
                if centers[at].within(wall, CLOSE_IN) {
                    self.storm(at, block, crowd);
                } else if !self.gives_up(at, block.key) {
                    self.march(at, block.key, None);
                    self.keep_formation(at, block.key, crowd);
                }
            }
            Some(Foe::Gear(id)) => {
                let Some(place) = self.gear(id).map(|gear| gear.pos) else {
                    return;
                };
                let block = Block::gear(id, place, self.walks[0].size());
                if centers[at].within(place, CLOSE_IN) {
                    self.storm(at, block, crowd);
                } else if !self.gives_up(at, block.key) {
                    self.march(at, block.key, None);
                    self.keep_formation(at, block.key, crowd);
                }
            }
            None => self.follow_order(at, centers, crowd),
        }
    }

    fn chase(&mut self, at: usize, prey: Point, crowd: &mut Crowd) {
        let known = self.walk().center(self.squads[at].chase_tile);
        let is_shut_off = |sim: &mut Self| {
            let key = FieldKey::Tile(sim.squads[at].chase_tile);
            !sim.walls.is_empty() && !sim.leads_to(at, key)
        };
        if (!known.within(prey, 2 * UNIT) || is_shut_off(self))
            && let Some(tile) = self.walk().tile_of(prey)
        {
            self.squads[at].chase_tile = tile;
            // The nearest man can be behind the wall on which the others stand.
            if is_shut_off(self)
                && let Some(Foe::Squad(id)) = self.squads[at].foe
                && let Some(piece) = self.piece_under(id).and_then(|id| self.piece(id))
            {
                self.squads[at].chase_tile = piece.tile as usize;
            }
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
        // A fire burns down, then the way is open again.
        if self.may_way_open() || order != Order::Attack || goal != foe || self.leads_to(at, key) {
            return false;
        }
        if self.leave_blocked_ground(at) {
            return false;
        }
        // Only a gate was shut: the next look finds the wall to break.
        let is_shut_out = matches!(goal, Some(goal @ (Foe::Squad(_) | Foe::Building(_)))
            if self.breach_for(at, goal, Trust::Open).is_some());
        if is_shut_out {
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
            Some(Foe::Wall(id)) => self
                .piece(id)
                .map(|piece| FieldKey::Tile(piece.tile as usize)),
            Some(Foe::Gear(id)) => self
                .gear(id)
                .and_then(|gear| self.walk().tile_of(gear.pos))
                .map(FieldKey::Tile),
            None => self.walk().tile_of(squad.target).map(FieldKey::Tile),
        }
    }

    fn follow_order(&mut self, at: usize, centers: &[Point], crowd: &mut Crowd) {
        let squad = &self.squads[at];
        let target = squad.target;
        let Some(tile) = self.walk().tile_of(target) else {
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
            let here = self.walk().tile_of(anchor);
            if here.is_some_and(|tile| self.way(&field, tile) == FAR) {
                if self.may_way_open() {
                    return;
                }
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
        if path::can_stand(self.walk(), anchor) {
            return false;
        }
        let nearest = self
            .members(id)
            .map(|soldier| self.soldiers[soldier].pos)
            .filter(|&pos| path::can_stand(self.walk(), pos))
            .min_by_key(|pos| pos.dist2(anchor));
        if let Some(pos) = nearest {
            self.squads[at].anchor = pos;
            self.assign_slots(at);
        }
        nearest.is_some()
    }

    /// Members of all hostile squads close enough to matter this step.
    fn enemies_near(&self, at: usize, centers: &[Point]) -> Vec<usize> {
        if self.is_truce() {
            return Vec::new();
        }
        let reach = self.range_of(at) + 5 * UNIT;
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
        let shoots = self.soldiers[soldier].kind.data().shoots;
        enemies
            .iter()
            .copied()
            .filter(|&enemy| self.soldiers[enemy].hp > 0)
            .filter(|&enemy| shoots || self.are_level(soldier, enemy))
            .min_by_key(|&enemy| self.soldiers[enemy].pos.dist2(pos))
    }

    fn reaches(&self, soldier: usize, enemy: usize) -> bool {
        let soldier = &self.soldiers[soldier];
        let data = soldier.kind.data();
        let more = data.shoots && self.walls.is_up(soldier.id);
        let range = data.range + i32::from(more) * CROWN_REACH;
        soldier.pos.within(self.soldiers[enemy].pos, range)
    }

    /// Both on the ground or both on a crown.
    fn are_level(&self, one: usize, other: usize) -> bool {
        self.walls.is_up(self.soldiers[one].id) == self.walls.is_up(self.soldiers[other].id)
    }

    /// Everybody looks for the nearest enemy.
    fn fight(&mut self, at: usize, centers: &[Point], crowd: &mut Crowd) {
        let mut enemies = self.enemies_near(at, centers);
        // A charge goes past everybody else.
        if let Some(goal) = self.charges_at(self.squads[at].id) {
            enemies.retain(|&enemy| self.soldiers[enemy].squad == goal);
        }
        // On a crown everybody stays in his place.
        let target = self.squads[at].target;
        let post = (self.keeps_crown(at))
            .then(|| self.walk().tile_of(target).map(FieldKey::Tile))
            .flatten();
        let speed =
            self.squads[at].kind.data().speed * self.squads[at].formation.data().speed / 100;
        for soldier in self.members(self.squads[at].id) {
            if self.dodges_bees(at, soldier, crowd) {
                continue;
            }
            let Some(enemy) = self.nearest_enemy(soldier, &enemies) else {
                if post.is_none() && self.follows_to_other_level(soldier, &enemies, speed, crowd) {
                    continue;
                }
                self.soldiers[soldier].activity = Activity::Stand;
                continue;
            };
            if let Some(key) = post {
                if self.reaches(soldier, enemy) {
                    self.attack(at, soldier, enemy);
                } else {
                    self.step_to_slot(at, soldier, key, crowd);
                }
                continue;
            }
            if self.reaches(soldier, enemy) {
                self.attack(at, soldier, enemy);
                self.make_elbow_room(soldier, self.soldiers[enemy].pos, crowd);
                continue;
            }
            let (pos, goal) = (self.soldiers[soldier].pos, self.soldiers[enemy].pos);
            let goal = if path::walkable_line(self.walk(), pos, goal) {
                goal
            } else if let Some(tile) = self.walk().tile_of(goal) {
                let field = self.field(FieldKey::Tile(tile));
                self.way_ahead(&field, pos)
            } else {
                pos
            };
            self.step_soldier(soldier, goal, speed, crowd);
        }
        self.gather(at);
    }

    /// Once ladders lead up, enemies above and below each other look for a way to meet.
    fn follows_to_other_level(
        &mut self,
        soldier: usize,
        enemies: &[usize],
        speed: i32,
        crowd: &mut Crowd,
    ) -> bool {
        if self.walls.craft.shown == [false; 2] {
            return false;
        }
        let pos = self.soldiers[soldier].pos;
        let nearest = enemies
            .iter()
            .map(|&enemy| &self.soldiers[enemy])
            .filter(|enemy| enemy.hp > 0)
            .min_by_key(|enemy| enemy.pos.dist2(pos));
        let Some(tile) = nearest.and_then(|enemy| self.walk().tile_of(enemy.pos)) else {
            return false;
        };
        let field = self.field(FieldKey::Tile(tile));
        let goal = self.way_ahead(&field, pos);
        self.step_soldier(soldier, goal, speed, crowd);
        true
    }

    /// Attacks a building from all sides. Everybody looks for a free piece of the wall.
    fn storm(&mut self, at: usize, target: Block, crowd: &mut Crowd) {
        /// Whoever cannot get to his piece strikes where he stands.
        const HEMMED_IN: i32 = 30;
        /// From behind his comrades he reaches this far.
        const SECOND_ROW: i32 = 3 * UNIT / 4;
        let speed = self.squads[at].kind.data().speed;
        let mut wall = Wall::new(&target);
        for squad in &self.squads {
            let is_other = squad.id != self.squads[at].id;
            if squad.foe == Some(target.foe) && is_other {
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
            if self.dodges_bees(at, soldier, crowd) {
                continue;
            }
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
                self.attack_building(at, soldier, target.foe, nearest);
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
            let goal = if path::walkable_line(self.walk(), pos, before_wall) {
                before_wall
            } else if pos.within(nearest, 2 * UNIT) {
                wall.corner_towards(pos, place)
            } else {
                let field = self.field(target.key);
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
        let shoots =
            data.shoots && (!pos.within(goal, UNIT / 2) || !self.are_level(soldier, enemy));
        self.squads[squad].last_fight = self.tick;
        self.end_run_up(self.squads[squad].id);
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

    fn attack_building(&mut self, squad: usize, soldier: usize, foe: Foe, wall: Point) {
        let owner = self.squads[squad].owner;
        let (mark, is_work) = match foe {
            Foe::Building(id) => (Mark::Building(id), self.is_own_building(owner, id)),
            Foe::Wall(id) => (Mark::Wall(id), self.is_own_wall(owner, id)),
            Foe::Gear(id) => (Mark::Gear(id), false),
            Foe::Squad(_) => return,
        };
        let kind = self.squads[squad].kind;
        let data = kind.data();
        let pos = self.soldiers[soldier].pos;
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
            match mark {
                Mark::Building(id) => self.lend_a_hand(id),
                Mark::Wall(id) => self.mend_wall(id),
                Mark::Soldier(_) | Mark::Gear(_) => {}
            }
            return;
        }
        let worn_minutes = (self.tick - WEAR_FROM).max(0) / MINUTE;
        let wear = (worn_minutes * WEAR_PERCENT_PER_MINUTE).min(WEAR_MOST_PERCENT);
        let storm = self.storm_percent(owner, foe);
        let mut damage = data.damage * data.siege * (100 + wear) / 100 * storm;
        let harm = self.wall_harm(foe);
        if harm < 100 {
            // So small that the rest would count for much: now and then a point more.
            damage = damage * harm / 100 + self.rng.range(0, 9_999);
        }
        let damage = (damage / 10_000).max(i32::from(harm == 100));
        if let Mark::Gear(id) = mark
            && !data.shoots
        {
            self.hurt_gear(id, siege::hack(kind));
        } else if data.shoots {
            let id = self.squads[squad].id;
            self.shoot(owner, id, pos, wall, mark, damage * 100);
        } else {
            self.hurt_mark(mark, damage);
        }
    }

    fn hurt_mark(&mut self, mark: Mark, damage: i32) {
        match mark {
            Mark::Building(id) => self.hurt_building(id, damage),
            Mark::Wall(id) => self.hurt_wall(id, damage),
            Mark::Gear(id) => self.hurt_gear(id, damage),
            Mark::Soldier(_) => {}
        }
    }

    fn wall_harm(&self, foe: Foe) -> i32 {
        match foe {
            Foe::Wall(id) => self.piece(id).map_or(100, |piece| piece.part.data().harm),
            _ => 100,
        }
    }

    /// Damage in percent, depending on how many men storm the same castle.
    fn storm_percent(&self, owner: usize, foe: Foe) -> i32 {
        let Foe::Building(building) = foe else {
            return FULL_STORM_PERCENT;
        };
        if self
            .building(building)
            .is_none_or(|building| building.kind != Kind::Castle)
        {
            return 100;
        }
        let men: usize = self
            .squads
            .iter()
            .filter(|squad| squad.owner == owner && squad.foe == Some(foe))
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
        let is_truce = self.is_truce();
        for at in 0..self.buildings.len() {
            let building = &mut self.buildings[at];
            let Some(shooter) = building.kind.data().shooter else {
                continue;
            };
            building.cooldown = (building.cooldown - 1).max(0);
            if is_truce || building.cooldown > 0 || !building.is_finished() {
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
                Mark::Building(_) | Mark::Wall(_) | Mark::Gear(_) => {
                    self.hurt_mark(arrow.mark, arrow.damage / 100)
                }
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
                        let is_at_wall = matches!(
                            self.squads[squad].foe,
                            Some(Foe::Building(_) | Foe::Wall(_) | Foe::Gear(_))
                        ) && soldier.activity == Activity::Fight;
                        if is_at_wall {
                            harm = harm.max(100);
                        }
                        let mut roof = self.roof_over(at);
                        if self.falls_from_hoarding(arrow.owner, arrow.from, soldier.pos) {
                            (harm, roof) = (harm.max(100), 100);
                        }
                        let harm = harm * self.cover(soldier.id, arrow.squad) / 100 * roof / 100;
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
        self.alert(EventKind::UnderAttack, owner, pos);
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

    pub(crate) fn hurt_building(&mut self, id: i32, damage: i32) {
        let Some(at) = self.building_index(id) else {
            return;
        };
        self.harm_building(at, damage);
        let (owner, center) = (self.buildings[at].owner, self.buildings[at].center());
        self.players[1 - owner].harm_done += damage;
        self.alert(EventKind::UnderAttack, owner, center);
    }

    /// A fight far away must not hide that the own town is attacked.
    pub(crate) fn alert(&mut self, kind: EventKind, player: usize, at: Point) {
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
            self.emit(kind, player, at, 0);
        }
    }

    // ---- Afterwards ----

    /// Takes the fallen from the field and lets shaken squads retreat.
    fn bury(&mut self) {
        let mut shaken: Vec<i32> = Vec::new();
        for soldier in self.soldiers.iter().filter(|soldier| soldier.hp <= 0) {
            let is_hired = self.is_hired(soldier.id);
            let owner = &mut self.players[soldier.owner];
            owner.fallen += 1;
            if !is_hired {
                owner.residents -= 1;
                owner.last_loss = Some(self.tick);
            }
            if shaken.last() != Some(&soldier.squad) {
                shaken.push(soldier.squad);
            }
        }
        if shaken.is_empty() {
            return;
        }
        self.soldiers.retain(|soldier| soldier.hp > 0);
        self.forget_hired();
        self.clear_crowns();
        for id in shaken {
            let Some(at) = self.squad_index(id) else {
                continue;
            };
            let squad = &self.squads[at];
            if self.members(id).is_empty() {
                let (owner, kind, anchor) = (squad.owner, squad.kind, squad.anchor);
                self.emit(EventKind::SquadLost, owner, anchor, kind.id());
                self.squads.remove(at);
                self.forget_charges();
                continue;
            }
            let flees = squad.morale < ROUT_MORALE
                && squad.order != Order::Retreat
                && !self.is_in_refuge(squad.owner, squad.anchor);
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
        let at_home = self.is_in_refuge(owner, center);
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

    /// Hostile squads near the castle or another building of the player, nearest first. In peace
    /// nobody is one.
    pub(crate) fn intruders(&self, player: usize) -> Vec<i32> {
        if self.is_truce() {
            return Vec::new();
        }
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
                building.owner == player
                    && building.kind != Kind::Camp
                    && building.center().within(place, NEAR_BUILDING)
            })
    }
}

/// Something square that is stormed: a building or a piece of a wall.
#[derive(Clone, Copy)]
struct Block {
    foe: Foe,
    key: FieldKey,
    x: i32,
    y: i32,
    size: i32,
}

impl Block {
    fn building(building: &Building) -> Self {
        Self {
            foe: Foe::Building(building.id),
            key: FieldKey::Building(building.id),
            x: building.x,
            y: building.y,
            size: building.kind.data().size,
        }
    }

    fn piece(piece: &Piece, (x, y): (i32, i32)) -> Self {
        Self {
            foe: Foe::Wall(piece.id),
            key: FieldKey::Tile(piece.tile as usize),
            x,
            y,
            size: 1,
        }
    }

    /// The tile gear stands on.
    fn gear(id: i32, place: Point, land: i32) -> Self {
        let (x, y) = place.tile();
        Self {
            foe: Foe::Gear(id),
            key: FieldKey::Tile((y * land + x) as usize),
            x,
            y,
            size: 1,
        }
    }

    fn nearest_point(&self, from: Point) -> Point {
        let (x, y, edge) = (self.x * UNIT, self.y * UNIT, self.size * UNIT);
        Point::new(from.x.clamp(x, x + edge), from.y.clamp(y, y + edge))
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
    fn new(block: &Block) -> Self {
        let edge = block.size * UNIT;
        Self {
            corner: Point::new(block.x * UNIT, block.y * UNIT),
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
