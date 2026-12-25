//! Whoever only steps to and fro counts as stuck, although he moves.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Order, Troop, command};
use auenzwist_sim::math::{Point, TURN, UNIT};
use common::{SEED, quiet};

/// The last man of a squad on hold, with his place where he stands. Returns the squad.
fn lone_man(sim: &mut Sim, kind: Troop, pos: Point) -> i32 {
    let id = sim.spawn_squad(0, kind, pos);
    let first = sim.soldiers.iter().position(|man| man.squad == id);
    sim.soldiers.truncate(first.expect("man") + 1);
    sim.command(0, command::HOLD, id, 1, 0, 0);
    sim.soldiers.last_mut().expect("man").pos = pos;
    // A single man has his place 190 before the middle of the squad.
    let squad = sim.squads.last_mut().expect("squad");
    squad.anchor = pos.offset(squad.facing + TURN / 2, 190);
    squad.target = squad.anchor;
    id
}

/// South of the castle the way ahead changes at the edge of a tile: from one side it leads
/// straight on, from the other one a comrade stands in the way, and a side step leads back.
#[test]
fn an_archer_behind_the_castle_does_not_step_to_and_fro_for_ever() {
    let mut sim = quiet(SEED);
    let (x, y) = sim.map.castles[0];
    let at = |dx: i32, dy: i32| Point::new(x * UNIT + dx, y * UNIT + dy);
    let comrades = [
        (989, 8894),
        (715, 8896),
        (554, 9413),
        (448, 8961),
        (776, 9156),
        (710, 8675),
        (1205, 8559),
        (839, 8402),
    ];
    for (dx, dy) in comrades {
        lone_man(&mut sim, Troop::Spearman, at(dx, dy));
    }
    let late = lone_man(&mut sim, Troop::Archer, at(925, 9067));
    let squad = sim.squads.last_mut().expect("squad");
    squad.order = Order::Idle;
    squad.anchor = at(-725, -512);
    squad.target = squad.anchor;
    for _ in 0..400 {
        sim.tick();
    }
    let man = sim.soldiers.iter().find(|man| man.squad == late);
    let place = man.expect("man").pos;
    assert!(place.within(at(-725, -512), UNIT), "{place:?}");
}
