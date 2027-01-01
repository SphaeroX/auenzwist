//! Fields and workshops. Whoever works there takes what he needs along from the store, works it
//! up and carries the product back, so he never walks in vain. A little of both can lie in the
//! building: input for three turns, and three loads that the store has no room for.

use crate::buildings::Recipe;
use crate::data::{FOOD, Kind, Reason, SECOND, Ware};
use crate::sim::{Building, Sim, Task, Worker};

/// Turns with input, and loads of the product, that fit into a workshop.
const TURNS_IN_STOCK: i32 = 3;
/// After so long without material the people of a workshop are free for others.
const PATIENCE: i32 = 20 * SECOND;

impl Building {
    /// What is made here at the moment.
    pub fn recipe(&self) -> Option<Recipe> {
        let recipe = self.kind.data().recipe?;
        Some(Recipe {
            output: if self.makes_arms {
                Ware::Arms
            } else {
                recipe.output
            },
            ..recipe
        })
    }

    /// The ware that comes from here, dug up or made.
    pub(crate) fn output_ware(&self) -> Option<Ware> {
        let trade = self.kind.data().trade;
        trade
            .map(|trade| Ware::ALL[trade.good])
            .or(self.recipe().map(|recipe| recipe.output))
    }

    pub(crate) fn wears_tools(&self) -> bool {
        self.kind
            .data()
            .trade
            .is_some_and(|trade| trade.good < FOOD)
    }

    pub(crate) fn makes_food(&self) -> bool {
        self.kind.data().dish.is_some() || self.kind == Kind::Bakery
    }
}

impl Worker {
    pub fn cargo(&self) -> Ware {
        self.ware.unwrap_or(Ware::ALL[self.good])
    }

    pub(crate) fn load_up(&mut self, ware: Ware, amount: i32) {
        let is_good = (ware as usize) < 5;
        self.good = if is_good { ware as usize } else { 0 };
        self.ware = (!is_good).then_some(ware);
        self.dish = None;
        self.load = amount;
    }

    /// Stands in his workshop and waits, see `idle`.
    pub(crate) fn is_idle(&self) -> bool {
        matches!(self.task, Task::Working(left) if left < 0)
    }

    fn is_at_a_turn(&self) -> bool {
        matches!(self.task, Task::Working(left) if left > 0)
    }

    fn idle(&mut self) {
        self.task = Task::Working(-SECOND);
    }
}

impl Sim {
    /// Time for one turn; with a tool a quarter less.
    pub(crate) fn work_ticks(&self, building: &Building) -> i32 {
        let data = building.kind.data();
        match (data.trade, data.recipe) {
            (Some(trade), _) if self.tick < building.tools_until => {
                trade.work_ticks - trade.work_ticks / 4
            }
            (Some(trade), _) => trade.work_ticks,
            (_, Some(recipe)) => recipe.work_ticks,
            _ => 0,
        }
    }

    /// Input that lies here or is being carried here.
    fn input_at_hand(&self, building: &Building, input: Ware) -> i32 {
        let coming = self
            .workers_of(building.id)
            .filter(|worker| worker.task == Task::Going && worker.cargo() == input);
        building.supply + coming.map(|worker| worker.load).sum::<i32>()
    }

    /// Nobody can begin another turn, and the store has nothing for it either.
    pub(crate) fn lacks_input(&self, building: &Building) -> bool {
        let Some(recipe) = building.recipe().filter(|_| building.is_finished()) else {
            return false;
        };
        let Some((input, needed)) = recipe.input else {
            return false;
        };
        let owner = building.owner;
        self.stock(owner, input) < needed
            && self.input_at_hand(building, input) < needed
            && !self.workers_of(building.id).any(Worker::is_at_a_turn)
            && self.room(owner, recipe.output, self.storage_limit(owner)) > 0
    }

    pub(crate) fn is_starving(&self, building: &Building) -> bool {
        building
            .starving_since
            .is_some_and(|since| self.tick - since >= PATIENCE)
    }

    /// The store has no room for what is made here, and everybody waits for it.
    pub(crate) fn is_clogged(&self, building: &Building) -> bool {
        let owner = building.owner;
        let is_full = building
            .recipe()
            .is_some_and(|recipe| self.room(owner, recipe.output, self.storage_limit(owner)) == 0);
        let mut people = self.workers_of(building.id).peekable();
        is_full && people.peek().is_some() && people.all(Worker::is_idle)
    }

    fn can_fetch(&self, building: &Building) -> Option<(Ware, i32)> {
        let recipe = building.recipe().filter(|_| building.is_finished())?;
        let (input, needed) = recipe.input?;
        let owner = building.owner;
        let is_wanted = self.input_at_hand(building, input) + needed <= needed * TURNS_IN_STOCK
            && self.stock(owner, input) >= needed
            && (building.ready < recipe.load * TURNS_IN_STOCK
                || self.room(owner, recipe.output, self.storage_limit(owner)) > 0);
        is_wanted.then_some((input, needed))
    }

    /// A worker at the store takes along what his workshop needs.
    pub(crate) fn fetch(&mut self, at: usize) {
        let worker = &self.workers[at];
        let (id, owner) = (worker.building, worker.owner);
        let wanted = self.building(id).and_then(|shop| self.can_fetch(shop));
        if let Some((input, amount)) = wanted {
            self.take_out(owner, input, amount);
            self.workers[at].load_up(input, amount);
        }
    }

    /// Puts down what he brought and begins a turn if there is enough for it.
    pub(crate) fn begin_turn(&mut self, at: usize, index: usize, recipe: &Recipe) {
        let id = self.buildings[index].id;
        let mut taken = 0;
        if let Some((input, needed)) = recipe.input {
            let worker = &mut self.workers[at];
            if worker.cargo() == input {
                self.buildings[index].supply += std::mem::take(&mut worker.load);
            }
            let me = worker.id;
            let others = self.workers_of(id).filter(|other| other.id != me);
            let busy = others.filter(|other| other.is_at_a_turn());
            taken = (busy.count() as i32 + 1) * needed;
        }
        let building = &self.buildings[index];
        let is_full = building.ready >= recipe.load * TURNS_IN_STOCK;
        if is_full || building.supply < taken {
            self.workers[at].idle();
        } else {
            self.workers[at].task = Task::Working(recipe.work_ticks);
        }
    }

    /// The input is only used up now: whoever is called away before leaves it here.
    pub(crate) fn finish_turn(&mut self, at: usize, index: usize, recipe: &Recipe) {
        let building = &mut self.buildings[index];
        let stores = &mut self.trade.stores[building.owner];
        if let Some((input, needed)) = recipe.input {
            if building.supply < needed {
                self.workers[at].idle();
                return;
            }
            building.supply -= needed;
            stores.used[input as usize] += needed;
        }
        building.ready += recipe.load;
        stores.made[recipe.output as usize] += recipe.load;
        if !self.carry_off(at, index, recipe) {
            self.begin_turn(at, index, recipe);
        }
    }

    /// Takes the product to the store if there is room for it, with some of what waits here.
    fn carry_off(&mut self, at: usize, index: usize, recipe: &Recipe) -> bool {
        let building = &self.buildings[index];
        let owner = building.owner;
        let room = self.room(owner, recipe.output, self.storage_limit(owner));
        let amount = building.ready.min(2 * recipe.load);
        if amount == 0 || room == 0 {
            return false;
        }
        self.buildings[index].ready -= amount;
        self.workers[at].load_up(recipe.output, amount);
        self.go_to_store(at);
        true
    }

    /// Once a second somebody who waits looks around again.
    pub(crate) fn look_around(&mut self, at: usize, index: usize, recipe: &Recipe) {
        if self.carry_off(at, index, recipe) {
            return;
        }
        self.begin_turn(at, index, recipe);
        if self.workers[at].is_idle() && self.can_fetch(&self.buildings[index]).is_some() {
            self.go_to_store(at);
        }
    }

    pub(crate) fn go_to_store(&mut self, at: usize) {
        let worker = &self.workers[at];
        let (owner, pos) = (worker.owner, worker.pos);
        // Whoever has just set out is still in the gate and only turns round.
        let is_inside = self.is_in_gate(worker);
        let here = self.walk().tile_of(pos).filter(|_| !is_inside);
        let route = here.map_or(Vec::new(), |here| {
            let storages = self.stores_for(owner, here);
            self.route(&storages, here)
        });
        let worker = &mut self.workers[at];
        worker.task = Task::Carrying;
        worker.step = 0;
        worker.route = route;
    }

    /// What lies in a workshop goes back to the store before it is torn down.
    pub(crate) fn clear_out(&mut self, building: &Building) {
        for (ware, amount) in self.contents(building) {
            self.put_in(building.owner, ware, amount);
        }
        self.drop_staple(building.id);
        self.forget_trade_of(building.id);
    }

    pub(crate) fn write_off(&mut self, building: &Building) {
        for (ware, amount) in self.contents(building) {
            self.trade.stores[building.owner].lost[ware as usize] += amount;
        }
        self.drop_staple(building.id);
        self.forget_trade_of(building.id);
    }

    /// What lies in a workshop or before a landing.
    fn contents(&self, building: &Building) -> Vec<(Ware, i32)> {
        let recipe = building.recipe();
        let input = recipe.and_then(|recipe| recipe.input);
        let inside = [
            input.map(|(ware, _)| (ware, building.supply)),
            recipe.map(|recipe| (recipe.output, building.ready)),
        ];
        let all = inside.into_iter().chain(self.piled(building)).flatten();
        all.filter(|(_, amount)| *amount > 0).collect()
    }

    /// Tools or arms. What was made before goes to the store.
    pub(crate) fn order_make(&mut self, player: usize, id: i32, what: i32) -> Result<(), Reason> {
        let at = self.own_building(player, id)?;
        if self.buildings[at].kind != Kind::Smithy || !(0..2).contains(&what) {
            return Err(Reason::UnknownTarget);
        }
        let makes_arms = what == 1;
        if self.buildings[at].makes_arms != makes_arms {
            let output = self.buildings[at].output_ware();
            let ready = std::mem::take(&mut self.buildings[at].ready);
            if let Some(output) = output.filter(|_| ready > 0) {
                self.put_in(player, output, ready);
            }
            self.buildings[at].makes_arms = makes_arms;
        }
        Ok(())
    }
}
