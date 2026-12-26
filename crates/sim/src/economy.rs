//! Workers, goods, residents and their mood.

use crate::data::{
    self, ARRIVAL_MOOD, CARRIER_ON_WAY, CASTLE_INCOME_TICKS, COINS, EventKind, FOOD, Goods, Kind,
    LEAVING_MOOD, LEAVING_TICKS, LONG_WAR, LOSS_MEMORY_TICKS, MEAL_TICKS, MIN_RESIDENTS,
    MOOD_STEP_TICKS, RESOURCE_REACH, SECOND, SHAKEN_ARRIVAL, SLOW_ARRIVAL, Site, Stall,
    VARIETY_TICKS, WOOD, WORKER_SPEED, mood,
};
use crate::math::{Point, UNIT, heading};
use crate::path::{self, FAR, FieldKey, STEP};
use crate::sim::{Building, Sim, Task, Worker};

impl Sim {
    pub(crate) fn step_economy(&mut self) {
        for player in 0..2 {
            if self.tick % SECOND == 0 {
                self.assign_workers(player);
            }
            self.step_residents(player);
        }
        self.step_workers();
    }

    /// Residents take work by themselves: building sites first, then priority, then age.
    /// Workplaces whose store is full come last.
    fn assign_workers(&mut self, player: usize) {
        self.clear_piles();
        let owner = &self.players[player];
        let soldiers = self.soldiers.iter().filter(|s| s.owner == player).count() as i32;
        let mut available = owner.residents - soldiers - self.in_training(player);

        let mut order: Vec<usize> = (0..self.buildings.len())
            .filter(|&at| self.buildings[at].owner == player)
            .collect();
        order.sort_by_key(|&at| {
            let building = &self.buildings[at];
            (
                building.is_finished(),
                self.works_in_vain(building),
                !building.priority,
                building.id,
            )
        });

        let mut wanted = Vec::new();
        for at in order {
            let building = &self.buildings[at];
            let mut count = building.max_workers().min(available);
            if building.is_piled {
                // Else calling men up and sending them back would pile up load upon load.
                count = count.min(self.workers_of(building.id).count() as i32);
            }
            available -= count;
            wanted.push((building.id, count));
        }
        // Release first, so that nobody is counted twice.
        for &(id, count) in &wanted {
            self.release_workers(id, count);
        }
        let mut free = self.free_residents(player);
        for &(id, count) in &wanted {
            let present = self.workers_of(id).count() as i32;
            for _ in present..count {
                if free <= 0 {
                    break;
                }
                free -= 1;
                self.hire(player, id);
            }
        }
        for (id, _) in wanted {
            self.update_stall(id);
        }
    }

    pub(crate) fn workers_of(&self, building: i32) -> impl Iterator<Item = &Worker> {
        self.workers
            .iter()
            .filter(move |worker| worker.building == building && !worker.leaving)
    }

    fn release_workers(&mut self, building: i32, keep: i32) {
        let mut kept = 0;
        let mut left_behind = Vec::new();
        self.workers.retain_mut(|worker| {
            if worker.building != building || worker.leaving {
                return true;
            }
            kept += 1;
            if kept <= keep {
                return true;
            }
            worker.leaving = true;
            if worker.waits {
                // Nobody waits before a full store for the rest of his life. He puts his load
                // down on top of the rest.
                let mut goods: Goods = [0; 5];
                goods[worker.good] = worker.load;
                left_behind.push((worker.owner, goods));
                return false;
            }
            worker.load > 0
        });
        if left_behind.is_empty() {
            return;
        }
        for (owner, goods) in left_behind {
            self.receive(owner, &goods);
        }
        self.pile_up(building);
    }

    /// The store is full of what is made here, or almost.
    fn works_in_vain(&self, building: &Building) -> bool {
        let Some(trade) = building
            .kind
            .data()
            .trade
            .filter(|_| building.is_finished())
        else {
            return false;
        };
        let limit = self.storage_limit(building.owner);
        self.players[building.owner].goods[trade.good] >= limit - limit / 20
    }

    /// A last load of this workplace lies on top of a full store. Until there is room again
    /// nobody begins to work here; who is there already stays.
    fn pile_up(&mut self, building: i32) {
        let Some(at) = self.building_index(building) else {
            return;
        };
        self.buildings[at].is_piled = true;
        self.clear_piles();
    }

    fn clear_piles(&mut self) {
        for at in 0..self.buildings.len() {
            let building = &self.buildings[at];
            let limit = self.storage_limit(building.owner);
            let trade = building.kind.data().trade;
            let goods = &self.players[building.owner].goods;
            let is_overfull = trade.is_some_and(|trade| goods[trade.good] > limit);
            self.buildings[at].is_piled &= is_overfull;
        }
    }

    /// Workplaces that can spare their workers, with the number of them.
    fn spare_workers(&self, player: usize) -> Vec<(i32, i32)> {
        self.finished(player)
            .filter(|building| self.works_in_vain(building))
            .map(|building| (building.id, self.workers_of(building.id).count() as i32))
            .collect()
    }

    /// Everybody who could take up arms: free residents and those who work in vain.
    pub(crate) fn recruits(&self, player: usize) -> i32 {
        let spare: i32 = self.spare_workers(player).iter().map(|(_, n)| n).sum();
        self.free_residents(player) + spare
    }

    /// Takes workers from full workplaces until this many residents are free.
    pub(crate) fn call_to_arms(&mut self, player: usize, needed: i32) {
        let mut missing = needed - self.free_residents(player);
        for (id, workers) in self.spare_workers(player).into_iter().rev() {
            let called = missing.clamp(0, workers);
            self.release_workers(id, workers - called);
            missing -= called;
        }
    }

    pub(crate) fn dismiss_workers(&mut self, building: i32) {
        self.release_workers(building, 0);
    }

    fn hire(&mut self, player: usize, building: i32) {
        let storages = self.field(FieldKey::Storages(player));
        let Some(place) = self.place_of_work(building, 0) else {
            return;
        };
        let mut route = path::route(&self.walk, &storages, place);
        route.reverse();
        let id = self.new_id();
        let from_castle = self.gate_tiles(player).contains(&(route[0] as usize));
        let pos = if from_castle {
            self.gate(player).yard
        } else {
            walker_point(id, self.walk.center(route[0] as usize))
        };
        self.workers.push(Worker {
            id,
            owner: player,
            building,
            pos,
            heading: 0,
            task: Task::Going,
            load: 0,
            good: WOOD,
            leaving: false,
            waits: false,
            trips: id % 7,
            // Straight on from the gate instead of to the middle of the first tile.
            step: usize::from(from_castle && route.len() > 1),
            route,
        });
    }

    /// Reachable tiles where the building's work happens, nearest to the building first.
    fn places_of_work(&mut self, id: i32) -> Vec<usize> {
        let Some(building) = self.building(id).cloned() else {
            return Vec::new();
        };
        let storages = self.field(FieldKey::Storages(building.owner));
        let size = building.kind.data().size;
        let reachable = |&(x, y): &(i32, i32)| {
            self.walk
                .index(x, y)
                .is_some_and(|tile| self.walk[tile] > 0 && storages[tile] != FAR)
        };
        let ring = || {
            self.map
                .around(building.x, building.y, size, 1)
                .filter(reachable)
        };
        let mut places: Vec<(i32, i32)> = match building.kind.data().site {
            _ if !building.is_finished() => ring().collect(),
            Site::Anywhere => ring().collect(),
            Site::Near(terrain) => self
                .map
                .around(building.x, building.y, size, RESOURCE_REACH)
                .filter(|&(x, y)| self.map.at(x, y) == Some(terrain))
                .filter(reachable)
                .collect(),
            Site::Shore => self
                .map
                .around(building.x, building.y, size, 2)
                .filter(|&(x, y)| self.map.is_shore(x, y))
                .filter(reachable)
                .collect(),
        };
        if places.is_empty() {
            places = ring().collect();
        }
        let center = building.center();
        places.sort_by_key(|&(x, y)| Point::tile_center(x, y).dist2(center));
        places
            .into_iter()
            .map(|(x, y)| (y * self.map.size + x) as usize)
            .collect()
    }

    fn place_of_work(&mut self, building: i32, turn: i32) -> Option<usize> {
        const CHOICES: usize = 6;
        let places = self.places_of_work(building);
        let choices = places.len().min(CHOICES);
        (choices > 0).then(|| places[turn as usize % choices])
    }

    fn update_stall(&mut self, id: i32) {
        let reachable = !self.places_of_work(id).is_empty();
        let Some(at) = self.building_index(id) else {
            return;
        };
        let building = &self.buildings[at];
        let present = self.workers_of(id).count();
        self.buildings[at].stall = if !reachable {
            Stall::NoPath
        } else if !building.is_finished() {
            Stall::UnderConstruction
        } else if present == 0 && building.is_piled {
            Stall::StorageFull
        } else if building.max_workers() > 0 && present == 0 {
            Stall::NoWorkers
        } else if self.workers_of(id).any(|worker| worker.waits) {
            Stall::StorageFull
        } else {
            Stall::None
        };
    }

    /// Present output per minute with the real way to the storage.
    pub(crate) fn output(&mut self, id: i32) -> i32 {
        let Some(building) = self.building(id) else {
            return 0;
        };
        let (finished, stall, owner) = (building.is_finished(), building.stall, building.owner);
        let Some(trade) = building.kind.data().trade.filter(|_| finished) else {
            return 0;
        };
        if stall != Stall::None {
            return 0;
        }
        let Some(place) = self.place_of_work(id, 0) else {
            return 0;
        };
        let storages = self.field(FieldKey::Storages(owner));
        // Carriers save more on ways than the field knows.
        let on_ways: i32 = path::route(&self.walk, &storages, place)
            .into_iter()
            .map(|tile| i32::from(self.walk[tile as usize]))
            .filter(|&cost| cost < STEP as i32)
            .sum();
        let cost = storages[place] as i32 - on_ways + on_ways * 100 / CARRIER_ON_WAY;
        let way = cost * UNIT / STEP as i32 / WORKER_SPEED;
        data::output_per_minute(&trade, self.workers_of(id).count() as i32, way)
    }

    fn step_workers(&mut self) {
        let limits = [self.storage_limit(0), self.storage_limit(1)];
        for at in 0..self.workers.len() {
            match self.workers[at].task {
                Task::Going => {
                    if self.walk_worker(at) {
                        self.start_work(at);
                    }
                }
                Task::Working(left) => self.work(at, left),
                Task::Carrying => {
                    if self.walk_worker(at) && self.enter_gate(at) {
                        self.deliver(at, &limits);
                    }
                }
            }
        }
        self.workers
            .retain(|worker| !(worker.leaving && worker.load == 0));
    }

    /// Takes a carrier at the end of his route through the gate. True once he can unload:
    /// in the yard, or where he stands if it is no gate.
    fn enter_gate(&mut self, at: usize) -> bool {
        let worker = &self.workers[at];
        let gate = self.gate(worker.owner);
        if worker.pos == gate.yard {
            return true;
        }
        let is_before = self
            .walk
            .tile_of(worker.pos)
            .is_some_and(|tile| self.gate_tiles(worker.owner).contains(&tile));
        if !is_before && !self.is_in_gate(worker) {
            return true;
        }
        let is_on_axis = worker.pos.x == gate.yard.x && worker.pos.y <= gate.threshold.y;
        self.step_towards(
            at,
            if is_on_axis {
                gate.yard
            } else {
                gate.threshold
            },
        );
        false
    }

    /// Between threshold and yard. Buildings elsewhere are never entered.
    fn is_in_gate(&self, worker: &Worker) -> bool {
        let gate = self.gate(worker.owner);
        worker.pos.x == gate.yard.x && (gate.yard.y..gate.threshold.y).contains(&worker.pos.y)
    }

    fn step_towards(&mut self, at: usize, goal: Point) {
        let worker = &mut self.workers[at];
        let next = worker.pos.towards(goal, WORKER_SPEED);
        if next != worker.pos {
            worker.heading = heading(next.x - worker.pos.x, next.y - worker.pos.y);
        }
        worker.pos = next;
    }

    /// True at the end of the route.
    fn walk_worker(&mut self, at: usize) -> bool {
        let worker = &self.workers[at];
        if worker.task == Task::Going && self.is_in_gate(worker) {
            let threshold = self.gate(worker.owner).threshold;
            self.step_towards(at, threshold);
            return false;
        }
        let Some(&tile) = worker.route.get(worker.step) else {
            return true;
        };
        let tile = tile as usize;
        if self.walk[tile] == 0 {
            self.find_new_route(at);
            return false;
        }
        let goal = walker_point(worker.id, self.walk.center(tile));
        let mut speed = self.walk.speed_at(WORKER_SPEED, worker.pos);
        if self.walk.is_way(worker.pos) {
            speed = speed * CARRIER_ON_WAY / 100;
        }
        let worker = &mut self.workers[at];
        let next = worker.pos.towards(goal, speed);
        if next != worker.pos {
            worker.heading = heading(next.x - worker.pos.x, next.y - worker.pos.y);
        }
        worker.pos = next;
        if next == goal {
            worker.step += 1;
        }
        worker.step >= worker.route.len()
    }

    /// A building was put on the route.
    fn find_new_route(&mut self, at: usize) {
        let worker = self.workers[at].clone();
        let Some(here) = self.walk.tile_of(worker.pos) else {
            return;
        };
        // Whoever a building was put on leaves it straight away, then looks for his way.
        let is_buried = self.walk[here] == 0;
        let here = if is_buried {
            self.walk.nearest_open(worker.pos).unwrap_or(here)
        } else {
            here
        };
        let route = if worker.task == Task::Going {
            match self.place_of_work(worker.building, worker.trips) {
                Some(place) => self.route_between(here, place),
                None => return,
            }
        } else {
            let storages = self.field(FieldKey::Storages(worker.owner));
            path::route(&self.walk, &storages, here)
        };
        let worker = &mut self.workers[at];
        worker.route = route;
        // The first tile is the present one.
        worker.step = usize::from(!is_buried);
    }

    fn route_between(&self, from: usize, to: usize) -> Vec<u32> {
        path::route(&self.walk, &path::distances(&self.walk, &[to]), from)
    }

    fn start_work(&mut self, at: usize) {
        let id = self.workers[at].building;
        let Some(building) = self.building(id) else {
            return;
        };
        let ticks = building
            .kind
            .data()
            .trade
            .filter(|_| building.is_finished())
            .map_or(0, |trade| trade.work_ticks);
        let center = building.center();
        let worker = &mut self.workers[at];
        worker.heading = heading(center.x - worker.pos.x, center.y - worker.pos.y);
        worker.task = Task::Working(ticks);
    }

    fn work(&mut self, at: usize, left: i32) {
        let id = self.workers[at].building;
        let Some(index) = self.building_index(id) else {
            return;
        };
        if !self.buildings[index].is_finished() {
            self.build_on(index);
            return;
        }
        let Some(trade) = self.buildings[index].kind.data().trade else {
            return;
        };
        if left > 1 {
            self.workers[at].task = Task::Working(left - 1);
            return;
        }
        if left == 0 {
            // The site has just become a workplace.
            self.go_to_work(at);
            return;
        }
        let owner = self.workers[at].owner;
        let storages = self.field(FieldKey::Storages(owner));
        let worker = &mut self.workers[at];
        worker.load = trade.load;
        worker.good = trade.good;
        worker.task = Task::Carrying;
        worker.step = 0;
        if let Some(here) = self.walk.tile_of(worker.pos) {
            worker.route = path::route(&self.walk, &storages, here);
        }
    }

    fn build_on(&mut self, index: usize) {
        let building = &mut self.buildings[index];
        building.built += 1;
        let (needed, full) = (building.work_needed(), building.kind.data().hp);
        // The first tenth of the strength is there from the beginning.
        let share = |built: i32| full / 10 + (full - full / 10) * built / needed;
        building.hp += share(building.built) - share(building.built - 1);
        if building.is_finished() {
            building.stall = Stall::None;
            let (id, kind, owner, center) = (
                building.id,
                building.kind,
                building.owner,
                building.center(),
            );
            self.emit(EventKind::BuildingFinished, owner, center, kind.id());
            if kind.data().workers == 0 {
                // They leave at the end of the step, the list is being walked through.
                for worker in &mut self.workers {
                    worker.leaving |= worker.building == id;
                }
            }
            self.ways_changed();
        }
    }

    fn go_to_work(&mut self, at: usize) {
        let worker = self.workers[at].clone();
        let Some(place) = self.place_of_work(worker.building, worker.trips) else {
            return;
        };
        let in_gate = self.is_in_gate(&worker);
        let from = if in_gate {
            self.gate(worker.owner).threshold
        } else {
            worker.pos
        };
        let Some(here) = self.walk.tile_of(from) else {
            return;
        };
        let route = self.route_between(here, place);
        let worker = &mut self.workers[at];
        worker.trips += 1;
        // Straight on from the gate instead of to the middle of the first tile.
        worker.step = usize::from(in_gate && route.len() > 1);
        worker.route = route;
        worker.task = Task::Going;
    }

    fn deliver(&mut self, at: usize, limits: &[i32; 2]) {
        let worker = &mut self.workers[at];
        let (player, good) = (worker.owner, worker.good);
        let room = (limits[player] - self.players[player].goods[good]).max(0);
        // The last load is taken even by a full store, like a refund. No good ever vanishes.
        let amount = if worker.leaving {
            worker.load
        } else {
            worker.load.min(room)
        };
        worker.load -= amount;
        worker.waits = worker.load > 0;
        let (building, waits, leaving) = (worker.building, worker.waits, worker.leaving);
        let mut goods: Goods = [0; 5];
        goods[good] = amount;
        self.receive(player, &goods);
        if amount > room {
            self.pile_up(building);
        }
        if good == FOOD {
            // Fresh food is on the table even if the storage is full.
            let origin = self.building(building).map(|building| building.kind);
            let owner = &mut self.players[player];
            match origin {
                Some(Kind::Fisher) => owner.last_fish = Some(self.tick),
                Some(Kind::Garden) => owner.last_vegetables = Some(self.tick),
                _ => {}
            }
        }
        if !waits && !leaving {
            self.go_to_work(at);
        }
    }

    fn step_residents(&mut self, player: usize) {
        self.earn_castle_income(player);
        self.eat(player);
        self.pay_coins(player);
        if self.tick % MOOD_STEP_TICKS == 0 {
            self.update_mood(player);
        }
        self.move_in_and_out(player);
    }

    fn earn_castle_income(&mut self, player: usize) {
        if self.tick % CASTLE_INCOME_TICKS != 0 {
            return;
        }
        let limit = self.storage_limit(player);
        let mut income: Goods = [0; 5];
        for good in [WOOD, FOOD] {
            income[good] = i32::from(self.players[player].goods[good] < limit);
        }
        self.receive(player, &income);
    }

    fn eat(&mut self, player: usize) {
        let owner = &mut self.players[player];
        owner.meal_fund += owner.residents;
        if owner.meal_fund < MEAL_TICKS {
            return;
        }
        owner.meal_fund -= MEAL_TICKS;
        if owner.goods[FOOD] > 0 {
            owner.goods[FOOD] -= 1;
            owner.spent[FOOD] += 1;
            // A single fish does not end a famine.
            if owner.goods[FOOD] > 5 {
                owner.is_hungry = false;
            }
        } else if !owner.is_hungry {
            owner.is_hungry = true;
            let castle = self.castle_center(player);
            self.emit(EventKind::Hungry, player, castle, 0);
        }
    }

    pub(crate) fn food_use(&self, player: usize) -> i32 {
        (self.players[player].residents * data::MINUTE + MEAL_TICKS / 2) / MEAL_TICKS
    }

    fn pay_coins(&mut self, player: usize) {
        let soldiers = self.soldiers.iter().filter(|s| s.owner == player).count() as i32;
        let owner = &mut self.players[player];
        owner.coin_fund += (owner.residents - soldiers).max(0) * owner.mood;
        let coins = owner.coin_fund / data::COIN_FUND;
        owner.coin_fund %= data::COIN_FUND;
        owner.goods[COINS] += coins;
        owner.received[COINS] += coins;
        owner.coins_earned += coins;
    }

    fn update_mood(&mut self, player: usize) {
        let housing = self.housing(player);
        let food_use = self.food_use(player);
        let has_tavern = self
            .finished(player)
            .filter(|building| building.kind == Kind::Tavern)
            .any(|building| {
                self.workers_of(building.id)
                    .any(|worker| matches!(worker.task, Task::Working(_)))
            });
        let tick = self.tick;
        let recent = |last: Option<i32>, span: i32| last.is_some_and(|last| tick - last <= span);

        let owner = &mut self.players[player];
        let fish = recent(owner.last_fish, VARIETY_TICKS);
        let vegetables = recent(owner.last_vegetables, VARIETY_TICKS);
        let mut flags = 0;
        let mut set = |flag: i32, active: bool| {
            if active {
                flags |= flag;
            }
        };
        set(mood::HUNGRY, owner.is_hungry);
        set(mood::ONE_SIDED_FOOD, fish != vegetables);
        set(mood::VARIED_FOOD, fish && vegetables && !owner.is_hungry);
        set(mood::TAVERN, has_tavern);
        set(mood::CROWDED, owner.residents > housing);
        set(
            mood::RECENT_LOSSES,
            recent(owner.last_loss, LOSS_MEMORY_TICKS),
        );
        set(
            mood::PLENTY_OF_FOOD,
            !owner.is_hungry && owner.goods[FOOD] >= 2 * food_use,
        );
        owner.mood_flags = flags;
        let goal: i32 = mood::BASE
            + mood::EFFECTS
                .iter()
                .filter(|(flag, _)| flags & flag != 0)
                .map(|(_, effect)| effect)
                .sum::<i32>();
        owner.mood += (goal.clamp(0, 100) - owner.mood).signum();
    }

    fn move_in_and_out(&mut self, player: usize) {
        let housing = self.housing(player);
        let castle = self.castle_center(player);
        let tick = self.tick;
        // Soldiers stay. Without people who work nobody could ever feed them again.
        let workers = self.workers.iter().filter(|w| w.owner == player).count() as i32;
        let civilians = self.free_residents(player) + workers;
        let is_safe = self.intruders(player).is_empty();
        let owner = &mut self.players[player];
        if is_safe && owner.mood >= ARRIVAL_MOOD && !owner.is_hungry && owner.residents < housing {
            if tick >= owner.next_arrival {
                let is_shaken = owner.mood_flags & mood::RECENT_LOSSES != 0;
                let pause = if tick >= LONG_WAR {
                    SLOW_ARRIVAL
                } else if is_shaken {
                    SHAKEN_ARRIVAL
                } else {
                    1
                };
                owner.next_arrival = tick + (140 - owner.mood) * pause;
                owner.residents += 1;
                self.emit(EventKind::ResidentArrived, player, castle, 0);
            }
        } else if owner.mood < LEAVING_MOOD
            && civilians > MIN_RESIDENTS
            && tick >= owner.next_leaving
        {
            owner.next_leaving = tick + LEAVING_TICKS;
            owner.residents -= 1;
            self.emit(EventKind::ResidentLeft, player, castle, 0);
        }
    }
}

/// Every worker keeps his own line within a tile, so they do not walk inside each other.
fn walker_point(id: i32, center: Point) -> Point {
    let shift = |step: i32| (id * step).rem_euclid(5) * 90 - 180;
    Point::new(center.x + shift(3), center.y + shift(2))
}
