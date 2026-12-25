//! Reference values from outside for checksum, chance and geometry.
//! Origin of the numbers: `docs/research/Task_05-deterministic-core.md`, section 8.

use auenzwist_sim::checksum::{fold, xxh64};
use auenzwist_sim::math::{Point, TURN, cos, heading, sin};
use auenzwist_sim::rng::{Rng, mix};
use auenzwist_sim::rules::fingerprint;

#[test]
fn xxh64_matches_foreign_reference_values() {
    let sentence = "Call me Ishmael. Some years ago--never mind how long precisely-";
    for (text, seed, sum) in [
        ("", 0, 0xef46_db37_51d8_e999),
        ("a", 0, 0xd24e_c4f1_a98c_6e5b),
        ("as", 0, 0x1c33_0fb2_d66b_e179),
        ("asd", 0, 0x631c_37ce_72a9_7393),
        ("asdf", 0, 0x4158_72f5_99ce_a71e),
        (sentence, 0, 0x02a2_e854_70d6_fd96),
        ("", 123, 0xe0db_84de_91f3_e198),
    ] {
        assert_eq!(xxh64(text.as_bytes(), seed), sum, "{text:?}, seed {seed}");
    }
    assert_eq!(fold(0xef46_db37_51d8_e999), 0xef46_db37 ^ 0x51d8_e999);
}

#[test]
fn fingerprint_ignores_carriage_returns_only() {
    let of = |a: (&str, &str), b: (&str, &str)| {
        fingerprint(&[(a.0, a.1.as_bytes()), (b.0, b.1.as_bytes())])
    };
    let (a, b) = (("a.rs", "one\ntwo\n"), ("b.rs", "three"));
    assert_eq!(of(a, b), of(("a.rs", "one\r\ntwo\r\n"), b));
    assert_ne!(of(a, b), of(a, ("b.rs", "four")));
    assert_ne!(of(a, b), of(a, ("c.rs", "three")));
    assert_ne!(of(a, b), of(("a.rs", "one\ntwo\nt"), ("b.rs", "hree")));
}

#[test]
fn fingerprint_covers_every_source_file() {
    let folder = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let list = std::fs::read_to_string(folder.join("rules.rs")).expect("rules.rs");
    for entry in std::fs::read_dir(folder).expect("folder") {
        let name = entry.expect("entry").file_name();
        let name = name.to_string_lossy();
        assert!(list.contains(&format!("\n    \"{name}\",")), "{name}");
    }
}

#[test]
fn split_mix_matches_foreign_reference_values() {
    let mut state = 1_234_567_u64;
    for expected in [
        6_457_827_717_110_365_317,
        3_203_168_211_198_807_973,
        9_817_491_932_198_370_423,
        4_593_380_528_125_082_431,
        16_408_922_859_458_223_821,
    ] {
        state = state.wrapping_add(0x9e37_79b9_7f4a_7c15);
        assert_eq!(mix(state), expected);
    }
    let mut rng = Rng::new(1_234_567 ^ 0x9e37_79b9_7f4a_7c15);
    let first = [rng.draw(), rng.draw(), rng.draw()];
    assert_eq!(first, [1_503_580_183, 745_795_716, 2_285_812_965]);
}

#[test]
fn chance_stays_within_both_ends() {
    let mut rng = Rng::new(1);
    let drawn: Vec<i32> = (0..1000).map(|_| rng.range(-2, 2)).collect();
    for value in -2..=2 {
        assert!(drawn.contains(&value), "{value}");
    }
    assert!(drawn.iter().all(|value| (-2..=2).contains(value)));
    assert_eq!(rng.range(5, 5), 5);
}

#[test]
#[should_panic(expected = "low <= high")]
fn chance_refuses_swapped_ends() {
    Rng::new(1).range(5, 3);
}

/// True sine and cosine of all angles in units of 10^-15, by turning a vector step by step.
fn true_circle() -> Vec<(i128, i128)> {
    const ONE: i128 = 1_000_000_000_000_000;
    // Sine and cosine of a 1024th of a turn.
    const STEP: (i128, i128) = (6_135_884_649_154, 999_981_175_282_601);
    let mut circle = vec![(0, ONE)];
    for angle in 1..=1024 {
        let (sin, cos) = circle[angle - 1];
        circle.push((
            (sin * STEP.1 + cos * STEP.0) / ONE,
            (cos * STEP.1 - sin * STEP.0) / ONE,
        ));
    }
    // Back at the start: the steps add up to less than one billionth.
    let (sin, cos) = circle[1024];
    assert!(sin.abs() < ONE / 1_000_000_000 && (cos - ONE).abs() < ONE / 1_000_000_000);
    circle
}

#[test]
fn sine_is_exact_at_quarters_and_symmetric() {
    assert_eq!([0, 256, 512, 768].map(sin), [0, 1024, 0, -1024]);
    assert_eq!([0, 256, 512, 768].map(cos), [1024, 0, -1024, 0]);
    for angle in 0..TURN {
        assert_eq!(sin(-angle), -sin(angle), "{angle}");
        assert_eq!(sin(512 - angle), sin(angle), "{angle}");
        assert_eq!(sin(angle + 3 * TURN), sin(angle), "{angle}");
    }
}

#[test]
fn sine_stays_within_its_error_bound() {
    for (angle, truth) in [(85, 510), (128, 724), (171, 888)] {
        assert!((sin(angle) - truth).abs() <= 5, "{angle}");
    }
    for (angle, &(truth, _)) in true_circle().iter().enumerate() {
        let error = i128::from(sin(angle as i32)) * 1_000_000_000_000_000 - truth * 1024;
        assert!(error.abs() <= 5_290_000_000_000_000, "{angle}: {error}");
    }
}

#[test]
fn heading_is_exact_on_axes_and_diagonals() {
    for (dx, dy, angle) in [
        (0, 1, 0),
        (1, 1, 128),
        (1, 0, 256),
        (1, -1, 384),
        (0, -1, 512),
        (-1, -1, 640),
        (-1, 0, 768),
        (-1, 1, 896),
    ] {
        assert_eq!(heading(dx, dy), angle, "{dx}, {dy}");
        assert_eq!(heading(dx * 262_144, dy * 262_144), angle, "{dx}, {dy}");
    }
}

#[test]
fn heading_stays_within_its_error_bound() {
    for (dx, dy, truth) in [(1, 2, 76), (2, 1, 180), (1, 3, 52)] {
        assert!((heading(dx, dy) - truth).abs() <= 3, "{dx}, {dy}");
    }
    for (truth, &(sin, cos)) in true_circle().iter().enumerate() {
        // A vector of 200,000 units.
        let angle = heading((sin / 5_000_000_000) as i32, (cos / 5_000_000_000) as i32);
        let error = (angle - truth as i32).rem_euclid(TURN);
        assert!(error.min(TURN - error) <= 3, "{truth}: {angle}");
    }
}

#[test]
fn distances_fit_a_map_of_256_tiles() {
    let (start, end) = (Point::new(0, 0), Point::new(262_144, 262_144));
    assert_eq!(start.dist2(end), 1 << 37);
    assert_eq!(start.dist(end), 370_727);
    assert_eq!(start.dist(Point::new(3072, 4096)), 5120);
    assert!(start.within(end, 370_728) && !start.within(end, 370_727));
    assert_eq!(start.towards(end, 370_727), end);
    let half = start.towards(end, 185_363);
    assert!(
        (half.x - 131_072).abs() <= 1 && half.x == half.y,
        "{half:?}"
    );
}

#[test]
#[should_panic(expected = "overflow")]
fn overflow_stops_in_every_kind_of_build() {
    let far = std::hint::black_box(i32::MAX);
    Point::new(far, 0).dist2(Point::new(-1, 0));
}
