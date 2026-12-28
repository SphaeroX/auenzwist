//! Pitch closes the ground, bees drive men away, both for exactly the time that is written down.
//! Whatever burns can be put out.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Activity, Kind, Reason, Troop, command};
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use siege::{GOAL, bees, bring, center, douse, front, gear, guard, men, pitch};
use walls::{has_piece, level, order, piece_at, run, send, squad, tile};

fn is_closed(sim: &Sim, at: walls::Tile) -> bool {
    sim.view(0)[tile(sim, at)] == 0
}

/// A squad ready to throw, on open land.
fn throwers() -> (Sim, i32) {
    let mut sim = level(128);
    let id = squad(&mut sim, 1, Troop::Spearman, (60, 70));
    run(&mut sim, 20);
    order(&mut sim, 1, command::HOLD, [id, 1, 0]);
    (sim, id)
}

#[test]
fn pitch_closes_five_tiles_for_fifteen_seconds() {
    let (mut sim, id) = throwers();
    let before = sim.players[1].goods;
    let at = (60, 74);
    assert_eq!(pitch(&mut sim, 1, id, at), Reason::Ok);
    let mut paid = before;
    paid[0] -= 5;
    paid[4] -= 4;
    assert_eq!(sim.players[1].goods, paid);
    let since = sim.tick;
    let burning = [(60, 74), (61, 74), (59, 74), (60, 75), (60, 73)];
    let beside = [(61, 75), (59, 73), (62, 74)];
    while sim.tick < since + 149 {
        sim.tick();
        assert!(burning.iter().all(|&tile| is_closed(&sim, tile)));
        assert!(beside.iter().all(|&tile| !is_closed(&sim, tile)));
    }
    sim.tick();
    assert!(burning.iter().all(|&tile| !is_closed(&sim, tile)));
    while sim.tick < since + 249 {
        sim.tick();
        assert_eq!(pitch(&mut sim, 1, id, at), Reason::BurnedJustNow);
    }
    sim.tick();
    assert_eq!(pitch(&mut sim, 1, id, at), Reason::Ok);
}

#[test]
fn throws_that_cannot_be_are_refused() {
    let (mut sim, id) = throwers();
    let riders = squad(&mut sim, 1, Troop::MountedKnight, (54, 70));
    assert_eq!(pitch(&mut sim, 1, id, (60, 80)), Reason::TooFarAway);
    assert_eq!(
        pitch(&mut sim, 1, riders, (54, 72)),
        Reason::RidersServeNoGear
    );
    sim.put_piece(0, 60, 73, WallPart::Wall);
    assert_eq!(pitch(&mut sim, 1, id, (60, 73)), Reason::NoRoomForGear);
    sim.players[1].goods = [4, 0, 0, 11, 40];
    assert_eq!(pitch(&mut sim, 1, id, (57, 73)), Reason::NotEnoughGoods);
    assert_eq!(bees(&mut sim, 1, id, (57, 73)), Reason::NotEnoughGoods);
}

#[test]
fn from_the_wall_it_flies_farther() {
    let (mut sim, _) = front(WallPart::Wall);
    let up = guard(&mut sim, Troop::Archer, GOAL);
    // The nearest man stands within the piece, so 6 tiles are too far on the ground only.
    assert_eq!(pitch(&mut sim, 0, up, (64, 70)), Reason::Ok);
    let below = squad(&mut sim, 1, Troop::Archer, (54, 78));
    order(&mut sim, 1, command::HOLD, [below, 1, 0]);
    let (x, y) = sim.squad(below).expect("archers").anchor.tile();
    assert_eq!(pitch(&mut sim, 1, below, (x, y + 6)), Reason::TooFarAway);
}

#[test]
fn whoever_stands_in_the_fire_gets_out_and_is_hurt() {
    let (mut sim, id) = throwers();
    let at = sim.squad(id).expect("a squad").anchor.tile();
    sim.light(center(at));
    run(&mut sim, 40);
    let hurt = sim.soldiers.iter().filter(|man| man.hp < 60).count();
    assert!(hurt > 0);
    for man in &sim.soldiers {
        assert!(!is_closed(&sim, man.pos.tile()), "{man:?}");
        // A tile is left in at most eleven steps, once there is room.
        assert!(man.hp >= 30, "{man:?}");
    }
    run(&mut sim, 200);
    let home = sim.soldiers.iter();
    let near = home.filter(|man| man.pos.within(center(at), 3000)).count();
    assert_eq!(near, 12, "they come back afterwards");
}

#[test]
fn an_attack_goes_on_when_the_fire_is_out() {
    let mut sim = level(128);
    walls::ring(&mut sim, 0, (64, 56), 8, WallPart::Wall);
    let gap = piece_at(&sim, GOAL);
    sim.hurt_wall(gap, 100_000);
    let house = sim.add_building(0, Kind::House, 64, 56, 0, true);
    let spears = squad(&mut sim, 1, Troop::Spearman, (64, 76));
    order(&mut sim, 1, command::ATTACK_BUILDING, [spears, house, 0]);
    let walked = squad(&mut sim, 1, Troop::Spearman, (68, 78));
    assert_eq!(send(&mut sim, 1, walked, (64, 62)), Reason::Ok);
    run(&mut sim, 20);
    // The breach is the only way in.
    sim.light(center(GOAL));
    run(&mut sim, 140);
    assert!(sim.soldiers.iter().all(|man| man.pos.tile().1 >= 64));
    let pieces = sim.walls.pieces.len();
    run(&mut sim, 500);
    assert_eq!(sim.walls.pieces.len(), pieces, "no wall was broken for it");
    assert!(sim.building(house).is_none_or(|house| house.hp < 300));
    let there = sim.squad(walked).expect("a squad").anchor.tile();
    assert!(there.1 < 64, "{there:?}");
}

#[test]
fn bees_keep_archers_from_shooting_for_twelve_seconds() {
    let (mut sim, _) = front(WallPart::Wall);
    let up = guard(&mut sim, Troop::Archer, GOAL);
    let foe = squad(&mut sim, 1, Troop::Sapper, (64, 69));
    order(&mut sim, 1, command::HOLD, [foe, 1, 0]);
    let has_shot = (0..100).any(|_| {
        sim.tick();
        !sim.projectiles.is_empty()
    });
    assert!(has_shot, "they shoot");
    // One swarm covers the three pieces of the squad.
    assert_eq!(bees(&mut sim, 1, foe, (64, 64)), Reason::Ok);
    let since = sim.tick;
    let hp = |sim: &Sim| -> i32 {
        let men = sim.soldiers.iter().filter(|man| man.squad == up);
        men.map(|man| man.hp).sum()
    };
    let before = hp(&sim);
    let shot = |sim: &Sim| {
        let mut arrows = sim.projectiles.iter();
        arrows.any(|arrow| arrow.owner == 0 && arrow.flown == 0)
    };
    let mut shots = Vec::new();
    while sim.tick < since + 200 {
        sim.tick();
        let ready = sim.projectiles.iter();
        if ready.filter(|arrow| arrow.owner == 0).any(|a| a.flown <= 1) || shot(&sim) {
            shots.push(sim.tick - since);
        }
    }
    let first = shots.iter().copied().find(|&tick| tick > 1);
    let first = first.expect("they shoot again");
    assert!((120..=125).contains(&first), "{shots:?}");
    assert_eq!(hp(&sim), before, "bees kill nobody");
    assert_eq!(siege::men_up(&sim, 0, up), 10, "and nobody leaves the wall");
}

#[test]
fn bees_come_back_to_a_place_after_twenty_seconds() {
    let (mut sim, id) = throwers();
    let at = (60, 73);
    assert_eq!(bees(&mut sim, 1, id, at), Reason::Ok);
    let since = sim.tick;
    while sim.tick < since + 319 {
        sim.tick();
        assert_eq!(bees(&mut sim, 1, id, at), Reason::BeesStillHere);
    }
    sim.tick();
    assert_eq!(bees(&mut sim, 1, id, at), Reason::Ok);
}

#[test]
fn bees_stop_every_work_on_gear() {
    let mut sim = level(128);
    let sappers = squad(&mut sim, 1, Troop::Sapper, (64, 72));
    run(&mut sim, 30);
    let at = sim.squad(sappers).expect("sappers").anchor.tile();
    siege::build(&mut sim, 1, sappers, GearKind::Ram, at, 0);
    run(&mut sim, 5);
    let site = sim.walls.craft.gear[0].site;
    assert_eq!(bees(&mut sim, 1, sappers, at), Reason::Ok);
    run(&mut sim, 119);
    assert_eq!(sim.walls.craft.gear[0].site, site);
    run(&mut sim, 20);
    assert!(sim.walls.craft.gear[0].site < site, "it goes on");
}

#[test]
fn bees_make_men_step_aside_and_come_back() {
    let (mut sim, id) = throwers();
    let at = sim.squad(id).expect("a squad").anchor;
    let places: Vec<_> = sim.soldiers.iter().map(|man| man.pos).collect();
    assert_eq!(bees(&mut sim, 1, id, at.tile()), Reason::Ok);
    run(&mut sim, 60);
    let middle = center(at.tile());
    for man in &sim.soldiers {
        assert!(!man.pos.within(middle, 1400), "{man:?}");
        assert!(man.pos.within(middle, 3100), "not far: {man:?}");
        assert_ne!(man.activity, Activity::Fight);
    }
    run(&mut sim, 200);
    let back = sim.soldiers.iter().zip(&places);
    let back = back.filter(|(man, place)| man.pos.within(**place, 400));
    assert!(back.count() >= 10);
}

#[test]
fn burning_gear_falls_apart_unless_somebody_douses_it() {
    for douses in [false, true] {
        let (mut sim, gate) = front(WallPart::Gate);
        let (crew, ram) = bring(&mut sim, GearKind::Ram, Troop::Sapper, (64, 72), gate);
        let at = gear(&sim, ram).expect("a ram").pos.tile();
        let helpers = squad(&mut sim, 1, Troop::Spearman, (at.0 + 5, at.1 + 1));
        run(&mut sim, 1);
        siege::take_gear(&mut sim, 1, crew, 0);
        siege::keep_men(&mut sim, crew, 0);
        sim.light(center(at));
        if douses {
            assert_eq!(
                douse(&mut sim, 1, helpers, (at.0 + 9, at.1)),
                Reason::NothingBurns
            );
            assert_eq!(douse(&mut sim, 1, helpers, at), Reason::Ok);
        }
        let since = sim.tick;
        while gear(&sim, ram).is_some_and(|ram| ram.burn > 0) {
            sim.tick();
        }
        let left = gear(&sim, ram).expect("it holds").hp;
        if douses {
            assert!(
                (30..100).contains(&(sim.tick - since)),
                "{}",
                sim.tick - since
            );
            assert!(left > 400, "{left}");
            assert!(!is_closed(&sim, at), "the ground is free as well");
        } else {
            assert_eq!(sim.tick - since, 200);
            assert_eq!(left, 200, "two hit points in every step");
        }
    }
}

#[test]
fn a_palisade_burns_and_stone_does_not() {
    let mut sim = level(128);
    sim.put_piece(0, 60, 73, WallPart::Palisade);
    sim.put_piece(0, 61, 74, WallPart::Wall);
    sim.light(center((60, 74)));
    run(&mut sim, 260);
    let hp = |at| sim.piece(piece_at(&sim, at)).expect("it stands").hp;
    assert_eq!(hp((60, 73)), 200);
    assert_eq!(hp((61, 74)), 2400);
    sim.light(center((60, 74)));
    run(&mut sim, 120);
    assert!(!has_piece(&sim, (60, 73)), "the second fire is its end");
}

#[test]
fn a_fire_in_the_field_kills_no_squad() {
    let (mut sim, id) = throwers();
    for _ in 0..6 {
        let at = sim.squad(id).expect("a squad").anchor;
        sim.light(at);
        run(&mut sim, 250);
    }
    assert!(men(&sim, id) >= 6);
}
