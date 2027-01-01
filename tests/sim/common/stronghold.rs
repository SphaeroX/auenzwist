//! Walls in matches with research, on level grass and on a land as its seed draws it.
#![allow(dead_code, reason = "not every test file uses every helper")]

use crate::common::{grant, grass};
use auenzwist_sim::data::{Reason, command};
use auenzwist_sim::houses::Lineup;
use auenzwist_sim::map::Land;
use auenzwist_sim::research::Advance;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};

pub type Tile = (i32, i32);

pub const MASONS: [Advance; 1] = [Advance::MasonsLodge];
pub const GATES: [Advance; 2] = [Advance::MasonsLodge, Advance::Portcullis];
pub const MOATS: [Advance; 3] = [Advance::MasonsLodge, Advance::Portcullis, Advance::Moat];

/// Level grass, both players rich, the first one with these advances.
pub fn field(advances: &[Advance]) -> Sim {
    let mut sim = grass(7);
    for player in &mut sim.players {
        player.goods = [2000; 5];
    }
    grant(&mut sim, 0, advances);
    sim
}

/// A drawn land, because a save keeps no terrain, with the middle of an open place in it.
pub fn drawn(advances: &[Advance]) -> (Sim, Tile) {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_research(land, 21, Lineup::default());
    for player in &mut sim.players {
        player.goods = [2000; 5];
    }
    grant(&mut sim, 0, advances);
    let size = sim.map.size;
    let is_free = |x: i32, y: i32| {
        let is_inside = (1..size - 1).contains(&x) && (1..size - 1).contains(&y);
        is_inside && {
            let tile = (y * size + x) as usize;
            let is_trodden = sim.trails.iter().flatten().any(|&t| t as usize == tile);
            sim.view(0)[tile] == 10 && !sim.map.terrain[tile].is_wet() && !is_trodden
        }
    };
    // Heights lie on the corners of the tiles.
    let row = size as usize + 1;
    let is_level = |x: i32, y: i32| {
        let corners = (y - 7..=y + 8).flat_map(|y| (x - 7..=x + 8).map(move |x| (x, y)));
        let heights = corners.map(|(x, y)| sim.map.heights[y as usize * row + x as usize]);
        let heights: Vec<i32> = heights.collect();
        heights
            .iter()
            .max()
            .zip(heights.iter().min())
            .is_some_and(|(high, low)| high - low < 300)
    };
    let is_open = |x: i32, y: i32| {
        (x - 7..=x + 7).all(|column| (y - 7..=y + 9).all(|row| is_free(column, row)))
            && is_level(x, y)
    };
    let mut places = (0..size).flat_map(|y| (0..size).map(move |x| (x, y)));
    let place = places.find(|&(x, y)| is_open(x, y));
    let place = place.expect("an open place");
    (sim, place)
}

pub fn row(sim: &mut Sim, owner: usize, columns: std::ops::RangeInclusive<i32>, y: i32) {
    for x in columns {
        sim.put_piece(owner, x, y, WallPart::Wall);
    }
}

pub fn ring(sim: &mut Sim, owner: usize, (cx, cy): Tile, reach: i32) {
    for y in cy - reach..=cy + reach {
        for x in cx - reach..=cx + reach {
            if (x - cx).abs() == reach || (y - cy).abs() == reach {
                sim.put_piece(owner, x, y, WallPart::Wall);
            }
        }
    }
}

pub fn hurt(sim: &mut Sim, id: i32, missing: i32) {
    let piece = sim.walls.pieces.iter_mut().find(|piece| piece.id == id);
    let piece = piece.expect("a piece");
    piece.hp = piece.part.data().hp - missing;
}

pub fn hp(sim: &Sim, id: i32) -> i32 {
    sim.piece(id).expect("a piece").hp
}

pub fn drop_gate(sim: &mut Sim, owner: i32, id: i32) -> Reason {
    sim.command(owner, command::DROP_GATE, id, 0, 0, 0)
}

pub fn dig(sim: &mut Sim, owner: i32, from: Tile, to: Tile) -> Reason {
    let (from, to) = (pack_tile(from), pack_tile(to));
    sim.command(owner, command::BUILD_MOAT, from, to, 0, 0)
}

pub fn tile(sim: &Sim, (x, y): Tile) -> usize {
    (y * sim.map.size + x) as usize
}

/// Every save part, to change words with correct sums.
pub fn forged(words: &[i32], part: usize, change: impl FnOnce(&mut Vec<i32>)) -> Vec<i32> {
    use auenzwist_sim::checksum::{fold, xxh64};
    let mut change = Some(change);
    let mut out = words[..2].to_vec();
    let (mut at, mut number) = (2, 0);
    while at < words.len() {
        let length = words[at] as usize;
        let mut section = words[at + 2..at + 2 + length].to_vec();
        if number == part
            && let Some(change) = change.take()
        {
            change(&mut section);
        }
        let bytes: Vec<u8> = section.iter().flat_map(|word| word.to_le_bytes()).collect();
        out.extend([section.len() as i32, fold(xxh64(&bytes, 0)).cast_signed()]);
        out.extend(section);
        (at, number) = (at + 2 + length, number + 1);
    }
    out
}
