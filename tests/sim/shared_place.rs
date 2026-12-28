//! Squads without an order come to rest, even if they stand on top of each other.

mod common;

use auenzwist_sim::data::{Troop, command};
use auenzwist_sim::math::Point;
use auenzwist_sim::{Sim, Squad};
use common::{SEED, meadow, quiet, run};
use std::collections::BTreeMap;

fn squad_mut(sim: &mut Sim, id: i32) -> &mut Squad {
    let mut squads = sim.squads.iter_mut();
    squads.find(|squad| squad.id == id).expect("squad")
}

/// Several squads whose places lie on top of each other, as after a halt in a narrow pass. Not
/// everybody can have his place, but in the end everybody stands.
#[test]
fn squads_that_share_a_place_come_to_rest() {
    for kinds in [
        [Troop::Spearman, Troop::Spearman, Troop::Spearman],
        [Troop::Spearman, Troop::Archer, Troop::FootKnight],
        [Troop::Archer, Troop::Archer, Troop::Spearman],
        [Troop::MountedKnight, Troop::ShieldBearer, Troop::Sapper],
    ] {
        for shift in [0, 150, 400] {
            let mut sim = quiet(SEED);
            let place = meadow(&sim);
            for (at, kind) in kinds.into_iter().enumerate() {
                let id = sim.spawn_squad(0, kind, place);
                sim.command(0, command::HOLD, id, 1, 0, 0);
                let squad = squad_mut(&mut sim, id);
                squad.anchor = place.offset(0, shift * at as i32);
                squad.target = squad.anchor;
                sim.command(0, command::SET_FORMATION, id, 0, 0, 0);
            }
            run(&mut sim, 800);
            let mut steps: BTreeMap<i32, (Point, i32)> = BTreeMap::new();
            for _ in 0..200 {
                run(&mut sim, 1);
                for man in &sim.soldiers {
                    let entry = steps.entry(man.id).or_insert((man.pos, 0));
                    if entry.0 != man.pos {
                        *entry = (man.pos, entry.1 + 1);
                    }
                }
            }
            let restless = steps.values().filter(|entry| entry.1 > 20).count();
            assert_eq!(restless, 0, "{kinds:?}, {shift} apart");
        }
    }
}
