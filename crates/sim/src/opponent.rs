//! The computer player and its army. It acts only through commands, like a human, and looks only
//! at what a human sees; `tests/sim/town.rs` keeps watch over both. Its town: `town.rs`.

use crate::assault::{HOPELESS_ODDS, Host, odds};
use crate::claims::Posts;
use crate::data::{
    COINS, Difficulty, EventKind, FEUD_NOTICE, Formation, Goods, IRON, Kind, MINUTE, OpponentData,
    Order, Reason, SECOND, Troop, Ware, command,
};
use crate::field::FieldKey;
use crate::houses::{Lineup, OwnMarket, Weights};
use crate::lines::pack_tile;
use crate::math::{Point, UNIT};
use crate::path::{FAR, STEP};
use crate::research::Advance;
use crate::sim::{Building, Foe, Sim, Squad};
use crate::steward::Memory;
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
    /// Who still waits for the order to go there.
    unsent: Vec<i32>,
    trained: i32,
    /// Whether the campaign has begun to storm the castle.
    storms: bool,
    /// Who went to win or to keep the right of a market.
    pub(crate) posts: Posts,
    /// How much he likes rams, see `assault::prefers_ram`. Nobody does at present: against stone
    /// walls the computer won less often with them, `docs/research/Task_16-opponent-war.md`, 15.
    pub ram: Option<i32>,
    pub(crate) town: Memory,
}

stored!(Opponent {
    player,
    difficulty,
    waves,
    feud,
    next_feud,
    campaign,
    rally,
    unsent,
    trained,
    storms,
    posts,
    ram,
    town,
});

/// From so much bought iron on there is one more squad of knights among four.
const IRON_ANSWERS: [i32; 2] = [40, 120];
/// With the charge every so many squads ride. With every fourth one the way of war won two of
/// three matches, `docs/research/Task_18-research.md`, section 18.
const RIDERS_EVERY: i32 = 8;

impl Opponent {
    pub(crate) fn player(&self) -> usize {
        self.player
    }

    pub(crate) fn level(&self) -> Difficulty {
        self.difficulty
    }

    pub(crate) fn campaign(&self) -> &[i32] {
        &self.campaign
    }

    /// `None` if a human plays for this player.
    pub fn new(player: usize, lineup: Lineup) -> Option<Self> {
        Some(Self {
            player,
            difficulty: lineup.level(player)?,
            waves: 0,
            feud: None,
            next_feud: lineup.first_feud(player)?,
            campaign: Vec::new(),
            rally: None,
            unsent: Vec::new(),
            trained: 0,
            storms: false,
            posts: Posts::default(),
            ram: None,
            town: Memory::default(),
        })
    }

    /// Whether a match could have led here, so that no sum of times runs over.
    pub(crate) fn is_sound(&self, tick: i32, land: i32) -> bool {
        /// Longer than any pause between two feuds.
        const LONGEST_PAUSE: i32 = 30 * MINUTE;
        let is_by = |time: i32, later: i32| {
            time >= 0 && i64::from(time) <= i64::from(tick) + i64::from(later)
        };
        let inside = 0..land * UNIT;
        is_by(self.waves, 0)
            && is_by(self.trained, 0)
            && is_by(self.next_feud, LONGEST_PAUSE)
            && self.feud.is_none_or(|start| is_by(start, FEUD_NOTICE))
            && self.rally.is_none_or(|(place, until)| {
                inside.contains(&place.x) && inside.contains(&place.y) && is_by(until, LONGEST_WAIT)
            })
            && self.posts.is_sound()
            && self.town.is_sound(tick)
    }

    fn weights(&self, sim: &Sim) -> &'static Weights {
        sim.lineup.weights(self.player)
    }

    /// Plan of its level on this land, as its house changes it.
    pub(crate) fn data(&self, sim: &Sim) -> OpponentData {
        let mut data = self.difficulty.data_on(sim.map.size);
        let house = self.weights(sim);
        data.feud_pause += house.feud_pause;
        data.knights += house.knights;
        data.towers += house.towers;
        data.iron_mines += house.iron_mines;
        data.residents += house.residents;
        data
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
        self.trade_by_right(sim);
        self.join_remnants(sim);
        let emergency = self.emergency(sim);
        self.fill_up(sim, emergency);
        if emergency.is_none() {
            self.study(sim);
        }
        if emergency.is_some() {
            // Without wood or bread there would soon be no army either.
            self.advance_town(sim);
            self.train(sim, emergency);
        } else if self.needs_army(sim) {
            // Whoever is always short of men would never get round to the smithy.
            let missing = self.missing_for_answer(sim);
            if let Some(kind) = missing {
                self.put_up(sim, kind);
            }
            self.train(sim, missing);
        } else {
            let next = self.advance_town(sim);
            self.train(sim, next);
            self.pave(sim, next);
        }
        self.hire(sim);
        self.fortify(sim);
        self.dig(sim);
        self.mind_gates(sim);
        self.defend(sim);
        self.claim_markets(sim);
        self.return_home(sim);
        self.withdraw(sim);
        self.lead_campaign(sim);
        self.tend_breach(sim);
        self.charge_archers(sim);
        self.choose_formations(sim);
        self.announce_feud(sim);
    }

    /// Not recorded, because a replay lets the computer think again.
    pub(crate) fn order(&self, sim: &mut Sim, kind: i32, a: i32, b: i32, c: i32) -> Reason {
        self.order_at(sim, kind, a, [b, c, 0])
    }

    pub(crate) fn order_at(&self, sim: &mut Sim, kind: i32, a: i32, rest: [i32; 3]) -> Reason {
        let [b, c, d] = rest;
        sim.execute(self.player as i32, kind, a, b, c, d)
    }

    pub(crate) fn count(&self, sim: &Sim, kind: Kind) -> i32 {
        let own = sim.own_buildings(self.player);
        own.filter(|building| building.kind == kind).count() as i32
    }

    /// Against somebody without a market it would only grow too strong. Merchants trade anyway.
    pub(crate) fn wants_trade(&self, sim: &Sim) -> bool {
        let is_merchant = self.weights(sim).market != OwnMarket::Never && self.waves > 0;
        is_merchant || (self.data(sim).trades && sim.sees_hostile(self.player, Kind::Market))
    }

    /// Iron that the other side bought so far. The market shows it to both sides.
    fn hostile_iron(&self, sim: &Sim) -> i32 {
        sim.bought_iron(1 - self.player)
    }

    /// Turns what is left over into iron. Refused as long as its own market is not finished.
    fn trade(&self, sim: &mut Sim) {
        const ENOUGH_IRON: i32 = 80;
        /// Against somebody who only owns a market.
        const FIRST_IRON: i32 = 60;
        const DEAREST: i32 = 5;
        /// For a squad of knights.
        const COINS_LEFT: i32 = 60;
        if !self.wants_trade(sim) {
            return;
        }
        // Whoever has the order of the market notes it down there, see `practice.rs`.
        let sells_by_hand = !sim.has(self.player, Advance::MarketOrder);
        for ware in [Ware::Wood, Ware::Stone] {
            if !sells_by_hand {
                break;
            }
            let is_spare = sim.stock(self.player, ware) >= KEPT + LOT;
            if is_spare && sim.trade.prices[ware as usize] >= LOWEST_PRICE {
                self.order(sim, command::SELL, ware.id(), 1, 0);
            }
        }
        if self.weights(sim).market == OwnMarket::Sells {
            return;
        }
        let enough = ENOUGH_IRON.min(FIRST_IRON + self.hostile_iron(sim));
        let goods = &sim.players[self.player].goods;
        let steps = sim.trade.prices[IRON];
        let can_spare = goods[COINS] >= buy_price(Ware::Iron, steps) + COINS_LEFT;
        if goods[IRON] < enough && steps <= DEAREST && can_spare {
            self.order(sim, command::BUY, Ware::Iron.id(), 1, 0);
        }
    }

    pub(crate) fn squad_count(&self, sim: &Sim) -> i32 {
        let living = sim
            .squads
            .iter()
            .filter(|squad| {
                squad.owner == self.player && (squad.refill.is_some() || !is_remnant(sim, squad.id))
            })
            .count();
        let waiting: usize = sim
            .own_buildings(self.player)
            .map(|building| building.queue.len())
            .sum();
        (living + waiting) as i32
    }

    /// The army lags behind its plan and there are people for it.
    pub(crate) fn needs_army(&self, sim: &Sim) -> bool {
        self.lacks_squads(sim) && sim.recruits(self.player) >= LARGEST_SQUAD
    }

    pub(crate) fn lacks_squads(&self, sim: &Sim) -> bool {
        let data = self.data(sim);
        let has_barracks = sim
            .finished(self.player)
            .any(|building| building.kind == Kind::Barracks);
        has_barracks && self.squad_count(sim) < (sim.tick / data.squad_pace).min(data.max_squads)
    }

    fn train(&mut self, sim: &mut Sim, saving_for: Option<Kind>) {
        if self.squad_count(sim) >= self.data(sim).max_squads {
            return;
        }
        let troop = self.next_troop(sim);
        // An army is no use without the buildings that feed it.
        let needed = with_building(troop.data().cost, saving_for);
        if !sim.can_pay(self.player, &needed) {
            return;
        }
        let barracks = sim
            .own_buildings(self.player)
            .filter(|building| {
                building.kind == Kind::Barracks
                    && building.is_finished()
                    && building.queue.len() < 2
            })
            .min_by_key(|building| building.queue.len())
            .map(|building| building.id);
        if let Some(id) = barracks
            && self.order(sim, command::TRAIN, id, troop.id(), 0) == Reason::Ok
        {
            self.has_squad();
        }
    }

    /// One more, trained or hired.
    pub(crate) fn has_squad(&mut self) {
        self.trained += 1;
    }

    /// Replaces the fallen of squads at home, as soon as the goods suffice for several men.
    fn fill_up(&self, sim: &mut Sim, saving_for: Option<Kind>) {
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
            if sim.can_pay(self.player, &with_building(price, saving_for)) {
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
    /// second most of. The first squads always follow the plan. None as long as research forbids
    /// a building that it lacks for that, or it would save for nothing.
    pub(crate) fn answer(&self, sim: &Sim) -> Option<Troop> {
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
        let answer = feared.data().counter;
        let mut needs = answer.data().needs.iter();
        let is_open =
            |&kind: &Kind| self.count(sim, kind) > 0 || sim.allows_kind(self.player, kind).is_ok();
        needs.all(is_open).then_some(answer)
    }

    /// A building without which the answer cannot be trained. Needs iron as well.
    pub(crate) fn missing_for_answer(&self, sim: &Sim) -> Option<Kind> {
        if self.count(sim, Kind::IronMine) < 1 {
            return None;
        }
        let mut needs = self.answer(sim)?.data().needs.iter().copied();
        needs.find(|&kind| self.count(sim, kind) < 1)
    }

    pub(crate) fn next_troop(&self, sim: &Sim) -> Troop {
        if self.wants_sappers(sim) {
            return Troop::Sapper;
        }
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
        let house = self.weights(sim);
        let own = if data.saves_iron && answer.is_some() {
            house.knights.max(0)
        } else {
            data.knights
        };
        let knights = own + answers.max(self.knights_by_carts(sim));
        match self.trained % 4 {
            // They take the place of spearmen or knights, never that of archers.
            2 if self.trained % RIDERS_EVERY == 2 && self.can_mount(sim) => Troop::MountedKnight,
            1 => Troop::Archer,
            3 if house.archers > 1 => Troop::Archer,
            // The third, the fourth and the first squad, in this order.
            turn if has_iron && (turn + 2) % 4 < knights => Troop::FootKnight,
            _ => Troop::Spearman,
        }
    }

    /// Meets intruders in the field only with enough men. Else the army comes home, and until then
    /// everybody stays together under the arrows of the castle.
    fn defend(&mut self, sim: &mut Sim) {
        let guard = self.squads_at_home(sim);
        let is_stormed = self.is_stormed(sim);
        if is_stormed {
            self.call_guard_back(sim, &guard);
        }
        self.answer_siege(sim);
        if !is_stormed && self.breaks_out(sim, &guard) {
            return;
        }
        let is_outnumbered = sim.tick < LAST_STAND && self.is_outnumbered(sim, &guard);
        if is_outnumbered && !self.is_taking_castle(sim) {
            self.call_army_back(sim);
        }
        let intruders = sim.intruders(self.player);
        let is_beaten = |id: &&i32| sim.squad(**id).is_none_or(|squad| squad.flees);
        let first = intruders.iter().find(|id| !is_beaten(id));
        let nearest = first.or(intruders.first()).copied();
        if is_outnumbered {
            let castle = sim.castle_center(self.player);
            let is_at_castle = nearest
                .and_then(|id| sim.squad_index(id))
                .is_some_and(|at| sim.nearest_member(at, castle).within(castle, CLOSE_RANKS));
            if !is_at_castle {
                self.close_ranks(sim, &guard);
                return;
            }
        }
        for id in guard {
            let Some(squad) = sim.squad(id) else {
                continue;
            };
            // Only `close_ranks` gives this order.
            let has_waited = squad.order == Order::Hold;
            let is_free = squad.foe.is_none() && matches!(squad.order, Order::Idle | Order::Move);
            match nearest {
                Some(foe) if is_free || has_waited => {
                    self.order(sim, command::ATTACK_SQUAD, id, foe, 0);
                }
                None if has_waited => {
                    self.order(sim, command::HOLD, id, 0, 0);
                }
                _ => {}
            }
        }
    }

    /// Whether these squads are too weak for whoever is near the castle or another building.
    fn is_outnumbered(&self, sim: &Sim, guard: &[i32]) -> bool {
        let home = sim.castle_center(self.player);
        // Whoever is still on his way home does not count yet.
        let is_there =
            |squad: &Squad| squad.order != Order::Retreat || squad.anchor.within(home, CLOSE_RANKS);
        // Without the castle: it would hide how weak the guard is.
        let ours = host(sim, |squad| guard.contains(&squad.id) && is_there(squad));
        // Whoever runs and a last handful are no danger, the castle copes with them.
        let mut dangerous = sim.intruders(self.player);
        dangerous.retain(|&id| sim.squad(id).is_some_and(|squad| !squad.flees));
        let men: usize = dangerous.iter().map(|&id| sim.members(id).len()).sum();
        let theirs = host(sim, |squad| dangerous.contains(&squad.id));
        men >= FEWEST_MEN && odds(&ours, &theirs) < EVEN_ODDS
    }

    /// The army storms the hostile castle and is at least as strong as whoever stands there.
    /// It wins more there than on a long way home.
    fn is_taking_castle(&self, sim: &Sim) -> bool {
        const THERE: i32 = 12 * UNIT;
        let castle = sim.castle_center(1 - self.player);
        let is_there = |squad: &Squad| squad.anchor.within(castle, THERE);
        let ours = host(sim, |squad| {
            self.campaign.contains(&squad.id) && is_there(squad)
        });
        let theirs = host(sim, |squad| squad.owner != self.player && is_there(squad));
        self.storms && odds(&ours, &theirs) >= EVEN_ODDS
    }

    fn call_army_back(&mut self, sim: &mut Sim) {
        self.rally = None;
        for id in std::mem::take(&mut self.campaign) {
            self.order(sim, command::RETREAT, id, 0, 0);
        }
    }

    /// Everybody goes to his place under the arrows of the castle and stays there. Without the
    /// order to stay he would run out again at whoever shoots at him, and never strike back on
    /// his way home.
    fn close_ranks(&self, sim: &mut Sim, guard: &[i32]) {
        /// Nearer than any archer needs to come.
        const FACE_TO_FACE: i32 = 5 * UNIT;
        let castle = sim.castle_center(self.player);
        let intruders = sim.intruders(self.player);
        for &id in guard {
            let (Some(squad), Some(at)) = (sim.squad(id), sim.squad_index(id)) else {
                continue;
            };
            // Gear, fire and the wall are looked after in `answer_siege`.
            let is_at_gear = matches!(squad.goal, Some(Foe::Gear(_)));
            let is_busy = is_at_gear || sim.is_on_top(at) || sim.serves(id);
            if squad.flees || is_busy {
                continue;
            }
            if squad.order == Order::Hold {
                if let Some(place) = sim.cover_behind_castle(at) {
                    self.order(sim, command::MOVE, id, place.x, place.y);
                }
                continue;
            }
            let is_near = squad.anchor.within(castle, CLOSE_RANKS);
            // The nearest refuge may be the camp, and nobody is needed there now.
            let rests_in_camp = sim.camp_refuge(at).is_some();
            let is_on_its_way = (squad.order == Order::Retreat && !rests_in_camp)
                || (squad.order == Order::Move && is_near && squad.foe.is_none());
            let is_there = is_near && squad.order != Order::Move && sim.is_at_refuge(at);
            // Whoever has the enemy before him there may fight.
            let is_met = intruders
                .iter()
                .filter_map(|&foe| sim.squad_index(foe))
                .any(|foe| {
                    let place = sim.nearest_member(foe, squad.anchor);
                    place.within(squad.anchor, FACE_TO_FACE)
                });
            if is_there && is_met {
                continue;
            }
            if is_there {
                self.order(sim, command::HOLD, id, 1, 0);
            } else if rests_in_camp {
                self.come_home(sim, id);
            } else if !is_on_its_way {
                self.order(sim, command::RETREAT, id, 0, 0);
            }
        }
    }

    /// Falls upon gear before the castle, puts out what burns and drops stones from the wall.
    fn answer_siege(&self, sim: &mut Sim) {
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
                    let rests = matches!(squad.order, Order::Idle | Order::Move | Order::Hold);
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
            if !is_astray {
                continue;
            }
            let is_resting = sim
                .squad(id)
                .is_some_and(|squad| sim.is_in_camp(self.player, squad.anchor));
            if !is_resting {
                self.order(sim, command::RETREAT, id, 0, 0);
            } else if sim.squad(id).is_some_and(|s| s.morale >= READY_MORALE) {
                self.come_home(sim, id);
            }
        }
    }

    pub(crate) fn squads_at_home(&self, sim: &Sim) -> Vec<i32> {
        sim.squads
            .iter()
            .filter(|squad| {
                let is_away = self.campaign.contains(&squad.id) || self.posts.has(squad.id);
                squad.owner == self.player && !is_away
            })
            .map(|squad| squad.id)
            .collect()
    }

    pub(crate) fn ready_squads(&self, sim: &Sim) -> Vec<i32> {
        let mut ready = self.squads_at_home(sim);
        ready.retain(|&id| {
            sim.squad(id).is_some_and(|squad| {
                let is_there = matches!(squad.order, Order::Idle | Order::Attack | Order::Hold);
                squad.morale >= READY_MORALE && is_there
            })
        });
        ready
    }

    /// The next feud may be announced from now on. Its patience has begun as well.
    pub(crate) fn hurry_feud(&mut self, sim: &Sim) {
        self.next_feud = self.next_feud.min(sim.tick);
    }

    fn announce_feud(&mut self, sim: &mut Sim) {
        let data = self.data(sim);
        let is_chance = self.waves > 0 && self.are_superior(sim, &self.ready_squads(sim));
        if self.feud.is_some() || (sim.tick < self.next_feud && !is_chance) {
            return;
        }
        if self.is_outnumbered(sim, &self.squads_at_home(sim)) {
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
        if self.waves > 0 && !is_impatient && self.odds(sim, &strong, false) < HOPELESS_ODDS {
            return;
        }
        if (strong.len() as i32) < wanted {
            return;
        }
        self.feud = Some(sim.tick + FEUD_NOTICE);
        let castle = sim.castle_center(self.player);
        let left = self.departure(sim).map_or(FEUD_NOTICE, |at| at - sim.tick);
        sim.emit(EventKind::Feud, self.player, castle, left / SECOND);
    }

    /// When the announced attack sets out: not before the end of the peace, which may have been
    /// put off after the announcement.
    pub(crate) fn departure(&self, sim: &Sim) -> Option<i32> {
        let end = sim.truce_end().unwrap_or(0);
        self.feud.map(|feud| feud.max(end))
    }

    /// Odds of these squads against the whole hostile army, on demand with its castle.
    fn odds(&self, sim: &Sim, squads: &[i32], with_castle: bool) -> i32 {
        let ours = host(sim, |squad| squads.contains(&squad.id));
        let mut theirs = host(sim, |squad| squad.owner != self.player);
        if with_castle {
            theirs.add_castle();
        }
        odds(&ours, &theirs)
    }

    fn are_superior(&self, sim: &Sim, squads: &[i32]) -> bool {
        self.odds(sim, squads, true) >= SUPERIOR_ODDS
    }

    /// Squads of the next attack.
    fn wave_size(&self, sim: &Sim) -> i32 {
        let data = self.data(sim);
        (data.first_wave + self.waves).min(data.largest_wave)
    }

    fn start_feud(&mut self, sim: &mut Sim) {
        let Some(start) = self.departure(sim).filter(|&start| sim.tick >= start) else {
            return;
        };
        let size = self.wave_size(sim) as usize;
        let mut squads = self.ready_squads(sim);
        squads.retain(|&id| is_fit(sim, id));
        if self.ram.is_some() {
            // Without his sappers there is no ram.
            let is_other = |&id: &i32| sim.squad(id).is_none_or(|s| s.kind != Troop::Sapper);
            squads.sort_by_key(is_other);
        }
        // One squad stays as a guard once there are enough.
        if squads.len() >= 5 {
            squads.pop();
        }
        squads.truncate(size);
        let mut guard = self.squads_at_home(sim);
        guard.retain(|id| !squads.contains(id));
        if squads.is_empty() || self.is_outnumbered(sim, &guard) {
            // Nobody can go, or they would be called back at once. If the danger lasts, the feud is announced anew.
            if sim.tick >= start + LONGEST_WAIT {
                self.feud = None;
            }
            return;
        }
        self.feud = None;
        self.waves += 1;
        self.next_feud = sim.tick + self.data(sim).feud_pause;
        // Whoever storms already goes on with it.
        self.campaign.retain(|&id| {
            sim.squad(id)
                .is_some_and(|squad| squad.order != Order::Retreat)
        });
        self.storms &= !self.campaign.is_empty();
        self.unsent = self.campaign.clone();
        self.unsent.retain(|&id| !is_attacking(sim, id));
        self.unsent.extend(&squads);
        self.campaign.extend(squads);
        self.gather_campaign(sim);
        // Whoever gathers first sets out in `think`, one squad in each.
        if self.rally.is_none() {
            self.lead_campaign(sim);
        }
    }

    /// Small bands raid what lies on the way, an army goes for the castle.
    fn lead_campaign(&mut self, sim: &mut Sim) {
        if let Some((place, until)) = self.rally {
            let mut unsent = std::mem::take(&mut self.unsent);
            unsent.retain(|id| self.campaign.contains(id));
            let sent = self.campaign.iter().filter(|id| !unsent.contains(id));
            let mut sent = sent.filter_map(|&id| sim.squad(id));
            let have_arrived = sent
                .all(|squad| squad.order != Order::Move || squad.anchor.within(place, RALLY_ROOM));
            // Whoever still fights at home follows later.
            let is_complete = have_arrived && !unsent.iter().any(|&id| is_attacking(sim, id));
            // One in each step, because a long way takes time to work out. Whoever has no way
            // there refuses, and nobody waits for him.
            let next = unsent.iter().position(|&id| {
                !is_attacking(sim, id)
                    && self.order(sim, command::MOVE, id, place.x, place.y) == Reason::Ok
            });
            if let Some(next) = next {
                unsent.remove(next);
            }
            let has_sent = next.is_some();
            self.unsent = unsent;
            let is_pitching = self.pitches_camp(sim);
            if (has_sent || !is_complete || is_pitching) && sim.tick < until {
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

    fn attack_next(&mut self, sim: &mut Sim, id: i32) {
        let Some(anchor) = sim.squad(id).map(|squad| squad.anchor) else {
            return;
        };
        if let Some(target) = self.next_target(sim, anchor) {
            if sim
                .castle(1 - self.player)
                .is_some_and(|castle| castle.id == target)
            {
                self.storms = true;
            }
            self.storm(sim, id, target);
        }
    }

    /// An army goes for the castle. Whoever raids goes for what else stands if it has no chance.
    pub(crate) fn next_target(&self, sim: &Sim, from: Point) -> Option<i32> {
        let odds = self.odds(sim, &self.campaign, true);
        // Whoever has begun to storm goes on with it.
        let dares = !self.data(sim).raids || self.storms || odds >= HOPELESS_ODDS;
        let storms_castle =
            odds >= SUPERIOR_ODDS || (self.campaign.len() > self.weights(sim).raiders && dares);
        sim.hostile_buildings(self.player)
            .min_by_key(|building| {
                let is_wanted = (building.kind == Kind::Castle) == storms_castle;
                (!is_wanted, building.center.dist(from) / UNIT, building.id)
            })
            .map(|building| building.id)
    }

    /// Several squads meet on their way before the hostile castle and attack together.
    fn gather_campaign(&mut self, sim: &mut Sim) {
        const BEFORE_CASTLE: u32 = 22 * STEP;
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
        }
    }

    /// An army that meets a much stronger one goes home while it still can.
    fn withdraw(&mut self, sim: &mut Sim) {
        const NEAR: i32 = 12 * UNIT;
        let enough = if sim.tick < LAST_STAND { 25 } else { 10 };
        let Some(front) = self
            .campaign
            .iter()
            .filter_map(|&id| sim.squad(id))
            .find(|squad| squad.foe.is_some())
            .map(|squad| squad.anchor)
        else {
            return;
        };
        let near = |squad: &Squad| squad.anchor.within(front, NEAR);
        let ours = host(sim, |squad| {
            self.campaign.contains(&squad.id) && near(squad)
        });
        let theirs = host(sim, |squad| squad.owner != self.player && near(squad));
        if odds(&ours, &theirs) < enough {
            self.call_army_back(sim);
        }
    }

    /// A wedge to break weaker lines and to reach archers, shields up against a stronger enemy.
    fn choose_formations(&self, sim: &mut Sim) {
        let own: Vec<(i32, Formation)> = sim
            .squads
            .iter()
            .filter(|squad| squad.owner == self.player && !squad.kind.data().shoots)
            .filter_map(|squad| {
                if self.is_charging(sim, squad) {
                    let is_ready = squad.formation == Formation::Wedge;
                    return (!is_ready).then_some((squad.id, Formation::Wedge));
                }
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

/// What men and a building cost together, in the goods that the men take.
fn with_building(mut men: Goods, building: Option<Kind>) -> Goods {
    let cost = building.map_or([0; 5], |kind| kind.data().cost);
    for (sum, cost) in men.iter_mut().zip(cost) {
        *sum += if *sum > 0 { cost } else { 0 };
    }
    men
}

/// What is left over is sold down to this stock, and not at a worse price.
pub(crate) const KEPT: i32 = 200;
pub(crate) const LOWEST_PRICE: i32 = -5;

pub(crate) const LARGEST_SQUAD: i32 = 12;
const READY_MORALE: i32 = 60;

/// How far around the meeting place a squad counts as present.
const RALLY_ROOM: i32 = 5 * UNIT;

/// Odds as in `assault.rs`: they grow with the square of the men.
const SUPERIOR_ODDS: i32 = 196;
const EVEN_ODDS: i32 = 100;

/// From then on both sides stake everything, else two that wait for each other at their castles
/// come to no end before the decay.
const LAST_STAND: i32 = 25 * MINUTE;

/// Fewer hostile men do not keep an army at home.
const FEWEST_MEN: usize = 4;

/// How far from the middle of its castle the weaker side still goes to meet an enemy.
pub(crate) const CLOSE_RANKS: i32 = 9 * UNIT;

/// How far around the castle it looks after gear and fire.
pub(crate) const HOME: i32 = 24 * UNIT;

/// Whoever still waits for others after this time attacks all the same.
const LONGEST_WAIT: i32 = 2 * MINUTE;

pub(crate) fn host(sim: &Sim, is_wanted: impl Fn(&Squad) -> bool) -> Host {
    let mut host = Host::default();
    for squad in sim.squads.iter().filter(|squad| is_wanted(squad)) {
        for man in &sim.soldiers[sim.members(squad.id)] {
            host.add(squad.kind, 1, man.hp.max(0));
        }
    }
    host
}

/// Rough strength of one squad to choose its formation: a full squad of spearmen has 720.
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
pub(crate) fn is_fit(sim: &Sim, id: i32) -> bool {
    sim.squad(id)
        .is_some_and(|squad| sim.members(id).len() as i32 * 2 >= squad.kind.data().figures)
}

/// Whoever is already at it carries on, whatever the others do.
fn is_attacking(sim: &Sim, id: i32) -> bool {
    sim.squad(id)
        .is_some_and(|squad| squad.order == Order::Attack)
}

/// Too few to count as a squad. They still march along, so the houses get free again.
pub(crate) fn is_remnant(sim: &Sim, squad: i32) -> bool {
    sim.members(squad).len() < FEWEST_MEN
}
