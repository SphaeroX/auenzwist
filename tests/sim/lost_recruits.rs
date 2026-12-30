//! Whatever stands before the door of a barracks, everybody who was called to arms comes out.

mod common;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Kind, LineKind, Reason, Troop, command};
use common::{meadow, quiet, run};

#[test]
fn recruits_get_past_every_building_before_the_door() {
    let train = Troop::Spearman.data();
    for before in [Kind::House, Kind::GrainField, Kind::Green, Kind::Castle] {
        let mut sim = quiet(7);
        let (x, y) = meadow(&sim).tile();
        let barracks = sim.add_building(0, Kind::Barracks, x, y, 0, true);
        let front = y + Kind::Barracks.data().size;
        sim.add_building(0, before, x, front, 0, true);
        sim.players[0].goods = [1_000; 5];
        sim.players[0].residents = 100;
        for _ in 0..2 {
            let answer = sim.command(0, command::TRAIN, barracks, Troop::Spearman.id(), 0, 0);
            assert_eq!(answer, Reason::Ok);
        }
        run(&mut sim, 2 * train.train_ticks + 5);
        let men_of = |id: i32| sim.soldiers.iter().filter(|man| man.squad == id).count();
        let men: Vec<usize> = sim.squads.iter().map(|squad| men_of(squad.id)).collect();
        assert_eq!(men, [train.figures as usize; 2], "{before:?}");
        // Close enough to the barracks to be found again.
        let door = sim.building(barracks).expect("barracks").center();
        for man in &sim.soldiers {
            assert!(man.pos.within(door, 9 * 1024), "{before:?}: {:?}", man.pos);
        }
    }
}

/// A closed palisade leaves a single tile before the door. Only a few men found room there: the
/// rest was lost, and the next squads came out without a single man.
#[test]
fn nobody_is_lost_in_a_yard_that_is_too_small() {
    let train = Troop::Spearman.data();
    let mut sim = walls::level(128);
    sim.players[0].residents = 200;
    let (x, y) = sim.find_place(0, Kind::Barracks).expect("place");
    let barracks = sim.add_building(0, Kind::Barracks, x, y, 0, true);
    let (west, north, east, south) = (x - 1, y - 1, x + 3, y + 3);
    let door = (x + 1, south);
    // Every player can build like this.
    for (from, to) in [
        ((west, north), (east, north)),
        ((west, north), (west, south)),
        ((east, north), (east, south)),
        ((west, south), (door.0 - 1, south)),
        ((door.0 + 1, south), (east, south)),
        ((door.0 - 1, south + 1), (door.0 + 1, south + 1)),
    ] {
        let answer = walls::drag(&mut sim, 0, LineKind::Palisade, from, to);
        assert_eq!(answer, Reason::Ok);
    }
    while sim.walls.pieces.iter().any(|piece| !piece.is_up) {
        sim.tick();
        assert!(sim.tick < 10_000, "the palisade is not finished");
    }
    for _ in 0..4 {
        sim.players[0].goods = [1_000; 5];
        let answer = sim.command(0, command::TRAIN, barracks, Troop::Spearman.id(), 0, 0);
        assert_eq!(answer, Reason::Ok);
        run(&mut sim, train.train_ticks + 5);
    }
    let men_of = |id: i32| sim.soldiers.iter().filter(|man| man.squad == id).count();
    let men: Vec<usize> = sim.squads.iter().map(|squad| men_of(squad.id)).collect();
    assert_eq!(men, [train.figures as usize; 4]);
    // All of a squad on the same side of the palisade, else it could follow no order.
    for squad in &sim.squads {
        let men = sim.soldiers.iter().filter(|man| man.squad == squad.id);
        let inside = men.filter(|man| man.pos.tile() == door).count();
        assert!([0, train.figures as usize].contains(&inside), "{inside}");
    }
}
