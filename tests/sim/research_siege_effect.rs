//! What encirclement takes from a grown town, also from one with stores outside the ring.
//! `docs/research/Task_18-research.md`, section 5.3, K5b.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::blockade::RING;
use auenzwist_sim::data::{FOOD, Kind, MINUTE, Troop, WOOD};
use auenzwist_sim::houses::Lineup;
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use builder::{Builder, STYLES};

const SEEDS: [u32; 4] = [3, 11, 29, 47];

/// A town after a quarter of an hour, with so many stores beyond the ring.
fn town(seed: u32, outer: usize) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_research(land, seed, Lineup::default());
    let player = Builder {
        knights: false,
        refills: false,
        peace: true,
        style: STYLES[0],
    };
    while sim.tick < 15 * MINUTE {
        player.think(&mut sim);
        sim.tick();
        sim.events.clear();
    }
    let castle = sim.castle(0).expect("castle").center();
    let mut built = 0;
    // Near the workplaces at the edge, where a player would want them.
    let size = Kind::Storehouse.data().size;
    let mut places: Vec<(i64, i32, i32)> = Vec::new();
    for y in 1..sim.map.size - size {
        for x in 1..sim.map.size - size {
            let middle = Point::new(x * UNIT + size * UNIT / 2, y * UNIT + size * UNIT / 2);
            if !middle.within(castle, RING) && middle.within(castle, RING + 6 * UNIT) {
                let works = sim.buildings.iter().filter(|b| b.owner == 0);
                let works = works.filter(|b| b.kind.data().workers > 0);
                let near = works.map(|b| b.center().dist2(middle)).min();
                places.push((near.expect("works"), x, y));
            }
        }
    }
    places.sort_unstable();
    for (_, x, y) in places {
        // The ways of the rules, without their price.
        sim.players[0].goods[WOOD] += 200;
        sim.players[0].goods[1] += 200;
        let goods = sim.players[0].goods;
        if built < outer && sim.can_place(0, Kind::Storehouse.id(), x, y, 0).id() == 0 {
            sim.add_building(0, Kind::Storehouse, x, y, 0, true);
            built += 1;
        }
        sim.players[0].goods = goods;
        sim.players[0].goods[WOOD] -= 200;
        sim.players[0].goods[1] -= 200;
        if built == outer {
            break;
        }
    }
    sim
}

/// Wood and food that come in within three minutes, with room for all of it.
fn income(mut sim: Sim, is_held: bool) -> i32 {
    let all = [
        Advance::Smithcraft,
        Advance::MarchOrder,
        Advance::SpearWall,
        Advance::FieldCamp,
        Advance::Encirclement,
    ];
    for advance in all {
        sim.research.as_mut().expect("research").houses[1].learn(advance);
    }
    sim.squads.clear();
    sim.soldiers.clear();
    let castle = sim.castle(0).expect("castle").center();
    let mut before = 0;
    let received = |sim: &Sim| sim.players[0].received[WOOD] + sim.players[0].received[FOOD];
    for tick in 0..4 * MINUTE {
        if is_held {
            // Whoever fell is replaced, two squads on each side.
            for (side, (x, y)) in [(0, -1), (1, 0), (0, 1), (-1, 0)].into_iter().enumerate() {
                if sim.squads.len() <= side {
                    let at = Point::new(castle.x + x * 13 * UNIT, castle.y + y * 13 * UNIT);
                    sim.spawn_squad(1, Troop::Spearman, at);
                }
            }
            for man in &mut sim.soldiers {
                man.hp = man.hp.max(1000);
            }
        }
        sim.players[0].goods[WOOD] = 50;
        sim.players[0].goods[FOOD] = 50;
        sim.tick();
        sim.events.clear();
        if tick == MINUTE {
            before = received(&sim);
            assert_eq!(sim.is_encircled(0), is_held);
        }
    }
    received(&sim) - before
}

#[test]
fn a_ring_takes_more_than_a_third_even_with_stores_outside() {
    for outer in [0, 1, 2] {
        let (mut free, mut held) = (0, 0);
        for seed in SEEDS {
            let count = town(seed, outer).buildings.len();
            assert!(count > 10, "a town");
            let (open, shut) = (
                income(town(seed, outer), false),
                income(town(seed, outer), true),
            );
            free += open;
            held += shut;
        }
        assert!(
            held * 3 < free * 2,
            "{outer} stores outside: {free} -> {held}"
        );
    }
}
