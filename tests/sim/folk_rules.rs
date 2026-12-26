//! Rules of the people that hold in special situations: no bed, feasts of a large town, the
//! order of work, and what counts as care at all.

mod common;

use auenzwist_sim::data::{
    BED_GRACE, Dish, EventKind, FOOD, Kind, LEAVING_GRACE, LEAVING_MOOD, LEAVING_TICKS,
    LOSS_MEMORY_TICKS, MIN_RESIDENTS, MINUTE, Movement, Reason, SECOND, Troop, VARIETY_TICKS, WOOD,
    command,
};
use auenzwist_sim::folk::{self, Care, Cause};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::{SaveProblem, Sim};
use common::{put, run};

const SIZES: [i32; 2] = [Land::SMALL, Land::LARGE];

fn on(size: i32) -> Sim {
    Sim::on(Land::new(size, 2).expect("possible land"), 5, None)
}

/// Words of the first player in `folk_words`, by their place in `FOLK` of `protocol.ts`.
fn word(sim: &Sim, at: usize) -> i32 {
    sim.folk_words()[4 + at]
}
const WANTED: usize = 8;
const DRY_HOMES: usize = 25;
const FEAST_EFFECT: usize = 29;
const FEAST_PAUSE: usize = 30;
const MISSING_FOOD: usize = 32;

fn wanted(sim: &Sim, cause: Cause) -> i32 {
    word(sim, WANTED + cause as usize)
}

/// Well fed with two dishes, whatever happens.
fn feed(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.players[0].goods[FOOD] = 200;
        sim.players[0].larder = [90, 90, 0];
        sim.tick();
    }
}

fn hands(sim: &Sim, building: i32) -> usize {
    let there = sim.workers.iter();
    there
        .filter(|worker| worker.building == building && !worker.leaving)
        .count()
}

/// Everybody has a bed, then the houses are torn down.
fn without_houses(size: i32) -> Sim {
    let mut sim = on(size);
    let houses: Vec<i32> = (0..3).map(|_| put(&mut sim, 0, Kind::House)).collect();
    sim.players[0].residents = 14 + 3 * 8;
    feed(&mut sim, 30 * SECOND);
    assert_eq!(sim.movement(0), Movement::Full);
    for id in houses {
        sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    }
    sim
}

#[test]
fn people_without_a_bed_leave_one_by_one_even_if_they_are_content() {
    for size in SIZES {
        let mut sim = without_houses(size);
        feed(&mut sim, SECOND);
        assert_eq!(sim.movement(0), Movement::Homeless, "a warning first");
        feed(&mut sim, BED_GRACE - 2 * SECOND);
        assert_eq!(sim.players[0].residents, 38, "time to build a house");
        feed(&mut sim, 2 * SECOND + 4 * LEAVING_TICKS);
        assert_eq!(sim.players[0].residents, 38 - 5, "slowly");
        assert!(sim.players[0].mood > LEAVING_MOOD + 10);
        feed(&mut sim, 25 * LEAVING_TICKS);
        assert_eq!(sim.players[0].residents, 14, "until everybody has a bed");
        assert_eq!(sim.movement(0), Movement::Full);
    }
}

#[test]
fn a_new_house_in_time_keeps_them() {
    let mut sim = without_houses(Land::SMALL);
    feed(&mut sim, BED_GRACE - 10 * SECOND);
    for _ in 0..3 {
        put(&mut sim, 0, Kind::House);
    }
    feed(&mut sim, MINUTE);
    assert_eq!(sim.players[0].residents, 38);
    // The next loss of a house has a notice of its own.
    let house = sim.buildings.last().expect("house").id;
    sim.command(0, command::DEMOLISH, house, 0, 0, 0);
    feed(&mut sim, BED_GRACE - SECOND);
    assert_eq!(sim.players[0].residents, 38);
}

/// Soldiers need beds as well, but they stay, and so do the last who work.
#[test]
fn an_army_without_beds_keeps_its_men_and_the_last_workers() {
    let mut sim = on(Land::SMALL);
    let castle = sim.castle(0).expect("castle").center();
    for turn in 0..3 {
        let place = Point::new(castle.x + (turn - 1) * 4 * UNIT, castle.y + 8 * UNIT);
        sim.spawn_squad(0, Troop::Spearman, place);
    }
    sim.players[0].residents = 36 + MIN_RESIDENTS + 4;
    feed(&mut sim, BED_GRACE + 12 * LEAVING_TICKS);
    assert_eq!(sim.players[0].residents, 36 + MIN_RESIDENTS);
    assert_eq!(sim.soldiers.len(), 36);
    assert_ne!(sim.movement(0), Movement::Homeless, "nobody else goes");
}

#[test]
fn a_saved_match_remembers_since_when_beds_are_missing() {
    let mut sim = without_houses(Land::SMALL);
    feed(&mut sim, MINUTE);
    let mut again = Sim::load(&sim.save()).expect("sound save");
    for _ in 0..30 {
        feed(&mut sim, 5 * SECOND);
        feed(&mut again, 5 * SECOND);
        assert_eq!(again.checksums(), sim.checksums(), "step {}", sim.tick);
    }
    assert!(sim.players[0].residents < 38);
}

#[test]
fn a_large_town_keeps_food_for_two_minutes_when_it_feasts() {
    let with = |food: i32| {
        let mut sim = on(Land::SMALL);
        put(&mut sim, 0, Kind::Green);
        sim.players[0].residents = 110;
        sim.players[0].goods[FOOD] = food;
        let missing = word(&sim, MISSING_FOOD);
        run(&mut sim, SECOND);
        (missing, sim.players[0].goods[FOOD] < food - 20)
    };
    // 66 food a minute and 27 for the feast.
    let needed = 2 * 66 + 27;
    assert_eq!(with(100), (needed - 100, false));
    assert_eq!(with(needed - 1), (1, false));
    assert_eq!(with(needed + 1), (0, true));
    let mut village = on(Land::SMALL);
    village.players[0].goods[FOOD] = 0;
    assert_eq!(word(&village, MISSING_FOOD), 3 + 40, "a village as before");
}

/// The mood falls by one point each time, so the first to go is what is no longer true.
#[test]
fn a_good_reason_that_is_over_goes_before_a_bad_one_grows() {
    let mut parts = folk::wanted(&Care {
        is_hungry: false,
        dishes: 3,
        food: 100,
        food_use: 20,
        residents: 30,
        homeless: 0,
        with_water: 30,
        has_losses: false,
        has_tavern: true,
        has_feast: false,
    });
    let hungry = Care {
        is_hungry: true,
        dishes: 0,
        food: 0,
        food_use: 20,
        residents: 30,
        homeless: 5,
        with_water: 30,
        has_losses: false,
        has_tavern: true,
        has_feast: false,
    };
    let goal = folk::wanted(&hungry);
    let of = |parts: &folk::Parts, cause: Cause| parts[cause as usize];
    for _ in 0..26 {
        let before = folk::mood_of(&parts);
        parts = folk::step(parts, &goal);
        assert_eq!(folk::mood_of(&parts), before - 1);
    }
    assert_eq!(of(&parts, Cause::Variety), 0);
    assert_eq!(of(&parts, Cause::Supplies), 0);
    assert_eq!(of(&parts, Cause::Tavern), 8, "still true");
    for _ in 0..40 {
        parts = folk::step(parts, &goal);
    }
    assert_eq!(parts, goal);
    // And the other way round: hunger that is over goes before new pleasures count.
    let fed = folk::wanted(&Care {
        is_hungry: false,
        dishes: 3,
        food: 100,
        homeless: 0,
        ..hungry
    });
    for _ in 0..40 {
        parts = folk::step(parts, &fed);
    }
    assert_eq!(of(&parts, Cause::Hunger), 0);
    assert_eq!(of(&parts, Cause::Beds), 0);
    assert_eq!(of(&parts, Cause::Variety), 0);
}

#[test]
fn what_the_player_prefers_comes_even_before_food() {
    let mut sim = on(Land::SMALL);
    sim.players[0].residents = 3;
    sim.players[0].goods[FOOD] = 0;
    let garden = put(&mut sim, 0, Kind::Garden);
    let stone = put(&mut sim, 0, Kind::Quarry);
    run(&mut sim, 3 * SECOND);
    assert_eq!((hands(&sim, stone), hands(&sim, garden)), (1, 2));
    sim.command(0, command::SET_PRIORITY, stone, 1, 0, 0);
    run(&mut sim, 3 * SECOND);
    assert_eq!((hands(&sim, stone), hands(&sim, garden)), (3, 0));
}

#[test]
fn a_second_unrest_has_a_notice_of_its_own() {
    let mut sim = on(Land::SMALL);
    sim.players[0].residents = 14;
    for round in 0..2 {
        while sim.movement(0) != Movement::Restless {
            assert!(sim.tick < 9000, "round {round}");
            sim.players[0].goods[FOOD] = 0;
            sim.tick();
        }
        let since = sim.tick;
        while sim.movement(0) == Movement::Restless {
            sim.players[0].goods[FOOD] = 0;
            sim.tick();
        }
        assert_eq!(sim.tick - since, LEAVING_GRACE, "round {round}");
        assert_eq!(sim.movement(0), Movement::Leaving);
        feed(&mut sim, 2 * MINUTE);
        assert!(sim.players[0].mood > LEAVING_MOOD);
    }
}

#[test]
fn only_a_finished_well_of_the_same_side_serves_a_house() {
    let with = |owner: usize, is_finished: bool| {
        let mut sim = on(Land::SMALL);
        sim.players[0].residents = 22;
        let (x, y) = sim.map.castles[0];
        sim.add_building(0, Kind::House, x, y + 12, 0, true);
        sim.add_building(owner, Kind::Well, x + 4, y + 12, 0, is_finished);
        (sim.people_with_water(0), word(&sim, DRY_HOMES))
    };
    assert_eq!(with(0, true), (22, 0));
    assert_eq!(with(1, true), (14, 1));
    assert_eq!(with(0, false), (14, 1));
}

#[test]
fn nobody_feasts_on_a_green_that_is_being_built() {
    let feast = |is_finished: bool| {
        let mut sim = on(Land::SMALL);
        sim.players[0].goods[FOOD] = 200;
        let (x, y) = sim.find_place(0, Kind::Green).expect("place");
        sim.add_building(0, Kind::Green, x, y, 0, is_finished);
        run(&mut sim, 5 * SECOND);
        word(&sim, FEAST_EFFECT) > 0
    };
    assert!(feast(true));
    assert!(!feast(false));
}

#[test]
fn the_effect_of_a_feast_lasts_longer_than_the_pause() {
    let mut sim = on(Land::SMALL);
    put(&mut sim, 0, Kind::Green);
    sim.players[0].goods[FOOD] = 200;
    // The feast begins at the first full second.
    run(&mut sim, 11 * SECOND);
    assert_eq!(word(&sim, FEAST_EFFECT), 5 * MINUTE - 10 * SECOND);
    assert_eq!(word(&sim, FEAST_PAUSE), 4 * MINUTE - 10 * SECOND);
}

#[test]
fn a_tavern_needs_a_host() {
    let mut sim = on(Land::SMALL);
    // Nobody else moves in.
    let three = |sim: &mut Sim| {
        for _ in 0..30 * SECOND {
            sim.players[0].residents = 3;
            sim.tick();
        }
    };
    let wood = put(&mut sim, 0, Kind::Woodcutter);
    let tavern = put(&mut sim, 0, Kind::Tavern);
    sim.command(0, command::SET_PRIORITY, wood, 1, 0, 0);
    three(&mut sim);
    assert_eq!(hands(&sim, tavern), 0);
    assert_eq!(wanted(&sim, Cause::Tavern), 0);
    sim.command(0, command::SET_PRIORITY, wood, 0, 0, 0);
    sim.command(0, command::SET_PRIORITY, tavern, 1, 0, 0);
    three(&mut sim);
    assert_eq!(hands(&sim, tavern), 1);
    assert_eq!(wanted(&sim, Cause::Tavern), 8);
}

#[test]
fn the_fallen_are_mourned_for_two_minutes() {
    let mut sim = on(Land::SMALL);
    let castle = sim.castle(0).expect("castle").center();
    let place = Point::new(castle.x, castle.y + 8 * UNIT);
    sim.spawn_squad(0, Troop::Spearman, place);
    sim.players[0].residents = 24;
    // Close enough to strike, and weak enough to fall at once.
    sim.spawn_squad(1, Troop::Spearman, Point::new(place.x, place.y + 2 * UNIT));
    for soldier in sim.soldiers.iter_mut().filter(|s| s.owner == 0).take(3) {
        soldier.hp = 1;
    }
    assert_eq!(wanted(&sim, Cause::Losses), 0);
    while sim.players[0].fallen == 0 {
        assert!(sim.tick < MINUTE, "nobody fell");
        sim.tick();
    }
    assert_eq!(wanted(&sim, Cause::Losses), -5);
    sim.soldiers.retain(|soldier| soldier.owner == 0);
    let last = sim.tick;
    while wanted(&sim, Cause::Losses) != 0 {
        sim.tick();
    }
    assert_eq!(sim.tick - last, LOSS_MEMORY_TICKS + 1);
}

#[test]
fn nobody_moves_in_among_the_hungry() {
    let mut sim = on(Land::SMALL);
    put(&mut sim, 0, Kind::House);
    let mut seen = 0;
    while sim.players[0].mood >= 45 {
        sim.players[0].goods[FOOD] = 0;
        let before = sim.players[0].residents;
        sim.tick();
        if sim.movement(0) == Movement::Hungry {
            seen += 1;
        }
        if seen > 1 {
            assert_eq!(sim.players[0].residents, before, "step {}", sim.tick);
        }
    }
    assert!(seen > 20 * SECOND, "{seen}");
}

#[test]
fn variety_is_no_comfort_for_the_hungry() {
    let mut sim = on(Land::SMALL);
    put(&mut sim, 0, Kind::Fisher);
    put(&mut sim, 0, Kind::Garden);
    run(&mut sim, MINUTE);
    assert_eq!(wanted(&sim, Cause::Variety), 14);
    while wanted(&sim, Cause::Hunger) == 0 {
        assert!(sim.tick < 3 * MINUTE);
        sim.players[0].goods[FOOD] = 0;
        sim.tick();
    }
    let dishes = sim.dishes_on_the_table(0).into_iter();
    assert_eq!(dishes.filter(|is_there| *is_there).count(), 2);
    assert_eq!(wanted(&sim, Cause::Variety), 0);
}

#[test]
fn hands_are_missing_only_where_they_are_of_use() {
    let mut sim = on(Land::SMALL);
    sim.players[0].residents = 4;
    put(&mut sim, 0, Kind::Quarry);
    put(&mut sim, 0, Kind::Woodcutter);
    // Not at work yet, but free.
    assert_eq!(sim.missing_workers(0), 2);
    run(&mut sim, 3 * SECOND);
    assert_eq!(sim.missing_workers(0), 2);
    sim.players[0].goods[WOOD] = 200;
    run(&mut sim, SECOND);
    assert_eq!(sim.missing_workers(0), 0, "no room for wood");
}

/// Carriers with cheese wait before a full store. If they are sent away it stays cheese.
#[test]
fn the_load_of_a_waiting_carrier_keeps_its_kind() {
    let mut sim = on(Land::SMALL);
    let dairy = put(&mut sim, 0, Kind::Dairy);
    let full = |sim: &mut Sim, ticks: i32| {
        for _ in 0..ticks {
            // More than fits, so that not even a meal makes room.
            sim.players[0].goods[FOOD] = 230;
            sim.tick();
        }
    };
    let places = |sim: &Sim| -> Vec<(Point, i32)> {
        let carriers = sim.workers.iter();
        carriers.map(|worker| (worker.pos, worker.load)).collect()
    };
    full(&mut sim, 3 * MINUTE);
    let there = places(&sim);
    full(&mut sim, 5 * SECOND);
    assert_eq!(places(&sim), there, "everybody waits");
    let (load, before) = (
        there.iter().map(|(_, load)| load).sum::<i32>(),
        sim.players[0].larder,
    );
    assert!(load > 0);
    sim.command(0, command::DEMOLISH, dairy, 0, 0, 0);
    let after = sim.players[0].larder;
    assert_eq!(after, [before[0], before[1], before[2] + load]);
}

#[test]
fn a_dish_is_remembered_for_two_minutes() {
    let mut sim = on(Land::SMALL);
    let fisher = put(&mut sim, 0, Kind::Fisher);
    while sim.players[0].larder[Dish::Fish as usize] == 0 {
        assert!(sim.tick < 2 * MINUTE);
        sim.tick();
    }
    let brought = sim.tick;
    sim.command(0, command::DEMOLISH, fisher, 0, 0, 0);
    sim.workers.clear();
    let is_there = |sim: &mut Sim| {
        sim.players[0].larder = [0; 3];
        sim.tick();
        sim.dishes_on_the_table(0)[Dish::Fish as usize]
    };
    while is_there(&mut sim) {
        assert!(sim.tick < 5 * MINUTE);
    }
    assert_eq!(sim.tick - brought, VARIETY_TICKS + 1);
}

/// The next dish is not reachable from outside, so the word itself is changed.
#[test]
fn a_save_with_an_unknown_next_dish_is_refused() {
    use auenzwist_sim::checksum::{fold, xxh64};
    let sum = |words: &[i32]| {
        let bytes: Vec<u8> = words.iter().flat_map(|word| word.to_le_bytes()).collect();
        fold(xxh64(&bytes, 0)).cast_signed()
    };
    let mut sim = on(Land::SMALL);
    // Only cheese is eaten, then it is the turn of the first dish; after fish of the second.
    let mut save_after = |larder: [i32; 3]| {
        sim.players[0].goods[FOOD] = larder.iter().sum();
        sim.players[0].larder = larder;
        let spent = sim.players[0].spent[FOOD];
        while sim.players[0].spent[FOOD] == spent {
            sim.tick();
        }
        sim.save()
    };
    let words = save_after([9, 0, 0]);
    let section = |number: usize| {
        let mut start = 2;
        for _ in 0..number {
            start += 2 + words[start] as usize;
        }
        start
    };
    const PLAYERS: usize = 2;
    let start = section(PLAYERS);
    let content = start + 2..start + 2 + words[start] as usize;
    assert_eq!(words[start + 1], sum(&words[content.clone()]));
    let load = |at: usize, value: i32| {
        let mut words = words.clone();
        words[at] = value;
        words[start + 1] = sum(&words[content.clone()]);
        Sim::load(&words)
    };
    // 5 goods, 3 numbers, 8 parts, 3 dishes, 3 numbers, twice 5 goods, 4 numbers.
    let next_dish = content.start + 5 + 3 + 8 + 3 + 3 + 10 + 4;
    assert_eq!(words[next_dish], 1, "vegetables come after fish");
    assert_eq!(load(next_dish, 2).err(), None);
    for value in [3, i32::MAX, -1] {
        let problem = load(next_dish, value).err();
        assert_eq!(problem, Some(SaveProblem::Damaged), "{value}");
    }
}

#[test]
fn leaving_is_told_whatever_the_reason() {
    let mut sim = without_houses(Land::SMALL);
    sim.events.clear();
    feed(&mut sim, BED_GRACE + SECOND);
    let left = sim.events.iter();
    let left = left.filter(|e| e.kind == EventKind::ResidentLeft && e.owner == 0);
    assert_eq!(left.count(), 1);
}

#[test]
fn a_well_reaches_nine_tiles() {
    let served = |tiles: i32| {
        let mut sim = on(Land::SMALL);
        let (x, y) = sim.map.castles[0];
        sim.add_building(0, Kind::House, x, y + 12, 0, true);
        sim.add_building(0, Kind::Well, x + tiles, y + 12, 0, true);
        word(&sim, DRY_HOMES) == 0
    };
    assert!(served(9));
    assert!(!served(10));
}

/// Else fish would run out while there is still food that nobody can tell apart.
#[test]
fn the_stock_of_the_castle_is_eaten_before_the_dishes() {
    let mut sim = on(Land::SMALL);
    sim.players[0].goods[FOOD] = 30;
    sim.players[0].larder = [20, 0, 0];
    while sim.players[0].spent[FOOD] < 10 {
        assert_eq!(sim.players[0].larder, [20, 0, 0], "step {}", sim.tick);
        sim.tick();
    }
}

/// Food places keep their hands until there is enough for two minutes, not only for one.
#[test]
fn hands_do_not_run_to_and_fro_when_food_is_short() {
    let mut sim = on(Land::SMALL);
    let wood = put(&mut sim, 0, Kind::Woodcutter);
    let garden = put(&mut sim, 0, Kind::Garden);
    let mut at_work = |food: i32| {
        for _ in 0..3 * SECOND {
            sim.players[0].residents = 3;
            sim.players[0].goods[FOOD] = food;
            sim.tick();
        }
        (hands(&sim, wood), hands(&sim, garden))
    };
    // Three people eat two a minute.
    assert_eq!(at_work(3), (3, 0));
    assert_eq!(at_work(1), (1, 2));
    assert_eq!(at_work(3), (1, 2));
    assert_eq!(at_work(4), (3, 0));
}

/// Else the stock would hold more fish than there is food at all.
#[test]
fn a_new_squad_takes_its_food_from_the_dishes_as_well() {
    let mut sim = on(Land::SMALL);
    let barracks = put(&mut sim, 0, Kind::Barracks);
    sim.players[0].goods = [200; 5];
    sim.players[0].residents = 12;
    sim.players[0].larder = [150, 50, 0];
    let answer = sim.command(0, command::TRAIN, barracks, Troop::Spearman.id(), 0, 0);
    assert_eq!(answer, Reason::Ok);
    let left = sim.players[0].goods[FOOD];
    assert!(left < 200);
    assert_eq!(sim.players[0].larder.iter().sum::<i32>(), left);
}
