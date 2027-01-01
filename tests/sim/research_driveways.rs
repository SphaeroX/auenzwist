//! Moats beside a gate whose way leads from west to east: loading must not take water away.
//! `docs/research/Task_18-research.md`, section 5.2, F3a.

#[path = "common/field_with_research.rs"]
mod common;
#[path = "common/stronghold.rs"]
mod stronghold;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Reason, command};
use auenzwist_sim::walls::WallPart;
use common::run;
use stronghold::{MOATS, Tile, dig, drawn, tile};

/// A gate in a row of palisades from north to south, water across its southern end.
fn gate_to_the_side() -> (Sim, Tile) {
    let (mut sim, (x, y)) = drawn(&MOATS);
    for (row, part) in [
        (y - 1, WallPart::Palisade),
        (y, WallPart::PalisadeGate),
        (y + 1, WallPart::Palisade),
    ] {
        sim.put_piece(0, x, row, part);
    }
    let (from, to) = ((x - 2, y + 3), (x + 2, y + 3));
    assert_eq!(dig(&mut sim, 0, from, to), Reason::Ok);
    run(&mut sim, 200);
    (sim, (x, y))
}

fn water(sim: &Sim) -> Vec<u32> {
    let research = sim.research.as_ref().expect("research");
    let moats = research.strongholds.moats.iter();
    moats.flat_map(|moat| moat.tiles.clone()).collect()
}

#[test]
fn loading_keeps_the_water_beside_a_gate_that_leads_sideways() {
    let (mut sim, (x, y)) = gate_to_the_side();
    let all: Vec<u32> = (x - 2..=x + 2)
        .map(|column| tile(&sim, (column, y + 3)) as u32)
        .collect();
    assert_eq!(water(&sim), all);
    let save = sim.save();
    let mut loaded = Sim::load(&save).expect("sound");
    assert_eq!(water(&loaded), all);
    assert_eq!(loaded.save(), save);
    run(&mut sim, 300);
    run(&mut loaded, 300);
    assert_eq!(loaded.save(), sim.save());
}

/// Once its neighbours are gone the gate leads from north to south, and the water before it goes
/// at once, not with the next change of the ways.
#[test]
fn a_gate_that_turns_gets_its_driveway_at_once() {
    let (mut sim, (x, y)) = gate_to_the_side();
    for row in [y - 1, y + 1] {
        let place = tile(&sim, (x, row)) as u32;
        let piece = sim.walls.pieces.iter().find(|piece| piece.tile == place);
        let id = piece.expect("a piece").id;
        let done = sim.command(0, command::DEMOLISH, id, 0, 0, 0);
        assert_eq!(done, Reason::Ok);
    }
    let dry = tile(&sim, (x, y + 3)) as u32;
    assert!(!water(&sim).contains(&dry));
    let save = sim.save();
    assert_eq!(Sim::load(&save).expect("sound").save(), save);
}

/// Pieces that go elsewhere change the order of all others.
#[test]
fn walls_that_go_elsewhere_leave_the_water_alone() {
    let (mut sim, (x, y)) = drawn(&MOATS);
    let far = [x - 7, x - 6, x - 5, x - 4]
        .map(|column| sim.put_piece(0, column, y - 6, WallPart::Palisade));
    for piece in &mut sim.walls.pieces {
        piece.line = far[0];
    }
    for (row, part) in [
        (y - 1, WallPart::Palisade),
        (y, WallPart::PalisadeGate),
        (y + 1, WallPart::Palisade),
    ] {
        sim.put_piece(0, x, row, part);
    }
    let (from, to) = ((x - 2, y + 3), (x + 2, y + 3));
    assert_eq!(dig(&mut sim, 0, from, to), Reason::Ok);
    run(&mut sim, 200);
    let before = water(&sim);
    assert_eq!(before.len(), 5);
    let done = sim.command(0, command::DEMOLISH, far[0], 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    assert_eq!(sim.walls.pieces.len(), 3);
    assert_eq!(water(&sim), before);
}
