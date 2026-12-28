//! The computer player. It acts only through commands, like a human.

use crate::data::{
    COINS, Difficulty, EventKind, FEUD_NOTICE, FOOD, Formation, IRON, Kind, LATE_MATCH, MINUTE,
    OpponentData, Order, Reason, SECOND, Troop, Ware, command,
};
use crate::field::FieldKey;
use crate::lines::pack_tile;
use crate::math::{Point, UNIT};
use crate::path::{FAR, STEP};
use crate::sim::{Building, Foe, Sim, Squad};
use crate::store::stored;
use crate::trade::{LOT, buy_price};

#[derive(Clone, Debug)]
pub struct Opponent {
    player: usize,
    difficulty: Difficulty,
    /// Attacks so far.
    waves: i32,
    /// Announced attack.
    pub feud: Option<i32>,
    next_feud: i32,
    /// Squads that marched out.
    campaign: Vec<i32>,
    /// Where they gather before the attack, and until when at the latest.
    rally: Option<(Point, i32)>,
    trained: i32,
}

stored!(Opponent {
    player,
    difficulty,
    waves,
    feud,
    next_feud,
    campaign,
    rally,
    trained,
});

/// From so much bought iron on there is one more squad of knights among four.
const IRON_ANSWERS: [i32; 2] = [40, 120];

impl Opponent {
    pub(crate) fn player(&self) -> usize {
        self.player
    }

    pub fn new(player: usize, difficulty: Difficulty) -> Self {
        Self {
            player,
            difficulty,
            waves: 0,
            feud: None,
            next_feud: difficulty.data().first_feud,
            campaign: Vec::new(),
            rally: None,
            trained: 0,
        }
    }

    pub(crate) fn data(&self, sim: &Sim) -> OpponentData {
        self.difficulty.data_on(sim.map.size)
    }

    pub(crate) fn think(&mut self, sim: &mut Sim) {
        sim.look(self.player);
        self.start_feud(sim);
        if sim.tick % self.data(sim).think_ticks != 0 {
            return;
        }
        self.campaign.retain(|&id| {
            sim.squad(id)
                .is_some_and(|squad| squad.order != Order::Retreat)
        });
        self.prefer_food(sim);
        self.trade(sim);
        self.join_remnants(sim);
        self.fill_up(sim);
        if self.needs_army(sim) {
            // Whoever is always short of men would never get round to the smithy.
            let missing = self.missing_for_answer(sim);
            if let Some(kind) = missing {
                self.build(sim, kind);
            }
            self.train(sim, missing);
        } else {
            let next = self.next_building(sim);
            if let Some(kind) = next {
                self.build(sim, kind);
            }
            self.train(sim, next);
        }
        self.fortify(sim);
        self.defend(sim);
        self.return_home(sim);
        self.withdraw(sim);
        self.lead_campaign(sim);
        self.choose_formations(sim);
        self.announce_feud(sim);
    }

    /// Not recorded, because a replay lets the computer think again.
    pub(crate) fn order(&self, sim: &mut Sim, kind: i32, a: i32, b: i32, c: i32) -> Reason {
        sim.execute(self.player as i32, kind, a, b, c, 0)
    }

    fn count(&self, sim: &Sim, kind: Kind) -> i32 {
        sim.buildings
            .iter()
            .filter(|building| building.owner == self.player && building.kind == kind)
            .count() as i32
    }

    /// Food places come first when the store runs low.
    fn prefer_food(&self, sim: &mut Sim) {
        let is_low = sim.players[self.player].goods[FOOD] < 40;
        let changes: Vec<i32> = sim
            .buildings
            .iter()
            .filter(|building| {
                building.owner == self.player
                    && building.kind.data().dish.is_some()
                    && building.priority != is_low
            })
            .map(|building| building.id)
            .collect();
        for id in changes {
            self.order(sim, command::SET_PRIORITY, id, i32::from(is_low), 0);
        }
    }

    /// Against somebody without a market it would only grow too strong.
    fn wants_trade(&self, sim: &Sim) -> bool {
        let mut hostile = sim.finished(1 - self.player);
        self.data(sim).trades && hostile.any(|building| building.kind == Kind::Market)
    }

    /// Turns what is left over into iron. Refused as long as its own market is not finished.
    /// Iron that the other side bought so far.
    fn hostile_iron(&self, sim: &Sim) -> i32 {
        sim.trade.stores[1 - self.player].bought[IRON]
    }

    fn trade(&self, sim: &mut Sim) {
        const KEPT: i32 = 200;
        const LOWEST_PRICE: i32 = -5;
        const ENOUGH_IRON: i32 = 80;
        /// Against somebody who only owns a market.
        const FIRST_IRON: i32 = 60;
        const DEAREST: i32 = 5;
        /// For a squad of knights.
        const COINS_LEFT: i32 = 60;
        if !self.wants_trade(sim) {
            return;
        }
        for ware in [Ware::Wood, Ware::Stone] {
            let is_spare = sim.stock(self.player, ware) >= KEPT + LOT;
            if is_spare && sim.trade.prices[ware as usize] >= LOWEST_PRICE {
                self.order(sim, command::SELL, ware.id(), 1, 0);
            }
        }
        let enough = ENOUGH_IRON.min(FIRST_IRON + self.hostile_iron(sim));
        let goods = &sim.players[self.player].goods;
        let steps = sim.trade.prices[IRON];
        let can_spare = goods[COINS] >= buy_price(Ware::Iron, steps) + COINS_LEFT;
        if goods[IRON] < enough && steps <= DEAREST && can_spare {
            self.order(sim, command::BUY, Ware::Iron.id(), 1, 0);
        }
    }

    fn next_building(&self, sim: &mut Sim) -> Option<Kind> {
        const FOOD_PER_PLACE: i32 = 11;
        /// Only a large town spares three people for cheese. With 36 the player won too seldom.
        const DAIRY_TOWN: i32 = 60;
        let data = self.data(sim);
        let sites = sim
            .buildings
            .iter()
            .filter(|building| building.owner == self.player && !building.is_finished())
            .count() as i32;
        if sites >= data.sites_at_once {
            return None;
        }
        // Some castles have no room at the river within reach.
        let has_shore = self.count(sim, Kind::Fisher) > 0
            || sim.find_place(self.player, Kind::Fisher).is_some();
        let count = |kind| self.count(sim, kind);
        let residents = sim.players[self.player].residents;
        let (fishers, gardens) = (count(Kind::Fisher), count(Kind::Garden));
        let dairies = count(Kind::Dairy);
        let food_places = fishers + gardens + dairies;
        let lacks_food = food_places * FOOD_PER_PLACE < sim.food_use(self.player) + 6;
        let housing: i32 = sim
            .buildings
            .iter()
            .filter(|building| building.owner == self.player)
            .map(|building| building.kind.data().housing)
            .sum();
        let late_minutes = (sim.tick - LATE_MATCH).max(0) / MINUTE;
        let residents_goal = data.residents + late_minutes * data.late_growth;
        let is_full = housing < residents_goal && residents + 5 > housing;

        // Whoever trades and feasts would leave a town without either far behind.
        let feasts = residents >= DAIRY_TOWN
            && self.wants_trade(sim)
            && sim
                .finished(1 - self.player)
                .any(|building| building.kind == Kind::Green);
        let answer = self.answer(sim);
        let is_lacking = |kind| {
            count(kind) < 1 && answer.is_some_and(|troop| troop.data().needs.contains(&kind))
        };
        let plan = [
            (count(Kind::Woodcutter) < 1, Kind::Woodcutter),
            (fishers < 1 && has_shore, Kind::Fisher),
            (gardens < 1, Kind::Garden),
            (count(Kind::House) < 1, Kind::House),
            (count(Kind::Woodcutter) < 2, Kind::Woodcutter),
            (
                lacks_food && residents >= DAIRY_TOWN && dairies < 1,
                Kind::Dairy,
            ),
            (lacks_food && gardens <= fishers, Kind::Garden),
            (lacks_food, Kind::Fisher),
            (count(Kind::Quarry) < 1, Kind::Quarry),
            (count(Kind::Barracks) < 1, Kind::Barracks),
            (is_full, Kind::House),
            (count(Kind::Tavern) < 1, Kind::Tavern),
            (
                count(Kind::IronMine) < data.iron_mines.min(1),
                Kind::IronMine,
            ),
            (is_lacking(Kind::Smithy), Kind::Smithy),
            (is_lacking(Kind::GrainField), Kind::GrainField),
            (count(Kind::Storehouse) < 1, Kind::Storehouse),
            (count(Kind::IronMine) < data.iron_mines, Kind::IronMine),
            (
                self.wants_trade(sim) && count(Kind::Market) < 1,
                Kind::Market,
            ),
            (feasts && count(Kind::Green) < 1, Kind::Green),
            (count(Kind::Tower) < data.towers, Kind::Tower),
            (count(Kind::Woodcutter) < 3, Kind::Woodcutter),
            (count(Kind::Barracks) < data.barracks, Kind::Barracks),
        ];
        plan.into_iter()
            .find(|(is_needed, _)| *is_needed)
            .map(|(_, kind)| kind)
    }

    fn build(&self, sim: &mut Sim, kind: Kind) {
        if !sim.can_pay(self.player, &kind.data().cost) {
            return;
        }
        // Without a place next to the river a garden feeds as well.
        let place = sim
            .find_place(self.player, kind)
            .map(|place| (kind, place))
            .or_else(|| {
                sim.find_place(self.player, Kind::Garden)
                    .filter(|_| kind == Kind::Fisher)
                    .map(|place| (Kind::Garden, place))
            });
        if let Some((kind, (x, y))) = place {
            self.order(sim, command::BUILD, kind.id(), x, y);
        }
    }

    fn squad_count(&self, sim: &Sim) -> i32 {
        let living = sim
            .squads
            .iter()
            .filter(|squad| {
                squad.owner == self.player && (squad.refill.is_some() || !is_remnant(sim, squad.id))
            })
            .count();
        let waiting: usize = sim
            .buildings
            .iter()
            .filter(|building| building.owner == self.player)
            .map(|building| building.queue.len())
            .sum();
        (living + waiting) as i32
    }

    /// The army lags behind its plan and there are people for it.
    fn needs_army(&self, sim: &Sim) -> bool {
        const LARGEST_SQUAD: i32 = 12;
        let data = self.data(sim);
        let has_barracks = sim
            .finished(self.player)
            .any(|building| building.kind == Kind::Barracks);
        has_barracks
            && self.squad_count(sim) < (sim.tick / data.squad_pace).min(data.max_squads)
            && sim.recruits(self.player) >= LARGEST_SQUAD
    }

    fn train(&mut self, sim: &mut Sim, saving_for: Option<Kind>) {
        if self.squad_count(sim) >= self.data(sim).max_squads {
            return;
        }
        let troop = self.next_troop(sim);
        // An army is no use without the buildings that feed it.
        let mut needed = troop.data().cost;
        if let Some(kind) = saving_for {
            for (sum, cost) in needed.iter_mut().zip(kind.data().cost) {
                *sum += if *sum > 0 { cost } else { 0 };
            }
        }
        if !sim.can_pay(self.player, &needed) {
            return;
        }
        let barracks = sim
            .buildings
            .iter()
            .filter(|building| {
                building.owner == self.player
                    && building.kind == Kind::Barracks
                    && building.is_finished()
                    && building.queue.len() < 2
            })
            .min_by_key(|building| building.queue.len())
            .map(|building| building.id);
        if let Some(id) = barracks
            && self.order(sim, command::TRAIN, id, troop.id(), 0) == Reason::Ok
        {
            self.trained += 1;
        }
    }

    /// Replaces the fallen of squads at home, as soon as the goods suffice for several men.
    fn fill_up(&self, sim: &mut Sim) {
        const AT_ONCE: i32 = 4;
        for id in self.squads_at_home(sim) {
            let Some(squad) = sim.squad(id).filter(|squad| squad.refill.is_none()) else {
                continue;
            };
            let kind = squad.kind;
            let present = sim.members(id).len() as i32;
            let next = (present + AT_ONCE).min(kind.data().figures);
            let mut price = kind.price_of_missing_men(present);
            for (sum, later) in price.iter_mut().zip(kind.price_of_missing_men(next)) {
                *sum -= later;
            }
            if sim.can_pay(self.player, &price) {
                // Squads that are full, busy or not near home refuse by themselves.
                self.order(sim, command::REFILL, id, 0, 0);
            }
        }
    }

    /// The remains of two beaten squads of one kind make one squad.
    fn join_remnants(&self, sim: &mut Sim) {
        let weak: Vec<(i32, Troop)> = self
            .squads_at_home(sim)
            .into_iter()
            .filter_map(|id| sim.squad(id).map(|squad| (id, squad.kind)))
            .filter(|&(id, kind)| sim.members(id).len() as i32 * 2 <= kind.data().figures)
            .collect();
        for (at, &(id, kind)) in weak.iter().enumerate() {
            let other = weak[at + 1..].iter().find(|(_, other)| *other == kind);
            // Refused while they stand too far apart or still fight.
            if let Some(&(other, _)) = other
                && self.order(sim, command::MERGE, id, other, 0) == Reason::Ok
            {
                return;
            }
        }
    }

    /// The kind that beats what the other side has most of, or every other time what it has
    /// second most of. The first squads always follow the plan.
    fn answer(&self, sim: &Sim) -> Option<Troop> {
        const FIRST_SQUADS: i32 = 4;
        let every = self.data(sim).answers;
        if every == 0 || self.trained < FIRST_SQUADS {
            return None;
        }
        let mut strength = [0; Troop::EVERY.len()];
        for man in sim.soldiers.iter().filter(|man| man.owner != self.player) {
            strength[man.kind as usize] += man.kind.data().hp;
        }
        let mut hostile: Vec<Troop> = Troop::EVERY.to_vec();
        hostile.retain(|&kind| strength[kind as usize] > 0);
        hostile.sort_by_key(|&kind| (-strength[kind as usize], kind));
        let turn = (self.trained / every) as usize % 2;
        let feared = hostile.get(turn).or(hostile.first())?;
        Some(feared.data().counter)
    }

    /// A building without which the answer cannot be trained. Needs iron as well.
    fn missing_for_answer(&self, sim: &Sim) -> Option<Kind> {
        if self.count(sim, Kind::IronMine) < 1 {
            return None;
        }
        let mut needs = self.answer(sim)?.data().needs.iter().copied();
        needs.find(|&kind| self.count(sim, kind) < 1)
    }

    fn next_troop(&self, sim: &Sim) -> Troop {
        let data = self.data(sim);
        let answer = self.answer(sim);
        let is_turn = data.answers > 0 && self.trained % data.answers == data.answers - 1;
        let is_possible = |troop: &Troop| {
            let mut needs = troop.data().needs.iter();
            needs.all(|&kind| sim.finished(self.player).any(|b| b.kind == kind))
        };
        if let Some(troop) = answer.filter(|troop| is_turn && is_possible(troop)) {
            return troop;
        }
        let goods = &sim.players[self.player].goods;
        let knight = Troop::FootKnight.data().cost;
        let has_iron = goods[IRON] >= knight[IRON] && goods[COINS] >= knight[COINS];
        let answers = if self.wants_trade(sim) {
            let bought = self.hostile_iron(sim);
            IRON_ANSWERS.iter().filter(|iron| bought >= **iron).count() as i32
        } else {
            0
        };
        let own = if data.saves_iron && answer.is_some() {
            0
        } else {
            data.knights
        };
        let knights = own + answers;
        match self.trained % 4 {
            1 => Troop::Archer,
            // The third, the fourth and the first squad, in this order.
            turn if has_iron && (turn + 2) % 4 < knights => Troop::FootKnight,
            _ => Troop::Spearman,
        }
    }

    fn defend(&mut self, sim: &mut Sim) {
        self.answer_siege(sim);
        let Some(&intruder) = sim.intruders(self.player).first() else {
            return;
        };
        for id in self.squads_at_home(sim) {
            let is_free = sim.squad(id).is_some_and(|squad| {
                squad.foe.is_none() && matches!(squad.order, Order::Idle | Order::Move)
            });
            if is_free {
                self.order(sim, command::ATTACK_SQUAD, id, intruder, 0);
            }
        }
    }

    /// Falls upon gear before the castle, puts out what burns and drops stones from the wall.
    fn answer_siege(&self, sim: &mut Sim) {
        /// How far around the castle it looks after things.
        const HOME: i32 = 24 * UNIT;
        if !sim.is_under_siege() {
            return;
        }
        let Some(castle) = sim.castle(self.player).map(Building::center) else {
            return;
        };
        for (squad, is_on) in sim.stones_wanted(self.player) {
            self.order(sim, command::DROP_STONES, squad, i32::from(is_on), 0);
        }
        let mut free: Vec<i32> = self
            .squads_at_home(sim)
            .into_iter()
            .filter(|&id| {
                let is_resting = sim.squad(id).is_some_and(|squad| {
                    let rests = matches!(squad.order, Order::Idle | Order::Move);
                    squad.foe.is_none() && rests && !squad.flees
                });
                // Whoever holds the wall stays there.
                let is_up = sim.squad_index(id).is_some_and(|at| sim.is_on_top(at));
                is_resting && !is_up && !sim.serves(id)
            })
            .collect();
        for place in sim.burning_places(self.player, castle, HOME) {
            let next = free
                .iter()
                .filter_map(|&id| sim.squad(id))
                .filter(|squad| squad.kind.data().spacing <= 100)
                .min_by_key(|squad| (squad.anchor.dist2(place), squad.id))
                .map(|squad| squad.id);
            let Some(next) = next else {
                break;
            };
            let tile = pack_tile(place.tile());
            if self.order(sim, command::DOUSE, next, tile, 0) == Reason::Ok {
                free.retain(|&id| id != next);
            }
        }
        // Riders first: they are there before the crew has found its feet.
        free.sort_by_key(|&id| {
            let squad = sim.squad(id);
            squad.is_none_or(|squad| squad.kind.data().spacing <= 100)
        });
        for (gear, id) in sim
            .hostile_gear(self.player, castle, HOME)
            .into_iter()
            .zip(free)
        {
            self.order(sim, command::ATTACK_GEAR, id, gear, 0);
        }
    }

    /// Whoever stands around in the field after a fight comes back to the castle.
    fn return_home(&self, sim: &mut Sim) {
        const NEAR_CASTLE: i32 = 10 * UNIT;
        let castle = sim.castle_center(self.player);
        for id in self.squads_at_home(sim) {
            let is_astray = sim.squad(id).is_some_and(|squad| {
                squad.order == Order::Idle
                    && squad.foe.is_none()
                    && !squad.anchor.within(castle, NEAR_CASTLE)
            });
            if is_astray {
                self.order(sim, command::RETREAT, id, 0, 0);
            }
        }
    }

    fn squads_at_home(&self, sim: &Sim) -> Vec<i32> {
        sim.squads
            .iter()
            .filter(|squad| squad.owner == self.player && !self.campaign.contains(&squad.id))
            .map(|squad| squad.id)
            .collect()
    }

    fn ready_squads(&self, sim: &Sim) -> Vec<i32> {
        const READY_MORALE: i32 = 60;
        let mut ready = self.squads_at_home(sim);
        ready.retain(|&id| {
            sim.squad(id).is_some_and(|squad| {
                squad.morale >= READY_MORALE && matches!(squad.order, Order::Idle | Order::Attack)
            })
        });
        ready
    }

    fn announce_feud(&mut self, sim: &mut Sim) {
        let data = self.data(sim);
        let is_chance = self.waves > 0 && self.are_superior(sim, &self.ready_squads(sim));
        if self.feud.is_some() || (sim.tick < self.next_feud && !is_chance) {
            return;
        }
        let is_impatient = sim.tick >= self.next_feud + data.patience;
        let wanted = if is_impatient || is_chance {
            1
        } else {
            self.wave_size(sim)
        };
        let mut strong = self.ready_squads(sim);
        strong.retain(|&id| is_fit(sim, id));
        // After the first raid nobody marches into certain defeat.
        if self.waves > 0 && !is_impatient && self.odds(sim, &strong, 0) < HOPELESS_PERCENT {
            return;
        }
        if (strong.len() as i32) < wanted {
            return;
        }
        self.feud = Some(sim.tick + FEUD_NOTICE);
        let castle = sim.castle_center(self.player);
        sim.emit(EventKind::Feud, self.player, castle, FEUD_NOTICE / SECOND);
    }

    /// Strength of these squads in percent of the hostile army and its castle.
    fn odds(&self, sim: &Sim, squads: &[i32], castle: i32) -> i32 {
        let ours: i32 = squads
            .iter()
            .filter_map(|&id| sim.squad(id))
            .map(|squad| power(sim, squad))
            .sum();
        let theirs: i32 = sim
            .squads
            .iter()
            .filter(|squad| squad.owner != self.player)
            .map(|squad| power(sim, squad))
            .sum();
        ours * 100 / (theirs + castle).max(1)
    }

    fn are_superior(&self, sim: &Sim, squads: &[i32]) -> bool {
        self.odds(sim, squads, CASTLE_POWER) >= SUPERIOR_PERCENT
    }

    /// Squads of the next attack.
    fn wave_size(&self, sim: &Sim) -> i32 {
        let data = self.data(sim);
        (data.first_wave + self.waves).min(data.largest_wave)
    }

    fn start_feud(&mut self, sim: &mut Sim) {
        if self.feud.is_none_or(|start| sim.tick < start) {
            return;
        }
        let size = self.wave_size(sim) as usize;
        self.feud = None;
        self.waves += 1;
        self.next_feud = sim.tick + self.data(sim).feud_pause;
        let mut squads = self.ready_squads(sim);
        squads.retain(|&id| is_fit(sim, id));
        // One squad stays as a guard once there are enough.
        if squads.len() >= 5 {
            squads.pop();
        }
        squads.truncate(size);
        self.campaign.extend(squads);
        self.gather_campaign(sim);
        self.lead_campaign(sim);
    }

    /// Small bands raid what lies on the way, an army goes for the castle.
    fn lead_campaign(&mut self, sim: &mut Sim) {
        if let Some((place, until)) = self.rally {
            let is_there = |squad: &Squad| {
                squad.order != Order::Move || squad.anchor.within(place, RALLY_ROOM)
            };
            let is_complete = self
                .campaign
                .iter()
                .filter_map(|&id| sim.squad(id))
                .all(is_there);
            if !is_complete && sim.tick < until {
                return;
            }
            self.rally = None;
            for id in self.campaign.clone() {
                if !is_attacking(sim, id) {
                    self.attack_next(sim, id);
                }
            }
            return;
        }
        for id in self.campaign.clone() {
            if sim
                .squad(id)
                .is_some_and(|squad| squad.order == Order::Idle)
            {
                self.attack_next(sim, id);
            }
        }
    }

    fn attack_next(&self, sim: &mut Sim, id: i32) {
        let Some(anchor) = sim.squad(id).map(|squad| squad.anchor) else {
            return;
        };
        if let Some(target) = self.next_target(sim, anchor) {
            self.order(sim, command::ATTACK_BUILDING, id, target, 0);
        }
    }

    fn next_target(&self, sim: &Sim, from: Point) -> Option<i32> {
        const ARMY: usize = 3;
        let storms_castle = self.campaign.len() >= ARMY || self.are_superior(sim, &self.campaign);
        sim.buildings
            .iter()
            .filter(|building| building.owner != self.player)
            .min_by_key(|building| {
                let is_wanted = (building.kind == Kind::Castle) == storms_castle;
                (!is_wanted, building.center().dist(from) / UNIT, building.id)
            })
            .map(|building| building.id)
    }

    /// Several squads meet on their way before the hostile castle and attack together.
    fn gather_campaign(&mut self, sim: &mut Sim) {
        const BEFORE_CASTLE: u32 = 22 * STEP;
        const LONGEST_WAIT: i32 = 2 * MINUTE;
        self.rally = None;
        if self.campaign.len() < 2 {
            return;
        }
        let [Some(home), Some(goal)] =
            [self.player, 1 - self.player].map(|player| sim.castle(player).map(|c| c.id))
        else {
            return;
        };
        let from_home = sim.field(FieldKey::Building(home));
        let to_goal = sim.field(FieldKey::Building(goal));
        let last = BEFORE_CASTLE + 2 * STEP - 1;
        let place = (0..sim.walk().len())
            .map(|tile| (sim.way_within(&to_goal, tile, last), tile))
            .filter(|(to_goal, _)| (BEFORE_CASTLE..=last).contains(to_goal))
            .map(|(to_goal, tile)| (sim.way(&from_home, tile), to_goal, tile))
            .filter(|&(from_home, ..)| from_home != FAR)
            .min_by_key(|&(from_home, to_goal, tile)| (from_home + to_goal, tile))
            .map(|(.., tile)| sim.walk().center(tile))
            .or_else(|| sim.place_before_wall(self.player));
        if let Some(place) = place {
            self.rally = Some((place, sim.tick + LONGEST_WAIT));
            for &id in &self.campaign {
                if is_attacking(sim, id) {
                    continue;
                }
                self.order(sim, command::MOVE, id, place.x, place.y);
            }
        }
    }

    /// An army that meets a much stronger one goes home while it still can.
    fn withdraw(&mut self, sim: &mut Sim) {
        const NEAR: i32 = 12 * UNIT;
        const ENOUGH_PERCENT: i32 = 50;
        let Some(front) = self
            .campaign
            .iter()
            .filter_map(|&id| sim.squad(id))
            .find(|squad| squad.foe.is_some())
            .map(|squad| squad.anchor)
        else {
            return;
        };
        let power = |is_wanted: &dyn Fn(&Squad) -> bool| -> i32 {
            sim.squads
                .iter()
                .filter(|squad| is_wanted(squad) && squad.anchor.within(front, NEAR))
                .map(|squad| power(sim, squad))
                .sum()
        };
        let ours = power(&|squad| self.campaign.contains(&squad.id));
        let theirs = power(&|squad| squad.owner != self.player);
        if ours * 100 < theirs * ENOUGH_PERCENT {
            self.rally = None;
            for id in std::mem::take(&mut self.campaign) {
                self.order(sim, command::RETREAT, id, 0, 0);
            }
        }
    }

    /// A wedge to break weaker lines and to reach archers, shields up against a stronger enemy.
    fn choose_formations(&self, sim: &mut Sim) {
        let own: Vec<(i32, Formation)> = sim
            .squads
            .iter()
            .filter(|squad| squad.owner == self.player && !squad.kind.data().shoots)
            .filter_map(|squad| {
                let wanted = match squad.foe {
                    Some(Foe::Squad(id)) => {
                        let foe = sim.squad(id)?;
                        if foe.kind.data().shoots || power(sim, squad) >= power(sim, foe) {
                            Formation::Wedge
                        } else {
                            Formation::ShieldWall
                        }
                    }
                    _ => Formation::Line,
                };
                let is_possible = squad.kind.data().formations.contains(&wanted);
                let wanted = if is_possible { wanted } else { Formation::Line };
                (squad.formation != wanted).then_some((squad.id, wanted))
            })
            .collect();
        for (id, formation) in own {
            self.order(sim, command::SET_FORMATION, id, formation.id(), 0);
        }
    }
}

/// How far around the meeting place a squad counts as present.
const RALLY_ROOM: i32 = 5 * UNIT;

/// Own strength in percent of the hostile one.
const HOPELESS_PERCENT: i32 = 65;
const SUPERIOR_PERCENT: i32 = 140;

/// The arrows of a castle are worth about one squad.
const CASTLE_POWER: i32 = 720;

/// Rough fighting strength: a full squad of spearmen has 720.
fn power(sim: &Sim, squad: &Squad) -> i32 {
    let health: i32 = sim.soldiers[sim.members(squad.id)]
        .iter()
        .map(|soldier| soldier.hp.max(0))
        .sum();
    match squad.kind {
        Troop::Archer => health * 3 / 2,
        _ => health,
    }
}

/// At least half of the men are there.
fn is_fit(sim: &Sim, id: i32) -> bool {
    sim.squad(id)
        .is_some_and(|squad| sim.members(id).len() as i32 * 2 >= squad.kind.data().figures)
}

/// Whoever is already at it carries on, whatever the others do.
fn is_attacking(sim: &Sim, id: i32) -> bool {
    sim.squad(id)
        .is_some_and(|squad| squad.order == Order::Attack)
}

/// Too few to count as a squad. They still march along, so the houses get free again.
fn is_remnant(sim: &Sim, squad: i32) -> bool {
    sim.members(squad).len() < 4
}
