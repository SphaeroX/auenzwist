//! Checks the numbers of chains, market and rafts against `src/sim/protocol.ts`.

#[path = "common/town.rs"]
mod town;

use auenzwist_sim::data::{Kind, Ware};
use auenzwist_sim::map::Land;
use auenzwist_sim::works_definition_words;
use town::{first, give, run, town};

const HEADER: usize = 11;
const KIND: usize = 13 + 3;
const WARE: usize = 1 + 11 + 11;

#[test]
fn definitions() {
    let words = works_definition_words();
    assert_eq!(
        words[..HEADER],
        [1, 14, 8, 12, 10, 10, 20, 300, 1200, 2400, 110]
    );
    assert_eq!(words.len(), HEADER + 8 * KIND + 12 * WARE);
    let mill = &words[HEADER + 2 * KIND..][..KIND];
    // Size and costs, then what a turn takes and gives.
    assert_eq!(mill[..6], [3, 80, 40, 0, 0, 0]);
    assert_eq!(mill[13..], [Ware::Grain.id(), 4, 4]);
    let cloth = &words[HEADER + 8 * KIND + 8 * WARE..][..WARE];
    assert_eq!((cloth[0], cloth[1], cloth[11]), (88, 96, 160));
    assert_eq!((cloth[12], cloth[22]), (64, 32));
}

#[test]
fn trade_of_a_match() {
    let kinds = [Kind::Landing, Kind::Bakery, Kind::Woodcutter, Kind::Market];
    let mut sim = town(Land::SMALL, 3, &kinds);
    give(&mut sim, 0, Ware::Cloth, 40);
    give(&mut sim, 0, Ware::Tools, 2);
    run(&mut sim, 300);
    let words = sim.trade_words();
    let (shops, rafts, lacks) = (3, 1, 1);
    assert_eq!(words[..5], [1, 2, shops, rafts, lacks]);
    let players = 5 + 12;
    assert_eq!(words.len(), players + 2 * 14 + 3 * 9 + 8 + 8);
    assert_eq!(words[players + 8], 20, "cloth");
    assert_eq!(words[players + 9], 1, "tools");
    let landing = &words[players + 2 * 14..][..9];
    assert_eq!(landing[0], first(&sim, Kind::Landing));
    assert_eq!((landing[5], landing[6]), (Ware::Cloth.id(), 0));
    assert!(landing[7] < 1000 && landing[8] >= 8, "{landing:?}");
    let raft = &words[players + 2 * 14 + 3 * 9..][..8];
    assert_eq!(raft[1..4], [0, Ware::Cloth.id(), 20]);
    let size = sim.map.size * 1024;
    assert!((0..size).contains(&raft[4]) && (0..size).contains(&raft[5]));
    assert!((1..=300).contains(&raft[7]));
    let lack = &words[words.len() - 8..];
    assert_eq!(lack[..3], [0, first(&sim, Kind::Bakery), Ware::Flour.id()]);
    assert_eq!(lack[3..6], [1, Kind::Mill.id(), -1]);
}

/// Nothing the display asks for may change the match.
#[test]
fn looking_changes_nothing() {
    let mut sim = town(Land::SMALL, 3, &[Kind::Landing, Kind::Mill, Kind::Weaver]);
    give(&mut sim, 0, Ware::Cloth, 40);
    run(&mut sim, 200);
    let before = sim.save();
    sim.trade_words();
    assert_eq!(sim.save(), before);
}
