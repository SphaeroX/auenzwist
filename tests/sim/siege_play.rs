//! States of a siege that the browser tests play on in the finished game: a camp before a
//! hostile wall, an own wall under attack, and a storm with 400 men. Read by
//! `tests/support/native-siege-play.ts`.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Troop, command};
use auenzwist_sim::map::Terrain;
use auenzwist_sim::math::Point;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;

type Tile = (i32, i32);
/// Pieces on either side of the gate.
const HALF: i32 = 7;
/// Men in the storm.
const CROWD: usize = 400;

fn is_free(sim: &Sim, x: i32, y: i32) -> bool {
    let size = sim.map.size;
    let is_inside = (1..size - 1).contains(&x) && (1..size - 1).contains(&y);
    let tile = (y * size + x) as usize;
    is_inside && sim.view(0)[tile] > 0 && sim.map.terrain[tile] == Terrain::Grass
}

/// A match without the computer, whose wall from west to east has a gate in its middle. The tile
/// is that of the gate, the attackers come from the south.
fn front(owner: usize, half: i32) -> (Sim, Tile) {
    let mut sim = Sim::new(12, Difficulty::Easy);
    // The computer would lead its crews away from the scene.
    sim.opponent = None;
    for player in &mut sim.players {
        player.residents = 260;
        player.goods = [900; 5];
    }
    let (cx, cy) = sim.castle(0).expect("castle").center().tile();
    let size = sim.map.size;
    let is_open = |x: i32, y: i32| {
        (y - 5..=y + 10)
            .all(|row| (x - half - 1..=x + half + 1).all(|column| is_free(&sim, column, row)))
    };
    let mut places: Vec<Tile> = (0..size)
        .flat_map(|y| (0..size).map(move |x| (x, y)))
        .collect();
    places.sort_by_key(|&(x, y)| (x - cx).pow(2) + (y - cy).pow(2));
    let found = places.into_iter().find(|&(x, y)| is_open(x, y));
    let (x, y) = found.expect("an open place");
    for column in x - half..=x + half {
        let part = match column - x {
            0 => WallPart::Gate,
            at if at == half => WallPart::Tower,
            _ => WallPart::Wall,
        };
        sim.put_piece(owner, column, y, part);
    }
    (sim, (x, y))
}

fn squad(sim: &mut Sim, owner: usize, kind: Troop, (x, y): Tile) -> i32 {
    sim.spawn_squad(owner, kind, Point::tile_center(x, y))
}

/// Sends a squad that stands behind the wall onto it.
fn climb(sim: &mut Sim, owner: usize, squad: i32, (x, y): Tile) {
    let up = Point::tile_center(x, y);
    sim.command(owner as i32, command::MOVE, squad, up.x, up.y, 0);
}

fn piece(sim: &Sim, (x, y): Tile) -> i32 {
    let tile = (y * sim.map.size + x).cast_unsigned();
    let mut pieces = sim.walls.pieces.iter();
    pieces.find(|piece| piece.tile == tile).expect("piece").id
}

fn pass(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.tick();
    }
}

/// Own sappers and spearmen before an empty hostile wall, with goods for everything.
fn camp() -> (Sim, Tile) {
    let (mut sim, (x, y)) = front(1, HALF);
    squad(&mut sim, 0, Troop::Sapper, (x, y + 7));
    squad(&mut sim, 0, Troop::Spearman, (x - 5, y + 7));
    pass(&mut sim, 10);
    (sim, (x, y))
}

/// Own spearmen and sappers on the own wall. A ram comes for its gate and spearmen carry a
/// ladder to the west of it.
fn defence() -> (Sim, Tile) {
    let (mut sim, (x, y)) = front(0, HALF);
    let west = squad(&mut sim, 0, Troop::Spearman, (x - 4, y - 3));
    let sappers = squad(&mut sim, 0, Troop::Sapper, (x + 2, y - 3));
    climb(&mut sim, 0, west, (x - 4, y));
    climb(&mut sim, 0, sappers, (x + 2, y));
    pass(&mut sim, 200);
    for (kind, troop, east) in [
        (GearKind::Ram, Troop::Sapper, 0),
        (GearKind::Ladder, Troop::Spearman, -4),
    ] {
        let crew = squad(&mut sim, 1, troop, (x + east, y + 9));
        let goal = piece(&sim, (x + east, y));
        let place = Point::tile_center(x + east, y + 8);
        let id = sim.put_gear(1, kind, place, crew, goal);
        sim.command(1, command::USE_GEAR, id, goal, 0, 0);
    }
    (sim, (x, y))
}

/// Walls, all kinds of gear, fire, bees and 400 men in one picture.
fn storm() -> (Sim, Tile) {
    let (mut sim, (x, y)) = front(0, HALF);
    let mut men = 0;
    let mut fits = 0;
    while men < CROWD {
        let own = fits % 2 == 0;
        let nth = fits / 2;
        let column = x - HALF + (nth % 7) * 2 + 1;
        let row = nth / 7;
        let kind = [Troop::Spearman, Troop::Archer, Troop::FootKnight][(nth % 3) as usize];
        let (owner, at) = if own {
            (0, (column, y - 2 - row))
        } else {
            (1, (column, y + 6 + row))
        };
        let id = squad(&mut sim, owner, kind, at);
        men += sim.soldiers.iter().filter(|man| man.squad == id).count();
        if own && row == 0 {
            climb(&mut sim, 0, id, (column, y));
        }
        fits += 1;
    }
    for (east, kind) in [
        (-6, GearKind::Ladder),
        (-3, GearKind::Shelter),
        (0, GearKind::Ram),
        (3, GearKind::Ladder),
        (6, GearKind::Sling),
    ] {
        let crew = squad(&mut sim, 1, Troop::Sapper, (x + east, y + 5));
        let goal = piece(&sim, (x + east, y));
        let place = Point::tile_center(x + east, y + 4);
        let id = sim.put_gear(1, kind, place, crew, goal);
        if kind != GearKind::Shelter {
            sim.command(1, command::USE_GEAR, id, goal, 0, 0);
        }
    }
    (sim, (x, y))
}

#[test]
fn the_ram_reaches_the_gate() {
    let (mut sim, at) = defence();
    let gate = piece(&sim, at);
    assert!(sim.walls.up.len() >= 16, "two squads stand on the wall");
    pass(&mut sim, 300);
    let mut pieces = sim.walls.pieces.iter();
    let hurt = pieces.find(|piece| piece.id == gate).expect("the gate");
    assert!(hurt.hp < WallPart::Gate.data().hp);
}

#[test]
fn four_hundred_men_storm_the_wall() {
    let (mut sim, _) = storm();
    assert!(sim.soldiers.len() >= CROWD);
    assert_eq!(sim.walls.craft.gear.len(), 5);
    pass(&mut sim, 100);
    assert!(sim.soldiers.len() >= CROWD / 2);
}

/// `cargo test --test siege_play -- --ignored --nocapture`
#[test]
#[ignore = "prints saves"]
fn print_saves() {
    let scenes = [("camp", camp()), ("defence", defence()), ("storm", storm())];
    let scenes = scenes.map(|(name, (sim, (x, y)))| {
        let save = sim.save();
        format!(
            "\"{name}\":{{\"save\":{save:?},\"x\":{x},\"y\":{y},\"size\":{}}}",
            sim.map.size
        )
    });
    println!("saves {{{}}}", scenes.join(","));
}
