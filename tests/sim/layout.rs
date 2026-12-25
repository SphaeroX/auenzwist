//! Checks the numbers against `src/sim/protocol.ts`.

mod common;

use auenzwist_sim::data::{Difficulty, Kind, Troop, command};
use auenzwist_sim::math::Point;
use auenzwist_sim::{Sim, definition_words};
use common::{SEED, put, rich, run};

#[test]
fn map_layout() {
    let sim = Sim::new(SEED, Difficulty::Easy);
    let words = sim.map_words();
    assert_eq!(words[..3], [1, 96, 96]);
    assert_eq!(words.len(), 3 + 96 * 96 + 97 * 97 + 4);
    assert!(
        words[3..3 + 96 * 96]
            .iter()
            .all(|terrain| (0..7).contains(terrain))
    );
    let (x, y) = sim.map.castles[1];
    assert_eq!(words[words.len() - 2..], [x, y]);
}

#[test]
fn definition_layout() {
    let words = definition_words();
    assert_eq!(words[..3], [1, 11, 3]);
    assert_eq!(words.len(), 3 + 11 * 13 + 3 * 10);
    let castle = &words[3..16];
    assert_eq!((castle[0], castle[11]), (8, -1));
    let woodcutter = &words[3 + 2 * 13..3 + 3 * 13];
    assert_eq!((woodcutter[7], woodcutter[11]), (3, 0));
    assert!(woodcutter[12] > 0);
    let archer = &words[3 + 11 * 13 + 10..3 + 11 * 13 + 20];
    assert_eq!((archer[6], archer[8]), (10, 7 * 1024));
}

#[test]
fn snapshot_layout() {
    let mut sim = rich(SEED);
    let barracks = put(&mut sim, 0, Kind::Barracks);
    put(&mut sim, 0, Kind::Woodcutter);
    let place = common::meadow(&sim);
    let ours = sim.spawn_squad(0, Troop::Archer, place);
    let theirs = sim.spawn_squad(1, Troop::Spearman, Point::new(place.x + 4096, place.y));
    sim.command(0, command::ATTACK_SQUAD, ours, theirs, 0, 0);
    sim.players[0].residents = 60;
    sim.command(0, command::TRAIN, barracks, Troop::FootKnight.id(), 0, 0);
    while sim.projectiles.is_empty() {
        sim.tick();
    }
    let figures = sim.soldiers.len() + sim.workers.len();
    let (arrows, events) = (sim.projectiles.len(), sim.events.len());
    let tick = sim.tick;
    let words = sim.snapshot().to_vec();
    assert_eq!(
        words[..10],
        [
            1,
            tick,
            -1,
            2,
            4,
            2,
            figures as i32,
            arrows as i32,
            events as i32,
            -1
        ]
    );
    let players = 10;
    let buildings = players + 2 * 15;
    let squads = buildings + 4 * 17;
    let first_figure = squads + 2 * 13;
    let first_arrow = first_figure + figures * 9;
    assert_eq!(words.len(), first_arrow + arrows * 6 + events * 5);

    assert_eq!(words[players + 5], 60);
    assert_eq!(words[players + 10], 10);
    let camp = &words[buildings + 2 * 17..buildings + 3 * 17];
    assert_eq!(
        (camp[0], camp[1], camp[2]),
        (barracks, Kind::Barracks.id(), 0)
    );
    assert_eq!((camp[8], camp[13], camp[15]), (1000, 2, 1));
    let squad = &words[squads..squads + 13];
    assert_eq!((squad[0], squad[2], squad[6]), (ours, 1, 10));
    for figure in words[first_figure..first_arrow].chunks(9) {
        assert!((0..1024).contains(&figure[5]));
        assert!((0..5).contains(&figure[6]));
    }
    // Events are handed out once.
    assert_eq!(sim.snapshot()[8], 0);
    run(&mut sim, 200);
    assert!(
        sim.snapshot()[buildings + 3 * 17 + 16] > 0,
        "output of the woodcutter"
    );
}
