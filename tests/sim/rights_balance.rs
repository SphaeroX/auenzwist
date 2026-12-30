//! What market rights do to a match, `docs/research/Task_17-full-match.md`, section 3.3.
//! Results: `docs/demo.md`. Always four threads:
//! `cargo test --release --test rights_balance -- --ignored --nocapture holders`, the same with
//! `fencers`, `duels`, `large` and `steps`. `RIGHTS_SEEDS=1700000-1700009` chooses the lands,
//! `RIGHTS_LEVELS=medium,hard` the levels.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{DECAY_FROM, Difficulty, MINUTE, Order, Reason, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::walls::WallPart;
use builder::{Builder, STYLES};
use std::ops::Range;
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};

/// The decay ends every match before.
const LIMIT: i32 = 90 * MINUTE;

/// The clock only measures from outside, no decision depends on it.
#[allow(
    clippy::disallowed_types,
    reason = "measures the simulation from outside"
)]
type Clock = std::time::Instant;

fn land(size: i32) -> Land {
    Land::new(size, 2).expect("possible land")
}

fn owners(sim: &Sim) -> [Option<usize>; 3] {
    sim.rights.rights.map(|right| right.owner)
}

#[derive(Clone, Copy, Debug)]
struct End {
    winner: Option<usize>,
    /// Both castles stand.
    by_rights: bool,
    tick: i32,
    /// How often a market got another owner, the first one included.
    changes: usize,
}

fn play(mut sim: Sim, think: impl Fn(&mut Sim)) -> End {
    let (mut before, mut changes) = (owners(&sim), 0);
    while sim.winner.is_none() && sim.tick < LIMIT {
        think(&mut sim);
        sim.tick();
        sim.events.clear();
        let now = owners(&sim);
        changes += (0..3).filter(|&at| now[at] != before[at]).count();
        before = now;
    }
    End {
        winner: sim.winner,
        by_rights: sim.winner.is_some() && (0..2).all(|player| sim.castle(player).is_some()),
        tick: sim.tick,
        changes,
    }
}

/// Results in the order of the jobs.
fn on_four<J: Sync, T: Send>(jobs: &[J], work: impl Fn(&J) -> T + Sync) -> Vec<T> {
    let next = AtomicUsize::new(0);
    let results = Mutex::new(Vec::new());
    std::thread::scope(|scope| {
        for _ in 0..4 {
            scope.spawn(|| {
                while let Some((at, job)) = {
                    let at = next.fetch_add(1, Ordering::Relaxed);
                    jobs.get(at).map(|job| (at, job))
                } {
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

fn report(what: &str, ends: &[End]) {
    let mut minutes: Vec<i32> = ends.iter().map(|end| end.tick / MINUTE).collect();
    minutes.sort_unstable();
    let count = |is: &dyn Fn(&End) -> bool| ends.iter().filter(|end| is(end)).count();
    let won = |player| {
        let all = count(&|end| end.winner == Some(player));
        let by_rights = count(&|end| end.winner == Some(player) && end.by_rights);
        format!("{all} ({by_rights} by rights)")
    };
    let changes: usize = ends.iter().map(|end| end.changes).sum();
    let tenths = changes * 10 / ends.len();
    println!(
        "{what}: {} matches, player 0 won {}, player 1 {}; median {} min, {} to {}, {} before \
         the decay, {} open; {}.{} changes each",
        ends.len(),
        won(0),
        won(1),
        minutes[minutes.len() / 2],
        minutes[0],
        minutes[minutes.len() - 1],
        count(&|end| end.tick < DECAY_FROM),
        count(&|end| end.winner.is_none()),
        tenths / 10,
        tenths % 10,
    );
}

fn chosen(default: &str) -> (Range<u32>, Vec<Difficulty>) {
    let range = std::env::var("RIGHTS_SEEDS").unwrap_or_else(|_| default.into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse().expect("from")..to.parse().expect("to");
    let levels = std::env::var("RIGHTS_LEVELS").unwrap_or_else(|_| "easy,medium,hard".into());
    let level = |name: &str| match name {
        "easy" => Difficulty::Easy,
        "medium" => Difficulty::Medium,
        "hard" => Difficulty::Hard,
        _ => panic!("no level {name}"),
    };
    (seeds, levels.split(',').map(level).collect())
}

fn pair(own: House, foe: House) -> Houses {
    Houses::new(own, foe).expect("two houses")
}

/// Two computers of one level.
fn duel(size: i32, seed: u32, houses: Houses, level: Difficulty) -> Sim {
    let lineup = Lineup {
        difficulty: Some(level),
        rival: Some(level),
        houses: Some(houses),
    };
    Sim::with_lineup(land(size), seed, lineup)
}

/// Every seed with every pair of houses, once in each seat.
fn all_duels(seeds: Range<u32>) -> Vec<(u32, Houses)> {
    let pairs = House::ALL.iter().flat_map(|&own| {
        House::ALL
            .iter()
            .filter_map(move |&foe| Houses::new(own, foe))
    });
    let pairs: Vec<Houses> = pairs.collect();
    seeds
        .flat_map(|seed| pairs.iter().map(move |&houses| (seed, houses)))
        .collect()
}

#[test]
#[ignore = "long balance report"]
fn duels() {
    let (seeds, levels) = chosen("1700000-1700003");
    let duels = all_duels(seeds);
    for level in levels {
        let ends = on_four(&duels, |&(seed, houses)| {
            play(duel(Land::SMALL, seed, houses, level), |_| {})
        });
        report(&format!("duels {level:?}"), &ends);
    }
}

/// On the large land a march takes much longer. Every match has to end there as well.
#[test]
#[ignore = "long balance report"]
fn large() {
    let (seeds, levels) = chosen("1700000-1700005");
    let pairs = [
        pair(House::Garbenau, House::Sturmhut),
        pair(House::Quendelstein, House::Binsenfurt),
    ];
    for level in levels {
        let jobs: Vec<(u32, Houses)> = seeds
            .clone()
            .flat_map(|seed| pairs.map(|houses| (seed, houses)))
            .collect();
        let ends = on_four(&jobs, |&(seed, houses)| {
            play(duel(Land::LARGE, seed, houses, level), |_| {})
        });
        report(&format!("large {level:?}"), &ends);
        assert!(ends.iter().all(|end| end.winner.is_some()), "{level:?}");
    }
}

/// Builds and trains like `Builder`, meets intruders, but never storms: he only sends squads to
/// markets that are not his, as long as enough stay at home.
fn hold_markets(sim: &mut Sim) {
    const KEPT: usize = 3;
    let builder = Builder {
        knights: true,
        refills: true,
        peace: true,
        style: STYLES[0],
    };
    builder.think(sim);
    if sim.tick % 40 != 0 {
        return;
    }
    let home = sim.castle(0).expect("castle").center();
    let intruders = sim.squads.iter().filter(|squad| squad.owner == 1);
    let intruder = intruders
        .filter(|squad| squad.anchor.within(home, 16 * UNIT))
        .min_by_key(|squad| squad.anchor.dist2(home))
        .map(|squad| squad.id);
    let markets: Vec<Point> = sim
        .map
        .markets
        .iter()
        .map(|&(x, y)| Point::tile_center(x, y))
        .collect();
    let is_at = |place: Point| {
        markets
            .iter()
            .position(|market| market.within(place, 5 * UNIT))
    };
    let idle = sim.squads.iter().filter(|squad| {
        squad.owner == 0
            && squad.order == Order::Idle
            && squad.morale > 60
            && squad.refill.is_none()
    });
    let idle: Vec<(i32, Option<usize>)> =
        idle.map(|squad| (squad.id, is_at(squad.anchor))).collect();
    let owners = owners(sim);
    let at_home: Vec<i32> = idle
        .iter()
        .filter(|(_, at)| at.is_none())
        .map(|(id, _)| *id)
        .collect();
    if let Some(intruder) = intruder {
        for id in at_home {
            sim.command(0, command::ATTACK_SQUAD, id, intruder, 0, 0);
        }
        return;
    }
    for &(id, at) in &idle {
        if at.is_some_and(|at| owners[at] == Some(0)) {
            sim.command(0, command::RETREAT, id, 0, 0, 0);
        }
    }
    let targets: Vec<Point> = sim
        .squads
        .iter()
        .filter(|squad| squad.owner == 0 && matches!(squad.order, Order::Move | Order::Idle))
        .map(|squad| squad.target)
        .collect();
    let mut wanted: Vec<Point> = (0..markets.len())
        .filter(|&at| owners[at] != Some(0))
        .map(|at| markets[at])
        .filter(|market| {
            !targets
                .iter()
                .any(|target| target.within(*market, 5 * UNIT))
        })
        .collect();
    wanted.sort_by_key(|market| market.dist2(home));
    if at_home.len() > KEPT {
        for market in wanted {
            let answer = sim.command(0, command::MOVE, at_home[0], market.x, market.y, 0);
            if answer == Reason::Ok {
                return;
            }
        }
    }
}

/// Puts a palisade around every market of the player as soon as nobody is near, as close as the
/// rule allows. A ford or a bridge in it stays open, as in the game. It costs its wood, but stands at once and needs no storehouse, so that he wins
/// rather too often here.
fn fence_markets(sim: &mut Sim) {
    const DISTANCE: i32 = 4;
    let cost = WallPart::Palisade.data().cost;
    let owners = owners(sim);
    for (at, (mx, my)) in sim.map.markets.clone().into_iter().enumerate() {
        let middle = Point::tile_center(mx, my);
        let is_near = |squad: &auenzwist_sim::Squad| squad.anchor.within(middle, 8 * UNIT);
        if owners[at] != Some(0) || sim.squads.iter().any(is_near) {
            continue;
        }
        let around =
            (-DISTANCE..=DISTANCE).flat_map(|y| (-DISTANCE..=DISTANCE).map(move |x| (x, y)));
        let ring = around.filter(|(x, y)| x.abs().max(y.abs()) == DISTANCE);
        let tiles: Vec<(i32, i32)> = ring
            .map(|(x, y)| (mx + x, my + y))
            .filter(|&(x, y)| {
                let tile = (y * sim.map.size + x) as usize;
                let is_built = |piece: &auenzwist_sim::walls::Piece| piece.tile as usize == tile;
                !sim.map.terrain[tile].is_wet() && !sim.walls.pieces.iter().any(is_built)
            })
            .collect();
        let price = cost.map(|one| one * tiles.len() as i32);
        let goods = &mut sim.players[0].goods;
        if tiles.is_empty() || (0..5).any(|ware| goods[ware] < price[ware]) {
            continue;
        }
        for (stock, price) in goods.iter_mut().zip(price) {
            *stock -= price;
        }
        for (x, y) in tiles {
            sim.put_piece(0, x, y, WallPart::Palisade);
        }
    }
}

/// Like `holders`, but he shuts off what he holds.
#[test]
#[ignore = "long balance report"]
fn fencers() {
    against_every_house("fencers", |sim| {
        hold_markets(sim);
        if sim.tick % 40 == 0 {
            fence_markets(sim);
        }
    });
}

#[test]
#[ignore = "long balance report"]
fn holders() {
    against_every_house("holders", hold_markets);
}

/// Every seed against every house.
fn against_every_house(what: &str, think: impl Fn(&mut Sim) + Sync) {
    let (seeds, levels) = chosen("1700000-1700009");
    let jobs: Vec<(u32, Houses)> = seeds
        .flat_map(|seed| {
            House::ALL.iter().map(move |&foe| {
                let own = House::ALL.iter().find(|&&house| house != foe);
                (seed, pair(*own.expect("another house"), foe))
            })
        })
        .collect();
    for level in levels {
        let ends = on_four(&jobs, |&(seed, houses)| {
            let sim = Sim::with_houses(land(Land::SMALL), seed, level, houses);
            play(sim, &think)
        });
        report(&format!("{what} {level:?}"), &ends);
    }
}

/// Time of a step in duels on "schwer", one after the other so that nothing else is measured.
#[test]
#[ignore = "measures time"]
fn steps() {
    let (seeds, _) = chosen("1700000-1700004");
    for size in [Land::SMALL, Land::LARGE] {
        let mut times: Vec<u128> = Vec::new();
        for seed in seeds.clone() {
            let houses = pair(House::Garbenau, House::Sturmhut);
            let mut sim = duel(size, seed, houses, Difficulty::Hard);
            while sim.winner.is_none() && sim.tick < 40 * MINUTE {
                let start = Clock::now();
                sim.tick();
                times.push(start.elapsed().as_micros());
                sim.events.clear();
            }
        }
        times.sort_unstable();
        let average = times.iter().sum::<u128>() / times.len() as u128;
        let at = |permille: usize| times[(times.len() - 1) * permille / 1000];
        println!(
            "steps on {size}: {} steps, average {average} us, 99 % {} us, 99.9 % {} us, worst {} us",
            times.len(),
            at(990),
            at(999),
            at(1000)
        );
    }
}
