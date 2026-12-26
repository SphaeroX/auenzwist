//! No good ever appears or vanishes: what was won and what was there at the beginning lies in
//! the store, is on somebody's back, was built in or was used up. Counted from outside, without
//! the books that the simulation keeps itself.

#[path = "common/script.rs"]
mod script;

use auenzwist_sim::data::{
    COINS, FOOD, Goods, Kind, LineKind, Reason, START_GOODS, Stall, Troop, WOOD, command,
};
use auenzwist_sim::map::Land;
use auenzwist_sim::{Sim, pack_tile};
use std::collections::BTreeMap;

const STEPS: i32 = 5000;

fn on(size: i32, seed: u32) -> Sim {
    Sim::on(Land::new(size, 2).expect("possible land"), seed, None)
}

fn put(sim: &mut Sim, player: usize, kind: Kind) -> i32 {
    let (x, y) = sim.find_place(player, kind).expect("place");
    sim.add_building(player, kind, x, y, 0, true)
}

/// What one player should have.
struct Ledger {
    player: usize,
    start: Goods,
    won: Goods,
    refunded: Goods,
    /// Load of every worker after the last step.
    loads: BTreeMap<i32, i32>,
}

impl Ledger {
    fn new(sim: &Sim, player: usize) -> Self {
        Self {
            player,
            start: sim.players[player].goods,
            won: [0; 5],
            refunded: [0; 5],
            loads: BTreeMap::new(),
        }
    }

    /// After every step: a new load was just won, the castle gives a little, people pay coins.
    fn watch(&mut self, sim: &Sim, before: &Goods, limit: i32) {
        let mut loads = BTreeMap::new();
        for worker in sim.workers.iter().filter(|w| w.owner == self.player) {
            let had = self.loads.get(&worker.id).copied().unwrap_or(0);
            self.won[worker.good] += (worker.load - had).max(0);
            loads.insert(worker.id, worker.load);
        }
        self.loads = loads;
        if sim.tick % 150 == 0 {
            for good in [WOOD, FOOD] {
                self.won[good] += i32::from(before[good] < limit);
            }
        }
        self.won[COINS] = sim.players[self.player].coins_earned;
    }

    /// Gives a command and writes down the share that must come back.
    fn demolish(&mut self, sim: &mut Sim, id: i32) {
        let building = sim.building(id).expect("building");
        let percent = if building.is_finished() { 50 } else { 100 };
        let share = building.kind.data().cost.map(|cost| cost * percent / 100);
        let queue: Vec<Goods> = building.queue.iter().map(|t| t.data().cost).collect();
        let answer = sim.command(self.player as i32, command::DEMOLISH, id, 0, 0, 0);
        assert_eq!(answer, Reason::Ok);
        for goods in queue.iter().chain([&share]) {
            for (sum, amount) in self.refunded.iter_mut().zip(goods) {
                *sum += amount;
            }
        }
        self.check(sim);
    }

    /// Lays a way before the gate if there is room and wood for it. Every new tile costs one wood.
    fn pave(&self, sim: &mut Sim) -> bool {
        let (x, y) = sim.map.castles[self.player];
        let turn = sim.tick / 250;
        let from = pack_tile((x + 3, y + 9 + turn % 4));
        let to = pack_tile((x + 3 + turn * 7 % 25 - 12, y + 9 + turn * 5 % 17 - 5));
        let before = (sim.players[self.player].goods, sim.stretches.len());
        let way = LineKind::Way.id();
        let answer = sim.command(self.player as i32, command::BUILD_LINE, way, from, to, 0);
        let mut goods = before.0;
        if answer == Reason::Ok {
            assert_eq!(sim.stretches.len(), before.1 + 1);
            goods[WOOD] -= sim.stretches[before.1].tiles.len() as i32;
        }
        assert_eq!(sim.players[self.player].goods, goods);
        self.check(sim);
        answer == Reason::Ok
    }

    /// Tears the oldest own way down.
    fn unpave(&mut self, sim: &mut Sim) {
        let Some(way) = sim.stretches.iter().find(|s| s.owner == self.player) else {
            return;
        };
        let percent = if way.is_finished(sim.tick) { 50 } else { 100 };
        self.refunded[WOOD] += way.tiles.len() as i32 * percent / 100;
        let id = way.id;
        let answer = sim.command(self.player as i32, command::DEMOLISH, id, 0, 0, 0);
        assert_eq!(answer, Reason::Ok);
        self.check(sim);
    }

    fn check(&self, sim: &Sim) {
        let owner = &sim.players[self.player];
        for good in 0..5 {
            let carried: i32 = sim
                .workers
                .iter()
                .filter(|w| w.owner == self.player && w.good == good)
                .map(|w| w.load)
                .sum();
            assert_eq!(
                self.start[good] + self.won[good],
                owner.goods[good] + carried + owner.spent[good] - self.refunded[good],
                "player {}, good {good}, step {}",
                self.player,
                sim.tick
            );
            assert!(owner.goods[good] >= 0);
        }
    }
}

fn limit(sim: &Sim, player: usize) -> i32 {
    let own = sim.buildings.iter();
    own.filter(|b| b.owner == player && b.is_finished())
        .map(|b| b.kind.data().storage)
        .sum()
}

fn step(sim: &mut Sim, ledgers: &mut [Ledger; 2]) {
    let before = [0, 1].map(|player| (sim.players[player].goods, limit(sim, player)));
    sim.tick();
    for (ledger, (goods, limit)) in ledgers.iter_mut().zip(before) {
        ledger.watch(sim, &goods, limit);
        ledger.check(sim);
    }
}

/// Both players build a town, tear down a part, lose buildings and go hungry.
fn keep_books(size: i32) {
    let mut sim = on(size, 5);
    let mut ledgers = [0, 1].map(|player| Ledger::new(&sim, player));
    let mut ways = 0;
    while sim.tick < STEPS {
        for ledger in &mut ledgers {
            if sim.tick % 250 == 240 {
                ways += i32::from(ledger.pave(&mut sim));
            }
            if sim.tick % 600 == 590 {
                ledger.unpave(&mut sim);
            }
        }
        for player in 0..2 {
            // From here on nobody has food any more: people leave, loaded or not.
            if sim.tick < 3000 {
                script::act(&mut sim, player);
            }
        }
        if sim.tick % 700 == 650 {
            for (player, ledger) in ledgers.iter_mut().enumerate() {
                let busy = sim.workers.iter().find(|w| w.owner == player && w.load > 0);
                if let Some(id) = busy.map(|w| w.building)
                    && sim.building(id).is_some()
                {
                    ledger.demolish(&mut sim, id);
                }
            }
        }
        if sim.tick % 900 == 890 {
            for player in 0..2 {
                let lost = sim.workers.iter().find(|w| w.owner == player && w.load > 0);
                if let Some(id) = lost.map(|w| w.building)
                    && let Some(building) = sim.buildings.iter_mut().find(|b| b.id == id)
                {
                    building.hp = 0;
                }
            }
        }
        step(&mut sim, &mut ledgers);
    }
    let bought = sim.players.iter().all(|player| player.spent[WOOD] > 100);
    assert!(bought, "nobody built");
    assert!(ways > 5, "{ways} ways");
    assert!(ledgers.iter().all(|ledger| ledger.refunded[WOOD] > 0));
}

#[test]
fn the_books_balance_on_the_small_land() {
    keep_books(Land::SMALL);
}

#[test]
fn the_books_balance_on_the_large_land() {
    keep_books(Land::LARGE);
}

/// Carriers who wait before a full store, or arrive there after their workplace is gone.
#[test]
fn a_full_store_loses_nothing_when_a_workplace_goes() {
    let mut sim = on(Land::SMALL, 5);
    let places = [0; 3].map(|_| put(&mut sim, 0, Kind::Woodcutter));
    sim.players[0].goods[WOOD] = 199;
    let mut ledgers = [0, 1].map(|player| Ledger::new(&sim, player));
    let mut stopped = false;
    for _ in 0..1500 {
        step(&mut sim, &mut ledgers);
        stopped |= places
            .iter()
            .any(|&id| sim.building(id).expect("place").stall == Stall::StorageFull);
    }
    assert!(stopped);
    // One is torn down, one falls, one gives its men to the army.
    ledgers[0].demolish(&mut sim, places[0]);
    let fallen = sim.buildings.iter_mut().find(|b| b.id == places[1]);
    fallen.expect("place").hp = 0;
    for _ in 0..1000 {
        step(&mut sim, &mut ledgers);
    }
    assert!(sim.workers.iter().all(|w| w.building == places[2]));
}

#[test]
fn men_called_to_arms_before_a_full_store_lose_nothing() {
    let mut sim = on(Land::SMALL, 5);
    for _ in 0..4 {
        put(&mut sim, 0, Kind::Woodcutter);
    }
    let barracks = put(&mut sim, 0, Kind::Barracks);
    sim.players[0].goods = [199, 0, 0, 100, 100];
    let mut ledgers = [0, 1].map(|player| Ledger::new(&sim, player));
    for _ in 0..1500 {
        step(&mut sim, &mut ledgers);
    }
    let men = Troop::Spearman.id();
    let answer = sim.command(0, command::TRAIN, barracks, men, 0, 0);
    assert_eq!(answer, Reason::Ok);
    ledgers[0].check(&sim);
    for _ in 0..500 {
        step(&mut sim, &mut ledgers);
    }
}

#[test]
fn two_buildings_in_one_step_are_paid_once_each() {
    let mut sim = on(Land::SMALL, 5);
    let cost = Kind::House.data().cost;
    let (x, y) = sim.find_place(0, Kind::House).expect("place");
    let build = |sim: &mut Sim, x, y| {
        let house = Kind::House.id();
        sim.command(0, command::BUILD, house, x, y, 0)
    };
    assert_eq!(build(&mut sim, x, y), Reason::Ok);
    // The same click twice, for example over a slow connection.
    assert_eq!(build(&mut sim, x, y), Reason::Blocked);
    assert_eq!(sim.players[0].goods[WOOD], START_GOODS[WOOD] - cost[WOOD]);
    let (x, y) = sim.find_place(0, Kind::House).expect("place");
    assert_eq!(build(&mut sim, x, y), Reason::Ok);
    let left = START_GOODS[WOOD] - 2 * cost[WOOD];
    assert_eq!(sim.players[0].goods[WOOD], left);
    for _ in 0..140 {
        sim.tick();
    }
    assert_eq!(sim.players[0].goods[WOOD], left, "building takes no more");
    assert_eq!(sim.players[0].spent[WOOD], 2 * cost[WOOD]);
}
