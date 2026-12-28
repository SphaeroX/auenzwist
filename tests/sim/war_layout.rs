//! Checks what the display learns about troops and fights against `src/sim/protocol.ts`.

mod common;
#[path = "common/war.rs"]
mod war;

use auenzwist_sim::data::{Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::{Sim, definition_words, war_definition_words};
use common::{meadow, quiet, run};
use war::terrace;

const HEAD: usize = 10;
const KIND: usize = 26;

#[test]
fn definitions_of_all_kinds() {
    let words = war_definition_words();
    assert_eq!(words[..HEAD], [1, 6, 100, 120, 40, 300, 4, 3, 40, 78]);
    assert_eq!(words.len(), HEAD + 6 * KIND + 3 * 4);
    let kind = |at: usize| &words[HEAD + at * KIND..HEAD + (at + 1) * KIND];
    // The first three begin as in the older list.
    let older = definition_words();
    for at in 0..3 {
        let start = 3 + 11 * 13 + at * 10;
        assert_eq!(kind(at)[..10], older[start..start + 10]);
    }
    let rider = [
        10, 0, 35, 40, 50, 500, 6, 170, 400, 190, // price, time, men, health, reach, speed
        21, 12, 21, 20, 60, // damage, pause, close damage, on buildings, arrows
        0, 0b011, 0, 19, 14, // shoots, formations, counter, needs
        100, 290, 100, 200, 100, 100, // against
    ];
    assert_eq!(kind(5), rider);
    assert_eq!(kind(4)[15..20], [0, 0b111, 2, 19, -1]);
    assert_eq!(kind(1)[15..20], [1, 0b001, 5, -1, -1]);
    let formations = &words[HEAD + 6 * KIND..];
    assert_eq!(
        formations,
        [100, 100, 100, 100, 115, 130, 125, 130, 65, 86, 88, 25]
    );
}

fn squads(sim: &Sim) -> Vec<[i32; 3]> {
    let words = sim.war_words();
    let count = words[1] as usize;
    let entries = words[3..3 + count * 3].chunks(3);
    entries.map(|e| [e[0], e[1], e[2]]).collect()
}

#[test]
fn state_of_a_fight_between_high_and_low() {
    let mut sim = quiet(7);
    let middle = meadow(&sim);
    terrace(&mut sim, middle, 1_300, 1_000);
    let place = |way: i32| Point::new(middle.x + way * UNIT, middle.y);
    sim.trade.stores[1].wares[5] = 100;
    let ours = sim.spawn_squad(0, Troop::Archer, place(-3));
    let theirs = sim.spawn_squad(1, Troop::Spearman, place(3));
    assert_eq!(squads(&sim), [[ours, 0, 1_300], [theirs, 16, 1_000]]);
    sim.command(0, command::ATTACK_SQUAD, ours, theirs, 0, 0);
    sim.command(1, command::ATTACK_SQUAD, theirs, ours, 0, 0);
    while sim.projectiles.is_empty() {
        run(&mut sim, 1);
    }
    assert_eq!(squads(&sim), [[ours, 2, 1_300], [theirs, 4 | 16, 1_000]]);
    let words = sim.war_words();
    assert_eq!(words[..3], [1, 2, sim.projectiles.len() as i32]);
    let arrows = &words[3 + 2 * 3..];
    assert_eq!(arrows.len(), sim.projectiles.len() * 4);
    for (arrow, words) in sim.projectiles.iter().zip(arrows.chunks(4)) {
        let arc = sim.arc(arrow);
        assert_eq!(words, [arrow.id, arc.start, arc.end, arc.apex]);
        assert_eq!((arc.start, arc.end), (1_440, 1_110));
    }
}

#[test]
fn a_flight_is_told() {
    let mut sim = quiet(7);
    let middle = meadow(&sim);
    let id = sim.spawn_squad(0, Troop::Spearman, middle);
    sim.squads[0].flees = true;
    assert_eq!(squads(&sim)[0][..2], [id, 1]);
}
