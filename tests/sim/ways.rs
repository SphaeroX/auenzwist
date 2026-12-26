//! Ways that players lay out tile by tile: where they may run, what they cost and that carriers
//! and squads really are faster on them.

use auenzwist_sim::data::{
    CASTLE_INCOME_TICKS, Difficulty, Kind, LONGEST_LINE, LineKind, Reason, START_GOODS, Spot,
    Troop, WOOD, command,
};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::path::{FAR, Walk, distances, route};
use auenzwist_sim::rng::Rng;
use auenzwist_sim::{LinePlan, Sim, pack_tile};

type Tile = (i32, i32);
const WAY: i32 = LineKind::Way as i32;

fn on(size: i32, seed: u32) -> Sim {
    let land = if size == Land::FIRST.size() {
        Land::FIRST
    } else {
        Land::new(size, 2).expect("possible land")
    };
    Sim::on(land, seed, None)
}

fn rich(size: i32, seed: u32) -> Sim {
    let mut sim = on(size, seed);
    for player in &mut sim.players {
        player.goods = [1000; 5];
    }
    sim
}

fn plan(sim: &Sim, player: i32, from: Tile, to: Tile) -> LinePlan {
    sim.plan_line(player, WAY, pack_tile(from), pack_tile(to))
}

fn lay(sim: &mut Sim, player: i32, from: Tile, to: Tile) -> Reason {
    let ends = (pack_tile(from), pack_tile(to));
    sim.command(player, command::BUILD_LINE, WAY, ends.0, ends.1, 0)
}

fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.tick();
    }
}

fn tiles(sim: &Sim, plan: &LinePlan) -> Vec<Tile> {
    let size = sim.map.size;
    let place = |&(tile, _): &(u32, Spot)| (tile as i32 % size, tile as i32 / size);
    plan.tiles.iter().map(place).collect()
}

/// First start from which every one of these lines lies on free grass that nobody has paved.
fn free_star(sim: &Sim, player: i32, arms: &[Tile]) -> Tile {
    let size = sim.map.size;
    (0..size)
        .flat_map(|y| (0..size).map(move |x| (x, y)))
        .find(|&(x, y)| {
            arms.iter().all(|&(dx, dy)| {
                let plan = plan(sim, player, (x, y), (x + dx, y + dy));
                let is_free = |&(tile, spot): &(u32, Spot)| {
                    spot == Spot::New && sim.map.terrain[tile as usize] == Terrain::Grass
                };
                plan.reason == Reason::Ok && plan.tiles.iter().all(is_free)
            })
        })
        .expect("free ground")
}

const SIZES: [i32; 3] = [96, Land::SMALL, Land::LARGE];

#[test]
fn a_way_is_paid_once_and_takes_nothing_more() {
    for size in SIZES {
        let mut sim = on(size, 5);
        let (x, y) = free_star(&sim, 0, &[(4, 0)]);
        assert_eq!(plan(&sim, 0, (x, y), (x + 4, y)).cost, [5, 0, 0, 0, 0]);
        assert_eq!(sim.players[0].goods, START_GOODS, "a plan is free");
        assert_eq!(lay(&mut sim, 0, (x, y), (x + 4, y)), Reason::Ok);
        let left = START_GOODS[WOOD] - 5;
        assert_eq!(sim.players[0].goods[WOOD], left);
        // The same order again in the same step.
        let again = lay(&mut sim, 0, (x + 4, y), (x, y));
        assert_eq!(again, Reason::NothingToBuild);
        assert_eq!(sim.players[0].goods[WOOD], left);
        run(&mut sim, 100);
        assert_eq!(sim.players[0].goods[WOOD], left);
        assert_eq!(sim.players[0].spent[WOOD], 5);
        assert_eq!(sim.stretches.len(), 1);
        assert_eq!(sim.players[1].spent[WOOD], 0);
    }
}

#[test]
fn two_orders_in_one_step_pay_for_every_tile_once() {
    let mut sim = on(Land::SMALL, 5);
    let (x, y) = free_star(&sim, 0, &[(4, 0), (8, 0)]);
    assert_eq!(lay(&mut sim, 0, (x, y), (x + 4, y)), Reason::Ok);
    // Three of the seven tiles are there already.
    assert_eq!(plan(&sim, 0, (x + 2, y), (x + 8, y)).cost[WOOD], 4);
    assert_eq!(lay(&mut sim, 0, (x + 2, y), (x + 8, y)), Reason::Ok);
    assert_eq!(sim.players[0].goods[WOOD], START_GOODS[WOOD] - 9);
    let lengths: Vec<usize> = sim.stretches.iter().map(|s| s.tiles.len()).collect();
    assert_eq!(lengths, [5, 4]);
}

#[test]
fn missing_wood_is_refused_and_nothing_is_taken() {
    let mut sim = on(Land::SMALL, 5);
    let (x, y) = free_star(&sim, 0, &[(4, 0)]);
    sim.players[0].goods[WOOD] = 4;
    let before = sim.save();
    let plan = plan(&sim, 0, (x, y), (x + 4, y));
    assert_eq!(plan.reason, Reason::NotEnoughGoods);
    assert_eq!(plan.cost[WOOD], 5, "the page tells how much is missing");
    assert!(plan.tiles.iter().all(|&(_, spot)| spot == Spot::New));
    assert_eq!(lay(&mut sim, 0, (x, y), (x + 4, y)), Reason::NotEnoughGoods);
    assert_eq!(sim.save(), before);
}

/// Every direction gives a line without gaps, and swapped ends give the same tiles.
#[test]
fn a_line_runs_straight_in_every_direction() {
    let sim = rich(Land::SMALL, 5);
    let arms: Vec<Tile> = (-4..=4)
        .flat_map(|dy| (-4..=4).map(move |dx| (dx, dy)))
        .collect();
    let (x, y) = free_star(&sim, 0, &arms);
    for (dx, dy) in arms {
        let end = (x + dx, y + dy);
        let there = tiles(&sim, &plan(&sim, 0, (x, y), end));
        assert_eq!(there.len() as i32, dx.abs().max(dy.abs()) + 1);
        assert_eq!((there[0], there[there.len() - 1]), ((x, y), end));
        for pair in there.windows(2) {
            let step = (pair[1].0 - pair[0].0, pair[1].1 - pair[0].1);
            assert!(step.0.abs().max(step.1.abs()) == 1, "gap to {dx}, {dy}");
        }
        for &(tx, ty) in &there {
            // Never more than half a tile beside the exact line.
            let beside = ((tx - x) * dy - (ty - y) * dx).abs();
            assert!(2 * beside <= dx.abs().max(dy.abs()), "{dx}, {dy}");
        }
        let mut back = tiles(&sim, &plan(&sim, 0, end, (x, y)));
        back.reverse();
        assert_eq!(back, there, "{dx}, {dy}");
    }
}

fn is_blocked(plan: &LinePlan) -> bool {
    plan.tiles.iter().any(|&(_, spot)| spot == Spot::Blocked)
}

/// First line of five tiles with exactly this answer.
fn line_with(sim: &Sim, reason: Reason) -> Option<(Tile, Tile)> {
    let size = sim.map.size;
    (0..size)
        .flat_map(|y| (0..size - 4).map(move |x| ((x, y), (x + 4, y))))
        .find(|&(from, to)| plan(sim, 0, from, to).reason == reason)
}

#[test]
fn every_obstacle_has_its_reason_and_refuses_the_order() {
    for size in SIZES {
        let mut sim = rich(size, 5);
        for reason in [
            Reason::Blocked,
            Reason::NotOnWater,
            Reason::TooFarFromCastle,
        ] {
            let (from, to) = line_with(&sim, reason).expect("such a line");
            assert!(is_blocked(&plan(&sim, 0, from, to)), "{reason:?}");
            let before = sim.save();
            assert_eq!(lay(&mut sim, 0, from, to), reason);
            assert_eq!(sim.save(), before, "{size}: {reason:?}");
        }
        for (from, to) in [((-1, 5), (3, 5)), ((5, 5), (5, size)), ((size, 0), (3, 3))] {
            assert_eq!(lay(&mut sim, 0, from, to), Reason::OutsideMap);
            assert!(plan(&sim, 0, from, to).tiles.is_empty());
        }
    }
}

#[test]
fn steep_ground_and_rock_are_refused() {
    let mut sim = rich(Land::SMALL, 5);
    let (x, y) = free_star(&sim, 0, &[(4, 0)]);
    let ends = ((x, y), (x + 4, y));
    let tile = (y * sim.map.size + x + 2) as usize;
    for rock in [Terrain::Stone, Terrain::Iron] {
        sim.map.terrain[tile] = rock;
        let plan = plan(&sim, 0, ends.0, ends.1);
        assert_eq!(plan.reason, Reason::Blocked);
        let spots: Vec<Spot> = plan.tiles.iter().map(|&(_, spot)| spot).collect();
        assert_eq!(spots[2], Spot::Blocked);
        assert_eq!(spots.iter().filter(|s| **s == Spot::Blocked).count(), 1);
    }
    sim.map.terrain[tile] = Terrain::Grass;
    let corner = (y * (sim.map.size + 1) + x + 2) as usize;
    sim.map.heights[corner] += 200;
    let plan = plan(&sim, 0, ends.0, ends.1);
    assert_eq!(plan.reason, Reason::TooSteep);
}

#[test]
fn a_line_has_a_greatest_length() {
    let mut sim = rich(Land::SMALL, 5);
    // Level grass all around, so that only the length counts.
    let castle = sim.map.castles[0];
    let size = sim.map.size;
    let row = castle.1 + 10;
    for x in 0..size {
        let tile = (row * size + x) as usize;
        sim.map.terrain[tile] = Terrain::Grass;
    }
    sim.map.heights.fill(100);
    // Refreshes the ways.
    sim.add_building(0, Kind::House, castle.0, castle.1 - 3, 0, true);
    let start = castle.0 + 4 - LONGEST_LINE / 2;
    assert!(start > 0 && start + LONGEST_LINE < size);
    let end = |length: i32| (start + length - 1, row);
    let longest = plan(&sim, 0, (start, row), end(LONGEST_LINE));
    assert_eq!(longest.reason, Reason::Ok);
    assert_eq!(longest.tiles.len() as i32, LONGEST_LINE);
    let longer = plan(&sim, 0, (start, row), end(LONGEST_LINE + 1));
    assert_eq!(longer.reason, Reason::LineTooLong);
    assert_eq!(longer.tiles.last().expect("tile").1, Spot::Blocked);
    assert!(
        longer.tiles[..LONGEST_LINE as usize]
            .iter()
            .all(|t| t.1 != Spot::Blocked)
    );
    assert_eq!(
        lay(&mut sim, 0, (start, row), end(LONGEST_LINE + 1)),
        Reason::LineTooLong
    );
}

#[test]
fn a_line_across_a_bridge_or_a_ford_pays_for_the_banks_only() {
    for crossing in [Terrain::Bridge, Terrain::Ford] {
        let mut sim = rich(Land::SMALL, 5);
        let (x, y) = free_star(&sim, 0, &[(6, 0)]);
        for dx in 2..5 {
            sim.map.terrain[(y * sim.map.size + x + dx) as usize] = crossing;
        }
        let plan = plan(&sim, 0, (x, y), (x + 6, y));
        assert_eq!((plan.reason, plan.cost[WOOD]), (Reason::Ok, 4));
        let crossed = plan.tiles.iter().filter(|t| t.1 == Spot::Crossing);
        assert_eq!(crossed.count(), 3);
        assert_eq!(lay(&mut sim, 0, (x, y), (x + 6, y)), Reason::Ok);
        assert_eq!(sim.stretches[0].tiles.len(), 4);
        // Nothing but the crossing: nothing to build.
        assert_eq!(
            lay(&mut sim, 0, (x + 2, y), (x + 4, y)),
            Reason::NothingToBuild
        );
    }
}

/// Nobody can walk past the corner of a wall or a pond, so the way goes around it.
#[test]
fn a_slanting_line_goes_around_a_corner_of_water() {
    let mut sim = rich(Land::SMALL, 5);
    let (x, y) = free_star(&sim, 0, &[(3, 3), (3, 0), (0, 3)]);
    sim.map.terrain[(y * sim.map.size + x + 1) as usize] = Terrain::Water;
    let castle = sim.map.castles[0];
    sim.add_building(0, Kind::House, castle.0, castle.1 - 3, 0, true);
    let there = plan(&sim, 0, (x, y), (x + 3, y + 3));
    assert_eq!((there.reason, there.cost[WOOD]), (Reason::Ok, 5));
    assert_eq!(tiles(&sim, &there)[1], (x, y + 1));
    let mut back = tiles(&sim, &plan(&sim, 0, (x + 3, y + 3), (x, y)));
    back.reverse();
    assert_eq!(back, tiles(&sim, &there));
}

#[test]
fn unknown_kinds_and_players_and_wild_numbers_are_refused() {
    let mut sim = rich(Land::SMALL, 5);
    let (x, y) = free_star(&sim, 0, &[(4, 0)]);
    let ends = (pack_tile((x, y)), pack_tile((x + 4, y)));
    let before = sim.save();
    for (player, kind) in [(0, 1), (0, -1), (2, 0), (-1, 0)] {
        let answer = sim.command(player, command::BUILD_LINE, kind, ends.0, ends.1, 0);
        assert_eq!(answer, Reason::UnknownTarget, "{player}, {kind}");
        assert_eq!(
            sim.plan_line(player, kind, ends.0, ends.1).reason,
            Reason::UnknownTarget
        );
    }
    for wild in [i32::MIN, i32::MAX, -1, 0x7fff_0000] {
        for (from, to) in [(wild, ends.0), (ends.0, wild), (wild, wild)] {
            let answer = sim.command(0, command::BUILD_LINE, WAY, from, to, 0);
            assert_eq!(answer, Reason::OutsideMap, "{wild}");
        }
    }
    assert_eq!(sim.save(), before);
    sim.command(1, command::SURRENDER, 0, 0, 0, 0);
    assert_eq!(plan(&sim, 0, (x, y), (x + 4, y)).reason, Reason::MatchOver);
}

#[test]
fn demolishing_gives_back_half_and_before_the_end_all() {
    let mut sim = on(Land::SMALL, 5);
    let (x, y) = free_star(&sim, 0, &[(4, 0)]);
    lay(&mut sim, 0, (x, y), (x + 4, y));
    let id = sim.stretches[0].id;
    let demolish = |sim: &mut Sim, player| sim.command(player, command::DEMOLISH, id, 0, 0, 0);
    assert_eq!(demolish(&mut sim, 1), Reason::NotYours);
    run(&mut sim, 49);
    assert!(!sim.stretches[0].is_finished(sim.tick));
    assert_eq!(demolish(&mut sim, 0), Reason::Ok);
    assert_eq!(sim.players[0].goods[WOOD], START_GOODS[WOOD]);
    assert_eq!(demolish(&mut sim, 0), Reason::UnknownTarget);

    lay(&mut sim, 0, (x, y), (x + 4, y));
    let id = sim.stretches[0].id;
    run(&mut sim, 50);
    assert!(sim.stretches[0].is_finished(sim.tick));
    assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
    assert_eq!(sim.players[0].goods[WOOD], START_GOODS[WOOD] - 3);
    assert!(sim.stretches.is_empty());
}

/// Steps a squad takes along a line, from the middle of the first tile to the last.
fn march(sim: &mut Sim, player: usize, from: Tile, to: Tile) -> i32 {
    let [start, end] = [from, to].map(|(x, y)| Point::tile_center(x, y));
    let squad = sim.spawn_squad(player, Troop::Spearman, start);
    run(sim, 40);
    sim.command(player as i32, command::MOVE, squad, end.x, end.y, 0);
    let mut ticks = 0;
    while sim.squad(squad).expect("squad").anchor.dist(end) > UNIT / 2 {
        sim.tick();
        ticks += 1;
        assert!(ticks < 1000, "never arrives");
    }
    ticks
}

/// Whoever walks there, on every land: the way belongs to one, the benefit to all.
#[test]
fn squads_of_both_sides_are_equally_faster_on_a_finished_way() {
    for size in SIZES {
        let ground = rich(size, 5);
        let (x, y) = free_star(&ground, 0, &[(16, 0)]);
        let ends = ((x, y), (x + 16, y));
        let times = |paved: bool, player: usize| {
            let mut sim = rich(size, 5);
            if paved {
                assert_eq!(lay(&mut sim, 0, ends.0, ends.1), Reason::Ok);
                run(&mut sim, 170);
            }
            march(&mut sim, player, ends.0, ends.1)
        };
        let grass = [times(false, 0), times(false, 1)];
        let way = [times(true, 0), times(true, 1)];
        println!("{size}: {grass:?} steps on grass, {way:?} on the way");
        for player in 0..2 {
            assert!(way[player] * 100 <= grass[player] * 85, "{size}");
        }
        assert!((way[0] - way[1]).abs() <= 6, "{size}");
    }
}

#[test]
fn an_unfinished_way_helps_nobody() {
    let mut plain = rich(Land::SMALL, 5);
    let (x, y) = free_star(&plain, 0, &[(16, 0)]);
    let mut begun = rich(Land::SMALL, 5);
    lay(&mut begun, 0, (x, y), (x + 16, y));
    begun.stretches[0].begun = 100_000;
    let times = [&mut plain, &mut begun].map(|sim| march(sim, 0, (x, y), (x + 16, y)));
    assert!((times[0] - times[1]).abs() <= 2, "{times:?}");
}

/// Carriers of a distant woodcutter bring more wood with a way, in the same time.
#[test]
fn carriers_bring_more_on_a_way() {
    for size in SIZES {
        let (mut plain, mut paved, mut count, mut gain) = (0, 0, 0, 0);
        for seed in 0..40 {
            let mut sim = rich(size, seed);
            let Some((site, lines)) = distant_wood(&sim) else {
                continue;
            };
            sim.players[0].goods = [20, 0, 0, 100, 0];
            let mut other = rich(size, seed);
            for (from, to) in &lines {
                let answer = lay(&mut other, 0, *from, *to);
                assert!(matches!(answer, Reason::Ok | Reason::NothingToBuild));
            }
            other.players[0].goods = sim.players[0].goods;
            let mut shown = Vec::new();
            for (sim, sum) in [(&mut sim, &mut plain), (&mut other, &mut paved)] {
                sim.add_building(0, Kind::Woodcutter, site.0, site.1, 0, true);
                // The ways are ready before the first comes back.
                let before = sim.players[0].received[WOOD];
                run(sim, 4500);
                shown.push(shown_output(sim));
                // Without what the castle gives by itself.
                *sum += sim.players[0].received[WOOD] - before - 4500 / CASTLE_INCOME_TICKS;
            }
            // Whoever selects the woodcutter reads what the way brings.
            assert!(shown[1] >= shown[0], "{size}: {shown:?} per minute");
            gain += shown[1] - shown[0];
            count += 1;
            if count == 4 {
                break;
            }
        }
        assert!(count > 0, "{size}: no woodcutter to try it with");
        println!("{size}: {plain} wood without, {paved} with ways, {count} lands");
        assert!(gain > 0, "{size}: the page shows no gain");
        assert!(paved * 100 >= plain * 110, "{size}: {plain} to {paved}");
    }
}

/// Output per minute of the last building, as the page shows it. Layout: `BUILDING.output`.
fn shown_output(sim: &mut Sim) -> i32 {
    let last = sim.buildings.len() - 1;
    sim.snapshot()[10 + 2 * 15 + last * 17 + 16]
}

/// A place for a woodcutter at least 14 tiles from the gate, and lines along the way there.
fn distant_wood(sim: &Sim) -> Option<(Tile, Vec<(Tile, Tile)>)> {
    let (cx, cy) = sim.map.castles[0];
    let gate = (cx + 3, cy + 8);
    let size = sim.map.size;
    let mut walk = sim.map.walk();
    for tile in sim.map.castle_tiles(0) {
        walk[tile] = 0;
    }
    let home = distances(&walk, &[(gate.1 * size + gate.0) as usize]);
    let sites = (0..size).flat_map(|y| (0..size).map(move |x| (x, y)));
    sites
        .filter(|&(x, y)| (x - gate.0).abs().max((y - gate.1).abs()) >= 14)
        .filter(|&(x, y)| sim.can_place(0, Kind::Woodcutter.id(), x, y, 0) == Reason::Ok)
        .find_map(|(x, y)| {
            let way = route(&walk, &home, (y * size + x) as usize);
            let place = |&tile: &u32| (tile as i32 % size, tile as i32 / size);
            // The site itself stays free.
            let lines: Vec<(Tile, Tile)> = way[3..]
                .windows(2)
                .map(|pair| (place(&pair[0]), place(&pair[1])))
                .collect();
            let is_open = |&(from, to): &(Tile, Tile)| {
                let answer = plan(sim, 0, from, to).reason;
                matches!(answer, Reason::Ok | Reason::NothingToBuild)
            };
            lines.iter().all(is_open).then_some(((x, y), lines))
        })
}

#[test]
fn a_way_rests_under_a_house_and_is_back_when_it_is_gone() {
    let mut sim = rich(Land::SMALL, 5);
    let house = Kind::House.id();
    let size = sim.map.size;
    let (x, y) = (0..size)
        .flat_map(|y| (0..size).map(move |x| (x, y)))
        .find(|&(x, y)| {
            let line = plan(&sim, 0, (x - 2, y), (x + 5, y));
            line.reason == Reason::Ok
                && line.tiles.iter().all(|t| t.1 == Spot::New)
                && sim.can_place(0, house, x, y, 0) == Reason::Ok
        })
        .expect("place for both");
    assert_eq!(lay(&mut sim, 0, (x - 2, y), (x + 5, y)), Reason::Ok);
    run(&mut sim, 100);
    // The way takes no building ground away.
    assert_eq!(sim.command(0, command::BUILD, house, x, y, 0), Reason::Ok);
    let across = plan(&sim, 0, (x - 2, y), (x + 5, y));
    assert_eq!(across.reason, Reason::Blocked);
    let hidden = across.tiles.iter().filter(|t| t.1 == Spot::Blocked);
    assert_eq!(hidden.count(), 2);
    let id = sim.buildings.last().expect("house").id;
    sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    let again = plan(&sim, 0, (x - 2, y), (x + 5, y));
    assert_eq!(again.reason, Reason::NothingToBuild);
    assert!(again.tiles.iter().all(|t| t.1 == Spot::Paved));
}

#[test]
fn an_order_with_a_step_waits_like_any_other() {
    let mut sim = on(Land::SMALL, 5);
    let (x, y) = free_star(&sim, 0, &[(4, 0)]);
    let order = auenzwist_sim::TimedCommand {
        tick: 20,
        player: 0,
        kind: command::BUILD_LINE,
        operands: [WAY, pack_tile((x, y)), pack_tile((x + 4, y)), 0],
    };
    sim.schedule(order, 0);
    // Another number, so it is not the same message twice: the tiles are there already.
    sim.schedule(order, 1);
    run(&mut sim, 25);
    assert_eq!(sim.stretches.len(), 1);
    assert_eq!(sim.players[0].spent[WOOD], 5);
    assert_eq!(sim.log().len(), 1);
}

/// The computer plays by the same rules and may use the ways of others.
#[test]
fn a_match_with_the_computer_goes_on_with_ways() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, 5, Some(Difficulty::Hard));
    let (x, y) = free_star(&sim, 0, &[(16, 0)]);
    assert_eq!(lay(&mut sim, 0, (x, y), (x + 16, y)), Reason::Ok);
    run(&mut sim, 6000);
    assert!(sim.buildings.iter().filter(|b| b.owner == 1).count() > 5);
}

/// Whoever follows a field pays exactly what the field promises, whatever lies side by side.
#[test]
fn routes_really_take_the_cheapest_way() {
    let mut rng = Rng::new(8);
    for _ in 0..60 {
        let grounds = [7, 7, 10, 10, 10, 14, 16, 20, 0];
        let mut costs: Vec<u8> = (0..1024)
            .map(|_| grounds[rng.range(0, 8) as usize])
            .collect();
        let goal = 16 * 32 + 16;
        costs[goal] = 10;
        let walk = Walk::new(32, costs);
        let field = distances(&walk, &[goal]);
        for from in 0..1024 {
            if walk[from] == 0 || field[from] == FAR {
                continue;
            }
            // A field counts the tile that is left, up to the goal.
            let way = route(&walk, &field, from);
            let paid: u32 = way
                .windows(2)
                .map(|pair| {
                    let (a, b) = (pair[0] as i32, pair[1] as i32);
                    let is_slant = a % 32 != b % 32 && a / 32 != b / 32;
                    let cost = u32::from(walk[pair[0] as usize]);
                    if is_slant { cost * 14 / 10 } else { cost }
                })
                .sum();
            let last = *way.last().expect("goal") as usize;
            assert_eq!(paid + field[last], field[from]);
        }
    }
}

/// Nobody has to lead a squad along a way by hand: a goal in sight is reached on the way if that
/// is faster, and straight on if it is not.
#[test]
fn squads_choose_a_way_that_saves_time() {
    let mut sim = rich(Land::SMALL, 5);
    // Level grass, so that only the ways count.
    sim.map.terrain.fill(Terrain::Grass);
    sim.map.heights.fill(100);
    sim.trails.clear();
    let (cx, cy) = sim.map.castles[0];
    let row = cy + 12;
    assert_eq!(lay(&mut sim, 0, (cx - 8, row), (cx + 15, row)), Reason::Ok);
    run(&mut sim, 240);
    let mut march = |from: Tile, to: Tile| {
        let [start, end] = [from, to].map(|(x, y)| Point::tile_center(x, y));
        let squad = sim.spawn_squad(0, Troop::FootKnight, start);
        let answer = sim.command(0, command::MOVE, squad, end.x, end.y, 0);
        assert_eq!(answer, Reason::Ok);
        let mut on_way = std::collections::BTreeSet::new();
        let mut ticks = 0;
        while sim.squad(squad).expect("squad").anchor.dist(end) > UNIT / 2 {
            sim.tick();
            ticks += 1;
            let (x, y) = sim.squad(squad).expect("squad").anchor.tile();
            if y == row {
                on_way.insert(x);
            }
            assert!(ticks < 1000, "never arrives");
        }
        on_way.len()
    };
    // Two tiles beside the way, all along it: there, along it and back again.
    let tiles = march((cx - 8, row + 2), (cx + 15, row + 2));
    assert!(tiles >= 12, "only {tiles} of 24 tiles on the way");
    // Straight away from it.
    let tiles = march((cx + 4, row + 1), (cx + 4, row + 7));
    assert_eq!(tiles, 0);
}
