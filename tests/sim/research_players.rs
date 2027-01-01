//! A player with a desk of his own against the computer: what each way is worth to him, when he
//! knows each step, and whether the desk throws a beginner back. Results: `docs/demo.md`,
//! "Forschungswege im Vergleich".
//! `cargo test --release --test research_players -- --ignored --nocapture ways_of_a_player`, the same
//! with `savers` and `beginners`. `RESEARCH_SEEDS=1812000-1812010` chooses the lands,
//! `RESEARCH_LEVELS=medium,hard` the levels. Every match prints a line of its own.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{COINS, Difficulty, Kind, MINUTE, Order, SECOND, Troop, Ware, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::UNIT;
use auenzwist_sim::research::Advance::{self, *};
use builder::{Builder, STYLES};
use std::sync::atomic::{AtomicUsize, Ordering};

/// The decay ends every match before.
const LIMIT: i32 = 90 * MINUTE;
const THREADS: usize = 6;

/// When somebody builds his desk.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Desk {
    Never,
    /// As soon as a squad stands, as the introduction used to say.
    AfterSquad,
    /// Once barracks and iron mine stand.
    AfterMine,
}

#[derive(Clone, Copy, Debug)]
struct Way {
    name: &'static str,
    desk: Desk,
    studies: &'static [Advance],
}

const fn way(name: &'static str, studies: &'static [Advance]) -> Way {
    Way {
        name,
        desk: Desk::AfterMine,
        studies,
    }
}

const WAYS: [Way; 7] = [
    Way {
        desk: Desk::Never,
        ..way("none", &[])
    },
    way("smithcraft", &[Smithcraft]),
    way("trade with mercenaries", &TRADE),
    way(
        "trade with market days",
        &[
            Smithcraft,
            MarketOrder,
            Staple,
            EscortRight,
            Exchange,
            MarketDay,
        ],
    ),
    way(
        "fortress",
        &[Smithcraft, MasonsLodge, Portcullis, Moat, Hoardings, Keep],
    ),
    way(
        "war with lances",
        &[Smithcraft, MarchOrder, LanceCharge, FieldCamp, Encirclement],
    ),
    way(
        "war with spears",
        &[Smithcraft, MarchOrder, SpearWall, FieldCamp, MasterArmourer],
    ),
];
const TRADE: [Advance; 6] = [
    Smithcraft,
    MarketOrder,
    Staple,
    TollRight,
    Exchange,
    HiredTroops,
];

/// A way with iron and knights, for which he needs the smithy.
const PLAYER: Builder = Builder {
    knights: true,
    refills: true,
    peace: false,
    style: STYLES[2],
};

fn order(sim: &mut Sim, kind: i32, [a, b, c]: [i32; 3]) {
    sim.command(0, kind, a, b, c, 0);
}

fn finished(sim: &Sim, kind: Kind) -> Option<i32> {
    let mut own = sim.buildings.iter().filter(|b| b.owner == 0);
    own.find(|b| b.kind == kind && b.is_finished())
        .map(|b| b.id)
}

fn has_begun(sim: &Sim, kind: Kind) -> bool {
    sim.buildings.iter().any(|b| b.owner == 0 && b.kind == kind)
}

fn squads(sim: &Sim) -> impl Iterator<Item = &auenzwist_sim::Squad> {
    sim.squads.iter().filter(|squad| squad.owner == 0)
}

/// Builds the desk in time and studies one step after the other, whenever the coins are there.
fn study(sim: &mut Sim, way: &Way) {
    let Some(next) = way.studies.iter().find(|&&advance| !sim.has(0, advance)) else {
        return;
    };
    let is_time = match way.desk {
        Desk::Never => false,
        Desk::AfterSquad => squads(sim).next().is_some(),
        Desk::AfterMine => {
            finished(sim, Kind::Barracks).is_some() && finished(sim, Kind::IronMine).is_some()
        }
    };
    if is_time
        && !has_begun(sim, Kind::Scriptorium)
        && let Some((x, y)) = sim.find_place(0, Kind::Scriptorium)
    {
        order(sim, command::BUILD, [Kind::Scriptorium.id(), x, y]);
    }
    order(sim, command::RESEARCH, [next.id(), 0, 0]);
}

/// What needs orders. Refusals do no harm.
fn use_arts(sim: &mut Sim) {
    const KEPT: i32 = 150;
    let wood = Ware::Wood.id();
    if sim.has(0, Staple) {
        if let Some(landing) = finished(sim, Kind::Landing) {
            order(sim, command::CARGO, [landing, wood, KEPT]);
            order(sim, command::STAPLE, [landing, Ware::Stone.id(), KEPT]);
        } else if !has_begun(sim, Kind::Landing)
            && let Some((x, y)) = sim.find_place(0, Kind::Landing)
        {
            order(sim, command::BUILD, [Kind::Landing.id(), x, y]);
        }
    }
    if sim.has(0, EscortRight)
        && let Some(market) = finished(sim, Kind::Market)
    {
        order(sim, command::CART, [market, wood, KEPT]);
    }
    let goods = sim.players[0].goods;
    if sim.has(0, HiredTroops)
        && goods[COINS] >= 160
        && let Some(barracks) = finished(sim, Kind::Barracks)
    {
        order(sim, command::HIRE, [barracks, Troop::Spearman.id(), 0]);
    }
    // The builder sells lot by lot and keeps 120. A day of better prices is worth it once he has
    // pressed the price down.
    if sim.has(0, MarketDay) && sim.trade.prices[Ware::Wood as usize] <= -3 {
        order(sim, command::MARKET_DAY, [0; 3]);
    }
    ride(sim);
    shelter(sim);
}

/// Every fourth squad on horses, which go for the archers.
fn ride(sim: &mut Sim) {
    if !sim.has(0, LanceCharge) {
        return;
    }
    let riders: Vec<_> = squads(sim)
        .filter(|squad| squad.kind == Troop::MountedKnight && squad.order == Order::Idle)
        .map(|squad| (squad.id, squad.anchor))
        .collect();
    if let Some(barracks) = finished(sim, Kind::Barracks)
        && squads(sim).count() % 4 == 2
    {
        order(
            sim,
            command::TRAIN,
            [barracks, Troop::MountedKnight.id(), 0],
        );
    }
    for (id, here) in riders {
        let archers = sim.squads.iter().filter(|squad| {
            squad.owner == 1 && squad.kind == Troop::Archer && squad.anchor.within(here, 12 * UNIT)
        });
        let nearest = archers.min_by_key(|squad| (squad.anchor.dist2(here), squad.id));
        if let Some(foe) = nearest.map(|squad| squad.id) {
            order(sim, command::SET_FORMATION, [id, 1, 0]);
            order(sim, command::ATTACK_SQUAD, [id, foe, 0]);
        }
    }
}

/// The last squad goes into the keep once the castle has lost half of its strength.
fn shelter(sim: &mut Sim) {
    let Some(castle) = sim.castle(0) else {
        return;
    };
    let (center, is_hurt) = (castle.center(), castle.hp * 2 < 5000);
    if !sim.has(0, Keep) || !is_hurt {
        return;
    }
    let near = squads(sim).filter(|squad| squad.kind != Troop::MountedKnight && !squad.flees);
    let near = near.min_by_key(|squad| squad.anchor.dist2(center));
    if let Some(id) = near.map(|squad| squad.id) {
        order(sim, command::GARRISON, [id, 1, 0]);
    }
}

struct Job {
    seed: u32,
    level: Difficulty,
    foe: House,
    way: Way,
    player: Builder,
    /// Buys neither iron nor knights until he has studied everything.
    saves: bool,
}

struct End {
    won: bool,
    tick: i32,
    /// When he knew each step of his way.
    known: Vec<Option<i32>>,
    /// Residents at minutes 10 and 15, and squads trained until minute 15.
    town: [i32; 3],
}

fn play(job: &Job) -> End {
    let own = House::ALL.iter().find(|&&house| house != job.foe);
    let lineup = Lineup {
        difficulty: Some(job.level),
        rival: None,
        houses: Houses::new(*own.expect("another house"), job.foe),
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_research(land, job.seed, lineup);
    let mut end = End {
        won: false,
        tick: 0,
        known: vec![None; job.way.studies.len()],
        town: [0; 3],
    };
    let mut last = 0;
    while sim.winner.is_none() && sim.tick < LIMIT {
        if sim.tick % (4 * SECOND) == 0 {
            // Before the builder spends the coins.
            study(&mut sim, &job.way);
            use_arts(&mut sim);
        }
        let is_open = job.way.studies.iter().any(|&one| !sim.has(0, one));
        let player = Builder {
            knights: job.player.knights && !(job.saves && is_open && sim.has(0, Smithcraft)),
            ..job.player
        };
        player.think(&mut sim);
        sim.tick();
        sim.events.clear();
        for (at, &advance) in job.way.studies.iter().enumerate() {
            if sim.has(0, advance) {
                end.known[at].get_or_insert(sim.tick);
            }
        }
        if sim.tick <= 15 * MINUTE {
            let new = squads(&sim).filter(|squad| squad.id > last).count();
            end.town[2] += new as i32;
            last = sim.squads.iter().map(|s| s.id).max().unwrap_or(0).max(last);
            for (at, minute) in [10, 15].into_iter().enumerate() {
                if sim.tick == minute * MINUTE {
                    end.town[at] = sim.players[0].residents;
                }
            }
        }
    }
    (end.won, end.tick) = (sim.winner == Some(0), sim.tick);
    end
}

fn chosen() -> (Vec<u32>, Vec<Difficulty>) {
    let range = std::env::var("RESEARCH_SEEDS").unwrap_or_else(|_| "1812000-1812010".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let [from, to] = [from, to].map(|number| number.parse().expect("a number"));
    let levels = std::env::var("RESEARCH_LEVELS").unwrap_or_else(|_| "medium,hard".into());
    let levels = levels.split(',').map(|name| match name {
        "easy" => Difficulty::Easy,
        "medium" => Difficulty::Medium,
        "hard" => Difficulty::Hard,
        other => panic!("{other} is no level"),
    });
    ((from..to).collect(), levels.collect())
}

/// Every match on its own line, six at a time.
fn play_all(jobs: &[Job]) {
    let next = AtomicUsize::new(0);
    std::thread::scope(|scope| {
        for _ in 0..THREADS {
            scope.spawn(|| {
                while let Some(job) = jobs.get(next.fetch_add(1, Ordering::Relaxed)) {
                    let end = play(job);
                    let known: Vec<i32> = end.known.iter().map(|at| at.unwrap_or(-1)).collect();
                    println!(
                        "player;{:?};{};{:?};{};{:?};{};{};{:?};{:?}",
                        job.level,
                        job.way.name,
                        job.way.desk,
                        job.seed,
                        job.foe,
                        i32::from(end.won),
                        end.tick,
                        known,
                        end.town
                    );
                }
            });
        }
    });
}

fn jobs(ways: &[Way], player: Builder, saves: bool) -> Vec<Job> {
    let (seeds, levels) = chosen();
    let mut jobs = Vec::new();
    for &level in &levels {
        for &seed in &seeds {
            for &way in ways {
                let on_land = House::ALL.iter().map(|&foe| Job {
                    seed,
                    level,
                    foe,
                    way,
                    player,
                    saves,
                });
                jobs.extend(on_land);
            }
        }
    }
    jobs
}

#[test]
#[ignore = "long balance report"]
fn ways_of_a_player() {
    // Without a desk he would wait for his smithy for ever.
    let style = STYLES[1];
    play_all(&jobs(&WAYS[..1], Builder { style, ..PLAYER }, false));
    play_all(&jobs(&WAYS[1..], PLAYER, false));
}

/// The same, but he keeps his coins for the desk.
#[test]
#[ignore = "long balance report"]
fn savers() {
    play_all(&jobs(&WAYS[1..], PLAYER, true));
}

/// Neither iron nor knights, and the desk right after the first squad, after the mine or never.
#[test]
#[ignore = "long balance report"]
fn beginners() {
    let beginner = Builder {
        knights: false,
        refills: false,
        peace: false,
        style: STYLES[0],
    };
    let ways = [Desk::Never, Desk::AfterSquad, Desk::AfterMine].map(|desk| Way {
        name: "beginner",
        desk,
        studies: &[Smithcraft],
    });
    play_all(&jobs(&ways, beginner, false));
}

/// He gets through a whole way in a match, and it comes out the same again.
#[test]
fn a_player_studies_his_way_to_the_end() {
    let job = Job {
        seed: 1_811_990,
        level: Difficulty::Easy,
        foe: House::Garbenau,
        way: WAYS[2],
        player: PLAYER,
        saves: true,
    };
    let [one, two] = [0, 1].map(|_| play(&job));
    println!("known {:?}, {} ticks", one.known, one.tick);
    assert!(one.known[..3].iter().all(Option::is_some));
    assert!(one.known.is_sorted_by_key(|at| at.unwrap_or(i32::MAX)));
    assert_eq!(
        (one.won, one.tick, one.known),
        (two.won, two.tick, two.known)
    );
}
