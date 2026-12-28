//! Whatever stands before the door of a barracks, everybody who was called to arms comes out.

mod common;

use auenzwist_sim::data::{Kind, Reason, Troop, command};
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
