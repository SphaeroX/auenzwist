//! An early attack: the players of `land_balance.rs` march with five squads only, so they never
//! notice whether the computer can defend itself in its first minutes. These here do.
//! All numbers: `cargo test --release --test town_raid -- --ignored --nocapture`
//! `RAID_SEEDS=2000-2120 RAID_CASES=128M,256H` chooses others.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, MINUTE, Order, SECOND, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::UNIT;
use builder::{Builder, STYLES};
use std::ops::Range;
use std::sync::Mutex;
use std::sync::atomic::{AtomicU32, Ordering};

const LIMIT: i32 = 90 * MINUTE;

const PEACEFUL: Builder = Builder {
    knights: true,
    refills: true,
    peace: true,
    style: STYLES[0],
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Style {
    /// Barracks as the seventh building, then two squads of spearmen straight to the castle.
    Rusher,
    /// A sound economy, but every squad raids the woodcutters until there are five.
    Raider,
    /// The same without iron and knights.
    PlainRaider,
}

const STYLES_OF_RAID: [Style; 3] = [Style::Rusher, Style::Raider, Style::PlainRaider];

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

fn count(sim: &Sim, player: usize, kind: Kind) -> usize {
    let own = sim.buildings.iter().filter(|b| b.owner == player);
    own.filter(|b| b.kind == kind).count()
}

impl Style {
    fn think(self, sim: &mut Sim) {
        if self != Self::Rusher {
            let knights = self == Self::Raider;
            Builder {
                knights,
                ..PEACEFUL
            }
            .think(sim);
        }
        if sim.tick % 40 != 0 {
            return;
        }
        if self == Self::Rusher {
            rush(sim);
        }
        self.lead(sim);
    }

    fn lead(self, sim: &mut Sim) {
        let ready = sim.squads.iter().filter(|squad| {
            squad.owner == 0
                && squad.order == Order::Idle
                && squad.morale > 60
                && squad.refill.is_none()
        });
        let ready: Vec<(i32, _)> = ready.map(|squad| (squad.id, squad.anchor)).collect();
        let home = sim.castle(0).expect("castle").center();
        let intruders = sim.squads.iter().filter(|squad| squad.owner == 1);
        let intruder = intruders
            .filter(|squad| squad.anchor.within(home, 16 * UNIT))
            .min_by_key(|squad| squad.anchor.dist2(home))
            .map(|squad| squad.id);
        if let Some(intruder) = intruder {
            for (id, _) in ready {
                sim.command(0, command::ATTACK_SQUAD, id, intruder, 0, 0);
            }
            return;
        }
        let army = if self == Self::Rusher { 2 } else { 5 };
        for &(id, from) in &ready {
            let hostile = sim.buildings.iter().filter(|b| b.owner == 1);
            let wanted = if ready.len() >= army {
                Kind::Castle
            } else if self == Self::Rusher {
                return;
            } else {
                Kind::Woodcutter
            };
            let target = hostile
                .filter(|b| b.kind == wanted)
                .min_by_key(|b| (b.center().dist2(from), b.id))
                .map(|b| b.id);
            if let Some(target) = target {
                sim.command(0, command::ATTACK_BUILDING, id, target, 0, 0);
            }
        }
    }
}

/// Whoever has barracks trains first and builds from what is left over.
fn rush(sim: &mut Sim) {
    const SQUADS: usize = 2;
    let own = sim.buildings.iter().filter(|b| b.owner == 0);
    let barracks = own
        .filter(|b| b.kind == Kind::Barracks && b.is_finished())
        .map(|b| (b.id, b.queue.len()))
        .next();
    if let Some((id, waiting)) = barracks {
        let squads = sim.squads.iter().filter(|squad| squad.owner == 0).count();
        if waiting < 2 {
            sim.command(0, command::TRAIN, id, Troop::Spearman.id(), 0, 0);
        }
        if squads + waiting < SQUADS {
            return;
        }
    }
    let next = RUSH.iter().enumerate().find(|(at, kind)| {
        let needed = RUSH[..=*at].iter().filter(|other| other == kind).count();
        count(sim, 0, **kind) < needed
    });
    if let Some((_, &kind)) = next
        && let Some((x, y)) = sim.find_place(0, kind)
    {
        sim.command(0, command::BUILD, kind.id(), x, y, 0);
    }
}

fn begin(size: i32, seed: u32, difficulty: Difficulty) -> Sim {
    let land = if size == Land::FIRST.size() {
        Land::FIRST
    } else {
        Land::new(size, 2).expect("possible land")
    };
    Sim::on(land, seed, Some(difficulty))
}

/// Whether the player wins, and when it ends.
fn raid(size: i32, seed: u32, difficulty: Difficulty, style: Style, limit: i32) -> (bool, i32) {
    let mut sim = begin(size, seed, difficulty);
    while sim.winner.is_none() && sim.tick < limit {
        style.think(&mut sim);
        sim.tick();
        sim.events.clear();
    }
    (sim.winner == Some(0), sim.tick)
}

/// One result for each seed, on all cores, in the order of the seeds.
fn on_all<T: Send>(seeds: Range<u32>, play: impl Fn(u32) -> T + Sync) -> Vec<T> {
    let next = AtomicU32::new(seeds.start);
    let results = Mutex::new(Vec::new());
    let cores = std::thread::available_parallelism().map_or(4, |cores| cores.get());
    std::thread::scope(|scope| {
        for _ in 0..cores {
            scope.spawn(|| {
                loop {
                    let seed = next.fetch_add(1, Ordering::Relaxed);
                    if seed >= seeds.end {
                        return;
                    }
                    let result = play(seed);
                    results.lock().expect("no panic").push((seed, result));
                }
            });
        }
    });
    let mut results = results.into_inner().expect("no panic");
    results.sort_by_key(|(seed, _)| *seed);
    results.into_iter().map(|(_, result)| result).collect()
}

/// Its first squad on the field, in seconds, and whether barracks and squad were there when the
/// first feud could begin. Against a player who never marches.
fn first_squad(seed: u32, difficulty: Difficulty) -> (i32, bool) {
    let mut sim = begin(Land::SMALL, seed, difficulty);
    let feud = difficulty.data_on(Land::SMALL).first_feud;
    let mut first = None;
    let mut is_ready = false;
    while sim.tick < 12 * MINUTE && sim.winner.is_none() {
        PEACEFUL.think(&mut sim);
        sim.tick();
        sim.events.clear();
        if first.is_none() && sim.squads.iter().any(|squad| squad.owner == 1) {
            first = Some(sim.tick);
        }
        if sim.tick == feud {
            is_ready = first.is_some() && count(&sim, 1, Kind::Barracks) > 0;
        }
    }
    (first.unwrap_or(12 * MINUTE) / SECOND, is_ready)
}

/// Whoever attacks early meets a guard. The player's own first squad stands after four minutes.
#[test]
fn its_first_squad_stands_before_the_first_feud() {
    for (difficulty, usual, latest) in [
        (Difficulty::Easy, 390, 450),
        (Difficulty::Medium, 270, 330),
        (Difficulty::Hard, 240, 300),
    ] {
        let squads = on_all(72_000..72_032, |seed| first_squad(seed, difficulty));
        let mut times: Vec<i32> = squads.iter().map(|(time, _)| *time).collect();
        times.sort_unstable();
        println!("{difficulty:?}: {times:?}");
        assert!(times[16] <= usual, "{difficulty:?}: {} s", times[16]);
        assert!(times[31] <= latest, "{difficulty:?}: {} s", times[31]);
        assert!(squads.iter().all(|(_, is_ready)| *is_ready));
    }
}

/// Two squads of spearmen must not take a castle that nobody defends.
#[test]
fn an_early_rush_does_not_take_the_medium_castle() {
    let fallen = |difficulty| {
        let ends = on_all(72_100..72_160, |seed| {
            raid(Land::SMALL, seed, difficulty, Style::Rusher, 10 * MINUTE)
        });
        let within = |minutes| {
            ends.iter()
                .filter(move |(won, end)| *won && *end < minutes * MINUTE)
        };
        (within(8).count(), within(10).count())
    };
    let [easy, medium, hard] = [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard].map(fallen);
    println!("of 60 before minute 8 and 10: easy {easy:?}, medium {medium:?}, hard {hard:?}");
    assert!(medium.0 <= 2 && hard.0 <= 1);
    assert!(medium.1 <= easy.1 && hard.1 <= medium.1);
}

#[test]
#[ignore = "long balance report"]
fn raids() {
    let range = std::env::var("RAID_SEEDS").unwrap_or_else(|_| "2000-2120".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse().expect("from")..to.parse::<u32>().expect("to");
    let cases = std::env::var("RAID_CASES").unwrap_or_else(|_| "128E,128M,128H".into());
    for case in cases.split(',') {
        let (size, level) = case.split_at(case.len() - 1);
        let size = size.parse().expect("size");
        let difficulty = match level {
            "E" => Difficulty::Easy,
            "M" => Difficulty::Medium,
            _ => Difficulty::Hard,
        };
        for style in STYLES_OF_RAID {
            let ends = on_all(seeds.clone(), |seed| {
                raid(size, seed, difficulty, style, LIMIT)
            });
            let won = ends.iter().filter(|(won, _)| *won).count();
            let early = ends.iter().filter(|(won, end)| *won && *end < 8 * MINUTE);
            let open = ends.iter().filter(|(_, end)| *end >= LIMIT).count();
            let mut minutes: Vec<i32> = ends.iter().map(|(_, end)| end / MINUTE).collect();
            minutes.sort_unstable();
            println!(
                "{size} {difficulty:?} {style:?}: {won} of {} won, {} before minute 8, {open} open, median {} min",
                ends.len(),
                early.count(),
                minutes[minutes.len() / 2],
            );
        }
    }
}
