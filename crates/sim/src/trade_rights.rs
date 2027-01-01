//! What the way of trade allows: goods that buy and sell themselves, the pile of a landing with
//! two rafts, and coins for wood and stone that a building lacks.
//! `docs/research/Task_18-research.md`, section 5.1.

use crate::data::{COINS, Goods, Kind, Reason, STONE, WOOD, Ware};
use crate::research::Advance;
use crate::siege::POSTERN_COST;
use crate::sim::{Building, Sim, Task};
use crate::store::{Damaged, Reader, Stored, stored};
use crate::trade::{
    LARGEST_RAFT, LARGEST_RESERVE, LOADING, LOT, PRICE_STEPS, RAFT_JOURNEY, RAFT_PAUSE, Raft,
    VALUES, goes_by_raft, traded,
};
use crate::walls::{Piece, WallPart};

const WARES: usize = Ware::ALL.len();
/// Coins of the exchange for a thousand pieces worth one coin for each lot.
const EXCHANGE_RATE: i32 = 140;
/// What the exchange has, with coins for a thousand pieces of it.
const EXCHANGED: [(usize, i32); 2] = [
    (WOOD, VALUES[WOOD] * EXCHANGE_RATE),
    (STONE, VALUES[STONE] * EXCHANGE_RATE),
];
/// Pieces on the bank of one landing, half of it for each of two wares.
const PILE: i32 = 60;
/// Pieces of one ware that are carried to the pile in a second.
const CARRIED: i32 = 10;
const RAFTS: i32 = 2;

/// Trades one lot a second as long as price and stock allow it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Preset {
    /// Else it buys.
    pub is_sale: bool,
    /// Buys up to this step of the price, sells from it on.
    pub steps: i32,
    /// Buys below it, leaves so much when it sells.
    pub stock: i32,
}

stored!(Preset {
    is_sale,
    steps,
    stock
});

impl Preset {
    fn is_sound(&self) -> bool {
        let steps = if self.is_sale {
            -PRICE_STEPS..=0
        } else {
            0..=PRICE_STEPS
        };
        steps.contains(&self.steps) && (0..=LARGEST_RESERVE).contains(&self.stock)
    }
}

/// The pile of a landing. Its first ware and what stays of it stand in the landing itself.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Staple {
    pub landing: i32,
    pub second: Option<Ware>,
    /// How much of the second ware stays in the store.
    pub reserve: i32,
    /// Pieces of the first and of the second ware.
    pub piles: [i32; 2],
}

stored!(Staple {
    landing,
    second,
    reserve,
    piles
});

impl Staple {
    fn new(landing: i32) -> Self {
        Self {
            landing,
            second: None,
            reserve: 0,
            piles: [0; 2],
        }
    }

    /// Room for each ware.
    fn room(&self) -> i32 {
        PILE / (1 + i32::from(self.second.is_some()))
    }

    fn is_blank(&self) -> bool {
        self.second.is_none() && self.piles == [0; 2]
    }
}

/// What the exchange paid of something that is not finished yet. Whoever cancels it gets these
/// coins back instead of the goods.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Share {
    /// A building, a stretch or a piece of a wall.
    pub id: i32,
    pub wood: i32,
    pub stone: i32,
    pub coins: i32,
}

stored!(Share {
    id,
    wood,
    stone,
    coins
});

/// Part of `Research`. As long as nothing is ordered it takes up no words.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct TradeRights {
    /// By player and `Ware`.
    pub presets: [[Option<Preset>; WARES]; 2],
    /// Whether what a building lacks is paid with coins.
    pub exchange: [bool; 2],
    /// Sorted by landing. Only those with a second ware or something on the pile.
    pub staples: Vec<Staple>,
    /// Sorted by id.
    pub shares: Vec<Share>,
}

stored!(TradeRights {
    presets,
    exchange,
    staples,
    shares
});

impl TradeRights {
    /// Begins the block, which no other part of the research begins with.
    pub(crate) const BLOCK: i32 = -2;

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
        let rights = Self::read(input)?;
        // There is only one way to write nothing.
        (rights != Self::default()).then_some(rights).ok_or(Damaged)
    }
}

/// How something is paid: the goods that leave the store, coins included, and what of the price
/// the exchange takes over. Index = place in `EXCHANGED`.
#[derive(Clone, Copy, Debug)]
pub(crate) struct Bill {
    goods: Goods,
    missing: [i32; 2],
}

/// Coins for so many pieces, always rounded up.
fn exchange_price(rate: i32, amount: i32) -> i32 {
    (i64::from(amount) * i64::from(rate) + 999).div_euclid(1000) as i32
}

impl Bill {
    /// What each of several equal parts got from the exchange. The first ones are paid from the
    /// store, and the coins add up to those of the whole.
    fn shares(&self, ids: &[i32], part: &Goods) -> Vec<Share> {
        let count = ids.len() as i32;
        let split = |at: usize, place: i32| {
            let (good, rate) = EXCHANGED[at];
            let in_store = part[good] * count - self.missing[at];
            let before = (part[good] * place - in_store).max(0);
            let after = (part[good] * (place + 1) - in_store).max(0);
            let coins = exchange_price(rate, after) - exchange_price(rate, before);
            (after - before, coins)
        };
        let shares = ids.iter().zip(0..).map(|(&id, place)| {
            let [(wood, for_wood), (stone, for_stone)] = [split(0, place), split(1, place)];
            Share {
                id,
                wood,
                stone,
                coins: for_wood + for_stone,
            }
        });
        shares
            .filter(|share| share.wood > 0 || share.stone > 0)
            .collect()
    }
}

impl Sim {
    fn trade_rights(&self) -> Option<&TradeRights> {
        self.research.as_ref().map(|research| &research.trade)
    }

    fn trade_rights_mut(&mut self) -> Result<&mut TradeRights, Reason> {
        let research = self.research.as_mut().ok_or(Reason::UnknownTarget)?;
        Ok(&mut research.trade)
    }

    // ---- Market order ----

    pub(crate) fn order_preset(
        &mut self,
        player: usize,
        [ware, kind, steps, stock]: [i32; 4],
    ) -> Result<(), Reason> {
        let ware = traded(ware)?;
        let preset = (kind != 0).then_some(Preset {
            is_sale: kind == 2,
            steps,
            stock,
        });
        if !(0..=2).contains(&kind) || preset.is_some_and(|preset| !preset.is_sound()) {
            return Err(Reason::UnknownTarget);
        }
        self.trade_rights_mut()?.presets[player][ware as usize] = preset;
        Ok(())
    }

    pub(crate) fn preset(&self, player: usize, ware: Ware) -> Option<Preset> {
        self.trade_rights()?.presets[player][ware as usize]
    }

    /// Each second one lot of each ware. The houses take turns in coming first.
    pub(crate) fn trade_by_preset(&mut self, second: i32) {
        let Some(rights) = self.trade_rights() else {
            return;
        };
        let presets = rights.presets;
        let first = (second % 2) as usize;
        for player in [first, 1 - first] {
            for (&ware, preset) in Ware::ALL.iter().zip(presets[player]) {
                let Some(preset) = preset else {
                    continue;
                };
                let price = self.trade.prices[ware as usize];
                let stock = self.stock(player, ware);
                // Without a market, coins or room it waits for better days.
                let _ = if preset.is_sale {
                    if price < preset.steps || stock - preset.stock < LOT {
                        continue;
                    }
                    self.sell(player, ware.id(), 1)
                } else {
                    if price > preset.steps || stock >= preset.stock {
                        continue;
                    }
                    self.buy(player, ware.id(), 1)
                };
            }
        }
    }

    // ---- Exchange ----

    pub(crate) fn order_exchange(&mut self, player: usize, is_on: i32) -> Result<(), Reason> {
        if !(0..=1).contains(&is_on) {
            return Err(Reason::UnknownTarget);
        }
        self.trade_rights_mut()?.exchange[player] = is_on == 1;
        Ok(())
    }

    /// How something that is built can be paid, or nothing. The only place that knows the
    /// exchange, for the preview as well as for the order.
    pub(crate) fn bill(&self, player: usize, cost: &Goods) -> Option<Bill> {
        let is_on = |rights: &TradeRights| rights.exchange[player];
        let bill = if self.trade_rights().is_some_and(is_on) {
            self.exchanged(player, cost)
        } else {
            Bill {
                goods: *cost,
                missing: [0; 2],
            }
        };
        self.can_pay(player, &bill.goods).then_some(bill)
    }

    fn exchanged(&self, player: usize, cost: &Goods) -> Bill {
        let mut bill = Bill {
            goods: *cost,
            missing: [0; 2],
        };
        for (at, (good, rate)) in EXCHANGED.into_iter().enumerate() {
            let missing = (cost[good] - self.players[player].goods[good].max(0)).max(0);
            bill.goods[good] -= missing;
            bill.goods[COINS] += exchange_price(rate, missing);
            bill.missing[at] = missing;
        }
        bill
    }

    /// What a player would pay from his store if the exchange helped him.
    pub(crate) fn price_by_exchange(&self, player: usize, cost: &Goods) -> Goods {
        self.exchanged(player, cost).goods
    }

    /// Pays for what was just begun: the ids of its equal parts, and what one of them costs.
    pub(crate) fn settle(&mut self, player: usize, bill: &Bill, ids: &[i32], part: &Goods) {
        self.pay(player, &bill.goods);
        if bill.missing == [0; 2] {
            return;
        }
        if let Ok(rights) = self.trade_rights_mut() {
            rights.shares.retain(|share| !ids.contains(&share.id));
            rights.shares.extend(bill.shares(ids, part));
            rights.shares.sort_unstable_by_key(|share| share.id);
        }
    }

    /// What comes back for something unfinished: the coins of the exchange for its share.
    pub(crate) fn refund_of(&mut self, id: i32, cost: &Goods) -> Goods {
        let mut goods = *cost;
        if let Ok(rights) = self.trade_rights_mut()
            && let Ok(at) = rights.shares.binary_search_by_key(&id, |share| share.id)
        {
            let share = rights.shares.remove(at);
            goods[WOOD] -= share.wood;
            goods[STONE] -= share.stone;
            goods[COINS] += share.coins;
        }
        goods
    }

    /// Price of what is still being built under this id.
    fn unfinished_cost(&self, id: i32) -> Option<Goods> {
        let is_open = |building: &&Building| !building.is_finished();
        if let Some(building) = self.building(id).filter(is_open) {
            return Some(building.kind.data().cost);
        }
        if let Some(stretch) = self.stretches.iter().find(|stretch| stretch.id == id) {
            let count = stretch.tiles.len() as i32;
            let is_open = !stretch.is_finished(self.tick);
            let cost = stretch.line.data().cost.map(|amount| amount * count);
            return is_open.then_some(cost);
        }
        if let Some(moat) = self.moats().iter().find(|moat| moat.id == id) {
            return (!moat.is_finished(self.tick)).then(|| moat.cost());
        }
        if let Some(cost) = self.unfinished_bastion(id) {
            return Some(cost);
        }
        let &Piece {
            part,
            is_up,
            becomes,
            ..
        } = self.piece(id)?;
        match becomes {
            Some(WallPart::Gate) if self.is_postern(id) => Some(POSTERN_COST),
            Some(part) => Some(part.data().cost),
            None => (!is_up).then_some(part.data().cost),
        }
    }

    /// At the end of a step: what is finished or lost gives nothing back any more.
    pub(crate) fn forget_shares(&mut self) {
        let Some(rights) = self.trade_rights() else {
            return;
        };
        let is_open = |share: &&Share| self.unfinished_cost(share.id).is_some();
        let open: Vec<Share> = rights.shares.iter().filter(is_open).copied().collect();
        if let Ok(rights) = self.trade_rights_mut() {
            rights.shares = open;
        }
    }

    // ---- Staple ----

    pub(crate) fn staple(&self, landing: i32) -> Staple {
        let staples = self.trade_rights().map(|rights| &rights.staples);
        let found = staples.and_then(|staples| staples.iter().find(|s| s.landing == landing));
        found.copied().unwrap_or(Staple::new(landing))
    }

    fn keep_staple(&mut self, staple: Staple) {
        let Ok(rights) = self.trade_rights_mut() else {
            return;
        };
        let staples = &mut rights.staples;
        staples.retain(|other| other.landing != staple.landing);
        if !staple.is_blank() {
            staples.push(staple);
            staples.sort_unstable_by_key(|staple| staple.landing);
        }
    }

    /// The second ware of a landing, -1 for none, and how much of it stays in the store.
    pub(crate) fn order_staple(
        &mut self,
        player: usize,
        id: i32,
        ware: i32,
        reserve: i32,
    ) -> Result<(), Reason> {
        let at = self.own_building(player, id)?;
        let first = self.buildings[at].cargo;
        let second = match ware {
            -1 => None,
            ware => Some(traded(ware)?),
        };
        let is_ware = second.is_none_or(|ware| goes_by_raft(ware) && first != Some(ware));
        let is_landing = self.buildings[at].kind == Kind::Landing;
        if !is_landing || !is_ware || !(0..=LARGEST_RESERVE).contains(&reserve) {
            return Err(Reason::UnknownTarget);
        }
        let mut staple = self.staple(id);
        if staple.second != second {
            if let Some(old) = staple.second {
                self.put_in(player, old, staple.piles[1]);
            }
            staple.piles[1] = 0;
            if second.is_some() {
                let landing = &mut self.buildings[at];
                landing.next_raft = landing.next_raft.max(self.tick + LOADING);
            }
        }
        staple.second = second;
        staple.reserve = second.map_or(0, |_| reserve);
        // Two wares have to share the room.
        let surplus = (staple.piles[0] - staple.room()).max(0);
        if let Some(first) = first.filter(|_| surplus > 0) {
            staple.piles[0] -= surplus;
            self.put_in(player, first, surplus);
        }
        self.keep_staple(staple);
        Ok(())
    }

    /// The first ware changes: its pile goes back. If the second one is chosen, that moves up.
    pub(crate) fn change_first_ware(&mut self, landing: &Building, cargo: Option<Ware>) {
        let mut staple = self.staple(landing.id);
        if staple.is_blank() || cargo == landing.cargo {
            return;
        }
        if let Some(old) = landing.cargo {
            self.put_in(landing.owner, old, staple.piles[0]);
        }
        staple.piles[0] = 0;
        if cargo.is_some() && cargo == staple.second {
            staple = Staple {
                piles: [staple.piles[1], 0],
                ..Staple::new(landing.id)
            };
        }
        self.keep_staple(staple);
    }

    /// What lies on the bank before a landing.
    pub(crate) fn piled(&self, landing: &Building) -> [Option<(Ware, i32)>; 2] {
        let staple = self.staple(landing.id);
        let [first, second] = staple.piles;
        [
            landing.cargo.map(|ware| (ware, first)),
            staple.second.map(|ware| (ware, second)),
        ]
    }

    pub(crate) fn drop_staple(&mut self, landing: i32) {
        self.keep_staple(Staple::new(landing));
    }

    /// One second at a landing of somebody with the staple: goods go to the pile, and up to two
    /// rafts leave as soon as they have what there is to load.
    pub(crate) fn work_staple(&mut self, at: usize) {
        let landing = self.buildings[at].clone();
        let (id, owner) = (landing.id, landing.owner);
        let mut men = self.workers_of(id);
        let is_manned = men.any(|man| matches!(man.task, Task::Working(_)));
        drop(men);
        if !landing.is_finished() || !is_manned {
            return;
        }
        let Some((tile, _)) = self.mooring(landing.x, landing.y) else {
            return;
        };
        let mut staple = self.staple(id);
        let wares = [
            landing.cargo.map(|ware| (ware, landing.reserve)),
            staple.second.map(|ware| (ware, staple.reserve)),
        ];
        // Two wares have a raft each, a single one has both.
        let sorts = 1 + i32::from(wares.iter().all(Option::is_some));
        let whole = staple.room();
        let each = (LARGEST_RAFT * RAFTS / sorts).min(whole);
        let mut is_loading = false;
        for (ware, pile) in wares.into_iter().zip(&mut staple.piles) {
            let Some((ware, reserve)) = ware else {
                continue;
            };
            let spare = (self.stock(owner, ware) - reserve).max(0);
            let load = spare.min(CARRIED).min(whole - *pile);
            if load > 0 {
                self.take_out(owner, ware, load);
                *pile += load;
            }
            is_loading |= *pile < each && spare > load;
        }
        if self.tick >= landing.next_raft && !is_loading && self.may_cast_off(owner) {
            for (ware, pile) in wares.into_iter().zip(&mut staple.piles) {
                let Some((ware, _)) = ware else {
                    continue;
                };
                let mut left = (*pile).min(each) / LOT * LOT;
                *pile -= left;
                while left > 0 {
                    let amount = left.min(LARGEST_RAFT);
                    left -= amount;
                    self.launch(at, ware, amount, tile);
                }
            }
        }
        self.keep_staple(staple);
    }

    /// A loaded raft leaves. What it carries has already left the store.
    pub(crate) fn launch(&mut self, at: usize, ware: Ware, amount: i32, tile: usize) {
        let owner = self.buildings[at].owner;
        self.trade.stores[owner].shipped[ware as usize] += amount;
        self.buildings[at].next_raft = self.tick + RAFT_PAUSE;
        let raft = Raft {
            id: self.new_id(),
            owner,
            ware,
            amount,
            tile,
            due: self.tick + RAFT_JOURNEY,
        };
        self.trade.rafts.push(raft);
    }

    // ---- Saves and display ----

    /// Whether orders can have led here.
    pub(crate) fn are_trade_rights_sound(&self, rights: &TradeRights) -> bool {
        let presets = rights.presets.iter().enumerate().all(|(player, presets)| {
            presets.iter().zip(VALUES).all(|(preset, value)| {
                preset.is_none_or(|preset| {
                    self.has(player, Advance::MarketOrder) && value > 0 && preset.is_sound()
                })
            })
        });
        let exchange =
            (0..2).all(|player| !rights.exchange[player] || self.has(player, Advance::Exchange));
        presets
            && exchange
            && rights.staples.is_sorted_by(|a, b| a.landing < b.landing)
            && rights
                .staples
                .iter()
                .all(|staple| self.is_staple_sound(staple))
            && rights.shares.is_sorted_by(|a, b| a.id < b.id)
            && rights.shares.iter().all(|share| self.is_share_sound(share))
    }

    fn is_staple_sound(&self, staple: &Staple) -> bool {
        let Some(landing) = self.building(staple.landing) else {
            return false;
        };
        let room = if landing.is_finished() {
            staple.room()
        } else {
            0
        };
        let is_filled =
            |pile: i32, has_ware: bool| (0..=if has_ware { room } else { 0 }).contains(&pile);
        landing.kind == Kind::Landing
            && self.has(landing.owner, Advance::Staple)
            && !staple.is_blank()
            && staple
                .second
                .is_none_or(|ware| goes_by_raft(ware) && landing.cargo != Some(ware))
            && (0..=LARGEST_RESERVE).contains(&staple.reserve)
            && (staple.second.is_some() || staple.reserve == 0)
            && is_filled(staple.piles[0], landing.cargo.is_some())
            && is_filled(staple.piles[1], staple.second.is_some())
    }

    fn is_share_sound(&self, share: &Share) -> bool {
        let owner = self
            .building(share.id)
            .map(|building| building.owner)
            .or_else(|| self.piece(share.id).map(|piece| piece.owner))
            .or_else(|| {
                let mut stretches = self.stretches.iter();
                let stretch = stretches.find(|stretch| stretch.id == share.id);
                stretch.map(|stretch| stretch.owner)
            })
            .or_else(|| {
                let mut moats = self.moats().iter();
                moats
                    .find(|moat| moat.id == share.id)
                    .map(|moat| moat.owner)
            })
            .or_else(|| self.owner_of_bastion(share.id));
        let is_allowed = owner.is_some_and(|owner| self.has(owner, Advance::Exchange));
        let Some(cost) = self.unfinished_cost(share.id).filter(|_| is_allowed) else {
            return false;
        };
        let amounts = [share.wood, share.stone];
        let is_part = |(amount, (good, _)): (&i32, (usize, i32))| (0..=cost[good]).contains(amount);
        if !amounts.iter().zip(EXCHANGED).all(is_part) {
            return false;
        }
        // A part of a line may have got the rounded coin or not.
        let prices = || amounts.iter().zip(EXCHANGED);
        let highest: i32 = prices()
            .map(|(&amount, (_, rate))| exchange_price(rate, amount))
            .sum();
        let lowest: i32 = prices()
            .map(|(&amount, (_, rate))| amount * rate / 1000)
            .sum();
        amounts != [0; 2] && (lowest..=highest).contains(&share.coins)
    }

    /// For the display, `TRADE_RIGHTS` in `src/sim/protocol.ts`. Empty without research.
    pub fn trade_rights_words(&self) -> Vec<i32> {
        let Some(rights) = self.trade_rights() else {
            return Vec::new();
        };
        let mut out = vec![i32::from(rights.exchange[0])];
        out.extend(EXCHANGED.map(|(_, rate)| rate));
        out.push(PILE);
        for preset in &rights.presets[0] {
            out.extend(preset.map_or([0; 3], |preset| {
                [1 + i32::from(preset.is_sale), preset.steps, preset.stock]
            }));
        }
        let is_own = |staple: &&Staple| {
            self.building(staple.landing)
                .is_some_and(|landing| landing.owner == 0)
        };
        let staples: Vec<&Staple> = rights.staples.iter().filter(is_own).collect();
        out.push(staples.len() as i32);
        for staple in staples {
            let second = staple.second.map_or(-1, Ware::id);
            out.extend([staple.landing, second, staple.reserve]);
            out.extend(staple.piles);
        }
        // A tower and the hoardings on the same piece have a share each.
        let mut shares: Vec<Share> = Vec::with_capacity(rights.shares.len());
        for share in rights.shares.iter().map(|share| self.shown_share(share)) {
            if let Some(same) = shares.iter_mut().find(|one| one.id == share.id) {
                same.wood += share.wood;
                same.stone += share.stone;
                same.coins += share.coins;
            } else {
                shares.push(share);
            }
        }
        out.push(shares.len() as i32);
        for share in &shares {
            out.extend([share.id, share.wood, share.stone, share.coins]);
        }
        out
    }
}
