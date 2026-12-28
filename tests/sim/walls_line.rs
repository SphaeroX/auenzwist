//! Walls are dragged like ways: length, price, growing, gates, towers, tearing down.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Kind, LineKind, Reason, STONE, Spot, WOOD, command};
use auenzwist_sim::map::Terrain;
use auenzwist_sim::math::Point;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{LinePlan, Sim, pack_tile};
use walls::{Tile, drag, has_piece, level, order, piece_at, run, tile};

/// Level ground with the castle of the first player nearby, and a corner to build at.
fn site() -> (Sim, Tile) {
    let sim = level(128);
    let (x, y) = sim.map.castles[0];
    (sim, (x - 3, y + 11))
}

fn plan(sim: &Sim, line: LineKind, from: Tile, to: Tile) -> LinePlan {
    sim.plan_line(0, line.id(), pack_tile(from), pack_tile(to))
}

#[test]
fn twenty_metres_of_wall_are_five_pieces_and_cost_140_stone() {
    let (sim, (x, y)) = site();
    let wall = plan(&sim, LineKind::Wall, (x, y), (x + 4, y));
    assert_eq!(wall.reason, Reason::Ok);
    assert_eq!((wall.tiles.len(), wall.cost), (5, [0, 140, 0, 0, 0]));
    let palisade = plan(&sim, LineKind::Palisade, (x, y), (x + 4, y));
    assert_eq!((palisade.tiles.len(), palisade.cost), (5, [20, 0, 0, 0, 0]));
}

#[test]
fn a_slanting_wall_has_no_hole_at_its_corners() {
    let (sim, (x, y)) = site();
    for (from, to) in [((x, y), (x + 2, y + 2)), ((x + 2, y + 2), (x, y))] {
        let wall = plan(&sim, LineKind::Wall, from, to);
        assert_eq!((wall.tiles.len(), wall.cost[STONE]), (5, 140));
        let at = |number: usize| {
            let tile = wall.tiles[number].0 as i32;
            (tile % 128, tile / 128)
        };
        for next in 1..5 {
            let (a, b) = (at(next - 1), at(next));
            assert_eq!((a.0 - b.0).abs() + (a.1 - b.1).abs(), 1, "{a:?} {b:?}");
        }
    }
}

#[test]
fn pieces_are_paid_at_once_and_grow_one_after_the_other() {
    let (mut sim, (x, y)) = site();
    let before = sim.players[0].goods;
    assert_eq!(
        drag(&mut sim, 0, LineKind::Wall, (x, y), (x + 4, y)),
        Reason::Ok
    );
    assert_eq!(sim.players[0].goods[STONE], before[STONE] - 140);
    let up = |sim: &Sim| sim.walls.pieces.iter().filter(|p| p.is_up).count();
    // 6 s for each piece.
    for (ticks, expected) in [(59, 0), (1, 1), (59, 1), (1, 2), (180, 5)] {
        run(&mut sim, ticks);
        assert_eq!(up(&sim), expected, "step {}", sim.tick);
    }
    assert_eq!(sim.view(0)[tile(&sim, (x + 2, y + 1))], 10);
    assert_eq!(sim.view(1)[tile(&sim, (x + 2, y))], 0);
    let again = plan(&sim, LineKind::Wall, (x, y), (x + 4, y));
    assert_eq!(again.reason, Reason::NothingToBuild);
    assert!(again.tiles.iter().all(|(_, spot)| *spot == Spot::Paved));
}

#[test]
fn what_is_in_the_way_is_named() {
    let (mut sim, (x, y)) = site();
    sim.add_building(0, Kind::House, x + 3, y, 0, true);
    let blocked = plan(&sim, LineKind::Wall, (x, y), (x + 4, y));
    assert_eq!(blocked.reason, Reason::Blocked);
    assert_eq!(
        blocked
            .tiles
            .iter()
            .filter(|t| t.1 == Spot::Blocked)
            .count(),
        2
    );
    let ford = tile(&sim, (x + 1, y + 4));
    for wet in [Terrain::Water, Terrain::Ford, Terrain::Bridge] {
        sim.map.terrain[ford] = wet;
        let river = plan(&sim, LineKind::Palisade, (x, y + 4), (x + 4, y + 4));
        assert_eq!(river.reason, Reason::NotOnWater, "{wet:?}");
    }
    sim.put_piece(1, x, y + 6, WallPart::Wall);
    let foreign = plan(&sim, LineKind::Wall, (x, y + 6), (x + 2, y + 6));
    assert_eq!(foreign.reason, Reason::Blocked);
    let far = plan(&sim, LineKind::Wall, (x, y + 8), (x + 24, y + 8));
    assert_eq!(far.tiles.len(), 25);
    assert!(matches!(
        far.reason,
        Reason::LineTooLong | Reason::TooFarFromCastle
    ));
}

#[test]
fn nothing_is_built_on_a_wall() {
    let (mut sim, (x, y)) = site();
    let house = |sim: &Sim| sim.can_place(0, Kind::House.id(), x, y, 0);
    assert_eq!(house(&sim), Reason::Ok);
    sim.put_piece(0, x + 1, y + 1, WallPart::Palisade);
    assert_eq!(house(&sim), Reason::Blocked);
    // A way leads through a gate, but not through a wall.
    let way = plan(&sim, LineKind::Way, (x + 1, y), (x + 1, y + 3));
    assert_eq!(way.reason, Reason::Blocked);
    sim.put_piece(0, x + 1, y + 1, WallPart::PalisadeGate);
    let way = plan(&sim, LineKind::Way, (x + 1, y), (x + 1, y + 3));
    assert_eq!((way.reason, way.cost[WOOD]), (Reason::Ok, 3));
}

#[test]
fn a_gate_needs_a_straight_piece_and_a_tower_a_stone_one() {
    let (mut sim, (x, y)) = site();
    let gate = |sim: &mut Sim, at: Tile| order(sim, 0, command::BUILD_GATE, [pack_tile(at), 0, 0]);
    let tower =
        |sim: &mut Sim, at: Tile| order(sim, 0, command::BUILD_TOWER, [pack_tile(at), 0, 0]);
    // A corner: five pieces east, then three south.
    for (from, to) in [((x, y), (x + 4, y)), ((x + 4, y), (x + 4, y + 3))] {
        assert_eq!(drag(&mut sim, 0, LineKind::Wall, from, to), Reason::Ok);
    }
    run(&mut sim, 400);
    assert_eq!(gate(&mut sim, (x - 1, y)), Reason::NeedsStraightWall);
    assert_eq!(gate(&mut sim, (x, y)), Reason::NeedsStraightWall, "the end");
    assert_eq!(
        gate(&mut sim, (x + 4, y)),
        Reason::NeedsStraightWall,
        "corner"
    );
    let before = sim.players[0].goods;
    assert_eq!(gate(&mut sim, (x + 2, y)), Reason::Ok);
    assert_eq!(sim.players[0].goods[WOOD], before[WOOD] - 15);
    assert_eq!(sim.players[0].goods[STONE], before[STONE] - 40);
    // The wall stands until the gate is ready.
    assert_eq!(sim.view(1)[tile(&sim, (x + 2, y))], 0);
    run(&mut sim, 100);
    let piece = sim.piece(piece_at(&sim, (x + 2, y))).expect("gate");
    assert_eq!((piece.part, piece.hp), (WallPart::Gate, 1600));
    assert_eq!(gate(&mut sim, (x + 2, y)), Reason::GateStandsHere);
    assert_eq!(tower(&mut sim, (x + 2, y)), Reason::GateStandsHere);
    let before = sim.players[0].goods;
    assert_eq!(tower(&mut sim, (x + 4, y)), Reason::Ok);
    assert_eq!(sim.players[0].goods[STONE], before[STONE] - 60);
    run(&mut sim, 120);
    let piece = sim.piece(piece_at(&sim, (x + 4, y))).expect("tower");
    assert_eq!((piece.part, piece.hp), (WallPart::Tower, 3200));
    for column in x..x + 3 {
        sim.put_piece(0, column, y + 7, WallPart::Palisade);
    }
    assert_eq!(tower(&mut sim, (x + 1, y + 7)), Reason::NeedsStoneWall);
    assert_eq!(gate(&mut sim, (x + 1, y + 7)), Reason::Ok);
    run(&mut sim, 50);
    let piece = sim.piece(piece_at(&sim, (x + 1, y + 7))).expect("gate");
    assert_eq!((piece.part, piece.hp), (WallPart::PalisadeGate, 450));
    // Nobody builds on the walls of the other side.
    let answer = order(
        &mut sim,
        1,
        command::BUILD_TOWER,
        [pack_tile((x + 1, y)), 0, 0],
    );
    assert_eq!(answer, Reason::NotYours);
}

#[test]
fn half_of_the_price_comes_back() {
    let (mut sim, (x, y)) = site();
    assert_eq!(
        drag(&mut sim, 0, LineKind::Wall, (x, y), (x + 4, y)),
        Reason::Ok
    );
    run(&mut sim, 300);
    let gate = [pack_tile((x + 2, y)), 0, 0];
    assert_eq!(order(&mut sim, 0, command::BUILD_GATE, gate), Reason::Ok);
    run(&mut sim, 100);
    let before = sim.players[0].goods;
    let id = piece_at(&sim, (x + 2, y));
    assert_eq!(
        order(&mut sim, 1, command::DEMOLISH, [id, 0, 0]),
        Reason::NotYours
    );
    assert_eq!(
        order(&mut sim, 0, command::DEMOLISH, [id, 0, 0]),
        Reason::Ok
    );
    assert_eq!(sim.players[0].goods[WOOD], before[WOOD] + 7);
    assert_eq!(sim.players[0].goods[STONE], before[STONE] + 20);
    assert!(!has_piece(&sim, (x + 2, y)), "a gap stays");
    // The wall goes as it was dragged: the four pieces that are left of five.
    let before = sim.players[0].goods;
    let id = piece_at(&sim, (x, y));
    assert_eq!(
        order(&mut sim, 0, command::DEMOLISH, [id, 0, 0]),
        Reason::Ok
    );
    assert_eq!(sim.players[0].goods[STONE], before[STONE] + 56);
    assert!(sim.walls.pieces.is_empty());
    assert_eq!(sim.view(1)[tile(&sim, (x, y))], 10);
}

#[test]
fn a_wall_that_locks_people_in_is_announced_but_not_forbidden() {
    let (mut sim, (x, y)) = site();
    let (cx, cy) = sim.map.castles[0];
    // Around the whole castle with a gap of three in the south.
    for column in cx - 4..=cx + 12 {
        for line in cy - 4..=cy + 16 {
            let is_edge =
                column == cx - 4 || column == cx + 12 || line == cy - 4 || line == cy + 16;
            let is_gap = line == cy + 16 && (cx + 2..=cx + 4).contains(&column);
            if is_edge && !is_gap {
                sim.put_piece(0, column, line, WallPart::Palisade);
            }
        }
    }
    let harmless = plan(&sim, LineKind::Palisade, (x + 3, y), (x + 5, y));
    assert_eq!((harmless.reason, harmless.locks_in), (Reason::Ok, false));
    let gap = ((cx + 2, cy + 16), (cx + 4, cy + 16));
    let last = plan(&sim, LineKind::Palisade, gap.0, gap.1);
    assert_eq!((last.reason, last.locks_in), (Reason::Ok, true));
    assert_eq!(
        drag(&mut sim, 0, LineKind::Palisade, gap.0, gap.1),
        Reason::Ok
    );
    // With a gate in it nobody is locked in any more.
    run(&mut sim, 100);
    let gate = [pack_tile((cx + 3, cy + 16)), 0, 0];
    assert_eq!(order(&mut sim, 0, command::BUILD_GATE, gate), Reason::Ok);
    run(&mut sim, 60);
    let more = plan(&sim, LineKind::Palisade, (x + 3, y), (x + 5, y));
    assert!(!more.locks_in);
}

#[test]
fn nobody_is_walled_up() {
    let (mut sim, (x, y)) = site();
    let id = walls::squad(
        &mut sim,
        0,
        auenzwist_sim::data::Troop::Spearman,
        (x + 2, y),
    );
    // Whoever is told to hold his place stays, see `whoever_stands_idle_on_a_site_steps_aside`.
    order(&mut sim, 0, command::HOLD, [id, 1, 0]);
    let ends = ((x - 1, y), (x + 5, y));
    assert_eq!(
        drag(&mut sim, 0, LineKind::Palisade, ends.0, ends.1),
        Reason::Ok
    );
    for _ in 0..300 {
        sim.tick();
        walls::assert_nobody_in_walls(&sim);
    }
    let up = |sim: &Sim| sim.walls.pieces.iter().filter(|p| p.is_up).count();
    assert!(up(&sim) < 7, "the men stand in the way");
    let away = Point::tile_center(x + 2, y + 5);
    order(&mut sim, 0, command::MOVE, [id, away.x, away.y]);
    run(&mut sim, 200);
    assert_eq!(up(&sim), 7);
    walls::assert_nobody_in_walls(&sim);
}
