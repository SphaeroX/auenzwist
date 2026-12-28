//! Saving in the middle of a battle, with arrows in the air and squads on the run.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Troop};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use common::run;

/// More than 400 men of all kinds meet halfway between the castles.
pub fn battle(size: i32, seed: u32) -> Sim {
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(Difficulty::Hard));
    let homes = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let middle = homes[0].towards(homes[1], homes[0].dist(homes[1]) / 2);
    let mut turn = 0;
    while sim.soldiers.len() < 400 {
        let owner = turn % 2;
        let row = (turn / 2 % 6) as i32 - 3;
        let column = (turn / 12) as i32;
        let place = middle.towards(homes[owner], (3 + column * 2) * UNIT);
        let place = Point::new(place.x + row * UNIT, place.y - row * UNIT);
        sim.spawn_squad(owner, Troop::EVERY[turn / 2 % 6], place);
        turn += 1;
    }
    // Every man is one of the residents, as in a real match.
    for player in &mut sim.players {
        player.residents = 260;
    }
    sim
}

/// The word behind a save: is somebody running, does something fly?
fn is_in_the_thick_of_it(sim: &Sim) -> bool {
    sim.projectiles.len() > 5 && sim.squads.iter().any(|squad| squad.flees)
}

#[test]
fn a_battle_goes_on_from_a_save_as_if_nothing_had_happened() {
    let mut saves = 0;
    for seed in [3, 4, 5] {
        let mut sim = battle(Land::SMALL, seed);
        while sim.tick < 1_200 && saves < 6 {
            run(&mut sim, 7);
            if !is_in_the_thick_of_it(&sim) {
                continue;
            }
            saves += 1;
            let words = sim.save();
            let mut loaded = Sim::load(&words).expect("a good save");
            assert_eq!(loaded.save(), words);
            assert_eq!(loaded.war_words(), sim.war_words());
            for _ in 0..150 {
                run(&mut sim, 1);
                run(&mut loaded, 1);
                assert_eq!(loaded.checksums().words(), sim.checksums().words());
            }
        }
    }
    assert!(saves >= 3, "only {saves} saves in the thick of it");
}

#[test]
fn the_same_battle_twice_is_the_same_battle() {
    let play = || {
        let mut sim = battle(Land::SMALL, 11);
        assert!(sim.soldiers.len() >= 400);
        let sums: Vec<u32> = (0..600)
            .map(|_| {
                run(&mut sim, 1);
                sim.checksum()
            })
            .collect();
        (sums, sim.soldiers.len())
    };
    let first = play();
    assert_eq!(first, play());
    assert!(first.1 < 350, "nobody fought");
}

/// Four words more per squad, none more per man.
#[test]
fn a_flight_belongs_to_the_checksum() {
    let mut sim = battle(Land::SMALL, 11);
    let before = sim.checksum();
    sim.squads[0].flees = true;
    assert_ne!(sim.checksum(), before);
}
