//! Draws the land of a new match from its seed: a river with its feeders, seats at equal ways
//! to everything they need, three markets, woods and hills.
//!
//! Every draft uses a chance of its own. The first one that passes all checks is the land, so
//! the same seed always ends at the same one. Plan and numbers: `docs/architecture.md`.

use crate::data::{CASTLE_REACH, CASTLE_SIZE, Kind, MAX_SLOPE_PER_TILE};
use crate::map::{Land, Map, Terrain, castle_center};
use crate::math::{Point, UNIT};
use crate::path::FAR;
use crate::rng::{Rng, mix};
use crate::{places, relief, river_net};

/// Of 5760 lands none threw away more than 8, of 5000 large ones for four none more than 9.
const DRAFTS: u64 = 200;

/// The land and the number of drafts thrown away. `None` if no draft is good. No such seed is
/// known.
pub fn draw(seed: u32, land: Land) -> Option<(Map, u64)> {
    (0..DRAFTS).find_map(|draft| {
        // The size and the seats give another land, not the same one with more room.
        let kind = (land.size() + land.seats()) as u64;
        let mut rng = Rng::new(mix(u64::from(seed) + (draft << 32) + (kind << 48)));
        Some((draw_draft(&mut rng, land)?, draft))
    })
}

fn draw_draft(rng: &mut Rng, land: Land) -> Option<Map> {
    let mut waters = river_net::draw(rng, land)?;
    // Before anything else is placed, because every gate looks south.
    waters.turn(
        rng.range(0, 1) == 1,
        rng.range(0, 1) == 1,
        rng.range(0, 1) == 1,
    );

    let mut map = Map {
        size: land.size(),
        flow: waters.flow()?,
        terrain: std::mem::take(&mut waters.terrain),
        heights: Vec::new(),
        castles: [(0, 0); 2],
        starts: Vec::new(),
        markets: Vec::new(),
    };
    places::settle(rng, &mut map, &waters)?;
    let noise = u64::from(rng.draw());
    places::plant(rng, &mut map, noise);
    // Asked before the markets and the heights, which take their time.
    let fields = map.ways_from_gates(FAR - 1);
    if !is_even_for_all(&map, &fields) {
        return None;
    }
    const ATTEMPTS: i32 = 3;
    map.markets =
        (0..ATTEMPTS).find_map(|_| places::choose_markets(rng, &mut map, &waters, &fields))?;
    map.heights = relief::draw(&map, noise, waters.mouth);
    is_good(&map).then_some(map)
}

/// Checks the finished land, whatever the drawing had in mind.
fn is_good(map: &Map) -> bool {
    let walk = map.walk();
    let fields = map.ways_from_gates(FAR - 1);
    let to_markets: Vec<u32> = fields
        .iter()
        .map(|field| {
            let ways = map.markets.iter().map(|&(x, y)| map.index(x, y));
            ways.flatten()
                .map(|tile| field[tile])
                .fold(0, u32::saturating_add)
        })
        .collect();

    let mut is_castle = vec![false; walk.len()];
    for tile in (0..map.starts.len()).flat_map(|seat| map.seat_tiles(seat)) {
        is_castle[tile] = true;
    }
    let is_whole =
        (0..walk.len()).all(|tile| walk[tile] == 0 || is_castle[tile] || fields[0][tile] != FAR);
    let are_apart = places::are_apart(map, &fields);
    is_whole
        && are_apart
        && is_even_for_all(map, &fields)
        && is_even(
            to_markets.into_iter(),
            places::market_spread(map.starts.len()),
        )
        && map.starts.iter().all(|&start| can_live(map, start))
}

/// The same ways to wood, stone, iron and shore for every seat, and about as much ground.
/// `fields` are the ways from the gates.
fn is_even_for_all(map: &Map, fields: &[Vec<u32>]) -> bool {
    let ways: Vec<[u32; 4]> = fields
        .iter()
        .map(|field| map.nearest_resources(field))
        .collect();
    let rooms: Vec<u32> = map.starts.iter().map(|&start| room(map, start)).collect();
    (0..4).all(|resource| is_even(ways.iter().map(|ways| ways[resource]), 10))
        && is_even(rooms.into_iter(), 30)
}

/// No value is more than this many percent above another one.
pub(crate) fn is_even(values: impl Iterator<Item = u32> + Clone, percent: u32) -> bool {
    let (low, high) = (values.clone().min(), values.max());
    low.zip(high)
        .is_some_and(|(low, high)| high != FAR && high * 100 <= low * (100 + percent))
}

/// Woodcutter, quarry, iron mine and fisher have a choice of places from the beginning. A
/// deposit on a slope or behind the reach of the castle is none.
fn can_live(map: &Map, start: (i32, i32)) -> bool {
    /// Buildings of the player may stand on some of them.
    const PLACES: usize = 6;
    let castle = castle_center(start);
    let reach = CASTLE_REACH / UNIT + 1;
    let middle = (start.0 + CASTLE_SIZE / 2, start.1 + CASTLE_SIZE / 2);
    let kinds = [Kind::Woodcutter, Kind::Quarry, Kind::IronMine, Kind::Fisher];
    kinds.into_iter().all(|kind| {
        let size = kind.data().size;
        let half = size * UNIT / 2;
        let is_good = |&(x, y): &(i32, i32)| {
            let center = Point::new(x * UNIT + half, y * UNIT + half);
            let inside = 0..=map.size - size;
            inside.contains(&x)
                && inside.contains(&y)
                && castle.within(center, CASTLE_REACH)
                && map.has_site(kind, x, y)
                && map
                    .footprint(x, y, size)
                    .all(|tile| map.terrain[tile] == Terrain::Grass)
                && map.slope(x, y, size) <= MAX_SLOPE_PER_TILE * size
        };
        (middle.1 - reach..=middle.1 + reach)
            .flat_map(|y| (middle.0 - reach..=middle.0 + reach).map(move |x| (x, y)))
            .filter(is_good)
            .nth(PLACES - 1)
            .is_some()
    })
}

/// Tiles of grass where the owner of a castle may build from the beginning.
fn room(map: &Map, start: (i32, i32)) -> u32 {
    let castle = castle_center(start);
    let mut room = 0;
    let mut tile = 0;
    for y in 0..map.size {
        for x in 0..map.size {
            let is_near = castle.within(Point::tile_center(x, y), CASTLE_REACH);
            room += u32::from(is_near && map.terrain[tile] == Terrain::Grass);
            tile += 1;
        }
    }
    room
}
