//! What tools, arms and bread are good for: `docs/research/Task_10-economy.md`, sections 3.5, 7
//! and 8. The numbers stand here once more by hand.

mod common;
#[path = "common/town.rs"]
mod town;

use auenzwist_sim::data::{Cause, FOOD, Kind, MINUTE, Reason, Troop, Ware, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::Point;
use auenzwist_sim::{Sim, Task};
use town::{first, give, order, run, town};

/// Ticks of work of one turn at the beginning of `Task::Working`.
fn work(sim: &mut Sim, id: i32) -> i32 {
    let mut longest = 0;
    for _ in 0..MINUTE {
        sim.players[0].goods = [50; 5];
        run(sim, 1);
        for worker in sim.workers.iter().filter(|w| w.building == id) {
            if let Task::Working(left) = worker.task {
                longest = longest.max(left);
            }
        }
    }
    longest
}

#[test]
fn a_tool_shortens_the_work_by_a_quarter() {
    for kind in [Kind::Woodcutter, Kind::Quarry, Kind::IronMine] {
        let mut sim = town(Land::SMALL, 3, &[kind]);
        let id = first(&sim, kind);
        run(&mut sim, 300);
        let without = work(&mut sim, id);
        give(&mut sim, 0, Ware::Tools, 1);
        run(&mut sim, 400);
        assert_eq!(work(&mut sim, id), without - without / 4, "{kind:?}");
        assert_eq!(sim.stock(0, Ware::Tools), 0);
        run(&mut sim, 2400);
        sim.players[0].goods = [50; 5];
        run(&mut sim, 200);
        assert_eq!(work(&mut sim, id), without, "worn out");
    }
}

#[test]
fn a_workplace_wears_out_five_tools_in_twenty_minutes() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Woodcutter, Kind::Garden]);
    give(&mut sim, 0, Ware::Tools, 20);
    run(&mut sim, 5);
    let mut used = 0;
    for _ in 0..20 {
        sim.players[0].goods[0] = 50;
        let before = sim.stock(0, Ware::Tools);
        run(&mut sim, MINUTE);
        used += before - sim.stock(0, Ware::Tools);
    }
    assert_eq!(used, 5, "only the woodcutter wears out tools");
}

#[test]
fn every_new_man_takes_one_of_the_arms() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Barracks]);
    let id = first(&sim, Kind::Barracks);
    sim.players[0].goods = [200; 5];
    give(&mut sim, 0, Ware::Arms, 20);
    let figures = Troop::Spearman.data().figures;
    let train = |sim: &mut Sim| {
        let answer = order(sim, command::TRAIN, id, Troop::Spearman.id(), 0);
        assert_eq!(answer, Reason::Ok);
        run(sim, Troop::Spearman.data().train_ticks + 1);
    };
    train(&mut sim);
    assert_eq!(sim.stock(0, Ware::Arms), 20 - figures);
    assert!(sim.soldiers.iter().all(|soldier| sim.is_armed(soldier.id)));
    // Too few for the next squad: the first men take them, nobody has to wait.
    give(&mut sim, 0, Ware::Arms, 5);
    train(&mut sim);
    let armed = sim.soldiers.iter().filter(|s| sim.is_armed(s.id)).count() as i32;
    assert_eq!((armed, sim.stock(0, Ware::Arms)), (figures + 5, 0));
    // The other side gets none of them.
    let place = Point::tile_center(sim.map.castles[1].0 + 4, sim.map.castles[1].1 + 10);
    give(&mut sim, 0, Ware::Arms, 5);
    sim.spawn_squad(1, Troop::Spearman, place);
    assert_eq!(sim.stock(0, Ware::Arms), 5);
}

/// Damage of a single man in the same duel with and without arms.
#[test]
fn arms_add_a_tenth_to_the_damage() {
    let harm = |arms: i32| {
        let mut sim = common::quiet(common::SEED);
        let middle = common::meadow(&sim);
        sim.trade.stores[0].wares[5] = arms;
        sim.spawn_squad(0, Troop::FootKnight, Point::new(middle.x - 2048, middle.y));
        sim.spawn_squad(1, Troop::Spearman, Point::new(middle.x + 2048, middle.y));
        let (ours, theirs) = (sim.squads[0].id, sim.squads[1].id);
        sim.command(0, command::ATTACK_SQUAD, ours, theirs, 0, 0);
        let hp = |sim: &Sim| -> Vec<i32> {
            let men = sim.soldiers.iter().filter(|s| s.owner == 1);
            men.map(|s| s.hp).collect()
        };
        let before = hp(&sim);
        for _ in 0..600 {
            sim.tick();
            let losses: Vec<i32> = before.iter().zip(hp(&sim)).map(|(a, b)| a - b).collect();
            if let Some(&loss) = losses.iter().find(|loss| **loss > 0) {
                return loss;
            }
        }
        panic!("nobody struck");
    };
    let (bare, armed) = (harm(0), harm(12));
    assert_eq!(armed, bare * 110 / 100, "{bare}");
}

#[test]
fn bread_is_the_fourth_dish_and_counts_as_food() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Bakery]);
    sim.players[0].goods[FOOD] = 60;
    sim.players[0].larder = [20, 20, 20];
    let variety = |sim: &Sim| sim.players[0].mood_parts[Cause::Variety as usize];
    for _ in 0..60 {
        sim.players[0].goods[FOOD] = 60;
        sim.players[0].larder = [20, 20, 20];
        sim.tick();
    }
    let before = sim.players[0].received[FOOD];
    give(&mut sim, 0, Ware::Flour, 60);
    for _ in 0..5 * MINUTE {
        // All dishes stay on the table.
        let bread = sim.trade.stores[0].bread;
        sim.players[0].larder = [20, 20, 20];
        sim.players[0].goods[FOOD] = 60 + bread;
        sim.tick();
    }
    assert!(sim.trade.stores[0].bread > 0);
    assert!(sim.players[0].received[FOOD] > before + 30);
    // Three dishes give 20 points, four give 24.
    assert_eq!(variety(&sim), 24);
}

#[test]
fn bread_is_eaten_in_turn_and_never_more_than_there_is_food() {
    let mut sim = town(Land::SMALL, 3, &[]);
    sim.players[0].goods[FOOD] = 40;
    sim.players[0].larder = [10, 10, 10];
    sim.trade.stores[0].bread = 10;
    let mut eaten = Vec::new();
    for _ in 0..3 * MINUTE {
        let before = (sim.players[0].larder, sim.trade.stores[0].bread);
        sim.tick();
        // What the castle gives has no kind and is eaten first.
        let after = (sim.players[0].larder, sim.trade.stores[0].bread);
        for dish in 0..3 {
            if after.0[dish] < before.0[dish] {
                eaten.push(dish);
            }
        }
        if after.1 < before.1 {
            eaten.push(3);
        }
        let table = after.0.iter().sum::<i32>() + after.1;
        assert!(table <= sim.players[0].goods[FOOD]);
    }
    assert!(eaten.len() > 20, "{eaten:?}");
    for four in eaten[..20].chunks(4) {
        let mut sorted = four.to_vec();
        sorted.sort_unstable();
        assert_eq!(sorted, [0, 1, 2, 3], "{eaten:?}");
    }
}
