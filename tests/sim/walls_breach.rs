//! Every wall can be broken without engines, and the hole is a way at once.

#[path = "common/mod.rs"]
mod common;
#[path = "common/walls.rs"]
mod walls;
#[path = "common/war.rs"]
mod war;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Kind, Reason, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::walls::WallPart;
use walls::{level, order, piece_at, ring, run, squad, tile, way};
use war::lone_man;

/// 220 % of 5 are 11 for each blow of a sapper: 55 blows for 600 hit points.
#[test]
fn a_palisade_falls_after_fifty_five_blows_of_a_sapper() {
    let mut sim = level(128);
    for x in 54..=74 {
        sim.put_piece(1, x, 64, WallPart::Palisade);
    }
    let id = piece_at(&sim, (64, 64));
    let sapper = lone_man(&mut sim, 0, Troop::Sapper, Point::tile_center(64, 67));
    assert_eq!(
        order(&mut sim, 0, command::ATTACK_WALL, [sapper, id, 0]),
        Reason::Ok
    );
    let (mut hp, mut blows) = (600, 0);
    while let Some(piece) = sim.piece(id) {
        if piece.hp < hp {
            assert_eq!(hp - piece.hp, 11);
            hp = piece.hp;
            blows += 1;
        }
        assert_eq!(sim.view(0)[tile(&sim, (64, 64))], 0);
        sim.tick();
        assert!(sim.tick < 3000);
    }
    assert_eq!(blows + 1, 55);
    // In the very step it is a way over rubble.
    assert_eq!(sim.view(0)[tile(&sim, (64, 64))], 20);
    assert_eq!(sim.view(1)[tile(&sim, (64, 64))], 20);
    // Two tiles of grass, the rubble, three tiles of grass.
    assert_eq!(way(&sim, 0, (64, 67), (64, 61)), 20 + 20 + 30);
}

/// Sappers are the best at it, everybody else manages as well.
#[test]
fn every_troop_breaks_a_wall_sappers_fastest() {
    let time = |kind: Troop, part: WallPart| {
        let mut sim = level(128);
        ring(&mut sim, 1, (64, 50), 14, part);
        let id = piece_at(&sim, (64, 64));
        let men = squad(&mut sim, 0, kind, (64, 69));
        assert_eq!(
            order(&mut sim, 0, command::ATTACK_WALL, [men, id, 0]),
            Reason::Ok
        );
        while sim.piece(id).is_some() {
            sim.tick();
            assert!(sim.tick < 9000, "{kind:?} at {part:?}");
        }
        sim.tick / 10
    };
    for part in [WallPart::Palisade, WallPart::Wall] {
        let times: Vec<i32> = Troop::EVERY.iter().map(|&kind| time(kind, part)).collect();
        println!("{part:?}: {:?} s for {:?}", times, Troop::EVERY);
        let sappers = times[Troop::Sapper as usize];
        assert_eq!(times.iter().min(), Some(&sappers));
        assert!(sappers >= 10, "a wall has to hold for a while: {sappers} s");
    }
}

fn men_inside(sim: &Sim) -> usize {
    let is_in =
        |man: &&auenzwist_sim::Soldier| man.pos.within(Point::tile_center(64, 64), 5 * UNIT);
    sim.soldiers
        .iter()
        .filter(|man| man.owner == 1)
        .filter(is_in)
        .count()
}

/// An attack on something behind a closed ring breaks one piece and goes on through the hole.
#[test]
fn an_attack_behind_a_wall_breaks_through() {
    for (part, limit) in [(WallPart::Palisade, 1200), (WallPart::Wall, 4000)] {
        let mut sim = level(128);
        ring(&mut sim, 0, (64, 64), 6, part);
        let house = sim.add_building(0, Kind::House, 63, 63, 0, true);
        let pieces = sim.walls.pieces.len();
        let foes = [58, 63, 68].map(|x| squad(&mut sim, 1, Troop::Spearman, (x, 80)));
        for id in foes {
            let answer = order(&mut sim, 1, command::ATTACK_BUILDING, [id, house, 0]);
            assert_eq!(answer, Reason::Ok);
        }
        let mut breach = None;
        while sim.building(house).is_some() {
            sim.tick();
            walls::assert_nobody_in_walls(&sim);
            if sim.walls.pieces.len() < pieces && breach.is_none() {
                breach = Some(sim.tick);
            }
            assert!(
                sim.tick < limit,
                "{part:?}, breach {breach:?}, {} inside",
                men_inside(&sim)
            );
        }
        println!(
            "{part:?}: breach after {breach:?}, house gone after {} steps",
            sim.tick
        );
        assert!(breach.is_some());
        assert!(sim.walls.rubble.len() <= 2, "{:?}", sim.walls.rubble);
    }
}

/// With a way around it nobody touches the wall.
#[test]
fn an_open_gate_is_used_instead_of_a_breach() {
    let mut sim = level(128);
    ring(&mut sim, 0, (64, 64), 6, WallPart::Palisade);
    let gate = sim.put_piece(0, 64, 58, WallPart::PalisadeGate);
    order(&mut sim, 0, command::SET_GATE, [gate, 1, 0]);
    let house = sim.add_building(0, Kind::House, 63, 63, 0, true);
    run(&mut sim, 1);
    let foe = squad(&mut sim, 1, Troop::Spearman, (64, 80));
    order(&mut sim, 1, command::ATTACK_BUILDING, [foe, house, 0]);
    while sim.building(house).is_some() {
        sim.tick();
        assert!(sim.tick < 3000);
    }
    assert!(sim.walls.rubble.is_empty());
    assert!(
        sim.walls
            .pieces
            .iter()
            .all(|piece| piece.hp == piece.part.data().hp)
    );
}

#[test]
fn whom_a_wall_belongs_to_and_whether_it_is_there_counts() {
    let mut sim = level(128);
    ring(&mut sim, 1, (64, 64), 4, WallPart::Wall);
    let id = piece_at(&sim, (64, 68));
    let own = squad(&mut sim, 1, Troop::Spearman, (64, 74));
    let answer = order(&mut sim, 1, command::ATTACK_WALL, [own, id, 0]);
    assert_eq!(answer, Reason::UnknownTarget);
    let foe = squad(&mut sim, 0, Troop::Spearman, (64, 80));
    let answer = order(&mut sim, 0, command::ATTACK_WALL, [foe, 999, 0]);
    assert_eq!(answer, Reason::UnknownTarget);
}
