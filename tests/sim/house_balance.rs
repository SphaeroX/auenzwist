//! Whether the four houses are equally strong, `docs/research/Task_16-opponent-war.md`, 6.3.
//! Results: `docs/demo.md`. All numbers, always with eight threads:
//! `cargo test --release --test house_balance -- --ignored --nocapture pairs`, the same with
//! `players` and `rushes`. What ceding is worth: `what_ceding_is_worth` in `truce.rs`.
//! `HOUSE_SEEDS=1200000-1200060` chooses the lands, `HOUSE_LEVELS=medium,hard` the levels.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{DECAY_FROM, Difficulty, Kind, MINUTE, Order, Troop, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::UNIT;
use builder::{Builder, STYLES};
use std::ops::Range;
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};

/// The decay ends every match before.
const LIMIT: i32 = 90 * MINUTE;
const HOUSES: usize = House::ALL.len();

fn small() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

fn pair(own: House, foe: House) -> Houses {
    Houses::new(own, foe).expect("two houses")
}

#[derive(Clone, Copy, Debug)]
struct End {
    winner: Option<usize>,
    tick: i32,
}

fn play(mut sim: Sim, mut think: impl FnMut(&mut Sim)) -> End {
    while sim.winner.is_none() && sim.tick < LIMIT {
        think(&mut sim);
        sim.tick();
        sim.events.clear();
    }
    End {
        winner: sim.winner,
        tick: sim.tick,
    }
}

/// Results in the order of the jobs.
fn on_eight<J: Sync, T: Send>(jobs: &[J], work: impl Fn(&J) -> T + Sync) -> Vec<T> {
    let next = AtomicUsize::new(0);
    let results = Mutex::new(Vec::new());
    std::thread::scope(|scope| {
        for _ in 0..8 {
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

/// Length of matches: median in minutes, and how many end before the decay begins.
fn length(ends: &[End]) -> String {
    let mut minutes: Vec<i32> = ends.iter().map(|end| end.tick / MINUTE).collect();
    minutes.sort_unstable();
    let before = ends.iter().filter(|end| end.tick < DECAY_FROM).count();
    let open = ends.iter().filter(|end| end.winner.is_none()).count();
    format!(
        "median {} min, longest {}, {before} of {} before the decay, {open} open",
        minutes[minutes.len() / 2],
        minutes[minutes.len() - 1],
        ends.len()
    )
}

/// Every pair on every land, once in each seat.
struct Duel {
    seed: u32,
    houses: [House; 2],
}

fn all_duels(seeds: Range<u32>) -> Vec<Duel> {
    let mut duels = Vec::new();
    for seed in seeds {
        for &one in House::ALL {
            for &other in House::ALL {
                if one != other {
                    let houses = [one, other];
                    duels.push(Duel { seed, houses });
                }
            }
        }
    }
    duels
}

fn fight(duels: &[Duel], difficulty: Difficulty) -> Vec<End> {
    on_eight(duels, |duel| {
        let [own, foe] = duel.houses;
        let lineup = Lineup {
            difficulty: Some(difficulty),
            rival: Some(difficulty),
            houses: Some(pair(own, foe)),
        };
        play(Sim::with_lineup(small(), duel.seed, lineup), |_| {})
    })
}

/// `wins[a][b]`: how often house a beat house b.
fn wins(duels: &[Duel], ends: &[End]) -> [[usize; HOUSES]; HOUSES] {
    let mut wins = [[0; HOUSES]; HOUSES];
    for (duel, end) in duels.iter().zip(ends) {
        let winner = end.winner.expect("the decay ends a match");
        let [won, lost] = [winner, 1 - winner].map(|player| duel.houses[player] as usize);
        wins[won][lost] += 1;
    }
    wins
}

/// Small and coarse, so that it notices a house that gets out of hand. 60 matches for each one.
#[test]
fn no_house_wins_more_than_three_quarters() {
    for &difficulty in Difficulty::ALL {
        let duels = all_duels(1_200_000..1_200_010);
        let wins = wins(&duels, &fight(&duels, difficulty));
        for (house, wins) in House::ALL.iter().zip(wins) {
            let won: usize = wins.iter().sum();
            println!("{difficulty:?} {house:?}: {won} of 60 {wins:?}");
            assert!(won <= 45, "{difficulty:?} {house:?}: {won} of 60");
        }
    }
}

fn chosen(default: &str) -> (Range<u32>, Vec<Difficulty>) {
    let range = std::env::var("HOUSE_SEEDS").unwrap_or_else(|_| default.into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse().expect("from")..to.parse().expect("to");
    let levels = std::env::var("HOUSE_LEVELS").unwrap_or_else(|_| "easy,medium,hard".into());
    let level = |name: &str| match name {
        "easy" => Difficulty::Easy,
        "medium" => Difficulty::Medium,
        "hard" => Difficulty::Hard,
        _ => panic!("no level {name}"),
    };
    (seeds, levels.split(',').map(level).collect())
}

fn percent(part: usize, whole: usize) -> String {
    let tenths = part * 1000 / whole.max(1);
    format!("{}.{} %", tenths / 10, tenths % 10)
}

#[test]
#[ignore = "long balance report"]
fn pairs() {
    let (seeds, levels) = chosen("1200000-1200060");
    let duels = all_duels(seeds);
    for difficulty in levels {
        let ends = fight(&duels, difficulty);
        let wins = wins(&duels, &ends);
        let first = ends.iter().filter(|end| end.winner == Some(0)).count();
        println!("{difficulty:?}: {}", length(&ends));
        println!("  player 0 won {}", percent(first, ends.len()));
        for (house, row) in House::ALL.iter().zip(&wins) {
            let own = |duel: &Duel| duel.houses.contains(house);
            let whole = duels.iter().filter(|duel| own(duel)).count();
            println!(
                "  {house:?}: {} of {whole}; against each {row:?}",
                percent(row.iter().sum(), whole)
            );
        }
    }
}

/// The three ways of playing of `land_balance.rs`.
const PLAYERS: [(&str, Builder); 3] = [
    ("builder", SENSIBLE),
    (
        "refilling",
        Builder {
            refills: true,
            ..SENSIBLE
        },
    ),
    (
        "beginner",
        Builder {
            knights: false,
            ..SENSIBLE
        },
    ),
];
const SENSIBLE: Builder = Builder {
    knights: true,
    refills: false,
    peace: false,
    style: STYLES[0],
};

/// Any other house: that of a player is only a name.
fn guest(foe: House) -> House {
    let other = House::ALL.iter().find(|&&house| house != foe);
    *other.expect("another house")
}

/// Every seed against every house. The players do not answer the letter.
fn against_houses(seeds: Range<u32>, difficulty: Difficulty, think: impl Fn(&mut Sim) + Sync) {
    let mut won = 0;
    let mut all = Vec::new();
    for &foe in House::ALL {
        let seeds: Vec<u32> = seeds.clone().collect();
        let ends = on_eight(&seeds, |&seed| {
            let houses = pair(guest(foe), foe);
            let sim = Sim::with_houses(small(), seed, difficulty, houses);
            play(sim, &think)
        });
        let wins = ends.iter().filter(|end| end.winner == Some(0)).count();
        println!("    {foe:?}: {wins} of {}; {}", ends.len(), length(&ends));
        won += wins;
        all.extend(ends);
    }
    println!("    all: {}; {}", percent(won, all.len()), length(&all));
}

#[test]
#[ignore = "long balance report"]
fn players() {
    let (seeds, levels) = chosen("1200000-1200060");
    for difficulty in levels {
        for (name, builder) in PLAYERS {
            println!("{difficulty:?} {name}");
            against_houses(seeds.clone(), difficulty, |sim| builder.think(sim));
        }
    }
}

/// Barracks as the seventh building, then two squads of spearmen straight to the castle, as the
/// `Rusher` in `town_raid.rs`.
const RUSH: [Kind; 10] = [
    Kind::Woodcutter,
    Kind::Fisher,
    Kind::Garden,
    Kind::House,
    Kind::Woodcutter,
    Kind::Quarry,
    Kind::Barracks,
    Kind::House,
    Kind::House,
    Kind::Garden,
];

fn rush(sim: &mut Sim) {
    const SQUADS: usize = 2;
    if sim.tick % 40 != 0 {
        return;
    }
    let own = sim.buildings.iter().filter(|b| b.owner == 0);
    let barracks = own
        .filter(|b| b.kind == Kind::Barracks && b.is_finished())
        .map(|b| (b.id, b.queue.len()))
        .next();
    let mut may_build = true;
    if let Some((id, waiting)) = barracks {
        let squads = sim.squads.iter().filter(|squad| squad.owner == 0).count();
        if waiting < 2 {
            sim.command(0, command::TRAIN, id, Troop::Spearman.id(), 0, 0);
        }
        may_build = squads + waiting >= SQUADS;
    }
    let next = RUSH.iter().enumerate().find(|(at, kind)| {
        let needed = RUSH[..=*at].iter().filter(|other| other == kind).count();
        let own = sim.buildings.iter().filter(|b| b.owner == 0);
        own.filter(|b| b.kind == **kind).count() < needed
    });
    if let Some((_, &kind)) = next.filter(|_| may_build)
        && let Some((x, y)) = sim.find_place(0, kind)
    {
        sim.command(0, command::BUILD, kind.id(), x, y, 0);
    }
    lead(sim, SQUADS);
}

fn lead(sim: &mut Sim, army: usize) {
    let ready = sim.squads.iter().filter(|squad| {
        squad.owner == 0
            && squad.order == Order::Idle
            && squad.morale > 60
            && squad.refill.is_none()
    });
    let ready: Vec<i32> = ready.map(|squad| squad.id).collect();
    let home = sim.castle(0).expect("castle").center();
    let intruders = sim.squads.iter().filter(|squad| squad.owner == 1);
    let intruder = intruders
        .filter(|squad| squad.anchor.within(home, 16 * UNIT))
        .min_by_key(|squad| squad.anchor.dist2(home))
        .map(|squad| squad.id);
    let castle = sim.castle(1).expect("castle").id;
    for &id in &ready {
        if let Some(intruder) = intruder {
            sim.command(0, command::ATTACK_SQUAD, id, intruder, 0, 0);
        } else if ready.len() >= army {
            sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
        }
    }
}

#[test]
#[ignore = "long balance report"]
fn rushes() {
    let (seeds, levels) = chosen("1200000-1200060");
    for difficulty in levels {
        println!("{difficulty:?} rusher");
        against_houses(seeds.clone(), difficulty, rush);
    }
}
