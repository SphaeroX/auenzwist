//! The outwork: a small keep far from home that a squad builds.
//! `docs/research/Task_18-research.md`, section 5.2, F5b.

#[path = "common/field_with_research.rs"]
mod common;
#[path = "common/stronghold.rs"]
mod stronghold;

use auenzwist_sim::data::{Reason, SECOND, STONE, Troop, WOOD, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};
use common::{at, go, grant, grass, men, problem, run};
use stronghold::{Tile, drawn, forged};

const ART: [Advance; 5] = [
    Advance::MasonsLodge,
    Advance::Portcullis,
    Advance::Moat,
    Advance::Hoardings,
    Advance::Outwork,
];
const BUILDING: i32 = 25 * SECOND;

/// Grass and a squad halfway between the castles.
fn open() -> (Sim, i32, Tile) {
    let mut sim = grass(3);
    grant(&mut sim, 0, &ART);
    sim.players[0].goods = [200, 200, 0, 100, 0];
    let [own, foe] = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let (x, y) = own.towards(foe, own.dist(foe) / 2).tile();
    sim.map.markets.clear();
    let id = sim.spawn_squad(0, Troop::Archer, at(x, y));
    (sim, id, (x, y))
}

fn order(sim: &mut Sim, squad: i32, tile: Tile) -> Reason {
    let operands = [squad, pack_tile(tile), 0, 0];
    let planned = sim.plan_siege(0, command::BUILD_OUTWORK, operands);
    let done = sim.command(0, command::BUILD_OUTWORK, squad, pack_tile(tile), 0, 0);
    assert_eq!(done, planned, "the preview tells the truth");
    done
}

fn beside((x, y): Tile) -> Tile {
    (x - 1, y + 2)
}

/// Finished, with nobody on it yet.
fn built() -> (Sim, i32, Tile) {
    let (mut sim, id, tile) = open();
    assert_eq!(order(&mut sim, id, beside(tile)), Reason::Ok);
    run(&mut sim, BUILDING);
    assert!(sim.walls.pieces.iter().all(|piece| piece.is_up));
    (sim, id, beside(tile))
}

#[test]
fn a_squad_builds_four_pieces_with_one_order() {
    let (mut sim, id, tile) = open();
    assert_eq!(order(&mut sim, id, beside(tile)), Reason::Ok);
    assert_eq!(sim.players[0].goods[WOOD], 170);
    assert_eq!(sim.players[0].goods[STONE], 80);
    assert_eq!(sim.walls.pieces.len(), 4);
    run(&mut sim, BUILDING - 1);
    assert!(sim.walls.pieces.iter().all(|piece| !piece.is_up));
    run(&mut sim, 1);
    let parts = sim.walls.pieces.iter();
    assert_eq!(
        parts
            .filter(|p| p.is_up && p.part == WallPart::Wall)
            .count(),
        4
    );
    assert_eq!(problem(&sim), None);
}

#[test]
fn nobody_builds_while_the_squad_is_away() {
    let (mut sim, id, tile) = open();
    order(&mut sim, id, beside(tile));
    run(&mut sim, 50);
    go(&mut sim, 0, id, at(tile.0 - 14, tile.1));
    run(&mut sim, 400);
    assert!(sim.walls.pieces.iter().all(|piece| !piece.is_up));
    go(&mut sim, 0, id, at(tile.0, tile.1));
    run(&mut sim, 500);
    assert!(sim.walls.pieces.iter().all(|piece| piece.is_up));
}

#[test]
fn it_is_refused_where_it_must_not_stand() {
    let (mut sim, id, tile) = open();
    let near = beside(tile);
    assert_eq!(
        order(&mut sim, id, (near.0, near.1 + 7)),
        Reason::TooFarAway
    );
    assert_eq!(order(&mut sim, id, (-3, 5)), Reason::OutsideMap);
    let riders = sim.spawn_squad(0, Troop::MountedKnight, at(tile.0 + 9, tile.1));
    assert_eq!(
        order(&mut sim, riders, beside((tile.0 + 9, tile.1))),
        Reason::UnknownTarget
    );
    let foe = sim.spawn_squad(1, Troop::Spearman, at(tile.0, tile.1 + 11));
    assert_eq!(order(&mut sim, id, near), Reason::EnemyNear);
    sim.soldiers.retain(|man| man.squad != foe);
    sim.squads.retain(|squad| squad.id != foe);
    sim.players[0].goods[STONE] = 119;
    assert_eq!(order(&mut sim, id, near), Reason::NotEnoughGoods);
    sim.players[0].goods[STONE] = 400;
    // Thirteen tiles from a market is too near, fifteen is not.
    sim.map.markets = vec![(near.0 + 1, near.1 - 13)];
    assert_eq!(order(&mut sim, id, near), Reason::TooNearMarket);
    sim.map.markets = vec![(near.0 + 1, near.1 - 15)];
    sim.put_piece(0, near.0, near.1, WallPart::Palisade);
    assert_eq!(order(&mut sim, id, near), Reason::Blocked);
    assert_eq!(order(&mut sim, id, (near.0, near.1 + 1)), Reason::Ok);
    assert_eq!(order(&mut sim, id, (near.0 + 3, near.1)), Reason::OnlyOne);
    // Torn down as a whole it gives everything back, and there may be another.
    let piece = sim.walls.pieces.last().expect("a piece").id;
    let stone = sim.players[0].goods[STONE];
    assert_eq!(
        sim.command(0, command::DEMOLISH, piece, 0, 0, 0),
        Reason::Ok
    );
    assert_eq!(sim.players[0].goods[STONE], stone + 120);
    assert_eq!(sim.walls.pieces.len(), 1, "only the palisade is left");
    assert_eq!(order(&mut sim, id, (near.0 + 3, near.1)), Reason::Ok);
}

#[test]
fn twenty_tiles_from_the_hostile_castle() {
    let (mut sim, _, _) = open();
    let [own, foe] = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let (x, y) = foe.towards(own, 20 * UNIT).tile();
    let id = sim.spawn_squad(0, Troop::Spearman, at(x, y));
    let (mut near, mut far) = (0, 0);
    for dx in -3..=3 {
        for dy in -3..=3 {
            let middle = Point::new((x + dx + 1) * UNIT, (y + dy + 1) * UNIT);
            let operands = [id, pack_tile((x + dx, y + dy)), 0, 0];
            match sim.plan_siege(0, command::BUILD_OUTWORK, operands) {
                Reason::TooNearFoe => {
                    near += 1;
                    assert!(middle.within(foe, 20 * UNIT));
                }
                Reason::Ok => {
                    far += 1;
                    assert!(!middle.within(foe, 20 * UNIT - 1));
                }
                _ => {}
            }
        }
    }
    assert!(near > 0 && far > 0, "{near} {far}");
}

/// The oracle: ten archers find room, and spearmen alone do not get them down.
#[test]
fn archers_hold_it_against_spearmen() {
    let (mut sim, id, (x, y)) = built();
    go(&mut sim, 0, id, at(x, y));
    run(&mut sim, 200);
    let up = |sim: &Sim| {
        men(sim, id)
            .filter(|m| sim.walls.up.contains(&m.id))
            .count()
    };
    assert_eq!(up(&sim), 10);
    let foe = sim.spawn_squad(1, Troop::Spearman, at(x, y + 12));
    let goal = sim.walls.pieces[2].id;
    let done = sim.command(1, command::ATTACK_WALL, foe, goal, 0, 0);
    assert_eq!(done, Reason::Ok);
    run(&mut sim, 1800);
    let left = sim.soldiers.iter().filter(|man| man.owner == 1).count();
    assert!(men(&sim, id).count() >= 8, "the archers hold it");
    assert!(left < 6 || sim.squad(foe).is_none_or(|s| s.flees), "{left}");
    // Sixteen find room: a squad of twelve and then four more do not get a second place.
    let (mut sim, id, (x, y)) = built();
    let more = sim.spawn_squad(0, Troop::Spearman, at(x + 5, y + 1));
    go(&mut sim, 0, id, at(x, y));
    let to = at(x, y);
    let done = sim.command(0, command::MOVE, more, to.x, to.y, 0);
    assert_eq!(done, Reason::NoRoomOnWall);
}

#[test]
fn it_is_mended_hoarded_and_stormed_like_any_wall() {
    let (mut sim, _, _) = built();
    sim.players[0].goods = [500; 5];
    let pieces: Vec<i32> = sim.walls.pieces.iter().map(|piece| piece.id).collect();
    let done = sim.command(0, command::BUILD_HOARDING, pieces[0], 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    let bastions = &sim.research.as_ref().expect("research").bastions;
    assert_eq!(bastions.hoardings.len(), 4);
    sim.hurt_wall(pieces[1], 1000);
    run(&mut sim, 101);
    assert_eq!(sim.piece(pieces[1]).expect("a piece").hp, 1440);
    // What is left of it gives half of its share.
    sim.hurt_wall(pieces[1], 5000);
    let before = sim.players[0].goods;
    let done = sim.command(0, command::DEMOLISH, pieces[0], 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    let back = sim.players[0].goods[STONE] - before[STONE];
    assert_eq!(back, 120 * 3 / 4 / 2);
    assert!(sim.walls.pieces.is_empty());
    assert!(
        sim.research
            .as_ref()
            .is_some_and(|r| r.bastions.outworks.is_empty())
    );
}

#[test]
fn coins_for_missing_stone_come_back_as_coins() {
    let (mut sim, id, tile) = open();
    grant(
        &mut sim,
        0,
        &[
            Advance::MarketOrder,
            Advance::Staple,
            Advance::TollRight,
            Advance::Exchange,
        ],
    );
    sim.command(0, command::EXCHANGE, 1, 0, 0, 0);
    sim.players[0].goods = [30, 50, 0, 0, 900];
    assert_eq!(order(&mut sim, id, beside(tile)), Reason::Ok);
    assert!(sim.players[0].goods[4] < 900);
    assert_eq!(problem(&sim), None);
    let piece = sim.walls.pieces[1].id;
    sim.command(0, command::DEMOLISH, piece, 0, 0, 0);
    assert_eq!(sim.players[0].goods, [30, 50, 0, 0, 900]);
}

/// Somebody stands where the last piece shall close. What stands already gives half of its share,
/// only the open piece gives everything back.
#[test]
fn an_outwork_that_cannot_close_does_not_give_everything_back() {
    let (mut sim, id, tile) = open();
    let (x, y) = beside(tile);
    assert_eq!(order(&mut sim, id, (x, y)), Reason::Ok);
    let man = sim.soldiers.iter().position(|man| man.squad == id);
    let man = man.expect("a man");
    for _ in 0..BUILDING {
        sim.soldiers[man].pos = at(x, y);
        sim.tick();
    }
    let up = sim.walls.pieces.iter().filter(|piece| piece.is_up).count();
    assert_eq!((up, sim.walls.pieces.len()), (3, 4));
    let before = sim.players[0].goods;
    let piece = sim.walls.pieces[0].id;
    let done = sim.command(0, command::DEMOLISH, piece, 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    // 30 stone for each piece, 7.5 wood.
    assert_eq!(sim.players[0].goods[STONE] - before[STONE], 30 + 3 * 30 / 2);
    assert_eq!(sim.players[0].goods[WOOD] - before[WOOD], 7 + 11);
}

/// No outwork reaches a market: whoever stands on it hits nobody who holds the right.
#[test]
fn every_market_stays_open_to_both_sides() {
    let houses = Houses::new(House::Garbenau, House::Sturmhut);
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let lineup = Lineup {
        houses,
        ..Lineup::default()
    };
    let mut sim = Sim::with_research(land, 21, lineup);
    grant(&mut sim, 0, &ART);
    sim.players[0].goods = [900; 5];
    let size = sim.map.size;
    let markets = sim.map.markets.clone();
    assert!(!markets.is_empty());
    let mut allowed = 0;
    for &(mx, my) in &markets {
        for (dx, dy) in [
            (-15, 0),
            (15, 0),
            (0, -15),
            (0, 15),
            (-9, 9),
            (9, -9),
            (-6, 2),
        ] {
            let (x, y) = (mx + dx, my + dy);
            if !(4..size - 4).contains(&x) || !(4..size - 4).contains(&y) {
                continue;
            }
            let id = sim.spawn_squad(0, Troop::Archer, at(x, y));
            for ox in -3..=3 {
                for oy in -3..=3 {
                    let place = pack_tile((x + ox, y + oy));
                    let answer = sim.plan_siege(0, command::BUILD_OUTWORK, [id, place, 0, 0]);
                    if answer == Reason::Ok {
                        allowed += 1;
                        let middle = Point::new((x + ox + 1) * UNIT, (y + oy + 1) * UNIT);
                        let market = at(mx, my);
                        let reach = Troop::Archer.data().range + 3 * UNIT / 2 + UNIT;
                        assert!(!middle.within(market, 14 * UNIT - 1));
                        assert!(!middle.within(market, reach + 3 * UNIT), "in bowshot");
                    }
                }
            }
            sim.soldiers.retain(|man| man.squad != id);
            sim.squads.retain(|squad| squad.id != id);
        }
    }
    assert!(allowed > 0);
}

#[test]
fn only_with_the_art_and_never_without_research() {
    let (mut sim, id, place) = open();
    sim.research.as_mut().expect("research").houses[0].known = 0;
    assert_eq!(order(&mut sim, id, beside(place)), Reason::NotResearched);
    let mut plain = Sim::without_opponent(7);
    let id = plain.spawn_squad(0, Troop::Spearman, at(60, 60));
    assert_eq!(order(&mut plain, id, (61, 62)), Reason::UnknownTarget);
}

#[test]
fn it_is_saved_while_it_is_built_and_forged_ones_are_refused() {
    let (mut sim, (x, y)) = drawn(&ART);
    let id = sim.spawn_squad(0, Troop::Spearman, at(x, y));
    sim.map.markets.clear();
    let mut done = Reason::Blocked;
    for dx in -4..=4 {
        if done != Reason::Ok {
            done = order(&mut sim, id, (x + dx, y + 2));
        }
    }
    assert_eq!(done, Reason::Ok);
    run(&mut sim, 95);
    let save = sim.save();
    let mut loaded = Sim::load(&save).expect("sound");
    for _ in 0..30 {
        run(&mut sim, 10);
        run(&mut loaded, 10);
        assert_eq!(loaded.save(), sim.save());
    }
    assert!(sim.walls.pieces.iter().all(|piece| piece.is_up));
    // Mark, no hoardings, one outwork: then id, owner and line.
    type Change<'a> = &'a dyn Fn(&mut [i32]);
    let changes: [Change; 5] = [
        &|one| one[0] = 0,
        &|one| one[0] = one[2],
        &|one| one[1] = 1,
        &|one| one[1] = 7,
        &|one| one[2] += 1,
    ];
    for (at, change) in changes.into_iter().enumerate() {
        let bad = forged(&save, 2, |words| {
            let start = words.windows(3).position(|w| w == [-7, 0, 1]);
            change(&mut words[start.expect("the block") + 3..]);
        });
        assert!(Sim::load(&bad).is_err(), "change {at}");
    }
}
