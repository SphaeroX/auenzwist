//! Single rules of ways that the other tests only touch in passing: how much carriers gain, when
//! a way begins and stops to help, which tiles count, and which reason comes first.

use auenzwist_sim::data::{
    CASTLE_SIZE, Kind, LONGEST_LINE, LineKind, Reason, Spot, Troop, WORKER_SPEED, command,
    output_per_minute,
};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::{SaveProblem, Sim, pack_tile};

type Tile = (i32, i32);
const WAY: i32 = LineKind::Way as i32;
/// Tiles between the gate and the wood in `with_distant_wood`.
const ROAD: i32 = 17;

fn on(size: i32, seed: u32) -> Sim {
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, None);
    for player in &mut sim.players {
        player.goods = [1000; 5];
    }
    sim
}

/// Level grass without trodden ways, so that only what a test lays counts.
fn meadow() -> Sim {
    // The first castle lies far enough in the north for a long road before its gate.
    let mut sim = on(Land::SMALL, 0);
    sim.map.terrain.fill(Terrain::Grass);
    sim.map.heights.fill(100);
    sim.trails.clear();
    refresh(&mut sim);
    sim
}

/// Any new building makes the simulation work out the ground again.
fn refresh(sim: &mut Sim) {
    let (x, y) = sim.map.castles[1];
    sim.add_building(1, Kind::House, x, y - 3, 0, true);
}

fn lay(sim: &mut Sim, from: Tile, to: Tile) {
    let ends = (pack_tile(from), pack_tile(to));
    let answer = sim.command(0, command::BUILD_LINE, WAY, ends.0, ends.1, 0);
    assert_eq!(answer, Reason::Ok);
}

fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.tick();
    }
}

/// A woodcutter straight before the gate, with or without a way along the whole distance.
fn with_distant_wood(is_paved: bool) -> Sim {
    let mut sim = meadow();
    let (x, y) = sim.map.castles[0];
    let (column, top) = (x + CASTLE_SIZE / 2 - 1, y + CASTLE_SIZE);
    if is_paved {
        lay(&mut sim, (column, top), (column, top + ROAD));
        run(&mut sim, ROAD * 10 + 10);
    }
    let wood = ((top + ROAD) * sim.map.size + column) as usize;
    sim.map.terrain[wood] = Terrain::Forest;
    sim.players[0].goods = [0, 0, 0, 100, 0];
    sim.add_building(0, Kind::Woodcutter, column + 1, top + ROAD + 1, 0, true);
    sim
}

/// Steps the first loaded carrier needs for twelve tiles in the middle of the road.
fn carrying_time(sim: &mut Sim) -> i32 {
    let top = (sim.map.castles[0].1 + CASTLE_SIZE) * UNIT;
    let (far, near) = (top + 15 * UNIT, top + 3 * UNIT);
    let mut carrier = None;
    let mut begun = None;
    for _ in 0..3000 {
        sim.tick();
        let loaded = sim.workers.iter().find(|w| w.owner == 0 && w.load > 0);
        carrier = carrier.or(loaded.map(|worker| worker.id));
        let Some(worker) = sim.workers.iter().find(|w| Some(w.id) == carrier) else {
            continue;
        };
        if worker.pos.y <= far {
            begun.get_or_insert(sim.tick);
        }
        if worker.pos.y <= near {
            return sim.tick - begun.expect("begun");
        }
    }
    panic!("no carrier came by");
}

#[test]
fn the_same_carrier_takes_half_the_time_on_a_way() {
    let grass = carrying_time(&mut with_distant_wood(false));
    let way = carrying_time(&mut with_distant_wood(true));
    println!("{grass} steps on grass, {way} on the way");
    assert!((grass - 12 * UNIT / WORKER_SPEED).abs() <= 2, "{grass}");
    assert!((190..=210).contains(&(grass * 100 / way)), "{grass}, {way}");
}

/// Output per minute of the last building, as the page shows it. Layout: `BUILDING.output`.
fn shown_output(sim: &mut Sim) -> i32 {
    let last = sim.buildings.len() - 1;
    sim.snapshot()[10 + 2 * 15 + last * 17 + 16]
}

#[test]
fn the_shown_output_counts_the_whole_gain() {
    let trade = Kind::Woodcutter.data().trade.expect("trade");
    let [plain, paved] = [false, true].map(|is_paved| {
        let mut sim = with_distant_wood(is_paved);
        run(&mut sim, 20);
        shown_output(&mut sim)
    });
    let way = ROAD * UNIT / WORKER_SPEED;
    // One tile more or less at the ends changes at most one piece of wood.
    let expected = [way, way / 2].map(|way| output_per_minute(&trade, 3, way));
    println!("{plain} and {paved} shown, {expected:?} expected");
    assert!((plain - expected[0]).abs() <= 1, "{plain}, {expected:?}");
    assert!((paved - expected[1]).abs() <= 1, "{paved}, {expected:?}");
    // With the walking costs alone it would be less than that.
    let costs_only = output_per_minute(&trade, 3, way * 7 / 10);
    assert!(paved > costs_only, "{paved}, {costs_only}");
}

/// Steps of a squad for sixteen tiles in the row of `meadow_with_way`.
fn march(sim: &mut Sim, (x, y): Tile) -> i32 {
    let [start, end] = [(x, y), (x + 16, y)].map(|(x, y)| Point::tile_center(x, y));
    let squad = sim.spawn_squad(0, Troop::Spearman, start);
    run(sim, 40);
    sim.command(0, command::MOVE, squad, end.x, end.y, 0);
    for ticks in 1..1000 {
        sim.tick();
        if sim.squad(squad).expect("squad").anchor.dist(end) <= UNIT / 2 {
            return ticks;
        }
    }
    panic!("never arrives");
}

fn meadow_with_way() -> (Sim, Tile) {
    let mut sim = meadow();
    let (x, y) = sim.map.castles[0];
    let start = (x - 4, y + 13);
    lay(&mut sim, start, (start.0 + 16, start.1));
    (sim, start)
}

#[test]
fn a_way_that_was_torn_down_no_longer_helps() {
    let (mut sim, start) = meadow_with_way();
    let grass = march(&mut meadow(), start);
    run(&mut sim, 170);
    let way = march(&mut sim, start);
    assert!(
        way * 100 <= grass * 85,
        "{way} on the way, {grass} on grass"
    );

    let (mut sim, start) = meadow_with_way();
    run(&mut sim, 170);
    let id = sim.stretches[0].id;
    assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
    let after = march(&mut sim, start);
    assert!(
        (after - grass).abs() <= 2,
        "{after} after it, {grass} on grass"
    );
}

/// A house that is finished meanwhile makes the simulation work out the ground again.
#[test]
fn an_unfinished_way_does_not_help_when_something_else_is_built() {
    let (mut sim, start) = meadow_with_way();
    sim.stretches[0].begun = 100_000;
    refresh(&mut sim);
    let grass = march(&mut meadow(), start);
    let begun = march(&mut sim, start);
    assert!((begun - grass).abs() <= 2, "{begun} beside {grass} steps");
}

/// Every trodden tile helps, on every trail, but bridge and ford stay what they are.
#[test]
fn every_dry_tile_of_every_way_costs_seven() {
    for size in [Land::SMALL, Land::LARGE] {
        for seed in 0..6 {
            let sim = on(size, seed);
            let plain = sim.map.walk();
            let mut wet = 0;
            for (at, trail) in sim.trails.iter().enumerate() {
                for &tile in trail {
                    let tile = tile as usize;
                    let is_wet = sim.map.terrain[tile].is_wet();
                    wet += i32::from(is_wet);
                    let expected = if is_wet { plain[tile] } else { 7 };
                    assert_eq!(sim.walk()[tile], expected, "seed {seed}, trail {at}");
                }
            }
            assert!(wet > 0, "seed {seed}: no trail reaches the water");
        }
    }
}

/// The place before the gate looks trodden, so it is a way as well, on both sides.
#[test]
fn the_place_before_the_gate_is_a_way() {
    for size in [Land::SMALL, Land::LARGE] {
        for seed in 0..20 {
            let sim = on(size, seed);
            for &(x, y) in &sim.map.castles {
                for row in y + CASTLE_SIZE..y + CASTLE_SIZE + 2 {
                    for column in x + 1..x + CASTLE_SIZE - 1 {
                        let tile = sim.map.index(column, row).expect("on the map");
                        assert!(!sim.map.terrain[tile].is_wet());
                        assert_eq!(sim.walk()[tile], 7, "seed {seed}: {column}, {row}");
                        let at = pack_tile((column, row));
                        let plan = sim.plan_line(0, WAY, at, at);
                        assert_eq!(plan.tiles[0].1, Spot::Paved);
                    }
                }
            }
        }
    }
}

#[test]
fn of_two_reasons_the_ground_comes_first() {
    let make = |sim: &mut Sim, (x, y): Tile, kind: Terrain| {
        let tile = (y * sim.map.size + x) as usize;
        sim.map.terrain[tile] = kind;
    };
    let steepen = |sim: &mut Sim, (x, y): Tile| {
        let corner = (y * (sim.map.size + 1) + x) as usize;
        sim.map.heights[corner] += 200;
    };
    let reason = |sim: &Sim, (x, y): Tile, length: i32| {
        let ends = (pack_tile((x, y)), pack_tile((x + length - 1, y)));
        sim.plan_line(0, WAY, ends.0, ends.1).reason
    };
    let mut sim = meadow();
    let (cx, cy) = sim.map.castles[0];
    let near = (cx, cy + 12);

    make(&mut sim, (near.0 + 1, near.1), Terrain::Water);
    make(&mut sim, (near.0 + 6, near.1), Terrain::Stone);
    assert_eq!(reason(&sim, near, 8), Reason::Blocked);
    steepen(&mut sim, (near.0 + 4, near.1));
    assert_eq!(reason(&sim, (near.0 + 1, near.1), 5), Reason::NotOnWater);

    // Out of reach begins somewhere along this row, and the land goes on.
    let mut sim = meadow();
    let row = cy + 12;
    let outside = (cx..sim.map.size)
        .find(|&x| reason(&sim, (x, row), 1) == Reason::TooFarFromCastle)
        .expect("out of reach");
    let edge = (outside - 4, row);
    assert_eq!(reason(&sim, edge, 6), Reason::TooFarFromCastle);
    assert_eq!(reason(&sim, edge, 4), Reason::Ok);
    let long = (outside - LONGEST_LINE, row);
    assert_eq!(reason(&sim, long, LONGEST_LINE), Reason::Ok);
    assert_eq!(
        reason(&sim, long, LONGEST_LINE + 1),
        Reason::TooFarFromCastle,
        "too long as well"
    );
    steepen(&mut sim, (edge.0 + 2, row));
    assert_eq!(reason(&sim, edge, 6), Reason::TooSteep);

    // Missing goods come last.
    let mut sim = meadow();
    sim.players[0].goods = [0; 5];
    let start = (cx - 8, row);
    assert_eq!(reason(&sim, start, LONGEST_LINE), Reason::NotEnoughGoods);
    assert_eq!(reason(&sim, start, LONGEST_LINE + 1), Reason::LineTooLong);
}

#[test]
fn a_save_with_an_impossible_way_is_refused() {
    let mut sim = on(Land::SMALL, 5);
    let size = sim.map.size;
    let dry = |sim: &Sim, tile: u32| {
        let kind = sim.map.terrain[tile as usize];
        matches!(kind, Terrain::Grass | Terrain::Forest)
    };
    let trodden: Vec<u32> = sim.trails.iter().flatten().copied().collect();
    let free: Vec<u32> = (0..(size * size) as u32)
        .filter(|&tile| dry(&sim, tile) && !trodden.contains(&tile))
        .take(LONGEST_LINE as usize + 1)
        .collect();
    let start = (0..size)
        .flat_map(|y| (0..size).map(move |x| (x, y)))
        .find(|&(x, y)| {
            let ends = (pack_tile((x, y)), pack_tile((x + 2, y)));
            sim.plan_line(0, WAY, ends.0, ends.1).reason == Reason::Ok
        })
        .expect("free ground");
    lay(&mut sim, start, (start.0 + 2, start.1));
    let words = sim.save();
    let load_with = |tiles: &[u32]| {
        let mut sim = Sim::load(&words).expect("loads");
        sim.stretches[0].tiles = tiles.to_vec();
        Sim::load(&sim.save()).err()
    };
    let longest = LONGEST_LINE as usize;
    assert_eq!(load_with(&free[..longest]), None, "the longest one");
    assert_eq!(load_with(&free), Some(SaveProblem::Damaged), "too long");
    let on_trail = trodden.into_iter().find(|&tile| dry(&sim, tile));
    let on_trail = [on_trail.expect("dry trail")];
    assert_eq!(load_with(&on_trail), Some(SaveProblem::Damaged), "trodden");
}
