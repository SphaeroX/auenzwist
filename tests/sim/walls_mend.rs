//! Sappers mend walls: what it costs, when it stops, and that goods never go missing.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{EventKind, Reason, STONE, Troop, WOOD, command};
use auenzwist_sim::walls::WallPart;
use walls::{level, order, piece_at, row, run, squad};

fn damaged(part: WallPart, missing: i32) -> (Sim, i32, i32) {
    let mut sim = level(128);
    row(&mut sim, 0, 60..=68, 64);
    let id = sim.put_piece(0, 64, 64, part);
    sim.hurt_wall(id, missing);
    let sappers = squad(&mut sim, 0, Troop::Sapper, (64, 61));
    (sim, id, sappers)
}

/// Goods paid until the piece is whole again.
fn price(part: WallPart, missing: i32) -> [i32; 2] {
    let (mut sim, id, sappers) = damaged(part, missing);
    let before = sim.players[0].goods;
    let answer = order(&mut sim, 0, command::MEND_WALL, [sappers, id, 0]);
    assert_eq!(answer, Reason::Ok);
    let mut left = part.data().hp - missing;
    while sim.piece(id).expect("the piece").hp < part.data().hp {
        let castle = [WOOD, STONE].map(|good| sim.players[0].received[good]);
        sim.tick();
        // What the castle brings in by itself is not part of the price.
        let more = [WOOD, STONE].map(|good| sim.players[0].received[good]);
        for (at, good) in [WOOD, STONE].into_iter().enumerate() {
            sim.players[0].goods[good] -= more[at] - castle[at];
        }
        let now = sim.piece(id).expect("the piece").hp;
        assert!((left..=part.data().hp).contains(&now));
        left = now;
        assert!(sim.tick < 9000);
    }
    let paid = [WOOD, STONE].map(|good| before[good] - sim.players[0].goods[good]);
    // Whole again: nobody goes on paying.
    let goods = sim.players[0].goods[STONE];
    run(&mut sim, 50);
    assert_eq!(sim.players[0].goods[STONE], goods);
    paid
}

/// One piece of stone or wood for 40 hit points. What was begun is paid in full.
#[test]
fn forty_hit_points_cost_one_piece() {
    for (part, missing, paid) in [
        (WallPart::Wall, 40, [0, 1]),
        (WallPart::Wall, 41, [0, 2]),
        (WallPart::Wall, 400, [0, 10]),
        (WallPart::Tower, 1, [0, 1]),
        (WallPart::Gate, 80, [0, 2]),
        (WallPart::Palisade, 41, [2, 0]),
        (WallPart::PalisadeGate, 120, [3, 0]),
    ] {
        assert_eq!(price(part, missing), paid, "{part:?} without {missing}");
    }
}

#[test]
fn without_stone_the_sappers_wait_and_say_so() {
    let (mut sim, id, sappers) = damaged(WallPart::Wall, 200);
    sim.players[0].goods[STONE] = 1;
    order(&mut sim, 0, command::MEND_WALL, [sappers, id, 0]);
    let mut is_told = false;
    for _ in 0..600 {
        sim.tick();
        assert!(sim.players[0].goods[STONE] >= 0);
        is_told |= sim.events.iter().any(|e| e.kind == EventKind::SappersWait);
    }
    assert_eq!(sim.piece(id).expect("the piece").hp, 2240);
    assert!(is_told);
    sim.players[0].goods[STONE] = 100;
    run(&mut sim, 600);
    assert_eq!(sim.piece(id).expect("the piece").hp, 2400);
}

#[test]
fn only_sappers_mend_and_only_what_is_damaged() {
    let (mut sim, id, sappers) = damaged(WallPart::Wall, 100);
    let whole = piece_at(&sim, (62, 64));
    let answer = order(&mut sim, 0, command::MEND_WALL, [sappers, whole, 0]);
    assert_eq!(answer, Reason::WallIsWhole);
    let spears = squad(&mut sim, 0, Troop::Spearman, (70, 60));
    let answer = order(&mut sim, 0, command::MEND_WALL, [spears, id, 0]);
    assert_eq!(answer, Reason::UnknownTarget);
    let foes = squad(&mut sim, 1, Troop::Sapper, (64, 70));
    let answer = order(&mut sim, 1, command::MEND_WALL, [foes, id, 0]);
    assert_eq!(answer, Reason::NotYours);
}

/// After one piece they go on to the next damaged one of the same wall.
#[test]
fn sappers_mend_the_whole_wall() {
    let (mut sim, id, sappers) = damaged(WallPart::Wall, 100);
    let other = piece_at(&sim, (66, 64));
    sim.hurt_wall(other, 80);
    order(&mut sim, 0, command::MEND_WALL, [sappers, id, 0]);
    let mut is_told = false;
    for _ in 0..900 {
        sim.tick();
        is_told |= sim.events.iter().any(|e| e.kind == EventKind::WallMended);
    }
    assert!(is_told);
    assert!(
        sim.walls
            .pieces
            .iter()
            .all(|piece| piece.hp == piece.part.data().hp)
    );
}
