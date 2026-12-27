//! A calm player as in `land_balance.rs`, who knows chains, market and rafts in addition.
#![allow(dead_code, reason = "not every test file uses every helper")]

use auenzwist_sim::Sim;
use auenzwist_sim::data::{COINS, FOOD, IRON, Kind, Order, Reason, Troop, Ware, command};
use auenzwist_sim::math::UNIT;

/// Squads before an attack.
const ARMY: usize = 5;

/// One decision every four seconds: a sound economy first, then an army.
#[derive(Clone, Copy)]
pub struct Builder {
    /// A beginner does not discover iron and knights.
    pub knights: bool,
    /// Fills up squads at home before they march again.
    pub refills: bool,
    /// Trains, but never marches.
    pub peace: bool,
    pub style: Style,
}

/// What a player builds besides houses, food and raw material.
#[derive(Clone, Copy, Debug, Default)]
pub struct Style {
    pub name: &'static str,
    pub market: bool,
    pub smithy: bool,
    pub cloth: bool,
    pub bread: bool,
    pub landing: bool,
}

const NONE: Style = Style {
    name: "plain",
    market: false,
    smithy: false,
    cloth: false,
    bread: false,
    landing: false,
};

pub const STYLES: [Style; 6] = [
    NONE,
    Style {
        name: "market",
        market: true,
        ..NONE
    },
    Style {
        name: "smithy",
        market: true,
        smithy: true,
        ..NONE
    },
    Style {
        name: "cloth",
        market: true,
        cloth: true,
        landing: true,
        ..NONE
    },
    Style {
        name: "bread",
        bread: true,
        ..NONE
    },
    Style {
        name: "all",
        market: true,
        smithy: true,
        cloth: true,
        bread: true,
        landing: true,
    },
];

const PLAN: [Kind; 24] = [
    Kind::Woodcutter,
    Kind::Fisher,
    Kind::Garden,
    Kind::House,
    Kind::Woodcutter,
    Kind::Quarry,
    Kind::House,
    Kind::Garden,
    Kind::Barracks,
    Kind::House,
    Kind::Tavern,
    Kind::Tower,
    Kind::Fisher,
    Kind::House,
    Kind::IronMine,
    Kind::Garden,
    Kind::House,
    Kind::Storehouse,
    Kind::House,
    Kind::Garden,
    Kind::Tower,
    Kind::House,
    Kind::Woodcutter,
    Kind::House,
];

impl Style {
    /// The common plan, with the chains once the first storehouse and two more houses stand.
    fn plan(&self) -> Vec<Kind> {
        let mut plan = PLAN.to_vec();
        let mut more = Vec::new();
        if self.market {
            more.extend([Kind::Quarry, Kind::Market]);
        }
        if self.smithy {
            more.push(Kind::Smithy);
        }
        if self.cloth {
            more.extend([Kind::FlaxField, Kind::Weaver]);
        }
        if self.landing {
            more.push(Kind::Landing);
        }
        if self.bread {
            more.extend([Kind::GrainField, Kind::Mill, Kind::Bakery]);
            // Bread replaces the last garden.
            let garden = plan.iter().rposition(|kind| *kind == Kind::Garden);
            plan.remove(garden.expect("garden"));
        }
        let store = plan.iter().position(|kind| *kind == Kind::Storehouse);
        let at = store.expect("storehouse") + 2;
        plan.splice(at..at, more);
        plan
    }
}

impl Builder {
    pub fn think(&self, sim: &mut Sim) {
        if sim.tick % 40 != 0 {
            return;
        }
        self.build(sim);
        self.train(sim);
        if self.refills {
            refill(sim);
        }
        self.trade(sim);
        if !self.peace {
            lead(sim);
        }
    }

    /// Next building of the plan, afterwards the town grows with its people.
    fn build(&self, sim: &mut Sim) {
        let plan = self.style.plan();
        let missing = plan.iter().enumerate().filter(|(at, kind)| {
            let needed = plan[..=*at].iter().filter(|other| other == kind).count();
            count(sim, **kind) < needed
        });
        let mut wanted: Vec<Kind> = missing.map(|(_, kind)| *kind).collect();
        let residents = sim.players[0].residents as usize;
        let food_places = count(sim, Kind::Fisher) + count(sim, Kind::Garden);
        if food_places * 18 < residents && count(sim, Kind::Bakery) == 0 {
            wanted.push(Kind::Garden);
        }
        if 14 + 8 * count(sim, Kind::House) < residents + 4 {
            wanted.push(Kind::House);
        }
        for kind in wanted {
            let goods = &sim.players[0].goods;
            let mut both = goods.iter().zip(&kind.data().cost);
            if both.any(|(have, need)| have < need) {
                return;
            }
            if let Some((x, y)) = sim.find_place(0, kind) {
                sim.command(0, command::BUILD, kind.id(), x, y, 0);
                return;
            }
        }
    }

    fn train(&self, sim: &mut Sim) {
        let own = |b: &&auenzwist_sim::Building| b.owner == 0 && b.is_finished();
        let mut barracks = sim.buildings.iter().filter(own);
        let barracks = barracks.find(|b| b.kind == Kind::Barracks);
        let Some((id, 0)) = barracks.map(|b| (b.id, b.queue.len())) else {
            return;
        };
        let count = sim.squads.iter().filter(|squad| squad.owner == 0).count();
        let goods = sim.players[0].goods;
        let troop = if self.knights && goods[IRON] >= 40 && goods[COINS] >= 40 && goods[FOOD] > 50 {
            Troop::FootKnight
        } else if count % 3 == 2 {
            Troop::Archer
        } else {
            Troop::Spearman
        };
        sim.command(0, command::TRAIN, id, troop.id(), 0, 0);
    }

    /// Four tools first, then arms. Sells what is left over and buys iron for the coins.
    fn trade(&self, sim: &mut Sim) {
        let tools = sim.stock(0, Ware::Tools);
        let smiths = sim.buildings.iter().filter(|b| b.owner == 0);
        let smiths = smiths.filter(|b| b.kind == Kind::Smithy);
        let smiths: Vec<(i32, bool)> = smiths.map(|b| (b.id, b.makes_arms)).collect();
        for (id, makes_arms) in smiths {
            let wants_arms = if makes_arms { tools > 1 } else { tools >= 4 };
            if wants_arms != makes_arms {
                sim.command(0, command::MAKE, id, i32::from(wants_arms), 0, 0);
            }
        }
        if !self.style.market {
            return;
        }
        let by_raft = count(sim, Kind::Landing) > 0;
        for (ware, keep) in [
            (Ware::Wood, 120),
            (Ware::Stone, 110),
            (Ware::Food, 170),
            (Ware::Cloth, 0),
        ] {
            let is_shipped = ware == Ware::Cloth && by_raft;
            let price = sim.trade.prices[ware as usize];
            if !is_shipped && sim.stock(0, ware) >= keep + 10 && price > -6 {
                sim.command(0, command::SELL, ware.id(), 1, 0, 0);
            }
        }
        let goods = sim.players[0].goods;
        let price = sim.trade.prices[Ware::Iron as usize];
        if self.knights && goods[IRON] < 90 && goods[COINS] >= 90 && price < 6 {
            let answer = sim.command(0, command::BUY, Ware::Iron.id(), 1, 0, 0);
            debug_assert!(answer == Reason::Ok || answer == Reason::NeedsMarket);
        }
    }
}

/// Squads that are full, busy or away refuse by themselves.
fn refill(sim: &mut Sim) {
    let own = sim.squads.iter();
    let own = own.filter(|squad| squad.owner == 0 && squad.refill.is_none());
    for id in own.map(|squad| squad.id).collect::<Vec<i32>>() {
        sim.command(0, command::REFILL, id, 0, 0, 0);
    }
}

fn lead(sim: &mut Sim) {
    let ready: Vec<i32> = sim
        .squads
        .iter()
        .filter(|squad| squad.owner == 0 && squad.order == Order::Idle && squad.morale > 60)
        .filter(|squad| squad.refill.is_none())
        .map(|squad| squad.id)
        .collect();
    let home = sim.castle(0).expect("castle").center();
    let intruder = sim
        .squads
        .iter()
        .filter(|squad| squad.owner == 1 && squad.anchor.within(home, 16 * UNIT))
        .min_by_key(|squad| squad.anchor.dist2(home))
        .map(|squad| squad.id);
    if let Some(intruder) = intruder {
        for id in ready {
            sim.command(0, command::ATTACK_SQUAD, id, intruder, 0, 0);
        }
        return;
    }
    let Some(castle) = sim.castle(1).map(|castle| castle.id) else {
        return;
    };
    if ready.len() >= ARMY {
        for id in ready {
            sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
        }
    }
}

fn count(sim: &Sim, kind: Kind) -> usize {
    let own = sim.buildings.iter().filter(|b| b.owner == 0);
    own.filter(|b| b.kind == kind).count()
}
