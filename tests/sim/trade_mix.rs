//! Ways of playing that `trade_styles.rs` leaves out: care for the people together with the
//! market, and bread only once the town stands. Only measures, checks nothing:
//! `PACING_SEEDS=5000-5120 cargo test --release --test trade_mix -- --ignored --nocapture`
//! `MIXES=care,bread` and `LEVELS=Hard` choose.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, MINUTE, command};
use auenzwist_sim::map::Land;
use builder::{Builder, STYLES};

const LIMIT: i32 = 90 * MINUTE;
const CARE: &[Kind] = &[Kind::Well, Kind::Dairy, Kind::Green];
const BREAD: &[Kind] = &[Kind::GrainField, Kind::Mill, Kind::Bakery];
const DAIRY: &[Kind] = &[Kind::Dairy, Kind::Dairy, Kind::Dairy];

struct Mix {
    name: &'static str,
    has_market: bool,
    /// Built out of what is left over, one after the other.
    extras: &'static [Kind],
    /// Houses that stand before the first of them.
    houses: usize,
}

const fn mix(name: &'static str, has_market: bool, extras: &'static [Kind], houses: usize) -> Mix {
    Mix {
        name,
        has_market,
        extras,
        houses,
    }
}

const MIXES: [Mix; 7] = [
    mix("plain", false, &[], 0),
    mix("market", true, &[], 0),
    mix("care", false, CARE, 0),
    mix("care+market", true, CARE, 0),
    mix("bread", false, BREAD, 5),
    mix("bread+market", true, BREAD, 5),
    mix("dairies", false, DAIRY, 5),
];

fn count(sim: &Sim, kind: Kind) -> usize {
    let own = sim.buildings.iter().filter(|b| b.owner == 0);
    own.filter(|b| b.kind == kind).count()
}

/// The plan of `common/builder.rs` without chains.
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

fn next_of(sim: &Sim, plan: &[Kind]) -> Option<Kind> {
    let mut next = plan.iter().enumerate().filter(|(at, kind)| {
        let wanted = plan[..=*at].iter().filter(|one| one == kind).count();
        count(sim, **kind) < wanted
    });
    next.next().map(|(_, kind)| *kind)
}

/// Out of what is left over, as in `folk_styles.rs`: nothing of the plan has to wait for it.
fn add_extra(sim: &mut Sim, mix: &Mix) {
    let is_ready = count(sim, Kind::Barracks) > 0
        && count(sim, Kind::Tavern) > 0
        && count(sim, Kind::House) >= mix.houses;
    let Some(kind) = next_of(sim, mix.extras).filter(|_| is_ready) else {
        return;
    };
    let planned = next_of(sim, &PLAN).unwrap_or(Kind::House).data().cost;
    let cost = kind.data().cost.into_iter().zip(planned);
    let goods = &sim.players[0].goods;
    if goods
        .iter()
        .zip(cost)
        .any(|(have, (one, other))| *have < one + other)
    {
        return;
    }
    if let Some((x, y)) = sim.find_place(0, kind) {
        sim.command(0, command::BUILD, kind.id(), x, y, 0);
    }
}

fn play(seed: u32, level: Difficulty, builder: Builder, mix: &Mix) -> (Option<usize>, i32) {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(level));
    while sim.winner.is_none() && sim.tick < LIMIT {
        if sim.tick % 40 == 0 {
            add_extra(&mut sim, mix);
        }
        builder.think(&mut sim);
        sim.tick();
        sim.events.clear();
    }
    (sim.winner, sim.tick / MINUTE)
}

#[test]
#[ignore = "report"]
fn mixes() {
    let chosen = |name: &str, one: &str| {
        std::env::var(name).map_or(true, |all| all.split(',').any(|part| part == one))
    };
    let range = std::env::var("PACING_SEEDS").unwrap_or_else(|_| "5000-5024".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds: std::ops::Range<u32> = from.parse().expect("from")..to.parse().expect("to");
    for level in [Difficulty::Medium, Difficulty::Hard] {
        for mix in &MIXES {
            if !chosen("LEVELS", &format!("{level:?}")) || !chosen("MIXES", mix.name) {
                continue;
            }
            let mut parts = Vec::new();
            let mut sum = 0;
            for (knights, refills) in [(true, false), (true, true), (false, false)] {
                let builder = Builder {
                    knights,
                    refills,
                    peace: false,
                    style: STYLES[usize::from(mix.has_market)],
                };
                let results: Vec<_> = std::thread::scope(|scope| {
                    let runs: Vec<_> = seeds
                        .clone()
                        .map(|seed| scope.spawn(move || play(seed, level, builder, mix)))
                        .collect();
                    let results = runs.into_iter().map(|run| run.join());
                    results.map(|result| result.expect("match")).collect()
                });
                let won = results.iter().filter(|(winner, _)| *winner == Some(0));
                let won = won.count();
                let mut minutes: Vec<i32> = results.iter().map(|(_, minutes)| *minutes).collect();
                minutes.sort_unstable();
                sum += won;
                parts.push(format!("{won} ({} min)", minutes[minutes.len() / 2]));
            }
            let percent = sum * 100 / (3 * seeds.len());
            println!(
                "{level:?} {}: builder, refilling, beginner {} = {percent} %",
                mix.name,
                parts.join(", ")
            );
        }
    }
}
