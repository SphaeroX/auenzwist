//! A siege with crowns, gates, breaches, mending and a wall under construction as a reference
//! for `sim.wasm`: `tests/support/native-walls.ts` starts this file and lets the browsers go on
//! from the same save.

use auenzwist_sim::data::{Difficulty, LineKind, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::Point;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};

const TICKS: i32 = 900;
const STEP: i32 = 10;
const REACH: i32 = 9;

/// `cargo test --test walls_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints two sieges"]
fn print_sieges() {
    let sieges: Vec<String> = [Land::SMALL, Land::LARGE].map(print_siege).into();
    println!("sieges [{}]", sieges.join(","));
}

/// The middle of the first dry open place for a ring and an army south of it.
fn open_place(sim: &Sim) -> (i32, i32) {
    let size = sim.map.size;
    let is_free = |x: i32, y: i32| {
        let is_inside = (1..size - 1).contains(&x) && (1..size - 1).contains(&y);
        let tile = (y * size + x) as usize;
        is_inside && sim.view(0)[tile] > 0 && !sim.map.terrain[tile].is_wet()
    };
    let is_open = |x: i32, y: i32| {
        let mut columns = x - REACH - 1..=x + REACH + 1;
        columns.all(|column| (y - REACH - 1..=y + REACH + 9).all(|row| is_free(column, row)))
    };
    let mut places = (0..size).flat_map(|y| (0..size).map(move |x| (x, y)));
    places.find(|&(x, y)| is_open(x, y)).expect("an open place")
}

fn print_siege(size: i32) -> String {
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, 21, Some(Difficulty::Hard));
    let (x, y) = open_place(&sim);
    for row in y - REACH..=y + REACH {
        for column in x - REACH..=x + REACH {
            if (column - x).abs() == REACH || (row - y).abs() == REACH {
                sim.put_piece(0, column, row, WallPart::Wall);
            }
        }
    }
    sim.put_piece(0, x - 5, y + REACH, WallPart::Gate);
    sim.put_piece(0, x + 5, y + REACH, WallPart::Tower);
    let mut give: Vec<[i32; 7]> = Vec::new();
    let mut given = |sim: &mut Sim, player: i32, kind: i32, [a, b, c]: [i32; 3]| {
        sim.command(player, kind, a, b, c, 0);
        give.push([sim.tick, player, kind, a, b, c, 0]);
    };
    for player in &mut sim.players {
        player.residents = 260;
        player.goods = [900; 5];
    }
    let center = |x: i32, y: i32| Point::tile_center(x, y);
    let archers = [-6, 0, 6].map(|east| sim.spawn_squad(0, Troop::Archer, center(x + east, y + 4)));
    let guards = [-5, 5].map(|east| sim.spawn_squad(0, Troop::Spearman, center(x + east, y)));
    let sappers = sim.spawn_squad(0, Troop::Sapper, center(x, y));
    let foes: Vec<i32> = (0..12)
        .map(|at: i32| {
            let place = center(x - 7 + at % 6 * 3, y + REACH + 5 + at / 6 * 3);
            sim.spawn_squad(1, Troop::EVERY[at as usize % 6], place)
        })
        .collect();
    let piece = |sim: &Sim, east: i32| {
        let tile = pack_tile((x + east, y + REACH));
        let (column, row) = (tile & 0xffff, tile >> 16);
        let tile = (row * size + column).cast_unsigned();
        let mut pieces = sim.walls.pieces.iter();
        pieces.find(|piece| piece.tile == tile).expect("a piece").id
    };
    let (weak, other) = (piece(&sim, 0), piece(&sim, 2));
    sim.hurt_wall(weak, 1500);
    sim.hurt_wall(other, 900);
    let (mended, gate) = (piece(&sim, -8), piece(&sim, -5));
    sim.hurt_wall(mended, 600);
    let save = sim.save();

    for (at, id) in archers.into_iter().enumerate() {
        let to = center(x - 6 + 6 * at as i32, y + REACH);
        given(&mut sim, 0, command::MOVE, [id, to.x, to.y]);
    }
    given(&mut sim, 0, command::MEND_WALL, [sappers, mended, 0]);
    for (at, id) in foes.iter().enumerate() {
        let target = [weak, other][at % 2];
        given(&mut sim, 1, command::ATTACK_WALL, [*id, target, 0]);
    }
    // A palisade within the ring, a sortie through the gate, the gate shut behind it.
    let row = y - 4;
    let line = [
        LineKind::Palisade.id(),
        pack_tile((x - 3, row)),
        pack_tile((x + 3, row)),
    ];
    given(&mut sim, 0, command::BUILD_LINE, line);
    let mut sums = Vec::new();
    let (mut most_up, mut rubble) = (0, 0);
    while sim.tick < TICKS {
        sim.tick();
        most_up = most_up.max(sim.walls.up.len());
        rubble = rubble.max(sim.walls.rubble.len());
        // The browser gives orders before the next step, so the sums come first.
        if sim.tick % STEP == 0 {
            let mut words = sim.checksums().words().to_vec();
            words.extend(sim.wall_words());
            sums.push(words);
        }
        if sim.tick == 200 {
            for id in guards {
                let to = center(x - 5, y + REACH + 6);
                given(&mut sim, 0, command::MOVE, [id, to.x, to.y]);
            }
        }
        if sim.tick == 320 || sim.tick == 600 {
            let mode = if sim.tick == 320 { 2 } else { 0 };
            given(&mut sim, 0, command::SET_GATE, [gate, mode, 0]);
        }
    }
    assert!(most_up >= 15 && rubble > 0, "{most_up} up, {rubble} fell");
    format!("{{\"save\":{save:?},\"commands\":{give:?},\"sums\":{sums:?}}}")
}
