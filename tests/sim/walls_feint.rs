//! Gates that open and shut in turn send an army to and fro, but not for ever: whoever gets no
//! nearer to his goal for a while trusts no gate any more and breaks through.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, MINUTE, Reason, SECOND, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::walls::{GateMode, WallPart};
use walls::{assert_nobody_in_walls, level, order, ring, run, squad};

const MIDDLE: (i32, i32) = (64, 64);
const REACH: i32 = 9;

struct Town {
    sim: Sim,
    house: i32,
    /// In the north and in the south.
    gates: [i32; 2],
}

/// A house in a ring with two gates, and three hostile squads that want it.
fn town(part: WallPart, kind: Troop) -> Town {
    let mut sim = level(128);
    let (x, y) = MIDDLE;
    ring(&mut sim, 0, MIDDLE, REACH, part);
    let gate = if part == WallPart::Wall {
        WallPart::Gate
    } else {
        WallPart::PalisadeGate
    };
    let gates = [y - REACH, y + REACH].map(|y| sim.put_piece(0, x, y, gate));
    let house = sim.add_building(0, Kind::House, x - 1, y - 1, 0, true);
    let foes = [-5, 0, 5].map(|east| squad(&mut sim, 1, kind, (x + east, y + 17)));
    for id in foes {
        let answer = order(&mut sim, 1, command::ATTACK_BUILDING, [id, house, 0]);
        assert_eq!(answer, Reason::Ok);
    }
    Town { sim, house, gates }
}

fn turn(sim: &mut Sim, gate: i32, mode: GateMode) {
    order(sim, 0, command::SET_GATE, [gate, mode.id(), 0]);
}

/// Steps until the house is gone.
fn storm(town: &mut Town, limit: i32, what: &str, mut each_step: impl FnMut(&mut Sim, [i32; 2])) {
    let start = town.sim.tick;
    while town.sim.building(town.house).is_some() {
        each_step(&mut town.sim, town.gates);
        town.sim.tick();
        assert_nobody_in_walls(&town.sim);
        let took = town.sim.tick - start;
        let lost: i32 = town
            .sim
            .walls
            .pieces
            .iter()
            .map(|p| p.part.data().hp - p.hp)
            .sum();
        assert!(
            took < limit,
            "{what}: the house still stands, {lost} hit points lost"
        );
    }
    println!("{what}: {} s", (town.sim.tick - start) / SECOND);
}

/// The gate nearer to the army is shut, the other one open.
fn shut_the_nearer(sim: &mut Sim, [north, south]: [i32; 2]) {
    let men = || sim.soldiers.iter().filter(|man| man.owner == 1);
    let mean = men().map(|man| man.pos.tile().1).sum::<i32>() / men().count().max(1) as i32;
    let (near, far) = if mean > MIDDLE.1 {
        (south, north)
    } else {
        (north, south)
    };
    turn(sim, near, GateMode::Shut);
    turn(sim, far, GateMode::Open);
}

#[test]
fn two_gates_in_turn_do_not_keep_an_army_out() {
    for (part, limit) in [(WallPart::Palisade, 150), (WallPart::Wall, 240)] {
        for kind in [Troop::Spearman, Troop::Sapper] {
            for pause in [1, 10, 100] {
                let mut town = town(part, kind);
                let what = format!("{part:?}, {kind:?}, every {pause}");
                storm(&mut town, limit * SECOND, &what, |sim, gates| {
                    if sim.tick % pause == 0 {
                        shut_the_nearer(sim, gates);
                    }
                });
            }
        }
    }
}

#[test]
fn one_gate_that_never_rests_does_not_keep_an_army_out() {
    for pause in [1, 5, 10, 20, 40] {
        let mut town = town(WallPart::Palisade, Troop::Spearman);
        let what = format!("one gate, every {pause}");
        storm(&mut town, 150 * SECOND, &what, |sim, [_, south]| {
            if sim.tick % pause == 0 {
                let is_shut = sim.tick / pause % 2 == 0;
                turn(
                    sim,
                    south,
                    if is_shut {
                        GateMode::Shut
                    } else {
                        GateMode::Open
                    },
                );
            }
        });
    }
}

/// A gate that stands open is still the way in, and a breach that others made as well.
#[test]
fn whoever_gets_nearer_breaks_nothing() {
    let mut open = town(WallPart::Palisade, Troop::Spearman);
    let [north, _] = open.gates;
    turn(&mut open.sim, north, GateMode::Open);
    storm(&mut open, 120 * SECOND, "open gate", |_, _| {});
    assert!(open.sim.walls.rubble.is_empty());

    // They hack at the south while a piece in the west falls: everybody goes there.
    let mut breach = town(WallPart::Wall, Troop::Spearman);
    run(&mut breach.sim, 12 * SECOND);
    let west = walls::piece_at(&breach.sim, (MIDDLE.0 - REACH, MIDDLE.1));
    breach.sim.hurt_wall(west, 100_000);
    storm(&mut breach, 90 * SECOND, "breach", |_, _| {});
    assert_eq!(breach.sim.walls.rubble.len(), 1);
}

/// A ring with a gate in the north and one in the south around the castle of a drawn land.
fn besieged(seed: u32, part: WallPart) -> (Sim, [i32; 2]) {
    let land = Land::new(Land::SMALL, 2).expect("land");
    let mut sim = Sim::on(land, seed, Some(Difficulty::Hard));
    let (x, y) = sim.map.castles[0];
    for row in y - 4..=y + 11 {
        for column in x - 4..=x + 11 {
            let is_edge = [y - 4, y + 11].contains(&row) || [x - 4, x + 11].contains(&column);
            let tile = walls::tile(&sim, (column, row));
            if is_edge && sim.view(0)[tile] > 0 {
                sim.put_piece(0, column, row, part);
            }
        }
    }
    let gate = if part == WallPart::Wall {
        WallPart::Gate
    } else {
        WallPart::PalisadeGate
    };
    let gates = [y - 4, y + 11].map(|row| sim.put_piece(0, x + 3, row, gate));
    (sim, gates)
}

/// Every second the gate before the nearest enemy shuts and the other one opens.
fn play_tricks(sim: &mut Sim, [north, south]: [i32; 2]) {
    if sim.tick % SECOND != 0 {
        return;
    }
    let (x, y) = sim.map.castles[0];
    let foes = sim.soldiers.iter().filter(|man| man.owner == 1);
    let places = foes.map(|man| man.pos.tile());
    let nearest = places.min_by_key(|at| (at.0 - x - 3).pow(2) + (at.1 - y - 3).pow(2));
    let is_south = nearest.is_some_and(|at| at.1 > y + 3);
    let (near, far) = if is_south {
        (south, north)
    } else {
        (north, south)
    };
    turn(sim, near, GateMode::Shut);
    turn(sim, far, GateMode::Open);
}

/// A player who does nothing but turn his two gates does not live until everything decays.
#[test]
fn turning_gates_alone_does_not_save_a_castle() {
    std::thread::scope(|scope| {
        for seed in [4, 6] {
            for part in [WallPart::Palisade, WallPart::Wall] {
                scope.spawn(move || {
                    let (mut sim, gates) = besieged(seed, part);
                    while sim.winner.is_none() && sim.tick < 40 * MINUTE {
                        play_tricks(&mut sim, gates);
                        sim.tick();
                        if sim.tick % 10 == 0 {
                            assert_nobody_in_walls(&sim);
                        }
                    }
                    let minutes = sim.tick / MINUTE;
                    println!("{seed}, {part:?}: {:?} after {minutes} min", sim.winner);
                    assert_eq!(sim.winner, Some(1), "{seed}, {part:?}");
                });
            }
        }
    });
}

/// How long an army has been tricked is part of the match.
#[test]
fn a_match_goes_on_after_loading_while_an_army_is_tricked() {
    let (mut sim, gates) = besieged(4, WallPart::Wall);
    let mut has_fought = false;
    while sim.winner.is_none() {
        if sim.tick % 100 == 50 && sim.squads.iter().any(|s| s.owner == 1 && s.goal.is_some()) {
            has_fought = true;
            let save = sim.save();
            let mut loaded = Sim::load(&save).expect("load");
            assert_eq!(loaded.save(), save);
            for _ in 0..200 {
                for sim in [&mut sim, &mut loaded] {
                    play_tricks(sim, gates);
                    sim.tick();
                }
            }
            assert_eq!(loaded.checksums(), sim.checksums(), "at {}", sim.tick);
        }
        play_tricks(&mut sim, gates);
        sim.tick();
    }
    assert!(has_fought);
}
