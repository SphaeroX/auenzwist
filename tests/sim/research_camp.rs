//! Field camp: a second place to fall back on, far from the own castle.
//! `docs/research/Task_18-research.md`, section 5.3, K4.

#[path = "common/field_with_research.rs"]
mod common;

use auenzwist_sim::data::{COINS, EventKind, Kind, Order, Reason, SECOND, Troop, WOOD, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use auenzwist_sim::{Sim, pack_tile};
use common::{at, go, grant, grass, men, problem, refresh, run};

const ART: [Advance; 4] = [
    Advance::Smithcraft,
    Advance::MarchOrder,
    Advance::SpearWall,
    Advance::FieldCamp,
];
const BUILDING: i32 = 20 * SECOND;

fn castle(sim: &Sim, player: usize) -> Point {
    sim.castle(player).expect("castle").center()
}

/// Grass, a squad of player 0 halfway between the castles, and the tile it stands on.
fn field() -> (Sim, i32, (i32, i32)) {
    let mut sim = grass(3);
    grant(&mut sim, 0, &ART);
    sim.players[0].goods = [100, 0, 0, 100, 0];
    let (own, foe) = (castle(&sim, 0), castle(&sim, 1));
    let (x, y) = own.towards(foe, own.dist(foe) / 2).tile();
    let id = sim.spawn_squad(0, Troop::Spearman, at(x, y));
    (sim, id, (x, y))
}

fn pitch(sim: &mut Sim, squad: i32, tile: (i32, i32)) -> Reason {
    let preview = sim.plan_siege(0, command::BUILD_CAMP, [squad, pack_tile(tile), 0, 0]);
    let before = sim.save();
    assert_eq!(
        sim.plan_siege(0, command::BUILD_CAMP, [squad, pack_tile(tile), 0, 0]),
        preview
    );
    assert_eq!(sim.save(), before, "a preview changes nothing");
    let done = sim.command(0, command::BUILD_CAMP, squad, pack_tile(tile), 0, 0);
    assert_eq!(done, preview, "the preview tells the truth");
    done
}

/// Three tiles beside the squad, so that nobody stands on the plot.
fn beside((x, y): (i32, i32)) -> (i32, i32) {
    (x - 1, y + 2)
}

fn camp(sim: &Sim) -> Option<&auenzwist_sim::Building> {
    sim.buildings
        .iter()
        .find(|building| building.kind == Kind::Camp)
}

/// With a finished camp beside the squad.
fn camped() -> (Sim, i32, (i32, i32)) {
    let (mut sim, id, tile) = field();
    let (x, y) = beside(tile);
    sim.add_building(0, Kind::Camp, x, y, 0, true);
    (sim, id, tile)
}

#[test]
fn a_squad_builds_it_in_twenty_seconds_for_forty_wood() {
    let (mut sim, id, tile) = field();
    assert_eq!(pitch(&mut sim, id, beside(tile)), Reason::Ok);
    assert_eq!(sim.players[0].goods[WOOD], 60);
    assert_eq!(
        camp(&sim).map(|camp| (camp.hp, camp.is_finished())),
        Some((40, false))
    );
    run(&mut sim, BUILDING - 1);
    assert!(!camp(&sim).expect("camp").is_finished());
    run(&mut sim, 1);
    let done = camp(&sim).expect("camp");
    assert_eq!((done.hp, done.is_finished(), done.owner), (400, true, 0));
    let news = sim
        .events
        .iter()
        .filter(|event| event.kind == EventKind::BuildingFinished);
    assert_eq!(news.count(), 1);
    assert!(
        sim.workers
            .iter()
            .all(|man| man.building != camp(&sim).expect("camp").id)
    );
    assert_eq!(problem(&sim), None);
}

#[test]
fn nobody_builds_while_the_squad_is_away() {
    let (mut sim, id, tile) = field();
    pitch(&mut sim, id, beside(tile));
    run(&mut sim, 50);
    let begun = camp(&sim).expect("camp").built;
    assert!(begun > 0);
    go(&mut sim, 0, id, at(tile.0 - 12, tile.1));
    run(&mut sim, 200);
    let left = camp(&sim).expect("camp").built;
    run(&mut sim, 50);
    assert_eq!(camp(&sim).expect("camp").built, left);
    go(&mut sim, 0, id, at(tile.0, tile.1));
    run(&mut sim, 400);
    assert!(camp(&sim).expect("camp").is_finished());
}

#[test]
fn it_is_refused_where_it_must_not_stand() {
    let (mut sim, id, tile) = field();
    let near = beside(tile);
    assert_eq!(
        pitch(&mut sim, id, (near.0, near.1 + 6)),
        Reason::TooFarAway
    );
    assert_eq!(pitch(&mut sim, id, tile), Reason::Blocked);
    assert_eq!(pitch(&mut sim, id, (-3, 5)), Reason::OutsideMap);
    let riders = sim.spawn_squad(0, Troop::MountedKnight, at(tile.0 + 8, tile.1));
    let answer = pitch(&mut sim, riders, beside((tile.0 + 8, tile.1)));
    assert_eq!(answer, Reason::UnknownTarget);

    let foe = sim.spawn_squad(1, Troop::Spearman, at(tile.0, tile.1 + 11));
    assert_eq!(pitch(&mut sim, id, near), Reason::EnemyNear);
    sim.soldiers.retain(|man| man.squad != foe);
    sim.squads.retain(|squad| squad.id != foe);
    sim.players[0].goods[WOOD] = 39;
    assert_eq!(pitch(&mut sim, id, near), Reason::NotEnoughGoods);
    sim.players[0].goods[WOOD] = 100;
    assert_eq!(pitch(&mut sim, id, near), Reason::Ok);
    assert_eq!(pitch(&mut sim, id, (near.0, near.1 - 5)), Reason::OnlyOne);
    assert_eq!(sim.players[0].goods[WOOD], 60);

    // Eighteen tiles from the hostile castle.
    let (mut sim, _, _) = field();
    let gate = castle(&sim, 1).towards(castle(&sim, 0), 18 * UNIT).tile();
    let id = sim.spawn_squad(0, Troop::Spearman, at(gate.0, gate.1));
    let (own, foe) = (castle(&sim, 0), castle(&sim, 1));
    let answers = (-3..=3).flat_map(|dy| (-3..=3).map(move |dx| (dx, dy)));
    let (mut near, mut far) = (0, 0);
    for (dx, dy) in answers.collect::<Vec<_>>() {
        let tile = (gate.0 + dx, gate.1 + dy);
        let middle = Point::new((tile.0 + 1) * UNIT, (tile.1 + 1) * UNIT);
        let operands = [id, pack_tile(tile), 0, 0];
        match sim.plan_siege(0, command::BUILD_CAMP, operands) {
            Reason::TooNearFoe => {
                near += 1;
                assert!(middle.within(foe, 18 * UNIT));
            }
            Reason::Ok => {
                far += 1;
                assert!(!middle.within(foe, 18 * UNIT - 1));
            }
            _ => {}
        }
    }
    assert!(near > 0 && far > 0 && own != foe);
}

#[test]
fn only_the_order_of_a_squad_that_knows_how_builds_it() {
    let (mut sim, id, tile) = field();
    let (x, y) = beside(tile);
    let build = |sim: &mut Sim| sim.command(0, command::BUILD, Kind::Camp.id(), x, y, 0);
    assert_eq!(build(&mut sim), Reason::UnknownTarget);
    sim.research.as_mut().expect("research").houses[0].known = 0;
    let place = pack_tile((x, y));
    let done = sim.command(0, command::BUILD_CAMP, id, place, 0, 0);
    assert_eq!(done, Reason::NotResearched);
}

/// The oracle: the squad goes to the camp and recovers there as at the castle.
#[test]
fn a_squad_falls_back_to_it_and_recovers_as_at_the_castle() {
    let gains = [true, false].map(|has_camp| {
        let (mut sim, id, tile) = if has_camp { camped() } else { field() };
        if !has_camp {
            // The same wounds at the castle.
            let home = castle(&sim, 0);
            sim.soldiers.clear();
            sim.squads.clear();
            let (x, y) = home.tile();
            sim.spawn_squad(0, Troop::Spearman, at(x, y + 7));
        } else {
            go(&mut sim, 0, id, at(tile.0 + 12, tile.1));
            run(&mut sim, 200);
            assert_eq!(sim.command(0, command::RETREAT, id, 0, 0, 0), Reason::Ok);
            run(&mut sim, 200);
        }
        let squad = sim.squads[0].id;
        for man in &mut sim.soldiers {
            man.hp = 10;
        }
        sim.squads[0].morale = 30;
        run(&mut sim, 100);
        let hp: i32 = men(&sim, squad).map(|man| man.hp).sum();
        if has_camp {
            let (x, y) = beside(tile);
            let middle = Point::new((x + 1) * UNIT, (y + 1) * UNIT);
            assert!(sim.squads[0].anchor.within(middle, 4 * UNIT));
        }
        (hp, sim.squads[0].morale)
    });
    assert_eq!(gains[0], gains[1]);
    assert_eq!(gains[0], (12 * 20, 50));
}

/// A squad that has lost its nerve, twelve tiles beside the camp.
fn flight(sim: &mut Sim, id: i32, tile: (i32, i32)) {
    go(sim, 0, id, at(tile.0 + 12, tile.1));
    run(sim, 250);
    // One falls, the others run.
    sim.squads[0].morale = 0;
    sim.soldiers[0].hp = 0;
    let (x, y) = beside(tile);
    let middle = Point::new((x + 1) * UNIT, (y + 1) * UNIT);
    run(sim, 1);
    assert!(sim.squads[0].flees && sim.squads[0].order == Order::Retreat);
    assert!(sim.squads[0].target.within(middle, 6 * UNIT), "to the camp");
}

#[test]
fn a_flight_ends_there() {
    let (mut sim, id, tile) = camped();
    flight(&mut sim, id, tile);
    run(&mut sim, 150);
    assert!(sim.squads[0].flees, "still without courage");
    run(&mut sim, 300);
    let squad = &sim.squads[0];
    assert!(!squad.flees && squad.id == id);
    assert!(!squad.anchor.within(castle(&sim, 0), 15 * UNIT));
}

#[test]
fn when_it_falls_the_flight_goes_on_to_the_castle() {
    for how in [0, 1, 2] {
        let (mut sim, id, tile) = camped();
        flight(&mut sim, id, tile);
        run(&mut sim, 20);
        let site = camp(&sim).expect("camp").id;
        match how {
            0 => {
                sim.buildings
                    .iter_mut()
                    .find(|b| b.id == site)
                    .expect("camp")
                    .hp = 0
            }
            1 => {
                let done = sim.command(0, command::DEMOLISH, site, 0, 0, 0);
                assert_eq!(done, Reason::Ok);
            }
            _ => {
                // Enemies before the tents, on the other side.
                sim.spawn_squad(1, Troop::ShieldBearer, at(tile.0 - 5, tile.1 + 3));
            }
        }
        run(&mut sim, 2);
        let home = castle(&sim, 0);
        assert!(sim.squads.iter().any(|s| s.id == id), "{how}");
        let squad = sim.squad(id).expect("squad");
        assert!(
            squad.target.within(home, 11 * UNIT),
            "{how}: {:?}",
            squad.target
        );
        // Nobody is lost on the longer way.
        if how < 2 {
            for _ in 0..1500 {
                sim.players[0].goods[3] = 100;
                sim.tick();
            }
            let squad = sim.squad(id).expect("nobody left the field");
            assert!(
                squad.anchor.within(home, 12 * UNIT) && !squad.flees,
                "{how}"
            );
        }
    }
}

#[test]
fn a_threatened_camp_is_no_refuge() {
    for (count, goes) in [(3, true), (4, false)] {
        let (mut sim, id, tile) = camped();
        go(&mut sim, 0, id, at(tile.0 + 14, tile.1));
        run(&mut sim, 250);
        let foe = sim.spawn_squad(1, Troop::Sapper, at(tile.0 - 5, tile.1 + 3));
        let mut left = count;
        sim.soldiers.retain(|man| {
            let stays = man.squad != foe || left > 0;
            left -= i32::from(man.squad == foe);
            stays
        });
        sim.command(0, command::RETREAT, id, 0, 0, 0);
        let squad = sim.squad(id).expect("squad");
        let to_camp = squad.target.within(at(tile.0, tile.1 + 2), 6 * UNIT);
        assert_eq!(to_camp, goes, "{count}");
    }
}

#[test]
fn a_nearer_castle_is_the_better_refuge() {
    let (mut sim, _, _) = camped();
    let home = castle(&sim, 0);
    let (x, y) = home.tile();
    let id = sim.spawn_squad(0, Troop::Spearman, at(x, y + 12));
    sim.command(0, command::RETREAT, id, 0, 0, 0);
    assert!(sim.squad(id).expect("squad").target.within(home, 8 * UNIT));
}

#[test]
fn it_is_neither_a_castle_nor_a_home() {
    let (mut sim, id, tile) = camped();
    sim.players[0].goods = [500; 5];
    // No fresh men and no buildings around it.
    sim.soldiers.truncate(8);
    assert_eq!(
        sim.command(0, command::REFILL, id, 0, 0, 0),
        Reason::NotNearHome
    );
    assert_eq!(
        sim.command(0, command::DISMISS, id, 0, 0, 0),
        Reason::NotNearCastle
    );
    let house = sim.can_place(0, Kind::House.id(), tile.0 + 4, tile.1 + 4, 0);
    assert_eq!(house, Reason::TooFarFromCastle);
    // Enemies before it keep nobody from moving into the town.
    let before = sim.movement(0);
    sim.spawn_squad(1, Troop::Spearman, at(tile.0 - 5, tile.1 + 3));
    assert_eq!(sim.movement(0), before);
    assert_eq!(sim.missing_workers(0), 0);
}

#[test]
fn it_can_be_torn_down_and_pitched_again() {
    let (mut sim, id, tile) = field();
    pitch(&mut sim, id, beside(tile));
    run(&mut sim, 100);
    let site = camp(&sim).expect("camp").id;
    assert_eq!(sim.command(0, command::DEMOLISH, site, 0, 0, 0), Reason::Ok);
    assert_eq!(sim.players[0].goods[WOOD], 100, "nothing is lost of a site");
    assert_eq!(pitch(&mut sim, id, beside(tile)), Reason::Ok);
}

#[test]
fn the_exchange_pays_for_missing_wood() {
    let (mut sim, id, tile) = field();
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
    sim.players[0].goods = [10, 0, 0, 100, 500];
    assert_eq!(sim.command(0, command::EXCHANGE, 1, 0, 0, 0), Reason::Ok);
    assert_eq!(pitch(&mut sim, id, beside(tile)), Reason::Ok);
    assert_eq!(sim.players[0].goods[WOOD], 0);
    assert!(sim.players[0].goods[COINS] < 500);
}

#[test]
fn saves_keep_it_and_refuse_what_no_order_leads_to() {
    let (mut sim, id, tile) = field();
    pitch(&mut sim, id, beside(tile));
    run(&mut sim, 60);
    let other = Sim::load(&sim.save()).expect("sound save");
    assert_eq!(other.save(), sim.save());

    sim.research.as_mut().expect("research").houses[0].known = 0;
    assert!(problem(&sim).is_some(), "nobody knows how");
    grant(&mut sim, 0, &ART);
    assert_eq!(problem(&sim), None);
    sim.add_building(0, Kind::Camp, 10, 10, 0, true);
    assert!(problem(&sim).is_some(), "two of them");
    refresh(&mut sim);
}
