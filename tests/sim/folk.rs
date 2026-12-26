//! The needs of the people, their mood with its reasons, and how a settlement grows and shrinks.
//! Pure functions first, then whole settlements.

mod common;
#[path = "common/script.rs"]
mod script;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{
    ARRIVAL_MOOD, Difficulty, Dish, EventKind, FOOD, GREEN_RESERVE, Kind, LEAVING_GRACE,
    LEAVING_MOOD, MIN_RESIDENTS, MINUTE, Movement, SECOND, START_MOOD, Troop, WELL_REACH, command,
};
use auenzwist_sim::folk::{self, Care, Cause, Need};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use common::{put, run};

const SIZES: [i32; 2] = [Land::SMALL, Land::LARGE];

fn on(size: i32) -> Sim {
    Sim::on(Land::new(size, 2).expect("possible land"), 5, None)
}

/// A settlement that lacks nothing at the moment.
fn cared_for() -> Care {
    Care {
        is_hungry: false,
        dishes: 2,
        food: 100,
        food_use: 20,
        residents: 30,
        homeless: 0,
        with_water: 30,
        has_losses: false,
        has_tavern: true,
        has_feast: true,
    }
}

fn wanted(care: &Care) -> i32 {
    folk::mood_of(&folk::wanted(care))
}

/// Mood and its parts belong together, whatever happens.
fn check_sum(sim: &Sim) {
    for player in &sim.players {
        let sum: i32 = player.mood_parts.iter().sum();
        assert_eq!(player.mood, folk::BASE + sum, "step {}", sim.tick);
        assert!((0..=100).contains(&player.mood), "step {}", sim.tick);
    }
}

#[test]
fn every_state_of_the_needs_gives_a_mood_within_the_scale() {
    let mut seen = (100, 0);
    for bits in 0..16 {
        let is = |bit: i32| bits & 1 << bit != 0;
        for dishes in 0..=4 {
            for homeless in [0, 1, 7, 10, 500] {
                for with_water in [0, 1, 17, 30] {
                    for food in [0, 39, 40, 5000] {
                        let care = Care {
                            is_hungry: is(0),
                            has_losses: is(1),
                            has_tavern: is(2),
                            has_feast: is(3),
                            dishes,
                            homeless,
                            with_water,
                            food,
                            ..cared_for()
                        };
                        let parts = folk::wanted(&care);
                        for (cause, part) in Cause::ALL.iter().zip(parts) {
                            assert!(cause.range().contains(&part), "{cause:?} {part}");
                        }
                        let mood = folk::mood_of(&parts);
                        seen = (seen.0.min(mood), seen.1.max(mood));
                    }
                }
            }
        }
    }
    assert_eq!(seen, (0, 100));
}

#[test]
fn every_cause_belongs_to_a_need_and_moves_the_mood_its_way() {
    let of = |need| Cause::ALL.iter().filter(|c| c.need() == need).count();
    assert_eq!([Need::Food, Need::Safety, Need::Company].map(of), [3, 3, 2]);
    let good = cared_for();
    let best = wanted(&good);
    let worse = [
        Care {
            is_hungry: true,
            ..good
        },
        Care { dishes: 1, ..good },
        Care { food: 39, ..good },
        Care {
            homeless: 3,
            ..good
        },
        Care {
            with_water: 12,
            ..good
        },
        Care {
            has_losses: true,
            ..good
        },
        Care {
            has_tavern: false,
            ..good
        },
        Care {
            has_feast: false,
            ..good
        },
    ];
    for care in worse {
        assert!(wanted(&care) < best, "{care:?}");
    }
    assert!(wanted(&Care { dishes: 3, ..good }) > best);
    // Bread will be the fourth one and needs no other model.
    assert!(wanted(&Care { dishes: 4, ..good }) > wanted(&Care { dishes: 3, ..good }));
}

#[test]
fn the_mood_goes_one_point_at_a_time_and_the_parts_arrive() {
    let bad = Care {
        is_hungry: true,
        homeless: 6,
        has_tavern: false,
        ..cared_for()
    };
    let good = Care {
        has_feast: false,
        ..cared_for()
    };
    for (from, to) in [(bad, good), (good, bad)] {
        let goal = folk::wanted(&to);
        let mut parts = folk::wanted(&from);
        for step in 0..200 {
            let before = folk::mood_of(&parts);
            let left = folk::mood_of(&goal) - before;
            parts = folk::step(parts, &goal);
            let change = folk::mood_of(&parts) - before;
            assert_eq!(change, left.signum(), "step {step}");
            for (cause, part) in Cause::ALL.iter().zip(parts) {
                assert!(cause.range().contains(&part));
            }
        }
        assert_eq!(parts, goal);
    }
}

#[test]
fn households_fill_the_castle_first_and_leave_the_rest_without_a_bed() {
    assert_eq!(folk::households(20, &[14, 8, 8]), [14, 6, 0]);
    assert_eq!(folk::households(40, &[14, 8]), [14, 8]);
    assert_eq!(folk::households(0, &[14, 8]), [0, 0]);
}

/// The sum of the reasons is the mood in every single step of long matches full of accidents.
#[test]
fn the_reasons_add_up_in_every_step_of_long_wild_matches() {
    for (seed, size) in [(3, Land::SMALL), (8, Land::SMALL), (21, Land::LARGE)] {
        let land = Land::new(size, 2).expect("possible land");
        let mut sim = Sim::on(land, seed, Some(Difficulty::Hard));
        let mut dice = seed;
        let mut moods = (100, 0);
        // Until then nobody has any food.
        let mut famine = [0; 2];
        for _ in 0..12_000 {
            if sim.winner.is_some() {
                break;
            }
            script::act(&mut sim, 0);
            if sim.tick % 300 == 299 {
                dice = dice.wrapping_mul(1_103_515_245).wrapping_add(12_345);
                accident(&mut sim, dice >> 16, &mut famine);
            }
            for (player, until) in famine.into_iter().enumerate() {
                if sim.tick < until {
                    sim.players[player].goods[FOOD] = 0;
                }
            }
            let before = [0, 1].map(|player: usize| sim.players[player].mood);
            sim.tick();
            check_sum(&sim);
            for (player, before) in before.into_iter().enumerate() {
                let mood = sim.players[player].mood;
                assert!((mood - before).abs() <= 1, "a leap at step {}", sim.tick);
                moods = (moods.0.min(mood), moods.1.max(mood));
            }
        }
        assert!(moods.0 < 35 && moods.1 >= 65, "too tame: {moods:?}");
    }
}

fn accident(sim: &mut Sim, dice: u32, famine: &mut [i32; 2]) {
    let player = (dice % 2) as usize;
    match dice / 2 % 6 {
        0 => famine[player] = sim.tick + 3 * MINUTE,
        1 => sim.players[player].goods[FOOD] = 180,
        2 => sim.players[player].residents += 9,
        3 => {
            let kind = [Kind::Well, Kind::Dairy, Kind::Green][(dice / 12 % 3) as usize];
            if let Some((x, y)) = sim.find_place(player, kind) {
                sim.add_building(player, kind, x, y, 0, true);
            }
        }
        4 => {
            let own = sim.buildings.iter_mut();
            if let Some(building) = own
                .rev()
                .find(|b| b.owner == player && b.kind != Kind::Castle)
            {
                building.hp = 0;
            }
        }
        _ => {
            let castle = sim.castle(player).expect("castle").center();
            let place = Point::new(castle.x, castle.y + 11 * UNIT);
            // Soldiers are residents too.
            let before = sim.soldiers.len();
            sim.spawn_squad(1 - player, Troop::Spearman, place);
            let men = sim.soldiers.len() - before;
            sim.players[1 - player].residents += men as i32;
        }
    }
}

#[test]
fn without_food_the_mood_sinks_and_people_leave_after_the_notice_only() {
    for size in SIZES {
        let mut sim = on(size);
        sim.players[0].residents = 40;
        sim.players[0].goods[FOOD] = 0;
        let mut below = None;
        let mut left = None;
        for _ in 0..3000 {
            sim.tick();
            if sim.players[0].mood < LEAVING_MOOD {
                below.get_or_insert(sim.tick);
                let is_early = sim.tick - below.expect("step") < LEAVING_GRACE;
                assert_eq!(is_early, sim.movement(0) == Movement::Restless);
            }
            if sim
                .events
                .iter()
                .any(|e| e.kind == EventKind::ResidentLeft && e.owner == 0)
            {
                left = Some(sim.tick);
                break;
            }
            sim.events.clear();
        }
        assert!(sim.players[0].mood < START_MOOD);
        let below = below.expect("mood sinks");
        assert_eq!(left, Some(below + LEAVING_GRACE));
        assert_eq!(sim.players[0].residents, 39);
        run(&mut sim, 2 * MINUTE);
        let rest = sim.players[0].residents;
        assert!((29..=33).contains(&rest), "one household a minute, {rest}");
    }
}

#[test]
fn a_short_famine_drives_nobody_away() {
    let mut sim = on(Land::SMALL);
    sim.players[0].residents = 14;
    sim.players[0].goods[FOOD] = 0;
    while sim.movement(0) != Movement::Restless {
        assert!(sim.tick < 3000);
        sim.players[0].goods[FOOD] = 0;
        sim.tick();
    }
    run(&mut sim, 5 * SECOND);
    // The mood rises above the limit again before the notice is over.
    sim.players[0].goods[FOOD] = 200;
    run(&mut sim, 2 * MINUTE);
    assert!(sim.players[0].residents >= 14);
    assert!(sim.events.iter().all(|e| e.kind != EventKind::ResidentLeft));
}

/// Same amount from the same number of deliveries, once of one kind and once of two.
#[test]
fn two_dishes_do_more_than_the_same_amount_of_one() {
    let after = |larder: [i32; 3]| {
        let mut sim = on(Land::SMALL);
        sim.players[0].goods[FOOD] = 120;
        sim.players[0].larder = larder;
        run(&mut sim, MINUTE);
        (sim.players[0].mood, sim.players[0].spent[FOOD])
    };
    let one = after([120, 0, 0]);
    let two = after([60, 60, 0]);
    let three = after([40, 40, 40]);
    assert_eq!((one.1, two.1), (two.1, three.1), "all of them ate the same");
    assert!(two.0 >= one.0 + 10, "{one:?} {two:?}");
    assert!(three.0 > two.0, "{two:?} {three:?}");
}

/// One last cheese does not count for ever: every dish is eaten in its turn.
#[test]
fn a_dish_that_nobody_makes_any_more_runs_out() {
    let mut sim = on(Land::SMALL);
    sim.players[0].goods[FOOD] = 100;
    sim.players[0].larder = [90, 0, 10];
    let both = |sim: &Sim| sim.dishes_on_the_table(0);
    assert_eq!(both(&sim), [true, false, true]);
    run(&mut sim, 5 * MINUTE);
    assert_eq!(sim.players[0].larder[Dish::Cheese as usize], 0);
    assert!(sim.players[0].larder[Dish::Fish as usize] > 0);
    assert_eq!(both(&sim), [true, false, false]);
}

/// With a store full of everything the carriers wait, but nobody runs out of variety.
#[test]
fn a_full_store_keeps_the_variety() {
    let mut sim = on(Land::SMALL);
    for kind in [Kind::Fisher, Kind::Fisher, Kind::Garden, Kind::Dairy] {
        put(&mut sim, 0, kind);
    }
    run(&mut sim, 6 * MINUTE);
    assert!(sim.players[0].goods[FOOD] > 180);
    for _ in 0..6000 {
        sim.tick();
        assert_eq!(sim.dishes_on_the_table(0), [true; 3], "step {}", sim.tick);
    }
}

/// Counted from outside: what is in the larder was brought by a carrier of just that trade.
#[test]
fn the_books_of_every_dish_balance() {
    for size in SIZES {
        let mut sim = on(size);
        let trades = [Kind::Fisher, Kind::Garden, Kind::Dairy];
        for kind in trades {
            put(&mut sim, 0, kind);
        }
        put(&mut sim, 0, Kind::House);
        put(&mut sim, 0, Kind::Green);
        let barracks = put(&mut sim, 0, Kind::Barracks);
        let mut won = [0_i32; 3];
        let mut loads = std::collections::BTreeMap::<i32, (i32, i32)>::new();
        let mut kind_of = std::collections::BTreeMap::new();
        let mut eaten = [0_i32; 3];
        let mut income = 0;
        for step in 0..9000 {
            let before = sim.players[0].larder;
            if step == 5000 {
                // His people still bring their last loads home.
                let busy = sim
                    .workers
                    .iter()
                    .find(|w| w.owner == 0 && w.load > 0 && w.good == FOOD);
                let id = busy.expect("carrier").building;
                sim.command(0, command::DEMOLISH, id, 0, 0, 0);
            }
            if step == 3000 {
                sim.players[0].goods[0] = 200;
                sim.players[0].goods[4] = 200;
                sim.command(0, command::TRAIN, barracks, Troop::Spearman.id(), 0, 0);
            }
            for building in &sim.buildings {
                kind_of.insert(building.id, building.kind);
            }
            let has_room = sim.players[0].goods[FOOD] < 200;
            sim.tick();
            income += i32::from(has_room && sim.tick % 150 == 0);
            let mut brought = [0_i32; 3];
            let mut now = std::collections::BTreeMap::new();
            for worker in sim
                .workers
                .iter()
                .filter(|w| w.owner == 0 && w.good == FOOD)
            {
                now.insert(worker.id, (worker.load, worker.building));
            }
            for (id, &(load, building)) in &loads {
                let rest = now.get(id).map_or(0, |&(load, _)| load);
                if let Some(at) = trades.iter().position(|t| *t == kind_of[&building]) {
                    brought[at] += (load - rest).max(0);
                }
            }
            loads = now;
            let player = &sim.players[0];
            for dish in 0..3 {
                won[dish] += brought[dish];
                let used = before[dish] + brought[dish] - player.larder[dish];
                assert!(used >= 0, "dish {dish} out of nowhere at step {step}");
                eaten[dish] += used;
            }
            assert!(player.larder.iter().all(|amount| *amount >= 0));
            assert!(player.larder.iter().sum::<i32>() <= player.goods[FOOD]);
        }
        let player = &sim.players[0];
        for dish in 0..3 {
            assert!(eaten[dish] > 0);
            assert_eq!(won[dish], eaten[dish] + player.larder[dish]);
        }
        let castle = player.received[FOOD] - won.iter().sum::<i32>();
        assert_eq!(castle, income, "only the castle brings food of no kind");
    }
}

/// A house whose middle is this many tiles east or west of a well.
fn well_and_house(tiles: i32) -> Sim {
    let mut sim = on(Land::SMALL);
    sim.players[0].residents = 22;
    let (x, y) = sim.map.castles[0];
    sim.add_building(0, Kind::House, x, y + 12, 0, true);
    sim.add_building(0, Kind::Well, x + tiles, y + 12, 0, true);
    sim
}

#[test]
fn a_well_serves_the_houses_in_reach_only() {
    let reach = WELL_REACH / UNIT;
    let near = well_and_house(reach);
    let far = well_and_house(reach + 1);
    assert_eq!(near.people_with_water(0), 22);
    assert_eq!(far.people_with_water(0), 14, "the castle has its own");
    let after = |mut sim: Sim| {
        sim.players[0].goods[FOOD] = 200;
        run(&mut sim, MINUTE);
        sim.players[0].mood_parts[Cause::Water as usize]
    };
    assert_eq!(after(near), 6);
    assert_eq!(after(far), 3);
}

#[test]
fn a_feast_needs_plenty_of_food_and_peace() {
    let with = |food: i32, foe: bool| {
        let mut sim = on(Land::SMALL);
        put(&mut sim, 0, Kind::Green);
        sim.players[0].goods[FOOD] = food;
        if foe {
            let castle = sim.castle(0).expect("castle").center();
            let place = Point::new(castle.x, castle.y + 11 * UNIT);
            let squad = sim.spawn_squad(1, Troop::Spearman, place);
            sim.command(1, command::HOLD, squad, 1, 0, 0);
        }
        run(&mut sim, 30 * SECOND);
        (
            sim.players[0].mood_parts[Cause::Feast as usize],
            sim.players[0].spent[FOOD],
        )
    };
    let cost = folk::feast_cost(12);
    assert_eq!(cost, 3);
    let (rich, poor) = (with(150, false), with(GREEN_RESERVE + cost - 1, false));
    assert_eq!(rich.0, 6);
    assert_eq!(rich.1, poor.1 + cost);
    assert_eq!(poor.0, 0);
    assert_eq!(with(150, true).0, 0);
}

#[test]
fn work_goes_to_the_preferred_places_and_to_food_when_it_runs_short() {
    let mut sim = on(Land::SMALL);
    sim.players[0].residents = 5;
    let wood = put(&mut sim, 0, Kind::Woodcutter);
    let stone = put(&mut sim, 0, Kind::Quarry);
    let garden = put(&mut sim, 0, Kind::Garden);
    let hands = |sim: &Sim| {
        [wood, stone, garden].map(|id| {
            let there = sim
                .workers
                .iter()
                .filter(|w| w.building == id && !w.leaving);
            there.count()
        })
    };
    run(&mut sim, 3 * SECOND);
    assert_eq!(hands(&sim), [3, 2, 0]);
    assert_eq!(sim.missing_workers(0), 3);
    sim.players[0].goods[FOOD] = 0;
    run(&mut sim, 3 * SECOND);
    assert_eq!(hands(&sim), [3, 0, 2], "food first when it runs short");
    // What the player prefers comes before everything else.
    sim.command(0, command::SET_PRIORITY, stone, 1, 0, 0);
    run(&mut sim, 3 * SECOND);
    assert_eq!(hands(&sim), [0, 3, 2]);
    assert_eq!(sim.missing_workers(0), 3);
}

/// With everything it needs a settlement grows until its houses are full.
#[test]
fn a_settlement_in_good_care_grows() {
    for size in SIZES {
        let mut sim = on(size);
        for kind in [
            Kind::Fisher,
            Kind::Garden,
            Kind::Dairy,
            Kind::Well,
            Kind::Tavern,
            Kind::Green,
            Kind::House,
            Kind::House,
        ] {
            put(&mut sim, 0, kind);
        }
        run(&mut sim, 8 * MINUTE);
        assert_eq!(sim.players[0].residents, 14 + 2 * 8);
        assert!(sim.players[0].mood >= 80, "{}", sim.players[0].mood);
        assert_eq!(sim.movement(0), Movement::Full);
    }
}

/// Neglect makes a settlement shrink, never vanish, and care raises it up again. The player has
/// no more in hand than what the castle and his last people bring.
#[test]
fn a_neglected_settlement_shrinks_and_recovers_with_care() {
    for size in SIZES {
        let mut sim = on(size);
        for _ in 0..4 {
            put(&mut sim, 0, Kind::House);
        }
        put(&mut sim, 0, Kind::Woodcutter);
        sim.players[0].residents = 46;
        sim.players[0].goods = [0; 5];
        run(&mut sim, 15 * MINUTE);
        let low = sim.players[0].residents;
        assert!(low < 23, "{low} are left");
        assert!(low >= MIN_RESIDENTS);

        for kind in [Kind::Fisher, Kind::Garden] {
            common::build(&mut sim, 0, kind);
        }
        run(&mut sim, 15 * MINUTE);
        let player = &sim.players[0];
        assert!(player.residents > low + 8, "{low}, {}", player.residents);
        assert!(player.mood >= ARRIVAL_MOOD, "{}", player.mood);
    }
}

/// Even the last six of a large army find their way back.
#[test]
fn nobody_is_caught_in_a_downward_spiral() {
    let mut sim = on(Land::SMALL);
    let castle = sim.castle(0).expect("castle").center();
    for turn in 0..3 {
        let place = Point::new(castle.x + (turn - 1) * 4 * UNIT, castle.y + 8 * UNIT);
        sim.spawn_squad(0, Troop::Spearman, place);
    }
    for kind in [Kind::House, Kind::House, Kind::House, Kind::Woodcutter] {
        put(&mut sim, 0, kind);
    }
    for kind in [Kind::Quarry, Kind::Fisher, Kind::Garden] {
        put(&mut sim, 0, kind);
    }
    sim.players[0].residents = 36 + MIN_RESIDENTS;
    sim.players[0].goods = [0; 5];
    run(&mut sim, 12 * MINUTE);
    let player = &sim.players[0];
    assert!(player.mood >= LEAVING_MOOD, "{}", player.mood);
    assert!(player.goods[FOOD] > 0);
}
