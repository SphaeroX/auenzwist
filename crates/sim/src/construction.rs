//! Building, demolishing and training.

use crate::data::{
    CASTLE_EXTRA, CASTLE_REACH, CASTLE_SIZE, DEMOLISH_REFUND_PERCENT, EventKind, Goods, Kind,
    MAX_SLOPE_PER_TILE, QUEUE_LIMIT, Reason, STOREHOUSE_REACH, Site, Stall, Troop, Ware,
};
use crate::field::FieldKey;
use crate::ground::Place;
use crate::map::Terrain;
use crate::math::{Point, UNIT};
use crate::path::STEP;
use crate::sim::{Building, Sim};
use std::ops::RangeInclusive;

/// Tiles before the gate, across and along the road, where the computer builds only in need.
const GATE_SQUARE: (i32, i32) = (6, 4);
/// The same for its road on through a ring of palisades: four tiles stay free beyond the ring.
const GATE_ROAD: (i32, i32) = (4, 7);
/// For the computer a tile nearer to the enemy than its castle is as bad as this part of a tile
/// more to walk.
const DANGER_PART: i32 = 2;
/// Worse than any way to a landing with a current.
const STILL_WATER: i32 = 100_000;
/// Worse than any score of a place that is not in the way.
const FAR_OFF: i32 = 1_000_000;

impl Sim {
    pub fn can_place(&self, player: i32, kind: i32, x: i32, y: i32, rotation: i32) -> Reason {
        let Some(player) = usize::try_from(player).ok().filter(|player| *player < 2) else {
            return Reason::UnknownTarget;
        };
        self.check_place(player, kind, x, y, rotation)
            .err()
            .unwrap_or(Reason::Ok)
    }

    fn check_place(
        &self,
        player: usize,
        kind: i32,
        x: i32,
        y: i32,
        rotation: i32,
    ) -> Result<Kind, Reason> {
        if self.winner.is_some() {
            return Err(Reason::MatchOver);
        }
        let kind = Kind::from_id(kind)
            .filter(|kind| *kind != Kind::Castle && (0..4).contains(&rotation))
            .ok_or(Reason::UnknownTarget)?;
        self.allows_kind(player, kind)?;
        self.check_ground(player, kind, x, y)?;
        if !self.leaves_ways_open(player, kind, (x, y), None) {
            return Err(Reason::Unreachable);
        }
        if self.bill(player, &kind.data().cost).is_none() {
            return Err(Reason::NotEnoughGoods);
        }
        Ok(kind)
    }

    /// Everything except goods and open ways.
    pub(crate) fn check_ground(
        &self,
        player: usize,
        kind: Kind,
        x: i32,
        y: i32,
    ) -> Result<(), Reason> {
        let size = kind.data().size;
        let inside = |at: i32| at >= 0 && at <= self.map.size - size;
        if !inside(x) || !inside(y) {
            return Err(Reason::OutsideMap);
        }
        // A camp stands wherever its squad is.
        if kind != Kind::Camp && !self.is_in_reach(player, x, y, size) {
            return Err(Reason::TooFarFromCastle);
        }
        let plot = || self.map.footprint(x, y, size);
        let terrain = || plot().map(|tile| self.map.terrain[tile]);
        if terrain().any(Terrain::is_wet) {
            return Err(Reason::NotOnWater);
        }
        if terrain().any(|terrain| terrain != Terrain::Grass)
            || self.is_on_market(x, y, size)
            || self.is_occupied(x, y, size)
        {
            return Err(Reason::Blocked);
        }
        if self.map.slope(x, y, size) > MAX_SLOPE_PER_TILE * size {
            return Err(Reason::TooSteep);
        }
        if self.map.has_site(kind, x, y) {
            return Ok(());
        }
        Err(match kind.data().site {
            Site::Near(Terrain::Forest) => Reason::NeedsForest,
            Site::Near(Terrain::Stone) => Reason::NeedsStone,
            Site::Near(_) => Reason::NeedsIron,
            Site::Shore | Site::Anywhere => Reason::NeedsShore,
        })
    }

    pub(crate) fn is_in_reach(&self, player: usize, x: i32, y: i32, size: i32) -> bool {
        let center = Point::new(x * UNIT + size * UNIT / 2, y * UNIT + size * UNIT / 2);
        self.buildings.iter().any(|building| {
            building.owner == player
                && building
                    .reach()
                    .is_some_and(|reach| building.center().within(center, reach))
        })
    }

    /// Buildings keep one tile of distance, so there is always a lane between them.
    fn is_occupied(&self, x: i32, y: i32, size: i32) -> bool {
        let near_building = self.buildings.iter().any(|other| {
            let other_size = other.kind.data().size;
            x <= other.x + other_size
                && other.x <= x + size
                && y <= other.y + other_size
                && other.y <= y + size
        });
        let mut plot = self.map.footprint(x, y, size);
        near_building
            || plot.any(|tile| self.walls.on(tile).is_some() || self.moat_on(tile).is_some())
            || self.soldiers.iter().any(|soldier| {
                let (sx, sy) = soldier.pos.tile();
                (x..x + size).contains(&sx) && (y..y + size).contains(&sy)
            })
    }

    /// No building and no squad may be cut off from the castles. The computer looks ahead: it
    /// counts its pieces of walls that are `coming` as well, and needs a way to the plot itself.
    pub(crate) fn leaves_ways_open(
        &self,
        player: usize,
        kind: Kind,
        (x, y): (i32, i32),
        coming: Option<&[usize]>,
    ) -> bool {
        let size = kind.data().size;
        let ground = self.ground_of(player);
        let places = |tiles: &mut dyn Iterator<Item = usize>| -> Vec<Place> {
            tiles.map(|tile| ground.place(0, tile)).collect()
        };
        let castle = places(&mut self.map.castle_tiles(self.side_of(player)).into_iter());
        let before = (!self.walls.is_empty()).then(|| ground.reached_without(&castle, &[]));
        let coming_tiles = coming.unwrap_or_default().iter().copied();
        let plot = places(&mut self.map.footprint(x, y, size).chain(coming_tiles));
        let reached = ground.reached_without(&castle, &plot);
        let is_reached = |tile: usize| {
            let at = ground.place(0, tile);
            reached[at] || before.as_ref().is_some_and(|before| !before[at])
        };
        let has_way = |reached: &[bool], (x, y): (i32, i32), size: i32| {
            self.map.around(x, y, size, 1).any(|(x, y)| {
                let tile = self.walks[0].index(x, y);
                tile.is_some_and(|tile| reached[ground.place(0, tile)])
            })
        };
        // What a wall had cut off before is no reason to refuse.
        let stays_open = |at: (i32, i32), size: i32| {
            let had_none = |before: &Vec<bool>| !has_way(before, at, size);
            has_way(&reached, at, size) || before.as_ref().is_some_and(had_none)
        };
        let is_plot_open = match coming {
            Some(_) => has_way(&reached, (x, y), size),
            None => stays_open((x, y), size),
        };
        is_plot_open
            && self
                .buildings
                .iter()
                .all(|other| stays_open((other.x, other.y), other.kind.data().size))
            && self
                .soldiers
                .iter()
                .all(|soldier| self.walks[0].tile_of(soldier.pos).is_none_or(is_reached))
    }

    pub(crate) fn can_pay(&self, player: usize, cost: &Goods) -> bool {
        let goods = &self.players[player].goods;
        goods.iter().zip(cost).all(|(have, need)| have >= need)
    }

    pub(crate) fn pay(&mut self, player: usize, cost: &Goods) {
        let owner = &mut self.players[player];
        for (good, amount) in cost.iter().enumerate() {
            owner.goods[good] -= amount;
            owner.spent[good] += amount;
        }
        self.fit_table(player);
    }

    pub(crate) fn receive(&mut self, player: usize, goods: &Goods) {
        let owner = &mut self.players[player];
        for (good, amount) in goods.iter().enumerate() {
            owner.goods[good] += amount;
            owner.received[good] += amount;
        }
    }

    pub(crate) fn build(
        &mut self,
        player: usize,
        kind: i32,
        x: i32,
        y: i32,
        rotation: i32,
    ) -> Result<(), Reason> {
        let kind = self.check_place(player, kind, x, y, rotation)?;
        let cost = kind.data().cost;
        let bill = self.bill(player, &cost).ok_or(Reason::NotEnoughGoods)?;
        let id = self.add_building(player, kind, x, y, rotation, false);
        self.settle(player, &bill, &[id], &cost);
        Ok(())
    }

    /// Puts a building on the map without any check. Rules are in `build`.
    pub fn add_building(
        &mut self,
        owner: usize,
        kind: Kind,
        x: i32,
        y: i32,
        rotation: i32,
        finished: bool,
    ) -> i32 {
        let id = self.new_id();
        let mut building = Building {
            id,
            kind,
            owner,
            x,
            y,
            rotation,
            hp: kind.data().hp / 10,
            built: 0,
            priority: false,
            queue: Vec::new(),
            training_ticks: 0,
            stall: Stall::UnderConstruction,
            cooldown: 0,
            is_piled: false,
            supply: 0,
            ready: 0,
            makes_arms: false,
            tools_until: 0,
            starving_since: None,
            cargo: (kind == Kind::Landing).then_some(Ware::Cloth),
            reserve: 0,
            next_raft: 0,
        };
        if finished {
            building.built = building.work_needed();
            building.hp = kind.data().hp;
            building.stall = Stall::None;
        }
        self.clear_rubble(&building.tiles_on(self.map.size).collect::<Vec<_>>());
        self.buildings.push(building);
        self.ways_changed();
        id
    }

    pub(crate) fn remove_building(&mut self, id: i32) {
        let camp = self.building(id).filter(|b| b.kind == Kind::Camp).cloned();
        self.buildings.retain(|building| building.id != id);
        self.dismiss_workers(id);
        self.ways_changed();
        if let Some(camp) = camp {
            self.forget_camp(&camp);
        }
    }

    pub(crate) fn demolish(&mut self, player: usize, id: i32) -> Result<(), Reason> {
        let line = self
            .demolish_line(player, id)
            .or_else(|| self.demolish_moat(player, id));
        if let Some(done) = line.or_else(|| self.demolish_wall(player, id)) {
            return done;
        }
        let at = self.own_building(player, id)?;
        let building = self.buildings[at].clone();
        if building.kind == Kind::Castle {
            return Err(Reason::CannotDemolish);
        }
        let cost = building.kind.data().cost;
        let refund = if building.is_finished() {
            cost.map(|amount| amount * DEMOLISH_REFUND_PERCENT / 100)
        } else {
            self.refund_of(id, &cost)
        };
        self.receive(player, &refund);
        self.refund_queue(player, &building.queue);
        self.clear_out(&building);
        self.remove_building(id);
        Ok(())
    }

    pub(crate) fn refund_queue(&mut self, player: usize, queue: &[Troop]) {
        for troop in queue {
            self.receive(player, &troop.data().cost);
        }
    }

    pub(crate) fn train(&mut self, player: usize, id: i32, troop: i32) -> Result<(), Reason> {
        let at = self.own_building(player, id)?;
        let troop = Troop::from_id(troop).ok_or(Reason::UnknownTarget)?;
        let barracks = &self.buildings[at];
        if barracks.kind != Kind::Barracks {
            return Err(Reason::UnknownTarget);
        }
        if !barracks.is_finished() {
            return Err(Reason::NotFinished);
        }
        if barracks.queue.len() >= QUEUE_LIMIT {
            return Err(Reason::QueueFull);
        }
        // What is missing for good comes before what is missing at the moment.
        for &kind in troop.data().needs {
            if !self.finished(player).any(|building| building.kind == kind) {
                return Err(match kind {
                    Kind::Smithy => Reason::NeedsSmithy,
                    _ => Reason::NeedsGrainField,
                });
            }
        }
        if !self.can_pay(player, &troop.data().cost) {
            return Err(Reason::NotEnoughGoods);
        }
        if self.recruits(player) < troop.data().figures {
            return Err(Reason::NotEnoughResidents);
        }
        self.call_to_arms(player, troop.data().figures);
        self.pay(player, &troop.data().cost);
        self.buildings[at].queue.push(troop);
        Ok(())
    }

    pub(crate) fn cancel_training(&mut self, player: usize, id: i32) -> Result<(), Reason> {
        let at = self.own_building(player, id)?;
        let troop = self.buildings[at]
            .queue
            .pop()
            .ok_or(Reason::UnknownTarget)?;
        if self.buildings[at].queue.is_empty() {
            self.buildings[at].training_ticks = 0;
        }
        self.refund_queue(player, &[troop]);
        Ok(())
    }

    pub(crate) fn step_training(&mut self) {
        for at in 0..self.buildings.len() {
            let Some(&troop) = self.buildings[at].queue.first() else {
                continue;
            };
            self.buildings[at].training_ticks += 1;
            if self.buildings[at].training_ticks < troop.data().train_ticks {
                continue;
            }
            let building = &mut self.buildings[at];
            building.queue.remove(0);
            building.training_ticks = 0;
            let (owner, door) = (building.owner, self.door(at));
            self.spawn_squad(owner, troop, door);
            self.emit(EventKind::SquadReady, owner, door, troop.id());
        }
    }

    /// Middle of the front, one tile outside. Rotation 0 faces south, then east, north, west.
    pub(crate) fn door(&self, at: usize) -> Point {
        let building = &self.buildings[at];
        let size = building.kind.data().size;
        let middle = size / 2;
        let (x, y) = match building.rotation {
            0 => (middle, size),
            1 => (size, middle),
            2 => (middle, -1),
            _ => (-1, middle),
        };
        Point::tile_center(building.x + x, building.y + y)
    }

    /// Best free place for a building by a simple rule of thumb.
    pub fn find_place(&mut self, player: usize, kind: Kind) -> Option<(i32, i32)> {
        self.search_place(player, kind, None)
    }

    /// The same for the computer: whoever carries wares out of a field works next to a store
    /// instead of around the castle, its town lies behind the castle rather than before it, the
    /// road before the gate stays free, and nothing gets cut off by its own palisade.
    pub(crate) fn find_site(&mut self, player: usize, kind: Kind) -> Option<(i32, i32)> {
        let coming = self.coming_pieces(player);
        self.search_place(player, kind, Some(&coming))
    }

    fn search_place(
        &mut self,
        player: usize,
        kind: Kind,
        coming: Option<&[usize]>,
    ) -> Option<(i32, i32)> {
        self.look(player);
        let carries = matches!(kind, Kind::Garden | Kind::Dairy | Kind::GrainField);
        let by_way = coming.is_some() && carries;
        let road = coming.map_or(GATE_SQUARE, |_| GATE_ROAD);
        let size = kind.data().size;
        let ways = self.field(FieldKey::Storages(player));
        let home = self.castle_center(player);
        let enemy = self.castle_center(1 - player);
        let outpost = home.towards(enemy, 9 * UNIT + CASTLE_EXTRA);
        let mut places: Vec<(i32, i32, i32)> = Vec::new();
        let (columns, rows) = self.reach(player, size);
        for y in rows {
            for x in columns.clone() {
                if self.check_ground(player, kind, x, y).is_err() {
                    continue;
                }
                let center = Point::new(x * UNIT + size * UNIT / 2, y * UNIT + size * UNIT / 2);
                let from_home = center.dist(home);
                // Thousandths of a tile between a plot and the castle, or the price of a walk.
                let (score, tile) = match kind.data().site {
                    Site::Anywhere if kind == Kind::Tower => (center.dist(outpost), 0),
                    // Leaves a square in front of the castle.
                    Site::Anywhere if !by_way => {
                        ((from_home - 6 * UNIT - CASTLE_EXTRA).abs(), UNIT)
                    }
                    Site::Shore if kind == Kind::Landing => {
                        let way =
                            self.way(&ways, (y * self.map.size + x) as usize).min(9_999) as i32;
                        let current = i32::from(!self.has_good_current(x, y)) * STILL_WATER;
                        (way + current, STEP as i32)
                    }
                    _ => {
                        let way = self.way(&ways, (y * self.map.size + x) as usize);
                        (way.min(9_999) as i32, STEP as i32)
                    }
                };
                let nearer = (home.dist(enemy) - center.dist(enemy)).max(0);
                let danger = if coming.is_some() {
                    nearer * tile / UNIT / DANGER_PART
                } else {
                    0
                };
                let is_in_the_way = [GATE_SQUARE, road]
                    .into_iter()
                    .any(|square| self.is_before_gate(player, square, (x, y), size));
                places.push((score + danger + i32::from(is_in_the_way) * FAR_OFF, x, y));
            }
        }
        places.sort_unstable();
        places
            .into_iter()
            .take(12)
            .find(|&(_, x, y)| self.leaves_ways_open(player, kind, (x, y), coming))
            .map(|(_, x, y)| (x, y))
    }

    /// Columns and rows with every plot in reach of the castle or a store. Spares a large land
    /// most of the search.
    fn reach(&self, player: usize, size: i32) -> (RangeInclusive<i32>, RangeInclusive<i32>) {
        let last = self.map.size - size;
        let (mut low, mut high) = ((last, last), (0, 0));
        for building in self.buildings.iter().filter(|b| b.owner == player) {
            let Some(reach) = building.reach() else {
                continue;
            };
            let middle = building.center();
            let from = Point::new(middle.x - reach, middle.y - reach).tile();
            let to = Point::new(middle.x + reach, middle.y + reach).tile();
            low = (low.0.min(from.0 - size), low.1.min(from.1 - size));
            high = (high.0.max(to.0), high.1.max(to.1));
        }
        (
            low.0.max(0)..=high.0.min(last),
            low.1.max(0)..=high.1.min(last),
        )
    }

    /// Whether a plot takes from the square between the gate and its road.
    fn is_before_gate(
        &self,
        player: usize,
        (width, depth): (i32, i32),
        (x, y): (i32, i32),
        size: i32,
    ) -> bool {
        let (left, top) = self.map.castles[player];
        let (left, top) = (left + (CASTLE_SIZE - width) / 2, top + CASTLE_SIZE);
        x + size > left && x < left + width && y + size > top && y < top + depth
    }

    pub(crate) fn storage_limit(&self, player: usize) -> i32 {
        self.finished(player)
            .map(|building| building.kind.data().storage)
            .sum()
    }

    pub(crate) fn housing(&self, player: usize) -> i32 {
        self.finished(player)
            .map(|building| building.kind.data().housing)
            .sum()
    }

    pub(crate) fn finished(&self, player: usize) -> impl Iterator<Item = &Building> {
        self.buildings
            .iter()
            .filter(move |building| building.owner == player && building.is_finished())
    }

    /// Residents who are bound by running and waiting training orders.
    pub(crate) fn in_training(&self, player: usize) -> i32 {
        self.finished(player)
            .flat_map(|building| &building.queue)
            .map(|troop| troop.data().figures)
            .sum()
    }

    pub(crate) fn free_residents(&self, player: usize) -> i32 {
        let workers = self.workers.iter().filter(|w| w.owner == player).count();
        self.players[player].residents
            - self.levied(player)
            - workers as i32
            - self.in_training(player)
    }
}

impl Building {
    /// How far from its middle the owner may build.
    fn reach(&self) -> Option<i32> {
        match self.kind {
            Kind::Castle => Some(CASTLE_REACH),
            Kind::Storehouse if self.is_finished() => Some(STOREHOUSE_REACH),
            _ => None,
        }
    }
}

/// Share in thousandths.
pub(crate) fn per_mille(done: i32, whole: i32) -> i32 {
    if whole == 0 {
        1000
    } else {
        done * 1000 / whole
    }
}
