//! The moat of the computer in whole matches: no puddles, and nobody pays for the art without room
//! for it. `docs/research/Task_18-research.md`, section 7.

#[path = "common/research.rs"]
mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{CASTLE_SIZE, Difficulty, Kind, MINUTE, WallPart};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::research::Advance;
use common::{grant, put, running};
use std::collections::BTreeSet;
use std::ops::Range;

const LEVELS: [Difficulty; 2] = [Difficulty::Medium, Difficulty::Hard];

struct Ditch {
    knows: bool,
    /// Tiles of every connected piece of it.
    parts: Vec<usize>,
}

/// What Quendelstein has ever dug in a match of two computers, against Sturmhut.
fn ditch(seed: u32, level: Difficulty, limit: i32) -> Ditch {
    let lineup = Lineup {
        difficulty: Some(level),
        rival: Some(level),
        houses: Houses::new(House::Sturmhut, House::Quendelstein),
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_research(land, seed, lineup);
    let size = sim.map.size;
    let mut tiles = BTreeSet::<i32>::new();
    while sim.winner.is_none() && sim.tick < limit {
        sim.tick();
        sim.events.clear();
        if sim.tick % 100 == 0 {
            let research = sim.research.as_ref().expect("research");
            let all = research.strongholds.moats.iter();
            tiles.extend(all.flat_map(|moat| moat.tiles.iter().map(|&tile| tile as i32)));
        }
    }
    let knows = sim.has(1, Advance::Moat);
    let mut parts = Vec::new();
    while let Some(first) = tiles.pop_first() {
        let (mut open, mut count) = (vec![first], 0);
        while let Some(tile) = open.pop() {
            count += 1;
            let around = [tile - 1, tile + 1, tile - size, tile + size];
            open.extend(around.into_iter().filter(|next| tiles.remove(next)));
        }
        parts.push(count);
    }
    Ditch { knows, parts }
}

/// Three in a row at least would be better still, but between the houses of the town in
/// `research_practice.rs` that leaves fewer than the twenty tiles asked for there.
#[test]
fn nobody_digs_puddles() {
    let mut dug = 0;
    for level in LEVELS {
        for seed in 1_814_910..1_814_913 {
            let ditch = ditch(seed, level, 40 * MINUTE);
            println!("{level:?} {seed}: knows {} {:?}", ditch.knows, ditch.parts);
            assert!(ditch.parts.iter().all(|&tiles| tiles >= 2));
            dug += ditch.parts.iter().sum::<usize>();
        }
    }
    assert!(dug > 0, "nobody digs at all");
}

/// Its houses stand close around the ring, so there is no room for a moat. The art of walls brings
/// it nothing else, and it goes on with trade at once.
#[test]
fn nobody_studies_walls_without_room_for_a_moat() {
    for level in LEVELS {
        for is_built_up in [false, true] {
            let lineup = Lineup {
                difficulty: Some(level),
                rival: None,
                houses: Houses::new(House::Sturmhut, House::Quendelstein),
            };
            let land = Land::new(Land::SMALL, 2).expect("possible land");
            let mut sim = Sim::with_research(land, 1_814_901, lineup);
            for kind in [
                Kind::Woodcutter,
                Kind::Garden,
                Kind::Garden,
                Kind::House,
                Kind::Market,
                Kind::Scriptorium,
            ] {
                put(&mut sim, 1, kind);
            }
            sim.map.heights.fill(100);
            sim.map.terrain.fill(Terrain::Grass);
            let (x, y) = sim.map.castles[1];
            sim.put_piece(1, x + 2, y + 11, WallPart::PalisadeGate);
            if is_built_up {
                // Every third tile around the ring is taken.
                let far = CASTLE_SIZE + 4;
                for step in (-5..=far).step_by(3).chain([far]) {
                    for (dx, dy) in [(step, -5), (step, far), (-5, step), (far, step)] {
                        sim.map.terrain[((y + dy) * sim.map.size + x + dx) as usize] =
                            Terrain::Stone;
                    }
                }
            }
            grant(&mut sim, 1, &[Advance::Smithcraft]);
            sim.players[1].goods = [0, 0, 0, 100, 1000];
            for _ in 0..50 {
                sim.tick();
            }
            let next = running(&sim, 1).map(|project| project.advance);
            let wanted = if is_built_up {
                Advance::MarketOrder
            } else {
                Advance::MasonsLodge
            };
            assert_eq!(next, Some(wanted), "{level:?}, built up: {is_built_up}");
        }
    }
}

/// It gets there without a market of its own, too.
#[test]
fn whoever_skips_walls_wants_a_market() {
    let lineup = Lineup {
        difficulty: Some(Difficulty::Hard),
        rival: None,
        houses: Houses::new(House::Sturmhut, House::Quendelstein),
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    for is_built_up in [false, true] {
        let mut sim = Sim::with_research(land, 1_814_901, lineup);
        sim.map.heights.fill(100);
        let terrain = if is_built_up {
            Terrain::Stone
        } else {
            Terrain::Grass
        };
        sim.map.terrain.fill(terrain);
        let (x, y) = sim.map.castles[1];
        sim.put_piece(1, x + 2, y + 11, WallPart::PalisadeGate);
        grant(&mut sim, 1, &[Advance::Smithcraft]);
        let words = sim.town_plan_words();
        let kinds = words[22..].as_chunks::<4>().0;
        let wants = kinds.iter().any(|need| need[0] == Kind::Market.id());
        assert_eq!(wants, is_built_up);
    }
}

fn seeds() -> Range<u32> {
    let range = std::env::var("RESEARCH_SEEDS").unwrap_or_else(|_| "1814000-1814004".into());
    let (from, to) = range.split_once('-').expect("from-to");
    from.parse().expect("from")..to.parse().expect("to")
}

/// `RESEARCH_SEEDS=1814000-1814004 cargo test --release --test research_ditch -- --ignored
/// --nocapture ditches_report`
#[test]
#[ignore = "long report"]
fn ditches_report() {
    for level in LEVELS {
        let all: Vec<Ditch> = seeds()
            .map(|seed| ditch(seed, level, 90 * MINUTE))
            .collect();
        for ditch in &all {
            println!("{level:?}: knows {} {:?}", ditch.knows, ditch.parts);
        }
        let parts: Vec<usize> = all.iter().flat_map(|ditch| ditch.parts.clone()).collect();
        let short = parts.iter().filter(|&&tiles| tiles < 2).count();
        let knowing = all.iter().filter(|ditch| ditch.knows).count();
        println!(
            "{level:?}: {knowing} of {} know it, {} tiles in {} parts, {short} single",
            all.len(),
            parts.iter().sum::<usize>(),
            parts.len()
        );
    }
}
