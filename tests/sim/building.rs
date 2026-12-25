mod common;

use auenzwist_sim::data::{
    CASTLE_SIZE, EventKind, Kind, QUEUE_LIMIT, Reason, START_GOODS, Troop, command,
};
use auenzwist_sim::map::Terrain;
use common::{SEED, build, place_with, put, quiet, rich, run};

#[test]
fn every_building_can_be_placed_on_every_map() {
    for seed in 0..50 {
        let mut sim = rich(seed);
        for &kind in &Kind::ALL[1..] {
            assert!(sim.find_place(0, kind).is_some(), "seed {seed}, {kind:?}");
            assert!(sim.find_place(1, kind).is_some(), "seed {seed}, {kind:?}");
        }
    }
}

#[test]
fn place_is_refused_with_the_matching_reason() {
    let sim = rich(SEED);
    let cases = [
        (Kind::House, Reason::OutsideMap),
        (Kind::House, Reason::TooFarFromCastle),
        (Kind::House, Reason::NotOnWater),
        (Kind::House, Reason::Blocked),
        (Kind::Woodcutter, Reason::NeedsForest),
        (Kind::Quarry, Reason::NeedsStone),
        (Kind::IronMine, Reason::NeedsIron),
        (Kind::Fisher, Reason::NeedsShore),
    ];
    for (kind, reason) in cases {
        assert!(
            place_with(&sim, kind, reason).is_some(),
            "{kind:?} {reason:?}"
        );
    }
    let (x, y) = sim.map.castles[0];
    assert_eq!(sim.can_place(0, Kind::House.id(), x, y, 0), Reason::Blocked);
    // One tile of distance to the next building.
    assert_eq!(
        sim.can_place(0, Kind::House.id(), x + 4, y, 0),
        Reason::Blocked
    );
}

#[test]
fn steep_ground_is_refused() {
    let found =
        (0..10).any(|seed| place_with(&rich(seed), Kind::Barracks, Reason::TooSteep).is_some());
    assert!(found);
}

#[test]
fn missing_goods_are_refused_and_nothing_is_taken() {
    let mut sim = quiet(SEED);
    sim.players[0].goods = [10, 0, 0, 0, 0];
    let (x, y) = sim.find_place(0, Kind::House).expect("place");
    let answer = sim.command(0, command::BUILD, Kind::House.id(), x, y, 0);
    assert_eq!(answer, Reason::NotEnoughGoods);
    assert_eq!(sim.players[0].goods, [10, 0, 0, 0, 0]);
    assert_eq!(sim.buildings.len(), 2);
}

#[test]
fn a_building_must_not_cut_off_the_way() {
    let mut sim = rich(SEED);
    sim.map.heights.fill(100);
    // The last gap in a wall of water: only one tile wide lane from the castle remains.
    let (cx, cy) = sim.map.castles[0];
    let (left, top, right, bottom) = (cx - 6, cy - 6, cx + CASTLE_SIZE + 5, cy + CASTLE_SIZE + 5);
    for y in top..=bottom {
        for x in left..=right {
            let on_edge = x == left || x == right || y == top || y == bottom;
            let is_gap = y == bottom && (cx..cx + 2).contains(&x);
            if on_edge && !is_gap {
                sim.map.terrain[(y * 96 + x) as usize] = Terrain::Water;
            }
        }
    }
    // Refreshes the ways.
    let id = put(&mut sim, 0, Kind::House);
    sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    let answer = sim.can_place(0, Kind::House.id(), cx, bottom - 1, 0);
    assert_eq!(answer, Reason::Unreachable);
}

#[test]
fn start_goods_pay_for_the_first_buildings() {
    let mut sim = quiet(SEED);
    assert_eq!(sim.players[0].goods, START_GOODS);
    for kind in [Kind::Woodcutter, Kind::Fisher, Kind::Garden, Kind::House] {
        build(&mut sim, 0, kind);
    }
}

#[test]
fn builders_finish_a_site() {
    let mut sim = quiet(SEED);
    let id = build(&mut sim, 0, Kind::House);
    assert!(!sim.building(id).expect("house").is_finished());
    let before = sim.building(id).expect("house").hp;
    run(&mut sim, 400);
    let house = sim.building(id).expect("house");
    assert!(house.is_finished());
    assert!(before < house.hp);
    assert_eq!(house.hp, Kind::House.data().hp);
    assert!(sim.events.iter().any(|event| {
        event.kind == EventKind::BuildingFinished && event.value == Kind::House.id()
    }));
}

#[test]
fn demolishing_refunds_and_clears_the_ground() {
    let mut sim = quiet(SEED);
    let (x, y) = sim.find_place(0, Kind::House).expect("place");
    let start = sim.players[0].goods;
    sim.command(0, command::BUILD, Kind::House.id(), x, y, 0);
    let id = sim.buildings.last().expect("house").id;
    assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
    assert_eq!(sim.players[0].goods, start);
    assert_eq!(sim.can_place(0, Kind::House.id(), x, y, 0), Reason::Ok);

    let castle = sim.castle(0).expect("castle").id;
    let foreign = sim.castle(1).expect("castle").id;
    assert_eq!(
        sim.command(0, command::DEMOLISH, castle, 0, 0, 0),
        Reason::CannotDemolish
    );
    assert_eq!(
        sim.command(0, command::DEMOLISH, foreign, 0, 0, 0),
        Reason::NotYours
    );
    assert_eq!(
        sim.command(0, command::DEMOLISH, 9999, 0, 0, 0),
        Reason::UnknownTarget
    );
}

#[test]
fn training_takes_goods_and_residents_and_can_be_cancelled() {
    let mut sim = rich(SEED);
    let (x, y) = sim.find_place(0, Kind::Barracks).expect("place");
    let site = sim.add_building(0, Kind::Barracks, x, y, 0, false);
    let spear = Troop::Spearman.id();
    assert_eq!(
        sim.command(0, command::TRAIN, site, spear, 0, 0),
        Reason::NotFinished
    );
    sim.command(0, command::DEMOLISH, site, 0, 0, 0);

    let id = put(&mut sim, 0, Kind::Barracks);
    sim.players[0].residents = 20;
    let before = sim.players[0].goods;
    assert_eq!(sim.command(0, command::TRAIN, id, spear, 0, 0), Reason::Ok);
    assert_ne!(sim.players[0].goods, before);
    assert_eq!(
        sim.command(0, command::TRAIN, id, spear, 0, 0),
        Reason::NotEnoughResidents
    );
    assert_eq!(
        sim.command(0, command::CANCEL_TRAINING, id, 0, 0, 0),
        Reason::Ok
    );
    assert_eq!(sim.players[0].goods, before);
    assert_eq!(
        sim.command(0, command::CANCEL_TRAINING, id, 0, 0, 0),
        Reason::UnknownTarget
    );

    sim.players[0].residents = 200;
    for _ in 0..QUEUE_LIMIT {
        assert_eq!(sim.command(0, command::TRAIN, id, spear, 0, 0), Reason::Ok);
    }
    assert_eq!(
        sim.command(0, command::TRAIN, id, spear, 0, 0),
        Reason::QueueFull
    );
    sim.players[0].goods = [0; 5];
    sim.command(0, command::CANCEL_TRAINING, id, 0, 0, 0);
    sim.players[0].goods = [0; 5];
    assert_eq!(
        sim.command(0, command::TRAIN, id, spear, 0, 0),
        Reason::NotEnoughGoods
    );

    run(&mut sim, 260);
    assert_eq!(sim.squads.len(), 1);
    assert_eq!(sim.soldiers.len(), 12);
    assert!(
        sim.events
            .iter()
            .any(|event| event.kind == EventKind::SquadReady)
    );
}

/// Share of the places near the castle that only the slope spoils, in percent.
fn steep_share(seed: u32, kind: Kind, reach: i32) -> i32 {
    let sim = rich(seed);
    let (cx, cy) = sim.map.castles[0];
    let answers: Vec<Reason> = (cy - reach..cy + 4 + reach)
        .flat_map(|y| (cx - reach..cx + 4 + reach).map(move |x| (x, y)))
        .map(|(x, y)| sim.can_place(0, kind.id(), x, y, 0))
        .filter(|answer| matches!(answer, Reason::Ok | Reason::TooSteep))
        .collect();
    let steep = answers.iter().filter(|a| **a == Reason::TooSteep).count();
    (steep * 100 / answers.len().max(1)) as i32
}

#[test]
fn the_land_around_the_castle_is_flat_enough_to_build() {
    for seed in (0..40).chain([1234, 55_555, 101_959]) {
        for kind in [Kind::House, Kind::Garden, Kind::Barracks] {
            let share = steep_share(seed, kind, 10);
            assert!(share <= 10, "seed {seed}, {kind:?}: {share} % too steep");
        }
    }
}

#[test]
fn there_are_many_places_for_the_barracks() {
    for seed in (0..40).chain([1234, 55_555, 101_959]) {
        let sim = rich(seed);
        let (cx, cy) = sim.map.castles[0];
        let places = (cy - 12..cy + 16)
            .flat_map(|y| (cx - 12..cx + 16).map(move |x| (x, y)))
            .filter(|&(x, y)| sim.can_place(0, Kind::Barracks.id(), x, y, 0) == Reason::Ok)
            .count();
        assert!(places >= 150, "seed {seed}: {places}");
    }
}
