//! Where the computer breaks a wall and when it takes a ram. The expected numbers are worked out
//! by hand in `docs/research/Task_16-opponent-war.md`, section 9 (O6 to O17 without O16, which
//! judged what the computer learns; that was measured and dropped).

use auenzwist_sim::assault::{
    Host, Spot, archer_fire, breach_ticks, first_choice, is_worth_a_change, loss, prefers_ram,
    ram_ticks,
};
use auenzwist_sim::data::{Stage, Troop};
use auenzwist_sim::walls::WallPart;

use Stage::{Brittle, Collapsed, Damaged, Intact};
use WallPart::{Gate, Palisade, Wall};

fn men(count: i32, kind: Troop) -> Host {
    let mut host = Host::default();
    host.add(kind, count, count * kind.data().hp);
    host
}

fn spears() -> Host {
    men(27, Troop::Spearman)
}

/// An intact piece `way` tiles away, under the arrows of so many archers.
fn spot(id: i32, part: WallPart, way: i32, archers: i64) -> Spot {
    Spot {
        id,
        part,
        stage: Intact,
        fire: archers * archer_fire(),
        way,
    }
}

fn chosen(spots: &[Spot]) -> i32 {
    first_choice(&spears(), spots, None).expect("a piece").id
}

/// O6 and O7.
#[test]
fn a_piece_takes_as_long_as_its_strength_and_the_men_say() {
    let ticks = |part, stage| breach_ticks(&spears(), part, stage);
    assert_eq!(ticks(Palisade, Intact), 53);
    assert_eq!(ticks(Palisade, Damaged), 35);
    assert_eq!(ticks(Wall, Intact), 617);
    assert_eq!(ticks(Gate, Intact), 411);
    assert_eq!(ticks(Wall, Brittle), 205);
    assert_eq!(ticks(Wall, Collapsed), 0);
}

#[test]
fn no_more_than_27_men_find_a_place_at_a_piece() {
    let ticks = |host: &Host| breach_ticks(host, Palisade, Intact);
    assert_eq!(ticks(&men(270, Troop::Spearman)), 53);
    // 600000 / (9 * 416)
    assert_eq!(ticks(&men(9, Troop::Spearman)), 160);
}

/// Archers stand behind and take nobody's place.
#[test]
fn archers_only_count_when_nobody_else_is_there() {
    let mut both = spears();
    both.add(Troop::Archer, 40, 40 * 45);
    assert_eq!(breach_ticks(&both, Palisade, Intact), 53);
    // 600000 / (10 * 117)
    let archers = men(10, Troop::Archer);
    assert_eq!(breach_ticks(&archers, Palisade, Intact), 512);
    assert!(breach_ticks(&Host::default(), Palisade, Intact) >= 1_000_000);
}

/// O8.
#[test]
fn arrows_and_time_make_the_expected_loss() {
    let fire = 10 * archer_fire();
    assert_eq!(fire, 8230);
    assert_eq!(loss(fire, 53), 459);
    assert_eq!(loss(fire, 617), 5349);
    assert_eq!(loss(fire, 411), 3563);
    assert_eq!(loss(0, 617), 271);
    assert_eq!(loss(0, 53), 23);
}

/// O8b.
#[test]
fn a_palisade_is_worth_a_detour_of_12_tiles() {
    assert_eq!(chosen(&[spot(1, Wall, 10, 0), spot(2, Palisade, 22, 0)]), 2);
}

/// O9 and O10.
#[test]
fn the_weaker_of_two_equal_places_is_chosen() {
    assert_eq!(chosen(&[spot(1, Wall, 10, 10), spot(2, Wall, 10, 0)]), 2);
    assert_eq!(chosen(&[spot(1, Wall, 10, 10), spot(2, Gate, 10, 10)]), 2);
}

/// O11.
#[test]
fn nobody_goes_farther_than_12_tiles_around_a_wall() {
    let near = spot(1, Wall, 10, 40);
    assert_eq!(chosen(&[near, spot(2, Wall, 23, 0)]), 1);
    assert_eq!(chosen(&[near, spot(2, Wall, 22, 0)]), 2);
}

/// O12.
#[test]
fn an_open_gap_beats_every_piece_under_fire() {
    let gap = Spot {
        stage: Collapsed,
        ..spot(9, Wall, 10, 0)
    };
    for part in [Palisade, Wall, Gate] {
        assert_eq!(chosen(&[spot(1, part, 10, 1), gap]), 9);
    }
}

/// O13.
#[test]
fn a_piece_that_was_begun_is_left_only_for_a_much_better_one() {
    assert!(!is_worth_a_change(400, 301));
    assert!(is_worth_a_change(400, 300));
    assert!(!is_worth_a_change(0, 0), "to and fro between two gaps");
}

#[test]
fn a_piece_that_was_begun_stays_the_goal() {
    let spots = [spot(1, Wall, 12, 0), spot(2, Wall, 10, 0)];
    let goal = |begun| first_choice(&spears(), &spots, begun).map(|spot| spot.id);
    assert_eq!(goal(None), Some(2));
    assert_eq!(goal(Some(1)), Some(1));
    // One that is gone does not count.
    assert_eq!(goal(Some(7)), Some(2));
    let spots = [spot(1, Wall, 10, 10), spot(2, Wall, 10, 0)];
    assert_eq!(
        first_choice(&spears(), &spots, Some(1)).map(|s| s.id),
        Some(2)
    );
    assert!(first_choice(&spears(), &[], None).is_none());
}

/// O14 and O15.
#[test]
fn a_ram_is_taken_only_by_whoever_likes_it() {
    let by_hand = |part| breach_ticks(&spears(), part, Intact);
    let by_ram = |part| ram_ticks(part, Intact, 7);
    assert_eq!([by_ram(Wall), by_ram(Gate)], [887, 767]);
    let prefers = |part, liking| prefers_ram(liking, by_hand(part), by_ram(part));
    assert!(!prefers(Wall, Some(100)));
    assert!(prefers(Wall, Some(60)));
    assert!(!prefers(Gate, Some(60)));
    assert!(!prefers_ram(None, 1_000_000, 1), "never without a house");
}

/// O17.
#[test]
fn a_mirrored_wall_has_a_mirrored_weak_spot() {
    let part = |at: i32| if at == 3 { Gate } else { Wall };
    let line = |mirrored: bool| -> Vec<Spot> {
        (0..12)
            .map(|id| {
                let at = if mirrored { 11 - id } else { id };
                spot(id, part(at), 10 + at / 2, i64::from(at % 4))
            })
            .collect()
    };
    assert_eq!(chosen(&line(true)), 11 - chosen(&line(false)));
    // Equal ones: the smaller number.
    assert_eq!(chosen(&[spot(5, Wall, 9, 0), spot(4, Wall, 9, 0)]), 4);
}
