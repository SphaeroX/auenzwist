//! Fields that grow on demand and are mended give the same answers as whole new ones.

use auenzwist_sim::field::Field;
use auenzwist_sim::ground::{Ground, Place};
use auenzwist_sim::map::{Land, Map};
use auenzwist_sim::path::{self, FAR, Walk};
use auenzwist_sim::rng::Rng;

const SIZES: [i32; 3] = [96, 128, 256];

fn meadow(size: i32) -> Walk {
    Walk::new(size, vec![10; (size * size) as usize])
}

fn drawn(size: i32, seed: u32) -> Walk {
    let land = Land::new(size, 2).unwrap_or(Land::FIRST);
    let walk = Map::draw(seed, land).walk();
    assert_eq!(walk.size(), size);
    walk
}

fn way(walk: &Walk, from: (i32, i32), to: (i32, i32)) -> u32 {
    let ground = Ground::new(walk);
    let place = |(x, y): (i32, i32)| ground.place(0, walk.index(x, y).expect("on the land"));
    Field::new(&ground, vec![place(to)]).way(&ground, place(from))
}

/// Costs worked out by hand: entering grass 10, way 7, ford 20, over a corner 14 tenths of it.
#[test]
fn ways_cost_what_they_cost_by_hand() {
    for size in SIZES {
        let grass = meadow(size);
        assert_eq!(way(&grass, (20, 20), (25, 20)), 50);
        assert_eq!(way(&grass, (20, 20), (23, 22)), 38);

        let mut beside_a_way = grass.clone();
        for x in 0..size {
            let tile = beside_a_way.index(x, 21).expect("tile");
            beside_a_way[tile] = 7;
        }
        // Into the source goes nobody, so the first tile counts and the last one does not.
        assert_eq!(way(&beside_a_way, (20, 20), (24, 20)), 37);
        assert_eq!(way(&beside_a_way, (20, 20), (23, 20)), 30);

        let mut river = grass.clone();
        for y in 30..33 {
            for x in 0..size {
                let tile = river.index(x, y).expect("tile");
                river[tile] = if x == 40 { 20 } else { 0 };
            }
        }
        assert_eq!(way(&river, (40, 29), (40, 33)), 70);

        let mut house = grass.clone();
        let tile = house.index(21, 20).expect("tile");
        house[tile] = 0;
        assert_eq!(way(&house, (20, 20), (22, 20)), 40, "never over the corner");
    }
}

/// Grass, way, blocked or as it was, on a few plots.
fn build_and_tear_down(walk: &mut Walk, first: &Walk, rng: &mut Rng) {
    for _ in 0..rng.range(1, 3) {
        let side = rng.range(1, 6);
        let last = walk.size() - side;
        let (left, top) = (rng.range(0, last), rng.range(0, last));
        let what = rng.range(0, 4);
        for y in top..top + side {
            for x in left..left + side {
                let tile = walk.index(x, y).expect("tile");
                walk[tile] = match what {
                    0 | 1 => 0,
                    2 => 7,
                    3 => 10,
                    _ => first[tile],
                };
            }
        }
    }
}

fn check_mended_fields(size: i32, seed: u32) {
    let mut walk = drawn(size, seed);
    let first = walk.clone();
    let mut ground = Ground::new(&walk);
    let mut rng = Rng::new(u64::from(seed));
    let last = walk.len() as i32 - 1;
    let mut fields = Vec::new();
    for turn in 0..160 {
        if turn % 40 == 0 {
            fields = [1, 1, 1, 9]
                .map(|count| {
                    let to: Vec<usize> = (0..count).map(|_| rng.range(0, last) as usize).collect();
                    let sources = to.iter().map(|&tile| ground.place(0, tile)).collect();
                    (to, Field::new(&ground, sources))
                })
                .into();
        }
        for (to, field) in &mut fields {
            let truth = (turn % 4 == 0).then(|| path::distances(&walk, to));
            for _ in 0..rng.range(0, 2) {
                let tile = rng.range(0, last) as usize;
                let place = ground.place(0, tile);
                let limit = rng.range(0, 900) as u32;
                let is_limited = rng.range(0, 2) == 0;
                let answer = if is_limited {
                    field.way_within(&ground, place, limit)
                } else {
                    field.way(&ground, place)
                };
                if let Some(truth) = &truth {
                    let is_beyond = is_limited && truth[tile] > limit;
                    assert_eq!(answer, if is_beyond { FAR } else { truth[tile] });
                }
            }
            let Some(truth) = truth else {
                continue;
            };
            for (tile, &way) in truth.iter().enumerate() {
                if let Some(known) = field.known(&ground, ground.place(0, tile)) {
                    assert_eq!(known, way, "{size} seed {seed} turn {turn} tile {tile}");
                }
            }
            for _ in 0..6 {
                let tile = rng.range(0, last) as usize;
                let next = field.next(&ground, ground.place(0, tile));
                assert_eq!(
                    next.map(|place| ground.tile(place).1),
                    path::next_tile(&walk, &truth, tile),
                    "{size} seed {seed} turn {turn} from {tile}"
                );
            }
        }
        build_and_tear_down(&mut walk, &first, &mut rng);
        let changed = ground.update(&walk);
        for (_, field) in &mut fields {
            field.mend(&ground, &changed);
        }
    }
}

#[test]
fn mended_fields_equal_whole_new_ones() {
    std::thread::scope(|scope| {
        for size in SIZES {
            for seed in 0..4 {
                scope.spawn(move || check_mended_fields(size, seed));
            }
        }
    });
}

#[test]
fn tiles_share_an_isle_exactly_if_there_is_a_way() {
    for size in SIZES {
        let mut walk = drawn(size, 3);
        let first = walk.clone();
        let mut rng = Rng::new(5);
        for _ in 0..60 {
            build_and_tear_down(&mut walk, &first, &mut rng);
        }
        let ground = Ground::new(&walk);
        for _ in 0..12 {
            let from = rng.range(0, walk.len() as i32 - 1) as usize;
            if walk[from] == 0 {
                continue;
            }
            let field = path::distances(&walk, &[from]);
            let isle = ground.isle(ground.place(0, from));
            for tile in (0..walk.len()).filter(|&tile| walk[tile] > 0) {
                let is_same = ground.isle(ground.place(0, tile)) == isle;
                assert_eq!(is_same, field[tile] != FAR, "{from} to {tile}");
            }
        }
    }
}

/// Prepared for the tops of walls: a wall across the land, one stair on each side.
#[test]
fn a_way_leads_over_a_second_layer() {
    let size = 96;
    let mut land = meadow(size);
    let mut top = Walk::new(size, vec![0; (size * size) as usize]);
    for x in 0..size {
        let tile = land.index(x, 50).expect("tile");
        land[tile] = 0;
        top[tile] = 10;
    }
    let mut ground = Ground::new(&land);
    let at = |ground: &Ground, layer: usize, x: i32, y: i32| -> Place {
        ground.place(layer, (y * size + x) as usize)
    };
    let (south, north) = (at(&ground, 0, 40, 55), at(&ground, 0, 40, 45));
    let alone = Field::new(&ground, vec![north]).way(&ground, south);
    assert_eq!(alone, FAR, "the wall divides the land");

    let layer = ground.add_layer(&top);
    assert_eq!(layer, 1);
    let still = Field::new(&ground, vec![north]).way(&ground, south);
    assert_eq!(still, FAR, "nobody climbs without a stair");

    // Stairs at column 40 in the south and column 43 in the north.
    let up = (at(&ground, 0, 40, 51), at(&ground, layer, 40, 50));
    let down = (at(&ground, 0, 43, 49), at(&ground, layer, 43, 50));
    ground.link(up.0, up.1);
    ground.link(down.0, down.1);
    let mut field = Field::new(&ground, vec![north]);
    // 4 to the foot, 1 up, 3 along, 1 down, then 3 over corners and 1 straight on.
    assert_eq!(field.way(&ground, south), 40 + 10 + 30 + 10 + 3 * 14 + 10);
    let mut route = vec![south];
    while let Some(next) = field.next(&ground, route[route.len() - 1]) {
        route.push(next);
    }
    assert_eq!(route.last(), Some(&north));
    for place in [up.0, up.1, down.1, down.0] {
        assert!(route.contains(&place));
    }
    assert_eq!(ground.tile(up.1), (1, 50 * 96 + 40));
}

/// Counts places instead of time: that is the same on every computer.
#[test]
fn a_field_works_out_only_what_is_asked() {
    let grass = meadow(256);
    let mut ground = Ground::new(&grass);
    let place = |x: usize, y: usize| y * 256 + x;
    let at = |ground: &Ground, x, y| ground.place(0, place(x, y));
    let mut field = Field::new(&ground, vec![at(&ground, 100, 100)]);
    assert_eq!(field.grown(), 0);
    let far = at(&ground, 160, 100);
    assert_eq!(field.way(&ground, far), 600);
    // A circle around the source with this way as its radius has more than 10000 tiles.
    let grown = field.grown();
    assert!(grown < 7000, "{grown}");
    assert_eq!(field.way(&ground, far), 600);
    assert_eq!(field.grown(), grown, "known already");

    // A house far away costs nothing, one on the way little.
    let mut land = grass;
    for (x, y) in [(20, 230), (130, 100)] {
        land[place(x, y)] = 0;
        let changed = ground.update(&land);
        assert_eq!(changed, [at(&ground, x, y)]);
        field.mend(&ground, &changed);
        assert_eq!(
            field.way(&ground, far),
            path::distances(&land, &[place(100, 100)])[place(160, 100)]
        );
        assert!(
            field.grown() < grown + 1500,
            "{} after {grown}",
            field.grown()
        );
    }
}
