//! Wares, the market with its prices and the rafts that carry wares to foreign markets.
//! Prices and their proof: `docs/research/Task_10-economy.md`, section 5; rafts: section 6.3.

use crate::construction::per_mille;
use crate::data::{COINS, FOOD, Goods, Kind, MINUTE, Reason, SECOND, Ware};
use crate::folk;
use crate::math::{Point, heading};
use crate::research::Advance;
use crate::river_net::{COURSE, END};
use crate::sim::{Building, Sim, Task};
use crate::store::stored;

/// Pieces that change hands at once.
pub const LOT: i32 = 10;
/// Lots of one order.
const LARGEST_ORDER: i32 = 100;
/// Coins for a lot at rest, without the share of the market. Index = `Ware`, 0 is not traded.
pub const VALUES: [i32; WARES] = [8, 13, 30, 10, 0, 15, 38, 15, 80, 38, 38, 0];
const WARES: usize = Ware::ALL.len();
/// Buying costs at least this share of the value in percent, and more with every step.
const BUY_PERCENT: i32 = 120;
const BUY_STEP: i32 = 8;
/// Selling brings at most this share, and less with every step.
const SELL_PERCENT: i32 = 80;
pub(crate) const SELL_STEP: i32 = 4;
/// Below `BUY_PERCENT`, else goods could be bought for the raft.
const RAFT_PERCENT: i32 = 110;
/// Farthest from rest a price gets, up and down.
pub const PRICE_STEPS: i32 = 10;

pub const LARGEST_RAFT: i32 = 20;
/// Steps until the next raft of a landing lies ready.
pub const RAFT_PAUSE: i32 = 120 * SECOND;
/// A newly chosen ware is loaded for so long, else a mere try would cost 20 pieces.
pub(crate) const LOADING: i32 = 15 * SECOND;
/// Steps until the load is paid, however long the river is.
pub const RAFT_JOURNEY: i32 = 30 * SECOND;
const TICKS_PER_TILE: i32 = 4;
/// Then a raft ties up.
const FARTHEST_RAFT: i32 = 32;
/// With so much river before it a landing looks right.
const GOOD_CURRENT: i32 = 8;
pub(crate) const LARGEST_RESERVE: i32 = 100_000;
/// No match comes near it, and sums with it still fit.
const LARGEST_COUNT: i32 = 1_000_000_000;

/// A smithy stops here, else it would use up the iron of the knights.
const MOST_TOOLS: i32 = 20;
const MOST_ARMS: i32 = 24;
/// So long the tool of a workplace holds.
pub const TOOL_TICKS: i32 = 240 * SECOND;
/// Damage of a man with arms from the smithy.
pub const ARMED_PERCENT: i32 = 110;

/// What a player owns besides `Goods`, and what became of it. Lists by `Ware` where nothing else
/// is said.
#[derive(Clone, Debug, Default)]
pub struct Stores {
    /// In the store, from grain to arms.
    pub wares: [i32; 6],
    /// Part of `goods[FOOD]` like the dishes of the larder.
    pub bread: i32,
    pub(crate) last_bread: Option<i32>,
    pub(crate) is_bread_next: bool,
    /// Made in fields and workshops, and worked up there.
    pub made: [i32; WARES],
    pub used: [i32; WARES],
    pub shipped: [i32; WARES],
    /// Tools and arms that somebody took.
    pub given: [i32; WARES],
    /// Lay in a workshop that was destroyed.
    pub lost: [i32; WARES],
    /// At the market. The hard computer answers it.
    pub bought: [i32; WARES],
}

stored!(Stores {
    wares,
    bread,
    last_bread,
    is_bread_next,
    made,
    used,
    shipped,
    given,
    lost,
    bought,
});

#[derive(Clone, Debug)]
pub struct Raft {
    pub id: i32,
    pub owner: usize,
    pub ware: Ware,
    pub amount: i32,
    pub tile: usize,
    /// Then the load is paid and the raft is gone.
    pub due: i32,
}

stored!(Raft {
    id,
    owner,
    ware,
    amount,
    tile,
    due,
});

#[derive(Clone, Debug, Default)]
pub struct Trade {
    /// Steps from rest by `Ware`, shared by both players: above 0 somebody bought.
    pub prices: [i32; WARES],
    pub stores: [Stores; 2],
    pub rafts: Vec<Raft>,
    /// Soldiers with arms from the smithy. Their ids ascend; the fallen stay for a minute.
    pub armed: Vec<i32>,
}

stored!(Trade {
    prices,
    stores,
    rafts,
    armed
});

impl Trade {
    /// One minute without trade.
    pub fn recover(&mut self) {
        for price in &mut self.prices {
            *price -= price.signum() * ((price.abs() + 3) / 4);
        }
    }
}

/// Coins for the next lot, always rounded against the player.
pub fn buy_price(ware: Ware, steps: i32) -> i32 {
    let percent = BUY_PERCENT + BUY_STEP * steps.max(0);
    (VALUES[ware as usize] * percent + 99) / 100
}

pub fn sell_price(ware: Ware, steps: i32) -> i32 {
    VALUES[ware as usize] * (SELL_PERCENT + SELL_STEP * steps.min(0)) / 100
}

pub fn raft_price(ware: Ware) -> i32 {
    VALUES[ware as usize] * RAFT_PERCENT / 100
}

pub(crate) fn traded(ware: i32) -> Result<Ware, Reason> {
    Ware::from_id(ware)
        .filter(|ware| VALUES[*ware as usize] > 0)
        .ok_or(Reason::UnknownTarget)
}

/// Food stays at home, else a town could starve by mistake.
pub(crate) fn goes_by_raft(ware: Ware) -> bool {
    VALUES[ware as usize] > 0 && ware != Ware::Food
}

impl Sim {
    pub fn stock(&self, player: usize, ware: Ware) -> i32 {
        match ware as usize {
            good @ 0..5 => self.players[player].goods[good],
            _ if ware == Ware::Bread => self.trade.stores[player].bread,
            ware => self.trade.stores[player].wares[ware - 5],
        }
    }

    pub(crate) fn put_in(&mut self, player: usize, ware: Ware, amount: i32) {
        let mut goods: Goods = [0; 5];
        match ware as usize {
            good @ 0..5 => goods[good] = amount,
            _ if ware == Ware::Bread => {
                goods[FOOD] = amount;
                let stores = &mut self.trade.stores[player];
                stores.bread += amount;
                stores.last_bread = Some(self.tick);
            }
            ware => self.trade.stores[player].wares[ware - 5] += amount,
        }
        self.receive(player, &goods);
    }

    /// Bread is only ever eaten.
    pub(crate) fn take_out(&mut self, player: usize, ware: Ware, amount: i32) {
        match ware as usize {
            good @ 0..5 => {
                let mut goods: Goods = [0; 5];
                goods[good] = amount;
                self.pay(player, &goods);
            }
            ware => self.trade.stores[player].wares[ware - 5] -= amount,
        }
    }

    /// Room for what the own people make. `limit` is `storage_limit`.
    pub(crate) fn room(&self, player: usize, ware: Ware, limit: i32) -> i32 {
        (most(ware, limit) - self.stored(player, ware)).max(0)
    }

    /// What counts for the limit of the store: bread needs its room among the food.
    pub(crate) fn stored(&self, player: usize, ware: Ware) -> i32 {
        match ware {
            Ware::Bread => self.players[player].goods[FOOD],
            _ => self.stock(player, ware),
        }
    }

    pub(crate) fn fit_table(&mut self, player: usize) {
        let owner = &mut self.players[player];
        let bread = &mut self.trade.stores[player].bread;
        folk::fit_table(&mut owner.larder, bread, owner.goods[FOOD]);
    }

    // ---- Market ----

    pub(crate) fn buy(&mut self, player: usize, ware: i32, lots: i32) -> Result<(), Reason> {
        let ware = self.check_order(player, ware, lots)?;
        if self.is_encircled(player) {
            return Err(Reason::Encircled);
        }
        let mut steps = self.trade.prices[ware as usize];
        let mut cost = 0;
        for _ in 0..lots {
            cost += buy_price(ware, steps);
            steps = (steps + 1).min(PRICE_STEPS);
        }
        if self.players[player].goods[COINS] < cost {
            return Err(Reason::NotEnoughGoods);
        }
        if self.stock(player, ware) + lots * LOT > self.storage_limit(player) {
            return Err(Reason::StoreFull);
        }
        self.take_out(player, Ware::Coins, cost);
        self.put_in(player, ware, lots * LOT);
        self.trade.stores[player].bought[ware as usize] += lots * LOT;
        self.trade.prices[ware as usize] = steps;
        Ok(())
    }

    pub(crate) fn sell(&mut self, player: usize, ware: i32, lots: i32) -> Result<(), Reason> {
        let ware = self.check_order(player, ware, lots)?;
        if self.stock(player, ware) < lots * LOT {
            return Err(Reason::NotEnoughGoods);
        }
        let mut steps = self.trade.prices[ware as usize];
        let mut revenue = 0;
        for _ in 0..lots {
            revenue += self.sale_price(player, ware, steps);
            steps = (steps - 1).max(-PRICE_STEPS);
        }
        self.take_out(player, ware, lots * LOT);
        self.put_in(player, Ware::Coins, revenue);
        self.trade.prices[ware as usize] = steps;
        Ok(())
    }

    fn check_order(&self, player: usize, ware: i32, lots: i32) -> Result<Ware, Reason> {
        let ware = traded(ware)?;
        if !(1..=LARGEST_ORDER).contains(&lots) {
            return Err(Reason::UnknownTarget);
        }
        let mut own = self.finished(player);
        own.any(|building| building.kind == Kind::Market)
            .then_some(ware)
            .ok_or(Reason::NeedsMarket)
    }

    // ---- Rafts ----

    /// What the rafts of a landing load, -1 for nothing, and how much of it stays in the store.
    pub(crate) fn order_cargo(
        &mut self,
        player: usize,
        id: i32,
        ware: i32,
        reserve: i32,
    ) -> Result<(), Reason> {
        let at = self.own_building(player, id)?;
        let cargo = match ware {
            -1 => None,
            ware => {
                let ware = traded(ware)?;
                Some(ware).filter(|ware| goes_by_raft(*ware))
            }
        };
        let is_landing = self.buildings[at].kind == Kind::Landing;
        let is_known = cargo.is_some() || ware == -1;
        if !is_landing || !is_known || !(0..=LARGEST_RESERVE).contains(&reserve) {
            return Err(Reason::UnknownTarget);
        }
        let before = self.buildings[at].clone();
        self.change_first_ware(&before, cargo);
        let landing = &mut self.buildings[at];
        if cargo.is_some() && cargo != landing.cargo {
            landing.next_raft = landing.next_raft.max(self.tick + LOADING);
        }
        landing.cargo = cargo;
        landing.reserve = reserve;
        Ok(())
    }

    /// The next tile on the way of the water.
    pub(crate) fn downstream(&self, tile: usize) -> Option<usize> {
        let course = *self.map.flow.get(tile)?;
        if course == 0 || course == END {
            return None;
        }
        let (dx, dy) = COURSE[usize::from(course) - 1];
        usize::try_from(tile as i32 + dy * self.map.size + dx).ok()
    }

    /// Tiles a raft can go from here, at most `FARTHEST_RAFT`.
    fn run_from(&self, mut tile: usize) -> i32 {
        let mut run = 0;
        while run < FARTHEST_RAFT
            && let Some(next) = self.downstream(tile)
        {
            tile = next;
            run += 1;
        }
        run
    }

    /// Where rafts of a landing on this plot cast off, with the river before them. On a lake at
    /// the end of a river they are sold where they lie, so that no castle is left without. The
    /// first land has no rivers with a direction, so nothing starts there.
    pub(crate) fn mooring(&self, x: i32, y: i32) -> Option<(usize, i32)> {
        let size = Kind::Landing.data().size;
        let water = self.map.around(x, y, size, 1);
        let runs = water.filter_map(|(x, y)| {
            let tile = self.map.index(x, y)?;
            let has_course = self.map.flow.get(tile).is_some_and(|course| *course > 0);
            has_course.then(|| (self.run_from(tile), tile))
        });
        let (run, tile) = runs.max_by_key(|&(run, tile)| (run, std::cmp::Reverse(tile)))?;
        Some((tile, run))
    }

    pub(crate) fn has_good_current(&self, x: i32, y: i32) -> bool {
        self.mooring(x, y)
            .is_some_and(|(_, run)| run >= GOOD_CURRENT)
    }

    fn drift(&mut self) {
        for at in 0..self.trade.rafts.len() {
            let raft = &self.trade.rafts[at];
            let under_way = RAFT_JOURNEY - (raft.due - self.tick);
            let is_moving =
                under_way % TICKS_PER_TILE == 0 && under_way <= FARTHEST_RAFT * TICKS_PER_TILE;
            if let Some(next) = self.downstream(raft.tile).filter(|_| is_moving) {
                self.trade.rafts[at].tile = next;
            }
        }
        let tick = self.tick;
        let arrived = self.trade.rafts.extract_if(.., |raft| raft.due <= tick);
        for raft in arrived.collect::<Vec<_>>() {
            let revenue = self.raft_revenue(&raft);
            self.put_in(raft.owner, Ware::Coins, revenue);
        }
    }

    fn cast_off(&mut self, at: usize) {
        let landing = &self.buildings[at];
        let (id, owner) = (landing.id, landing.owner);
        let Some(ware) = landing.cargo else {
            return;
        };
        let is_held_back = self.tick < landing.next_raft || !self.may_cast_off(owner);
        if !landing.is_finished() || is_held_back {
            return;
        }
        let spare = (self.stock(owner, ware) - landing.reserve).min(LARGEST_RAFT);
        let is_manned = self
            .workers_of(id)
            .any(|worker| matches!(worker.task, Task::Working(_)));
        if spare < LOT || !is_manned {
            return;
        }
        let Some((tile, _)) = self.mooring(landing.x, landing.y) else {
            return;
        };
        let amount = spare / LOT * LOT;
        self.take_out(owner, ware, amount);
        self.launch(at, ware, amount, tile);
    }

    // ---- Tools and arms ----

    fn hand_out_tools(&mut self, at: usize) {
        let place = &self.buildings[at];
        let (id, owner) = (place.id, place.owner);
        let is_due = place.wears_tools() && place.is_finished() && self.tick >= place.tools_until;
        if !is_due || self.stock(owner, Ware::Tools) == 0 || self.workers_of(id).count() == 0 {
            return;
        }
        self.take_out(owner, Ware::Tools, 1);
        self.trade.stores[owner].given[Ware::Tools as usize] += 1;
        self.buildings[at].tools_until = self.tick + TOOL_TICKS;
    }

    /// A new man takes arms from the store if there are any.
    pub(crate) fn arm(&mut self, owner: usize, soldier: i32) {
        if self.stock(owner, Ware::Arms) > 0 {
            self.take_out(owner, Ware::Arms, 1);
            self.trade.stores[owner].given[Ware::Arms as usize] += 1;
            self.trade.armed.push(soldier);
        }
    }

    pub fn is_armed(&self, soldier: i32) -> bool {
        self.trade.armed.binary_search(&soldier).is_ok()
    }

    pub(crate) fn with_arms(&self, soldier: usize, damage: i32) -> i32 {
        if self.is_armed(self.soldiers[soldier].id) {
            damage * ARMED_PERCENT / 100
        } else {
            damage
        }
    }

    // ---- Step and state ----

    pub(crate) fn step_trade(&mut self) {
        self.step_commerce();
        self.drift();
        if self.tick % MINUTE == 0 {
            self.trade.recover();
            let mut armed = std::mem::take(&mut self.trade.armed);
            armed.retain(|id| {
                self.soldiers.iter().any(|soldier| soldier.id == *id)
                    || self.guards().any(|(_, man)| man.id == *id)
            });
            self.trade.armed = armed;
        }
        if self.tick % SECOND != 0 {
            return;
        }
        self.trade_by_preset(self.tick / SECOND);
        for at in 0..self.buildings.len() {
            self.hand_out_tools(at);
            let place = &self.buildings[at];
            if place.kind != Kind::Landing {
                continue;
            }
            if self.has(place.owner, Advance::Staple) {
                self.work_staple(at);
            } else {
                self.cast_off(at);
            }
        }
    }

    /// Do these numbers come from a match?
    pub(crate) fn is_trade_sound(&self) -> bool {
        let trade = &self.trade;
        let are_prices_sound = trade.prices.iter().zip(VALUES).all(|(price, value)| {
            let most = if value > 0 { PRICE_STEPS } else { 0 };
            (-most..=most).contains(price)
        });
        let are_stores_sound = trade
            .stores
            .iter()
            .zip(&self.players)
            .all(|(stores, player)| {
                let books = [
                    &stores.made,
                    &stores.used,
                    &stores.shipped,
                    &stores.given,
                    &stores.lost,
                    &stores.bought,
                ];
                let table = i64::from(stores.bread)
                    + player
                        .larder
                        .iter()
                        .map(|dish| i64::from(*dish))
                        .sum::<i64>();
                let is_count = |amount: &i32| (0..=LARGEST_COUNT).contains(amount);
                let goods = [&player.goods, &player.received, &player.spent];
                let is_small = |amount: &i32| *amount <= LARGEST_COUNT;
                stores.wares.iter().all(is_count)
                    && books.into_iter().flatten().all(is_count)
                    && goods.into_iter().flatten().all(is_small)
                    && stores.bread >= 0
                    && (stores.bread == 0 || table <= i64::from(player.goods[FOOD]))
            });
        let is_id = |id: i32| (1..self.next_id).contains(&id);
        let are_rafts_sound = trade.rafts.is_sorted_by(|a, b| a.id < b.id)
            && trade.rafts.iter().all(|raft| {
                is_id(raft.id)
                    && raft.owner < 2
                    && goes_by_raft(raft.ware)
                    && [LOT, LARGEST_RAFT].contains(&raft.amount)
                    && self
                        .map
                        .flow
                        .get(raft.tile)
                        .is_some_and(|course| *course > 0)
                    && raft.due > self.tick
                    && raft.due - self.tick <= RAFT_JOURNEY
            });
        let are_arms_sound = trade.armed.iter().all(|id| is_id(*id))
            && trade.armed.is_sorted_by(|before, after| before < after);
        are_prices_sound
            && are_stores_sound
            && are_rafts_sound
            && are_arms_sound
            && self
                .buildings
                .iter()
                .all(|building| self.is_work_sound(building))
    }

    fn is_work_sound(&self, building: &Building) -> bool {
        let (supply, ready) = building.recipe().map_or((0, 0), |recipe| {
            let needed = recipe.input.map_or(0, |(_, needed)| needed);
            (needed * 3, recipe.load * 6)
        });
        let is_landing = building.kind == Kind::Landing;
        let soon = |tick: i32, span: i32| {
            tick >= 0 && i64::from(tick) <= i64::from(self.tick) + i64::from(span)
        };
        (0..=supply).contains(&building.supply)
            && (0..=ready).contains(&building.ready)
            && (building.kind == Kind::Smithy || !building.makes_arms)
            && soon(building.tools_until, TOOL_TICKS)
            && soon(building.next_raft, RAFT_PAUSE)
            && building.starving_since.is_none_or(|since| soon(since, 0))
            && building
                .cargo
                .is_none_or(|ware| is_landing && goes_by_raft(ware))
            && (0..=LARGEST_RESERVE).contains(&building.reserve)
    }

    /// Where a raft is between two tiles, and where it is heading.
    pub(crate) fn raft_place(&self, raft: &Raft) -> (Point, i32) {
        let center = |tile: usize| self.walk().center(tile);
        let here = center(raft.tile);
        let under_way = RAFT_JOURNEY - (raft.due - self.tick);
        let Some(next) = self.downstream(raft.tile).map(center) else {
            return (here, 0);
        };
        let ahead = heading(next.x - here.x, next.y - here.y);
        if under_way >= FARTHEST_RAFT * TICKS_PER_TILE {
            return (here, ahead);
        }
        let part = under_way % TICKS_PER_TILE;
        let between = |from: i32, to: i32| from + (to - from) * part / TICKS_PER_TILE;
        let place = Point::new(between(here.x, next.x), between(here.y, next.y));
        (place, ahead)
    }

    /// The river before a landing in tiles, 0 on a lake, -1 where no raft ever starts.
    pub(crate) fn river_before(&self, landing: &Building) -> i32 {
        self.mooring(landing.x, landing.y)
            .map_or(-1, |(_, run)| run)
    }

    /// Progress of the raft that is being built, in thousandths.
    pub(crate) fn raft_progress(&self, landing: &Building) -> i32 {
        let left = (landing.next_raft - self.tick).clamp(0, RAFT_PAUSE);
        per_mille(RAFT_PAUSE - left, RAFT_PAUSE)
    }
}

/// How much of a ware the own people make at most.
pub(crate) fn most(ware: Ware, limit: i32) -> i32 {
    match ware {
        Ware::Tools => limit.min(MOST_TOOLS),
        Ware::Arms => limit.min(MOST_ARMS),
        _ => limit,
    }
}
