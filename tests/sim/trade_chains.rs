//! Every chain delivers what `docs/research/Task_10-economy.md`, sections 3.3, 3.4 and 8,
//! calculates. Ways are measured from outside, the numbers of the recipes stand here once more.

#[path = "common/town.rs"]
mod town;

use auenzwist_sim::data::{Kind, MINUTE, Reason, Stall, Ware, command, output_per_minute};
use auenzwist_sim::map::Land;
use auenzwist_sim::{Sim, Task};
use std::collections::BTreeMap;
use town::{first, give, order, run, town};

/// Input, output, pieces per turn, work and people by hand from section 3.3.
type Row = (Kind, Option<(Ware, i32)>, Ware, i32, i32, i32);
const ROWS: [Row; 6] = [
    (Kind::GrainField, None, Ware::Grain, 3, 272, 2),
    (Kind::Mill, Some((Ware::Grain, 4)), Ware::Flour, 4, 672, 3),
    (
        Kind::Bakery,
        Some((Ware::Flour, 3)),
        Ware::Bread,
        18,
        272,
        2,
    ),
    (Kind::FlaxField, None, Ware::Flax, 3, 272, 2),
    (Kind::Weaver, Some((Ware::Flax, 4)), Ware::Cloth, 2, 352, 2),
    (Kind::Smithy, Some((Ware::Iron, 2)), Ware::Tools, 2, 272, 2),
];

fn row(kind: Kind) -> &'static Row {
    ROWS.iter().find(|row| row.0 == kind).expect("row")
}

fn made(sim: &Sim, ware: Ware) -> i32 {
    sim.trade.stores[0].made[ware as usize]
}

#[test]
fn the_building_board_shows_the_calculated_output() {
    let board = [9, 9, 54, 9, 5, 6];
    for (row, expected) in ROWS.iter().zip(board) {
        assert_eq!(row.0.per_minute(), expected, "{:?}", row.0);
    }
    let mill = Kind::Mill.data().recipe.expect("recipe");
    let trade = auenzwist_sim::data::Trade {
        good: 0,
        load: mill.load,
        work_ticks: mill.work_ticks,
    };
    assert_eq!(output_per_minute(&trade, 2, 64), 6);
}

/// Ticks somebody of this workplace was on his way, and turns that were finished.
#[derive(Default)]
struct Watch {
    walked: i32,
    present: i32,
    idle: i32,
}

fn watch(sim: &mut Sim, ids: &[i32], ticks: i32, seen: &mut BTreeMap<i32, Watch>) {
    for _ in 0..ticks {
        run(sim, 1);
        for worker in &sim.workers {
            if !ids.contains(&worker.building) {
                continue;
            }
            let entry = seen.entry(worker.building).or_default();
            entry.present += 1;
            match worker.task {
                Task::Going | Task::Carrying => entry.walked += 1,
                Task::Working(left) if left <= 0 => entry.idle += 1,
                Task::Working(_) => {}
            }
        }
    }
}

/// With enough of everything nobody ever stands idle: whoever is not on his way works, and one
/// turn takes exactly as long as the table says.
#[test]
fn every_workshop_turns_its_time_into_the_calculated_amount() {
    for &(kind, input, output, load, work, people) in &ROWS {
        for seed in [3, 11] {
            let mut sim = town(Land::SMALL, seed, &[kind, Kind::Storehouse]);
            let id = first(&sim, kind);
            let mut seen = BTreeMap::new();
            let before = made(&sim, output);
            for _ in 0..15 {
                if let Some((ware, _)) = input {
                    give(&mut sim, 0, ware, 200);
                }
                if output != Ware::Bread {
                    give(&mut sim, 0, output, 0);
                }
                watch(&mut sim, &[id], MINUTE, &mut seen);
            }
            let watch = &seen[&id];
            assert_eq!(watch.idle, 0, "{kind:?}");
            let away = people * 15 * MINUTE - watch.present;
            assert!(
                (0..=10 * people).contains(&away),
                "{kind:?}: {away} missing"
            );
            let turns = (made(&sim, output) - before) / load;
            let possible = (watch.present - watch.walked) / work;
            assert!(turns > 10, "{kind:?}: {turns}");
            assert!(
                (possible - people..=possible).contains(&turns),
                "{kind:?}: {turns} turns of {possible}"
            );
        }
    }
}

/// Mean of both ways of one turn.
fn both_ways(watch: &Watch, turns: i32) -> i32 {
    watch.walked / turns.max(1)
}

/// Pieces of the last ware in 20 minutes against the smallest step of the chain.
fn check_chain(kinds: &[Kind], per_first: &[i32]) {
    for seed in [3, 11, 20] {
        let mut wanted = kinds.to_vec();
        wanted.push(Kind::Storehouse);
        let mut sim = town(Land::SMALL, seed, &wanted);
        let ids: Vec<i32> = kinds.iter().map(|&kind| first(&sim, kind)).collect();
        run(&mut sim, 5 * MINUTE);
        let before: Vec<i32> = kinds.iter().map(|&k| made(&sim, row(k).2)).collect();
        let mut seen = BTreeMap::new();
        for _ in 0..20 {
            // Nothing the last step makes may fill the store.
            let last = row(kinds[kinds.len() - 1]).2;
            if last != Ware::Bread {
                give(&mut sim, 0, last, 0);
            }
            watch(&mut sim, &ids, MINUTE, &mut seen);
        }
        // All steps as pieces of the first ware.
        let mut smallest = i32::MAX;
        for (at, &kind) in kinds.iter().enumerate() {
            let &(_, input, output, load, work, people) = row(kind);
            let turns = (made(&sim, output) - before[at]) / load;
            let way = both_ways(&seen[&ids[at]], turns);
            let pieces = input.map_or(load, |(_, needed)| needed);
            smallest = smallest.min(20 * MINUTE * pieces * people / (work + way));
        }
        let last = kinds.len() - 1;
        let got = made(&sim, row(kinds[last]).2) - before[last];
        let expected = smallest * per_first[0] / per_first[1];
        assert!(
            (got - expected).abs() * 100 <= expected * 7,
            "{kinds:?}, seed {seed}: {got} instead of {expected}"
        );
    }
}

#[test]
fn grain_becomes_the_calculated_amount_of_bread() {
    check_chain(&[Kind::GrainField, Kind::Mill, Kind::Bakery], &[6, 1]);
}

#[test]
fn flax_becomes_the_calculated_amount_of_cloth() {
    check_chain(&[Kind::FlaxField, Kind::Weaver], &[1, 2]);
}

#[test]
fn nothing_is_made_out_of_nothing() {
    let kinds = [Kind::Mill, Kind::Bakery, Kind::Weaver, Kind::Smithy];
    let mut sim = town(Land::SMALL, 3, &kinds);
    // Exactly one piece less than a turn needs.
    give(&mut sim, 0, Ware::Grain, 3);
    give(&mut sim, 0, Ware::Flour, 2);
    give(&mut sim, 0, Ware::Flax, 3);
    give(&mut sim, 0, Ware::Iron, 1);
    run(&mut sim, 5 * MINUTE);
    assert_eq!(sim.trade.stores[0].made, [0; 12]);
    for kind in kinds {
        let building = sim.building(first(&sim, kind)).expect("building");
        assert_eq!(building.stall, Stall::NoMaterial, "{kind:?}");
    }
    give(&mut sim, 0, Ware::Grain, 4);
    run(&mut sim, 5 * MINUTE);
    assert_eq!(made(&sim, Ware::Flour), 4);
}

#[test]
fn people_without_material_go_where_they_are_needed() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Mill, Kind::Woodcutter]);
    let (mill, wood) = (first(&sim, Kind::Mill), first(&sim, Kind::Woodcutter));
    // Only three hands: the mill is older and would keep them all.
    sim.players[0].residents = 3;
    let at_work = |sim: &Sim, id| sim.workers.iter().filter(|w| w.building == id).count();
    run(&mut sim, 20);
    assert_eq!(at_work(&sim, mill), 3);
    run(&mut sim, MINUTE);
    assert!(at_work(&sim, wood) > 0, "nobody cuts wood");
    give(&mut sim, 0, Ware::Grain, 100);
    run(&mut sim, MINUTE);
    assert_eq!(at_work(&sim, mill), 3);
}

#[test]
fn a_full_store_fills_the_workshop_and_then_stops_it() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Weaver]);
    let id = first(&sim, Kind::Weaver);
    let limit = 200;
    give(&mut sim, 0, Ware::Cloth, limit);
    for _ in 0..10 {
        give(&mut sim, 0, Ware::Flax, 100);
        run(&mut sim, MINUTE);
    }
    let building = sim.building(id).expect("weaver");
    assert_eq!(building.stall, Stall::StorageFull);
    assert!((6..=10).contains(&building.ready), "{}", building.ready);
    assert_eq!(sim.trade.stores[0].wares[3], limit);
    // Room again: what lies ready comes out, and work goes on.
    give(&mut sim, 0, Ware::Cloth, 0);
    run(&mut sim, 3 * MINUTE);
    assert!(sim.trade.stores[0].wares[3] > 10);
    assert_eq!(sim.building(id).expect("weaver").stall, Stall::None);
}

#[test]
fn a_smithy_makes_what_is_ordered_and_leaves_iron_for_knights() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Smithy, Kind::Storehouse]);
    let id = first(&sim, Kind::Smithy);
    give(&mut sim, 0, Ware::Iron, 200);
    run(&mut sim, 15 * MINUTE);
    assert_eq!(sim.trade.stores[0].wares[4], 20, "tools");
    let iron = sim.players[0].goods[2];
    // Three loads may lie in the smithy besides, and iron for three more.
    assert!(iron >= 200 - 20 - 10 - 6, "{iron}");
    assert_eq!(order(&mut sim, command::MAKE, id, 1, 0), Reason::Ok);
    run(&mut sim, 15 * MINUTE);
    assert_eq!(sim.trade.stores[0].wares[5], 24, "arms");
    assert_eq!(
        order(&mut sim, command::MAKE, id, 2, 0),
        Reason::UnknownTarget
    );
    let field = first(&sim, Kind::House);
    assert_eq!(
        order(&mut sim, command::MAKE, field, 1, 0),
        Reason::UnknownTarget
    );
}

#[test]
fn a_mill_stands_only_at_the_water() {
    let mut sim = town(Land::SMALL, 3, &[]);
    sim.players[0].goods = [200; 5];
    let (x, y) = sim.map.castles[0];
    let dry = (y + 9..y + 20)
        .flat_map(|ty| (x - 8..x + 16).map(move |tx| (tx, ty)))
        .find(|&(tx, ty)| {
            sim.can_place(0, Kind::Market.id(), tx, ty, 0) == Reason::Ok
                && sim.can_place(0, Kind::Mill.id(), tx, ty, 0) != Reason::Ok
        });
    let (tx, ty) = dry.expect("a dry meadow");
    assert_eq!(
        sim.can_place(0, Kind::Mill.id(), tx, ty, 0),
        Reason::NeedsShore
    );
    let (tx, ty) = sim.find_place(0, Kind::Mill).expect("shore");
    assert_eq!(sim.can_place(0, Kind::Mill.id(), tx, ty, 0), Reason::Ok);
}
