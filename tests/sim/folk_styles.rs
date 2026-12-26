//! What dairy, well and green change for every way of playing: the players of `land_balance.rs`
//! with and without them, on the same seeds. Only measures, checks nothing:
//! `PACING_SEEDS=2000-2120 cargo test --release --test folk_styles -- --ignored --nocapture`

use auenzwist_sim::Sim;
use auenzwist_sim::data::{COINS, Difficulty, FOOD, IRON, Kind, MINUTE, Order, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::UNIT;

/// Squads before an attack.
const ARMY: usize = 5;
/// Longer than any sensible match.
const LIMIT: i32 = 90 * MINUTE;

/// A calm player: a sound economy first, then an army, one decision every four seconds.
#[derive(Clone, Copy)]
struct Builder {
    /// A beginner does not discover iron and knights.
    knights: bool,
    /// Fills up squads at home before they march again.
    refills: bool,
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
        if self.refills {
            self.refill(sim);
        }
        self.lead(sim);
    }

    /// Squads that are full, busy or away refuse by themselves.
    fn refill(&self, sim: &mut Sim) {
        let own = sim.squads.iter();
        let own = own.filter(|squad| squad.owner == 0 && squad.refill.is_none());
        for id in own.map(|squad| squad.id).collect::<Vec<i32>>() {
            sim.command(0, command::REFILL, id, 0, 0, 0);
        }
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
        let troop = if self.knights && goods[IRON] >= 40 && goods[COINS] >= 40 && goods[FOOD] > 50 {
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

/// `PACING_SEEDS=2000-2120` chooses the seeds, `PACING_ONLY=Hard` one level.
#[test]
#[ignore = "long balance report"]
fn styles() {
    let range = std::env::var("PACING_SEEDS").unwrap_or_else(|_| "100-130".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse().expect("from")..to.parse().expect("to");
    let only = std::env::var("PACING_ONLY").unwrap_or_default();
    let styles = [
        ("builder", true, false),
        ("refilling", true, true),
        ("beginner", false, false),
    ];
    for difficulty in [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard] {
        if !only.is_empty() && only != format!("{difficulty:?}") {
            continue;
        }
        for (name, knights, refills) in styles {
            for cares in [false, true] {
                let builder = Builder {
                    knights,
                    refills,
                    cares,
                };
                let (won, minutes) = play_all(seeds.clone(), difficulty, &builder);
                let care = if cares { "with" } else { "without" };
                println!(
                    "{difficulty:?} {name} {care} care: {won} of {} won, median {minutes} min",
                    seeds.len()
                );
            }
        }
    }
}
