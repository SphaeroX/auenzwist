//! The computer and walls: its own palisade, and what it does before the wall of a player.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, MINUTE, Order, Reason, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::path::FAR;
use auenzwist_sim::walls::WallPart;
use walls::{assert_nobody_in_walls, order, way};

fn on_small_land(seed: u32, difficulty: Difficulty) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    Sim::on(land, seed, Some(difficulty))
}

/// The tile before the gate of a castle.
fn before(sim: &Sim, player: usize) -> (i32, i32) {
    let (x, y) = sim.map.castles[player];
    (x + 3, y + 8)
}

/// Whether the way from castle to castle is closed for the first player.
fn is_closed(sim: &Sim) -> bool {
    way(sim, 0, before(sim, 0), before(sim, 1)) == FAR
}

/// It pays every piece, never locks itself in, and most castles stand behind a ring at last.
#[test]
fn the_medium_computer_puts_a_ring_with_a_gate_around_its_castle() {
    let rings: Vec<(bool, bool)> = std::thread::scope(|scope| {
        let matches: Vec<_> = (1..=12)
            .map(|seed| {
                scope.spawn(move || {
                    let mut sim = on_small_land(seed, Difficulty::Medium);
                    let (mut has_ring, mut has_closed) = (false, false);
                    while sim.tick < 22 * MINUTE {
                        sim.tick();
                        // Neither castle falls, so that there is time enough.
                        for castle in sim.buildings.iter_mut() {
                            if castle.kind == Kind::Castle {
                                castle.hp = castle.kind.data().hp;
                            }
                        }
                        if sim.tick % 50 != 0 {
                            continue;
                        }
                        assert_nobody_in_walls(&sim);
                        has_ring |= sim.walls.pieces.iter().any(|p| p.part.is_gate());
                        has_closed |= is_closed(&sim);
                        let out = way(&sim, 1, before(&sim, 1), before(&sim, 0));
                        assert_ne!(out, FAR, "{seed}: locked in at {}", sim.tick);
                    }
                    let own = sim.walls.pieces.iter().all(|piece| {
                        let is_light = !piece.part.data().has_crown;
                        piece.owner == 1 && is_light
                    });
                    assert!(own, "only a palisade");
                    (has_ring, has_closed)
                })
            })
            .collect();
        matches
            .into_iter()
            .map(|m| m.join().expect("match"))
            .collect()
    });
    let count = |is_it: &dyn Fn(&(bool, bool)) -> bool| rings.iter().filter(|r| is_it(r)).count();
    let (with_gate, closed) = (count(&|r| r.0), count(&|r| r.1));
    println!("{with_gate} gates, {closed} closed rings of 12");
    assert!(with_gate >= 6 && closed >= 5, "{with_gate}, {closed}");
}

#[test]
fn the_easy_computer_builds_no_walls() {
    let mut sim = on_small_land(3, Difficulty::Easy);
    while sim.tick < 20 * MINUTE && sim.winner.is_none() {
        sim.tick();
    }
    assert!(sim.walls.pieces.is_empty());
}

/// An army before a closed ring breaks it instead of standing around, and takes the castle.
#[test]
fn an_army_breaks_through_a_closed_ring() {
    for part in [WallPart::Palisade, WallPart::Wall] {
        let mut sim = on_small_land(4, Difficulty::Hard);
        let (x, y) = sim.map.castles[0];
        for row in y - 4..=y + 11 {
            for column in x - 4..=x + 11 {
                let is_edge = row == y - 4 || row == y + 11 || column == x - 4 || column == x + 11;
                let tile = (row * sim.map.size + column) as usize;
                if is_edge && sim.view(0)[tile] > 0 {
                    sim.put_piece(0, column, row, part);
                }
            }
        }
        assert!(is_closed(&sim), "{part:?}");
        let mut fell = None;
        while sim.winner.is_none() && sim.tick < 40 * MINUTE {
            sim.tick();
            if !sim.walls.rubble.is_empty() && fell.is_none() {
                fell = Some(sim.tick / MINUTE);
            }
        }
        println!(
            "{part:?}: breach in minute {fell:?}, end in {}",
            sim.tick / MINUTE
        );
        assert!(fell.is_some(), "{part:?}");
        assert_eq!(sim.winner, Some(1), "{part:?}");
    }
}

/// Orders against a building behind a closed wall lead to the wall and then on.
#[test]
fn an_attack_on_a_building_goes_through_the_wall() {
    let mut sim = walls::level(128);
    walls::ring(&mut sim, 0, (64, 64), 6, WallPart::Palisade);
    let house = sim.add_building(0, Kind::House, 64, 64, 0, true);
    let id = walls::squad(&mut sim, 1, Troop::Sapper, (64, 80));
    let answer = order(&mut sim, 1, command::ATTACK_BUILDING, [id, house, 0]);
    assert_eq!(answer, Reason::Ok);
    let mut steps = 0;
    while sim.building(house).is_some() {
        sim.tick();
        steps += 1;
        assert!(steps < 6000, "{:?}", sim.squads);
    }
    assert_eq!(sim.walls.rubble.len(), 1, "one hole is enough");
    walls::run(&mut sim, 30);
    assert_eq!(sim.squads[0].order, Order::Idle);
}
