//! No ware ever appears or vanishes. Counted from outside over long random matches: what was
//! made of something else must fit the recipes, everything bought, sold and shipped the orders.

#[path = "common/script.rs"]
mod script;
#[path = "common/town.rs"]
mod town;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{COINS, Kind, Reason, Ware, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::rng::Rng;
use auenzwist_sim::trade::Stores;
use std::collections::BTreeSet;
use town::put;

const CHAINS: [Kind; 9] = [
    Kind::Market,
    Kind::GrainField,
    Kind::Mill,
    Kind::Bakery,
    Kind::FlaxField,
    Kind::Weaver,
    Kind::Smithy,
    Kind::Landing,
    Kind::IronMine,
];
/// From grain to arms.
const WARES: std::ops::Range<usize> = 5..11;

struct Books {
    bought: [i32; 12],
    sold: [i32; 12],
    shipped: [i32; 12],
    rafts: BTreeSet<i32>,
    start: [i32; 12],
}

fn input(kind: Kind) -> Option<Ware> {
    match kind {
        Kind::Mill => Some(Ware::Grain),
        Kind::Bakery => Some(Ware::Flour),
        Kind::Weaver => Some(Ware::Flax),
        Kind::Smithy => Some(Ware::Iron),
        _ => None,
    }
}

/// In the store, on somebody's back or in a workshop.
fn present(sim: &Sim, player: usize, ware: Ware) -> i32 {
    let carried = sim.workers.iter().filter(|w| w.owner == player);
    let carried: i32 = carried.filter(|w| w.cargo() == ware).map(|w| w.load).sum();
    let own = sim.buildings.iter().filter(|b| b.owner == player);
    let inside: i32 = own
        .map(|b| {
            let supply = i32::from(input(b.kind) == Some(ware)) * b.supply;
            let ready = b.recipe().is_some_and(|r| r.output == ware);
            supply + i32::from(ready) * b.ready
        })
        .sum();
    sim.stock(player, ware) + carried + inside
}

impl Books {
    fn new(sim: &Sim, player: usize) -> Self {
        Self {
            bought: [0; 12],
            sold: [0; 12],
            shipped: [0; 12],
            rafts: BTreeSet::new(),
            start: std::array::from_fn(|ware| present(sim, player, Ware::ALL[ware])),
        }
    }

    fn check(&mut self, sim: &Sim, player: usize) {
        for raft in sim.trade.rafts.iter().filter(|raft| raft.owner == player) {
            if self.rafts.insert(raft.id) {
                self.shipped[raft.ware as usize] += raft.amount;
            }
        }
        let stores = &sim.trade.stores[player];
        for ware in WARES {
            let out = stores.used[ware]
                + self.sold[ware]
                + self.shipped[ware]
                + stores.given[ware]
                + stores.lost[ware];
            assert_eq!(
                self.start[ware] + stores.made[ware] + self.bought[ware],
                present(sim, player, Ware::ALL[ware]) + out,
                "player {player}, {:?}, step {}",
                Ware::ALL[ware],
                sim.tick
            );
            assert!(stores.wares[ware - 5] >= 0);
        }
        // The recipes: 1 flour of 1 grain, 6 bread of 1 flour, 1 cloth of 2 flax, 1 piece of
        // 1 iron.
        let (made, used) = (&stores.made, &stores.used);
        assert_eq!(made[6], used[5]);
        assert_eq!(made[11], 6 * used[6]);
        assert_eq!(2 * made[8], used[7]);
        assert_eq!(made[9] + made[10], used[2]);
        let owner = &sim.players[player];
        for good in 0..5 {
            assert!(owner.goods[good] >= 0);
        }
        let table = owner.larder.iter().sum::<i32>() + stores.bread;
        assert!(stores.bread >= 0 && table <= owner.goods[3].max(0));
    }
}

fn play(size: i32, seed: u32) -> [Stores; 2] {
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, None);
    let mut rng = Rng::new(u64::from(seed));
    for player in 0..2 {
        for kind in CHAINS {
            put(&mut sim, player, kind);
        }
        for _ in 0..4 {
            put(&mut sim, player, Kind::House);
        }
        sim.players[player].residents = 40;
        sim.players[player].goods = [150, 150, 100, 150, 300];
    }
    let mut books = [0, 1].map(|player| Books::new(&sim, player));
    for _ in 0..8000 {
        for (player, books) in books.iter_mut().enumerate() {
            script::act(&mut sim, player);
            accidents(&mut sim, player, &mut rng, books);
            books.check(&sim, player);
        }
        sim.tick();
        sim.events.clear();
        for (player, books) in books.iter_mut().enumerate() {
            books.check(&sim, player);
        }
    }
    let saved = sim.save();
    assert_eq!(Sim::load(&saved).expect("load").save(), saved);
    sim.trade.stores
}

/// Trade, demolition, destruction, other work and want of people, all by chance.
fn accidents(sim: &mut Sim, player: usize, rng: &mut Rng, books: &mut Books) {
    let side = player as i32;
    if rng.range(0, 39) == 0 {
        let (ware, lots) = (rng.range(0, 11), rng.range(1, 3));
        let is_buying = rng.range(0, 1) == 0;
        let kind = if is_buying {
            command::BUY
        } else {
            command::SELL
        };
        if sim.command(side, kind, ware, lots, 0, 0) == Reason::Ok {
            let book = if is_buying {
                &mut books.bought
            } else {
                &mut books.sold
            };
            book[ware as usize] += 10 * lots;
        }
    }
    let of = |sim: &Sim, kind: Kind| {
        let mut own = sim.buildings.iter().filter(|b| b.owner == player);
        own.find(|b| b.kind == kind).map(|b| b.id)
    };
    if rng.range(0, 199) == 0 {
        if let Some(id) = of(sim, Kind::Smithy) {
            sim.command(side, command::MAKE, id, rng.range(0, 1), 0, 0);
        }
        if let Some(id) = of(sim, Kind::Landing) {
            let ware = rng.range(-1, 10);
            sim.command(side, command::CARGO, id, ware, rng.range(0, 50), 0);
        }
    }
    if rng.range(0, 299) == 0 {
        let kind = CHAINS[rng.range(0, 8) as usize];
        if let Some(id) = of(sim, kind) {
            if rng.range(0, 1) == 0 {
                sim.command(side, command::DEMOLISH, id, 0, 0, 0);
            } else if let Some(building) = sim.buildings.iter_mut().find(|b| b.id == id) {
                building.hp = 0;
            }
        }
        if let Some((x, y)) = sim.find_place(player, kind) {
            sim.add_building(player, kind, x, y, 0, true);
        }
    }
    if rng.range(0, 999) == 0 {
        sim.players[player].residents = rng.range(20, 60);
    }
    sim.players[player].goods[COINS] = sim.players[player].goods[COINS].max(50);
}

#[test]
fn every_ware_is_accounted_for_in_long_random_matches() {
    let stores: Vec<[Stores; 2]> = std::thread::scope(|scope| {
        let runs: Vec<_> = [(128, 1), (128, 2), (128, 3), (128, 4), (256, 5), (256, 6)]
            .into_iter()
            .map(|(size, seed)| scope.spawn(move || play(size, seed)))
            .collect();
        runs.into_iter()
            .map(|run| run.join().expect("run"))
            .collect()
    });
    // The runs were busy enough to prove something.
    let sum = |of: &dyn Fn(&Stores) -> i32| -> i32 { stores.iter().flatten().map(of).sum() };
    for ware in [5, 6, 7, 8, 11] {
        assert!(sum(&|s| s.made[ware]) > 100, "{ware}");
    }
    assert!(sum(&|s| s.made[9]) > 20 && sum(&|s| s.made[10]) > 20);
    assert!(sum(&|s| s.lost.iter().sum()) > 10);
    assert!(sum(&|s| s.shipped.iter().sum()) > 100);
}
