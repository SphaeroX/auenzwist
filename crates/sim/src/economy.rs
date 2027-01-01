//! Workers, goods, residents and their mood.

use crate::data::{
    self, BED_GRACE, CARRIER_ON_WAY, CASTLE_INCOME_TICKS, COINS, DISHES, Dish, EventKind,
    FEAST_MEMORY, FEAST_PAUSE, FOOD, Goods, Kind, LEAVING_MOOD, LEAVING_TICKS, LONG_WAR,
    LOSS_MEMORY_TICKS, MEAL_TICKS, MOOD_STEP_TICKS, Movement, RESOURCE_REACH, SECOND,
    SHAKEN_ARRIVAL, SLOW_ARRIVAL, Site, Stall, VARIETY_TICKS, WELL_REACH, WOOD, WORKER_SPEED, Ware,
    mood,
};
use crate::field::FieldKey;
use crate::folk::{self, Care, Outlook};
use crate::math::{Point, UNIT, heading};
use crate::path::{FAR, STEP};
use crate::sim::{Building, Sim, Task, Worker};
use crate::trade;

/// Bread feeds for half a meal longer than anything else: a chain needs three workplaces.
const BREAD_LASTS: i32 = 2;

/// A home with its household: the castle or a house.
pub(crate) struct Home {
    pub building: i32,
    pub residents: i32,
    pub has_water: bool,
}

impl Building {
    /// Whether this well is near enough to that house.
    pub(crate) fn serves(&self, house: &Building) -> bool {
        self.center().within(house.center(), WELL_REACH)
    }
}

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

    /// Residents take work by themselves: building sites first, then the scriptorium while
    /// something is studied, then priority, then food if it is short, then age. Workplaces whose
    /// store is full or that have no material come last, like scribes with nothing to write.
    fn assign_workers(&mut self, player: usize) {
        self.clear_piles();
        let owner = &self.players[player];
        let soldiers = self.levied(player);
        let mut available = owner.residents - soldiers - self.in_training(player);

        let mut order: Vec<usize> = (0..self.buildings.len())
            .filter(|&at| self.buildings[at].owner == player)
            .collect();
        order.sort_by_key(|&at| {
            let building = &self.buildings[at];
            (
                building.is_finished(),
                !self.is_studied_in(building),
                self.works_in_vain(building),
                !building.priority,
                !(owner.is_food_short && building.makes_food()),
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

    /// Hands that are wanted somewhere and that nobody is free for. Workplaces with a full store,
    /// without material or without a way want none.
    pub fn missing_workers(&self, player: usize) -> i32 {
        let wanted: i32 = self
            .buildings
            .iter()
            .filter(|building| building.owner == player)
            .filter(|building| !building.is_piled && building.stall != Stall::NoPath)
            .filter(|building| !self.works_in_vain(building))
            .map(|building| building.max_workers() - self.workers_of(building.id).count() as i32)
            .sum();
        (wanted - self.free_residents(player).max(0)).max(0)
    }

    pub(crate) fn workers_of(&self, building: i32) -> impl Iterator<Item = &Worker> {
        self.workers
            .iter()
            .filter(move |worker| worker.building == building && !worker.leaving)
    }

    fn release_workers(&mut self, building: i32, keep: i32) {
        let mut kept = 0;
        let is_shut = [self.is_encircled(0), self.is_encircled(1)];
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
            if worker.waits && !is_shut[worker.owner] {
                // Nobody waits before a full store for the rest of his life. He puts his load
                // down on top of the rest.
                left_behind.push((worker.owner, worker.cargo(), worker.dish, worker.load));
                return false;
            }
            worker.load > 0
        });
        // Whoever was bringing material takes it back.
        for at in 0..self.workers.len() {
            let worker = &self.workers[at];
            if worker.building == building && worker.leaving && worker.task == Task::Going {
                self.go_to_store(at);
            }
        }
        if left_behind.is_empty() {
            return;
        }
        for (owner, ware, dish, load) in left_behind {
            self.store_load(owner, ware, dish, load);
        }
        self.pile_up(building);
    }

    fn store_load(&mut self, player: usize, ware: Ware, dish: Option<Dish>, amount: i32) {
        self.put_in(player, ware, amount);
        if let Some(dish) = dish {
            let owner = &mut self.players[player];
            owner.larder[dish as usize] += amount;
            // Fresh food is on the table even if the store is full.
            owner.last_dish[dish as usize] = Some(self.tick);
        }
    }

    /// The store is full of what is made here, or almost, or material has been missing for long,
    /// or nothing is studied here.
    fn works_in_vain(&self, building: &Building) -> bool {
        if building.kind == Kind::Scriptorium && building.is_finished() {
            return !self.is_studied_in(building);
        }
        let made = building.output_ware().filter(|_| building.is_finished());
        let Some(ware) = made else {
            return false;
        };
        let owner = building.owner;
        let limit = trade::most(ware, self.storage_limit(owner));
        self.room(owner, ware, limit) <= limit / 20 || self.is_starving(building)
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
            let is_overfull = building
                .output_ware()
                .is_some_and(|ware| self.stored(building.owner, ware) > trade::most(ware, limit));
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
        self.look(player);
        let storages = self.field(FieldKey::Storages(player));
        let Some(place) = self.place_of_work(building, 0) else {
            return;
        };
        let mut route = self.route(&storages, place);
        route.reverse();
        let id = self.new_id();
        let from_castle = self.gate_tiles(player).contains(&(route[0] as usize));
        let pos = if from_castle {
            self.gate(player).yard
        } else {
            walker_point(id, self.walk().center(route[0] as usize))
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
            dish: None,
            ware: None,
        });
        self.fetch(self.workers.len() - 1);
    }

    /// Reachable tiles where the building's work happens, nearest to the building first.
    fn places_of_work(&mut self, id: i32) -> Vec<usize> {
        let Some(building) = self.building(id).cloned() else {
            return Vec::new();
        };
        self.look(building.owner);
        let storages = self.field(FieldKey::Storages(building.owner));
        let size = building.kind.data().size;
        let reachable = |&(x, y): &(i32, i32)| {
            self.walk()
                .index(x, y)
                .is_some_and(|tile| self.walk()[tile] > 0 && self.way(&storages, tile) != FAR)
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

    pub(crate) fn place_of_work(&mut self, building: i32, turn: i32) -> Option<usize> {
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
        let lacks_input = self.lacks_input(building);
        let since = building.starving_since.unwrap_or(self.tick);
        let is_clogged = self.is_clogged(building);
        // Nobody is missing where nothing is to be written.
        let is_idle = building.kind == Kind::Scriptorium && !self.is_studied_in(building);
        let stall = if !reachable && building.kind != Kind::Camp {
            Stall::NoPath
        } else if !building.is_finished() {
            Stall::UnderConstruction
        } else if is_clogged || present == 0 && building.is_piled {
            Stall::StorageFull
        } else if lacks_input {
            Stall::NoMaterial
        } else if building.max_workers() > 0 && present == 0 && !is_idle {
            Stall::NoWorkers
        } else if self.workers_of(id).any(|worker| worker.waits) {
            Stall::StorageFull
        } else {
            Stall::None
        };
        self.buildings[at].stall = stall;
        self.buildings[at].starving_since = lacks_input.then_some(since);
    }

    /// Present output per minute with the real way to the storage.
    pub(crate) fn output(&mut self, id: i32) -> i32 {
        let Some(building) = self.building(id) else {
            return 0;
        };
        let (finished, stall, owner) = (building.is_finished(), building.stall, building.owner);
        let data = building.kind.data();
        let made = data.trade.or(data.recipe.map(|recipe| recipe.as_trade()));
        let Some(mut trade) = made.filter(|_| finished) else {
            return 0;
        };
        trade.work_ticks = self.work_ticks(building);
        if stall != Stall::None {
            return 0;
        }
        let Some(place) = self.place_of_work(id, 0) else {
            return 0;
        };
        let storages = self.field(FieldKey::Storages(owner));
        // Carriers save more on ways than the field knows.
        let on_ways: i32 = self
            .route(&storages, place)
            .into_iter()
            .map(|tile| i32::from(self.walk()[tile as usize]))
            .filter(|&cost| cost < STEP as i32)
            .sum();
        let cost = self.way(&storages, place) as i32 - on_ways + on_ways * 100 / CARRIER_ON_WAY;
        let way = cost * UNIT / STEP as i32 / WORKER_SPEED;
        data::output_per_minute(&trade, self.workers_of(id).count() as i32, way)
    }

    fn step_workers(&mut self) {
        let limits = [self.storage_limit(0), self.storage_limit(1)];
        for at in 0..self.workers.len() {
            self.look(self.workers[at].owner);
            match self.workers[at].task {
                Task::Going => {
                    if self.walk_worker(at) {
                        self.start_work(at);
                    }
                }
                Task::Working(left) => self.work(at, left),
                Task::Carrying => {
                    if self.walk_worker(at) && self.enter_gate(at) && !self.is_turned_away(at) {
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
            .walk()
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
    pub(crate) fn is_in_gate(&self, worker: &Worker) -> bool {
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
        if self.walk()[tile] == 0 {
            self.find_new_route(at);
            return false;
        }
        let goal = walker_point(worker.id, self.walk().center(tile));
        let mut speed = self.walk().speed_at(WORKER_SPEED, worker.pos);
        if self.walk().is_way(worker.pos) {
            speed = speed * CARRIER_ON_WAY / 100;
        }
        let pos = self.workers[at].pos;
        let next = pos.towards(goal, speed);
        // A wall that was finished beside him closes the short cut over its corner.
        if self.is_in_wall(next) && !self.is_in_wall(pos) {
            self.find_new_route(at);
            return false;
        }
        let worker = &mut self.workers[at];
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
    pub(crate) fn find_new_route(&mut self, at: usize) {
        let worker = self.workers[at].clone();
        let Some(here) = self.walk().tile_of(worker.pos) else {
            return;
        };
        // Whoever a building was put on leaves it straight away, then looks for his way.
        let is_buried = self.walk()[here] == 0;
        let here = if is_buried {
            self.walk()
                .nearest_open(worker.pos, |_| true)
                .unwrap_or(here)
        } else {
            here
        };
        let route = if worker.task == Task::Going {
            match self.place_of_work(worker.building, worker.trips) {
                Some(place) => self.route_between(here, place),
                None => return,
            }
        } else {
            let storages = self.stores_for(worker.owner, here);
            self.route(&storages, here)
        };
        let worker = &mut self.workers[at];
        worker.route = route;
        // The first tile is the present one.
        worker.step = usize::from(!is_buried);
    }

    fn route_between(&mut self, from: usize, to: usize) -> Vec<u32> {
        let field = self.field(FieldKey::Tile(to));
        self.route(&field, from)
    }

    fn start_work(&mut self, at: usize) {
        let id = self.workers[at].building;
        let Some(index) = self.building_index(id) else {
            return;
        };
        let building = &self.buildings[index];
        let is_finished = building.is_finished();
        let recipe = building.recipe().filter(|_| is_finished);
        let ticks = if is_finished {
            self.work_ticks(building)
        } else {
            0
        };
        let center = building.center();
        let worker = &mut self.workers[at];
        worker.heading = heading(center.x - worker.pos.x, center.y - worker.pos.y);
        worker.task = Task::Working(ticks);
        if let Some(recipe) = recipe {
            self.begin_turn(at, index, &recipe);
        }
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
        let data = self.buildings[index].kind.data();
        let recipe = self.buildings[index].recipe();
        if data.trade.is_none() && recipe.is_none() {
            return;
        }
        if !(-1..=1).contains(&left) {
            self.workers[at].task = Task::Working(left - left.signum());
            return;
        }
        if left == 0 {
            // The site has just become a workplace.
            self.go_to_work(at);
            return;
        }
        if let Some(recipe) = recipe {
            if left < 0 {
                self.look_around(at, index, &recipe);
            } else {
                self.finish_turn(at, index, &recipe);
            }
        } else if let Some(trade) = data.trade {
            let worker = &mut self.workers[at];
            worker.load_up(Ware::ALL[trade.good], trade.load);
            worker.dish = data.dish;
            self.go_to_store(at);
        }
    }

    pub(crate) fn build_on(&mut self, index: usize) {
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
        let Some(here) = self.walk().tile_of(from) else {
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
        let worker = &self.workers[at];
        let (player, ware) = (worker.owner, worker.cargo());
        let room = self.room(player, ware, limits[player]);
        let worker = &mut self.workers[at];
        // The last load is taken even by a full store, like a refund. No good ever vanishes.
        let amount = if worker.leaving {
            worker.load
        } else {
            worker.load.min(room)
        };
        worker.load -= amount;
        worker.waits = worker.load > 0;
        let (building, waits, leaving) = (worker.building, worker.waits, worker.leaving);
        let dish = worker.dish;
        self.store_load(player, ware, dish, amount);
        if amount > room {
            self.pile_up(building);
        }
        if !waits && !leaving {
            self.fetch(at);
            self.go_to_work(at);
        }
    }

    fn step_residents(&mut self, player: usize) {
        self.earn_castle_income(player);
        self.eat(player);
        self.pay_coins(player);
        self.hold_feast(player);
        if self.tick % MOOD_STEP_TICKS == 0 {
            self.update_mood(player);
        }
        self.move_in_and_out(player);
    }

    fn earn_castle_income(&mut self, player: usize) {
        if self.tick % CASTLE_INCOME_TICKS != 0 || self.is_encircled(player) {
            return;
        }
        let limit = self.storage_limit(player);
        let mut income: Goods = [0; 5];
        for good in [WOOD, FOOD] {
            let is_lost = good == FOOD && self.has_ceded(player);
            income[good] = i32::from(!is_lost && self.players[player].goods[good] < limit);
        }
        self.receive(player, &income);
    }

    fn eat(&mut self, player: usize) {
        let food_use = self.food_use(player);
        self.fit_table(player);
        let owner = &mut self.players[player];
        // Not at the first supplies again, so that nobody runs to and fro between two places.
        let is_enough = folk::has_supplies(owner.goods[FOOD], food_use);
        owner.is_food_short = !is_enough && (owner.is_food_short || owner.goods[FOOD] < food_use);
        owner.meal_fund += owner.residents;
        if owner.meal_fund < MEAL_TICKS {
            return;
        }
        owner.meal_fund -= MEAL_TICKS;
        if owner.goods[FOOD] > 0 {
            if self.serve_meal(player) {
                self.players[player].meal_fund -= MEAL_TICKS / BREAD_LASTS;
            }
            // A single fish does not end a famine.
            let owner = &mut self.players[player];
            if owner.goods[FOOD] > 5 {
                owner.is_hungry = false;
            }
        } else if !owner.is_hungry {
            owner.is_hungry = true;
            let castle = self.castle_center(player);
            self.emit(EventKind::Hungry, player, castle, 0);
        }
    }

    /// True if it was bread.
    fn serve_meal(&mut self, player: usize) -> bool {
        let owner = &mut self.players[player];
        let stores = &mut self.trade.stores[player];
        let bread = stores.bread;
        folk::eat_at_table(
            &mut owner.larder,
            &mut stores.bread,
            &mut owner.next_dish,
            &mut stores.is_bread_next,
            owner.goods[FOOD],
        );
        owner.goods[FOOD] -= 1;
        owner.spent[FOOD] += 1;
        stores.bread < bread
    }

    /// People on a green celebrate by themselves whenever there is food to spare.
    fn hold_feast(&mut self, player: usize) {
        if self.tick % SECOND != 0 {
            return;
        }
        let owner = &self.players[player];
        let cost = folk::feast_cost(owner.residents);
        let need = folk::feast_need(owner.residents, self.food_use(player));
        let is_due = !self.is_recent(owner.last_feast, FEAST_PAUSE - 1);
        let has_green = self
            .finished(player)
            .any(|building| building.kind == Kind::Green);
        if !is_due || !has_green || owner.goods[FOOD] < need {
            return;
        }
        if !self.intruders(player).is_empty() {
            return;
        }
        for _ in 0..cost {
            self.serve_meal(player);
        }
        self.players[player].last_feast = Some(self.tick);
    }

    fn is_recent(&self, last: Option<i32>, span: i32) -> bool {
        last.is_some_and(|last| self.tick - last <= span)
    }

    /// Food per minute with what is on the table now: all kinds take turns, bread lasts longer.
    pub fn food_use(&self, player: usize) -> i32 {
        let owner = &self.players[player];
        let bread = self.trade.stores[player].bread;
        let dishes = owner.larder.iter().sum::<i32>();
        let (mut eaten, mut lasting) = (1, 1);
        if bread > 0 && dishes + bread >= owner.goods[FOOD] {
            let kinds = 1 + owner.larder.iter().filter(|dish| **dish > 0).count() as i32;
            eaten = BREAD_LASTS * kinds;
            lasting = eaten + 1;
        }
        let span = MEAL_TICKS * lasting;
        (owner.residents * data::MINUTE * eaten + span / 2) / span
    }

    fn pay_coins(&mut self, player: usize) {
        let soldiers = self.levied(player);
        let owner = &mut self.players[player];
        owner.coin_fund += (owner.residents - soldiers).max(0) * owner.mood;
        let coins = owner.coin_fund / data::COIN_FUND;
        owner.coin_fund %= data::COIN_FUND;
        owner.goods[COINS] += coins;
        owner.received[COINS] += coins;
        owner.coins_earned += coins;
    }

    /// By `Dish`: in the store, or brought not long ago.
    pub fn dishes_on_the_table(&self, player: usize) -> [bool; DISHES] {
        let owner = &self.players[player];
        std::array::from_fn(|dish| {
            owner.larder[dish] > 0 || self.is_recent(owner.last_dish[dish], VARIETY_TICKS)
        })
    }

    /// The fourth dish, by the same rule.
    pub fn has_bread(&self, player: usize) -> bool {
        let stores = &self.trade.stores[player];
        stores.bread > 0 || self.is_recent(stores.last_bread, VARIETY_TICKS)
    }

    /// Castle and houses by age, with the people in them. The castle has a well of its own.
    pub(crate) fn homes(&self, player: usize) -> Vec<Home> {
        let homes: Vec<&Building> = self
            .finished(player)
            .filter(|building| building.kind.data().housing > 0)
            .collect();
        let beds: Vec<i32> = homes.iter().map(|home| home.kind.data().housing).collect();
        let households = folk::households(self.players[player].residents, &beds);
        homes
            .into_iter()
            .zip(households)
            .map(|(home, residents)| Home {
                building: home.id,
                residents,
                has_water: home.kind == Kind::Castle
                    || self
                        .finished(player)
                        .any(|well| well.kind == Kind::Well && well.serves(home)),
            })
            .collect()
    }

    pub fn people_with_water(&self, player: usize) -> i32 {
        let homes = self.homes(player);
        let served = homes.iter().filter(|home| home.has_water);
        served.map(|home| home.residents).sum()
    }

    pub(crate) fn care(&self, player: usize) -> Care {
        let owner = &self.players[player];
        let has_tavern = self
            .finished(player)
            .filter(|building| building.kind == Kind::Tavern)
            .any(|building| {
                self.workers_of(building.id)
                    .any(|worker| matches!(worker.task, Task::Working(_)))
            });
        let dishes = self.dishes_on_the_table(player);
        let has_bread = self.has_bread(player);
        Care {
            is_hungry: owner.is_hungry,
            dishes: dishes.into_iter().filter(|is_there| *is_there).count()
                + usize::from(has_bread),
            food: owner.goods[FOOD],
            food_use: self.food_use(player),
            residents: owner.residents,
            homeless: (owner.residents - self.housing(player)).max(0),
            with_water: self.people_with_water(player),
            has_losses: self.is_recent(owner.last_loss, LOSS_MEMORY_TICKS),
            has_tavern,
            has_feast: self.is_recent(owner.last_feast, FEAST_MEMORY),
        }
    }

    fn update_mood(&mut self, player: usize) {
        let care = self.care(player);
        let eats = !care.is_hungry;
        let flags = [
            (mood::HUNGRY, care.is_hungry),
            (mood::ONE_SIDED_FOOD, care.dishes == 1),
            (mood::VARIED_FOOD, care.dishes > 1 && eats),
            (mood::TAVERN, care.has_tavern),
            (mood::CROWDED, care.homeless > 0),
            (mood::RECENT_LOSSES, care.has_losses),
            (
                mood::PLENTY_OF_FOOD,
                eats && folk::has_supplies(care.food, care.food_use),
            ),
        ];
        let owner = &mut self.players[player];
        owner.mood_flags = flags
            .into_iter()
            .filter(|(_, is_active)| *is_active)
            .map(|(flag, _)| flag)
            .sum();
        owner.mood_parts = folk::step(owner.mood_parts, &folk::wanted(&care));
        owner.mood = folk::mood_of(&owner.mood_parts);
    }

    /// Do people come or go at the moment, and if not, why?
    pub fn movement(&self, player: usize) -> Movement {
        let owner = &self.players[player];
        // Soldiers stay. Without people who work nobody could ever feed them again.
        let workers = self.workers.iter().filter(|w| w.owner == player).count() as i32;
        folk::movement(&Outlook {
            mood: owner.mood,
            is_hungry: owner.is_hungry,
            civilians: self.free_residents(player) + workers,
            free_beds: self.housing(player) - owner.residents,
            // Nobody comes to a castle that lies in ruins around its keep.
            is_safe: self.intruders(player).is_empty()
                && self.castle(player).is_none_or(|castle| castle.hp > 0),
            unrest: owner.unrest_since.map_or(0, |since| self.tick - since),
        })
    }

    fn move_in_and_out(&mut self, player: usize) {
        let tick = self.tick;
        let has_homeless = self.players[player].residents > self.housing(player);
        let owner = &mut self.players[player];
        if owner.mood < LEAVING_MOOD {
            owner.unrest_since.get_or_insert(tick);
        } else {
            owner.unrest_since = None;
        }
        if has_homeless {
            owner.homeless_since.get_or_insert(tick);
        } else {
            owner.homeless_since = None;
        }
        let movement = self.movement(player);
        let castle = self.castle_center(player);
        let owner = &mut self.players[player];
        let has_waited = owner
            .homeless_since
            .is_some_and(|since| tick - since >= BED_GRACE);
        let is_leaving =
            movement == Movement::Leaving || (movement == Movement::Homeless && has_waited);
        match movement {
            Movement::Arriving if tick >= owner.next_arrival => {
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
            _ if is_leaving && tick >= owner.next_leaving => {
                owner.next_leaving = tick + LEAVING_TICKS;
                owner.residents -= 1;
                self.emit(EventKind::ResidentLeft, player, castle, 0);
                // He may have worked: then his place is empty at once, not at the next second.
                if self.free_residents(player) < 0 {
                    self.assign_workers(player);
                }
            }
            _ => {}
        }
    }
}

/// Every worker keeps his own line within a tile, so they do not walk inside each other.
fn walker_point(id: i32, center: Point) -> Point {
    let shift = |step: i32| (id * step).rem_euclid(5) * 90 - 180;
    Point::new(center.x + shift(3), center.y + shift(2))
}
