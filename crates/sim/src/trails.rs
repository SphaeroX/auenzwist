//! The trodden ways of a new land: from both gates to every market and to the nearest bridges
//! and fords, and the place before each gate. The page draws them, so they help everybody from
//! the beginning.
//!
//! Worked out from the map alone, therefore not part of a save. The first land has none.

use crate::data::{CASTLE_SIZE, LineKind};
use crate::map::{Map, Terrain};
use crate::path::{self, FAR, Walk};

type Tile = (i32, i32);

/// To so many crossings, not over the whole land.
const NEAREST_CROSSINGS: usize = 3;

/// Rows of the place before a gate where everybody comes together, and the tiles that it leaves
/// out at both ends of the south wall. The page draws the same, see `src/world/wear.ts`.
const FORECOURT_ROWS: i32 = 2;
const FORECOURT_EDGE: i32 = 1;

/// People walk around woods and rocks rather than through them. `path` allows at most 22.
fn effort(terrain: Terrain) -> u8 {
    match terrain {
        Terrain::Water => 0,
        Terrain::Grass | Terrain::Bridge => 10,
        Terrain::Ford => 12,
        Terrain::Forest => 20,
        Terrain::Stone | Terrain::Iron => 22,
    }
}

/// Every trail from its gate to its end, tile by tile. The places before the gates come last,
/// row by row.
pub fn draw(map: &Map) -> Vec<Vec<u32>> {
    let mut trails = Vec::new();
    if map.markets.is_empty() {
        return trails;
    }
    let efforts = map.terrain.iter().map(|&terrain| effort(terrain));
    let mut walk = Walk::new(map.size, efforts.collect());
    for seat in 0..map.castles.len() {
        for tile in map.footprint(map.castles[seat].0, map.castles[seat].1, CASTLE_SIZE) {
            walk[tile] = 0;
        }
    }
    let middles = crossings(map);
    for seat in 0..map.castles.len() {
        let gate = map.before_gate(seat);
        let from_gate = path::distances(&walk, &[gate]);
        let markets = map.markets.iter().filter_map(|&(x, y)| map.index(x, y));
        let mut near: Vec<(u32, usize)> = middles
            .iter()
            .map(|&tile| (from_gate[tile], tile))
            .filter(|&(way, _)| way != FAR)
            .collect();
        near.sort_unstable();
        near.truncate(NEAREST_CROSSINGS);
        for goal in markets.chain(near.into_iter().map(|(_, tile)| tile)) {
            let field = path::distances(&walk, &[goal]);
            if field[gate] == FAR {
                continue;
            }
            let trail = path::route(&walk, &field, gate);
            for &tile in &trail {
                // A trail that is there already is walked again.
                if !map.terrain[tile as usize].is_wet() {
                    walk[tile as usize] = LineKind::Way.data().walk_cost;
                }
            }
            trails.push(trail);
        }
    }
    for &castle in &map.castles {
        trails.extend(forecourt(map, castle));
    }
    trails
}

/// The place before a gate. Ground that is no meadow or wood divides a row.
fn forecourt(map: &Map, (x, y): Tile) -> Vec<Vec<u32>> {
    let columns = x + FORECOURT_EDGE..x + CASTLE_SIZE - FORECOURT_EDGE;
    let mut rows = Vec::new();
    for row in y + CASTLE_SIZE..y + CASTLE_SIZE + FORECOURT_ROWS {
        let tiles = columns
            .clone()
            .filter_map(|column| map.index(column, row))
            .filter(|&tile| matches!(map.terrain[tile], Terrain::Grass | Terrain::Forest))
            .map(|tile| tile as u32);
        let mut part: Vec<u32> = Vec::new();
        for tile in tiles {
            if part.last().is_some_and(|&last| last + 1 != tile) {
                rows.push(std::mem::take(&mut part));
            }
            part.push(tile);
        }
        if !part.is_empty() {
            rows.push(part);
        }
    }
    rows
}

/// The middle tile of every bridge and every ford.
fn crossings(map: &Map) -> Vec<usize> {
    let mut seen = vec![false; map.terrain.len()];
    let mut middles = Vec::new();
    let mut start = 0;
    for y in 0..map.size {
        for x in 0..map.size {
            let kind = map.terrain[start];
            if matches!(kind, Terrain::Bridge | Terrain::Ford) && !seen[start] {
                seen[start] = true;
                middles.extend(middle(map, &connected(map, &mut seen, (x, y), kind)));
            }
            start += 1;
        }
    }
    middles
}

fn connected(map: &Map, seen: &mut [bool], start: Tile, kind: Terrain) -> Vec<Tile> {
    let mut tiles = vec![start];
    let mut at = 0;
    while let Some(&(x, y)) = tiles.get(at) {
        at += 1;
        for (x, y) in [(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)] {
            let Some(tile) = map.index(x, y) else {
                continue;
            };
            if map.terrain[tile] == kind && !seen[tile] {
                seen[tile] = true;
                tiles.push((x, y));
            }
        }
    }
    tiles
}

fn middle(map: &Map, tiles: &[Tile]) -> Option<usize> {
    let columns = || tiles.iter().map(|&(x, _)| x);
    let rows = || tiles.iter().map(|&(_, y)| y);
    // Twice the middle, so that nothing is rounded.
    let x = columns().min()? + columns().max()?;
    let y = rows().min()? + rows().max()?;
    let away = |&&(tx, ty): &&Tile| ((2 * tx - x).pow(2) + (2 * ty - y).pow(2), ty, tx);
    let &(x, y) = tiles.iter().min_by_key(away)?;
    map.index(x, y)
}
