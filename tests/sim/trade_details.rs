//! Rules of chains, market and rafts at their edges: `docs/demo.md`, "Warenketten, Markt und
//! Flöße". Every test fails if its rule is changed; the numbers stand here once more by hand.

mod common;
#[path = "common/town.rs"]
mod town;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{COINS, FOOD, IRON, Kind, MINUTE, Reason, Shortage, Stall, Troop, Ware};
use auenzwist_sim::data::{SECOND, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::river_net::{COURSE, END};
use town::{first, give, order, put, run, town};

fn at_work(sim: &Sim, id: i32) -> usize {
    sim.workers.iter().filter(|w| w.building == id).count()
}

fn stall(sim: &mut Sim, id: i32, stall: Stall) {
    let found = sim.buildings.iter_mut().find(|b| b.id == id);
    found.expect("building").stall = stall;
}

#[test]
fn nobody_trades_at_a_market_that_is_being_built() {
    let mut sim = town(Land::SMALL, 3, &[]);
    sim.players[0].goods = [100, 100, 0, 100, 500];
    let (x, y) = sim.find_place(0, Kind::Market).expect("place");
    sim.add_building(0, Kind::Market, x, y, 0, false);
    for kind in [command::BUY, command::SELL] {
        let answer = order(&mut sim, kind, Ware::Wood.id(), 1, 0);
        assert_eq!(answer, Reason::NeedsMarket);
    }
    assert_eq!(sim.players[0].goods[COINS], 500);
}

#[test]
fn a_landing_without_a_man_sends_nothing() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Landing]);
    let id = first(&sim, Kind::Landing);
    give(&mut sim, 0, Ware::Cloth, 40);
    for _ in 0..3 * MINUTE {
        sim.players[0].residents = 0;
        run(&mut sim, 1);
    }
    assert_eq!(at_work(&sim, id), 0);
    assert!(sim.trade.rafts.is_empty());
    assert_eq!(sim.stock(0, Ware::Cloth), 40);
}

/// Who only tries the buttons does not lose the wood he builds with.
#[test]
fn a_newly_chosen_ware_is_loaded_for_15_seconds() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Landing]);
    let id = first(&sim, Kind::Landing);
    run(&mut sim, MINUTE);
    let load = |sim: &mut Sim, ware: Ware, reserve: i32| {
        let answer = order(sim, command::CARGO, id, ware.id(), reserve);
        assert_eq!(answer, Reason::Ok);
    };
    sim.players[0].goods = [100, 100, 0, 100, 0];
    load(&mut sim, Ware::Wood, 0);
    run(&mut sim, 10 * SECOND);
    // Another ware begins anew, a reserve does not.
    load(&mut sim, Ware::Stone, 0);
    run(&mut sim, 10 * SECOND);
    load(&mut sim, Ware::Stone, 20);
    run(&mut sim, 4 * SECOND);
    assert!(sim.trade.rafts.is_empty());
    run(&mut sim, 2 * SECOND);
    assert_eq!(sim.trade.rafts.len(), 1);
    assert_eq!(sim.trade.rafts[0].ware, Ware::Stone);
    // The next raft is not ready any sooner because of another choice.
    load(&mut sim, Ware::Wood, 0);
    run(&mut sim, 110 * SECOND);
    assert_eq!(sim.trade.stores[0].shipped[Ware::Wood as usize], 0);
    run(&mut sim, 12 * SECOND);
    assert_eq!(sim.trade.stores[0].shipped[Ware::Wood as usize], 20);
}

#[test]
fn men_who_fill_up_a_squad_take_arms_as_well() {
    let mut sim = common::rich(common::SEED);
    let castle = sim.castle(0).expect("castle");
    let half = castle.kind.data().size * UNIT / 2;
    let center = castle.center();
    let gate = Point::new(center.x, center.y + half + 2 * UNIT);
    let id = sim.spawn_squad(0, Troop::Spearman, gate);
    let mut kept = 0;
    sim.soldiers.retain(|_| {
        kept += 1;
        kept <= 3
    });
    sim.players[0].residents = 43;
    give(&mut sim, 0, Ware::Arms, 24);
    assert_eq!(order(&mut sim, command::REFILL, id, 0, 0), Reason::Ok);
    common::run(&mut sim, 30 * SECOND);
    assert_eq!(sim.soldiers.len(), 12);
    let armed = sim.soldiers.iter().filter(|s| sim.is_armed(s.id)).count();
    assert_eq!((armed, sim.stock(0, Ware::Arms)), (9, 15));
}

#[test]
fn arms_of_the_fallen_are_forgotten_within_a_minute() {
    let mut sim = common::rich(common::SEED);
    give(&mut sim, 0, Ware::Arms, 24);
    let place = common::meadow(&sim);
    sim.spawn_squad(0, Troop::Spearman, place);
    assert_eq!(sim.trade.armed.len(), 12);
    sim.soldiers.truncate(4);
    common::run(&mut sim, MINUTE);
    let living: Vec<i32> = sim.soldiers.iter().map(|s| s.id).collect();
    assert_eq!(living.len(), 4);
    assert_eq!(sim.trade.armed, living);
}

/// Three hands and nobody else: after 20 seconds without grain they leave the mill.
#[test]
fn hands_without_material_are_free_after_20_seconds() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Mill, Kind::Woodcutter]);
    let (mill, wood) = (first(&sim, Kind::Mill), first(&sim, Kind::Woodcutter));
    let few = |sim: &mut Sim, ticks: i32| {
        for _ in 0..ticks {
            sim.players[0].residents = 3;
            run(sim, 1);
        }
    };
    few(&mut sim, 15 * SECOND);
    assert_eq!((at_work(&sim, mill), at_work(&sim, wood)), (3, 0));
    few(&mut sim, 45 * SECOND);
    assert_eq!((at_work(&sim, mill), at_work(&sim, wood)), (0, 3));
}

#[test]
fn a_full_store_and_a_missing_way_are_named_as_causes() {
    for (why, cause) in [
        (Stall::StorageFull, Shortage::StoreFull),
        (Stall::NoPath, Shortage::NoWay),
    ] {
        let mut sim = town(Land::SMALL, 3, &[Kind::Bakery, Kind::Mill]);
        run(&mut sim, 10 * SECOND);
        let mill = first(&sim, Kind::Mill);
        let bakery = first(&sim, Kind::Bakery);
        stall(&mut sim, mill, why);
        let lacks = sim.lacks(0);
        let lack = lacks.iter().find(|lack| lack.stalled == bakery);
        let lack = lack.expect("bakery");
        assert_eq!((lack.ware, lack.cause), (Ware::Flour, cause));
        assert_eq!((lack.kind, lack.building), (Kind::Mill, Some(mill)));
    }
}

#[test]
fn bread_waits_while_the_store_is_full_of_other_food() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Bakery]);
    let id = first(&sim, Kind::Bakery);
    give(&mut sim, 0, Ware::Flour, 100);
    for _ in 0..5 * MINUTE {
        // The castle holds 200, and a meal must not make room.
        sim.players[0].goods[FOOD] = 220;
        sim.players[0].larder = [0, 220, 0];
        sim.tick();
    }
    assert_eq!(sim.trade.stores[0].bread, 0);
    let bakery = sim.building(id).expect("bakery");
    assert_eq!(bakery.stall, Stall::StorageFull);
    assert!(bakery.ready > 0);
}

#[test]
fn an_empty_workplace_uses_up_no_tools() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Woodcutter]);
    give(&mut sim, 0, Ware::Tools, 5);
    for _ in 0..5 * MINUTE {
        sim.players[0].residents = 0;
        run(&mut sim, 1);
    }
    assert_eq!(sim.stock(0, Ware::Tools), 5);
}

// ---------- Bread ----------

/// Eaten in ten minutes by 40 people who have nothing but this. The castle adds nothing.
fn eaten(is_bread: bool) -> i32 {
    let mut sim = town(Land::SMALL, 3, &[]);
    let before = sim.players[0].spent[FOOD];
    for _ in 0..10 * MINUTE {
        sim.players[0].residents = 40;
        sim.players[0].goods[FOOD] = 100;
        sim.players[0].larder = if is_bread { [0; 3] } else { [0, 100, 0] };
        sim.trade.stores[0].bread = if is_bread { 100 } else { 0 };
        sim.tick();
    }
    sim.players[0].spent[FOOD] - before
}

/// 40 people eat 40 * 600 / 1000 = 24 a minute, of bread two thirds of it.
#[test]
fn two_loaves_feed_as_well_as_three_of_anything_else() {
    let (plain, bread) = (eaten(false), eaten(true));
    assert!((239..=241).contains(&plain), "{plain}");
    assert!((159..=161).contains(&bread), "{bread}");
}

#[test]
fn the_use_of_food_tells_what_is_really_eaten() {
    let mut sim = town(Land::SMALL, 3, &[]);
    sim.players[0].residents = 40;
    let mut check = |food: i32, larder: [i32; 3], bread: i32, expected: i32| {
        sim.players[0].goods[FOOD] = food;
        sim.players[0].larder = larder;
        sim.trade.stores[0].bread = bread;
        assert_eq!(sim.food_use(0), expected, "{food} {larder:?} {bread}");
    };
    check(60, [20, 20, 20], 0, 24);
    check(60, [0; 3], 60, 16);
    // Two meals last for two and a half, four for four and a half.
    check(60, [30, 0, 0], 30, 19);
    check(80, [20, 20, 20], 20, 21);
    // The store of the castle comes first, bread is not touched yet.
    check(90, [20, 20, 20], 20, 24);
}

// ---------- Rafts ----------

/// Here both castles lie at a river and not at a lake.
const AT_A_RIVER: [u32; 6] = [1, 3, 4, 5, 6, 7];

/// Tiles from here to the end of the river, at most 32. Followed here once more.
fn run_from(sim: &Sim, mut tile: usize) -> i32 {
    for steps in 0..32 {
        let Some(next) = downstream(sim, tile) else {
            return steps;
        };
        tile = next;
    }
    32
}

fn downstream(sim: &Sim, tile: usize) -> Option<usize> {
    let course = sim.map.flow[tile];
    if course == 0 || course == END {
        return None;
    }
    let (dx, dy) = COURSE[course as usize - 1];
    Some((tile as i32 + dy * sim.map.size + dx) as usize)
}

/// Tiles with a river around a plot of 2 by 2.
fn river_around(sim: &Sim, x: i32, y: i32) -> Vec<usize> {
    let size = sim.map.size;
    let mut tiles = Vec::new();
    for ty in y - 1..=y + 2 {
        for tx in x - 1..=x + 2 {
            let is_inside = (0..size).contains(&tx) && (0..size).contains(&ty);
            let is_plot = (x..=x + 1).contains(&tx) && (y..=y + 1).contains(&ty);
            let tile = (ty * size + tx) as usize;
            if is_inside && !is_plot && sim.map.flow[tile] > 0 {
                tiles.push(tile);
            }
        }
    }
    tiles
}

/// All water around the landing stands still but for one tile, the last that leads away.
#[test]
fn a_raft_casts_off_where_the_river_carries_it_farthest() {
    for seed in AT_A_RIVER {
        let mut sim = town(Land::SMALL, seed, &[Kind::Landing]);
        let landing = sim.building(first(&sim, Kind::Landing)).expect("landing");
        let (x, y) = (landing.x, landing.y);
        let around = river_around(&sim, x, y);
        let leads_away = |tile: &&usize| {
            let next = downstream(&sim, **tile);
            next.is_some_and(|next| !around.contains(&next))
        };
        let open = *around.iter().rfind(leads_away).expect("river");
        assert!(around.len() > 1, "seed {seed}");
        for tile in around {
            if tile != open {
                sim.map.flow[tile] = END;
            }
        }
        assert!(run_from(&sim, open) > 0, "seed {seed}");
        give(&mut sim, 0, Ware::Cloth, 20);
        while sim.trade.rafts.is_empty() {
            run(&mut sim, 1);
            assert!(sim.tick < 5 * MINUTE, "seed {seed}");
        }
        assert_eq!(sim.trade.rafts[0].tile, open, "seed {seed}");
    }
}

/// The nearest place at the water is no good where the water stands still.
#[test]
fn a_landing_is_proposed_where_there_is_a_current() {
    for seed in AT_A_RIVER {
        let mut sim = town(Land::SMALL, seed, &[]);
        sim.players[0].goods = [200; 5];
        let (x, y) = sim.find_place(0, Kind::Landing).expect("place");
        for tile in river_around(&sim, x, y) {
            sim.map.flow[tile] = END;
        }
        let (x, y) = sim.find_place(0, Kind::Landing).expect("place");
        let runs = river_around(&sim, x, y).into_iter();
        let farthest = runs.map(|tile| run_from(&sim, tile)).max();
        assert!(farthest >= Some(8), "seed {seed}: {farthest:?}");
    }
}

// ---------- Saving ----------

/// A forged save must not let sums run over.
#[test]
fn numbers_that_no_match_reaches_are_refused() {
    type Change = fn(&mut Sim);
    let changes: [(&str, Change); 5] = [
        ("made", |sim| sim.trade.stores[0].made[5] = i32::MAX - 1),
        ("bought", |sim| sim.trade.stores[1].bought[IRON] = i32::MAX),
        ("wares", |sim| sim.trade.stores[0].wares[1] = i32::MAX - 1),
        ("coins", |sim| sim.players[0].goods[COINS] = i32::MAX - 1),
        ("received", |sim| {
            sim.players[1].received[COINS] = i32::MAX - 1;
        }),
    ];
    let mut sim = town(Land::SMALL, 3, &[Kind::Mill]);
    put(&mut sim, 1, Kind::Market);
    run(&mut sim, MINUTE);
    let saved = sim.save();
    for (name, change) in changes {
        let mut forged = Sim::load(&saved).expect("sound");
        change(&mut forged);
        assert!(Sim::load(&forged.save()).is_err(), "{name}");
    }
}
