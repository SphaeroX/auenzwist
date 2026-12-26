//! Is it worth while to care for the people? The calm player of `land_balance.rs`, who knows
//! dairy, well and green in addition, against the one who does not.
//! All numbers: `cargo test --release --test folk_balance -- --ignored --nocapture`

use auenzwist_sim::Sim;
use auenzwist_sim::data::{
    COINS, Difficulty, Dish, FOOD, IRON, Kind, MINUTE, Order, Troop, command,
};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::UNIT;

/// Longer than any sensible match.
const LIMIT: i32 = 90 * MINUTE;

/// A calm player: a sound economy first, then an army, one decision every four seconds.
struct Builder {
    army: usize,
    /// Builds dairy, well and green once tavern and barracks stand.
    cares: bool,
}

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

impl Builder {
    fn think(&self, sim: &mut Sim) {
        if sim.tick % 40 != 0 {
            return;
        }
        self.build(sim);
        self.train(sim);
        self.lead(sim);
    }

    /// Next building of the plan, afterwards the town grows with its people.
    fn build(&self, sim: &mut Sim) {
        let missing = PLAN.iter().enumerate().filter(|(at, kind)| {
            let needed = PLAN[..=*at].iter().filter(|other| other == kind).count();
            count(sim, **kind) < needed
        });
        let mut wanted: Vec<Kind> = missing.map(|(_, kind)| *kind).collect();
        let residents = sim.players[0].residents as usize;
        let food_places = count(sim, Kind::Fisher) + count(sim, Kind::Garden);
        if food_places * 18 < residents {
            wanted.push(Kind::Garden);
        }
        if 14 + 8 * count(sim, Kind::House) < residents + 4 {
            wanted.push(Kind::House);
        }
        if self.cares {
            // Out of what is left over: no house has to wait for a well.
            let next = wanted.first().map_or([0; 5], |kind| kind.data().cost);
            if let Some(kind) = extras(sim) {
                let mut both = kind.data().cost;
                both.iter_mut()
                    .zip(next)
                    .for_each(|(cost, more)| *cost += more);
                if affordable(sim, &both) {
                    wanted = vec![kind];
                }
            }
        }
        for kind in wanted {
            if !affordable(sim, &kind.data().cost) {
                return;
            }
            if let Some((x, y)) = sim.find_place(0, kind) {
                sim.command(0, command::BUILD, kind.id(), x, y, 0);
                return;
            }
        }
    }

    fn train(&self, sim: &mut Sim) {
        let barracks = sim
            .buildings
            .iter()
            .find(|b| b.owner == 0 && b.kind == Kind::Barracks && b.is_finished())
            .map(|building| (building.id, building.queue.len()));
        let Some((id, 0)) = barracks else {
            return;
        };
        let count = sim.squads.iter().filter(|squad| squad.owner == 0).count();
        let goods = sim.players[0].goods;
        let troop = if goods[IRON] >= 40 && goods[COINS] >= 40 && goods[FOOD] > 50 {
            Troop::FootKnight
        } else if count % 3 == 2 {
            Troop::Archer
        } else {
            Troop::Spearman
        };
        sim.command(0, command::TRAIN, id, troop.id(), 0, 0);
    }

    fn lead(&self, sim: &mut Sim) {
        let ready: Vec<i32> = sim
            .squads
            .iter()
            .filter(|squad| squad.owner == 0 && squad.order == Order::Idle && squad.morale > 60)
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
        if ready.len() >= self.army {
            for id in ready {
                sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
            }
        }
    }
}

/// What the people would like besides, one after the other.
fn extras(sim: &Sim) -> Option<Kind> {
    let has = |kind| count(sim, kind) > 0;
    if !has(Kind::Barracks) || !has(Kind::Tavern) {
        return None;
    }
    [Kind::Well, Kind::Dairy, Kind::Green]
        .into_iter()
        .find(|&kind| !has(kind))
}

fn count(sim: &Sim, kind: Kind) -> usize {
    sim.buildings
        .iter()
        .filter(|building| building.owner == 0 && building.kind == kind)
        .count()
}

fn affordable(sim: &Sim, cost: &[i32; 5]) -> bool {
    let goods = &sim.players[0].goods;
    goods.iter().zip(cost).all(|(have, need)| have >= need)
}

/// Winner and length in minutes.
fn play(seed: u32, difficulty: Difficulty, builder: &Builder) -> (Option<usize>, i32) {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(difficulty));
    while sim.winner.is_none() && sim.tick < LIMIT {
        builder.think(&mut sim);
        sim.tick();
        sim.events.clear();
    }
    (sim.winner, sim.tick / MINUTE)
}

const PLAIN: Builder = Builder {
    army: 5,
    cares: false,
};
const CARING: Builder = Builder {
    cares: true,
    ..PLAIN
};

/// Victories and the median length.
fn play_all(
    seeds: std::ops::Range<u32>,
    difficulty: Difficulty,
    builder: &Builder,
) -> (usize, i32) {
    let results: Vec<_> = std::thread::scope(|scope| {
        let matches: Vec<_> = seeds
            .map(|seed| scope.spawn(move || play(seed, difficulty, builder)))
            .collect();
        let results = matches.into_iter().map(|result| result.join());
        results.map(|result| result.expect("match")).collect()
    });
    let won = results.iter().filter(|(winner, _)| *winner == Some(0));
    let mut minutes: Vec<i32> = results.iter().map(|(_, minutes)| *minutes).collect();
    minutes.sort_unstable();
    (won.count(), minutes[minutes.len() / 2])
}

/// `PACING_SEEDS=2000-2120` chooses the seeds.
#[test]
#[ignore = "long balance report"]
fn caring() {
    let range = std::env::var("PACING_SEEDS").unwrap_or_else(|_| "100-130".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse().expect("from")..to.parse().expect("to");
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        for (name, builder) in [("plain", &PLAIN), ("caring", &CARING)] {
            let (won, minutes) = play_all(seeds.clone(), difficulty, builder);
            println!(
                "{difficulty:?} {name}: {won} of {} won, median {minutes} min",
                seeds.len()
            );
        }
    }
}

/// The new buildings must not be a trap for the player who likes them.
#[test]
fn a_player_who_cares_for_his_people_usually_beats_the_medium_computer() {
    let (won, _) = play_all(300..324, Difficulty::Medium, &CARING);
    println!("{won} of 24 won");
    assert!(won >= 15, "{won} of 24 won");
}

/// On the highest level the town of the computer grows large enough for cheese.
#[test]
fn the_computer_makes_cheese() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let makes_cheese = |seed: u32| {
        let mut sim = Sim::on(land, seed, Some(Difficulty::Hard));
        while sim.winner.is_none() && sim.tick < LIMIT {
            PLAIN.think(&mut sim);
            sim.tick();
            sim.events.clear();
            if sim.players[1].larder[Dish::Cheese as usize] > 0 {
                return true;
            }
        }
        false
    };
    let found = std::thread::scope(|scope| {
        let towns: Vec<_> = (300..312)
            .map(|seed| scope.spawn(move || makes_cheese(seed)))
            .collect();
        let results = towns.into_iter().map(|town| town.join().expect("match"));
        results.filter(|&is_there| is_there).count()
    });
    println!("{found} of 12");
    assert!(found >= 4, "{found} of 12");
}
