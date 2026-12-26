//! Ways in saves, checksums, replays and the search for differences.

#[path = "common/script.rs"]
mod script;

use auenzwist_sim::data::{Difficulty, LineKind, Reason, command};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::{Part, SaveProblem, Sim, differences, pack_tile};

fn land(size: i32) -> Land {
    Land::new(size, 2).expect("possible land")
}

/// Lays ways around the castle now and then, and tears the oldest one down.
fn pave(sim: &mut Sim, player: usize) {
    let side = player as i32;
    if sim.tick % 230 != 11 {
        return;
    }
    let (cx, cy) = sim.map.castles[player];
    let turn = sim.tick / 230;
    let from = pack_tile((cx + 4, cy + 9 + turn % 3));
    let to = pack_tile((cx + 4 + (turn * 7) % 31 - 15, cy + 9 + (turn * 5) % 23 - 8));
    sim.command(side, command::BUILD_LINE, LineKind::Way.id(), from, to, 0);
    let own: Vec<i32> = sim
        .stretches
        .iter()
        .filter(|stretch| stretch.owner == player)
        .map(|stretch| stretch.id)
        .collect();
    if own.len() > 4 {
        sim.command(side, command::DEMOLISH, own[0], 0, 0, 0);
    }
}

fn play(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        pave(sim, 0);
        script::play(sim, &[0], 1);
    }
}

fn with_ways(size: i32) -> Sim {
    let mut sim = Sim::on(land(size), 21, Some(Difficulty::Medium));
    let is_open = |sim: &Sim| sim.stretches.iter().any(|s| !s.is_finished(sim.tick));
    // Until one lies ready and another one is still being laid out.
    let is_long = |sim: &Sim| sim.stretches.iter().take(2).all(|s| s.tiles.len() > 1);
    while sim.stretches.len() < 2 || !is_long(&sim) || !is_open(&sim) {
        play(&mut sim, 1);
        assert!(sim.tick < 5000, "no ways");
    }
    sim
}

#[test]
fn a_match_with_ways_goes_on_after_loading_as_if_nothing_had_happened() {
    for size in [Land::SMALL, Land::LARGE] {
        let mut sim = with_ways(size);
        let save = sim.save();
        let mut loaded = Sim::load(&save).expect("load");
        assert_eq!(loaded.save(), save);
        assert_eq!(loaded.stretches.len(), sim.stretches.len());
        assert_eq!(loaded.trails, sim.trails);
        for _ in 0..10 {
            play(&mut sim, 150);
            play(&mut loaded, 150);
            assert_eq!(loaded.checksums(), sim.checksums(), "{size}");
        }
        assert_eq!(loaded.save(), sim.save());
    }
}

#[test]
fn a_replay_lays_the_same_ways() {
    for size in [Land::SMALL, Land::LARGE] {
        let mut sim = Sim::on(land(size), 21, Some(Difficulty::Medium));
        play(&mut sim, 5000);
        let lines = sim.log().iter();
        let laid = lines.filter(|order| order.kind == command::BUILD_LINE);
        assert!(laid.count() > 5);
        let again = Sim::replay_on(land(size), 21, Some(Difficulty::Medium), sim.log(), 5000);
        assert_eq!(again.checksums(), sim.checksums());
        assert_eq!(again.save(), sim.save());
    }
}

#[test]
fn a_difference_in_a_way_is_found() {
    let sim = with_ways(Land::SMALL);
    let mut other = Sim::load(&sim.save()).expect("load");
    assert!(differences(&sim, &other).is_empty());
    other.stretches[1].begun -= 1;
    let found = differences(&sim, &other);
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].part, Part::Buildings);
    assert_eq!(found[0].entry, sim.buildings.len() + 1);
    assert_eq!(
        sim.checksums().differing(&other.checksums()),
        [Part::Buildings]
    );
}

type Change = fn(&mut Sim);

#[test]
fn every_contradiction_alone_is_refused() {
    let words = with_ways(Land::SMALL).save();
    let changes: [(&str, Change); 12] = [
        ("way without id", |sim| sim.stretches[0].id = 0),
        ("way not given yet", |sim| {
            sim.stretches.last_mut().expect("way").id = i32::MAX;
        }),
        ("way twice", |sim| {
            sim.stretches[1].id = sim.stretches[0].id;
        }),
        ("way with the id of a building", |sim| {
            sim.stretches[0].id = sim.buildings[0].id;
        }),
        ("way of nobody", |sim| sim.stretches[0].owner = 2),
        ("way without ground", |sim| sim.stretches[0].tiles.clear()),
        ("way off the map", |sim| {
            sim.stretches[0].tiles[0] = (sim.map.size * sim.map.size) as u32;
        }),
        ("tile twice in a way", |sim| {
            sim.stretches[0].tiles[1] = sim.stretches[0].tiles[0];
        }),
        ("tile in two ways", |sim| {
            sim.stretches[1].tiles[0] = sim.stretches[0].tiles[0];
        }),
        ("way in the river", |sim| {
            let wet = sim.map.terrain.iter().position(|&t| t == Terrain::Water);
            sim.stretches[0].tiles[0] = wet.expect("river") as u32;
        }),
        ("way of the future", |sim| {
            sim.stretches[0].begun = sim.tick + 1;
        }),
        ("way before the match", |sim| sim.stretches[0].begun = -1),
    ];
    assert!(Sim::load(&words).is_ok(), "nothing changed");
    for (what, change) in changes {
        let mut sim = Sim::load(&words).expect("loads");
        change(&mut sim);
        let problem = Sim::load(&sim.save()).err();
        assert_eq!(problem, Some(SaveProblem::Damaged), "{what}");
    }
}

#[test]
fn a_refused_way_is_not_recorded() {
    let mut sim = Sim::on(land(Land::SMALL), 21, None);
    let answer = sim.command(0, command::BUILD_LINE, 0, 0, 0, 0);
    assert_ne!(answer, Reason::Ok);
    assert!(sim.log().is_empty());
}
