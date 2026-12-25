//! Heights of a new land: banks along the water, even ground at castles and markets, hills in
//! between that get lower towards the mouth.

use crate::map::{Map, Noise, Terrain, castle_center};
use crate::math::{Point, UNIT};
use crate::river_net::Tile;

/// Straight and slanting step of a distance.
const STRAIGHT: i32 = 5;
const SLANTING: i32 = 7;

/// Beyond this distance neither castles nor markets shape the ground.
const NEAR: i32 = 31 * UNIT;

/// Centimetres per tile corner.
pub(crate) fn draw(map: &Map, noise: u64, mouth: Tile) -> Vec<i32> {
    let corners = map.size + 1;
    let touches = |x: i32, y: i32, matches: &dyn Fn(Terrain) -> bool| {
        [(-1, -1), (0, -1), (-1, 0), (0, 0)]
            .iter()
            .any(|(dx, dy)| map.at(x + dx, y + dy).is_some_and(matches))
    };
    let mut wet = Vec::new();
    let mut dry = Vec::new();
    for y in 0..corners {
        for x in 0..corners {
            wet.push(touches(x, y, &Terrain::is_wet));
            dry.push(touches(x, y, &|terrain| !terrain.is_wet()));
        }
    }
    let to_water = corner_distances(corners, &wet);
    let to_land = corner_distances(corners, &dry);

    let castles: Vec<Point> = map
        .starts
        .iter()
        .map(|&start| castle_center(start))
        .collect();
    let mut heights = Vec::with_capacity(wet.len());
    let mut shifts = Noise::new(noise ^ 10, 9);
    let mut hills = Noise::new(noise ^ 2, 25);
    let mut bumps = Noise::new(noise ^ 3, 11);
    for y in 0..corners {
        for x in 0..corners {
            let corner = heights.len();
            if wet[corner] {
                let depth = -(20 + 55 * to_land[corner] / STRAIGHT).min(200);
                let is_shallow = touches(x, y, &|terrain| terrain == Terrain::Ford);
                heights.push(if is_shallow { depth.max(-30) } else { depth });
                continue;
            }
            let here = Point::new(x * UNIT, y * UNIT);
            let from_castle = castles
                .iter()
                .map(|castle| castle.dist_within(here, NEAR))
                .min();
            let from_market = map
                .markets
                .iter()
                .map(|&(x, y)| Point::tile_center(x, y).dist_within(here, NEAR))
                .min();
            // The town needs even ground, the hills begin behind it. A second noise hides the
            // circle.
            let shift = shifts.at(x, y);
            let town = share(
                from_castle.unwrap_or(NEAR) - 14 * UNIT - 5 * shift,
                11 * UNIT,
            );
            let market = share(from_market.unwrap_or(NEAR) - 4 * UNIT - shift, 7 * UNIT);
            let valley = share(to_water[corner] - 2 * STRAIGHT, 11 * STRAIGHT);
            // High where the river comes from, low where it goes.
            let above = Point::new(x, y).dist(Point::new(mouth.0, mouth.1));
            let source = 620 + 560 * share(above, map.size) / UNIT;

            // Hills rise out of a flat valley, so only the upper part of the noise counts.
            let wide = (hills.at(x, y) - 400).max(0) * 1500;
            let small = bumps.at(x, y) * 150;
            let height = [town, market, valley, source]
                .into_iter()
                .fold((wide + small) / UNIT, |height, share| height * share / UNIT);
            heights.push(30 + (to_water[corner] * 22 / STRAIGHT).min(170) + height);
        }
    }
    smooth(corners, &heights)
}

/// Every dry corner becomes the average of its surroundings, twice.
fn smooth(side: i32, heights: &[i32]) -> Vec<i32> {
    const LOWEST: i32 = 12;
    let mut heights = heights.to_vec();
    for _ in 0..2 {
        let before = heights.clone();
        let mut corner = 0;
        for y in 0..side {
            for x in 0..side {
                if before[corner] > 0 {
                    let mut sum = 0;
                    let mut count = 0;
                    for ny in (y - 1).max(0)..=(y + 1).min(side - 1) {
                        for nx in (x - 1).max(0)..=(x + 1).min(side - 1) {
                            sum += before[(ny * side + nx) as usize].max(0);
                            count += 1;
                        }
                    }
                    heights[corner] = (sum / count).max(LOWEST);
                }
                corner += 1;
            }
        }
    }
    heights
}

/// 0 to `UNIT` while a value runs from 0 to `whole`.
fn share(value: i32, whole: i32) -> i32 {
    value.clamp(0, whole) * UNIT / whole
}

/// Way of every corner to the nearest source, in steps of `STRAIGHT` and `SLANTING`. One pass
/// from the top left and one back are enough.
fn corner_distances(side: i32, sources: &[bool]) -> Vec<i32> {
    const FAR_OFF: i32 = 1 << 20;
    let mut distances: Vec<i32> = sources
        .iter()
        .map(|&is_source| if is_source { 0 } else { FAR_OFF })
        .collect();
    let mut relax = |x: i32, y: i32, sign: i32| {
        let at = |x: i32, y: i32| (y * side + x) as usize;
        let mut best = distances[at(x, y)];
        for (dx, dy, step) in [
            (-1, 0, STRAIGHT),
            (0, -1, STRAIGHT),
            (-1, -1, SLANTING),
            (1, -1, SLANTING),
        ] {
            let (nx, ny) = (x + sign * dx, y + sign * dy);
            if (0..side).contains(&nx) && (0..side).contains(&ny) {
                best = best.min(distances[at(nx, ny)] + step);
            }
        }
        distances[at(x, y)] = best;
    };
    for y in 0..side {
        for x in 0..side {
            relax(x, y, 1);
        }
    }
    for y in (0..side).rev() {
        for x in (0..side).rev() {
            relax(x, y, -1);
        }
    }
    distances
}
