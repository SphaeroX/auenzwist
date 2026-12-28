//! Whole matches of a player who walls himself in, by orders only. Players without walls are in
//! `land_balance.rs`; there the computer has its ring as well.
//! `PACING_SEEDS=5000-5120 cargo test --release --test walls_balance -- --ignored --nocapture`

#[path = "common/builder.rs"]
mod builder;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Difficulty, Kind, LineKind, MINUTE, Reason, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::path::FAR;
use auenzwist_sim::{Sim, pack_tile};
use builder::{Builder, STYLES};
use walls::way;

/// Longer than any sensible match.
const LIMIT: i32 = 90 * MINUTE;
/// First come town and army.
const FROM: i32 = 15 * MINUTE;
const CASTLE: i32 = 8;

/// The tile of every place on a square around the castle, as rows of one side each.
fn sides(sim: &Sim, margin: i32) -> [Vec<(i32, i32)>; 4] {
    let (x, y) = sim.map.castles[0];
    let (left, top) = (x - margin, y - margin);
    let edge = CASTLE - 1 + 2 * margin;
    let (right, bottom) = (left + edge, top + edge);
    [
        (left..=right).map(|x| (x, bottom)).collect(),
        (top..bottom).map(|y| (left, y)).collect(),
        (top..bottom).map(|y| (right, y)).collect(),
        (left + 1..right).map(|x| (x, top)).collect(),
    ]
}

/// The first margin at which water and slopes are least in the way.
fn best_margin(sim: &Sim, line: LineKind) -> i32 {
    let refused = |margin: i32| {
        let all = sides(sim, margin).concat();
        let is_refused = |&&(x, y): &&(i32, i32)| {
            let tile = pack_tile((x, y));
            let plan = sim.plan_line(0, line.id(), tile, tile);
            matches!(plan.reason, Reason::NotOnWater | Reason::TooSteep)
        };
        all.iter().filter(is_refused).count()
    };
    (3..=9)
        .min_by_key(|&margin| refused(margin))
        .expect("a margin")
}

/// Every four seconds up to five pieces where some are missing, and a gate in the south. The wall
/// comes before everything else.
fn wall_in(sim: &mut Sim, line: LineKind, margin: &mut Option<i32>) {
    if sim.tick < FROM || sim.tick % 40 != 0 {
        return;
    }
    let margin = *margin.get_or_insert_with(|| best_margin(sim, line));
    let [south, west, east, north] = sides(sim, margin);
    let gate = south[south.len() / 2];
    let size = sim.map.size;
    let part_on = |sim: &Sim, (x, y): (i32, i32)| {
        let tile = (y * size + x).cast_unsigned();
        let mut pieces = sim.walls.pieces.iter();
        pieces.find(|piece| piece.tile == tile).map(|p| p.part)
    };
    if part_on(sim, gate).is_some_and(|part| !part.is_gate()) {
        sim.command(0, command::BUILD_GATE, pack_tile(gate), 0, 0, 0);
    }
    let mut laid = 0;
    for place in [south, west, east, north].concat() {
        if part_on(sim, place).is_some() {
            continue;
        }
        let tile = pack_tile(place);
        if sim.command(0, command::BUILD_LINE, line.id(), tile, tile, 0) == Reason::Ok {
            laid += 1;
        }
        if laid == 5 {
            return;
        }
    }
}

/// Whether the enemy finds no way to the castle gate.
fn is_closed(sim: &Sim) -> bool {
    let [home, foe] = [0, 1].map(|player: usize| {
        let (x, y) = sim.map.castles[player];
        (x + CASTLE / 2, y + CASTLE)
    });
    way(sim, 1, home, foe) == FAR
}

struct Outcome {
    winner: Option<usize>,
    minutes: i32,
    pieces: usize,
    fell: usize,
    /// Minute in which no way led to his castle any more.
    closed: Option<i32>,
}

/// What a player does for his walls.
#[derive(Clone, Copy, Debug)]
struct Plan {
    line: Option<LineKind>,
    /// Quarries he builds before anything else once his first houses stand. One is what everybody
    /// has, and it does not pay a stone ring in time.
    quarries: usize,
}

impl Plan {
    const fn of(line: LineKind) -> Self {
        Self {
            line: Some(line),
            quarries: 1,
        }
    }
}

/// Another quarry as long as some are missing.
fn quarry(sim: &mut Sim, wanted: usize) {
    if wanted < 2 || sim.tick < 4 * MINUTE || sim.tick % 40 != 0 {
        return;
    }
    let own = sim.buildings.iter().filter(|b| b.owner == 0);
    if own.filter(|b| b.kind == Kind::Quarry).count() < wanted
        && let Some((x, y)) = sim.find_place(0, Kind::Quarry)
    {
        sim.command(0, command::BUILD, Kind::Quarry.id(), x, y, 0);
    }
}

fn play(seed: u32, difficulty: Difficulty, plan: Plan) -> Outcome {
    let builder = Builder {
        knights: true,
        refills: false,
        peace: false,
        style: STYLES[0],
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(difficulty));
    let (mut pieces, mut fell, mut margin, mut closed) = (0, 0, None, None);
    while sim.winner.is_none() && sim.tick < LIMIT {
        quarry(&mut sim, plan.quarries);
        if let Some(line) = plan.line {
            wall_in(&mut sim, line, &mut margin);
        }
        builder.think(&mut sim);
        sim.tick();
        for event in sim.events.drain(..) {
            let is_wall = event.kind == auenzwist_sim::data::EventKind::WallLost;
            fell += usize::from(is_wall && event.owner == 0);
        }
        if closed.is_none() && sim.tick % 100 == 0 && margin.is_some() && is_closed(&sim) {
            closed = Some(sim.tick / MINUTE);
        }
        let own = sim.walls.pieces.iter().filter(|piece| piece.owner == 0);
        pieces = pieces.max(own.count());
    }
    Outcome {
        winner: sim.winner,
        minutes: sim.tick / MINUTE,
        pieces,
        fell,
        closed,
    }
}

#[test]
#[ignore = "long balance report"]
fn pacing() {
    let range = std::env::var("PACING_SEEDS").unwrap_or_else(|_| "5000-5024".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse::<u32>().expect("from")..to.parse::<u32>().expect("to");
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        for plan in [
            Plan {
                line: None,
                quarries: 1,
            },
            Plan::of(LineKind::Palisade),
            Plan::of(LineKind::Wall),
            Plan {
                quarries: 4,
                ..Plan::of(LineKind::Wall)
            },
        ] {
            let results: Vec<Outcome> = std::thread::scope(|scope| {
                let seeds = seeds.clone();
                let matches: Vec<_> = seeds
                    .map(|seed| scope.spawn(move || play(seed, difficulty, plan)))
                    .collect();
                let results = matches.into_iter().map(|result| result.join());
                results.map(|result| result.expect("match")).collect()
            });
            let won = results.iter().filter(|r| r.winner == Some(0)).count();
            let open = results.iter().filter(|r| r.winner.is_none()).count();
            let mut minutes: Vec<i32> = results.iter().map(|r| r.minutes).collect();
            minutes.sort_unstable();
            let mean =
                |of: fn(&Outcome) -> usize| results.iter().map(of).sum::<usize>() / results.len();
            println!(
                "{difficulty:?} {:?}, {} quarries: {won} of {} won, {open} open, median {} min, \
                 longest {}; {} pieces, {} fell, {} closed",
                plan.line,
                plan.quarries,
                results.len(),
                minutes[minutes.len() / 2],
                minutes[minutes.len() - 1],
                mean(|r| r.pieces),
                mean(|r| r.fell),
                results.iter().filter(|r| r.closed.is_some()).count(),
            );
        }
    }
}

/// Both kinds of wall leave a match an end, also if neither side gives in.
#[test]
fn a_match_behind_walls_comes_to_an_end() {
    std::thread::scope(|scope| {
        for (seed, line) in [
            (5100, LineKind::Wall),
            (5101, LineKind::Palisade),
            (5102, LineKind::Wall),
            (5103, LineKind::Palisade),
        ] {
            scope.spawn(move || {
                let outcome = play(seed, Difficulty::Medium, Plan::of(line));
                assert!(outcome.winner.is_some(), "{seed}");
                assert!(outcome.minutes <= 65, "{seed}: {} minutes", outcome.minutes);
            });
        }
    });
}
