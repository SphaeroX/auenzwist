//! What the way of trade adds on its later steps: toll from strange merchants, carts over land,
//! hired troops and the market day. `docs/research/Task_18-research.md`, section 5.1.
//!
//! Strange merchants belong to nobody. They only exist as a way with times, like the carts, so
//! nobody can attack them and they stand in nobody's way.

use crate::data::{COINS, EventKind, FOOD, Goods, Kind, MINUTE, Reason, SECOND, Troop, Ware};
use crate::field::FieldKey;
use crate::math::{Point, UNIT, heading};
use crate::path::{FAR, NEIGHBOURS};
use crate::research::Advance;
use crate::sim::{Building, Sim, Task};
use crate::store::{Damaged, Reader, Stored, stored};
use crate::trade::{
    LARGEST_RAFT, LARGEST_RESERVE, LOADING, LOT, Raft, SELL_STEP, VALUES, goes_by_raft, raft_price,
    sell_price, traded,
};

/// Between two strange merchants.
const TOLL_EVERY: i32 = 45 * SECOND;
const TOLL: i32 = 8;
/// Share of the revenue of a strange raft in percent.
const RAFT_TOLL: i32 = 10;
const TOLL_REACH: i32 = 3 * UNIT;
/// So many men of a hostile squad this near keep merchants away.
const TOLL_FEAR: i32 = 5 * UNIT;
const FRIGHTENING: usize = 4;
/// Tiles on which a strange raft is seen, above and below a landing.
const RAFT_SIGHT: usize = 16;
/// A strange cart comes into sight so many tiles before a landing, in time for its turn.
const CART_SIGHT: usize = 40;
const RAFT_TICKS: i32 = 4;
const CART_TICKS: i32 = 10;

/// Steps until the load of an own cart is paid, however long its way is.
pub const CART_JOURNEY: i32 = 60 * SECOND;
/// Between two carts of a market.
pub const CART_PAUSE: i32 = 120 * SECOND;
/// Tiles that a cart gets in this time. Beyond them it is paid on the way.
const CART_WAY: usize = (CART_JOURNEY / CART_TICKS) as usize;

pub const HIRE_COINS: i32 = 120;
/// Between two squads of one barracks.
pub const HIRE_REST: i32 = 40 * SECOND;

const DAY_COST: Goods = {
    let mut cost = [0; 5];
    cost[COINS] = 40;
    cost[FOOD] = 20;
    cost
};
pub const DAY_TICKS: i32 = MINUTE;
/// After the day.
pub const DAY_REST: i32 = 8 * MINUTE;
/// Instead of 80, still below the cheapest purchase.
const DAY_PERCENT: i32 = 110;
/// No market day with an enemy this near.
const DAY_FEAR: i32 = 14 * UNIT;

/// The toll of a house.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Toll {
    /// When the next merchant pays, 0 as long as there is no landing for it.
    pub next: i32,
    pub is_cart_next: bool,
}

stored!(Toll { next, is_cart_next });

/// A strange merchant on his way past a landing.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Wagon {
    pub id: i32,
    /// Who takes the toll.
    pub taker: usize,
    pub landing: i32,
    pub is_raft: bool,
    /// From this step on he is in sight.
    pub start: i32,
    /// Place of the landing in `path`.
    pub passing: usize,
    pub path: Vec<u32>,
}

stored!(Wagon {
    id,
    taker,
    landing,
    is_raft,
    start,
    passing,
    path
});

impl Wagon {
    fn ticks_per_tile(&self) -> i32 {
        if self.is_raft { RAFT_TICKS } else { CART_TICKS }
    }

    pub fn pays_at(&self) -> i32 {
        self.start + self.passing as i32 * self.ticks_per_tile()
    }

    fn is_gone(&self, tick: i32) -> bool {
        tick - self.start >= (self.path.len() as i32 - 1) * self.ticks_per_tile()
    }
}

/// What the carts of a market load.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Route {
    pub market: i32,
    pub ware: Option<Ware>,
    /// How much of it stays in the store.
    pub reserve: i32,
    /// The next cart does not leave before.
    pub next: i32,
}

stored!(Route {
    market,
    ware,
    reserve,
    next
});

/// A loaded cart.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Cart {
    pub id: i32,
    pub owner: usize,
    pub ware: Ware,
    pub amount: i32,
    /// Then the load is paid and the cart is gone.
    pub due: i32,
    pub path: Vec<u32>,
}

stored!(Cart {
    id,
    owner,
    ware,
    amount,
    due,
    path
});

/// Part of `Research`. As long as nothing of it is used it takes up no words.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Commerce {
    /// Mercenaries by their ids as soldiers. They are no residents.
    pub hired: Vec<i32>,
    /// Barracks that cannot provide mercenaries yet, and until when. Sorted.
    pub rests: Vec<(i32, i32)>,
    pub tolls: [Toll; 2],
    pub merchants: Vec<Wagon>,
    /// Rafts that owe toll out of their revenue. Sorted.
    pub tolled: Vec<i32>,
    /// By market. Only those with a ware or a pause.
    pub routes: Vec<Route>,
    pub carts: Vec<Cart>,
    /// When the last market day of each side ended or will end, 0 without a rest after it.
    pub days: [i32; 2],
}

stored!(Commerce {
    hired,
    rests,
    tolls,
    merchants,
    tolled,
    routes,
    carts,
    days
});

impl Commerce {
    /// Begins the block, which no other part of the research begins with.
    const BLOCK: i32 = -5;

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
        let commerce = Self::read(input)?;
        // There is only one way to write nothing.
        (commerce != Self::default())
            .then_some(commerce)
            .ok_or(Damaged)
    }
}

/// Why no merchant comes, `COMMERCE` in `src/sim/protocol.ts`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum TollStop {
    None,
    NoWorker,
    EnemyNear,
    NoWay,
}

/// Coins for the next lot on a market day.
pub fn day_price(ware: Ware, steps: i32) -> i32 {
    VALUES[ware as usize] * (DAY_PERCENT + SELL_STEP * steps.min(0)) / 100
}

fn revenue(ware: Ware, amount: i32) -> i32 {
    amount / LOT * raft_price(ware)
}

/// What a strange raft owes at a landing.
fn toll_of(raft: &Raft) -> i32 {
    revenue(raft.ware, raft.amount) * RAFT_TOLL / 100
}

impl Sim {
    fn commerce(&self) -> Option<&Commerce> {
        self.research.as_ref().map(|research| &research.commerce)
    }

    fn commerce_mut(&mut self) -> Result<&mut Commerce, Reason> {
        let research = self.research.as_mut().ok_or(Reason::UnknownTarget)?;
        Ok(&mut research.commerce)
    }

    // ---- Hired troops ----

    /// Mercenaries of both sides, by id. Empty without research.
    pub(crate) fn hired(&self) -> &[i32] {
        self.commerce().map_or(&[], |commerce| &commerce.hired)
    }

    pub(crate) fn is_hired(&self, soldier: i32) -> bool {
        self.hired().binary_search(&soldier).is_ok()
    }

    /// Soldiers out of the people of a player: the only ones to take from his residents.
    pub(crate) fn levied(&self, player: usize) -> i32 {
        let men = self.soldiers.iter().filter(|man| man.owner == player);
        let guards = self.guards().filter(|(owner, _)| *owner == player);
        let levied = men.map(|man| man.id).chain(guards.map(|(_, man)| man.id));
        levied.filter(|&id| !self.is_hired(id)).count() as i32
    }

    /// Everybody under arms, mercenaries as well. For the display and the end of a match.
    pub(crate) fn armed_men(&self, player: usize) -> i32 {
        let men = self.soldiers.iter().filter(|man| man.owner == player);
        let guards = self.guards().filter(|(owner, _)| *owner == player);
        (men.count() + guards.count()) as i32
    }

    pub(crate) fn has_hired_men(&self, squad: i32) -> bool {
        let mut men = self.soldiers[self.members(squad)].iter();
        men.any(|man| self.is_hired(man.id))
    }

    /// Whoever left the field is no mercenary any more.
    pub(crate) fn forget_hired(&mut self) {
        if self.hired().is_empty() {
            return;
        }
        let mut alive: Vec<i32> = self.soldiers.iter().map(|man| man.id).collect();
        alive.extend(self.guards().map(|(_, man)| man.id));
        alive.sort_unstable();
        if let Ok(commerce) = self.commerce_mut() {
            commerce.hired.retain(|id| alive.binary_search(id).is_ok());
        }
    }

    pub(crate) fn hire_troop(&mut self, player: usize, id: i32, troop: i32) -> Result<(), Reason> {
        let at = self.own_building(player, id)?;
        let troop = Troop::from_id(troop)
            .filter(|troop| is_for_hire(*troop))
            .ok_or(Reason::UnknownTarget)?;
        let barracks = &self.buildings[at];
        if barracks.kind != Kind::Barracks {
            return Err(Reason::UnknownTarget);
        }
        if !barracks.is_finished() {
            return Err(Reason::NotFinished);
        }
        if self.hire_rest(id) > 0 {
            return Err(Reason::NotReady);
        }
        let mut cost: Goods = [0; 5];
        cost[COINS] = HIRE_COINS;
        if !self.can_pay(player, &cost) {
            return Err(Reason::NotEnoughGoods);
        }
        self.pay(player, &cost);
        let squad = self.spawn_squad(player, troop, self.door(at));
        let men = self.soldiers[self.members(squad)].iter();
        let ids: Vec<i32> = men.map(|man| man.id).collect();
        let until = self.tick + HIRE_REST;
        let commerce = self.commerce_mut()?;
        commerce.hired.extend(ids);
        commerce.hired.sort_unstable();
        commerce.rests.retain(|(barracks, _)| *barracks != id);
        commerce.rests.push((id, until));
        commerce.rests.sort_unstable();
        Ok(())
    }

    /// Steps until a barracks can provide mercenaries again.
    pub(crate) fn hire_rest(&self, barracks: i32) -> i32 {
        let mut rests = self.commerce().into_iter().flat_map(|all| &all.rests);
        let found = rests.find(|(id, _)| *id == barracks);
        found.map_or(0, |(_, until)| (until - self.tick).max(0))
    }

    // ---- Market day ----

    pub(crate) fn call_market_day(&mut self, player: usize) -> Result<(), Reason> {
        self.check_market_day(player)?;
        self.pay(player, &DAY_COST);
        self.players[player].last_feast = Some(self.tick);
        let until = self.tick + DAY_TICKS;
        self.commerce_mut()?.days[player] = until;
        Ok(())
    }

    fn check_market_day(&self, player: usize) -> Result<(), Reason> {
        // What is missing for good comes before what is missing at the moment.
        if !self.has(player, Advance::MarketDay) {
            return Err(Reason::NotResearched);
        }
        let markets = || self.finished(player).filter(|b| b.kind == Kind::Market);
        if markets().next().is_none() {
            return Err(Reason::NeedsMarket);
        }
        if self.commerce().is_some_and(|all| all.days[player] != 0) {
            return Err(Reason::NotReady);
        }
        let is_safe = |market: &Building| {
            let center = market.center();
            let mut men = self.soldiers.iter().filter(|man| man.owner != player);
            !men.any(|man| man.hp > 0 && man.pos.within(center, DAY_FEAR))
        };
        if !markets().any(is_safe) {
            return Err(Reason::EnemyNear);
        }
        if !self.can_pay(player, &DAY_COST) {
            return Err(Reason::NotEnoughGoods);
        }
        Ok(())
    }

    /// Neither a market day nor the rest after one.
    pub(crate) fn may_call_day(&self, player: usize) -> bool {
        self.has(player, Advance::MarketDay)
            && self.commerce().is_some_and(|all| all.days[player] == 0)
    }

    pub(crate) fn day_left(&self, player: usize) -> i32 {
        self.commerce()
            .map_or(0, |all| (all.days[player] - self.tick).max(0))
    }

    /// Coins for the next lot that this player sells at his market.
    pub(crate) fn sale_price(&self, player: usize, ware: Ware, steps: i32) -> i32 {
        if self.day_left(player) > 0 {
            day_price(ware, steps)
        } else {
            sell_price(ware, steps)
        }
    }

    fn step_days(&mut self) {
        for player in 0..2 {
            let until = self.commerce().map_or(0, |all| all.days[player]);
            if until == 0 {
                continue;
            }
            if self.tick == until {
                let market = self
                    .finished(player)
                    .find(|building| building.kind == Kind::Market)
                    .map(Building::center);
                let at = market.unwrap_or_else(|| self.castle_center(player));
                self.emit(EventKind::MarketDayOver, player, at, 0);
            }
            if self.tick >= until + DAY_REST
                && let Ok(commerce) = self.commerce_mut()
            {
                commerce.days[player] = 0;
            }
        }
    }

    // ---- Carts ----

    /// What the carts of a market load, -1 for nothing, and how much of it stays in the store.
    pub(crate) fn order_cart(
        &mut self,
        player: usize,
        id: i32,
        ware: i32,
        reserve: i32,
    ) -> Result<(), Reason> {
        let at = self.own_building(player, id)?;
        let ware = match ware {
            -1 => None,
            ware => Some(traded(ware)?),
        };
        let is_ware = ware.is_none_or(goes_by_raft);
        let market = &self.buildings[at];
        if market.kind != Kind::Market || !is_ware || !(0..=LARGEST_RESERVE).contains(&reserve) {
            return Err(Reason::UnknownTarget);
        }
        if !market.is_finished() {
            return Err(Reason::NotFinished);
        }
        let tick = self.tick;
        let routes = &mut self.commerce_mut()?.routes;
        let old = routes.iter().find(|route| route.market == id).copied();
        let mut next = old.map_or(0, |route| route.next);
        if ware.is_some() && ware != old.and_then(|route| route.ware) {
            next = next.max(tick + LOADING);
        }
        routes.retain(|route| route.market != id);
        if ware.is_some() || next > tick {
            routes.push(Route {
                market: id,
                ware,
                reserve: ware.map_or(0, |_| reserve),
                next,
            });
            routes.sort_unstable_by_key(|route| route.market);
        }
        Ok(())
    }

    /// What the carts of a market load and how much of it stays in the store.
    pub(crate) fn cargo_of_carts(&self, market: i32) -> Option<(Ware, i32)> {
        let mut routes = self.commerce()?.routes.iter();
        let route = routes.find(|route| route.market == market)?;
        route.ware.map(|ware| (ware, route.reserve))
    }

    /// Ways from every market of the land to a building, by length. The first one may be taken.
    fn nearest_market(&mut self, building: usize) -> Option<Vec<u32>> {
        let (id, owner) = (self.buildings[building].id, self.buildings[building].owner);
        let side = self.side;
        self.look(owner);
        let field = self.field(FieldKey::Building(id));
        let markets = self.map.markets.iter();
        let tiles = markets.filter_map(|&(x, y)| self.map.index(x, y));
        let ways = tiles.map(|tile| (self.way(&field, tile), tile));
        let nearest = ways.min().filter(|(way, _)| *way < FAR);
        let path = nearest.map(|(_, tile)| self.route(&field, tile));
        self.side = side;
        path
    }

    /// The same without the way itself.
    fn has_market_way(&self, building: &Building) -> bool {
        let Some(here) = self.map.index(building.x, building.y) else {
            return false;
        };
        let markets = self.map.markets.iter();
        let mut tiles = markets.filter_map(|&(x, y)| self.map.index(x, y));
        tiles.any(|tile| self.is_way_to(building.owner, here, tile))
    }

    fn is_way_to(&self, player: usize, from: usize, to: usize) -> bool {
        let ground = self.ground_of(player);
        let isle = ground.isle(ground.place(0, to));
        isle != 0 && ground.isles_from(ground.place(0, from)).contains(&isle)
    }

    fn step_carts(&mut self) {
        let tick = self.tick;
        let Ok(commerce) = self.commerce_mut() else {
            return;
        };
        let arrived = commerce.carts.extract_if(.., |cart| cart.due <= tick);
        for cart in arrived.collect::<Vec<_>>() {
            self.put_in(cart.owner, Ware::Coins, revenue(cart.ware, cart.amount));
        }
        // In every tick, because a pause may end in the middle of a second.
        if let Ok(commerce) = self.commerce_mut() {
            commerce
                .routes
                .retain(|route| route.ware.is_some() || route.next > tick);
        }
        if tick % SECOND != 0 {
            return;
        }
        for route in self.commerce().map_or(Vec::new(), |all| all.routes.clone()) {
            self.send_cart(route);
        }
    }

    fn send_cart(&mut self, route: Route) {
        let Some((ware, at)) = route.ware.zip(self.building_index(route.market)) else {
            return;
        };
        let owner = self.buildings[at].owner;
        let spare = (self.stock(owner, ware) - route.reserve).min(LARGEST_RAFT);
        if self.tick < route.next || spare < LOT {
            return;
        }
        let Some(mut path) = self.nearest_market(at) else {
            return;
        };
        path.reverse();
        path.truncate(CART_WAY + 1);
        let amount = spare / LOT * LOT;
        self.take_out(owner, ware, amount);
        self.trade.stores[owner].shipped[ware as usize] += amount;
        let cart = Cart {
            id: self.new_id(),
            owner,
            ware,
            amount,
            due: self.tick + CART_JOURNEY,
            path,
        };
        let next = self.tick + CART_PAUSE;
        if let Ok(commerce) = self.commerce_mut() {
            commerce.carts.push(cart);
            let mut routes = commerce.routes.iter_mut();
            if let Some(route) = routes.find(|other| other.market == route.market) {
                route.next = next;
            }
        }
    }

    // ---- Toll ----

    /// The one landing where toll is taken: the oldest with somebody at work, else the oldest.
    fn toll_landing(&self, player: usize) -> Option<&Building> {
        let landings = || self.finished(player).filter(|b| b.kind == Kind::Landing);
        landings()
            .find(|landing| self.is_manned(landing.id))
            .or_else(|| landings().next())
    }

    fn is_manned(&self, building: i32) -> bool {
        self.workers_of(building)
            .any(|man| matches!(man.task, Task::Working(_)))
    }

    /// Why nobody would pay at this landing right now.
    fn toll_stop(&self, landing: &Building) -> TollStop {
        if !self.is_manned(landing.id) {
            return TollStop::NoWorker;
        }
        let is_near = |squad: i32| {
            let men = &self.soldiers[self.members(squad)];
            men.len() >= FRIGHTENING
                && men.iter().any(|man| {
                    let wall = landing.nearest_point(man.pos);
                    wall.within(man.pos, TOLL_FEAR)
                })
        };
        let mut squads = self.squads.iter().filter(|s| s.owner != landing.owner);
        if squads.any(|squad| is_near(squad.id)) {
            TollStop::EnemyNear
        } else if self.has_current(landing) || self.has_market_way(landing) {
            TollStop::None
        } else {
            TollStop::NoWay
        }
    }

    /// A lake has none.
    fn has_current(&self, landing: &Building) -> bool {
        self.river_before(landing) > 0
    }

    fn step_toll(&mut self) {
        for player in 0..2 {
            if self.has(player, Advance::TollRight) {
                self.take_toll(player);
            }
        }
        let tick = self.tick;
        if let Ok(commerce) = self.commerce_mut() {
            commerce.merchants.retain(|wagon| !wagon.is_gone(tick));
        }
    }

    fn take_toll(&mut self, player: usize) {
        let Some(landing) = self.toll_landing(player).cloned() else {
            if let Ok(commerce) = self.commerce_mut() {
                commerce.tolls[player] = Toll::default();
            }
            return;
        };
        let (tick, stop) = (self.tick, self.toll_stop(&landing));
        if stop == TollStop::None {
            self.toll_rafts(&landing);
        }
        let mut toll = self
            .commerce()
            .map_or(Toll::default(), |all| all.tolls[player]);
        if toll.next == 0 {
            if tick % SECOND != 0 || stop != TollStop::None {
                return;
            }
            toll.next = tick + TOLL_EVERY;
        }
        let waits = |wagon: &Wagon| wagon.taker == player && wagon.pays_at() == toll.next;
        let coming = self.commerce().and_then(|all| {
            let mut merchants = all.merchants.iter();
            merchants.find(|wagon| waits(wagon))
        });
        let (is_coming, goal) = (coming.is_some(), coming.map(|wagon| wagon.landing));
        if tick >= toll.next {
            let goal = goal.and_then(|id| self.building(id));
            if goal.is_some_and(|goal| {
                let stop = self.toll_stop(goal);
                matches!(stop, TollStop::None | TollStop::NoWay)
            }) {
                self.put_in(player, Ware::Coins, TOLL);
            }
            toll.next += TOLL_EVERY;
        } else if !is_coming
            && tick % SECOND == 0
            && stop == TollStop::None
            && toll.next - tick <= CART_SIGHT as i32 * CART_TICKS
            && let Some(wagon) = self.next_merchant(&landing, toll)
            && wagon.start >= tick
        {
            toll.is_cart_next = wagon.is_raft;
            if let Ok(commerce) = self.commerce_mut() {
                commerce.merchants.push(wagon);
            }
        }
        if let Ok(commerce) = self.commerce_mut() {
            commerce.tolls[player] = toll;
        }
    }

    /// Whoever comes next, on the water or on land, as far as there is a way for him.
    fn next_merchant(&mut self, landing: &Building, toll: Toll) -> Option<Wagon> {
        let is_raft =
            self.has_current(landing) && !(toll.is_cart_next && self.has_market_way(landing));
        let (passing, path) = if is_raft {
            self.way_past(landing)?
        } else {
            let at = self.building_index(landing.id)?;
            let mut path = self.nearest_market(at)?;
            path.drain(..path.len().saturating_sub(CART_SIGHT + 1));
            let passing = path.len() - 1;
            path.extend_from_within(..passing);
            path[passing + 1..].reverse();
            (passing, path)
        };
        let ticks = if is_raft { RAFT_TICKS } else { CART_TICKS };
        Some(Wagon {
            id: self.new_id(),
            taker: landing.owner,
            landing: landing.id,
            is_raft,
            start: toll.next - passing as i32 * ticks,
            passing,
            path,
        })
    }

    /// The river from above a landing to below it.
    fn way_past(&self, landing: &Building) -> Option<(usize, Vec<u32>)> {
        let (tile, _) = self.mooring(landing.x, landing.y)?;
        // Every tile above with the place in the list of the one that it leads to.
        let mut above = vec![(tile, 0, 0)];
        let mut next = 0;
        while let Some(&(here, _, depth)) = above.get(next) {
            if depth < RAFT_SIGHT {
                let size = self.map.size;
                let (x, y) = (here as i32 % size, here as i32 / size);
                let around = NEIGHBOURS.iter();
                let before = around.filter_map(|(dx, dy)| self.map.index(x + dx, y + dy));
                let before = before.filter(|&tile| self.downstream(tile) == Some(here));
                let found: Vec<_> = before.map(|tile| (tile, next, depth + 1)).collect();
                above.extend(found);
            }
            next += 1;
        }
        let last = above.last()?.2;
        let mut at = above.iter().position(|&(_, _, depth)| depth == last)?;
        let mut path = vec![above[at].0 as u32];
        while at != 0 {
            at = above[at].1;
            path.push(above[at].0 as u32);
        }
        let passing = path.len() - 1;
        let below = std::iter::successors(self.downstream(tile), |&tile| self.downstream(tile));
        path.extend(below.take(RAFT_SIGHT).map(|tile| tile as u32));
        Some((passing, path))
    }

    /// Rafts of the other side pay as soon as they come near.
    fn toll_rafts(&mut self, landing: &Building) {
        let taker = landing.owner;
        if self.has(1 - taker, Advance::EscortRight) {
            return;
        }
        let owes = |raft: &&Raft| {
            let center = self.walk().center(raft.tile);
            raft.owner != taker
                && toll_of(raft) > 0
                && landing.nearest_point(center).within(center, TOLL_REACH)
                && !self.owes_toll(raft.id)
        };
        let found: Vec<(i32, i32)> = self
            .trade
            .rafts
            .iter()
            .filter(owes)
            .map(|raft| (raft.id, toll_of(raft)))
            .collect();
        for (raft, coins) in found {
            self.put_in(taker, Ware::Coins, coins);
            if let Ok(commerce) = self.commerce_mut() {
                commerce.tolled.push(raft);
                commerce.tolled.sort_unstable();
            }
        }
    }

    fn owes_toll(&self, raft: i32) -> bool {
        self.commerce()
            .is_some_and(|all| all.tolled.binary_search(&raft).is_ok())
    }

    /// What a raft brings its owner at the end of its way.
    pub(crate) fn raft_revenue(&mut self, raft: &Raft) -> i32 {
        let all = revenue(raft.ware, raft.amount);
        if !self.owes_toll(raft.id) {
            return all;
        }
        if let Ok(commerce) = self.commerce_mut() {
            commerce.tolled.retain(|id| *id != raft.id);
        }
        all - toll_of(raft)
    }

    // ---- Step and state ----

    pub(crate) fn step_commerce(&mut self) {
        if self.research.is_none() {
            return;
        }
        self.step_days();
        self.step_toll();
        self.step_carts();
        let tick = self.tick;
        if let Ok(commerce) = self.commerce_mut() {
            commerce.rests.retain(|(_, until)| *until > tick);
        }
    }

    /// A building is gone, and with it what was ordered there.
    pub(crate) fn forget_trade_of(&mut self, building: i32) {
        if let Ok(commerce) = self.commerce_mut() {
            commerce.rests.retain(|(barracks, _)| *barracks != building);
            commerce.routes.retain(|route| route.market != building);
        }
    }

    /// Whether orders and steps can have led here.
    pub(crate) fn is_commerce_sound(&self, all: &Commerce) -> bool {
        let tick = i64::from(self.tick);
        let soon = |at: i32, span: i32| {
            let left = i64::from(at) - tick;
            left > 0 && left <= i64::from(span)
        };
        let is_id = |id: i32| (1..self.next_id).contains(&id);
        let mut soldiers: Vec<(i32, usize)> = self
            .soldiers
            .iter()
            .filter(|man| is_for_hire(man.kind))
            .map(|man| (man.id, man.owner))
            .collect();
        soldiers.extend(self.guards_of(is_for_hire));
        soldiers.sort_unstable();
        let are_men_sound = all.hired.is_sorted_by(|a, b| a < b)
            && all.hired.iter().all(|id| {
                let found = soldiers.binary_search_by_key(id, |(id, _)| *id);
                found.is_ok_and(|at| self.has(soldiers[at].1, Advance::HiredTroops))
            });
        let works_in = |id: i32, kind: Kind, advance: Advance| {
            self.building(id).is_some_and(|building| {
                building.kind == kind && building.is_finished() && self.has(building.owner, advance)
            })
        };
        let are_rests_sound = all.rests.is_sorted_by(|a, b| a.0 < b.0)
            && all.rests.iter().all(|&(id, until)| {
                works_in(id, Kind::Barracks, Advance::HiredTroops) && soon(until, HIRE_REST)
            });
        let are_tolls_sound = all.tolls.iter().enumerate().all(|(player, toll)| {
            *toll == Toll::default()
                || (self.has(player, Advance::TollRight) && soon(toll.next, TOLL_EVERY))
        });
        let are_rafts_sound = all.tolled.is_sorted_by(|a, b| a < b)
            && all.tolled.iter().all(|id| {
                let mut rafts = self.trade.rafts.iter();
                rafts.find(|raft| raft.id == *id).is_some_and(|raft| {
                    toll_of(raft) > 0 && self.has(1 - raft.owner, Advance::TollRight)
                })
            });
        let are_merchants_sound = all.merchants.iter().all(|wagon| {
            let start = i64::from(wagon.start);
            is_id(wagon.id)
                && is_id(wagon.landing)
                && wagon.taker < 2
                && self.has(wagon.taker, Advance::TollRight)
                && wagon.passing < wagon.path.len()
                && wagon.path.len() <= 2 * CART_SIGHT + 1
                && self.is_way(&wagon.path)
                && start <= tick + i64::from(TOLL_EVERY)
                && start >= tick - i64::from(TOLL_EVERY) * 2
                && !wagon.is_gone(self.tick)
        });
        let are_routes_sound = all.routes.is_sorted_by(|a, b| a.market < b.market)
            && all.routes.iter().all(|route| {
                works_in(route.market, Kind::Market, Advance::EscortRight)
                    && route.ware.is_none_or(goes_by_raft)
                    && (0..=LARGEST_RESERVE).contains(&route.reserve)
                    && (route.ware.is_some() || (route.reserve == 0 && route.next > self.tick))
                    && route.next > 0
                    && i64::from(route.next) <= tick + i64::from(CART_PAUSE)
            });
        let are_carts_sound = all.carts.is_sorted_by(|a, b| a.id < b.id)
            && all.carts.iter().all(|cart| {
                is_id(cart.id)
                    && cart.owner < 2
                    && self.has(cart.owner, Advance::EscortRight)
                    && goes_by_raft(cart.ware)
                    && [LOT, LARGEST_RAFT].contains(&cart.amount)
                    && soon(cart.due, CART_JOURNEY)
                    && (1..=CART_WAY + 1).contains(&cart.path.len())
                    && self.is_way(&cart.path)
            });
        let are_days_sound = all.days.iter().enumerate().all(|(player, &until)| {
            until == 0
                || (self.has(player, Advance::MarketDay)
                    && until > 0
                    && i64::from(until) <= tick + i64::from(DAY_TICKS)
                    && i64::from(until) + i64::from(DAY_REST) > tick)
        });
        are_men_sound
            && are_rests_sound
            && are_tolls_sound
            && are_rafts_sound
            && are_merchants_sound
            && are_routes_sound
            && are_carts_sound
            && are_days_sound
    }

    /// Whether the tiles lie on the land and one beside the other.
    fn is_way(&self, path: &[u32]) -> bool {
        let size = self.map.size as u32;
        let place = |tile: u32| (tile % size, tile / size);
        path.iter().all(|tile| *tile < size * size)
            && path.windows(2).all(|pair| {
                let ((ax, ay), (bx, by)) = (place(pair[0]), place(pair[1]));
                ax.abs_diff(bx).max(ay.abs_diff(by)) == 1
            })
    }

    /// Where somebody is after so many steps on a way, and where he is heading.
    fn place_on(&self, path: &[u32], steps: i32, ticks_per_tile: i32) -> (Point, i32) {
        let center = |at: usize| self.walk().center(path[at] as usize);
        let last = path.len() - 1;
        let at = (steps / ticks_per_tile) as usize;
        if at >= last {
            let from = center(last.saturating_sub(1));
            let here = center(last);
            return (here, heading(here.x - from.x, here.y - from.y));
        }
        let (here, next) = (center(at), center(at + 1));
        let part = steps % ticks_per_tile;
        let between = |from: i32, to: i32| from + (to - from) * part / ticks_per_tile;
        let place = Point::new(between(here.x, next.x), between(here.y, next.y));
        (place, heading(next.x - here.x, next.y - here.y))
    }

    /// For the display, `COMMERCE` in `src/sim/protocol.ts`. Empty without research.
    pub fn commerce_words(&self) -> Vec<i32> {
        let Some(all) = self.commerce() else {
            return Vec::new();
        };
        let landing = Some(())
            .filter(|()| self.has(0, Advance::TollRight))
            .and_then(|()| self.toll_landing(0));
        let stop = landing.map_or(TollStop::None, |landing| self.toll_stop(landing));
        let rest = if all.days[0] == 0 {
            0
        } else {
            all.days[0] + DAY_REST - self.tick
        };
        let day = self.check_market_day(0).err().unwrap_or(Reason::Ok);
        let mut out = vec![
            landing.map_or(-1, |landing| landing.id),
            stop as i32,
            TOLL,
            HIRE_COINS,
            HIRE_REST,
            CART_JOURNEY,
            CART_PAUSE,
            DAY_COST[COINS],
            DAY_COST[FOOD],
            DAY_TICKS,
            self.day_left(0),
            rest,
            day.id(),
            self.day_left(1),
        ];
        let prices = Ware::ALL.iter().zip(self.trade.prices);
        out.extend(prices.map(|(&ware, steps)| self.sale_price(0, ware, steps)));

        let own = |id: i32| self.building(id).filter(|building| building.owner == 0);
        let routes: Vec<_> = all
            .routes
            .iter()
            .filter_map(|route| Some((route, own(route.market)?)))
            .collect();
        out.push(routes.len() as i32);
        for (route, market) in routes {
            out.extend([
                route.market,
                route.ware.map_or(-1, Ware::id),
                route.reserve,
                (route.next - self.tick).max(0),
                i32::from(self.has_market_way(market)),
            ]);
        }
        let rests: Vec<_> = all
            .rests
            .iter()
            .filter(|rest| own(rest.0).is_some())
            .collect();
        out.push(rests.len() as i32);
        for (barracks, until) in rests {
            out.extend([*barracks, until - self.tick]);
        }
        let squads = self.squads.iter().filter(|squad| squad.owner == 0);
        let hired: Vec<(i32, i32)> = squads
            .map(|squad| {
                let men = self.soldiers[self.members(squad.id)].iter();
                let hired = men.filter(|man| self.is_hired(man.id)).count();
                (squad.id, hired as i32)
            })
            .filter(|(_, men)| *men > 0)
            .collect();
        out.push(hired.len() as i32);
        for (squad, men) in hired {
            out.extend([squad, men]);
        }
        let merchants = all.merchants.iter().filter(|w| w.start <= self.tick);
        let merchants: Vec<_> = merchants.collect();
        out.push((merchants.len() + all.carts.len()) as i32);
        for wagon in merchants {
            let steps = self.tick - wagon.start;
            let (place, ahead) = self.place_on(&wagon.path, steps, wagon.ticks_per_tile());
            let is_cart = i32::from(!wagon.is_raft);
            out.extend([wagon.id, -1, is_cart, -1, 0, place.x, place.y, ahead]);
        }
        for cart in &all.carts {
            let steps = CART_JOURNEY - (cart.due - self.tick);
            let (place, ahead) = self.place_on(&cart.path, steps, CART_TICKS);
            out.extend([
                cart.id,
                cart.owner as i32,
                1,
                cart.ware.id(),
                cart.amount,
                place.x,
                place.y,
                ahead,
            ]);
        }
        out
    }
}

/// Knights cost iron and not only coins, and whoever builds or breaks walls is no mercenary.
fn is_for_hire(troop: Troop) -> bool {
    matches!(troop, Troop::Spearman | Troop::Archer)
}
