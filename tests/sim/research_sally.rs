//! An encircled computer that is stormed at the same time: it may fall upon the ring, but never
//! leaves its castle to whoever strikes at it. Each scene is played with and without the art of
//! encirclement on the side of the player, who does the same in both.
//! `docs/research/Task_18-research.md`, section 7.

#[path = "common/research.rs"]
mod common;

use auenzwist_sim::data::command;
use auenzwist_sim::data::{
    Difficulty, GateMode, Kind, MINUTE, Order, Reason, SECOND, Troop, WallPart,
};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::Point;
use auenzwist_sim::research::Advance;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::{Foe, Sim, pack_tile};
use common::grant;

const LEVELS: [Difficulty; 2] = [Difficulty::Medium, Difficulty::Hard];
const CASTLE: i32 = 7;
/// Tiles between the castle and its fence.
const MARGIN: i32 = 4;
/// The ring, as steps from the middle of the castle: north, east, south, west.
const SIDES: [(i32, i32); 4] = [(0, -15), (15, 0), (0, 15), (-15, 0)];

type Tile = (i32, i32);

/// Level grass without goods, where the player knows encirclement or not.
fn field(difficulty: Difficulty, is_ring: bool) -> Sim {
    let lineup = Lineup {
        difficulty: Some(difficulty),
        rival: None,
        houses: Houses::new(House::Quendelstein, House::Sturmhut),
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_research(land, 1_814_900, lineup);
    grant(&mut sim, 0, &[Advance::Smithcraft]);
    if is_ring {
        grant(&mut sim, 0, &[Advance::Encirclement]);
    }
    grant(&mut sim, 1, &[Advance::Smithcraft]);
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    renew(&mut sim);
    sim.players[0].goods = [2000; 5];
    sim.players[1].goods = [0; 5];
    sim
}

/// Any change of buildings makes the simulation work out the ground again.
fn renew(sim: &mut Sim) {
    let id = sim.add_building(0, Kind::House, 1, 1, 0, true);
    sim.command(0, command::DEMOLISH, id, 0, 0, 0);
}

fn middle(sim: &Sim) -> Tile {
    sim.castle(1).expect("castle").center().tile()
}

fn stand(sim: &mut Sim, owner: usize, kind: Troop, (x, y): Tile) -> i32 {
    sim.spawn_squad(owner, kind, Point::tile_center(x, y))
}

/// So many squads on each side, who hold their place.
fn ring(sim: &mut Sim, counts: [i32; 4]) -> [Vec<i32>; 4] {
    let (x, y) = middle(sim);
    let mut at = 0;
    SIDES.map(|(dx, dy)| {
        let count = counts[at];
        at += 1;
        let places = (0..count).map(|nth| if dx == 0 { (4 * nth, 0) } else { (0, 4 * nth) });
        let all = places.map(|(ax, ay)| {
            let id = stand(sim, 0, Troop::Spearman, (x + dx + ax, y + dy + ay));
            sim.command(0, command::HOLD, id, 1, 0, 0);
            id
        });
        all.collect()
    })
}

fn knights(sim: &mut Sim) {
    let (x, y) = middle(sim);
    for dx in [-3, 0, 3] {
        stand(sim, 1, Troop::FootKnight, (x + dx, y + 6));
    }
}

fn storm(sim: &mut Sim, squads: &[i32]) {
    let castle = sim.castle(1).expect("castle").id;
    for &id in squads {
        sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
    }
}

fn run(sim: &mut Sim, ticks: i32, mut each: impl FnMut(&mut Sim)) {
    for _ in 0..ticks {
        if sim.winner.is_some() {
            return;
        }
        sim.tick();
        sim.events.clear();
        each(sim);
    }
}

/// Health of the castle, 0 once it fell.
fn health(sim: &Sim) -> i32 {
    sim.castle(1).map_or(0, |castle| castle.hp.max(0))
}

/// The ring may make it harder, but nobody leaves the castle alone for it.
fn compare(what: &str, play: impl Fn(Difficulty, bool) -> i32) {
    compare_to(70, what, play);
}

/// With the ring so many hundredths of the castle are left of what is left without it.
fn compare_to(share: i32, what: &str, play: impl Fn(Difficulty, bool) -> i32) {
    for difficulty in LEVELS {
        let [open, closed] = [false, true].map(|is_ring| play(difficulty, is_ring));
        println!("{what}, {difficulty:?}: {open} without, {closed} with the ring");
        assert!(
            closed * 100 >= open * share,
            "{what}, {difficulty:?}: {closed} instead of {open}"
        );
    }
}

#[test]
fn nobody_storms_the_castle_while_its_guard_falls_upon_the_ring() {
    compare("two of the ring storm", |difficulty, is_ring| {
        let mut sim = field(difficulty, is_ring);
        let sides = ring(&mut sim, [1, 2, 2, 2]);
        knights(&mut sim);
        run(&mut sim, 8 * SECOND, |_| {});
        assert_eq!(sim.is_encircled(1), is_ring);
        storm(&mut sim, &sides[2]);
        run(&mut sim, 3 * MINUTE, |_| {});
        health(&sim)
    });
}

#[test]
fn a_guard_that_cannot_reach_the_weakest_side_does_not_stand_idle() {
    compare("behind water", |difficulty, is_ring| {
        let mut sim = field(difficulty, is_ring);
        let (x, y) = middle(&sim);
        // A pond around whoever holds the north.
        let size = sim.map.size;
        for dy in -5_i32..=5 {
            for dx in -7_i32..=7 {
                if dx.abs() >= 6 || dy.abs() >= 4 {
                    let tile = (y - 16 + dy) * size + x + dx;
                    sim.map.terrain[tile as usize] = Terrain::Water;
                }
            }
        }
        renew(&mut sim);
        let sides = ring(&mut sim, [1, 2, 2, 2]);
        knights(&mut sim);
        run(&mut sim, 8 * SECOND, |_| {});
        assert_eq!(sim.is_encircled(1), is_ring);
        storm(&mut sim, &sides[2]);
        run(&mut sim, 3 * MINUTE, |_| {});
        health(&sim)
    });
}

/// Whichever side storms, and whenever. Whoever is out against the ring by then first has to come
/// back, so the castle may suffer more, but never falls for it.
#[test]
fn it_holds_out_against_every_side_at_any_time() {
    for wait in [6, 12, 20, 40] {
        for storming in 0..4 {
            let what = format!("side {storming} after {wait} s");
            compare_to(50, &what, |difficulty, is_ring| {
                let mut sim = field(difficulty, is_ring);
                let mut counts = [2; 4];
                counts[(storming + 2) % 4] = 1;
                let sides = ring(&mut sim, counts);
                knights(&mut sim);
                run(&mut sim, wait * SECOND, |_| {});
                storm(&mut sim, &sides[storming]);
                run(&mut sim, 3 * MINUTE, |_| {});
                health(&sim)
            });
        }
    }
}

/// Part of the army is away, and knights storm while spearmen hold the ring.
#[test]
fn knights_before_the_castle_meet_its_guard() {
    compare("knights", |difficulty, is_ring| {
        let mut sim = field(difficulty, is_ring);
        ring(&mut sim, [2; 4]);
        knights(&mut sim);
        let (x, y) = middle(&sim);
        let storming = [-4, 4].map(|dx| stand(&mut sim, 0, Troop::FootKnight, (x + dx, y + 24)));
        run(&mut sim, 8 * SECOND, |_| {});
        storm(&mut sim, &storming);
        run(&mut sim, 4 * MINUTE, |_| {});
        health(&sim)
    });
}

/// If the weakest side is out of reach, they fall upon the next one.
#[test]
fn the_weakest_side_is_the_weakest_within_reach() {
    for difficulty in LEVELS {
        let mut sim = field(difficulty, true);
        let (x, y) = middle(&sim);
        let size = sim.map.size;
        for dy in -5_i32..=5 {
            for dx in -7_i32..=7 {
                if dx.abs() >= 6 || dy.abs() >= 4 {
                    let tile = (y - 16 + dy) * size + x + dx;
                    sim.map.terrain[tile as usize] = Terrain::Water;
                }
            }
        }
        renew(&mut sim);
        let sides = ring(&mut sim, [1, 3, 2, 3]);
        knights(&mut sim);
        let mut is_out = false;
        run(&mut sim, 25 * SECOND, |sim| {
            let mut own = sim.squads.iter().filter(|squad| squad.owner == 1);
            is_out |= own.all(|squad| {
                let is_there = |&id: &i32| squad.goal == Some(Foe::Squad(id));
                squad.order == Order::Attack && sides[2].iter().any(is_there)
            });
        });
        assert!(is_out, "{difficulty:?}: nobody went out");
    }
}

#[test]
fn a_ring_around_a_fence_does_not_open_it_to_rams() {
    compare("rams at the fence", |difficulty, is_ring| {
        let mut sim = field(difficulty, is_ring);
        let (x, y) = sim.map.castles[1];
        let (low, high) = (-MARGIN, CASTLE - 1 + MARGIN);
        for dy in low..=high {
            for dx in low..=high {
                if dx == low || dx == high || dy == low || dy == high {
                    let is_gate = dy == high && dx == CASTLE / 2 - 1;
                    let part = if is_gate {
                        WallPart::PalisadeGate
                    } else {
                        WallPart::Palisade
                    };
                    sim.put_piece(1, x + dx, y + dy, part);
                }
            }
        }
        ring(&mut sim, [1, 2, 2, 2]);
        knights(&mut sim);
        for dx in [0, 6] {
            let at = (x + dx, y + high + 7);
            let crew = stand(&mut sim, 0, Troop::Sapper, at);
            let tile = ((y + high) * sim.map.size + x + dx) as u32;
            let goal = sim.walls.pieces.iter().find(|piece| piece.tile == tile);
            let goal = goal.expect("a piece").id;
            let (kind, place) = (GearKind::Ram.id(), pack_tile(at));
            let done = sim.command(0, command::BUILD_GEAR, crew, kind, place, goal);
            assert_eq!(done, Reason::Ok);
        }
        run(&mut sim, 3 * MINUTE, |sim| {
            // Whoever has broken in goes on to the castle.
            if sim.tick % (10 * SECOND) == 0 && sim.tick > MINUTE {
                let idle = sim.squads.iter().filter(|squad| {
                    squad.owner == 0 && squad.kind == Troop::Sapper && squad.order == Order::Idle
                });
                let idle: Vec<i32> = idle.map(|squad| squad.id).collect();
                storm(sim, &idle);
            }
        });
        health(&sim)
    });
}

/// Archers of the ring behind a fence of their own, while others strike at the castle.
#[test]
fn a_fenced_side_does_not_draw_the_guard_away() {
    compare("archers behind a fence", |difficulty, is_ring| {
        let mut sim = field(difficulty, is_ring);
        let sides = ring(&mut sim, [0, 2, 2, 2]);
        let (x, y) = middle(&sim);
        let archers = stand(&mut sim, 0, Troop::Archer, (x, y - 15));
        sim.command(0, command::HOLD, archers, 1, 0, 0);
        for dx in -8..=8 {
            sim.put_piece(0, x + dx, y - 12, WallPart::Palisade);
        }
        knights(&mut sim);
        run(&mut sim, 8 * SECOND, |_| {});
        storm(&mut sim, &sides[2]);
        run(&mut sim, 3 * MINUTE, |_| {});
        health(&sim)
    });
}

/// Archers out of reach do not keep a portcullis down for good: its own people have to get through,
/// and an automatic gate lets in no enemy anyway.
#[test]
fn a_fallen_portcullis_rises_with_archers_farther_off() {
    let mut sim = field(Difficulty::Hard, false);
    grant(&mut sim, 1, &[Advance::MasonsLodge, Advance::Portcullis]);
    let (x, y) = sim.map.castles[1];
    sim.put_piece(1, x + 3, y + 11, WallPart::PalisadeGate);
    let gate = sim.walls.pieces[0].id;
    let archers = stand(&mut sim, 0, Troop::Archer, (x + 3, y + 23));
    sim.command(0, command::HOLD, archers, 1, 0, 0);
    let fell = sim.command(1, command::DROP_GATE, gate, 0, 0, 0);
    assert_eq!(fell, Reason::Ok);
    run(&mut sim, MINUTE, |_| {});
    assert_eq!(sim.walls.pieces[0].mode, GateMode::Automatic);
    assert!(sim.squad(archers).is_some(), "they are still there");
}
