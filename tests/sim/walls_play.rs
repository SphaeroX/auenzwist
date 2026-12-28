//! States of a match with walls that the browser tests play on in the finished game: goods for
//! building, a wall with a gate, a breach about to open, and 500 pieces. Read by
//! `tests/support/native-walls-play.ts`.

use auenzwist_sim::data::{Difficulty, Troop, command};
use auenzwist_sim::math::Point;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};

type Tile = (i32, i32);
const HALF: i32 = 5;
const MANY: usize = 500;

/// A match with goods and people, and the open place next to the own castle.
fn place() -> (Sim, Tile) {
    let mut sim = Sim::new(12, Difficulty::Easy);
    for player in &mut sim.players {
        player.residents = 200;
        player.goods = [900; 5];
    }
    let (cx, cy) = sim.castle(0).expect("castle").center().tile();
    let size = sim.map.size;
    let is_open = |x: i32, y: i32| {
        let mut rows = y - HALF - 1..=y + HALF + 1;
        rows.all(|row| (x - HALF - 1..=x + HALF + 1).all(|column| is_free(&sim, column, row)))
    };
    let mut places: Vec<Tile> = (0..size)
        .flat_map(|y| (0..size).map(move |x| (x, y)))
        .collect();
    places.sort_by_key(|&(x, y)| (x - cx).pow(2) + (y - cy).pow(2));
    let found = places.into_iter().find(|&(x, y)| is_open(x, y));
    let found = found.expect("an open place");
    (sim, found)
}

fn is_free(sim: &Sim, x: i32, y: i32) -> bool {
    let size = sim.map.size;
    let is_inside = (1..size - 1).contains(&x) && (1..size - 1).contains(&y);
    let tile = (y * size + x) as usize;
    is_inside && sim.view(0)[tile] > 0 && !sim.map.terrain[tile].is_wet()
}

fn squad(sim: &mut Sim, owner: usize, kind: Troop, (x, y): Tile) -> i32 {
    sim.spawn_squad(owner, kind, Point::tile_center(x, y))
}

/// A stone wall from west to east with a gate in its middle and a squad on either side of duty.
fn gate() -> (Sim, Tile) {
    let (mut sim, (x, y)) = place();
    for column in x - HALF..=x + HALF {
        let part = match column - x {
            0 => WallPart::Gate,
            5 => WallPart::Tower,
            _ => WallPart::Wall,
        };
        sim.put_piece(0, column, y, part);
    }
    squad(&mut sim, 0, Troop::Spearman, (x, y - 3));
    (sim, (x, y))
}

/// The same wall, with archers above and sappers of the enemy at a brittle piece.
fn breach() -> (Sim, Tile) {
    let (mut sim, (x, y)) = gate();
    let archers = squad(&mut sim, 0, Troop::Archer, (x - 3, y - 2));
    let up = Point::tile_center(x - 3, y);
    sim.command(0, command::MOVE, archers, up.x, up.y, 0);
    for _ in 0..150 {
        sim.tick();
    }
    let tile = (y * sim.map.size + x + 2).cast_unsigned();
    let mut pieces = sim.walls.pieces.iter();
    let weak = pieces.find(|piece| piece.tile == tile).expect("piece").id;
    sim.hurt_wall(weak, WallPart::Wall.data().hp * 11 / 12);
    for east in [1, 3] {
        let foe = squad(&mut sim, 1, Troop::Sapper, (x + east, y + 5));
        sim.command(1, command::ATTACK_WALL, foe, weak, 0, 0);
    }
    (sim, (x, y))
}

/// Rows of walls on free ground around the castle, every tenth piece a tower or a gate.
fn many() -> (Sim, Tile) {
    let (mut sim, at) = place();
    let size = sim.map.size;
    let castle = sim.castle(0).expect("castle").center().tile();
    let mut tiles: Vec<Tile> = (0..size)
        .flat_map(|y| (0..size).map(move |x| (x, y)))
        .filter(|&(x, y)| (y % 4 == 0 && x % 9 != 0) && is_free(&sim, x, y))
        .collect();
    tiles.sort_by_key(|&(x, y)| {
        (
            (x - castle.0).pow(2) + (y - castle.1).pow(2),
            pack_tile((x, y)),
        )
    });
    for &(x, y) in tiles.iter().take(MANY) {
        let part = match x % 9 {
            4 => WallPart::Gate,
            8 => WallPart::Tower,
            _ => WallPart::Wall,
        };
        sim.put_piece(0, x, y, part);
    }
    (sim, at)
}

#[test]
fn the_sappers_open_the_breach() {
    let (mut sim, _) = breach();
    assert!(!sim.walls.up.is_empty(), "archers on the wall");
    for _ in 0..600 {
        sim.tick();
    }
    assert!(!sim.walls.rubble.is_empty());
}

#[test]
fn five_hundred_pieces_stand() {
    assert_eq!(many().0.walls.pieces.len(), MANY);
}

/// `cargo test --test walls_play -- --ignored --nocapture`
#[test]
#[ignore = "prints saves"]
fn print_saves() {
    let scenes = [
        ("yard", place()),
        ("gate", gate()),
        ("breach", breach()),
        ("many", many()),
    ];
    let scenes = scenes.map(|(name, (sim, (x, y)))| {
        let save = sim.save();
        format!(
            "\"{name}\":{{\"save\":{save:?},\"x\":{x},\"y\":{y},\"size\":{}}}",
            sim.map.size
        )
    });
    println!("saves {{{}}}", scenes.join(","));
}
