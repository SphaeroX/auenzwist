//! How long a closed ring holds, from the order to the breach. Targets of the balance: a
//! palisade gains a moment, a stone wall gains a minute in which archers on it can shoot.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Kind, Reason, Troop, command};
use auenzwist_sim::walls::WallPart;
use walls::{level, order, piece_at, ring, squad};

/// Seconds until so many squads side by side have broken the same piece.
fn withstands(part: WallPart, kind: Troop, squads: i32) -> i32 {
    let mut sim = level(128);
    ring(&mut sim, 0, (64, 64), 8, part);
    let piece = piece_at(&sim, (64, 72));
    for number in 0..squads {
        let id = squad(&mut sim, 1, kind, (64 + (number - squads / 2) * 4, 80));
        let answer = order(&mut sim, 1, command::ATTACK_WALL, [id, piece, 0]);
        assert_eq!(answer, Reason::Ok);
    }
    while sim.piece(piece).is_some() {
        sim.tick();
        assert!(sim.tick < 6000, "{part:?}, {kind:?}, {squads}");
    }
    sim.tick / 10
}

/// Seconds until so many squads on their way to a house have broken any piece.
fn holds(part: WallPart, kind: Troop, squads: i32) -> i32 {
    let mut sim = level(128);
    ring(&mut sim, 0, (64, 64), 8, part);
    let house = sim.add_building(0, Kind::House, 63, 63, 0, true);
    for number in 0..squads {
        let id = squad(&mut sim, 1, kind, (64 + (number - squads / 2) * 4, 80));
        let answer = order(&mut sim, 1, command::ATTACK_BUILDING, [id, house, 0]);
        assert_eq!(answer, Reason::Ok);
    }
    while sim.walls.rubble.is_empty() {
        sim.tick();
        assert!(sim.tick < 6000, "{part:?}, {kind:?}, {squads}");
    }
    sim.tick / 10
}

#[test]
fn a_stone_wall_gains_a_minute_and_a_palisade_a_moment() {
    for part in [WallPart::Palisade, WallPart::Wall] {
        for kind in [Troop::Spearman, Troop::FootKnight, Troop::Sapper] {
            let times = [1, 3, 6].map(|squads| holds(part, kind, squads));
            let same = [1, 3, 6].map(|squads| withstands(part, kind, squads));
            println!(
                "{part:?}, {kind:?}: {times:?} s for 1, 3 and 6 squads, {same:?} at one piece"
            );
        }
    }
    let stone = |kind| withstands(WallPart::Wall, kind, 3);
    let wood = |kind| withstands(WallPart::Palisade, kind, 3);
    let (spears, sappers) = (stone(Troop::Spearman), stone(Troop::Sapper));
    assert!((60..=90).contains(&spears), "{spears}");
    assert!((30..spears).contains(&sappers), "{sappers}");
    assert!((30..spears).contains(&stone(Troop::FootKnight)));
    assert!((8..=20).contains(&wood(Troop::Spearman)));
}
