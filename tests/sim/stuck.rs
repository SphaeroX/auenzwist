//! Matches in which a knight once hung at the storm on the castle.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Activity, Difficulty, MINUTE, Order};
use auenzwist_sim::math::UNIT;
use builder::{Builder, STYLES};
use std::collections::BTreeMap;

/// Whoever has an order to go somewhere but neither moves nor fights for 40 seconds.
fn stuck_men(seed: u32) -> Vec<String> {
    const PATIENCE: i32 = 400;
    let player = Builder {
        knights: true,
        refills: false,
        peace: false,
        style: STYLES[0],
    };
    let mut sim = Sim::new(seed, Difficulty::Medium);
    let mut since = BTreeMap::new();
    let mut found = Vec::new();
    while sim.winner.is_none() && sim.tick < 45 * MINUTE {
        player.think(&mut sim);
        sim.tick();
        if sim.tick % 10 != 0 {
            continue;
        }
        for man in &sim.soldiers {
            let Some(squad) = sim.squad(man.squad) else {
                continue;
            };
            let is_busy = matches!(man.activity, Activity::Fight | Activity::Shoot);
            let has_way = matches!(squad.order, Order::Move | Order::Attack | Order::Retreat);
            let is_lost = !man.pos.within(squad.anchor, 3 * UNIT);
            let entry = since.entry(man.id).or_insert((man.pos, sim.tick));
            let is_fine = is_busy || !(has_way || is_lost);
            if is_fine || !entry.0.within(man.pos, 3 * UNIT / 2) {
                *entry = (man.pos, sim.tick);
            } else if sim.tick - entry.1 == PATIENCE {
                found.push(format!("{seed} at {}: {man:?} of {squad:?}", sim.tick));
            }
        }
    }
    found
}

#[test]
fn nobody_hangs_at_the_storm_on_two_maps_that_were_known_for_it() {
    std::thread::scope(|scope| {
        for seed in [1061, 3159] {
            scope.spawn(move || {
                let found = stuck_men(seed);
                assert!(found.is_empty(), "{found:#?}");
            });
        }
    });
}
