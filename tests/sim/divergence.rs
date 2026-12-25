//! Two matches that drift apart are found with step, part and place.

mod common;
#[path = "common/script.rs"]
mod script;

use auenzwist_sim::data::{Difficulty, command};
use auenzwist_sim::{Part, Sim, differences};
use common::run;

/// A match in which every part has something in it.
fn busy() -> Sim {
    let mut sim = Sim::new(21, Difficulty::Hard);
    while sim.projectiles.is_empty() || sim.workers.is_empty() || sim.squads.len() < 2 {
        script::play(&mut sim, &[0], 1);
        assert!(sim.tick < 12_000 && sim.winner.is_none(), "nobody shot");
    }
    sim
}

type Change = fn(&mut Sim);

#[test]
fn one_changed_field_changes_exactly_its_part() {
    let words = busy().save();
    let original = Sim::load(&words).expect("loads");
    let changes: [(Part, Change); 14] = [
        (Part::Core, |sim| sim.tick += 1),
        (Part::Core, |sim| sim.winner = Some(0)),
        (Part::Players, |sim| sim.players[1].goods[4] += 1),
        (Part::Players, |sim| sim.players[0].mood -= 1),
        (Part::Buildings, |sim| sim.buildings[2].hp -= 1),
        (Part::Buildings, |sim| {
            let building = &mut sim.buildings[0];
            building.priority = !building.priority;
        }),
        (Part::Workers, |sim| sim.workers[0].pos.x += 1),
        (Part::Workers, |sim| {
            sim.workers.pop();
        }),
        (Part::Squads, |sim| sim.squads[1].morale -= 1),
        (Part::Squads, |sim| sim.soldiers[3].hp -= 1),
        (Part::Squads, |sim| sim.soldiers.swap(0, 1)),
        (Part::Projectiles, |sim| sim.projectiles[0].flown += 1),
        (Part::Projectiles, |sim| sim.projectiles.clear()),
        (Part::Opponent, |sim| sim.opponent = None),
    ];
    for (at, (part, change)) in changes.into_iter().enumerate() {
        let mut sim = Sim::load(&words).expect("loads");
        assert_eq!(sim.checksums().differing(&original.checksums()), []);
        assert!(differences(&sim, &original).is_empty());
        change(&mut sim);
        let parts = sim.checksums().differing(&original.checksums());
        assert_eq!(parts, [part], "change {at}");
        assert_ne!(sim.checksum(), original.checksum(), "change {at}");
        let found = differences(&sim, &original);
        assert_eq!(found.len(), 1, "change {at}: {found:?}");
        assert_eq!(found[0].part, part, "change {at}");
        assert_ne!(found[0].first, found[0].second, "change {at}");
    }
}

#[test]
fn a_difference_names_the_entry_and_shows_both_sides() {
    let words = busy().save();
    let original = Sim::load(&words).expect("loads");
    let mut sim = Sim::load(&words).expect("loads");
    sim.buildings[2].hp = 123_456;
    let found = &differences(&sim, &original)[0];
    assert_eq!(found.entry, 2);
    let (first, second) = (found.first.as_deref(), found.second.as_deref());
    assert!(first.is_some_and(|text| text.contains("hp: 123456")));
    assert!(second.is_some_and(|text| text.contains(&format!("id: {}", sim.buildings[2].id))));

    let mut sim = Sim::load(&words).expect("loads");
    let last = sim.workers.len() - 1;
    sim.workers.pop();
    let found = &differences(&sim, &original)[0];
    assert_eq!((found.entry, &found.first), (last, &None));
    assert!(found.second.is_some());
}

#[test]
fn another_map_is_a_difference_of_the_map() {
    let (a, b) = (Sim::without_opponent(1), Sim::without_opponent(2));
    assert!(a.checksums().differing(&b.checksums()).contains(&Part::Map));
    assert_eq!(differences(&a, &b)[0].part, Part::Map);
}

#[test]
fn a_built_in_deviation_is_found_at_its_step() {
    const FAULT: i32 = 730;
    let mut ours = Sim::new(9, Difficulty::Medium);
    let mut theirs = Sim::new(9, Difficulty::Medium);
    let castle = ours.castle(0).expect("castle").id;
    let mut first = None;
    while ours.tick < 1000 && first.is_none() {
        script::play(&mut ours, &[0], 1);
        script::play(&mut theirs, &[0], 1);
        if theirs.tick == FAULT {
            theirs.command(0, command::SET_PRIORITY, castle, 1, 0, 0);
        }
        let parts = ours.checksums().differing(&theirs.checksums());
        if !parts.is_empty() {
            first = Some((ours.tick, parts));
        }
    }
    assert_eq!(first, Some((FAULT, vec![Part::Buildings])));
}

#[test]
fn the_words_of_the_checksums_keep_their_places() {
    let mut sim = Sim::new(9, Difficulty::Easy);
    run(&mut sim, 77);
    let sums = sim.checksums();
    let words = sums.words();
    assert_eq!(words.len(), 9);
    assert_eq!(words[0], 77);
    let names: Vec<&str> = Part::ALL.iter().map(|part| part.name()).collect();
    assert_eq!(
        names,
        [
            "map",
            "core",
            "players",
            "buildings",
            "workers",
            "squads",
            "projectiles",
            "opponent"
        ]
    );
    for (at, &part) in Part::ALL.iter().enumerate() {
        assert_eq!(words[1 + at].cast_unsigned(), sums.of(part));
    }
}
