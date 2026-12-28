//! Whoever leaves the field from a crown leaves nothing behind: the match can still be loaded.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, LineKind, Reason, Troop, command};
use auenzwist_sim::map::Land;
use walls::{drag, order, run, send, squad};

/// A land as its seed draws it, because a save keeps no terrain.
fn drawn(seed: u32) -> Sim {
    let land = Land::new(128, 2).expect("land");
    let mut sim = Sim::on(land, seed, Some(Difficulty::Easy));
    sim.opponent = None;
    for player in &mut sim.players {
        player.goods = [2000; 5];
    }
    sim
}

/// Archers on a wall of seven pieces, dragged so many tiles south of the castle.
fn manned(seed: u32, souths: std::ops::Range<i32>) -> (Sim, i32) {
    let mut sim = drawn(seed);
    let (cx, cy) = sim.map.castles[0];
    let mut places = souths.flat_map(|south| (-6..6).map(move |east| (cx + east, cy + south)));
    let (x, y) = places
        .find(|&(x, y)| drag(&mut sim, 0, LineKind::Wall, (x, y), (x + 6, y)) == Reason::Ok)
        .expect("room for a wall");
    run(&mut sim, 60 * 7 + 10);
    let id = squad(&mut sim, 0, Troop::Archer, (x + 3, y - 2));
    assert_eq!(send(&mut sim, 0, id, (x + 3, y)), Reason::Ok);
    run(&mut sim, 250);
    assert!(!sim.walls.up.is_empty(), "{seed}: nobody up there");
    assert!(Sim::load(&sim.save()).is_ok(), "{seed}: before");
    (sim, id)
}

/// Loads and goes on for a while in both.
fn assert_goes_on(mut sim: Sim, what: &str) {
    let mut loaded = Sim::load(&sim.save()).unwrap_or_else(|e| panic!("{what}: {e:?}"));
    for _ in 0..20 {
        run(&mut sim, 10);
        run(&mut loaded, 10);
        assert_eq!(loaded.checksums(), sim.checksums(), "{what}");
    }
}

#[test]
fn a_match_loads_after_a_squad_was_dismissed_from_the_crown() {
    for seed in [21, 22, 23] {
        let (mut sim, id) = manned(seed, 10..13);
        let answer = order(&mut sim, 0, command::DISMISS, [id, 0, 0]);
        assert_eq!(answer, Reason::Ok, "{seed}");
        assert!(sim.walls.up.is_empty(), "{seed}: {:?}", sim.walls.up);
        assert_goes_on(sim, "dismissed");
    }
}

#[test]
fn a_match_loads_after_a_squad_fled_from_the_crown() {
    // Out of the refuge around the castle. Whoever gets no nearer to it is lost after a while.
    let (mut sim, id) = manned(21, 20..30);
    let state = sim.squads.iter_mut().find(|squad| squad.id == id);
    state.expect("squad").flees = true;
    state_is_lost(&mut sim, id);
    assert!(sim.walls.up.is_empty(), "{:?}", sim.walls.up);
    assert_goes_on(sim, "fled");
}

fn state_is_lost(sim: &mut Sim, id: i32) {
    for _ in 0..400 {
        sim.tick();
        if sim.squads.iter().all(|squad| squad.id != id) {
            return;
        }
    }
    panic!("the squad is still there");
}
