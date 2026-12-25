mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, EventKind, Kind, MINUTE, Order, Reason, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use common::{SEED, put, quiet, run};

fn before_castle(sim: &Sim, player: usize) -> Point {
    let center = sim.castle(player).expect("castle").center();
    Point::new(center.x, center.y + 4 * UNIT)
}

fn storm_with(kinds: &[Troop]) -> Sim {
    let mut sim = quiet(SEED);
    let castle = sim.castle(1).expect("castle").id;
    let place = before_castle(&sim, 1);
    for &kind in kinds {
        let id = sim.spawn_squad(0, kind, place);
        sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
    }
    run(&mut sim, 3000);
    sim
}

#[test]
fn an_army_takes_the_castle_and_wins() {
    let mut sim = storm_with(&[
        Troop::FootKnight,
        Troop::FootKnight,
        Troop::Spearman,
        Troop::Spearman,
        Troop::Spearman,
    ]);
    assert_eq!(sim.winner, Some(0));
    assert!(sim.castle(1).is_none());
    let tick = sim.tick;
    sim.tick();
    assert_eq!(sim.tick, tick);
    assert_eq!(
        sim.command(0, command::SURRENDER, 0, 0, 0, 0),
        Reason::MatchOver
    );
    assert_eq!(
        sim.can_place(0, Kind::House.id(), 1, 1, 0),
        Reason::MatchOver
    );
}

#[test]
fn a_single_squad_does_not_take_the_castle() {
    for &kind in Troop::ALL {
        assert_eq!(storm_with(&[kind]).winner, None, "{kind:?}");
    }
}

#[test]
fn surrender_loses_the_match() {
    let mut sim = quiet(SEED);
    assert_eq!(sim.command(0, command::SURRENDER, 0, 0, 0, 0), Reason::Ok);
    assert_eq!(sim.winner, Some(1));
}

#[test]
fn nonsense_commands_are_refused_without_crash() {
    let mut sim = Sim::new(SEED, Difficulty::Hard);
    let place = before_castle(&sim, 0);
    let squad = sim.spawn_squad(0, Troop::Spearman, place);
    let barracks = put(&mut sim, 0, Kind::Barracks);
    let values = [
        i32::MIN,
        -1,
        0,
        1,
        2,
        3,
        squad,
        barracks,
        97,
        50_000,
        i32::MAX,
    ];
    for kind in -1..=13 {
        if kind == command::SURRENDER {
            continue;
        }
        for a in values {
            for b in values {
                for c in values {
                    for player in [-1, 0, 2, i32::MAX] {
                        sim.command(player, kind, a, b, c, c);
                    }
                    if kind == 0 {
                        sim.can_place(0, a, b, c, 0);
                        sim.can_place(0, 1, b, c, a);
                    }
                }
            }
        }
        run(&mut sim, 5);
    }
    assert_eq!(
        sim.command(5, command::SURRENDER, 0, 0, 0, 0),
        Reason::UnknownTarget
    );
    assert_eq!(sim.command(0, 99, 0, 0, 0, 0), Reason::UnknownTarget);
    assert_eq!(
        sim.command(1, command::HOLD, squad, 1, 0, 0),
        Reason::NotYours
    );
    assert_eq!(
        sim.command(0, command::MOVE, squad, -5, 0, 0),
        Reason::OutsideMap
    );
    run(&mut sim, 100);
}

#[test]
fn a_move_into_the_river_is_unreachable_or_ends_at_the_bank() {
    let mut sim = quiet(SEED);
    let place = before_castle(&sim, 0);
    let squad = sim.spawn_squad(0, Troop::Spearman, place);
    let water = sim
        .map
        .terrain
        .iter()
        .position(|terrain| *terrain == auenzwist_sim::map::Terrain::Water)
        .expect("water") as i32;
    let point = Point::tile_center(water % 96, water / 96);
    let answer = sim.command(0, command::MOVE, squad, point.x, point.y, 0);
    if answer == Reason::Ok {
        let target = sim.squad(squad).expect("squad").target;
        let (x, y) = target.tile();
        assert!(sim.map.at(x, y).expect("tile").walk_cost() > 0);
    } else {
        assert_eq!(answer, Reason::Unreachable);
    }
}

#[test]
fn the_computer_announces_its_feud_a_minute_before() {
    for (difficulty, earliest) in [(Difficulty::Easy, 3600), (Difficulty::Hard, 1800)] {
        let mut sim = Sim::new(SEED, difficulty);
        let mut announced = None;
        while announced.is_none() && sim.tick < 12_000 {
            sim.tick();
            announced = sim
                .events
                .iter()
                .find(|event| event.kind == EventKind::Feud)
                .map(|event| (sim.tick, event.value));
            sim.events.clear();
        }
        let (tick, seconds) = announced.expect("feud");
        assert!(tick >= earliest, "{difficulty:?}: {tick}");
        assert_eq!(seconds, 60);
        let words = sim.snapshot().to_vec();
        assert_eq!(words[9], tick + 600);
    }
}

#[test]
fn alarms_come_at_most_every_fifteen_seconds() {
    let mut sim = quiet(SEED);
    let place = before_castle(&sim, 1);
    for _ in 0..3 {
        sim.spawn_squad(0, Troop::FootKnight, place);
    }
    let mut last: Option<i32> = None;
    let mut alarms = 0;
    for _ in 0..400 {
        sim.tick();
        for event in sim.events.drain(..) {
            if event.kind == EventKind::UnderAttack && event.owner == 1 {
                assert!(last.is_none_or(|last| sim.tick - last >= 150));
                last = Some(sim.tick);
                alarms += 1;
            }
        }
    }
    assert!(alarms >= 2);
}

#[test]
fn walls_wear_out_in_very_long_matches() {
    let harm = |start: i32| {
        let mut sim = quiet(SEED);
        sim.tick = start;
        let castle = sim.castle(1).expect("castle").id;
        let place = before_castle(&sim, 1);
        let id = sim.spawn_squad(0, Troop::FootKnight, place);
        sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
        run(&mut sim, 100);
        Kind::Castle.data().hp - sim.building(castle).expect("castle").hp
    };
    let (usual, late) = (harm(0), harm(45 * 600));
    assert!(usual > 0 && late > usual * 3 / 2, "{usual}, {late}");
}

#[test]
fn an_alarm_from_the_field_does_not_hide_the_attack_on_the_castle() {
    let mut sim = quiet(SEED);
    let middle = common::meadow(&sim);
    for (owner, x) in [(0, -2 * UNIT), (1, 2 * UNIT)] {
        sim.spawn_squad(owner, Troop::Spearman, Point::new(middle.x + x, middle.y));
    }
    while sim.events.iter().all(|e| e.kind != EventKind::UnderAttack) {
        sim.tick();
    }
    sim.events.clear();
    let castle = sim.castle(0).expect("castle").center();
    sim.spawn_squad(1, Troop::FootKnight, before_castle(&sim, 0));
    run(&mut sim, 100);
    let at_home = sim.events.iter().any(|event| {
        event.kind == EventKind::UnderAttack
            && event.owner == 0
            && event.at.within(castle, 8 * UNIT)
    });
    assert!(at_home);
}

#[test]
fn an_attack_is_not_larger_than_the_difficulty_allows() {
    for &difficulty in Difficulty::ALL {
        let data = difficulty.data();
        let mut sim = Sim::new(SEED, difficulty);
        let place = before_castle(&sim, 1);
        for _ in 0..data.largest_wave + 3 {
            sim.spawn_squad(1, Troop::Spearman, place);
        }
        let mut waves = 0;
        while waves == 0 && sim.tick < 12_000 {
            sim.tick();
            let marching = sim
                .squads
                .iter()
                .filter(|squad| squad.owner == 1 && squad.order == Order::Attack)
                .count() as i32;
            waves = marching;
        }
        assert_eq!(waves, data.first_wave, "{difficulty:?}");
    }
}

#[test]
fn walls_already_wear_out_after_half_an_hour() {
    let harm = |start: i32| {
        let mut sim = quiet(SEED);
        sim.tick = start;
        let castle = sim.castle(1).expect("castle").id;
        let place = before_castle(&sim, 1);
        let id = sim.spawn_squad(0, Troop::FootKnight, place);
        sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
        run(&mut sim, 100);
        Kind::Castle.data().hp - sim.building(castle).expect("castle").hp
    };
    let (usual, late) = (harm(0), harm(30 * MINUTE));
    assert!(late * 5 > usual * 6, "{usual}, {late}");
}
