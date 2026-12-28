//! Single blows and arrows against numbers worked out by hand. The dice go from 80 to 120 %,
//! halves are rounded up, and nobody strikes for less than one.

mod common;
#[path = "common/war.rs"]
mod war;

use auenzwist_sim::data::{Formation, Troop};
use war::{Side, harm, man, troops, wins};

use Formation::{Line, ShieldWall, Wedge};

fn in_formation(kind: Troop, formation: Formation) -> Side {
    Side {
        formation,
        ..man(kind)
    }
}

fn on_ground(kind: Troop, ground: i32) -> Side {
    Side {
        ground,
        ..man(kind)
    }
}

/// 9 x 250 % = 22.5, so 18.0 to 27.0. From above x 120 % = 27, so 21.6 to 32.4.
#[test]
fn a_metre_of_height_adds_exactly_a_fifth() {
    let knight = on_ground(Troop::FootKnight, 1_000);
    for (ground, expected) in [
        (1_000, (18, 27)),
        (1_099, (18, 27)),
        (1_100, (22, 32)),
        (3_000, (22, 32)),
        // Whoever stands lower strikes as on flat ground.
        (900, (18, 27)),
        (0, (18, 27)),
    ] {
        let found = harm(on_ground(Troop::Spearman, ground), knight);
        assert_eq!(found, expected, "spearman at {ground}");
    }
}

/// 14 x 50 % = 7, so 5.6 to 8.4. From above 8.4, so 6.7 to 10.1.
#[test]
fn arrows_gain_the_same_from_height() {
    let knight = on_ground(Troop::FootKnight, 1_000);
    for (ground, expected) in [(1_000, (6, 8)), (1_099, (6, 8)), (1_100, (7, 10))] {
        let found = harm(on_ground(Troop::Archer, ground), knight);
        assert_eq!(found, expected, "archer at {ground}");
    }
}

/// 22.5 x 110 % = 24.75, so 19.8 to 29.7. Both together 29.7, so 23.8 to 35.6.
#[test]
fn arms_and_height_multiply() {
    let armed = Side {
        is_armed: true,
        ..man(Troop::Spearman)
    };
    let above = Side {
        ground: 1_100,
        ..armed
    };
    assert_eq!(harm(armed, man(Troop::FootKnight)), (20, 30));
    assert_eq!(harm(above, man(Troop::FootKnight)), (24, 36));
}

/// Spearmen strike each other for 9. By hand from the table in `docs/demo.md`.
#[test]
fn formations_change_blows_as_the_table_says() {
    for (ours, theirs, expected) in [
        // 9.00: 7.2 to 10.8
        (Line, Line, (7, 11)),
        // x 130 % = 11.70: 9.4 to 14.0
        (Wedge, Line, (9, 14)),
        // x 125 % = 11.25: 9.0 to 13.5
        (Line, Wedge, (9, 14)),
        // x 88 % = 7.92: 6.3 to 9.5
        (Line, ShieldWall, (6, 10)),
        // x 86 % = 7.74: 6.2 to 9.3
        (ShieldWall, Line, (6, 9)),
        // x 107 % = 9.63: 7.7 to 11.6
        (ShieldWall, Wedge, (8, 12)),
        // x 130 % x 88 % x 78 % = 89 %, 8.01: 6.4 to 9.6
        (Wedge, ShieldWall, (6, 10)),
    ] {
        let found = harm(
            in_formation(Troop::Spearman, ours),
            in_formation(Troop::Spearman, theirs),
        );
        assert_eq!(found, expected, "{ours:?} against {theirs:?}");
    }
}

/// An arrow has 14.
#[test]
fn formations_and_shields_change_arrows_as_the_table_says() {
    for (kind, formation, expected) in [
        // 11.2 to 16.8
        (Troop::Spearman, Line, (11, 17)),
        // x 130 % = 18.2: 14.6 to 21.8
        (Troop::Spearman, Wedge, (15, 22)),
        // x 25 % = 3.5: 2.8 to 4.2
        (Troop::Spearman, ShieldWall, (3, 4)),
        // x 38 % = 5.32: 4.3 to 6.4
        (Troop::ShieldBearer, Line, (4, 6)),
        // x 38 % x 25 % = 1.33: 1.1 to 1.6
        (Troop::ShieldBearer, ShieldWall, (1, 2)),
        // x 60 % = 8.4: 6.7 to 10.1
        (Troop::MountedKnight, Line, (7, 10)),
    ] {
        let found = harm(man(Troop::Archer), in_formation(kind, formation));
        assert_eq!(found, expected, "{kind:?} in {formation:?}");
    }
}

/// Blows of the new kinds against those they are made for or fail at.
#[test]
fn new_kinds_strike_as_the_table_says() {
    for (ours, theirs, expected) in [
        // 8 x 150 % = 12
        (Troop::ShieldBearer, Troop::Spearman, (10, 14)),
        // 8 x 55 % = 4.4
        (Troop::ShieldBearer, Troop::FootKnight, (4, 5)),
        // 21 x 290 % = 60.9
        (Troop::MountedKnight, Troop::Archer, (49, 73)),
        // 9 x 70 % = 6.3
        (Troop::Spearman, Troop::ShieldBearer, (5, 8)),
        // 17 x 165 % = 28.05
        (Troop::FootKnight, Troop::ShieldBearer, (22, 34)),
        // 5
        (Troop::Sapper, Troop::Spearman, (4, 6)),
    ] {
        assert_eq!(
            harm(man(ours), man(theirs)),
            expected,
            "{ours:?} {theirs:?}"
        );
    }
}

#[test]
fn whoever_stands_higher_wins_among_equals() {
    for &kind in Troop::EVERY {
        let above = war::Troops {
            ground: 1_300,
            ..troops(kind, 2)
        };
        let won = wins([above, troops(kind, 2)], 40);
        assert!(won >= 75, "{kind:?}: {won} %");
    }
}

/// Wedge beats line, wall beats wedge, line gets around the wall.
#[test]
fn every_formation_beats_one_other() {
    for kind in [Troop::Spearman, Troop::ShieldBearer, Troop::FootKnight] {
        for (ours, theirs, least) in [
            (Wedge, Line, 55),
            (ShieldWall, Wedge, 85),
            (Line, ShieldWall, 60),
        ] {
            let side = |formation| war::Troops {
                formation,
                ..troops(kind, 1)
            };
            let won = wins([side(ours), side(theirs)], 80);
            assert!(won >= least, "{kind:?}: {ours:?} {theirs:?} {won} %");
        }
    }
}
