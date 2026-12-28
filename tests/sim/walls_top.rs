//! Men on the crown: reach, cover, who gets up there, and how the wall is climbed.

#[path = "common/mod.rs"]
mod common;
#[path = "common/walls.rs"]
mod walls;
#[path = "common/war.rs"]
mod war;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Formation, Reason, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::walls::WallPart;
use walls::{assert_nobody_in_walls, level, order, row, run, send, squad, tile};
use war::lone_man;

const TOP: (i32, i32) = (64, 64);

fn man_of(sim: &Sim, squad: i32) -> auenzwist_sim::Soldier {
    let mut men = sim.soldiers.iter();
    men.find(|man| man.squad == squad).expect("a man").clone()
}

fn is_up(sim: &Sim, squad: i32) -> bool {
    let mut men = sim.soldiers.iter().filter(|man| man.squad == squad);
    men.all(|man| sim.walls.up.binary_search(&man.id).is_ok())
}

/// A long wall across the land with a gate far away and a part in the middle.
fn with_wall(middle: WallPart) -> Sim {
    let mut sim = level(128);
    row(&mut sim, 0, 40..=90, TOP.1);
    sim.put_piece(0, TOP.0, TOP.1, middle);
    sim
}

/// One archer who holds his place, on the crown or on the ground.
fn archer(sim: &mut Sim, is_on_top: bool) -> i32 {
    let id = lone_man(sim, 0, Troop::Archer, Point::tile_center(TOP.0, TOP.1 - 2));
    if is_on_top {
        assert_eq!(send(sim, 0, id, TOP), Reason::Ok);
        run(sim, 150);
        assert!(is_up(sim, id));
    }
    assert_eq!(order(sim, 0, command::HOLD, [id, 1, 0]), Reason::Ok);
    id
}

/// Whether an archer who holds his place hits somebody so far south of him, in half tiles.
fn hits_at(part: Option<WallPart>, halves: i32) -> bool {
    let mut sim = part.map_or_else(|| level(128), with_wall);
    let id = archer(&mut sim, part.is_some());
    let from = man_of(&sim, id).pos;
    let place = Point::new(from.x, from.y + halves * UNIT / 2);
    let foe = lone_man(&mut sim, 1, Troop::Spearman, place);
    order(&mut sim, 1, command::HOLD, [foe, 1, 0]);
    let before = man_of(&sim, foe).hp;
    run(&mut sim, 200);
    man_of(&sim, foe).hp < before
}

/// 28 m from the ground, 34 m from the crown: 7 and 8.5 tiles.
#[test]
fn an_archer_reaches_six_metres_farther_from_the_crown() {
    assert!(hits_at(None, 14));
    assert!(!hits_at(None, 15));
    for part in [WallPart::Wall, WallPart::Gate, WallPart::Tower] {
        assert!(hits_at(Some(part), 17), "{part:?}");
        assert!(!hits_at(Some(part), 18), "{part:?}");
    }
}

/// Weakest and strongest arrow that hits a man of the first side.
fn harm(is_target_up: bool, is_archer_up: bool) -> (i32, i32) {
    let mut sim = with_wall(WallPart::Wall);
    // The archer stands on his own wall six tiles in the south, or on the ground there.
    if is_archer_up {
        row(&mut sim, 1, 50..=80, 70);
        // His stairs lead north towards his castle, so a gate lets him up from the south.
        sim.put_piece(1, 66, 70, WallPart::Gate);
    }
    let target = lone_man(&mut sim, 0, Troop::Spearman, Point::tile_center(64, 62));
    if is_target_up {
        assert_eq!(send(&mut sim, 0, target, TOP), Reason::Ok);
        run(&mut sim, 150);
        assert!(is_up(&sim, target));
    } else {
        // Before his wall, so that nothing covers him.
        let man = sim.soldiers.iter_mut().find(|man| man.squad == target);
        man.expect("a man").pos = Point::tile_center(64, 65);
    }
    order(&mut sim, 0, command::HOLD, [target, 1, 0]);
    let archer = lone_man(&mut sim, 1, Troop::Archer, Point::tile_center(64, 72));
    let to = if is_archer_up { (64, 70) } else { (64, 71) };
    // First to his place, then he shoots by himself.
    assert_eq!(send(&mut sim, 1, archer, to), Reason::Ok);
    run(&mut sim, 60);
    assert_eq!(is_up(&sim, archer), is_archer_up);
    order(&mut sim, 1, command::HOLD, [archer, 1, 0]);
    let (mut before, mut range) = (man_of(&sim, target).hp, (i32::MAX, 0));
    for _ in 0..3000 {
        sim.tick();
        let now = man_of(&sim, target).hp;
        if now < before {
            range = (range.0.min(before - now), range.1.max(before - now));
        }
        before = now;
    }
    range
}

/// An arrow does 14, more or less by a fifth. From below half of it, from crown to crown all.
#[test]
fn the_parapet_stops_half_of_an_arrow_from_below() {
    assert_eq!(harm(false, false), (11, 17));
    assert_eq!(harm(true, false), (6, 8));
    assert_eq!(harm(true, true), (11, 17));
}

/// The advantage of high ground counts for the crown too: 14 + 20 % = 16.8.
#[test]
fn whoever_shoots_down_from_the_crown_hits_harder() {
    let (least, most) = harm(false, true);
    assert_eq!((least, most), (13, 20));
}

#[test]
fn a_squad_climbs_and_comes_down_again() {
    let mut sim = with_wall(WallPart::Tower);
    let id = squad(&mut sim, 0, Troop::Archer, (60, 58));
    assert_eq!(send(&mut sim, 0, id, (62, 64)), Reason::Ok);
    for _ in 0..200 {
        sim.tick();
        assert_nobody_in_walls(&sim);
    }
    assert!(is_up(&sim, id));
    // Four men a tile at most.
    for man in &sim.soldiers {
        let near = sim.soldiers.iter();
        let same = near.filter(|other| other.pos.tile() == man.pos.tile());
        assert!(same.count() <= 4);
        assert_eq!(man.pos.tile().1, 64);
    }
    // Nobody leaves the wall by himself, not even for an enemy before it.
    let foe = lone_man(&mut sim, 1, Troop::Spearman, Point::tile_center(62, 69));
    order(&mut sim, 1, command::HOLD, [foe, 1, 0]);
    let before = man_of(&sim, foe).hp;
    run(&mut sim, 300);
    assert!(is_up(&sim, id));
    assert!(man_of(&sim, foe).hp < before);
    // An archer on the march stops for an enemy in reach, and this one hardly ever dies.
    sim.soldiers.retain(|man| man.squad != foe);
    sim.squads.retain(|squad| squad.id != foe);
    assert_eq!(send(&mut sim, 0, id, (62, 56)), Reason::Ok);
    run(&mut sim, 250);
    assert!(sim.walls.up.is_empty());
    assert_nobody_in_walls(&sim);
}

#[test]
fn a_crown_has_room_for_four_men_a_piece() {
    let mut sim = level(128);
    row(&mut sim, 0, 60..=61, 64);
    let first = squad(&mut sim, 0, Troop::Archer, (60, 60));
    let men = sim.soldiers.len();
    // Two pieces carry eight men.
    let more = squad(&mut sim, 0, Troop::Archer, (66, 60));
    let answers = [first, more].map(|id| send(&mut sim, 0, id, (60, 64)));
    assert_eq!(answers[1], Reason::NoRoomOnWall, "{men} men each");
}

#[test]
fn who_does_not_belong_up_there_is_told_why() {
    let mut sim = with_wall(WallPart::Wall);
    let riders = squad(&mut sim, 0, Troop::MountedKnight, (60, 60));
    assert_eq!(send(&mut sim, 0, riders, TOP), Reason::RidersStayBelow);
    sim.put_piece(0, 60, 50, WallPart::Palisade);
    let archers = squad(&mut sim, 0, Troop::Archer, (64, 58));
    assert_eq!(
        send(&mut sim, 0, archers, (60, 50)),
        Reason::PalisadeNotWalkable
    );
    let foes = squad(&mut sim, 1, Troop::Archer, (64, 72));
    // For the other side a wall is an obstacle: the order means the ground before it.
    assert_eq!(send(&mut sim, 1, foes, TOP), Reason::Ok);
    assert_eq!(send(&mut sim, 0, archers, TOP), Reason::Ok);
    run(&mut sim, 200);
    assert!(
        sim.soldiers
            .iter()
            .all(|man| man.owner == 0 || !sim.walls.up.contains(&man.id))
    );
    // Archers know no wedge anyway, spearmen do.
    let spears = squad(&mut sim, 0, Troop::Spearman, (70, 58));
    assert_eq!(send(&mut sim, 0, spears, (70, 64)), Reason::Ok);
    run(&mut sim, 200);
    let wedge = [spears, Formation::Wedge.id(), 0];
    let answer = order(&mut sim, 0, command::SET_FORMATION, wedge);
    assert_eq!(answer, Reason::NoRoomForFormation);
}

/// A gate is a way through below, no way up for the other side.
#[test]
fn an_open_gate_does_not_lead_enemies_onto_the_wall() {
    let mut sim = with_wall(WallPart::Gate);
    let gate = walls::piece_at(&sim, TOP);
    order(&mut sim, 0, command::SET_GATE, [gate, 1, 0]);
    run(&mut sim, 1);
    let foes = squad(&mut sim, 1, Troop::Spearman, (64, 72));
    assert_eq!(send(&mut sim, 1, foes, (64, 56)), Reason::Ok);
    for _ in 0..500 {
        sim.tick();
        assert_nobody_in_walls(&sim);
        assert!(sim.walls.up.is_empty());
    }
    let men = sim.soldiers.iter();
    assert!(
        men.filter(|man| man.squad == foes)
            .all(|man| man.pos.y < TOP.1 * UNIT)
    );
    assert_eq!(sim.view(1)[tile(&sim, (63, 64))], 0);
}
