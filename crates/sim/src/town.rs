//! How the computer runs its town: looks at it, lets `steward.rs` choose, finds a site and gives
//! the order. Of the other side it reads only finished buildings and the troops on the map.

use crate::data::{FOOD, IRON, Kind, Reason, WOOD, WORKER_SPEED, command, output_per_minute};
use crate::field::FieldKey;
use crate::math::UNIT;
use crate::opponent::Opponent;
use crate::path::{FAR, STEP};
use crate::sim::Sim;
use crate::steward::{EATEN, Need, View, needs, residents_goal};

impl Opponent {
    pub(crate) fn town_view(&self, sim: &mut Sim) -> View {
        const FEASTING_TOWN: i32 = 60;
        let me = self.player();
        let data = self.data(sim);
        let own: Vec<(i32, Kind)> = sim
            .own_buildings(me)
            .map(|building| (building.id, building.kind))
            .collect();
        let residents = sim.players[me].residents;
        let mut view = View {
            tick: sim.tick,
            goods: sim.players[me].goods,
            residents,
            goal: residents_goal(sim.tick, &data),
            squads: self.squad_count(sim),
            wants_market: self.wants_trade(sim),
            ..View::default()
        };
        for good in [WOOD, FOOD] {
            view.rate[good] = CASTLE_GIVES;
        }
        for (id, kind) in own {
            let data = kind.data();
            view.count[kind as usize] += 1;
            view.beds += data.housing;
            view.jobs += self.places(sim, kind);
            if let Some(trade) = data.trade {
                view.rate[trade.good] += sim.planned_output(id);
            }
        }
        view.idle = self.hands(sim) - view.jobs;
        view.wants_desk = self.wants_desk(sim);
        view.wants_landing = self.wants_landing(sim);
        // Whoever trades and feasts would leave a town without either far behind.
        view.wants_green =
            view.wants_market && residents >= FEASTING_TOWN && sim.sees_hostile(me, Kind::Green);
        // Only now: whoever wants it for research alone neither feasts nor buys iron.
        view.wants_market |= self.studies_trade_next(sim);
        if let Some(troop) = self.answer(sim) {
            let lacks = |kind: &Kind| view.count[*kind as usize] < 1;
            view.for_answer = troop.data().needs.iter().copied().filter(lacks).collect();
        }
        for kind in self.missing_for_riders(sim) {
            if !view.for_answer.contains(&kind) {
                view.for_answer.push(kind);
            }
        }
        view
    }

    /// Builds what is needed most once it can pay for it. Result: what it builds or saves for.
    pub(crate) fn advance_town(&mut self, sim: &mut Sim) -> Option<Kind> {
        let data = self.data(sim);
        if self.sites(sim) >= data.sites_at_once {
            return None;
        }
        let view = self.town_view(sim);
        let next = self.town.choose(&needs(&view, &data), sim.tick)?;
        let cost = &next.kind.data().cost;
        let is_lent = self.turn_to_exchange(sim, cost);
        if is_lent || sim.can_pay(self.player(), cost) {
            if self.put_up(sim, next.kind) {
                self.town.built();
            } else {
                self.town.refused(next.kind, sim.tick);
                if next.kind == Kind::Scriptorium {
                    sim.rest_desk(self.player());
                }
            }
        }
        if is_lent {
            self.order(sim, command::EXCHANGE, 0, 0, 0);
        }
        Some(next.kind)
    }

    /// What its people cannot live without and what is not even under construction.
    pub(crate) fn emergency(&self, sim: &mut Sim) -> Option<Kind> {
        let data = self.data(sim);
        let needs = needs(&self.town_view(sim), &data);
        let next = self.town.pick(&needs, sim.tick)?;
        next.is_emergency().then_some(next.kind)
    }

    pub(crate) fn sites(&self, sim: &Sim) -> i32 {
        let own = sim.own_buildings(self.player());
        // The army pitches its camp itself.
        own.filter(|building| !building.is_finished() && building.kind != Kind::Camp)
            .count() as i32
    }

    /// Without a place next to the river a garden feeds as well.
    fn site_for(&self, sim: &mut Sim, kind: Kind) -> Option<(Kind, (i32, i32))> {
        let mut find = |kind| {
            sim.find_site(self.player(), kind)
                .filter(|&(x, y)| kind != Kind::Landing || sim.mooring(x, y).is_some())
                .map(|place| (kind, place))
        };
        find(kind).or_else(|| (kind == Kind::Fisher).then(|| find(Kind::Garden)).flatten())
    }

    /// False if it cannot pay or nothing fits.
    pub(crate) fn put_up(&self, sim: &mut Sim, kind: Kind) -> bool {
        sim.bill(self.player(), &kind.data().cost).is_some()
            && self.site_for(sim, kind).is_some_and(|(kind, (x, y))| {
                self.order(sim, command::BUILD, kind.id(), x, y) == Reason::Ok
            })
    }

    /// People who work in a building of this kind. A scriptorium needs them only for a project.
    fn places(&self, sim: &Sim, kind: Kind) -> i32 {
        let is_idle = kind == Kind::Scriptorium && !sim.needs_scribes(self.player());
        if is_idle { 0 } else { kind.data().workers }
    }

    /// Residents without arms.
    fn hands(&self, sim: &Sim) -> i32 {
        let me = self.player();
        sim.players[me].residents - sim.levied(me) - sim.in_training(me)
    }

    /// Food and the tavern come first while there are fewer hands than places to work, or while
    /// the store runs low, until there are clearly enough again.
    pub(crate) fn prefer_food(&self, sim: &mut Sim) {
        const LOW_STORE: i32 = 40;
        const FULL_STORE: i32 = 80;
        const CLEARLY: i32 = 7;
        let me = self.player();
        let jobs: i32 = sim.finished(me).map(|b| self.places(sim, b.kind)).sum();
        let hands = self.hands(sim);
        let is_on = sim.own_buildings(me).any(|building| building.priority);
        let (wanted, store) = if is_on {
            (jobs + CLEARLY, FULL_STORE)
        } else {
            (jobs, LOW_STORE)
        };
        let is_short = sim.players[me].goods[FOOD] < store || hands < wanted;
        let changes: Vec<i32> = sim
            .own_buildings(me)
            .filter(|building| {
                let feeds = building.kind.data().dish.is_some() || building.kind == Kind::Tavern;
                feeds && building.priority != is_short
            })
            .map(|building| building.id)
            .collect();
        for id in changes {
            self.order(sim, command::SET_PRIORITY, id, i32::from(is_short), 0);
        }
    }
}

/// Tenths of wood and of food a minute.
const CASTLE_GIVES: i32 = 40;

impl Sim {
    /// Food that comes in and that is eaten, pieces per minute with the workers of this moment.
    pub fn food_balance(&mut self, player: usize) -> (i32, i32) {
        self.look(player);
        let places = self.finished(player);
        let places = places.filter(|building| building.kind.data().dish.is_some());
        let ids: Vec<i32> = places.map(|building| building.id).collect();
        let made: i32 = ids.into_iter().map(|id| self.output(id)).sum();
        (made + CASTLE_GIVES / 10, self.food_use(player))
    }

    /// Iron that a player bought at the market so far. Both sides see it there.
    pub fn bought_iron(&self, player: usize) -> i32 {
        self.trade.stores[player].bought[IRON]
    }

    /// Only for finding mistakes: what the computer needs, why, and what it would do now. Changes
    /// nothing. Empty without a computer, else as `TOWN_PLAN` in `src/sim/protocol.ts`.
    pub fn town_plan_words(&mut self) -> Vec<i32> {
        let Some(opponent) = self.opponent.clone() else {
            return Vec::new();
        };
        let (me, side) = (opponent.player(), self.side);
        self.look(me);
        let data = opponent.data(self);
        let view = opponent.town_view(self);
        let needs = needs(&view, &data);
        let next = opponent.town.pick(&needs, self.tick);
        let site = next.and_then(|need| opponent.site_for(self, need.kind));
        self.side = side;

        let mut out = vec![
            me as i32,
            view.residents,
            view.beds,
            view.goal,
            view.rate[FOOD],
            EATEN * view.residents,
            opponent.sites(self),
            data.sites_at_once,
            i32::from(opponent.needs_army(self)),
        ];
        let is_kept = |need: &Need| opponent.town.goal == Some(need.kind);
        out.extend(next.map_or([-1; 3], |need| [need.kind.id(), need.why.id(), need.stage]));
        out.push(
            next.filter(is_kept)
                .map_or(self.tick, |_| opponent.town.since),
        );
        out.extend(site.map_or([-1; 3], |(kind, (x, y))| [kind.id(), x, y]));
        let cost = next.map_or([0; 5], |need| need.kind.data().cost);
        out.extend(
            cost.iter()
                .zip(view.goods)
                .map(|(cost, have)| (cost - have).max(0)),
        );
        out.push(needs.len() as i32);
        for need in needs {
            let rest = opponent.town.rest_of(need.kind) - self.tick;
            out.extend([need.kind.id(), need.why.id(), need.stage, rest.max(0)]);
        }
        out
    }

    /// Tenths of a piece per minute with all workers, also of a building under construction.
    fn planned_output(&mut self, id: i32) -> i32 {
        let Some(building) = self.building(id) else {
            return 0;
        };
        let (kind, owner) = (building.kind, building.owner);
        let Some(mut trade) = kind.data().trade else {
            return 0;
        };
        trade.load *= 10;
        let Some(place) = self.place_of_work(id, 0) else {
            return 0;
        };
        let storages = self.field(FieldKey::Storages(owner));
        let way = self.way(&storages, place);
        if way == FAR {
            return 0;
        }
        let ticks = way as i32 * UNIT / STEP as i32 / WORKER_SPEED;
        output_per_minute(&trade, kind.data().workers, ticks)
    }
}
