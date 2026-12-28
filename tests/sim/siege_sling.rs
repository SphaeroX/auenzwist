//! How far, how long and how exactly a sling throws, and what its stones do.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Reason, Troop, command};
use auenzwist_sim::math::Point;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use siege::{GOAL, center, front, gear, use_gear};
use walls::{order, piece_at, run, squad};

/// A manned sling so many tiles before the wall.
fn sling(tiles: i32, part: WallPart) -> (Sim, i32, i32) {
    let (mut sim, piece) = front(part);
    let crew = squad(&mut sim, 1, Troop::Sapper, (64, 64 + tiles));
    let place = center((64, 64 + tiles));
    let id = sim.put_gear(1, GearKind::Sling, place, crew, piece);
    (sim, id, piece)
}

#[test]
fn a_stone_flies_as_long_as_it_falls() {
    for (tiles, ticks) in [(5, 20), (7, 23), (10, 28), (12, 31)] {
        let (mut sim, _, _) = sling(tiles, WallPart::Wall);
        while sim.walls.craft.stones.is_empty() {
            sim.tick();
            assert!(sim.tick < 400);
        }
        let stone = &sim.walls.craft.stones[0];
        assert_eq!(stone.lands - stone.start, ticks, "{tiles} tiles");
    }
}

#[test]
fn it_throws_every_twenty_seconds() {
    let (mut sim, _, _) = sling(8, WallPart::Wall);
    let mut starts = Vec::new();
    for _ in 0..900 {
        sim.tick();
        for stone in &sim.walls.craft.stones {
            if !starts.contains(&stone.start) {
                starts.push(stone.start);
            }
        }
    }
    assert!(starts.len() >= 4);
    assert!(starts.windows(2).all(|pair| pair[1] - pair[0] == 200));
}

/// Six of ten come down where they should, within three standard deviations of a coin with this
/// weight thrown a thousand times. The others lie beside it.
#[test]
fn six_of_ten_stones_hit() {
    let (mut sim, id, piece) = sling(8, WallPart::Wall);
    let mut hits = [0; 3];
    for _ in 0..1000 {
        sim.walls.craft.stones.clear();
        sim.walls.craft.gear[0].work = 199;
        sim.tick();
        let [stone] = &sim.walls.craft.stones[..] else {
            panic!("a stone every time");
        };
        let place = match stone.to.x - center(GOAL).x {
            0 => 0,
            1024 => 1,
            -1024 => 2,
            other => panic!("{other}"),
        };
        hits[place] += 1;
        sim.walls.craft.gear[0].manned = sim.tick;
        assert_eq!(stone.to.y, center(GOAL).y);
    }
    assert!((554..=646).contains(&hits[0]), "{hits:?}");
    assert!((162..=238).contains(&hits[1]), "{hits:?}");
    assert!(gear(&sim, id).is_some() && sim.piece(piece).is_some());
}

#[test]
fn a_hit_takes_the_planned_strength_and_hurts_men_around_it() {
    let (mut sim, _, _) = sling(8, WallPart::Wall);
    let foe = squad(&mut sim, 0, Troop::FootKnight, (64, 61));
    order(&mut sim, 0, command::HOLD, [foe, 1, 0]);
    run(&mut sim, 10);
    // So that every man stands at a place that is known.
    for (at, man) in (sim.soldiers.iter_mut().filter(|man| man.owner == 0)).enumerate() {
        man.pos = Point::new(center((64, 61)).x + 400 * at as i32, center((64, 61)).y);
    }
    let before: Vec<i32> = sim.soldiers.iter().map(|man| man.hp).collect();
    let hp = |sim: &Sim| -> i32 {
        let pieces = (62..=66).map(|x| piece_at(sim, (x, 64)));
        pieces.map(|id| sim.piece(id).expect("a piece").hp).sum()
    };
    let wall = hp(&sim);
    sim.walls.craft.gear[0].work = 199;
    while sim.walls.craft.stones.is_empty() {
        sim.tick();
    }
    while !sim.walls.craft.stones.is_empty() {
        sim.tick();
    }
    assert_eq!(wall - hp(&sim), 300);
    // Three tiles behind the wall nobody is hurt.
    let after: Vec<i32> = sim.soldiers.iter().map(|man| man.hp).collect();
    assert_eq!(before, after);

    let place = center((64, 61));
    for man in sim.soldiers.iter_mut().filter(|man| man.owner == 0) {
        man.pos.y = place.y;
    }
    let marks: Vec<(i32, i32)> = sim
        .soldiers
        .iter()
        .filter(|man| man.owner == 0)
        .map(|man| (man.id, man.pos.x - place.x))
        .collect();
    sim.drop_stone(1, place);
    sim.tick();
    for (id, way) in marks {
        let man = sim.soldiers.iter().find(|man| man.id == id);
        let hp = man.expect("nobody dies of it").hp;
        let expected = match way {
            ..=768 => 90,
            769..=1536 => 110,
            _ => 130,
        };
        assert_eq!(hp, expected, "{way} away");
    }
}

/// A stone knows no friends.
#[test]
fn a_stone_hurts_the_men_of_whoever_threw_it() {
    let (mut sim, _, _) = sling(8, WallPart::Wall);
    let place = center((64, 90));
    let own = squad(&mut sim, 1, Troop::FootKnight, (64, 90));
    for man in sim.soldiers.iter_mut().filter(|man| man.squad == own) {
        man.pos = place;
    }
    sim.drop_stone(1, place);
    sim.tick();
    let men = sim.soldiers.iter().filter(|man| man.squad == own);
    let hp: Vec<i32> = men.map(|man| man.hp).collect();
    assert!(!hp.is_empty() && hp.iter().all(|&hp| hp == 90), "{hp:?}");
}

#[test]
fn it_reaches_neither_too_near_nor_too_far() {
    for (tiles, answer) in [
        (4, Reason::TooFarAway),
        (5, Reason::Ok),
        (12, Reason::Ok),
        (13, Reason::TooFarAway),
    ] {
        let (mut sim, id, piece) = sling(tiles, WallPart::Wall);
        assert_eq!(use_gear(&mut sim, 1, id, piece), answer, "{tiles} tiles");
    }
}

#[test]
fn it_goes_on_with_groups_when_its_wall_has_fallen() {
    let (mut sim, _, piece) = sling(8, WallPart::Palisade);
    let foe = squad(&mut sim, 0, Troop::Spearman, (64, 61));
    order(&mut sim, 0, command::HOLD, [foe, 1, 0]);
    sim.hurt_wall(piece, 10_000);
    let near = |sim: &Sim| {
        let anchor = sim.squad(foe).expect("spearmen").anchor;
        sim.walls.craft.stones[0].to.within(anchor, 1100)
    };
    while sim.walls.craft.stones.is_empty() {
        sim.tick();
        assert!(sim.tick < 400);
    }
    assert!(near(&sim));
}
