//! What the fields know already never decides anything: forgetting all of it or looking at it
//! leaves a match as it was.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, Order, Reason, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};

/// 160 men of each side on their way to the other castle.
fn march(size: i32) -> Sim {
    let land = Land::new(size, 2).unwrap_or(Land::FIRST);
    let mut sim = Sim::on(land, 11, Some(Difficulty::Hard));
    for turn in 0..16 {
        for owner in 0..2 {
            let home = sim.castle(owner).expect("castle").center();
            let goal = sim.castle(1 - owner).expect("castle").center();
            let place = Point::new(home.x, home.y + 7 * UNIT);
            let id = sim.spawn_squad(owner, Troop::ALL[turn % 3], place);
            let x = goal.x + (turn as i32 - 8) * UNIT;
            let y = goal.y + 9 * UNIT;
            sim.command(owner as i32, command::MOVE, id, x, y, 0);
        }
    }
    sim
}

/// Plays with houses that come and go. `between` may do anything that must not matter.
fn play(mut sim: Sim, between: impl Fn(&mut Sim)) -> Vec<u32> {
    let mut sums = Vec::new();
    for turn in 0..400 {
        if turn % 40 == 20
            && let Some((x, y)) = sim.find_place(0, Kind::House)
        {
            sim.add_building(0, Kind::House, x, y, 0, true);
        }
        if turn % 80 == 60 {
            let house = sim.buildings.iter().rfind(|b| b.kind == Kind::House);
            let id = house.expect("house").id;
            assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
        }
        sim.tick();
        between(&mut sim);
        sums.push(sim.checksum());
    }
    sums
}

#[test]
fn forgetting_the_fields_changes_nothing() {
    // Loading draws the land anew, which takes long on the large one.
    for (size, pause) in [(96, 1), (96, 37), (128, 37), (256, 90)] {
        let whole = play(march(size), |_| {});
        // A loaded match begins without any field.
        let forgetful = play(march(size), |sim| {
            if sim.tick % pause == 0 {
                *sim = Sim::load(&sim.save()).expect("own save");
            }
        });
        assert_eq!(forgetful, whole, "{size}, every {pause}");
    }
}

#[test]
fn looking_at_a_field_changes_nothing() {
    let whole = play(march(128), |_| {});
    let watched = play(march(128), |sim| {
        for squad in &sim.squads {
            let _ = sim.way_field_words(squad.id);
        }
    });
    assert_eq!(watched, whole);
}

#[test]
fn the_field_of_a_squad_leads_to_its_target() {
    let mut sim = march(128);
    assert!(sim.way_field_words(-1).is_empty(), "no such squad");
    common::run(&mut sim, 5);
    let squad = sim.squads.iter().find(|squad| squad.order == Order::Move);
    let squad = squad.expect("squad on the march");
    let words = sim.way_field_words(squad.id);
    let size = words[0];
    assert_eq!((size, words.len()), (128, 1 + 2 * 128 * 128));
    let tile = |point: Point| {
        let (x, y) = point.tile();
        y * size + x
    };
    let (mut at, target) = (tile(squad.anchor), tile(squad.target));
    let mut steps = 0;
    while at != target {
        let [way, next] = [0, 1].map(|part| words[1 + 2 * at as usize + part]);
        assert!(words[1 + 2 * next as usize] < way, "always nearer");
        let (dx, dy) = (
            (next % size - at % size).abs(),
            (next / size - at / size).abs(),
        );
        assert_eq!(dx.max(dy), 1, "from {at} to {next}");
        at = next;
        steps += 1;
    }
    assert!(steps > 40);
    assert_eq!(words[1 + 2 * target as usize], 0);
}

/// Between two questions more may change than the fields remember. A wall across the way is
/// among it, so a field that missed it would lead into the wall.
#[test]
fn a_field_that_missed_many_changes_is_worked_out_anew() {
    let mut sim = Sim::on(Land::FIRST, 11, Some(Difficulty::Easy));
    sim.opponent = None;
    let gate = |sim: &Sim, owner| {
        let castle = sim.castle(owner).expect("castle").center();
        Point::new(castle.x, castle.y + 7 * UNIT)
    };
    let (start, goal) = (gate(&sim, 0), gate(&sim, 1));
    let id = sim.spawn_squad(0, Troop::Spearman, start);
    let answer = sim.command(0, command::MOVE, id, goal.x, goal.y, 0);
    assert_eq!(answer, Reason::Ok);
    common::run(&mut sim, 40);
    // Straight across the way, some tiles ahead.
    let words = sim.way_field_words(id);
    let size = words[0];
    let (x, y) = sim.squad(id).expect("squad").anchor.tile();
    let mut ahead = y * size + x;
    for _ in 0..6 {
        ahead = words[1 + 2 * ahead as usize + 1];
    }
    let (ax, ay) = (ahead % size, ahead / size);
    let is_level = (ax - x).abs() > (ay - y).abs();
    let mut changes = 0;
    for step in -4..=4 {
        let (dx, dy) = if is_level {
            (0, step * 3)
        } else {
            (step * 3, 0)
        };
        sim.add_building(0, Kind::Barracks, ax + dx - 1, ay + dy - 1, 0, true);
        changes += 1;
    }
    while changes < 200 {
        let (x, y) = sim.find_place(0, Kind::House).expect("place");
        let house = sim.add_building(0, Kind::House, x, y, 0, true);
        let answer = sim.command(0, command::DEMOLISH, house, 0, 0, 0);
        assert_eq!(answer, Reason::Ok);
        changes += 2;
    }
    // A loaded match has only new fields.
    let mut fresh = Sim::load(&sim.save()).expect("own save");
    for _ in 0..300 {
        sim.tick();
        fresh.tick();
        assert_eq!(sim.checksum(), fresh.checksum(), "tick {}", sim.tick);
    }
}
