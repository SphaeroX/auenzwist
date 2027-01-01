//! The three ways of research against each other, and every advance on its own, as the computer
//! uses them. `docs/research/Task_18-research.md`, section 11, points 1 and 2. Results:
//! `docs/demo.md`, "Forschungswege im Vergleich".
//! `cargo test --release --test research_ways -- --ignored --nocapture ways_report`, the same with
//! `gifts_report`, where `RESEARCH_GIFTS=K2,K3a` picks a few. `RESEARCH_SEEDS=1810000-1810010`
//! chooses the lands, `RESEARCH_LEVELS=medium,hard` the levels. Every match prints a line of its
//! own, so that parts of a series can be put together.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{DECAY_FROM, Difficulty, Kind, MINUTE, SECOND};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::research::Advance::{self, *};
use std::ops::Range;
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};

/// The decay ends every match before.
const LIMIT: i32 = 90 * MINUTE;
const THREADS: usize = 6;
/// When an advance is given away.
const GIFT: i32 = 10 * MINUTE;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Path {
    Trade,
    Fortress,
    War,
}

const PATHS: [Path; 3] = [Path::Trade, Path::Fortress, Path::War];

impl Path {
    /// What the computer can use of a way, smithcraft always first. In trade every house takes
    /// the choice that it takes by itself.
    fn studies(self, house: House) -> &'static [Advance] {
        let is_escorted = matches!(house, House::Garbenau | House::Quendelstein);
        match self {
            Self::Trade if is_escorted => &[
                Smithcraft,
                MarketOrder,
                Staple,
                EscortRight,
                Exchange,
                MarketDay,
            ],
            Self::Trade => &[
                Smithcraft,
                MarketOrder,
                Staple,
                TollRight,
                Exchange,
                HiredTroops,
            ],
            Self::Fortress => &[Smithcraft, MasonsLodge, Portcullis, Moat],
            Self::War => &[Smithcraft, MarchOrder, LanceCharge, FieldCamp],
        }
    }
}

fn begin(seed: u32, level: Difficulty, houses: Houses) -> Sim {
    let lineup = Lineup {
        difficulty: Some(level),
        rival: Some(level),
        houses: Some(houses),
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    Sim::with_research(land, seed, lineup)
}

/// Every pair of houses, once in each seat.
fn pairs() -> Vec<Houses> {
    let all = House::ALL.iter();
    let pairs = all.flat_map(|&own| House::ALL.iter().map(move |&foe| Houses::new(own, foe)));
    pairs.flatten().collect()
}

fn to_the_end(sim: &mut Sim) {
    while sim.winner.is_none() && sim.tick < LIMIT {
        sim.tick();
        sim.events.clear();
    }
}

/// Results in the order of the jobs.
fn on_all<J: Sync, T: Send>(jobs: &[J], work: impl Fn(&J) -> T + Sync) -> Vec<T> {
    let next = AtomicUsize::new(0);
    let results = Mutex::new(Vec::new());
    std::thread::scope(|scope| {
        for _ in 0..THREADS {
            scope.spawn(|| {
                loop {
                    let at = next.fetch_add(1, Ordering::Relaxed);
                    let Some(job) = jobs.get(at) else {
                        return;
                    };
                    let result = work(job);
                    results.lock().expect("no panic").push((at, result));
                }
            });
        }
    });
    let mut results = results.into_inner().expect("no panic");
    results.sort_by_key(|(at, _)| *at);
    results.into_iter().map(|(_, result)| result).collect()
}

fn clock(tick: i32) -> String {
    format!("{}:{:02}", tick / MINUTE, tick % MINUTE / SECOND)
}

fn median(mut values: Vec<i32>) -> i32 {
    values.sort_unstable();
    values.get(values.len() / 2).copied().unwrap_or(0)
}

// ---- Way against way ----

struct Duel {
    level: Difficulty,
    seed: u32,
    houses: Houses,
    paths: [Path; 2],
}

struct End {
    winner: usize,
    tick: i32,
    /// When each side knew its advances, in their order.
    known: [Vec<i32>; 2],
}

fn play(duel: &Duel) -> End {
    let mut sim = begin(duel.seed, duel.level, duel.houses);
    let studies = [0, 1].map(|side| duel.paths[side].studies(duel.houses.of(side)));
    sim.trials = studies.map(Some);
    let mut known = [Vec::new(), Vec::new()];
    while sim.winner.is_none() && sim.tick < LIMIT {
        sim.tick();
        sim.events.clear();
        for side in 0..2 {
            let next = studies[side].get(known[side].len());
            if next.is_some_and(|&advance| sim.has(side, advance)) {
                known[side].push(sim.tick);
            }
        }
    }
    End {
        winner: sim.winner.expect("the decay ends a match"),
        tick: sim.tick,
        known,
    }
}

/// Every pair of ways with every pair of houses, both ways in both seats.
fn duels(seeds: Range<u32>, level: Difficulty) -> Vec<Duel> {
    let mut duels = Vec::new();
    for seed in seeds {
        for houses in pairs() {
            for own in PATHS {
                for foe in PATHS.into_iter().filter(|&foe| foe != own) {
                    duels.push(Duel {
                        level,
                        seed,
                        houses,
                        paths: [own, foe],
                    });
                }
            }
        }
    }
    duels
}

/// Matches won and played by a way.
fn score(path: Path, duels: &[Duel], ends: &[End]) -> (usize, usize) {
    let all = duels.iter().zip(ends);
    let played = all.filter(|(duel, _)| duel.paths.contains(&path));
    let won = played
        .clone()
        .filter(|(duel, end)| duel.paths[end.winner] == path);
    (won.count(), played.count())
}

#[test]
fn whoever_is_given_a_way_studies_it_and_nothing_else() {
    for path in PATHS {
        let house = House::Garbenau;
        let houses = Houses::new(House::Sturmhut, house).expect("two houses");
        let mut sim = begin(1_810_900, Difficulty::Medium, houses);
        sim.trials[1] = Some(path.studies(house));
        to_the_end(&mut sim);
        let known = Advance::ALL.iter().filter(|&&advance| sim.has(1, advance));
        let known: Vec<Advance> = known.copied().collect();
        println!("{path:?}: {known:?}");
        assert!(known.len() > 1, "{path:?}: {known:?}");
        let studies = path.studies(house);
        assert!(known.iter().all(|advance| studies.contains(advance)));
    }
}

/// Only measurements set it, and it is no part of a match.
#[test]
fn a_given_way_is_not_saved() {
    let mut sim = begin(1_810_901, Difficulty::Hard, pairs()[0]);
    let plain = sim.save();
    sim.trials = [Some(Path::War.studies(House::Garbenau)); 2];
    assert_eq!(sim.save(), plain);
    assert_eq!(Sim::load(&plain).expect("sound").trials, [None; 2]);
}

/// Coarse, like the same test for houses in `research_balance.rs`: 96 matches for each way and
/// level, where chance alone makes 5 points. The true limit is 60 % on many more lands.
#[test]
fn no_way_gets_out_of_hand() {
    for level in [Difficulty::Medium, Difficulty::Hard] {
        let duels = duels(1_810_910..1_810_912, level);
        let ends = on_all(&duels, play);
        for path in PATHS {
            let (won, played) = score(path, &duels, &ends);
            println!("{level:?} {path:?}: {won} of {played}");
            assert_eq!(played, 96);
            assert!(won <= 68, "{level:?} {path:?}: {won} of {played}");
        }
    }
}

fn chosen() -> (Range<u32>, Vec<Difficulty>) {
    let range = std::env::var("RESEARCH_SEEDS").unwrap_or_else(|_| "1810000-1810010".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse().expect("from")..to.parse().expect("to");
    let levels = std::env::var("RESEARCH_LEVELS").unwrap_or_else(|_| "medium,hard".into());
    let level = |name: &str| match name {
        "medium" => Difficulty::Medium,
        "hard" => Difficulty::Hard,
        _ => panic!("no level {name}"),
    };
    (seeds, levels.split(',').map(level).collect())
}

#[test]
#[ignore = "long balance report"]
fn ways_report() {
    let (seeds, levels) = chosen();
    for level in levels {
        let duels = duels(seeds.clone(), level);
        let ends = on_all(&duels, play);
        for (duel, end) in duels.iter().zip(&ends) {
            let [own, foe] = [0, 1].map(|side| duel.houses.of(side));
            println!(
                "way;{level:?};{};{own:?};{foe:?};{:?};{:?};{};{};{:?};{:?}",
                duel.seed,
                duel.paths[0],
                duel.paths[1],
                end.winner,
                end.tick,
                end.known[0],
                end.known[1]
            );
        }
        for path in PATHS {
            let (won, played) = score(path, &duels, &ends);
            println!("{level:?} {path:?}: {won} of {played}");
        }
        let early = ends.iter().filter(|end| end.tick < DECAY_FROM).count();
        let median = median(ends.iter().map(|end| end.tick).collect());
        println!(
            "{level:?}: median {}, {early} before the decay",
            clock(median)
        );
    }
}

// ---- Every advance on its own ----

struct Gift {
    name: &'static str,
    /// With a finished market, without which trade is worth nothing.
    has_market: bool,
    advances: &'static [Advance],
}

const fn gift(name: &'static str, has_market: bool, advances: &'static [Advance]) -> Gift {
    Gift {
        name,
        has_market,
        advances,
    }
}

/// Each with everything that leads to it, so that the difference to an earlier line is the
/// advance itself. Only what the computer uses.
const GIFTS: [Gift; 15] = [
    gift("nothing", false, &[]),
    gift("market", true, &[]),
    gift("H1", true, &[MarketOrder]),
    gift("H2", true, &[MarketOrder, Staple]),
    gift("H3a", true, &[MarketOrder, Staple, TollRight]),
    gift("H3b", true, &[MarketOrder, Staple, EscortRight]),
    gift("H4", true, &[MarketOrder, Staple, TollRight, Exchange]),
    gift(
        "H5a",
        true,
        &[MarketOrder, Staple, TollRight, Exchange, HiredTroops],
    ),
    gift(
        "H5b",
        true,
        &[MarketOrder, Staple, TollRight, Exchange, MarketDay],
    ),
    gift("F1", false, &[MasonsLodge]),
    gift("F2", false, &[MasonsLodge, Portcullis]),
    gift("F3a", false, &[MasonsLodge, Portcullis, Moat]),
    gift("K2", false, &[MarchOrder]),
    gift("K3a", false, &[MarchOrder, LanceCharge]),
    gift("K4", false, &[MarchOrder, LanceCharge, FieldCamp]),
];

/// `RESEARCH_GIFTS=K2,K3a` leaves out the others.
fn is_chosen(gift: &Gift) -> bool {
    let names = std::env::var("RESEARCH_GIFTS").unwrap_or_default();
    names.is_empty() || names.split(',').any(|name| name == gift.name)
}

/// Both sides study smithcraft and nothing else. One of them is given something in minute 10.
#[test]
#[ignore = "long balance report"]
fn gifts_report() {
    let (seeds, levels) = chosen();
    for level in levels {
        for gift in GIFTS.iter().filter(|gift| is_chosen(gift)) {
            let sides = pairs()
                .into_iter()
                .flat_map(|houses| [(houses, 0), (houses, 1)]);
            let on_land = |seed| {
                sides
                    .clone()
                    .map(move |(houses, side)| (seed, houses, side))
            };
            let jobs: Vec<(u32, Houses, usize)> = seeds.clone().flat_map(on_land).collect();
            let ends = on_all(&jobs, |&(seed, houses, side)| {
                let mut sim = begin(seed, level, houses);
                sim.trials = [Some(&[Smithcraft]); 2];
                while sim.winner.is_none() && sim.tick < GIFT {
                    sim.tick();
                    sim.events.clear();
                }
                if sim.winner.is_none() {
                    if gift.has_market
                        && let Some((x, y)) = sim.find_place(side, Kind::Market)
                    {
                        sim.add_building(side, Kind::Market, x, y, 0, true);
                    }
                    let research = sim.research.as_mut().expect("research");
                    for &advance in gift.advances {
                        research.houses[side].learn(advance);
                    }
                }
                to_the_end(&mut sim);
                (sim.winner == Some(side), sim.tick)
            });
            for (&(seed, houses, side), (won, tick)) in jobs.iter().zip(&ends) {
                println!(
                    "gift;{level:?};{};{seed};{:?};{:?};{side};{};{tick}",
                    gift.name,
                    houses.of(0),
                    houses.of(1),
                    i32::from(*won)
                );
            }
            let won = ends.iter().filter(|(won, _)| *won).count();
            let median = median(ends.iter().map(|(_, tick)| *tick).collect());
            println!(
                "{level:?} {}: {won} of {}, median {}",
                gift.name,
                ends.len(),
                clock(median)
            );
        }
    }
}

// ---- Both ways of trade ----

/// Trade parts at its third step, and both branches are open to every house. The trade of
/// `ways_report` is the mean of two ways that are not equally strong.
const ALL_WAYS: [(&str, &[Advance]); 4] = [
    (
        "Toll",
        &[
            Smithcraft,
            MarketOrder,
            Staple,
            TollRight,
            Exchange,
            HiredTroops,
        ],
    ),
    (
        "Escort",
        &[
            Smithcraft,
            MarketOrder,
            Staple,
            EscortRight,
            Exchange,
            MarketDay,
        ],
    ),
    ("Fortress", &[Smithcraft, MasonsLodge, Portcullis, Moat]),
    ("War", &[Smithcraft, MarchOrder, LanceCharge, FieldCamp]),
];

/// Every pair of the four with every pair of houses, both ways in both seats.
#[test]
#[ignore = "long balance report"]
fn branches_report() {
    let (seeds, levels) = chosen();
    for level in levels {
        let mut jobs = Vec::new();
        for seed in seeds.clone() {
            for houses in pairs() {
                for own in 0..ALL_WAYS.len() {
                    let others = (0..ALL_WAYS.len()).filter(|&foe| foe != own);
                    jobs.extend(others.map(|foe| (seed, houses, [own, foe])));
                }
            }
        }
        let winners = on_all(&jobs, |&(seed, houses, ways)| {
            let mut sim = begin(seed, level, houses);
            sim.trials = ways.map(|way| Some(ALL_WAYS[way].1));
            to_the_end(&mut sim);
            (sim.winner.expect("the decay ends a match"), sim.tick)
        });
        for (&(seed, houses, [own, foe]), (winner, tick)) in jobs.iter().zip(winners) {
            println!(
                "branch;{level:?};{seed};{:?};{:?};{};{};{winner};{tick}",
                houses.of(0),
                houses.of(1),
                ALL_WAYS[own].0,
                ALL_WAYS[foe].0
            );
        }
    }
}
