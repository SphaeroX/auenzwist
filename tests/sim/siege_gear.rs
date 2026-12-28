//! Building, carrying and leaving gear, and the blows of a ram.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Order, Reason, Troop, command};
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use siege::{GOAL, bring, build, center, front, gear, keep_men, men, stones, take_gear, use_gear};
use walls::{level, order, piece_at, run, send, squad};

/// Ticks in which a piece lost hit points, until it is gone.
fn blows(sim: &mut Sim, piece: i32) -> Vec<i32> {
    let mut found = Vec::new();
    let mut hp = sim.piece(piece).expect("a piece").hp;
    for _ in 0..4000 {
        sim.tick();
        let now = sim.piece(piece).map_or(0, |piece| piece.hp);
        if now < hp {
            found.push(sim.tick);
            hp = now;
        }
        if sim.piece(piece).is_none() {
            break;
        }
    }
    found
}

#[test]
fn a_ram_needs_the_planned_number_of_blows() {
    // Blows and ticks from the first to the last one with eight men.
    for (part, count, ticks) in [
        (WallPart::Palisade, 3, 60),
        (WallPart::Gate, 8, 210),
        (WallPart::Wall, 12, 330),
        (WallPart::Tower, 16, 450),
    ] {
        let (mut sim, piece) = front(part);
        bring(&mut sim, GearKind::Ram, Troop::Sapper, (64, 70), piece);
        let blows = blows(&mut sim, piece);
        assert_eq!(blows.len(), count, "{part:?}");
        assert_eq!(blows[count - 1] - blows[0], ticks, "{part:?}");
    }
}

#[test]
fn four_men_take_twice_as_long_and_three_do_nothing() {
    let (mut sim, piece) = front(WallPart::Gate);
    let (crew, _) = bring(&mut sim, GearKind::Ram, Troop::Sapper, (64, 70), piece);
    keep_men(&mut sim, crew, 4);
    let slow = blows(&mut sim, piece);
    assert_eq!(slow.len(), 8);
    assert_eq!(slow[7] - slow[0], 420);

    let (mut sim, piece) = front(WallPart::Gate);
    let (crew, _) = bring(&mut sim, GearKind::Ram, Troop::Sapper, (64, 66), piece);
    keep_men(&mut sim, crew, 3);
    run(&mut sim, 590);
    assert_eq!(sim.piece(piece).expect("it stands").hp, 1600);
}

#[test]
fn sappers_build_gear_for_its_price_in_its_time() {
    // Wood, ticks with ten men.
    for (kind, wood, ticks) in [
        (GearKind::Ladder, 10, 150),
        (GearKind::Ram, 90, 450),
        (GearKind::Sling, 80, 600),
        (GearKind::Shelter, 30, 250),
    ] {
        let mut sim = level(128);
        let sappers = squad(&mut sim, 1, Troop::Sapper, (64, 72));
        run(&mut sim, 30);
        let at = sim.squad(sappers).expect("sappers").anchor.tile();
        let before = sim.players[1].goods;
        assert_eq!(build(&mut sim, 1, sappers, kind, at, 0), Reason::Ok);
        let mut paid = before;
        paid[0] -= wood;
        assert_eq!(sim.players[1].goods, paid, "{kind:?}");
        run(&mut sim, ticks - 1);
        assert!(sim.walls.craft.gear[0].site > 0, "{kind:?} not yet");
        run(&mut sim, 1);
        assert_eq!(sim.walls.craft.gear[0].site, 0, "{kind:?} ready");
    }
}

#[test]
fn whoever_leaves_before_the_first_stroke_gets_all_back() {
    let mut sim = level(128);
    let sappers = squad(&mut sim, 1, Troop::Sapper, (64, 80));
    let before = sim.players[1].goods;
    let answer = build(&mut sim, 1, sappers, GearKind::Ram, (64, 70), 0);
    assert_eq!(answer, Reason::Ok);
    run(&mut sim, 5);
    assert_eq!(take_gear(&mut sim, 1, sappers, 0), Reason::Ok);
    assert!(sim.walls.craft.gear.is_empty());
    assert_eq!(sim.players[1].goods, before);

    // Once somebody has worked on it, the wood is used up.
    let near = sim.squad(sappers).expect("sappers").anchor.tile();
    build(&mut sim, 1, sappers, GearKind::Ram, near, 0);
    run(&mut sim, 5);
    take_gear(&mut sim, 1, sappers, 0);
    assert_eq!(sim.walls.craft.gear.len(), 1);
    assert_eq!(sim.players[1].goods[0], before[0] - 90);
}

#[test]
fn gear_nobody_mans_decays_after_a_minute() {
    let mut sim = level(128);
    let ram = sim.put_gear(1, GearKind::Ram, center((64, 70)), 0, 0);
    let since = sim.tick;
    while gear(&sim, ram).is_some() && sim.tick - since < 2000 {
        sim.tick();
    }
    assert_eq!(sim.tick - since, 600);
}

#[test]
fn any_squad_on_foot_takes_gear_over_but_riders_do_not() {
    let mut sim = level(128);
    let ram = sim.put_gear(1, GearKind::Ram, center((64, 70)), 0, 0);
    let riders = squad(&mut sim, 1, Troop::MountedKnight, (60, 74));
    let spears = squad(&mut sim, 1, Troop::Spearman, (68, 74));
    let foes = squad(&mut sim, 0, Troop::Spearman, (40, 40));
    let refused = take_gear(&mut sim, 1, riders, ram);
    assert_eq!(refused, Reason::RidersServeNoGear);
    assert_ne!(take_gear(&mut sim, 0, foes, ram), Reason::Ok);
    assert_eq!(take_gear(&mut sim, 1, spears, ram), Reason::Ok);
    run(&mut sim, 200);
    // It goes along where they go.
    assert_eq!(send(&mut sim, 1, spears, (80, 80)), Reason::Ok);
    run(&mut sim, 600);
    let place = gear(&sim, ram).expect("manned").pos;
    assert!(place.within(center((80, 80)), 1536), "{place:?}");
}

#[test]
fn orders_for_gear_are_refused_with_a_reason() {
    let (mut sim, wall) = front(WallPart::Wall);
    let sappers = squad(&mut sim, 1, Troop::Sapper, (64, 74));
    let spears = squad(&mut sim, 1, Troop::Spearman, (70, 74));
    let ladder = GearKind::Ladder;
    let mut ask = |squad, kind, at, goal| build(&mut sim, 1, squad, kind, at, goal);
    assert_eq!(ask(spears, ladder, (64, 72), wall), Reason::NeedsSappers);
    assert_eq!(ask(sappers, ladder, (64, 65), wall), Reason::TooNearWall);
    assert_eq!(ask(sappers, ladder, (400, 65), wall), Reason::OutsideMap);
    assert_eq!(
        ask(sappers, GearKind::Sling, (64, 90), wall),
        Reason::TooFarAway
    );
    sim.put_gear(1, GearKind::Ram, center((60, 72)), 0, 0);
    let answer = build(&mut sim, 1, sappers, ladder, (60, 72), wall);
    assert_eq!(answer, Reason::NoRoomForGear);
    let palisade = sim.put_piece(0, 40, 64, WallPart::Palisade);
    let answer = build(&mut sim, 1, sappers, ladder, (64, 72), palisade);
    assert_eq!(answer, Reason::LadderNeedsStone);
    sim.players[1].goods = [5, 0, 0, 0, 0];
    let answer = build(&mut sim, 1, sappers, ladder, (64, 72), wall);
    assert_eq!(answer, Reason::NotEnoughGoods);
    assert_eq!(stones(&mut sim, 1, spears, true), Reason::TooFewOnPiece);
    assert_eq!(use_gear(&mut sim, 0, 9999, wall), Reason::UnknownTarget);
}

#[test]
fn the_preview_says_what_the_order_says() {
    let (mut sim, wall) = front(WallPart::Wall);
    let sappers = squad(&mut sim, 1, Troop::Sapper, (64, 74));
    for y in 60..80 {
        for kind in GearKind::ALL {
            let tile = auenzwist_sim::pack_tile((64, y));
            let operands = [sappers, kind.id(), tile, wall];
            let planned = sim.plan_siege(1, command::BUILD_GEAR, operands);
            let [a, b, c, d] = operands;
            let gear = sim.walls.craft.gear.clone();
            let goods = sim.players[1].goods;
            let answer = sim.command(1, command::BUILD_GEAR, a, b, c, d);
            assert_eq!(planned, answer, "{kind:?} on {y}");
            sim.walls.craft.gear = gear;
            sim.players[1].goods = goods;
        }
    }
}

#[test]
fn a_finished_device_goes_to_its_goal_by_itself() {
    let (mut sim, gate) = front(WallPart::Gate);
    let sappers = squad(&mut sim, 1, Troop::Sapper, (64, 74));
    build(&mut sim, 1, sappers, GearKind::Ram, (64, 73), gate);
    run(&mut sim, 1300);
    assert!(sim.piece(gate).is_none(), "built, brought and broken");
}

#[test]
fn a_crew_looks_for_no_fight_and_an_attack_lets_go() {
    let (mut sim, gate) = front(WallPart::Gate);
    let (crew, ram) = bring(&mut sim, GearKind::Ram, Troop::Spearman, (64, 72), gate);
    let foe = squad(&mut sim, 0, Troop::Sapper, (68, 73));
    order(&mut sim, 0, command::HOLD, [foe, 1, 0]);
    run(&mut sim, 20);
    assert_eq!(sim.squad(crew).expect("the crew").foe, None);
    order(&mut sim, 1, command::ATTACK_SQUAD, [crew, foe, 0]);
    assert_eq!(gear(&sim, ram).expect("it lies there").squad, 0);
    run(&mut sim, 5);
    assert!(sim.squad(crew).expect("the crew").foe.is_some());
}

#[test]
fn hostile_gear_can_be_attacked() {
    let mut sim = level(128);
    let ram = sim.put_gear(1, GearKind::Ram, center((64, 70)), 0, 0);
    let spears = squad(&mut sim, 0, Troop::Spearman, (64, 64));
    let own = order(&mut sim, 1, command::ATTACK_GEAR, [spears, ram, 0]);
    assert_eq!(own, Reason::NotYours);
    let answer = order(&mut sim, 0, command::ATTACK_GEAR, [spears, ram, 0]);
    assert_eq!(answer, Reason::Ok);
    run(&mut sim, 300);
    assert!(gear(&sim, ram).is_none(), "hacked to pieces");
    run(&mut sim, 10);
    assert_eq!(sim.squad(spears).expect("spears").order, Order::Idle);
    assert_eq!(men(&sim, spears), 12);
}

#[test]
fn an_unmanned_goal_is_no_goal() {
    let (mut sim, _) = front(WallPart::Wall);
    let own = sim.put_piece(1, 30, 90, WallPart::Wall);
    let crew = squad(&mut sim, 1, Troop::Spearman, (64, 72));
    let ram = sim.put_gear(1, GearKind::Ram, center((64, 72)), crew, 0);
    assert_ne!(use_gear(&mut sim, 1, ram, own), Reason::Ok);
    let alone = sim.put_gear(1, GearKind::Ram, center((60, 74)), 0, 0);
    let wall = piece_at(&sim, GOAL);
    assert_eq!(use_gear(&mut sim, 1, alone, wall), Reason::TooFewMen);
}
