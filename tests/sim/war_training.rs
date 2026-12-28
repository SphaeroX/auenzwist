//! Training of all kinds: prices, what they need, and the books of people and goods.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{EventKind, Kind, Reason, Troop, command};
use auenzwist_sim::math::Point;
use common::{SEED, build, meadow, put, quiet, run};

/// Wood, stone, iron, food, coins; men; seconds. As agreed for the panels of the barracks.
const PRICES: [([i32; 5], i32, i32); 6] = [
    ([30, 0, 0, 20, 15], 12, 25),
    ([35, 0, 0, 20, 20], 10, 28),
    ([0, 0, 40, 30, 40], 8, 40),
    ([40, 0, 0, 20, 15], 10, 25),
    ([15, 0, 10, 20, 15], 10, 30),
    ([10, 0, 35, 40, 50], 6, 50),
];

#[test]
fn prices_men_and_times() {
    let found: Vec<_> = Troop::EVERY
        .iter()
        .map(|kind| kind.data())
        .map(|data| (data.cost, data.figures, data.train_ticks / 10))
        .collect();
    assert_eq!(found, PRICES);
}

/// A finished barracks, plenty of goods and enough people, and nobody comes or goes.
fn garrison() -> (Sim, i32) {
    let mut sim = quiet(SEED);
    sim.players[0].residents = 60;
    sim.players[0].goods = [150; 5];
    let barracks = put(&mut sim, 0, Kind::Barracks);
    (sim, barracks)
}

fn train(sim: &mut Sim, barracks: i32, kind: Troop) -> Reason {
    sim.command(0, command::TRAIN, barracks, kind.id(), 0, 0)
}

#[test]
fn beginners_need_nothing_but_a_barracks() {
    for kind in [
        Troop::Spearman,
        Troop::Archer,
        Troop::FootKnight,
        Troop::Sapper,
    ] {
        let (mut sim, barracks) = garrison();
        assert_eq!(train(&mut sim, barracks, kind), Reason::Ok, "{kind:?}");
    }
}

#[test]
fn shields_need_a_smithy_and_riders_a_field_as_well() {
    let (mut sim, barracks) = garrison();
    for kind in [Troop::ShieldBearer, Troop::MountedKnight] {
        assert_eq!(train(&mut sim, barracks, kind), Reason::NeedsSmithy);
    }
    // A site is no smithy, and that of the other side does not count.
    sim.players[0].goods = [1000; 5];
    build(&mut sim, 0, Kind::Smithy);
    put(&mut sim, 1, Kind::Smithy);
    let answer = train(&mut sim, barracks, Troop::ShieldBearer);
    assert_eq!(answer, Reason::NeedsSmithy);

    let smithy = put(&mut sim, 0, Kind::Smithy);
    let answer = train(&mut sim, barracks, Troop::ShieldBearer);
    assert_eq!(answer, Reason::Ok);
    let answer = train(&mut sim, barracks, Troop::MountedKnight);
    assert_eq!(answer, Reason::NeedsGrainField);
    put(&mut sim, 0, Kind::GrainField);
    let answer = train(&mut sim, barracks, Troop::MountedKnight);
    assert_eq!(answer, Reason::Ok);
    // Whoever was ordered comes, even if the smithy is gone.
    sim.command(0, command::DEMOLISH, smithy, 0, 0, 0);
    run(&mut sim, 900);
    let kinds: Vec<Troop> = sim.squads.iter().map(|squad| squad.kind).collect();
    assert_eq!(kinds, [Troop::ShieldBearer, Troop::MountedKnight]);
}

/// What is missing for good is told before what is missing now.
#[test]
fn the_missing_building_is_named_before_goods_and_people() {
    let (mut sim, barracks) = garrison();
    sim.players[0].goods = [0; 5];
    sim.players[0].residents = 1;
    let answer = train(&mut sim, barracks, Troop::MountedKnight);
    assert_eq!(answer, Reason::NeedsSmithy);
    put(&mut sim, 0, Kind::Smithy);
    put(&mut sim, 0, Kind::GrainField);
    let answer = train(&mut sim, barracks, Troop::MountedKnight);
    assert_eq!(answer, Reason::NotEnoughGoods);
    sim.players[0].goods = [150; 5];
    let answer = train(&mut sim, barracks, Troop::MountedKnight);
    assert_eq!(answer, Reason::NotEnoughResidents);
    // An unknown kind is no kind.
    let answer = sim.command(0, command::TRAIN, barracks, 6, 0, 0);
    assert_eq!(answer, Reason::UnknownTarget);
}

/// The books of one player: every good that came or went is written down.
fn books(sim: &Sim) -> [i32; 5] {
    let player = &sim.players[0];
    std::array::from_fn(|good| player.goods[good] - player.received[good] + player.spent[good])
}

#[test]
fn training_and_cancelling_keep_the_books() {
    for (at, &kind) in Troop::EVERY.iter().enumerate() {
        let (mut sim, barracks) = garrison();
        put(&mut sim, 0, Kind::Smithy);
        put(&mut sim, 0, Kind::GrainField);
        let (goods, opened) = (sim.players[0].goods, books(&sim));
        let residents = sim.players[0].residents;
        let cost = PRICES[at].0;
        assert_eq!(train(&mut sim, barracks, kind), Reason::Ok, "{kind:?}");
        let paid: [i32; 5] = std::array::from_fn(|good| goods[good] - cost[good]);
        assert_eq!(sim.players[0].goods, paid, "{kind:?}");
        let answer = sim.command(0, command::CANCEL_TRAINING, barracks, 0, 0, 0);
        assert_eq!(answer, Reason::Ok);
        assert_eq!(sim.players[0].goods, goods, "{kind:?}");
        assert_eq!(sim.players[0].residents, residents);
        assert_eq!(books(&sim), opened);
        assert!(sim.soldiers.is_empty());
    }
}

/// From the barracks to the castle and back into the town: no man is lost and none is won.
#[test]
fn training_and_dismissing_keep_the_people() {
    for (at, &kind) in Troop::EVERY.iter().enumerate() {
        let (mut sim, barracks) = garrison();
        put(&mut sim, 0, Kind::Smithy);
        put(&mut sim, 0, Kind::GrainField);
        train(&mut sim, barracks, kind);
        let (_, men, seconds) = PRICES[at];
        run(&mut sim, seconds * 10);
        assert_eq!(sim.soldiers.len() as i32, men, "{kind:?}");
        let ready = sim.events.iter().find(|e| e.kind == EventKind::SquadReady);
        assert_eq!(ready.map(|event| event.value), Some(kind.id()));
        let castle = sim.castle(0).expect("castle").center();
        let id = sim.squads[0].id;
        let home = Point::new(castle.x, castle.y + 6 * 1024);
        sim.command(0, command::MOVE, id, home.x, home.y, 0);
        for _ in 0..600 {
            run(&mut sim, 1);
            if sim.squads[0].order != auenzwist_sim::data::Order::Move {
                break;
            }
        }
        let (residents, goods) = (sim.players[0].residents, sim.players[0].goods);
        let answer = sim.command(0, command::DISMISS, id, 0, 0, 0);
        assert_eq!(answer, Reason::Ok, "{kind:?}");
        assert!(sim.soldiers.is_empty() && sim.squads.is_empty());
        // They only change their work: neither people nor goods change.
        assert_eq!(sim.players[0].residents, residents);
        assert_eq!(sim.players[0].goods, goods);
        assert_eq!(sim.players[0].fallen, 0);
    }
}

/// In every step of a battle: whoever is gone has fallen or has left the field.
#[test]
fn nobody_disappears_in_a_battle_without_being_counted() {
    let mut sim = quiet(SEED);
    let middle = meadow(&sim);
    for (at, &kind) in Troop::EVERY.iter().chain(Troop::EVERY).enumerate() {
        let way = if at % 2 == 0 { -1 } else { 1 };
        let row = at as i32 / 2 - 3;
        let place = Point::new(middle.x + way * 3 * 1024, middle.y + row * 1024);
        sim.spawn_squad(at % 2, kind, place);
    }
    // Everybody is fed and housed for this short time, so nobody comes or goes.
    for player in &mut sim.players {
        player.residents = 80;
        player.mood = 50;
    }
    let mut left = [0, 0];
    let mut before = [0, 1].map(|p| (soldiers(&sim, p), sim.players[p].fallen));
    let mut residents = [80, 80];
    for _ in 0..3_000 {
        run(&mut sim, 1);
        for player in 0..2 {
            let state = &sim.players[player];
            let men = soldiers(&sim, player);
            let gone = before[player].0 - men;
            let slain = state.fallen - before[player].1;
            left[player] += gone - slain;
            assert!(gone >= slain, "more slain than gone");
            let change = residents[player] - state.residents;
            // Newcomers are the only other reason, and they come one by one.
            assert!(change == gone || change == gone - 1 || change == gone + 1);
            residents[player] = state.residents;
            before[player] = (men, state.fallen);
        }
    }
    assert!(sim.players.iter().all(|player| player.fallen > 5));
    println!("{left:?} have left the field");
}

fn soldiers(sim: &Sim, player: usize) -> i32 {
    sim.soldiers
        .iter()
        .filter(|man| man.owner == player)
        .count() as i32
}
