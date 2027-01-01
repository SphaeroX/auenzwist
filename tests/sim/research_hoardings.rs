//! Hoardings: galleries of wood on a wall that make its foot deadly.
//! `docs/research/Task_18-research.md`, section 5.2, F4.

#[path = "common/field_with_research.rs"]
mod common;
#[path = "common/stronghold.rs"]
mod stronghold;

use auenzwist_sim::bastions::Hoarding;
use auenzwist_sim::data::{EventKind, Order, Reason, SECOND, Troop, WOOD, command};
use auenzwist_sim::math::Point;
use auenzwist_sim::research::Advance;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};
use common::{at, go, problem, run};
use stronghold::{Tile, drawn, field, forged, hp, tile};

const HOARDINGS: [Advance; 4] = [
    Advance::MasonsLodge,
    Advance::Portcullis,
    Advance::Moat,
    Advance::Hoardings,
];
const PIECE_TICKS: i32 = 8 * SECOND;

fn order(sim: &mut Sim, piece: i32) -> Reason {
    let planned = sim.plan_siege(0, command::BUILD_HOARDING, [piece, 0, 0, 0]);
    let done = sim.command(0, command::BUILD_HOARDING, piece, 0, 0, 0);
    assert_eq!(done, planned, "the preview tells the truth");
    done
}

fn hoardings(sim: &Sim) -> &[Hoarding] {
    &sim.research.as_ref().expect("research").bastions.hoardings
}

fn finished(sim: &Sim) -> usize {
    let all = hoardings(sim).iter();
    all.filter(|one| one.is_finished(sim.tick)).count()
}

fn piece_at(sim: &Sim, at: Tile) -> i32 {
    let tile = tile(sim, at) as u32;
    let mut pieces = sim.walls.pieces.iter();
    pieces.find(|piece| piece.tile == tile).expect("a piece").id
}

/// A stretch of stone laid with one order, `count` pieces east of 60, 50.
fn stretch(count: i32) -> (Sim, i32) {
    let mut sim = field(&HOARDINGS);
    for x in 60..60 + count {
        sim.put_piece(0, x, 50, WallPart::Wall);
    }
    let first = piece_at(&sim, (60, 50));
    for piece in &mut sim.walls.pieces {
        piece.line = first;
    }
    (sim, first)
}

/// The same with its hoardings, or without them.
fn front(is_hoarded: bool) -> (Sim, i32) {
    let (mut sim, first) = stretch(9);
    if is_hoarded {
        assert_eq!(order(&mut sim, first), Reason::Ok);
        run(&mut sim, 9 * PIECE_TICKS);
        assert_eq!(finished(&sim), 9);
    }
    (sim, first)
}

/// The oracle of the price: five pieces for fifty wood in forty seconds.
#[test]
fn a_whole_stretch_is_paid_at_once_and_built_piece_by_piece() {
    let (mut sim, first) = stretch(5);
    sim.players[0].goods[WOOD] = 49;
    assert_eq!(order(&mut sim, first + 2), Reason::NotEnoughGoods);
    sim.players[0].goods[WOOD] = 60;
    assert_eq!(order(&mut sim, first + 2), Reason::Ok);
    assert_eq!(sim.players[0].goods[WOOD], 10);
    for count in 0..5 {
        run(&mut sim, PIECE_TICKS - 1);
        assert_eq!(finished(&sim), count);
        run(&mut sim, 1);
        assert_eq!(finished(&sim), count + 1);
    }
    assert_eq!(order(&mut sim, first), Reason::NothingToBuild);
}

#[test]
fn finished_ones_do_not_count_again_and_only_crowns_carry_them() {
    let (mut sim, first) = stretch(5);
    sim.put_piece(0, 65, 50, WallPart::Tower);
    let tower = piece_at(&sim, (65, 50));
    assert_eq!(order(&mut sim, tower), Reason::Ok, "a tower alone");
    assert_eq!(sim.players[0].goods[WOOD], 1990);
    assert_eq!(hoardings(&sim).len(), 1);
    assert_eq!(order(&mut sim, tower), Reason::NothingToBuild);
    let alone = piece_at(&sim, (62, 50));
    sim.walls
        .pieces
        .iter_mut()
        .find(|piece| piece.id == alone)
        .expect("a piece")
        .line = alone;
    assert_eq!(order(&mut sim, alone), Reason::Ok);
    assert_eq!(order(&mut sim, first), Reason::Ok);
    assert_eq!(sim.players[0].goods[WOOD], 1990 - 50);

    let fence = sim.put_piece(0, 70, 70, WallPart::Palisade);
    assert_eq!(order(&mut sim, fence), Reason::NeedsStoneWall);
    let low = sim.put_piece(0, 72, 70, WallPart::Outwall);
    assert_eq!(order(&mut sim, low), Reason::NeedsStoneWall);
    let theirs = sim.put_piece(1, 74, 70, WallPart::Wall);
    assert_eq!(order(&mut sim, theirs), Reason::NotYours);
    assert_eq!(order(&mut sim, 999_999), Reason::UnknownTarget);
    let castle = sim.castle(0).expect("castle").id;
    assert_eq!(order(&mut sim, castle), Reason::UnknownTarget);
}

#[test]
fn they_go_with_their_piece_and_half_the_wood_comes_back() {
    let (mut sim, first) = stretch(5);
    order(&mut sim, first);
    run(&mut sim, 2 * PIECE_TICKS);
    sim.hurt_wall(first, 5000);
    assert_eq!(hoardings(&sim).len(), 4);
    let stone = sim.players[0].goods;
    let done = sim.command(0, command::DEMOLISH, first + 1, 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    // One is finished, three are not.
    assert_eq!(sim.players[0].goods[WOOD], stone[WOOD] + 5 + 30);
    assert!(hoardings(&sim).is_empty());
    assert_eq!(problem(&sim), None);
}

#[test]
fn coins_for_missing_wood_come_back_as_coins() {
    let mut sim = field(&HOARDINGS);
    common::grant(
        &mut sim,
        0,
        &[
            Advance::MarketOrder,
            Advance::Staple,
            Advance::TollRight,
            Advance::Exchange,
        ],
    );
    let piece = sim.put_piece(0, 60, 50, WallPart::Wall);
    // A tower that is being built has a share of its own.
    assert_eq!(sim.command(0, command::EXCHANGE, 1, 0, 0, 0), Reason::Ok);
    sim.players[0].goods = [12, 20, 0, 0, 500];
    let tower = sim.command(0, command::BUILD_TOWER, pack_tile((60, 50)), 0, 0, 0);
    assert_eq!(tower, Reason::Ok);
    assert_eq!(order(&mut sim, piece), Reason::Ok);
    assert_eq!(problem(&sim), None);
    let done = sim.command(0, command::DEMOLISH, piece, 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    // The wall itself gives half of its stone.
    assert_eq!(sim.players[0].goods, [12, 34, 0, 0, 500]);
}

/// Harm in `ticks` to four men who stand still, `way` hundredths of a tile before the wall.
fn harm_at(way: i32, is_hoarded: bool, has_roof: bool) -> i32 {
    let (mut sim, _) = front(is_hoarded);
    let archers = sim.spawn_squad(0, Troop::Archer, at(64, 46));
    let to = at(64, 50);
    let done = sim.command(0, command::MOVE, archers, to.x, to.y, 0);
    assert_eq!(done, Reason::Ok);
    run(&mut sim, 150);
    assert_eq!(sim.walls.up.len(), 10, "all on the wall");
    let foe = sim.spawn_squad(1, Troop::ShieldBearer, at(64, 60));
    let roof = has_roof.then(|| sim.put_gear(1, GearKind::Shelter, at(64, 60), foe, 0));
    let middle = at(64, 50);
    let place = Point::new(middle.x, middle.y + 1024 * way / 100);
    let mut lost = 0;
    for _ in 0..600 {
        let mut column = 0;
        for man in &mut sim.soldiers {
            if man.squad == foe {
                man.hp = man.kind.data().hp;
                man.pos = Point::new(place.x - 900 + 200 * column, place.y);
                column += 1;
            }
        }
        sim.soldiers.retain({
            let mut left = 4;
            move |man| {
                man.squad != foe || {
                    left -= 1;
                    left >= 0
                }
            }
        });
        let squad = sim.squads.iter_mut().find(|squad| squad.id == foe);
        let squad = squad.expect("the foes");
        squad.order = Order::Hold;
        (squad.anchor, squad.target, squad.morale) = (place, place, 100);
        if let Some(gear) = sim
            .walls
            .craft
            .gear
            .iter_mut()
            .find(|gear| Some(gear.id) == roof)
        {
            gear.pos = place;
        }
        sim.tick();
        lost += sim
            .soldiers
            .iter()
            .filter(|man| man.squad == foe)
            .map(|man| man.kind.data().hp - man.hp)
            .sum::<i32>();
    }
    lost
}

/// The oracle: at the foot a roof does not help, three tiles away it does.
#[test]
fn at_the_foot_neither_roof_nor_shield_helps() {
    let (open, roofed) = (harm_at(100, true, false), harm_at(100, true, true));
    assert!(open > 300, "{open}");
    let share = roofed * 100 / open;
    assert!((92..=108).contains(&share), "{share} %");
    let (plain, plain_roofed) = (harm_at(100, false, false), harm_at(100, false, true));
    assert!(plain_roofed * 100 / plain < 20, "{plain_roofed} of {plain}");
    let (far, far_roofed) = (harm_at(300, true, false), harm_at(300, true, true));
    assert!(far > 200);
    assert!(far_roofed * 100 / far < 20, "{far_roofed} of {far}");
}

#[test]
fn a_single_man_drops_stones_from_them() {
    for is_hoarded in [false, true] {
        let (mut sim, _) = front(is_hoarded);
        let guard = sim.spawn_squad(0, Troop::Spearman, at(64, 46));
        go(&mut sim, 0, guard, at(64, 50));
        run(&mut sim, 150);
        let mut left = 1;
        sim.soldiers.retain(|man| {
            left -= i32::from(man.squad == guard);
            man.squad != guard || left >= 0
        });
        let alive: Vec<i32> = sim.soldiers.iter().map(|man| man.id).collect();
        sim.walls.up.retain(|id| alive.contains(id));
        let place = sim.soldiers[0].pos;
        let foe = sim.spawn_squad(1, Troop::Spearman, at(64, 54));
        let plan = sim.plan_siege(0, command::DROP_STONES, [guard, 1, 0, 0]);
        let done = sim.command(0, command::DROP_STONES, guard, 1, 0, 0);
        assert_eq!(done, plan);
        if !is_hoarded {
            assert_eq!(done, Reason::TooFewOnPiece);
            continue;
        }
        assert_eq!(done, Reason::Ok);
        // The roof first, the men only without one.
        let roof = sim.put_gear(1, GearKind::Shelter, at(64, 51), foe, 0);
        for _ in 0..130 {
            for man in sim.soldiers.iter_mut().filter(|man| man.squad == foe) {
                man.pos = Point::new(place.x, at(64, 51).y);
            }
            sim.tick();
        }
        let gear = sim.walls.craft.gear.iter().find(|gear| gear.id == roof);
        assert!(gear.is_none_or(|gear| gear.hp < GearKind::Shelter.data().hp));
    }
}

#[test]
fn pitch_burns_them_but_not_the_wall() {
    let (mut sim, first) = front(true);
    let foe = sim.spawn_squad(1, Troop::Sapper, at(64, 54));
    run(&mut sim, 10);
    sim.events.clear();
    sim.players[1].goods = [500; 5];
    let thrown = sim.command(1, command::THROW, foe, 0, pack_tile((64, 50)), 0);
    assert_eq!(thrown, Reason::Ok);
    assert!(
        sim.events
            .iter()
            .any(|event| event.kind == EventKind::WallBurns)
    );
    assert_eq!(problem(&sim), None);
    sim.soldiers.retain(|man| man.squad != foe);
    sim.squads.retain(|squad| squad.id != foe);
    run(&mut sim, 20 * SECOND - 1);
    assert_eq!(hoardings(&sim).len(), 9, "still burning");
    run(&mut sim, 2);
    // The one that was hit and its neighbours.
    assert_eq!(hoardings(&sim).len(), 6);
    assert_eq!(hp(&sim, first + 4), 2400);

    // Whoever puts it out in time keeps it.
    let (mut sim, _) = front(true);
    let crew = sim.spawn_squad(0, Troop::Sapper, at(64, 48));
    run(&mut sim, 10);
    sim.light(at(64, 50));
    let done = sim.command(0, command::DOUSE, crew, pack_tile((64, 50)), 0, 0);
    assert_eq!(done, Reason::Ok);
    run(&mut sim, 300);
    assert_eq!(hoardings(&sim).len(), 9);
}

#[test]
fn only_with_the_art_and_never_without_research() {
    let mut sim = field(&HOARDINGS[..3]);
    let piece = sim.put_piece(0, 60, 50, WallPart::Wall);
    assert_eq!(order(&mut sim, piece), Reason::NotResearched);
    let mut plain = Sim::without_opponent(7);
    let piece = plain.put_piece(0, 60, 50, WallPart::Wall);
    assert_eq!(order(&mut plain, piece), Reason::UnknownTarget);
}

#[test]
fn they_are_saved_while_they_are_built_and_burn() {
    let (mut sim, (x, y)) = drawn(&HOARDINGS);
    for dx in -3..=3 {
        sim.put_piece(0, x + dx, y, WallPart::Wall);
    }
    let first = piece_at(&sim, (x - 3, y));
    for piece in &mut sim.walls.pieces {
        piece.line = first;
    }
    assert_eq!(order(&mut sim, first), Reason::Ok);
    run(&mut sim, 3 * PIECE_TICKS + 5);
    sim.light(at(x - 2, y));
    run(&mut sim, 50);
    assert_eq!(problem(&sim), None);
    let save = sim.save();
    let mut loaded = Sim::load(&save).expect("sound");
    for _ in 0..60 {
        run(&mut sim, 10);
        run(&mut loaded, 10);
        assert_eq!(loaded.save(), sim.save());
    }
    assert!(hoardings(&sim).len() < 7);
    // Mark of the block and number: then id, piece, ready and burns.
    type Change<'a> = &'a dyn Fn(&mut [i32]);
    let changes: [Change; 6] = [
        &|one| one[0] = 0,
        &|one| one[0] = one[4],
        &|one| one[1] = 999_999,
        &|one| one[1] = one[5],
        &|one| one[2] = i32::MAX,
        &|one| one[3] = i32::MAX,
    ];
    for (at, change) in changes.into_iter().enumerate() {
        let bad = forged(&save, 2, |words| {
            let start = words.windows(2).position(|w| w == [-7, 7]);
            change(&mut words[start.expect("the block") + 2..]);
        });
        assert!(Sim::load(&bad).is_err(), "change {at}");
    }
}
