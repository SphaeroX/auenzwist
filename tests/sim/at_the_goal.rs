//! Changing places helps only those who get closer to their goal by it.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Order, Troop, command};
use auenzwist_sim::math::{Point, TURN, UNIT};
use common::{SEED, meadow, quiet};

/// The last man of a squad, exactly at this point. Returns the squad.
fn lone_man(sim: &mut Sim, pos: Point, place: Point) -> i32 {
    let id = sim.spawn_squad(0, Troop::Spearman, pos);
    let first = sim.soldiers.iter().position(|man| man.squad == id);
    sim.soldiers.truncate(first.expect("man") + 1);
    sim.command(0, command::HOLD, id, 1, 0, 0);
    sim.soldiers.last_mut().expect("man").pos = pos;
    // A single man has his place 190 before the middle of the squad.
    let squad = sim.squads.last_mut().expect("squad");
    squad.anchor = place.offset(squad.facing + TURN / 2, 190);
    squad.target = squad.anchor;
    id
}

/// He cannot reach his place, because comrades stand all around it. Whoever stands beyond it
/// is no help and keeps his own place.
#[test]
fn nobody_pushes_a_comrade_away_who_stands_beyond_the_goal() {
    let mut sim = quiet(SEED);
    let goal = meadow(&sim);
    let own = goal.offset(0, 100);
    let ring: Vec<(i32, Point)> = [(TURN / 2, 130), (182, 165), (-182, 165)]
        .into_iter()
        .map(|(turn, distance)| {
            let place = goal.offset(turn, distance);
            (lone_man(&mut sim, place, place), place)
        })
        .collect();
    let late = lone_man(&mut sim, own, goal);
    sim.squads.last_mut().expect("squad").order = Order::Idle;
    let mut moved = 0;
    for _ in 0..100 {
        sim.tick();
        for (squad, place) in &ring {
            let man = sim.soldiers.iter().find(|man| man.squad == *squad);
            moved += usize::from(!man.expect("man").pos.within(*place, 20));
        }
    }
    let late = sim.soldiers.iter().find(|man| man.squad == late);
    assert!(late.expect("man").pos.within(goal, UNIT));
    assert_eq!(moved, 0, "steps that comrades stood away from their places");
}
