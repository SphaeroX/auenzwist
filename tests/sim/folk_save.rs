//! Saving, loading and repeating with everything the people of a settlement remember.

mod common;
#[path = "common/script.rs"]
mod script;

use auenzwist_sim::data::{Difficulty, FOOD, Kind};
use auenzwist_sim::folk::{BASE, Cause};
use auenzwist_sim::map::Land;
use auenzwist_sim::{SaveProblem, Sim};
use common::put;

fn on(size: i32) -> Sim {
    let land = Land::new(size, 2).expect("possible land");
    Sim::on(land, 5, Some(Difficulty::Medium))
}

/// Restless, with feasts, wells and three dishes.
fn busy(size: i32) -> Sim {
    let mut sim = on(size);
    for kind in [
        Kind::Fisher,
        Kind::Garden,
        Kind::Dairy,
        Kind::Green,
        Kind::Well,
    ] {
        put(&mut sim, 0, kind);
    }
    script::play(&mut sim, &[0], 2000);
    sim.players[1].residents += 30;
    for _ in 0..1150 {
        sim.players[1].goods[FOOD] = 0;
        script::play(&mut sim, &[0], 1);
    }
    sim
}

#[test]
fn a_loaded_settlement_goes_on_in_the_same_way() {
    for size in [Land::SMALL, Land::LARGE] {
        let mut sim = busy(size);
        assert!(sim.players[0].larder.iter().all(|amount| *amount > 0));
        assert!(sim.players[0].mood_parts[Cause::Feast as usize] > 0);
        assert!(sim.players[1].mood_parts[Cause::Hunger as usize] < 0);
        let save = sim.save();
        let mut again = Sim::load(&save).expect("sound save");
        assert_eq!(again.save(), save);
        assert_eq!(again.folk_words(), sim.folk_words());
        for _ in 0..30 {
            script::play(&mut sim, &[0], 100);
            script::play(&mut again, &[0], 100);
            assert_eq!(again.checksums(), sim.checksums(), "step {}", sim.tick);
        }
    }
}

#[test]
fn every_memory_counts_for_the_checksum() {
    let sim = busy(Land::SMALL);
    let save = sim.save();
    let changed = |change: &dyn Fn(&mut Sim)| {
        let mut other = Sim::load(&save).expect("sound save");
        change(&mut other);
        other.checksum() != sim.checksum()
    };
    assert!(!changed(&|_| {}));
    assert!(changed(&|sim| sim.players[0].larder.swap(0, 2)));
    assert!(changed(&|sim| sim.players[0].mood_parts.swap(1, 2)));
}

#[test]
fn a_state_that_cannot_be_is_refused() {
    let save = busy(Land::SMALL).save();
    let problem = |change: &dyn Fn(&mut Sim)| {
        let mut sim = Sim::load(&save).expect("sound save");
        change(&mut sim);
        Sim::load(&sim.save()).err()
    };
    let refused = Some(SaveProblem::Damaged);
    assert_eq!(problem(&|_| {}), None);
    assert_eq!(problem(&|sim| sim.players[0].mood += 1), refused);
    let far_off = |sim: &mut Sim| {
        let player = &mut sim.players[0];
        player.mood_parts[Cause::Hunger as usize] = i32::MIN;
        player.mood_parts[Cause::Water as usize] = i32::MAX;
        player.mood = BASE;
    };
    assert_eq!(problem(&far_off), refused);
    let bent = |sim: &mut Sim| {
        let player = &mut sim.players[0];
        player.mood_parts[Cause::Tavern as usize] = 9;
        player.mood = BASE + player.mood_parts.iter().sum::<i32>();
    };
    assert_eq!(problem(&bent), refused);
    assert_eq!(problem(&|sim| sim.players[0].larder[0] = -1), refused);
    assert_eq!(
        problem(&|sim| sim.players[0].larder = [i32::MAX; 3]),
        refused
    );
    let castle = |sim: &mut Sim| sim.buildings[0].kind = Kind::House;
    assert_eq!(problem(&castle), refused);
    let second = |sim: &mut Sim| sim.buildings[2].kind = Kind::Castle;
    assert_eq!(problem(&second), refused);
}

#[test]
fn a_replay_gives_the_same_people() {
    let mut sim = on(Land::SMALL);
    // Only what commands can do, so that they alone are enough.
    let town = [
        Kind::Fisher,
        Kind::Garden,
        Kind::House,
        Kind::Woodcutter,
        Kind::Quarry,
        Kind::Dairy,
        Kind::Well,
        Kind::Tavern,
        Kind::Green,
    ];
    while sim.tick < 6000 {
        assert_eq!(sim.winner, None);
        if sim.tick % 40 == 0 {
            let own = sim.buildings.iter().filter(|b| b.owner == 0).count();
            if let Some(&kind) = town.get(own - 1)
                && let Some((x, y)) = sim.find_place(0, kind)
            {
                sim.command(0, 1, kind.id(), x, y, 0);
            }
        }
        sim.tick();
    }
    assert!(sim.players[0].larder[2] > 0, "cheese was made");
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let again = Sim::replay_on(land, 5, Some(Difficulty::Medium), sim.log(), sim.tick);
    assert_eq!(again.checksums(), sim.checksums());
    assert_eq!(again.folk_words(), sim.folk_words());
}
