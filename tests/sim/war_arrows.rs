//! The arc of an arrow, worked out by hand. It is only for the eye, but every machine must draw
//! the same one.

mod common;
#[path = "common/war.rs"]
mod war;

use auenzwist_sim::data::{Kind, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::{Arc, Sim};
use common::{meadow, put, quiet, run};
use war::{lone_man, terrace};

/// Seven tiles are 28 m, an eighth of that is the height of the arc. From 11.40 m to 11.10 m in
/// eleven steps. After five: 1140 - 30 x 5 / 11 = 1127, and 4 x 350 x 5 x 6 / 121 = 347 above.
#[test]
fn an_arc_over_seven_tiles() {
    let arc = Arc {
        start: 1_140,
        end: 1_110,
        apex: 350,
    };
    let heights: Vec<i32> = [0, 1, 5, 6, 10, 11].map(|step| arc.height(step, 11)).into();
    assert_eq!(heights, [1_140, 1_253, 1_474, 1_471, 1_228, 1_110]);
}

/// The first arrow somebody shoots.
fn first_arrow(sim: &mut Sim) -> usize {
    for _ in 0..200 {
        run(sim, 1);
        if !sim.projectiles.is_empty() {
            return 0;
        }
    }
    panic!("nobody shot");
}

fn duel(west: i32, east: i32, gap: i32) -> Sim {
    let mut sim = quiet(7);
    let middle = meadow(&sim);
    terrace(&mut sim, middle, west, east);
    let archer = Point::new(middle.x - gap / 2, middle.y);
    let target = Point::new(middle.x + gap / 2, middle.y);
    lone_man(&mut sim, 0, Troop::Archer, archer);
    let id = lone_man(&mut sim, 1, Troop::Spearman, target);
    sim.command(1, command::HOLD, id, 1, 0, 0);
    sim
}

/// Shot from the shoulder at 1.40 m, meant for the chest at 1.10 m. Six tiles are 24 m, so the
/// arc is 3 m high and the flight takes 6144 / 700 + 1 = 9 steps.
#[test]
fn an_archer_shoots_from_the_ground_he_stands_on() {
    let mut sim = duel(1_000, 1_000, 6 * UNIT);
    let at = first_arrow(&mut sim);
    let arrow = &sim.projectiles[at];
    // Both have only put their feet in order.
    assert!((arrow.from.dist(arrow.to) - 6 * UNIT).abs() < 8);
    assert_eq!(arrow.duration, 9);
    let flat = Arc {
        start: 1_140,
        end: 1_110,
        apex: 300,
    };
    assert_eq!(sim.arc(arrow), flat);

    let mut sim = duel(1_400, 1_000, 6 * UNIT);
    let at = first_arrow(&mut sim);
    let arc = sim.arc(&sim.projectiles[at]);
    assert_eq!((arc.start, arc.end), (1_540, 1_110));
}

/// Three tiles are 12 m: an arc of 1.50 m. Closer than 4.80 m it is always 60 cm.
#[test]
fn short_shots_fly_flat() {
    for (gap, apex) in [(3 * UNIT, 150), (UNIT, 60)] {
        let mut sim = duel(1_000, 1_000, gap);
        let at = first_arrow(&mut sim);
        assert_eq!(sim.arc(&sim.projectiles[at]).apex, apex, "{gap}");
    }
}

#[test]
fn a_tower_shoots_from_its_top() {
    let mut sim = quiet(7);
    let tower = put(&mut sim, 0, Kind::Tower);
    let middle = sim.building(tower).expect("tower").center();
    terrace(&mut sim, middle, 1_000, 1_000);
    let place = Point::new(middle.x + 4 * UNIT, middle.y);
    let id = lone_man(&mut sim, 1, Troop::Spearman, place);
    sim.command(1, command::HOLD, id, 1, 0, 0);
    let at = first_arrow(&mut sim);
    let arc = sim.arc(&sim.projectiles[at]);
    assert_eq!((arc.start, arc.end), (1_600, 1_110));
}

/// Halfway along an edge the ground is halfway between its corners.
#[test]
fn the_ground_between_the_corners_of_a_tile() {
    let mut sim = quiet(7);
    let size = sim.map.size;
    for (x, y, height) in [(4, 5, 1_000), (5, 5, 1_200), (4, 6, 1_400), (5, 6, 2_000)] {
        sim.map.heights[(y * (size + 1) + x) as usize] = height;
    }
    let at = |x: i32, y: i32| sim.ground_at(Point::new(4 * UNIT + x, 5 * UNIT + y));
    assert_eq!(at(0, 0), 1_000);
    assert_eq!(at(UNIT / 2, 0), 1_100);
    assert_eq!(at(0, UNIT / 2), 1_200);
    // A quarter of 1000 + 1200 + 1400 + 2000.
    assert_eq!(at(UNIT / 2, UNIT / 2), 1_400);
    // At the far edge of the land there is no further corner.
    let last = size * UNIT - 1;
    sim.ground_at(Point::new(last, last));
}

/// An arrow misses whoever has moved on.
#[test]
fn an_arrow_misses_who_has_gone() {
    let mut sim = duel(1_000, 1_000, 6 * UNIT);
    first_arrow(&mut sim);
    let target = |sim: &Sim| sim.soldiers.iter().position(|s| s.owner == 1).expect("man");
    let at = target(&sim);
    let before = sim.soldiers[at].hp;
    sim.soldiers[at].pos.y += 2 * UNIT;
    let rest = sim.projectiles[0].duration - sim.projectiles[0].flown;
    run(&mut sim, rest);
    assert_eq!(sim.soldiers[target(&sim)].hp, before);
}
