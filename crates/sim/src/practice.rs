//! What the computer does with its research. Like everything it does this goes through the same
//! commands as for a player, and what it asks of the other side is on the map. It remembers
//! nothing here: what was noted down or called stands in the match, `docs/architecture.md`,
//! "Simulation: Forschung". Which steps it studies: `scholar.rs`.

use crate::commerce::HIRE_COINS;
use crate::data::{COINS, GateMode, Goods, IRON, Kind, Order, Reason, Troop, Ware, command};
use crate::lines::pack_tile;
use crate::math::{Point, UNIT};
use crate::opponent::{CLOSE_RANKS, HOME, KEPT, LARGEST_SQUAD, LOWEST_PRICE, Opponent, host};
use crate::research::Advance;
use crate::sim::{Foe, Sim, Squad};
use crate::trade::LOT;

/// Wood and stone that rafts and carts leave in the store.
const RESERVE: i32 = 150;
/// The same while it waits for a market day, which pays only with so much above the reserve.
const DAY_STOCK: i32 = RESERVE + 100;
const DAY_CLOTH: i32 = 30;
/// With more squads than this nobody hires mercenaries.
const LAST_SQUADS: i32 = 1;
/// Coins that must be left: for the next squad, and after the exchange for knights.
const COINS_LEFT: i32 = 40;
const COINS_AFTER_EXCHANGE: i32 = 60;
/// Nobody raises a portcullis with an enemy so near. Afterwards the gate lets in only its own
/// people, so those farther off must not keep them in.
const GATE_CALM: i32 = 9 * UNIT;
/// Riders see archers so far away.
const SIGHT: i32 = 12 * UNIT;
/// Fewer archers are not worth a charge.
const FEWEST_ARCHERS: usize = 4;
/// Tiles around a squad where it looks for a place for its camp.
const CAMP_ROOM: i32 = 4;
/// Nobody works on a camp from farther away.
const CAMP_NEAR: i32 = 6 * UNIT;

impl Opponent {
    // ---- Trade ----

    /// Saves for a market day, as soon as there is room for more than it needs.
    fn saves_for_day(&self, sim: &Sim) -> bool {
        let me = self.player();
        sim.may_call_day(me) && sim.storage_limit(me) >= DAY_STOCK + LOT
    }

    /// Notes down what the market sells, loads rafts and carts, and calls market days.
    pub(crate) fn trade_by_right(&self, sim: &mut Sim) {
        let me = self.player();
        if !sim.has(me, Advance::MarketOrder) {
            return;
        }
        let markets = sim.finished(me).filter(|b| b.kind == Kind::Market);
        let market = markets.map(|building| building.id).next();
        if let Some(market) = market {
            self.hold_market_day(sim);
            self.note_sales(sim);
            self.load_carts(sim, market);
        }
        self.load_rafts(sim);
    }

    fn reserve(&self, sim: &Sim) -> i32 {
        if self.saves_for_day(sim) {
            DAY_STOCK
        } else {
            RESERVE
        }
    }

    fn note_sales(&self, sim: &mut Sim) {
        const SALE: i32 = 2;
        let kept = KEPT.max(self.reserve(sim));
        for ware in [Ware::Wood, Ware::Stone] {
            let preset = sim.preset(self.player(), ware);
            let is_noted = preset.is_some_and(|preset| {
                (preset.is_sale, preset.steps, preset.stock) == (true, LOWEST_PRICE, kept)
            });
            if !is_noted {
                let sale = [SALE, LOWEST_PRICE, kept];
                self.order_at(sim, command::PRESET, ware.id(), sale);
            }
        }
    }

    /// One kind of ware for all carts of a market, whatever there is most of.
    fn load_carts(&self, sim: &mut Sim, market: i32) {
        let me = self.player();
        if !sim.has(me, Advance::EscortRight) {
            return;
        }
        let reserve = self.reserve(sim);
        let old = sim.cargo_of_carts(market);
        let has_load = |ware: Ware| sim.stock(me, ware) >= reserve + LOT;
        let most = if sim.stock(me, Ware::Wood) >= sim.stock(me, Ware::Stone) {
            Ware::Wood
        } else {
            Ware::Stone
        };
        let ware = match old {
            // A new ware has to be loaded first.
            Some((ware, _)) if has_load(ware) || !has_load(most) => ware,
            _ => most,
        };
        if old != Some((ware, reserve)) {
            self.order(sim, command::CART, market, ware.id(), reserve);
        }
    }

    pub(crate) fn wants_landing(&self, sim: &Sim) -> bool {
        sim.has(self.player(), Advance::Staple) && self.count(sim, Kind::Landing) < 1
    }

    fn load_rafts(&self, sim: &mut Sim) {
        let me = self.player();
        if !sim.has(me, Advance::Staple) {
            return;
        }
        let reserve = self.reserve(sim);
        let landing = sim.finished(me).find(|b| b.kind == Kind::Landing);
        let Some((id, first)) = landing.map(|b| (b.id, (b.cargo, b.reserve))) else {
            return;
        };
        if first != (Some(Ware::Wood), reserve) {
            self.order(sim, command::CARGO, id, Ware::Wood.id(), reserve);
        }
        let staple = sim.staple(id);
        if (staple.second, staple.reserve) != (Some(Ware::Stone), reserve) {
            self.order(sim, command::STAPLE, id, Ware::Stone.id(), reserve);
        }
    }

    /// Calls one with a full store, and empties it down to the reserve on the same day.
    fn hold_market_day(&self, sim: &mut Sim) {
        let me = self.player();
        if !sim.has(me, Advance::MarketDay) {
            return;
        }
        let spare = |sim: &Sim, ware: Ware| match ware {
            Ware::Cloth => sim.stock(me, ware),
            _ => sim.stock(me, ware) - RESERVE,
        };
        let is_full = [Ware::Wood, Ware::Stone]
            .iter()
            .all(|&ware| sim.stock(me, ware) >= DAY_STOCK);
        let is_worth_it = is_full || spare(sim, Ware::Cloth) >= DAY_CLOTH;
        let has_coins = sim.players[me].goods[COINS] >= 2 * COINS_LEFT;
        if is_worth_it && has_coins && sim.may_call_day(me) {
            // Refused with an enemy near the market.
            self.order(sim, command::MARKET_DAY, 0, 0, 0);
        }
        if sim.day_left(me) == 0 {
            return;
        }
        for ware in [Ware::Wood, Ware::Stone, Ware::Cloth] {
            let lots = spare(sim, ware) / LOT;
            if lots > 0 {
                self.order(sim, command::SELL, ware.id(), lots, 0);
            }
        }
    }

    /// Lets the exchange pay what is missing for the next goal, and only for that: whoever calls
    /// this turns it off again. True if it is on now.
    pub(crate) fn turn_to_exchange(&self, sim: &mut Sim, cost: &Goods) -> bool {
        let me = self.player();
        if !sim.has(me, Advance::Exchange) || sim.can_pay(me, cost) {
            return false;
        }
        let mut price = sim.price_by_exchange(me, cost);
        price[COINS] += COINS_AFTER_EXCHANGE;
        sim.can_pay(me, &price) && self.order(sim, command::EXCHANGE, 1, 0, 0) == Reason::Ok
    }

    /// Squads of knights among four that its carts pay for. A level that trades anyway has more of
    /// them as soon as the other side buys iron, and needs none for this.
    pub(crate) fn knights_by_carts(&self, sim: &Sim) -> i32 {
        let has_carts = sim.has(self.player(), Advance::EscortRight);
        i32::from(has_carts && !self.data(sim).trades)
    }

    /// Mercenaries for whoever has hardly a squad left and no people for another, one squad at a
    /// time. Hired whenever the army lagged behind its plan, they decided nine of ten matches.
    pub(crate) fn hire(&mut self, sim: &mut Sim) {
        let me = self.player();
        let has_hired = |squad: &Squad| squad.owner == me && sim.has_hired_men(squad.id);
        let is_short = sim.has(me, Advance::HiredTroops)
            && self.lacks_squads(sim)
            && self.squad_count(sim) <= LAST_SQUADS
            && !sim.squads.iter().any(has_hired)
            && sim.recruits(me) < LARGEST_SQUAD
            && sim.players[me].goods[COINS] >= HIRE_COINS + COINS_LEFT;
        if !is_short {
            return;
        }
        let troop = match self.next_troop(sim) {
            Troop::Archer => Troop::Archer,
            _ => Troop::Spearman,
        };
        let barracks = sim.finished(me).filter(|b| b.kind == Kind::Barracks);
        let ready = barracks.map(|b| b.id).find(|&id| sim.hire_rest(id) == 0);
        if let Some(id) = ready
            && self.order(sim, command::HIRE, id, troop.id(), 0) == Reason::Ok
        {
            self.has_squad();
        }
    }

    // ---- Fortress ----

    /// Drops a portcullis on whoever stands below it, and lets its own people through again once
    /// the enemy is gone.
    pub(crate) fn mind_gates(&self, sim: &mut Sim) {
        let me = self.player();
        if !sim.has(me, Advance::Portcullis) {
            return;
        }
        for gate in sim.own_gates(me).collect::<Vec<_>>() {
            if gate.is_entered && !gate.is_shut {
                // Refused while it rests.
                self.order(sim, command::DROP_GATE, gate.id, 0, 0);
            } else if gate.is_shut && !sim.is_foe_near(me, gate.center, GATE_CALM) {
                let mode = GateMode::Automatic.id();
                self.order(sim, command::SET_GATE, gate.id, mode, 0);
            }
        }
    }

    // ---- War ----

    /// Buildings without which nobody trains riders, once they have learned to charge.
    pub(crate) fn missing_for_riders(&self, sim: &Sim) -> Vec<Kind> {
        if !sim.has(self.player(), Advance::LanceCharge) {
            return Vec::new();
        }
        let needs = Troop::MountedKnight.data().needs.iter().copied();
        needs.filter(|&kind| self.count(sim, kind) < 1).collect()
    }

    /// Riders instead of other men, if it can have them at once.
    pub(crate) fn can_mount(&self, sim: &Sim) -> bool {
        let me = self.player();
        let data = Troop::MountedKnight.data();
        let goods = &sim.players[me].goods;
        let has = |kind: Kind| sim.finished(me).any(|building| building.kind == kind);
        sim.has(me, Advance::LanceCharge)
            && goods[IRON] >= data.cost[IRON]
            && goods[COINS] >= data.cost[COINS]
            && data.needs.iter().all(|&kind| has(kind))
    }

    /// Whether riders are on their way to archers. They keep their wedge until they are there.
    pub(crate) fn is_charging(&self, sim: &Sim, squad: &Squad) -> bool {
        let goal = match squad.goal {
            Some(Foe::Squad(id)) => sim.squad(id),
            _ => None,
        };
        squad.kind == Troop::MountedKnight
            && squad.order == Order::Attack
            && sim.has(self.player(), Advance::LanceCharge)
            && goal.is_some_and(|goal| goal.kind.data().shoots)
    }

    /// Sends riders who are free or at something else against archers in sight.
    pub(crate) fn charge_archers(&self, sim: &mut Sim) {
        let me = self.player();
        if !sim.has(me, Advance::LanceCharge) {
            return;
        }
        let riders: Vec<(i32, Point)> = sim
            .squads
            .iter()
            .filter(|squad| {
                let is_free = matches!(squad.order, Order::Idle | Order::Attack);
                let is_rider = squad.owner == me && squad.kind == Troop::MountedKnight;
                is_rider && is_free && !squad.flees && !self.is_charging(sim, squad)
            })
            .map(|squad| (squad.id, squad.anchor))
            .collect();
        for (id, anchor) in riders {
            let archers = sim.squads.iter().enumerate().filter(|(at, squad)| {
                let is_hostile = squad.owner != me && squad.kind.data().shoots && !squad.flees;
                is_hostile
                    && squad.anchor.within(anchor, SIGHT)
                    && sim.members(squad.id).len() >= FEWEST_ARCHERS
                    && !sim.is_on_top(*at)
            });
            let nearest = archers.min_by_key(|(_, squad)| (squad.anchor.dist2(anchor), squad.id));
            let Some(foe) = nearest.map(|(_, squad)| squad.id) else {
                continue;
            };
            let has_way = sim
                .squad_index(id)
                .is_some_and(|at| sim.has_way_to(at, Foe::Squad(foe)));
            if has_way {
                self.order(sim, command::ATTACK_SQUAD, id, foe, 0);
            }
        }
    }

    /// Pitches a camp where the army gathers. True while the others should wait for it.
    pub(crate) fn pitches_camp(&self, sim: &mut Sim) -> bool {
        let me = self.player();
        if !sim.has(me, Advance::FieldCamp) {
            return false;
        }
        let on_foot: Vec<(i32, Point)> = self
            .campaign()
            .iter()
            .filter_map(|&id| sim.squad(id))
            .filter(|squad| squad.order == Order::Idle && squad.kind.is_on_foot())
            .map(|squad| (squad.id, squad.anchor))
            .collect();
        let camp = sim.camp(me).map(|b| (b.id, b.center(), b.is_finished()));
        if let Some((id, center, is_finished)) = camp {
            let is_near = |place: Point| place.within(center, CAMP_NEAR);
            let is_attended = on_foot.iter().any(|&(_, place)| is_near(place));
            if !is_finished && !is_attended {
                // Somebody was driven off. Only one may stand, and it would be in the way.
                self.order(sim, command::DEMOLISH, id, 0, 0);
            }
            return !is_finished && is_attended;
        }
        // Whoever has just arrived from his own castle is not there yet.
        let home = sim.castle_center(me);
        for (id, anchor) in on_foot {
            if anchor.within(home, SIGHT + CAMP_NEAR) {
                continue;
            }
            let (x, y) = anchor.tile();
            let around = (-CAMP_ROOM..=CAMP_ROOM)
                .flat_map(|dy| (-CAMP_ROOM..=CAMP_ROOM).map(move |dx| (dx, dy)));
            let mut places: Vec<(i32, i32)> = around.collect();
            places.sort_by_key(|&(dx, dy)| (dx * dx + dy * dy, dy, dx));
            let free = places
                .into_iter()
                .map(|(dx, dy)| pack_tile((x + dx, y + dy)))
                .find(|&tile| sim.camp_for(me, id, tile).is_ok());
            if let Some(tile) = free {
                return self.order(sim, command::BUILD_CAMP, id, tile, 0) == Reason::Ok;
            }
        }
        false
    }

    /// From the field or from the camp to the own castle, whatever refuge is nearer.
    pub(crate) fn come_home(&self, sim: &mut Sim, id: i32) {
        /// Before the castle, where the others stand as well.
        const BEFORE: i32 = 6 * UNIT;
        let castle = sim.castle_center(self.player());
        let Some(squad) = sim.squad(id) else {
            return;
        };
        let place = castle.towards(squad.anchor, BEFORE);
        let is_on_its_way = squad.order == Order::Move && squad.target.within(castle, 2 * BEFORE);
        if !is_on_its_way {
            self.order(sim, command::MOVE, id, place.x, place.y);
        }
    }

    // ---- Against an encirclement ----

    /// In a match with research: whether somebody is at the castle or brings gear. Nobody falls
    /// upon a ring then.
    pub(crate) fn is_stormed(&self, sim: &Sim) -> bool {
        let me = self.player();
        let castle = sim.castle_center(me);
        sim.research.is_some()
            && (!sim.stormers(me, CLOSE_RANKS).is_empty()
                || !sim.hostile_gear(me, castle, HOME).is_empty())
    }

    /// Whoever went out against the ring, or runs after somebody who flees, turns round for those
    /// at the castle. From then on he is free for everything that the guard does.
    pub(crate) fn call_guard_back(&self, sim: &mut Sim, guard: &[i32]) {
        let me = self.player();
        let is_encircled = sim.is_encircled(me);
        let runs = |sim: &Sim, id: i32| sim.squad(id).is_none_or(|squad| squad.flees);
        let mut needed = sim.stormers(me, CLOSE_RANKS);
        // Whom the guard meets first anyway.
        let mut intruders = sim.intruders(me).into_iter();
        needed.extend(intruders.find(|&id| !runs(sim, id)));
        for &id in guard {
            let goal = match sim.squad(id) {
                Some(squad) if squad.order == Order::Attack && !squad.flees => squad.goal,
                _ => None,
            };
            if let Some(Foe::Squad(goal)) = goal
                && !needed.contains(&goal)
                && (is_encircled || runs(sim, goal))
            {
                self.come_home(sim, id);
            }
        }
    }

    /// Nothing comes into an encircled castle, so waiting behind it only makes it weaker: all who
    /// are at home fall upon the side that fewest hold, of those they can get to. False if nobody
    /// went, and then the guard does what it always does.
    pub(crate) fn breaks_out(&self, sim: &mut Sim, guard: &[i32]) -> bool {
        let me = self.player();
        if !sim.is_encircled(me) {
            return false;
        }
        let strength = |squads: &Vec<i32>| {
            let men = host(sim, |squad| squads.contains(&squad.id));
            men.total_health()
        };
        let mut sides = sim.holders(me);
        sides.sort_by_cached_key(strength);
        let is_ready = |id: &&i32| sim.squad(**id).is_some_and(|squad| !squad.flees);
        let guard: Vec<i32> = guard.iter().filter(is_ready).copied().collect();
        sides.iter().any(|foes| self.falls_upon(sim, &guard, foes))
    }

    /// Whether at least one of these squads is on its way to them now.
    fn falls_upon(&self, sim: &mut Sim, guard: &[i32], foes: &[i32]) -> bool {
        let mut is_on_its_way = false;
        for &id in guard {
            let (Some(squad), Some(at)) = (sim.squad(id), sim.squad_index(id)) else {
                continue;
            };
            let is_at_it = match squad.goal {
                Some(Foe::Squad(goal)) => foes.contains(&goal),
                _ => false,
            };
            if squad.order == Order::Attack && is_at_it {
                is_on_its_way = true;
                continue;
            }
            let anchor = squad.anchor;
            let nearest = foes
                .iter()
                .filter_map(|&foe| sim.squad(foe))
                .min_by_key(|foe| (foe.anchor.dist2(anchor), foe.id))
                .map(|foe| foe.id);
            if let Some(foe) = nearest
                && sim.has_way_to(at, Foe::Squad(foe))
            {
                is_on_its_way |= self.order(sim, command::ATTACK_SQUAD, id, foe, 0) == Reason::Ok;
            }
        }
        is_on_its_way
    }
}
