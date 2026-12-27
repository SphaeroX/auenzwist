//! The bottleneck is named with its first cause: `docs/research/Task_10-economy.md`, section 8.

#[path = "common/town.rs"]
mod town;

use auenzwist_sim::data::{Kind, MINUTE, Shortage, Ware};
use auenzwist_sim::map::Land;
use auenzwist_sim::{Lack, Sim};
use town::{first, give, put, run, town};

fn lacks(sim: &mut Sim) -> Vec<Lack> {
    sim.lacks(0)
}

fn bakery(more: &[Kind]) -> Sim {
    let mut kinds = vec![Kind::Bakery];
    kinds.extend(more);
    let mut sim = town(Land::SMALL, 3, &kinds);
    run(&mut sim, 100);
    sim
}

fn only(sim: &mut Sim) -> Lack {
    let all = lacks(sim);
    assert_eq!(all.len(), 1, "{all:?}");
    all[0]
}

#[test]
fn a_bakery_without_a_mill_names_the_mill() {
    let mut sim = bakery(&[]);
    let lack = only(&mut sim);
    assert_eq!(lack.stalled, first(&sim, Kind::Bakery));
    assert_eq!((lack.ware, lack.cause), (Ware::Flour, Shortage::NoBuilding));
    assert_eq!((lack.kind, lack.building), (Kind::Mill, None));
}

#[test]
fn with_a_mill_but_no_field_the_field_is_named() {
    let mut sim = bakery(&[Kind::Mill]);
    let all = lacks(&mut sim);
    let bakery = first(&sim, Kind::Bakery);
    let lack = all.iter().find(|l| l.stalled == bakery).expect("bakery");
    assert_eq!((lack.ware, lack.cause), (Ware::Grain, Shortage::NoBuilding));
    assert_eq!((lack.kind, lack.building), (Kind::GrainField, None));
}

#[test]
fn a_field_without_people_is_named_with_its_place() {
    let mut sim = bakery(&[Kind::Mill, Kind::GrainField]);
    let field = first(&sim, Kind::GrainField);
    // Nobody is left for the field.
    sim.players[0].residents = 0;
    run(&mut sim, 20);
    let all = lacks(&mut sim);
    assert!(!all.is_empty());
    for lack in all {
        assert_eq!((lack.ware, lack.cause), (Ware::Grain, Shortage::NoWorkers));
        assert_eq!((lack.kind, lack.building), (Kind::GrainField, Some(field)));
    }
}

#[test]
fn a_mill_that_is_being_built_is_named_as_such() {
    let mut sim = bakery(&[]);
    let (x, y) = sim.find_place(0, Kind::Mill).expect("shore");
    let mill = sim.add_building(0, Kind::Mill, x, y, 0, false);
    let lack = only(&mut sim);
    assert_eq!(lack.cause, Shortage::UnderConstruction);
    assert_eq!((lack.kind, lack.building), (Kind::Mill, Some(mill)));
}

/// One field gives 9 flax at most, two weavers want 2 * 4 pieces * 2 people * 600 / 480 = 20.
#[test]
fn too_little_is_named_with_need_and_supply() {
    let kinds = [Kind::FlaxField, Kind::Weaver, Kind::Weaver];
    let mut sim = town(Land::SMALL, 3, &kinds);
    let mut seen = 0;
    for _ in 0..6 * MINUTE / 10 {
        run(&mut sim, 10);
        for lack in lacks(&mut sim) {
            if lack.cause != Shortage::TooLittle {
                continue;
            }
            seen += 1;
            assert_eq!((lack.ware, lack.kind), (Ware::Flax, Kind::FlaxField));
            assert_eq!(lack.need, 20);
            assert!((4..=10).contains(&lack.supply), "{}", lack.supply);
        }
    }
    assert!(seen > 20, "{seen}");
}

#[test]
fn a_smithy_without_iron_names_the_mine() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Smithy]);
    run(&mut sim, 100);
    let lack = only(&mut sim);
    assert_eq!((lack.ware, lack.cause), (Ware::Iron, Shortage::NoBuilding));
    assert_eq!(lack.kind, Kind::IronMine);
    give(&mut sim, 0, Ware::Iron, 50);
    run(&mut sim, 200);
    assert_eq!(lacks(&mut sim), []);
}

#[test]
fn nothing_is_missing_where_everything_runs() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Mill, Kind::Weaver]);
    for ware in [Ware::Grain, Ware::Flax] {
        give(&mut sim, 0, ware, 150);
    }
    for _ in 0..30 {
        run(&mut sim, 100);
        assert_eq!(lacks(&mut sim), []);
    }
    // The other side has troubles of its own.
    put(&mut sim, 1, Kind::Bakery);
    run(&mut sim, 100);
    assert_eq!(lacks(&mut sim), []);
    assert_eq!(sim.lacks(1).len(), 1);
}
