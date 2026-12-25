//! Saves of matches on new lands. The land is not saved, only its seed, size and seats.

use auenzwist_sim::checksum::{fold, xxh64};
use auenzwist_sim::data::Difficulty;
use auenzwist_sim::map::Land;
use auenzwist_sim::{Part, SaveProblem, Sim};

/// Header of a save, then length and sum of the first section.
const SETUP: usize = 4;

fn played(size: i32, seats: i32) -> Sim {
    let land = Land::new(size, seats).expect("possible land");
    let mut sim = Sim::on(land, 77, Some(Difficulty::Hard));
    for _ in 0..1500 {
        sim.tick();
    }
    sim
}

/// Writes a word of the first section and corrects its sum.
fn with_word(save: &[i32], at: usize, word: i32) -> Vec<i32> {
    let mut save = save.to_vec();
    let length = save[2] as usize;
    save[SETUP + at] = word;
    let content = &save[SETUP..SETUP + length];
    let bytes: Vec<u8> = content.iter().flat_map(|word| word.to_le_bytes()).collect();
    save[3] = fold(xxh64(&bytes, 0)).cast_signed();
    save
}

/// Where size and seats are, whatever stands before them.
fn place_of_land(save: &[i32], size: i32, seats: i32) -> usize {
    let setup = &save[SETUP..SETUP + save[2] as usize];
    let place = setup.windows(2).position(|pair| pair == [size, seats]);
    place.expect("size and seats in the save")
}

#[test]
fn a_match_goes_on_after_loading_as_if_nothing_had_happened() {
    for (size, seats) in [(96, 2), (128, 2), (128, 4), (256, 3)] {
        let mut sim = played(size, seats);
        let save = sim.save();
        let mut loaded = Sim::load(&save).expect("load");
        assert_eq!(loaded.map.size, size);
        assert_eq!(loaded.map.starts, sim.map.starts);
        assert_eq!(loaded.map.markets, sim.map.markets);
        assert_eq!(loaded.map.flow, sim.map.flow);
        assert_eq!(loaded.save(), save);
        for _ in 0..1000 {
            sim.tick();
            loaded.tick();
        }
        assert_eq!(loaded.checksums(), sim.checksums(), "{size}, {seats}");
    }
}

#[test]
fn a_land_that_does_not_exist_is_refused() {
    let save = played(128, 3).save();
    let size = place_of_land(&save, 128, 3);
    // A huge size must not take memory either.
    for (at, word) in [(size, 0), (size, -1), (size, 127), (size, i32::MAX)] {
        let problem = Sim::load(&with_word(&save, at, word)).err();
        assert_eq!(problem, Some(SaveProblem::Damaged), "size {word}");
    }
    for seats in [0, 1, 5, -2, i32::MAX] {
        let problem = Sim::load(&with_word(&save, size + 1, seats)).err();
        assert_eq!(problem, Some(SaveProblem::Damaged), "seats {seats}");
    }
}

#[test]
fn another_land_with_the_same_seed_is_another_map() {
    let save = played(128, 3).save();
    let size = place_of_land(&save, 128, 3);
    for (at, word) in [(size, 256), (size + 1, 2), (size + 1, 4)] {
        let problem = Sim::load(&with_word(&save, at, word)).err();
        assert_eq!(problem, Some(SaveProblem::OtherMap), "{word}");
    }
}

#[test]
fn seed_size_and_seats_all_change_the_checksum_of_the_map() {
    let sum = |size, seats, seed| {
        let land = Land::new(size, seats).expect("possible land");
        Sim::on(land, seed, None).checksums().words()[1]
    };
    let all = [
        sum(96, 2, 1),
        sum(128, 2, 1),
        sum(128, 2, 2),
        sum(128, 3, 1),
        sum(128, 4, 1),
        sum(256, 2, 1),
    ];
    for (at, one) in all.iter().enumerate() {
        assert!(!all[..at].contains(one), "{all:?}");
    }
}

/// Written out here once more: whatever the sum left out, it would differ from this one.
#[test]
fn the_checksum_of_a_new_land_covers_everything_a_map_has() {
    for (size, seats) in [(128, 3), (256, 2)] {
        let land = Land::new(size, seats).expect("possible land");
        let sim = Sim::on(land, 9, None);
        let map = &sim.map;
        let mut words: Vec<i32> = map.terrain.iter().map(|&terrain| terrain as i32).collect();
        words.extend(&map.heights);
        words.extend(map.castles.iter().flat_map(|&(x, y)| [x, y]));
        words.push(size);
        for places in [&map.starts, &map.markets] {
            words.push(places.len() as i32);
            words.extend(places.iter().flat_map(|&(x, y)| [x, y]));
        }
        words.extend(map.flow.iter().map(|&course| i32::from(course)));
        let (tiles, corners) = (size * size, (size + 1) * (size + 1));
        let places = 4 + 1 + (1 + 2 * seats) + (1 + 2 * 3);
        assert_eq!(words.len() as i32, 2 * tiles + corners + places);
        let bytes: Vec<u8> = words.iter().flat_map(|word| word.to_le_bytes()).collect();
        assert_eq!(sim.checksums().of(Part::Map), fold(xxh64(&bytes, 0)));
    }
}
