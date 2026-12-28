//! Sappers mend what is damaged, help on sites and break hostile buildings.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{
    Activity, DECAY_FROM, Kind, MEND_PER_WOOD, Order, Reason, Troop, WOOD, command,
};
use auenzwist_sim::math::{Point, UNIT};
use common::{SEED, build, put, quiet, rich, run};

fn beside(sim: &mut Sim, owner: usize, kind: Troop, building: i32) -> i32 {
    let middle = sim.building(building).expect("building").center();
    sim.spawn_squad(owner, kind, Point::new(middle.x + 4 * UNIT, middle.y))
}

fn set_hp(sim: &mut Sim, building: i32, hp: i32) {
    let mut all = sim.buildings.iter_mut();
    all.find(|b| b.id == building).expect("building").hp = hp;
}

fn hp(sim: &Sim, building: i32) -> i32 {
    sim.building(building).map_or(0, |building| building.hp)
}

fn attack(sim: &mut Sim, owner: i32, squad: i32, building: i32) -> Reason {
    sim.command(owner, command::ATTACK_BUILDING, squad, building, 0, 0)
}

/// 800 points of strength need 800 / 40 = 20 wood.
#[test]
fn mending_costs_one_wood_for_forty_points() {
    assert_eq!(MEND_PER_WOOD, 40);
    let mut sim = rich(SEED);
    let barracks = put(&mut sim, 0, Kind::Barracks);
    let full = Kind::Barracks.data().hp;
    set_hp(&mut sim, barracks, full - 800);
    let squad = beside(&mut sim, 0, Troop::Sapper, barracks);
    let before = sim.players[0].spent[WOOD];
    assert_eq!(attack(&mut sim, 0, squad, barracks), Reason::Ok);
    let start = sim.tick;
    let mut last = hp(&sim, barracks);
    while hp(&sim, barracks) < full {
        run(&mut sim, 1);
        assert!(hp(&sim, barracks) >= last, "nobody may harm it");
        last = hp(&sim, barracks);
        assert!(sim.tick - start < 600, "a minute is enough");
    }
    assert_eq!(hp(&sim, barracks), full);
    assert_eq!(sim.players[0].spent[WOOD] - before, 20);
    run(&mut sim, 20);
    let state = sim.squad(squad).expect("squad");
    assert_eq!((state.order, state.foe), (Order::Idle, None));
}

#[test]
fn without_wood_they_wait_and_go_on_later() {
    let mut sim = rich(SEED);
    let house = put(&mut sim, 0, Kind::House);
    set_hp(&mut sim, house, 100);
    sim.players[0].goods = [0; 5];
    let squad = beside(&mut sim, 0, Troop::Sapper, house);
    assert_eq!(attack(&mut sim, 0, squad, house), Reason::Ok);
    // The castle brings in one wood now and then.
    for _ in 0..300 {
        sim.players[0].goods[WOOD] = 0;
        run(&mut sim, 1);
    }
    let reached = hp(&sim, house);
    assert!(reached < 100 + 2 * MEND_PER_WOOD, "{reached}");
    assert_eq!(sim.squad(squad).expect("squad").order, Order::Attack);
    sim.players[0].goods[WOOD] = 50;
    run(&mut sim, 100);
    assert!(hp(&sim, house) > reached + 100);
}

#[test]
fn a_site_is_finished_sooner_with_sappers() {
    let time = |helps: bool| {
        let mut sim = rich(SEED);
        let site = build(&mut sim, 0, Kind::Barracks);
        if helps {
            let squad = beside(&mut sim, 0, Troop::Sapper, site);
            assert_eq!(attack(&mut sim, 0, squad, site), Reason::Ok);
        }
        while !sim.building(site).expect("site").is_finished() {
            run(&mut sim, 1);
            assert!(sim.tick < 3_000);
        }
        assert_eq!(hp(&sim, site), Kind::Barracks.data().hp);
        // The builders go home as after any other building.
        run(&mut sim, 600);
        assert!(sim.workers.iter().all(|worker| worker.building != site));
        let first = sim.tick;
        first - 600
    };
    let (alone, helped) = (time(false), time(true));
    assert!(helped * 3 < alone * 2, "{helped} instead of {alone}");
}

#[test]
fn only_sappers_work_and_only_where_there_is_something_to_do() {
    let mut sim = rich(SEED);
    let house = put(&mut sim, 0, Kind::House);
    let sappers = beside(&mut sim, 0, Troop::Sapper, house);
    assert_eq!(attack(&mut sim, 0, sappers, house), Reason::UnknownTarget);
    set_hp(&mut sim, house, 100);
    for &kind in Troop::EVERY {
        let squad = beside(&mut sim, 0, kind, house);
        let expected = if kind == Troop::Sapper {
            Reason::Ok
        } else {
            Reason::UnknownTarget
        };
        assert_eq!(attack(&mut sim, 0, squad, house), expected, "{kind:?}");
    }
}

/// Work is no fight: nobody sounds the alarm, and men who work may rest as well.
#[test]
fn work_is_no_fight() {
    let mut sim = rich(SEED);
    let barracks = put(&mut sim, 0, Kind::Barracks);
    set_hp(&mut sim, barracks, 100);
    let squad = beside(&mut sim, 0, Troop::Sapper, barracks);
    attack(&mut sim, 0, squad, barracks);
    sim.events.clear();
    run(&mut sim, 100);
    let mut men = sim.soldiers.iter();
    assert!(
        men.any(|man| man.activity == Activity::Fight),
        "nobody works"
    );
    assert!(sim.events.is_empty(), "{:?}", sim.events);
    assert_eq!(sim.players[0].harm_done + sim.players[1].harm_done, 0);
    // The field behind the state knows whether there was a fight.
    let word = sim.war_words();
    assert_eq!(word[3 + 1] & 8, 8, "works on an own building");
}

/// A feud that takes too long ruins both castles. Nobody may stop that with hammer and nails,
/// or the match would never end.
#[test]
fn nobody_mends_a_castle_in_decay() {
    let mut sim = quiet(SEED);
    sim.players[0].goods = [150; 5];
    let castle = sim.castle(0).expect("castle").id;
    set_hp(&mut sim, castle, 1_000);
    let squad = beside(&mut sim, 0, Troop::Sapper, castle);
    sim.tick = DECAY_FROM - 200;
    assert_eq!(attack(&mut sim, 0, squad, castle), Reason::Ok);
    run(&mut sim, 199);
    assert!(hp(&sim, castle) > 1_000, "mended before");
    run(&mut sim, 20);
    let reached = hp(&sim, castle);
    assert_eq!(sim.squad(squad).expect("squad").order, Order::Idle);
    run(&mut sim, 300);
    assert!(hp(&sim, castle) < reached);
    assert_eq!(attack(&mut sim, 0, squad, castle), Reason::UnknownTarget);
    // Other buildings may still be mended.
    let house = put(&mut sim, 0, Kind::House);
    set_hp(&mut sim, house, 50);
    assert_eq!(attack(&mut sim, 0, squad, house), Reason::Ok);
}

/// Seconds until one squad has broken a building.
fn siege(kind: Troop, target: Kind) -> i32 {
    let mut sim = quiet(SEED);
    let building = put(&mut sim, 1, target);
    let squad = beside(&mut sim, 0, kind, building);
    assert_eq!(attack(&mut sim, 0, squad, building), Reason::Ok);
    let start = sim.tick;
    while sim.building(building).is_some() && sim.tick - start < 3_000 {
        run(&mut sim, 1);
    }
    (sim.tick - start) / 10
}

#[test]
fn sappers_break_a_building_faster_than_all_others() {
    let sappers = siege(Troop::Sapper, Kind::Barracks);
    for &kind in Troop::EVERY {
        if kind != Troop::Sapper {
            assert!(siege(kind, Kind::Barracks) > sappers, "{kind:?}");
        }
    }
}

/// A single squad is still no danger for a castle, not even with ladders and rams.
#[test]
fn one_squad_alone_takes_no_castle() {
    for &kind in Troop::EVERY {
        let mut sim = quiet(SEED);
        let castle = sim.castle(1).expect("castle").id;
        let middle = sim.castle(1).expect("castle").center();
        let place = Point::new(middle.x - 9 * UNIT, middle.y);
        let squad = sim.spawn_squad(0, kind, place);
        assert_eq!(attack(&mut sim, 0, squad, castle), Reason::Ok);
        run(&mut sim, 6_000);
        assert_eq!(sim.winner, None, "{kind:?}");
    }
}
