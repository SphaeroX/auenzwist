//! The computer never shuts its own people out: its ring of palisades leaves every building a way
//! to the store, also one on the bank of the river.

#[path = "common/builder.rs"]
mod builder;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{CASTLE_SIZE, Difficulty, Kind, MINUTE, Reason, SECOND, Stall, WOOD};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::UNIT;
use auenzwist_sim::walls::WallPart;
use builder::{Builder, STYLES};
use std::collections::BTreeMap;

const PEACEFUL: Builder = Builder {
    knights: true,
    refills: true,
    peace: true,
    style: STYLES[0],
};

/// Longest time that one of its finished buildings had no way, and the pieces of its ring.
fn cut_off(size: i32, seed: u32, difficulty: Difficulty) -> (i32, usize) {
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(difficulty));
    let (mut since, mut longest, mut pieces) = (BTreeMap::new(), 0, 0);
    while sim.tick < 18 * MINUTE && sim.winner.is_none() {
        PEACEFUL.think(&mut sim);
        sim.tick();
        sim.events.clear();
        for building in sim.buildings.iter().filter(|b| b.owner == 1) {
            if building.is_finished() && building.stall == Stall::NoPath {
                let start = *since.entry(building.id).or_insert(sim.tick);
                longest = longest.max(sim.tick - start);
            } else {
                since.remove(&building.id);
            }
        }
        let own = sim.walls.pieces.iter().filter(|piece| piece.owner == 1);
        pieces = pieces.max(own.count());
    }
    (longest, pieces)
}

/// On these lands the ring once ran between a tavern or a house on the bank and the castle.
#[test]
fn its_own_palisade_cuts_no_building_off() {
    let mut rings = 0;
    for (size, seed, difficulty) in [
        (128, 130_353, Difficulty::Medium),
        (128, 130_353, Difficulty::Hard),
        (128, 130_176, Difficulty::Medium),
        (256, 71_055, Difficulty::Medium),
        // Here two parts of the ring were under construction at the same time.
        (256, 920_093, Difficulty::Hard),
    ] {
        let (longest, pieces) = cut_off(size, seed, difficulty);
        println!("{size} {seed} {difficulty:?}: {longest} steps, {pieces} pieces");
        assert!(longest < 10 * SECOND, "{size} {seed} {difficulty:?}");
        rings += i32::from(pieces > 10);
    }
    // It does without only where every ring would shut somebody out.
    assert!(rings >= 1, "{rings}");
}

/// Four tiles across and as far beyond a ring three tiles from the castle, so that a squad comes out of the ring at full
/// breadth instead of standing before a barn.
#[test]
fn nothing_stands_in_the_road_before_its_gate() {
    let mut blocked = Vec::new();
    for seed in 131_000..131_012 {
        for difficulty in [Difficulty::Medium, Difficulty::Hard] {
            let land = Land::new(Land::SMALL, 2).expect("possible land");
            let mut sim = Sim::on(land, seed, Some(difficulty));
            while sim.tick < 15 * MINUTE && sim.winner.is_none() {
                PEACEFUL.think(&mut sim);
                sim.tick();
                sim.events.clear();
            }
            let (x, y) = sim.map.castles[1];
            let (left, top) = (x + CASTLE_SIZE / 2 - 2, y + CASTLE_SIZE);
            let own = sim.buildings.iter().filter(|b| b.owner == 1);
            blocked.extend(own.filter_map(|building| {
                let size = building.kind.data().size;
                let is_in_road = building.x + size > left
                    && building.x < left + 4
                    && building.y + size > top
                    && building.y < top + 7;
                is_in_road.then_some((seed, difficulty, building.kind))
            }));
        }
    }
    assert!(blocked.is_empty(), "{blocked:?}");
}

/// The same rule for everybody: a house at the end of a blind lane between two walls keeps its
/// way, although the walls beside it could never be walked on.
#[test]
fn a_building_in_a_lane_of_walls_is_not_shut_in() {
    let mut sim = walls::level(128);
    let (x, y) = {
        let (x, y) = sim.map.castles[0];
        (x + 1, y + 11)
    };
    for column in x - 2..=x + 6 {
        sim.put_piece(0, column, y - 1, WallPart::Wall);
        sim.put_piece(0, column, y + 2, WallPart::Wall);
    }
    for row in y..=y + 1 {
        sim.put_piece(0, x - 2, row, WallPart::Wall);
    }
    sim.add_building(0, Kind::House, x, y, 0, true);
    walls::run(&mut sim, 1);
    let place = |x| sim.can_place(0, Kind::House.id(), x, y, 0);
    assert_eq!(place(x + 4), Reason::Unreachable);
    assert_eq!(place(x + 8), Reason::Ok, "before the lane");
}

fn grown(seed: u32, difficulty: Difficulty, minutes: i32, mut each: impl FnMut(&Sim)) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(difficulty));
    while sim.tick < minutes * MINUTE && sim.winner.is_none() {
        PEACEFUL.think(&mut sim);
        sim.tick();
        sim.events.clear();
        each(&sim);
    }
    sim
}

/// From what is left over it lays ways for its carriers, one wood for each tile like everybody.
#[test]
fn it_lays_ways_between_its_workplaces_and_its_stores() {
    for difficulty in [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard] {
        for seed in 131_100..131_104 {
            let mut known = 0;
            let sim = grown(seed, difficulty, 18, |sim| {
                let own = sim.stretches.iter().filter(|s| s.owner == 1);
                let tiles: usize = own.map(|stretch| stretch.tiles.len()).sum();
                if tiles > known {
                    // Goods for the next squad and the next building stay in the store.
                    assert!(sim.players[1].goods[WOOD] >= 60, "{seed} {}", sim.tick);
                    known = tiles;
                }
            });
            assert!(known >= 10, "{difficulty:?} {seed}: {known} tiles");
            // Every stretch begins where somebody already walks on a way or comes out of a store.
            let near = |tile: u32, other: u32| {
                let size = sim.map.size as u32;
                let (x, y) = (tile % size, tile / size);
                x.abs_diff(other % size) <= 1 && y.abs_diff(other / size) <= 1
            };
            let stores = sim.buildings.iter().filter(|b| b.kind.data().storage > 0);
            let stores: Vec<u32> = stores
                .flat_map(|b| sim.map.footprint(b.x, b.y, b.kind.data().size))
                .map(|tile| tile as u32)
                .collect();
            for stretch in sim.stretches.iter().filter(|s| s.owner == 1) {
                let others = sim.stretches.iter().filter(|s| s.id != stretch.id);
                let paved = others
                    .flat_map(|s| &s.tiles)
                    .chain(sim.trails.iter().flatten());
                let mut all = paved.chain(&stores);
                assert!(
                    all.any(|other| stretch.tiles.iter().any(|tile| near(*tile, *other))),
                    "{difficulty:?} {seed}: a way from nowhere"
                );
            }
        }
    }
}

/// On its easiest level it once stood still after ten minutes, the same town on every land.
#[test]
fn the_easy_town_still_changes_after_its_first_ten_minutes() {
    let mut towns = std::collections::BTreeSet::new();
    for seed in 131_200..131_208 {
        let early = grown(seed, Difficulty::Easy, 11, |_| ());
        let late = grown(seed, Difficulty::Easy, 20, |_| ());
        let of = |sim: &Sim| {
            let own = sim.buildings.iter().filter(|b| b.owner == 1);
            let mut kinds: Vec<i32> = own.map(|b| b.kind.id()).collect();
            kinds.sort_unstable();
            let ways = sim.stretches.iter().filter(|s| s.owner == 1);
            (kinds, ways.map(|s| s.tiles.len()).sum::<usize>())
        };
        let (early, late) = (of(&early), of(&late));
        assert!(late.0.len() > early.0.len(), "{seed}: {early:?} {late:?}");
        assert!(late.1 > 0, "{seed}: no ways");
        towns.insert(late);
    }
    assert!(towns.len() >= 4, "{towns:?}");
}

/// Of two sites that are equally good for the work it takes the one behind its castle. In tiles,
/// how much further from the hostile castle than its own one its workplaces and houses lie. By the
/// simple rule of the players it is nothing at all.
#[test]
fn its_town_lies_behind_its_castle_rather_than_before_it() {
    let mut behind = Vec::new();
    for seed in 131_300..131_312 {
        let sim = grown(seed, Difficulty::Medium, 9, |_| ());
        let foe = sim.castle(0).expect("castle").center();
        let home = sim.castle(1).expect("castle").center().dist(foe);
        let own = sim.buildings.iter().filter(|b| b.owner == 1);
        let own = own.filter(|b| !matches!(b.kind, Kind::Castle | Kind::Tower));
        let further: Vec<i32> = own.map(|b| b.center().dist(foe) - home).collect();
        behind.push(further.iter().sum::<i32>() / further.len() as i32);
    }
    let mean = behind.iter().sum::<i32>() / behind.len() as i32;
    println!("{mean}: {behind:?}");
    assert!(mean >= UNIT, "{behind:?}");
}
