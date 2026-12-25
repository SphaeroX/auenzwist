mod common;

use auenzwist_sim::data::{
    COINS, EventKind, FOOD, Kind, MIN_RESIDENTS, START_GOODS, Stall, Troop, WOOD, command, mood,
};
use auenzwist_sim::math::{Point, UNIT};
use common::{SEED, build, put, quiet, rich, run};

/// start + received - spent = present, for every good at every moment.
fn assert_balance(sim: &auenzwist_sim::Sim, start: [i32; 5]) {
    let player = &sim.players[0];
    for (good, at_start) in start.into_iter().enumerate() {
        assert_eq!(
            at_start + player.received[good] - player.spent[good],
            player.goods[good],
            "good {good} at tick {}",
            sim.tick
        );
    }
}

#[test]
fn goods_count_only_after_a_carrier_brought_them() {
    let mut sim = quiet(SEED);
    put(&mut sim, 0, Kind::Woodcutter);
    let mut seen_load = false;
    let mut income_from_castle = 0;
    for _ in 0..3000 {
        let before = sim.players[0].received[WOOD];
        let carried: i32 = sim.workers.iter().map(|worker| worker.load).sum();
        sim.tick();
        let after = sim.players[0].received[WOOD];
        let carried_now: i32 = sim.workers.iter().map(|worker| worker.load).sum();
        seen_load |= carried_now > 0;
        if after > before {
            let castle = i32::from(sim.tick % 150 == 0);
            income_from_castle += castle;
            assert!(after - before - castle <= carried, "wood out of nowhere");
        }
    }
    assert!(seen_load);
    assert!(sim.players[0].received[WOOD] > income_from_castle + 30);
}

#[test]
fn no_goods_get_lost_while_playing() {
    let mut sim = quiet(SEED);
    for kind in [Kind::Woodcutter, Kind::Fisher, Kind::Garden, Kind::House] {
        build(&mut sim, 0, kind);
    }
    for step in 0..6000 {
        sim.tick();
        assert_balance(&sim, START_GOODS);
        if step == 3000 {
            let id = sim.buildings.last().expect("house").id;
            sim.command(0, command::DEMOLISH, id, 0, 0, 0);
        }
    }
    assert!(sim.players[0].goods.iter().all(|amount| *amount >= 0));
}

#[test]
fn demolishing_a_workplace_still_brings_the_last_load_home() {
    let mut sim = quiet(SEED);
    let id = put(&mut sim, 0, Kind::Woodcutter);
    while !sim.workers.iter().any(|worker| worker.load > 0) {
        sim.tick();
    }
    let carried: i32 = sim.workers.iter().map(|worker| worker.load).sum();
    let castle_income = |sim: &auenzwist_sim::Sim| sim.tick / 150;
    let before = sim.players[0].received[WOOD] - castle_income(&sim);
    sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    let refund = Kind::Woodcutter.data().cost[WOOD] / 2;
    run(&mut sim, 600);
    assert!(sim.workers.is_empty());
    let after = sim.players[0].received[WOOD] - castle_income(&sim);
    assert_eq!(after - before, carried + refund);
}

#[test]
fn full_storage_stops_the_work_without_loss() {
    let mut sim = quiet(SEED);
    let id = put(&mut sim, 0, Kind::Woodcutter);
    sim.players[0].goods[WOOD] = 199;
    run(&mut sim, 1500);
    assert_eq!(sim.players[0].goods[WOOD], 200);
    assert_eq!(
        sim.building(id).expect("woodcutter").stall,
        Stall::StorageFull
    );
    assert!(sim.workers.iter().all(|worker| worker.load > 0));
    sim.players[0].goods[WOOD] = 0;
    run(&mut sim, 100);
    assert!(sim.players[0].goods[WOOD] > 0);
    assert_eq!(sim.building(id).expect("woodcutter").stall, Stall::None);
}

#[test]
fn a_storehouse_raises_the_limit() {
    let mut sim = quiet(SEED);
    put(&mut sim, 0, Kind::Storehouse);
    put(&mut sim, 0, Kind::Woodcutter);
    sim.players[0].goods[WOOD] = 200;
    run(&mut sim, 1500);
    assert!(sim.players[0].goods[WOOD] > 200);
}

#[test]
fn priority_decides_who_gets_workers() {
    let mut sim = quiet(SEED);
    sim.players[0].residents = 3;
    let wood = put(&mut sim, 0, Kind::Woodcutter);
    let fish = put(&mut sim, 0, Kind::Fisher);
    run(&mut sim, 20);
    assert_eq!(sim.building(fish).expect("fisher").stall, Stall::NoWorkers);
    sim.command(0, command::SET_PRIORITY, fish, 1, 0, 0);
    run(&mut sim, 30);
    let at = |id: i32| {
        sim.workers
            .iter()
            .filter(|worker| worker.building == id && !worker.leaving)
            .count()
    };
    assert_eq!((at(fish), at(wood)), (2, 1));
}

#[test]
fn varied_food_and_a_tavern_lift_the_mood() {
    let mut plain = quiet(SEED);
    plain.players[0].goods[FOOD] = 200;
    run(&mut plain, 2500);

    let mut good = quiet(SEED);
    good.players[0].goods[FOOD] = 150;
    put(&mut good, 0, Kind::Fisher);
    put(&mut good, 0, Kind::Garden);
    put(&mut good, 0, Kind::Tavern);
    run(&mut good, 2500);
    let flags = good.players[0].mood_flags;
    assert_ne!(flags & mood::VARIED_FOOD, 0);
    assert_ne!(flags & mood::TAVERN, 0);
    assert!(good.players[0].mood >= plain.players[0].mood + 20);
    assert!(good.players[0].coins_earned > plain.players[0].coins_earned);
}

#[test]
fn free_housing_attracts_residents_until_it_is_full() {
    let mut sim = quiet(SEED);
    sim.players[0].goods[FOOD] = 200;
    put(&mut sim, 0, Kind::House);
    run(&mut sim, 1500);
    assert_eq!(sim.players[0].residents, 14 + 8);
    assert!(
        sim.events
            .iter()
            .any(|event| event.kind == EventKind::ResidentArrived)
    );
}

#[test]
fn hunger_drives_residents_away_but_never_all() {
    let mut sim = quiet(SEED);
    sim.players[0].residents = 40;
    sim.players[0].goods[FOOD] = 0;
    run(&mut sim, 1200);
    let player = &sim.players[0];
    assert_ne!(player.mood_flags & mood::HUNGRY, 0);
    assert_ne!(player.mood_flags & mood::CROWDED, 0);
    assert!(player.mood < 25);
    assert!(player.residents < 40);
    assert!(
        sim.events
            .iter()
            .any(|event| event.kind == EventKind::Hungry)
    );
    assert!(
        sim.events
            .iter()
            .any(|event| event.kind == EventKind::ResidentLeft)
    );
    run(&mut sim, 12_000);
    assert!(sim.players[0].residents >= MIN_RESIDENTS);
}

#[test]
fn nobody_gets_stuck_without_goods() {
    let mut sim = quiet(SEED);
    sim.players[0].goods = [0; 5];
    run(&mut sim, 3000);
    // The castle alone pays for a woodcutter in time.
    assert!(sim.players[0].goods[WOOD] >= Kind::Woodcutter.data().cost[WOOD]);
    let id = build(&mut sim, 0, Kind::Woodcutter);
    run(&mut sim, 3000);
    assert!(sim.building(id).expect("woodcutter").is_finished());
    assert!(sim.players[0].goods[WOOD] > 40);
}

#[test]
fn residents_are_never_counted_twice() {
    let mut sim = rich(SEED);
    sim.players[0].residents = 30;
    let barracks = put(&mut sim, 0, Kind::Barracks);
    for kind in [Kind::Woodcutter, Kind::Quarry, Kind::Fisher] {
        put(&mut sim, 0, kind);
    }
    sim.command(0, command::TRAIN, barracks, Troop::Spearman.id(), 0, 0);
    for step in 0..2000 {
        sim.tick();
        if step == 500 {
            sim.command(0, command::TRAIN, barracks, Troop::Archer.id(), 0, 0);
        }
        let soldiers = sim.soldiers.len();
        let workers = sim
            .workers
            .iter()
            .filter(|w| w.owner == 0 && !w.leaving)
            .count();
        assert!((soldiers + workers) as i32 <= sim.players[0].residents);
    }
    assert!(sim.players[0].goods[COINS] > 0);
}

#[test]
fn nobody_moves_in_while_enemies_stand_before_the_castle() {
    let mut sim = quiet(SEED);
    let castle = sim.castle(0).expect("castle").center();
    let place = auenzwist_sim::math::Point::new(castle.x, castle.y + 11 * 1024);
    let enemy = sim.spawn_squad(1, Troop::Spearman, place);
    sim.command(1, command::HOLD, enemy, 1, 0, 0);
    run(&mut sim, 1000);
    assert_eq!(sim.players[0].residents, 12);
}

/// Everybody works, and wood lies up to the roof.
fn full_of_wood() -> (auenzwist_sim::Sim, i32) {
    let mut sim = rich(SEED);
    sim.players[0].residents = 12;
    sim.players[0].goods[WOOD] = 200;
    let barracks = put(&mut sim, 0, Kind::Barracks);
    for _ in 0..4 {
        put(&mut sim, 0, Kind::Woodcutter);
    }
    run(&mut sim, 900);
    (sim, barracks)
}

#[test]
fn workers_without_use_can_be_called_to_arms() {
    let (mut sim, barracks) = full_of_wood();
    let residents = sim.players[0].residents;
    assert_eq!(sim.snapshot()[10 + 7], residents, "all of them are free");
    let answer = sim.command(0, command::TRAIN, barracks, Troop::Spearman.id(), 0, 0);
    assert_eq!(answer, auenzwist_sim::data::Reason::Ok);
    run(&mut sim, Troop::Spearman.data().train_ticks + 20);
    assert_eq!(sim.soldiers.len(), 12);
    let working = sim.workers.iter().filter(|w| !w.leaving).count() as i32;
    assert!(working <= sim.players[0].residents - 12, "{working}");
}

#[test]
fn a_workplace_with_a_full_store_gives_its_workers_to_others() {
    let (mut sim, _) = full_of_wood();
    let fisher = put(&mut sim, 0, Kind::Fisher);
    sim.players[0].goods[FOOD] = 50;
    run(&mut sim, 100);
    let there = sim.workers.iter().filter(|w| w.building == fisher).count();
    assert_eq!(there, 2);
}

#[test]
fn fewer_people_move_in_during_a_long_war() {
    let arrivals = |start: i32| {
        let mut sim = quiet(SEED);
        for _ in 0..3 {
            put(&mut sim, 0, Kind::House);
        }
        sim.tick = start;
        let before = sim.players[0].residents;
        run(&mut sim, 900);
        sim.players[0].residents - before
    };
    let (usual, late) = (arrivals(0), arrivals(30 * auenzwist_sim::data::MINUTE));
    assert!(late > 0 && late * 3 <= usual, "{usual}, {late}");
}

/// Soldiers eat but bring nothing in, so an army alone could never feed itself again.
#[test]
fn a_starving_army_keeps_people_who_work() {
    let mut sim = quiet(SEED);
    let castle = sim.castle(0).expect("castle").center();
    for step in 0..3 {
        sim.spawn_squad(
            0,
            Troop::Spearman,
            Point::new(castle.x + (step - 1) * 4 * UNIT, castle.y + 8 * UNIT),
        );
    }
    let soldiers = sim.soldiers.iter().filter(|s| s.owner == 0).count() as i32;
    sim.players[0].residents = soldiers + 12;
    sim.players[0].goods[FOOD] = 0;
    run(&mut sim, 12_000);
    let left = sim.players[0].residents;
    assert!(left < soldiers + 12, "hunger still drives people away");
    assert!(
        left - soldiers >= MIN_RESIDENTS,
        "{left} with {soldiers} soldiers"
    );
}
