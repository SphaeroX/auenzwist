//! Whole matches of somebody who uses all kinds of troops: he looks at the hostile army and
//! sends for whoever beats it, and he breaks the castle with sappers. The players who only know
//! the first three kinds are in `land_balance.rs`.
//! `PACING_SEEDS=5000-5120 cargo test --release --test war_balance -- --ignored --nocapture`

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, MINUTE, Reason, Troop, command};
use auenzwist_sim::map::Land;
use builder::{Builder, STYLES};

/// Longer than any sensible match.
const LIMIT: i32 = 90 * MINUTE;

fn count(sim: &Sim, kind: Kind) -> usize {
    let own = sim.buildings.iter().filter(|b| b.owner == 0);
    own.filter(|building| building.kind == kind).count()
}

/// Every other squad is an answer. Everything else is left to the common player.
fn think(builder: &Builder, sim: &mut Sim) {
    if sim.tick % 40 != 0 {
        return;
    }
    if count(sim, Kind::Storehouse) > 0 {
        for kind in [Kind::Smithy, Kind::GrainField] {
            if count(sim, kind) == 0
                && let Some((x, y)) = sim.find_place(0, kind)
            {
                sim.command(0, command::BUILD, kind.id(), x, y, 0);
            }
        }
    }
    let squads = sim.squads.iter().filter(|squad| squad.owner == 0);
    let sappers = squads.clone().filter(|squad| squad.kind == Troop::Sapper);
    let (squads, sappers) = (squads.count(), sappers.count());
    if squads >= 3 && squads % 2 == 1 {
        let strength = |kind: Troop| -> i32 {
            let men = sim.soldiers.iter().filter(|man| man.owner == 1);
            let men = men.filter(|man| man.kind == kind).count() as i32;
            men * kind.data().hp
        };
        let most = Troop::EVERY.iter().max_by_key(|&&kind| strength(kind));
        let answer = most.expect("kinds").data().counter;
        let wanted = if squads >= 5 && sappers == 0 {
            Troop::Sapper
        } else {
            answer
        };
        let mut own = sim.buildings.iter().filter(|b| b.owner == 0);
        let barracks = own.find(|b| b.kind == Kind::Barracks && b.is_finished());
        if let Some((id, true)) = barracks.map(|b| (b.id, b.queue.is_empty())) {
            let answer = sim.command(0, command::TRAIN, id, wanted.id(), 0, 0);
            debug_assert_ne!(answer, Reason::UnknownTarget);
        }
    }
    builder.think(sim);
}

/// Winner, length in minutes and what became of the flights: rallied, gone.
fn play(seed: u32, difficulty: Difficulty) -> (Option<usize>, i32, [usize; 2]) {
    let builder = Builder {
        knights: true,
        refills: false,
        peace: false,
        style: STYLES[0],
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(difficulty));
    let mut fleeing: Vec<i32> = Vec::new();
    let mut flights = [0, 0];
    while sim.winner.is_none() && sim.tick < LIMIT {
        think(&builder, &mut sim);
        sim.tick();
        sim.events.clear();
        fleeing.retain(|&id| match sim.squad(id) {
            Some(squad) if squad.flees => true,
            Some(_) => {
                flights[0] += 1;
                false
            }
            None => {
                flights[1] += 1;
                false
            }
        });
        for squad in sim.squads.iter().filter(|squad| squad.flees) {
            if !fleeing.contains(&squad.id) {
                fleeing.push(squad.id);
            }
        }
    }
    (sim.winner, sim.tick / MINUTE, flights)
}

#[test]
#[ignore = "long balance report"]
fn wins() {
    let range = std::env::var("PACING_SEEDS").unwrap_or_else(|_| "5000-5024".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse::<u32>().expect("from")..to.parse::<u32>().expect("to");
    for &level in Difficulty::ALL {
        let results: Vec<_> = std::thread::scope(|scope| {
            let matches: Vec<_> = seeds
                .clone()
                .map(|seed| scope.spawn(move || play(seed, level)))
                .collect();
            let results = matches.into_iter().map(|result| result.join());
            results.map(|result| result.expect("match")).collect()
        });
        let won = results.iter().filter(|result| result.0 == Some(0)).count();
        let mut minutes: Vec<i32> = results.iter().map(|result| result.1).collect();
        minutes.sort_unstable();
        let sum = |at: usize| results.iter().map(|result| result.2[at]).sum::<usize>();
        println!(
            "{level:?}: {won} of {} won, median {} min, longest {} min; {} rallied, {} gone",
            results.len(),
            minutes[minutes.len() / 2],
            minutes[minutes.len() - 1],
            sum(0),
            sum(1),
        );
    }
}
