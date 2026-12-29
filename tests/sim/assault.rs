//! How the computer judges a fight before it happens. The expected numbers are worked out by hand
//! in `docs/research/Task_16-opponent-war.md`, section 9.

mod common;
#[path = "common/war.rs"]
mod war;

use auenzwist_sim::Sim;
use auenzwist_sim::assault::{Host, harm, odds};
use auenzwist_sim::data::{Difficulty, Order, Troop};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::rng::Rng;
use auenzwist_sim::{Foe, data::MINUTE};
use common::{SEED, meadow, quiet};
use std::sync::atomic::{AtomicU32, Ordering};
use war::{attack_nearest, terrace};

/// Full squads of these kinds.
fn host(squads: &[(Troop, i32)]) -> Host {
    let mut host = Host::default();
    for &(kind, count) in squads {
        let data = kind.data();
        host.add(kind, count * data.figures, count * data.figures * data.hp);
    }
    host
}

#[test]
fn twice_as_many_equal_men_are_four_times_as_strong() {
    for &kind in Troop::EVERY {
        let one = host(&[(kind, 1)]);
        assert_eq!(odds(&one, &one), 100, "{kind:?}");
        assert_eq!(odds(&host(&[(kind, 2)]), &one), 400, "{kind:?}");
    }
    let mixed = [(Troop::Archer, 2), (Troop::FootKnight, 1)];
    assert_eq!(odds(&host(&mixed), &host(&mixed)), 100);
}

#[test]
fn harm_follows_the_tables_of_the_troops() {
    use Troop::{Archer, FootKnight, Spearman};
    assert_eq!(harm(Spearman, Spearman), 750);
    assert_eq!(harm(Spearman, FootKnight), 1875);
    assert_eq!(harm(FootKnight, Spearman), 1416);
    assert_eq!(harm(Archer, Spearman), 1235);
}

#[test]
fn spears_beat_knights_although_they_have_less_health() {
    let odds = |spears, knights| {
        odds(
            &host(&[(Troop::Spearman, spears)]),
            &host(&[(Troop::FootKnight, knights)]),
        )
    };
    assert_eq!(odds(1, 1), 137);
    assert_eq!(odds(2, 6), 15);
    assert_eq!(odds(3, 12), 8);
}

#[test]
fn nobody_there_is_no_reason_to_divide_by_zero() {
    let nobody = Host::default();
    let one = host(&[(Troop::Spearman, 1)]);
    assert_eq!(odds(&nobody, &one), 0);
    assert_eq!(odds(&nobody, &nobody), 0);
    assert!(odds(&one, &nobody) >= 100_000);
}

#[test]
fn the_castle_counts_as_a_full_squad_of_spearmen() {
    let mut castle = Host::default();
    castle.add_castle();
    assert_eq!(castle, host(&[(Troop::Spearman, 1)]));
}

#[test]
fn even_the_largest_armies_fit_into_the_numbers() {
    let ours = host(&[(Troop::MountedKnight, 1000), (Troop::Archer, 1000)]);
    let theirs = host(&[(Troop::ShieldBearer, 1000), (Troop::Spearman, 1000)]);
    assert!(odds(&ours, &theirs) > 0);
    assert_eq!(odds(&ours, &ours), 100);
}

/// Whether the first side has more strength left after a fight on level ground.
fn wins(seed: u32, sides: [&[Troop]; 2]) -> bool {
    let mut sim = quiet(seed % 40);
    let middle = meadow(&sim);
    terrace(&mut sim, middle, 1_000, 1_000);
    for (owner, squads) in sides.into_iter().enumerate() {
        let way = if (owner == 0) == seed.is_multiple_of(2) {
            1
        } else {
            -1
        };
        for (number, &kind) in squads.iter().enumerate() {
            let (row, column) = (number as i32 % 4, number as i32 / 4);
            let place = Point::new(
                middle.x + way * (6 + column * 2) * UNIT,
                middle.y + (row * 2 - 3) * UNIT,
            );
            sim.spawn_squad(owner, kind, place);
        }
    }
    for step in 0..2_400 {
        if step % 20 == 0 {
            attack_nearest(&mut sim);
        }
        sim.tick();
        let is_routed = |owner| {
            let mut squads = sim.squads.iter().filter(|squad| squad.owner == owner);
            squads.all(|squad| squad.flees)
        };
        if is_routed(0) || is_routed(1) {
            break;
        }
    }
    let left = |owner: usize| {
        let men = sim.soldiers.iter().filter(|man| man.owner == owner);
        let men = men.filter(|man| sim.squad(man.squad).is_some_and(|squad| !squad.flees));
        let hp: i32 = men.map(|man| man.hp.max(0)).sum();
        let full = sides[owner].iter().map(|kind| kind.data());
        hp * 1000 / full.map(|data| data.figures * data.hp).sum::<i32>()
    };
    left(0) > left(1)
}

/// One to six squads of any kinds on each side.
#[test]
fn the_odds_foretell_who_wins_in_88_of_100_fights() {
    const FIGHTS: u32 = 1200;
    let (next, right) = (AtomicU32::new(0), AtomicU32::new(0));
    std::thread::scope(|scope| {
        for _ in 0..8 {
            scope.spawn(|| {
                loop {
                    let number = next.fetch_add(1, Ordering::Relaxed);
                    if number >= FIGHTS {
                        return;
                    }
                    let mut rng = Rng::new(u64::from(number) + 16_200);
                    let sides = [0, 1].map(|_| {
                        let mut squads: Vec<Troop> = (0..rng.range(1, 6))
                            .map(|_| Troop::EVERY[rng.range(0, 5) as usize])
                            .collect();
                        // Whoever shoots stands behind.
                        squads.sort_by_key(|kind| kind.data().shoots);
                        squads
                    });
                    let [ours, theirs] = [0, 1].map(|side: usize| {
                        let squads: Vec<_> = sides[side].iter().map(|&kind| (kind, 1)).collect();
                        host(&squads)
                    });
                    let foretold = odds(&ours, &theirs) > 100;
                    if wins(number, [&sides[0], &sides[1]]) == foretold {
                        right.fetch_add(1, Ordering::Relaxed);
                    }
                }
            });
        }
    });
    let right = right.into_inner();
    println!("{right} of {FIGHTS} foretold");
    assert!(right * 100 >= FIGHTS * 88, "{right} of {FIGHTS}");
}

/// Two squads of spearmen have less than half the health of three squads of foot knights, but the
/// better weapon: odds of 61, and an army goes home below 25.
#[test]
fn a_band_with_the_right_weapon_does_not_run_from_more_health() {
    let mut sim = Sim::new(SEED, Difficulty::Hard);
    let before = |sim: &Sim, player: usize| {
        let center = sim.castle(player).expect("castle").center();
        Point::new(center.x, center.y + 5 * UNIT)
    };
    let (home, there) = (before(&sim, 1), before(&sim, 0));
    let ids = [0; 2].map(|_| sim.spawn_squad(1, Troop::Spearman, home));
    for _ in 0..3 {
        sim.spawn_squad(0, Troop::FootKnight, there);
    }
    sim.tick = Difficulty::Hard.data().first_feud;
    let fights = |sim: &Sim| {
        let mut band = ids.iter().filter_map(|&id| sim.squad(id));
        band.any(|squad| matches!(squad.foe, Some(Foe::Squad(_))))
    };
    while !fights(&sim) {
        assert!(sim.tick < 15 * MINUTE, "they never meet");
        sim.tick();
    }
    for _ in 0..20 {
        sim.tick();
        for &id in &ids {
            let squad = sim.squad(id).expect("still there");
            assert_ne!(squad.order, Order::Retreat, "squad {id} at {}", sim.tick);
        }
    }
}
