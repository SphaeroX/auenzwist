//! For the same money every kind of troops has somebody who beats it, and none beats all.

mod common;
#[path = "common/war.rs"]
mod war;

use auenzwist_sim::data::Troop;
use war::{squads_for, troops, wins, worth};

/// What a player is told, by hand from the plan: who beats whom.
const COUNTERS: [(Troop, Troop); 6] = [
    (Troop::ShieldBearer, Troop::Spearman),
    (Troop::MountedKnight, Troop::Archer),
    (Troop::Spearman, Troop::FootKnight),
    (Troop::Archer, Troop::Sapper),
    (Troop::FootKnight, Troop::ShieldBearer),
    (Troop::Spearman, Troop::MountedKnight),
];
const FIGHTS: u32 = 40;

fn wins_for(money: i32, ours: Troop, theirs: Troop) -> i32 {
    let side = |kind| troops(kind, squads_for(money, kind));
    wins([side(ours), side(theirs)], FIGHTS)
}

#[test]
fn there_are_six_kinds_and_the_first_three_keep_their_numbers() {
    let ids: Vec<i32> = Troop::EVERY.iter().map(|kind| kind.id()).collect();
    assert_eq!(ids, [0, 1, 2, 3, 4, 5]);
    assert_eq!(Troop::ALL, &Troop::EVERY[..3]);
    let read: Vec<Option<Troop>> = (-1..7).map(Troop::from_id).collect();
    assert_eq!(
        read[1..7],
        Troop::EVERY.iter().copied().map(Some).collect::<Vec<_>>()
    );
    assert_eq!((read[0], read[7]), (None, None));
}

#[test]
fn the_table_names_the_same_counters() {
    for (counter, beaten) in COUNTERS {
        assert_eq!(beaten.data().counter, counter, "{beaten:?}");
    }
}

/// Two sums of money, so that it does not hang on how the squads divide them.
#[test]
fn every_kind_has_a_counter_for_the_same_money() {
    for (counter, beaten) in COUNTERS {
        for money in [480, 720] {
            let won = wins_for(money, counter, beaten);
            assert!(won >= 80, "{counter:?} beat {beaten:?}: {won} % at {money}");
        }
    }
}

#[test]
fn no_kind_beats_all_others() {
    for &kind in Troop::EVERY {
        let beats_all = Troop::EVERY
            .iter()
            .filter(|&&other| other != kind)
            .all(|&other| wins_for(480, kind, other) > 50);
        assert!(!beats_all, "{kind:?}");
    }
}

/// Neither the side of the field nor the number of the player decides.
#[test]
fn equal_troops_win_about_equally_often() {
    for &kind in Troop::EVERY {
        let won = wins([troops(kind, 2), troops(kind, 2)], 80);
        assert!((25..=75).contains(&won), "{kind:?}: {won} %");
    }
}

#[test]
fn the_money_is_counted_as_in_the_plan() {
    let worths: Vec<i32> = Troop::EVERY.iter().map(|&kind| worth(kind)).collect();
    assert_eq!(worths, [59, 68, 190, 67, 77, 203]);
}

/// All pairs at three sums, for the balance table in `docs/demo.md`.
/// `cargo test --release --test war_counters -- --ignored --nocapture`
#[test]
#[ignore = "prints the whole table"]
fn print_all_pairs() {
    for money in [240, 480, 720] {
        println!("{money}: {:?}", Troop::EVERY);
        for &ours in Troop::EVERY {
            let row: Vec<i32> = Troop::EVERY
                .iter()
                .map(|&theirs| wins_for(money, ours, theirs))
                .collect();
            println!("{ours:?} {row:?}");
        }
    }
}
