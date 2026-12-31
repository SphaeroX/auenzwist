//! What research does to the length and the outcome of matches, `docs/research/Task_18-research.md`,
//! section 11. Results: `docs/demo.md`.
//! `cargo test --release --test research_balance -- --ignored --nocapture duels_report`, the same with
//! `players_report`. `RESEARCH_SEEDS=1800000-1800010` chooses the lands, `RESEARCH_LEVELS=medium,hard` the
//! levels. Every match prints a line of its own, so that parts of a series can be put together.

#[path = "common/builder.rs"]
mod builder;
#[path = "common/research.rs"]
mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{DECAY_FROM, Difficulty, Kind, MINUTE, SECOND, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::research::Advance;
use builder::{Builder, STYLES};
use common::study;
use std::ops::Range;
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};

/// The decay ends every match before.
const LIMIT: i32 = 90 * MINUTE;
const THREADS: usize = 6;
/// Minutes at which the books of both houses are compared.
const MARKS: [i32; 5] = [8, 10, 12, 15, 20];

/// What one house has achieved by one of the `MARKS`.
#[derive(Clone, Copy, Debug, Default)]
struct Books {
    residents: i32,
    /// Everything that came in, without coins.
    goods: i32,
    squads: i32,
}

struct Match {
    has_research: bool,
    seed: u32,
    lineup: Lineup,
}

#[derive(Clone, Debug)]
struct End {
    winner: usize,
    tick: i32,
    /// When each house knew the smithcraft, and when its first smithy stood.
    known: [Option<i32>; 2],
    smithy: [Option<i32>; 2],
    books: Vec<[Books; 2]>,
}

fn has_finished(sim: &Sim, player: usize, kind: Kind) -> bool {
    let own = sim.buildings.iter().filter(|b| b.owner == player);
    own.filter(|b| b.is_finished()).any(|b| b.kind == kind)
}

fn play(set: &Match, mut think: impl FnMut(&mut Sim)) -> End {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let begin = if set.has_research {
        Sim::with_research
    } else {
        Sim::with_lineup
    };
    let mut sim = begin(land, set.seed, set.lineup);
    let mut end = End {
        winner: 0,
        tick: 0,
        known: [None; 2],
        smithy: [None; 2],
        books: Vec::new(),
    };
    let mut trained = [0; 2];
    let mut last = 0;
    while sim.winner.is_none() && sim.tick < LIMIT {
        think(&mut sim);
        sim.tick();
        sim.events.clear();
        for squad in sim.squads.iter().filter(|squad| squad.id > last) {
            trained[squad.owner] += 1;
        }
        last = sim.squads.iter().map(|s| s.id).max().unwrap_or(0).max(last);
        if sim.tick % SECOND == 0 {
            for player in 0..2 {
                if sim.has(player, Advance::Smithcraft) {
                    end.known[player].get_or_insert(sim.tick);
                }
                if end.smithy[player].is_none() && has_finished(&sim, player, Kind::Smithy) {
                    end.smithy[player] = Some(sim.tick);
                }
            }
        }
        if MARKS.contains(&(sim.tick / MINUTE)) && sim.tick % MINUTE == 0 {
            end.books.push([0, 1].map(|player| {
                let owner = &sim.players[player];
                Books {
                    residents: owner.residents,
                    goods: owner.received[..4].iter().sum(),
                    squads: trained[player],
                }
            }));
        }
    }
    end.winner = sim.winner.expect("the decay ends a match");
    end.tick = sim.tick;
    end
}

/// Results in the order of the matches.
fn on_all(matches: &[Match], think: impl Fn(&mut Sim) + Sync) -> Vec<End> {
    let next = AtomicUsize::new(0);
    let results = Mutex::new(Vec::new());
    std::thread::scope(|scope| {
        for _ in 0..THREADS {
            scope.spawn(|| {
                loop {
                    let at = next.fetch_add(1, Ordering::Relaxed);
                    let Some(set) = matches.get(at) else {
                        return;
                    };
                    let end = play(set, &think);
                    results.lock().expect("no panic").push((at, end));
                }
            });
        }
    });
    let mut results = results.into_inner().expect("no panic");
    results.sort_by_key(|(at, _)| *at);
    results.into_iter().map(|(_, end)| end).collect()
}

/// Every pair on every land, once in each seat.
fn duels(seeds: Range<u32>, level: Difficulty, has_research: bool) -> Vec<Match> {
    let pairs = House::ALL
        .iter()
        .flat_map(|&own| House::ALL.iter().map(move |&foe| Houses::new(own, foe)));
    let pairs: Vec<Houses> = pairs.flatten().collect();
    let lineup = |houses| Lineup {
        difficulty: Some(level),
        rival: Some(level),
        houses: Some(houses),
    };
    let on_land = |seed| {
        pairs.iter().map(move |&houses| Match {
            has_research,
            seed,
            lineup: lineup(houses),
        })
    };
    seeds.flat_map(on_land).collect()
}

fn wins_of(house: House, matches: &[Match], ends: &[End]) -> usize {
    let winner = |(set, end): &(&Match, &End)| set.lineup.houses.expect("houses").of(end.winner);
    let all = matches.iter().zip(ends);
    all.filter(|pair| winner(pair) == house).count()
}

fn median(mut values: Vec<i32>) -> Option<i32> {
    values.sort_unstable();
    values.get(values.len() / 2).copied()
}

fn clock(tick: Option<i32>) -> String {
    tick.map_or("never".into(), |tick| {
        format!("{}:{:02}", tick / MINUTE, tick % MINUTE / SECOND)
    })
}

fn report(title: &str, matches: &[Match], ends: &[End]) {
    for (set, end) in matches.iter().zip(ends) {
        let words = |values: [Option<i32>; 2]| values.map(|tick| tick.unwrap_or(-1));
        let books = end.books.iter().flatten();
        let books = books.map(|b| format!("{}/{}/{}", b.residents, b.goods, b.squads));
        println!(
            "match;{title};{};{};{:?};{};{};{:?};{:?};{}",
            set.has_research,
            set.seed,
            set.lineup.houses.expect("houses"),
            end.winner,
            end.tick,
            words(end.known),
            words(end.smithy),
            books.collect::<Vec<_>>().join(",")
        );
    }
    let before = ends.iter().filter(|end| end.tick < DECAY_FROM).count();
    let all = |of: fn(&End) -> [Option<i32>; 2]| -> Vec<i32> {
        ends.iter().flat_map(of).flatten().collect()
    };
    let (known, smithies) = (all(|end| end.known), all(|end| end.smithy));
    println!(
        "{title}, research {}: {} matches, player 0 won {}, median {}, {before} before the decay; \
         smithcraft {} times, median {}; smithies {}, median {}",
        matches.first().is_some_and(|set| set.has_research),
        ends.len(),
        ends.iter().filter(|end| end.winner == 0).count(),
        clock(median(ends.iter().map(|end| end.tick).collect())),
        known.len(),
        clock(median(known.clone())),
        smithies.len(),
        clock(median(smithies.clone())),
    );
}

/// Small and coarse, as `no_house_wins_more_than_three_quarters` in `house_balance.rs`, but with
/// research. 60 matches for each house and level, and none may drag on.
#[test]
fn with_research_no_house_gets_out_of_hand_and_matches_stay_short() {
    for level in [Difficulty::Medium, Difficulty::Hard] {
        let matches = duels(1_801_000..1_801_010, level, true);
        let ends = on_all(&matches, |_| {});
        for &house in House::ALL {
            let won = wins_of(house, &matches, &ends);
            println!("{level:?} {house:?}: {won} of 60");
            assert!(won <= 45, "{level:?} {house:?}: {won} of 60");
        }
        let long = median(ends.iter().map(|end| end.tick).collect()).expect("matches");
        println!("{level:?}: median {}", clock(Some(long)));
        assert!(long <= 40 * MINUTE, "{level:?}: {}", clock(Some(long)));
        // Else it would play without smithies.
        let known = ends.iter().filter_map(|end| end.known[1]).collect();
        let known = median(known).expect("nobody knows the smithcraft");
        assert!(known < 11 * MINUTE, "{level:?}: {}", clock(Some(known)));
    }
}

fn chosen() -> (Range<u32>, Vec<Difficulty>) {
    let range = std::env::var("RESEARCH_SEEDS").unwrap_or_else(|_| "1800000-1800010".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse().expect("from")..to.parse().expect("to");
    let levels = std::env::var("RESEARCH_LEVELS").unwrap_or_else(|_| "easy,medium,hard".into());
    let level = |name: &str| match name {
        "easy" => Difficulty::Easy,
        "medium" => Difficulty::Medium,
        "hard" => Difficulty::Hard,
        _ => panic!("no level {name}"),
    };
    (seeds, levels.split(',').map(level).collect())
}

/// Computer against computer, on the same lands with and without research.
#[test]
#[ignore = "long balance report"]
fn duels_report() {
    let (seeds, levels) = chosen();
    for level in levels {
        for has_research in [false, true] {
            let matches = duels(seeds.clone(), level, has_research);
            let ends = on_all(&matches, |_| {});
            report(&format!("{level:?} duel"), &matches, &ends);
            for &house in House::ALL {
                let won = wins_of(house, &matches, &ends);
                println!("  {house:?}: {won} of {}", matches.len() / 2);
            }
        }
    }
}

/// Builds a desk once barracks and iron mine stand and studies smithcraft, the rest is up to the
/// builder. With the desk before the mine he had half as many people at minute 10.
fn think_and_study(builder: &Builder, sim: &mut Sim) {
    builder.think(sim);
    if sim.research.is_none() || !builder.style.smithy || sim.tick % 40 != 20 {
        return;
    }
    let is_settled =
        [Kind::Barracks, Kind::IronMine].map(|kind| has_finished(sim, 0, kind)) == [true; 2];
    if sim.has(0, Advance::Smithcraft) || !is_settled {
        return;
    }
    let own = sim.buildings.iter().filter(|b| b.owner == 0);
    if own.filter(|b| b.kind == Kind::Scriptorium).count() == 0
        && let Some((x, y)) = sim.find_place(0, Kind::Scriptorium)
    {
        let id = Kind::Scriptorium.id();
        sim.command(0, command::BUILD, id, x, y, 0);
    }
    study(sim, 0, Advance::Smithcraft);
}

/// Three ways of playing against every house, on the same lands with and without research. Only the
/// smith has any use for research. Nobody answers the letter.
#[test]
#[ignore = "long balance report"]
fn players_report() {
    let sensible = Builder {
        knights: true,
        refills: false,
        peace: false,
        style: STYLES[0],
    };
    let beginner = Builder {
        knights: false,
        ..sensible
    };
    let smith = Builder {
        style: STYLES[2],
        ..sensible
    };
    let (seeds, levels) = chosen();
    for level in levels {
        for (name, builder) in [
            ("builder", sensible),
            ("beginner", beginner),
            ("smith", smith),
        ] {
            for has_research in [false, true] {
                let against = |seed| {
                    House::ALL.iter().map(move |&foe| {
                        let other = House::ALL.iter().find(|&&house| house != foe);
                        let houses = Houses::new(*other.expect("another house"), foe);
                        let lineup = Lineup {
                            difficulty: Some(level),
                            rival: None,
                            houses,
                        };
                        Match {
                            has_research,
                            seed,
                            lineup,
                        }
                    })
                };
                let matches: Vec<Match> = seeds.clone().flat_map(against).collect();
                let ends = on_all(&matches, |sim| think_and_study(&builder, sim));
                report(&format!("{level:?} {name}"), &matches, &ends);
            }
        }
    }
}
