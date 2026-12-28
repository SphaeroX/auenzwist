//! The computer looks at the army of the other side and sends for those who beat it.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, MINUTE, Troop};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use std::collections::BTreeMap;

/// 30 minutes against somebody whose army stands at home and never gets smaller. The squads of
/// the computer go home after four minutes, so that it has to send for new ones again and again.
/// Returns how many squads of each kind the computer has sent for, and its buildings.
fn play(difficulty: Difficulty, land: Land, army: &[Troop]) -> (BTreeMap<Troop, usize>, Vec<Kind>) {
    play_on(2003, difficulty, land, army)
}

fn play_on(
    seed: u32,
    difficulty: Difficulty,
    land: Land,
    army: &[Troop],
) -> (BTreeMap<Troop, usize>, Vec<Kind>) {
    let mut sim = Sim::on(land, seed, Some(difficulty));
    let home = sim.castle(0).expect("castle").center();
    for (at, &kind) in army.iter().enumerate() {
        let way = at as i32 * 2 - army.len() as i32;
        sim.spawn_squad(0, kind, Point::new(home.x + way * UNIT, home.y + 7 * UNIT));
    }
    let mut seen: BTreeMap<i32, (Troop, i32)> = BTreeMap::new();
    let mut kinds = Vec::new();
    while sim.tick < 30 * MINUTE {
        for building in sim.buildings.iter_mut().filter(|b| b.owner == 0) {
            building.hp = building.kind.data().hp;
        }
        for man in sim.soldiers.iter_mut().filter(|man| man.owner == 0) {
            man.hp = man.kind.data().hp;
        }
        sim.tick();
        sim.events.clear();
        let own = sim.squads.iter().filter(|squad| squad.owner == 1);
        for squad in own {
            seen.entry(squad.id).or_insert((squad.kind, sim.tick));
        }
        let is_old = |id: i32| {
            seen.get(&id)
                .is_some_and(|(_, since)| sim.tick - since > 4 * MINUTE)
        };
        sim.squads.retain(|squad| !is_old(squad.id));
        sim.soldiers.retain(|man| !is_old(man.squad));
        for building in sim.buildings.iter().filter(|b| b.owner == 1) {
            if !kinds.contains(&building.kind) {
                kinds.push(building.kind);
            }
        }
    }
    let mut count = BTreeMap::new();
    for (kind, _) in seen.into_values() {
        *count.entry(kind).or_insert(0) += 1;
    }
    (count, kinds)
}

fn small() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

#[test]
fn it_answers_the_army_it_sees() {
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        for (hostile, answer) in [
            (Troop::Spearman, Troop::ShieldBearer),
            (Troop::Archer, Troop::MountedKnight),
        ] {
            let (squads, buildings) = play(difficulty, small(), &[hostile; 4]);
            let found = squads.get(&answer).copied().unwrap_or(0);
            assert!(found > 0, "{difficulty:?} against {hostile:?}: {squads:?}");
            assert!(buildings.contains(&Kind::Smithy));
        }
    }
}

/// Short of men all the time, it still gets round to the smithy instead of hoarding its iron.
#[test]
fn it_finds_the_means_for_its_answer() {
    for seed in [2002, 2005, 2006, 2007] {
        let (squads, _) = play_on(seed, Difficulty::Hard, small(), &[Troop::Archer; 4]);
        assert!(
            squads.contains_key(&Troop::MountedKnight),
            "{seed}: {squads:?}"
        );
    }
}

/// Without a reason nobody builds a smithy that only costs people.
#[test]
fn it_builds_no_smithy_for_nothing() {
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        // Riders are answered with spears, those need nothing.
        let (squads, buildings) = play(difficulty, small(), &[Troop::MountedKnight; 4]);
        assert!(!buildings.contains(&Kind::Smithy), "{difficulty:?}");
        assert!(squads.contains_key(&Troop::Spearman));
    }
}

#[test]
fn the_easy_one_stays_with_what_beginners_know() {
    let (squads, buildings) = play(Difficulty::Easy, small(), &[Troop::Spearman; 4]);
    assert!(
        squads.keys().all(|kind| Troop::ALL.contains(kind)),
        "{squads:?}"
    );
    assert!(!buildings.contains(&Kind::Smithy));
}

#[test]
fn it_answers_on_the_first_land_as_well() {
    let (squads, _) = play(Difficulty::Hard, Land::FIRST, &[Troop::Spearman; 4]);
    assert!(squads.contains_key(&Troop::ShieldBearer), "{squads:?}");
}

/// Its formations must be possible, or it would only send refused orders.
#[test]
fn nobody_ever_stands_in_an_impossible_formation() {
    let mut sim = Sim::on(small(), 5, Some(Difficulty::Hard));
    let homes = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    for (at, &kind) in Troop::EVERY.iter().enumerate() {
        for owner in [0, 1] {
            let place = homes[1].towards(homes[0], (8 + owner as i32 * 5) * UNIT);
            let place = Point::new(place.x + (at as i32 - 3) * 2 * UNIT, place.y);
            sim.spawn_squad(owner, kind, place);
        }
    }
    let mut changed = false;
    for _ in 0..1_500 {
        sim.tick();
        for squad in &sim.squads {
            let data = squad.kind.data();
            assert!(data.formations.contains(&squad.formation), "{squad:?}");
            changed |= squad.formation.id() != 0;
        }
    }
    assert!(changed, "nobody chose a formation");
}
