//! One man alone against comrades who stand at rest in his way.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Kind, Order, Troop, command};
use auenzwist_sim::math::{Point, TURN, UNIT};
use common::{SEED, meadow, quiet};

/// The last man of a squad, at rest exactly at this point. Returns the squad.
fn lone_man(sim: &mut Sim, kind: Troop, pos: Point) -> i32 {
    let id = sim.spawn_squad(0, kind, pos);
    let first = sim.soldiers.iter().position(|man| man.squad == id);
    sim.soldiers.truncate(first.expect("man") + 1);
    sim.command(0, command::HOLD, id, 1, 0, 0);
    let man = sim.soldiers.last_mut().expect("man");
    man.pos = pos;
    // A single man has his place 190 before the middle of the squad.
    let squad = sim.squads.last_mut().expect("squad");
    squad.anchor = pos.offset(squad.facing + TURN / 2, 190);
    squad.target = squad.anchor;
    id
}

fn place_of(sim: &Sim, squad: i32) -> Point {
    let man = sim.soldiers.iter().find(|man| man.squad == squad);
    man.expect("man").pos
}

/// The comrades leave no gap, but stand further away than he gets with one step.
#[test]
fn a_slow_man_gets_out_of_a_ring_of_comrades() {
    const RING: i32 = 8;
    for kind in [Troop::FootKnight, Troop::Spearman, Troop::Archer] {
        for distance in (200..=250).step_by(10) {
            let mut sim = quiet(SEED);
            let middle = meadow(&sim);
            for turn in 0..RING {
                let place = middle.offset(turn * TURN / RING, distance);
                lone_man(&mut sim, Troop::Spearman, place);
            }
            let late = lone_man(&mut sim, kind, middle);
            let end = Point::new(middle.x, middle.y + 5 * UNIT);
            sim.command(0, command::MOVE, late, end.x, end.y, 0);
            for _ in 0..200 {
                sim.tick();
            }
            let place = place_of(&sim, late);
            assert!(
                place.within(end, UNIT),
                "{kind:?} in a ring of {distance}: {place:?}, on the way to {end:?}"
            );
        }
    }
}

/// The straight way cuts the corner of a house, and comrades stand on the way around it.
#[test]
fn a_man_gets_around_a_corner_where_comrades_stand() {
    let mut sim = quiet(SEED);
    let (x, y) = meadow(&sim).tile();
    sim.add_building(0, Kind::House, x, y, 0, true);
    let at = |dx: i32, dy: i32| Point::new(x * UNIT + dx, y * UNIT + dy);
    for (dx, dy) in [(-187, 14), (25, -254), (-265, -184)] {
        lone_man(&mut sim, Troop::Spearman, at(dx, dy));
    }
    let late = lone_man(&mut sim, Troop::Archer, at(-52, 157));
    // He has lost his squad, which waits behind the corner.
    let squad = sim.squads.last_mut().expect("squad");
    squad.order = Order::Idle;
    squad.anchor = at(1636, -2793).offset(squad.facing + TURN / 2, 190);
    squad.target = squad.anchor;
    for _ in 0..200 {
        sim.tick();
    }
    let place = place_of(&sim, late);
    assert!(place.within(at(1636, -2793), UNIT), "{place:?}");
}

/// Beside a corner the way ahead looks different from every place. Two men on the same way must
/// not take each other's place again and again because of that.
#[test]
fn two_men_at_a_corner_do_not_change_places_for_ever() {
    let mut sim = quiet(SEED);
    let (x, y) = meadow(&sim).tile();
    for dx in [0, 2, 4] {
        sim.add_building(0, Kind::House, x + dx, y, 0, true);
    }
    let at = |dx: i32, dy: i32| Point::new(x * UNIT + dx, y * UNIT + dy);
    let end = at(5 * UNIT / 2, -3 * UNIT / 2);
    let places = [at(-184, 86), at(-34, 153)];
    let men = places.map(|place| {
        let id = lone_man(&mut sim, Troop::Archer, place);
        let squad = sim.squads.last_mut().expect("squad");
        squad.order = Order::Idle;
        squad.anchor = end.offset(squad.facing + TURN / 2, 190);
        squad.target = squad.anchor;
        id
    });
    // At first both are stuck in a throng, until they are about to push through.
    for dy in -4..=4 {
        for dx in -4..=4 {
            let place = Point::new(places[0].x + dx * 200, places[0].y + dy * 200);
            if places.iter().all(|other| !other.within(place, 150)) {
                lone_man(&mut sim, Troop::Spearman, place);
            }
        }
    }
    for _ in 0..10 {
        sim.tick();
    }
    sim.squads.truncate(2);
    sim.soldiers.truncate(2);
    for (man, place) in sim.soldiers.iter_mut().zip(places) {
        man.pos = place;
    }
    for _ in 0..200 {
        sim.tick();
    }
    for id in men {
        let place = place_of(&sim, id);
        assert!(place.within(end, UNIT), "{place:?}, on the way to {end:?}");
    }
}

/// One comrade is enough to lock somebody in at a wall, although he stands well to the side.
#[test]
fn a_man_at_a_wall_gets_past_a_comrade_at_the_corner() {
    let mut sim = quiet(SEED);
    let (x, y) = meadow(&sim).tile();
    for dx in [0, 2] {
        sim.add_building(0, Kind::House, x + dx, y, 0, true);
    }
    let at = |dx: i32, dy: i32| Point::new(x * UNIT + dx, y * UNIT + dy);
    lone_man(&mut sim, Troop::Spearman, at(-42, -77));
    let late = lone_man(&mut sim, Troop::FootKnight, at(-5, 72));
    let end = at(5 * UNIT / 2, -UNIT / 2);
    let squad = sim.squads.last_mut().expect("squad");
    squad.order = Order::Idle;
    squad.anchor = end.offset(squad.facing + TURN / 2, 190);
    squad.target = squad.anchor;
    for _ in 0..200 {
        sim.tick();
    }
    let place = place_of(&sim, late);
    assert!(place.within(end, UNIT), "{place:?}, on the way to {end:?}");
}
