//! The masons' lodge: walls are mended without sappers, slowly, and only in peace and with
//! enough material. `docs/research/Task_18-research.md`, section 5.2, F1.

#[path = "common/field_with_research.rs"]
mod common;
#[path = "common/stronghold.rs"]
mod stronghold;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{EventKind, Kind, Reason, Troop};
use auenzwist_sim::math::UNIT;
use auenzwist_sim::walls::WallPart;
use common::{at, problem, run};
use stronghold::{MASONS, drawn, field, hp, hurt};

const STONE: usize = 1;

fn wall(sim: &mut Sim, x: i32) -> i32 {
    sim.put_piece(0, x, 40, WallPart::Wall)
}

#[test]
fn a_wall_is_whole_after_forty_steps_for_forty_stone() {
    let mut sim = field(&MASONS);
    let id = wall(&mut sim, 60);
    hurt(&mut sim, id, 1600);
    let stone = sim.players[0].goods[STONE];
    run(&mut sim, 99);
    assert_eq!(hp(&sim, id), 800, "not before the tenth second");
    run(&mut sim, 1);
    assert_eq!(hp(&sim, id), 840);
    run(&mut sim, 3899);
    assert_eq!(hp(&sim, id), 2360);
    run(&mut sim, 1);
    assert_eq!(hp(&sim, id), 2400);
    let spent = |sim: &Sim| stone - sim.players[0].goods[STONE];
    let brought = sim.players[0].received[STONE];
    assert_eq!(spent(&sim) + brought, 40);
    run(&mut sim, 500);
    let brought = sim.players[0].received[STONE];
    assert_eq!(spent(&sim) + brought, 40, "a whole wall costs nothing");
}

#[test]
fn three_pieces_rise_in_each_step_the_weakest_first() {
    let mut sim = field(&MASONS);
    let ids: Vec<i32> = (0..4).map(|n| wall(&mut sim, 60 + n)).collect();
    for &id in &ids {
        hurt(&mut sim, id, 1000);
    }
    run(&mut sim, 100);
    let risen = |sim: &Sim| ids.iter().map(|&id| hp(sim, id) - 1400).collect::<Vec<_>>();
    assert_eq!(risen(&sim), [40, 40, 40, 0], "the smallest numbers first");
    run(&mut sim, 100);
    assert_eq!(
        risen(&sim),
        [80, 80, 40, 40],
        "then the one that fell behind"
    );
    // The share counts, not the points: half a palisade is worse off than two thirds of a wall.
    let palisade = sim.put_piece(0, 70, 40, WallPart::Palisade);
    hurt(&mut sim, palisade, 300);
    let wood = sim.players[0].goods[0];
    let brought = sim.players[0].received[0];
    run(&mut sim, 100);
    assert_eq!(hp(&sim, palisade), 340);
    let brought = sim.players[0].received[0] - brought;
    assert_eq!(wood + brought - sim.players[0].goods[0], 1, "wood for wood");
}

#[test]
fn masons_rest_before_an_enemy_and_a_nearly_empty_store() {
    let mut sim = field(&MASONS);
    let id = wall(&mut sim, 60);
    hurt(&mut sim, id, 1000);
    let foe = sim.spawn_squad(1, Troop::Spearman, at(60, 48));
    let answer = |sim: &Sim| {
        let words = sim.stronghold_words();
        // Four numbers, no gates, one damaged piece.
        assert_eq!(words[4..7], [0, 1, id]);
        words[7]
    };
    assert_eq!(answer(&sim), Reason::EnemyNear.id());
    let is_near = |sim: &Sim| {
        let mut men = sim.soldiers.iter();
        men.any(|man| man.pos.within(at(60, 40), 14 * UNIT))
    };
    run(&mut sim, 100);
    assert!(is_near(&sim));
    assert_eq!(hp(&sim, id), 1400);
    sim.soldiers.retain(|man| man.squad != foe);
    sim.squads.retain(|squad| squad.id != foe);
    assert_eq!(answer(&sim), Reason::Ok.id());
    run(&mut sim, 100);
    assert_eq!(hp(&sim, id), 1440);
    sim.players[0].goods[STONE] = 20;
    assert_eq!(answer(&sim), Reason::NotEnoughGoods.id());
    sim.events.clear();
    run(&mut sim, 100);
    if sim.players[0].goods[STONE] == 20 {
        assert_eq!(hp(&sim, id), 1440, "twenty stay in the store");
    }
    let mut events = sim.events.iter();
    assert!(events.all(|event| event.kind != EventKind::SappersWait));
}

#[test]
fn only_who_knows_it_and_only_his_own_walls() {
    let mut sim = field(&[]);
    let own = wall(&mut sim, 60);
    hurt(&mut sim, own, 1000);
    run(&mut sim, 300);
    assert_eq!(hp(&sim, own), 1400);
    common::grant(&mut sim, 1, &MASONS);
    run(&mut sim, 300);
    assert_eq!(hp(&sim, own), 1400);
    common::grant(&mut sim, 0, &MASONS);
    let theirs = sim.put_piece(1, 80, 80, WallPart::Wall);
    hurt(&mut sim, theirs, 1000);
    run(&mut sim, 100);
    // Each house mends its own at the same time.
    assert_eq!([hp(&sim, own), hp(&sim, theirs)], [1440; 2]);
}

#[test]
fn a_loaded_match_goes_on_mending_the_same() {
    let (mut sim, (x, y)) = drawn(&MASONS);
    sim.add_building(0, Kind::Scriptorium, x + 3, y + 3, 0, true);
    let id = sim.put_piece(0, x, y, WallPart::Wall);
    hurt(&mut sim, id, 1000);
    run(&mut sim, 250);
    assert_eq!(problem(&sim), None);
    let mut loaded = Sim::load(&sim.save()).expect("sound");
    run(&mut sim, 250);
    run(&mut loaded, 250);
    assert_eq!(hp(&sim, id), 1600);
    assert_eq!(loaded.save(), sim.save());
}
