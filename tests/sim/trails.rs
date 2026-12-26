//! The trodden ways of a new land. The page shows them, so they must help from the beginning.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{CASTLE_SIZE, LineKind, Spot, Troop, command};
use auenzwist_sim::map::{Land, Map, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::{pack_tile, trails};

fn place(map: &Map, tile: u32) -> (i32, i32) {
    (tile as i32 % map.size, tile as i32 / map.size)
}

fn lands() -> impl Iterator<Item = (Land, u32)> {
    let small = (0..40).map(|seed| (Land::new(Land::SMALL, 2 + seed as i32 % 3), seed));
    let large = (0..8).map(|seed| (Land::new(Land::LARGE, 2 + seed as i32 % 3), seed));
    small
        .chain(large)
        .map(|(land, seed)| (land.expect("possible land"), seed))
}

#[test]
fn they_lead_from_both_gates_to_every_market_and_to_crossings() {
    for (land, seed) in lands() {
        let map = Map::draw(seed, land);
        let trails = trails::draw(&map);
        for &(x, y) in &map.castles {
            let gate = (x + CASTLE_SIZE / 2 - 1, y + CASTLE_SIZE);
            let own: Vec<_> = trails
                .iter()
                .filter(|trail| place(&map, trail[0]) == gate)
                .collect();
            let ends = |goal| {
                let last = |trail: &&&Vec<u32>| place(&map, *trail.last().expect("end")) == goal;
                own.iter().filter(last).count()
            };
            for &market in &map.markets {
                assert_eq!(ends(market), 1, "seed {seed}, {land:?}: {market:?}");
            }
            assert!(own.len() > map.markets.len(), "seed {seed}: no crossing");
        }
    }
}

#[test]
fn they_can_be_walked_from_end_to_end() {
    for (land, seed) in lands() {
        let map = Map::draw(seed, land);
        let walk = map.walk();
        for trail in trails::draw(&map) {
            for pair in trail.windows(2) {
                let [(ax, ay), (bx, by)] = [pair[0], pair[1]].map(|tile| place(&map, tile));
                assert_eq!((ax - bx).abs().max((ay - by).abs()), 1, "gap");
                for (x, y) in [(ax, ay), (bx, by), (ax, by), (bx, ay)] {
                    let tile = map.index(x, y).expect("on the map");
                    assert!(walk[tile] > 0, "seed {seed}: through water");
                }
            }
        }
    }
}

#[test]
fn the_same_land_always_has_the_same_trails_and_the_first_one_none() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let sim = Sim::on(land, 9, None);
    assert_eq!(sim.trails, trails::draw(&Map::draw(9, land)));
    assert!(!sim.trails.is_empty());
    assert!(Sim::without_opponent(9).trails.is_empty());
}

/// What is there already costs nothing, and nobody can tear it down.
#[test]
fn they_need_not_be_built_again() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let sim = Sim::on(land, 9, None);
    let dry = |tile: &&u32| !sim.map.terrain[**tile as usize].is_wet();
    for &tile in sim.trails.iter().flatten().filter(dry) {
        let at = pack_tile(place(&sim.map, tile));
        let plan = sim.plan_line(0, LineKind::Way.id(), at, at);
        assert_eq!(plan.tiles, [(tile, Spot::Paved)]);
        assert_eq!(plan.cost, [0; 5]);
    }
}

/// A squad on a trail is faster than on the same ground without one.
#[test]
fn squads_are_faster_on_them() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let march = |has_trails: bool| {
        let mut sim = Sim::on(land, 9, None);
        let trail = sim.trails[0].clone();
        if !has_trails {
            sim.trails.clear();
        }
        // Refreshes the ways.
        let (x, y) = sim.map.castles[1];
        sim.add_building(1, auenzwist_sim::data::Kind::House, x, y - 3, 0, true);
        let end = trail.iter().take(30).take_while(|&&tile| {
            matches!(
                sim.map.terrain[tile as usize],
                Terrain::Grass | Terrain::Forest
            )
        });
        let (x, y) = place(&sim.map, *end.last().expect("dry ground"));
        let (x, y) = (x * UNIT + UNIT / 2, y * UNIT + UNIT / 2);
        let (gx, gy) = place(&sim.map, trail[0]);
        let squad = sim.spawn_squad(0, Troop::Spearman, Point::tile_center(gx, gy + 1));
        for _ in 0..40 {
            sim.tick();
        }
        sim.command(0, command::MOVE, squad, x, y, 0);
        let mut ticks = 0;
        while sim
            .squad(squad)
            .expect("squad")
            .anchor
            .dist(Point::new(x, y))
            > UNIT / 2
        {
            sim.tick();
            ticks += 1;
            assert!(ticks < 2000, "never arrives");
        }
        ticks
    };
    let (grass, trail) = (march(false), march(true));
    println!("{grass} steps on grass, {trail} on the trail");
    assert!(trail * 100 <= grass * 90, "{grass} to {trail}");
}
