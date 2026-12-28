//! Small rules of walls that only show in special places.

#[path = "common/builder.rs"]
mod builder;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{
    ALERT_TICKS, Difficulty, EventKind, Kind, LineKind, MINUTE, MORALE_PER_SQUAD_LOST, Order,
    Reason, STONE, Troop, WOOD, command,
};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::UNIT;
use auenzwist_sim::walls::{CROWN_REACH, GateMode, WallPart};
use auenzwist_sim::{Foe, Squad, pack_tile};
use builder::{Builder, STYLES};
use walls::{
    Tile, assert_nobody_in_walls, drag, level, order, piece_at, ring, row, run, send, squad,
};

const MIDDLE: Tile = (64, 64);

fn state(sim: &Sim, id: i32) -> &Squad {
    let mut squads = sim.squads.iter();
    squads.find(|squad| squad.id == id).expect("squad")
}

/// Level ground south of the first castle.
fn yard() -> (Sim, Tile) {
    let sim = level(128);
    let (cx, cy) = sim.map.castles[0];
    (sim, (cx, cy + 12))
}

#[test]
fn an_army_knows_at_once_which_piece_is_weaker() {
    let mut sim = level(128);
    ring(&mut sim, 0, MIDDLE, 6, WallPart::Wall);
    let house = sim.add_building(0, Kind::House, 63, 63, 0, true);
    let attack = |sim: &mut Sim| {
        let id = squad(sim, 1, Troop::Spearman, (64, 76));
        let answer = order(sim, 1, command::ATTACK_BUILDING, [id, house, 0]);
        assert_eq!(answer, Reason::Ok);
        run(sim, 6);
        state(sim, id).foe
    };
    let weak = piece_at(&sim, (67, 70));
    assert_ne!(attack(&mut sim), Some(Foe::Wall(weak)));
    // Brittle, but it still stands.
    sim.hurt_wall(weak, 1700);
    assert_eq!(attack(&mut sim), Some(Foe::Wall(weak)));
}

#[test]
fn what_does_not_stand_yet_is_paid_back_in_full() {
    let (mut sim, (x, y)) = yard();
    let before = sim.players[0].goods;
    let laid = drag(&mut sim, 0, LineKind::Wall, (x, y), (x + 4, y));
    assert_eq!(laid, Reason::Ok);
    assert_eq!(sim.players[0].goods[STONE], before[STONE] - 5 * 28);
    let id = piece_at(&sim, (x, y));
    let gone = order(&mut sim, 0, command::DEMOLISH, [id, 0, 0]);
    assert_eq!(gone, Reason::Ok);
    assert_eq!(sim.players[0].goods, before);
    // The same for a gate that is only begun: half of the wall, all of the gate.
    drag(&mut sim, 0, LineKind::Wall, (x, y), (x + 2, y));
    run(&mut sim, 200);
    let place = pack_tile((x + 1, y));
    assert_eq!(
        order(&mut sim, 0, command::BUILD_GATE, [place, 0, 0]),
        Reason::Ok
    );
    let before = sim.players[0].goods;
    let id = piece_at(&sim, (x, y));
    order(&mut sim, 0, command::DEMOLISH, [id, 0, 0]);
    assert_eq!(sim.players[0].goods[WOOD], before[WOOD] + 15);
    assert_eq!(sim.players[0].goods[STONE], before[STONE] + 40 + 42);
}

#[test]
fn a_site_counts_as_shut_when_a_line_would_lock_people_in() {
    let mut sim = level(128);
    let (cx, cy) = sim.map.castles[0];
    let (left, right, top, bottom) = (cx - 4, cx + 12, cy - 4, cy + 16);
    let gap = [(cx + 2, bottom), (cx + 3, bottom)];
    for y in top..=bottom {
        for x in left..=right {
            let is_edge = x == left || x == right || y == top || y == bottom;
            if is_edge && !gap.contains(&(x, y)) {
                sim.put_piece(0, x, y, WallPart::Palisade);
            }
        }
    }
    let last = |sim: &Sim| {
        let tile = pack_tile(gap[1]);
        sim.plan_line(0, LineKind::Palisade.id(), tile, tile)
    };
    assert!(!last(&sim).locks_in, "one tile stays open");
    let site = drag(&mut sim, 0, LineKind::Palisade, gap[0], gap[0]);
    assert_eq!(site, Reason::Ok);
    assert!(sim.walls.pieces.iter().any(|piece| !piece.is_up));
    assert!(last(&sim).locks_in, "the other one is being closed");
}

/// Archers on the south side of a closed ring without a gate.
fn on_the_crown(kind: Troop) -> (Sim, i32) {
    let mut sim = level(128);
    ring(&mut sim, 0, MIDDLE, 6, WallPart::Wall);
    let id = squad(&mut sim, 0, kind, MIDDLE);
    assert_eq!(send(&mut sim, 0, id, (64, 70)), Reason::Ok);
    run(&mut sim, 250);
    assert_eq!(sim.walls.up.len(), sim.soldiers.len());
    (sim, id)
}

#[test]
fn nobody_strikes_from_the_ground_at_a_man_on_the_crown() {
    let (mut sim, own) = on_the_crown(Troop::Spearman);
    let foe = squad(&mut sim, 1, Troop::Spearman, (64, 72));
    order(&mut sim, 1, command::HOLD, [foe, 1, 0]);
    // Right below them.
    let place = state(&sim, own).anchor;
    for man in sim.soldiers.iter_mut().filter(|man| man.squad == foe) {
        man.pos.y = 71 * UNIT + 60;
        man.pos.x = place.x + (man.id % 5 - 2) * 200;
    }
    let near = sim.soldiers.iter().any(|man| {
        let mut others = sim.soldiers.iter().filter(|other| other.squad == own);
        man.squad == foe && others.any(|other| other.pos.within(man.pos, UNIT * 3 / 4))
    });
    assert!(near, "within the reach of a spear");
    let strength = |sim: &Sim| sim.soldiers.iter().map(|man| man.hp).sum::<i32>();
    let before = strength(&sim);
    run(&mut sim, 60);
    assert_eq!(strength(&sim), before);
}

#[test]
fn archers_on_the_crown_may_aim_farther() {
    let (mut sim, own) = on_the_crown(Troop::Archer);
    let from = state(&sim, own).anchor;
    let range = Troop::Archer.data().range;
    // Nobody gets out of the ring, so only the bow counts.
    for (more, answer) in [
        (CROWN_REACH / 2, Reason::Ok),
        (CROWN_REACH + UNIT, Reason::Unreachable),
    ] {
        let foe = squad(&mut sim, 1, Troop::Spearman, (64, 84));
        for man in sim.soldiers.iter_mut().filter(|man| man.squad == foe) {
            man.pos.x = from.x;
            man.pos.y = from.y + range + more;
        }
        let given = order(&mut sim, 0, command::ATTACK_SQUAD, [own, foe, 0]);
        assert_eq!(given, answer, "{more}");
        sim.squads.retain(|squad| squad.id != foe);
        sim.soldiers.retain(|man| man.squad != foe);
    }
}

/// The gate would let them out, but nobody told them to go.
#[test]
fn nobody_leaves_his_own_wall_without_an_order() {
    for climbs in [false, true] {
        let mut sim = level(128);
        let (cx, cy) = sim.map.castles[0];
        let (x, y) = (cx + 3, cy + 13);
        row(&mut sim, 0, 1..=126, y);
        sim.put_piece(0, x + 6, y, WallPart::Gate);
        let own = squad(&mut sim, 0, Troop::Spearman, (x, y - 3));
        if climbs {
            assert_eq!(send(&mut sim, 0, own, (x, y)), Reason::Ok);
        }
        run(&mut sim, 200);
        let place = state(&sim, own).anchor;
        let foe = squad(&mut sim, 1, Troop::Spearman, (x, y + 3));
        order(&mut sim, 1, command::HOLD, [foe, 1, 0]);
        for _ in 0..300 {
            sim.tick();
            assert_eq!(state(&sim, own).foe, None, "{climbs}");
        }
        assert!(state(&sim, own).anchor.within(place, UNIT), "{climbs}");
    }
}

#[test]
fn a_squad_loses_heart_when_men_fall_with_the_wall() {
    let (mut sim, own) = on_the_crown(Troop::Archer);
    let tile = sim.soldiers[0].pos.tile();
    let mut dead = 0;
    for man in &mut sim.soldiers {
        if man.pos.tile() == tile {
            man.hp = 1;
            dead += 1;
        }
    }
    assert!(dead > 0);
    let before = state(&sim, own).morale;
    let id = piece_at(&sim, tile);
    sim.hurt_wall(id, 5000);
    let loss = MORALE_PER_SQUAD_LOST / Troop::Archer.data().figures;
    assert_eq!(state(&sim, own).morale, before - dead * loss);
}

#[test]
fn sappers_without_stone_say_so_only_now_and_then() {
    let mut sim = level(128);
    ring(&mut sim, 0, MIDDLE, 6, WallPart::Wall);
    let id = piece_at(&sim, (64, 70));
    sim.hurt_wall(id, 1000);
    let own = squad(&mut sim, 0, Troop::Sapper, (64, 68));
    assert_eq!(
        order(&mut sim, 0, command::MEND_WALL, [own, id, 0]),
        Reason::Ok
    );
    sim.players[0].goods = [0; 5];
    let mut told = Vec::new();
    for _ in 0..3 * ALERT_TICKS {
        sim.tick();
        let events = sim.events.drain(..);
        let waits = events.filter(|event| event.kind == EventKind::SappersWait);
        told.extend(waits.map(|_| sim.tick));
    }
    assert!((2..=3).contains(&told.len()), "{told:?}");
    assert!(told.windows(2).all(|two| two[1] - two[0] >= ALERT_TICKS));
}

/// Otherwise its own men would stand before a closed ring.
#[test]
fn the_computer_sets_its_gate_before_the_ring() {
    std::thread::scope(|scope| {
        for seed in 1..=6 {
            scope.spawn(move || {
                let land = Land::new(Land::SMALL, 2).expect("land");
                let mut sim = Sim::on(land, seed, Some(Difficulty::Medium));
                while sim.tick < 25 * MINUTE && sim.winner.is_none() {
                    sim.tick();
                    let pieces = &sim.walls.pieces;
                    if pieces.len() > 3 {
                        assert!(pieces.iter().any(|piece| piece.part.is_gate()), "{seed}");
                        return;
                    }
                }
            });
        }
    });
}

/// Nothing may keep a gap open for ever, least of all without a word.
#[test]
fn whoever_stands_idle_on_a_site_steps_aside() {
    for kind in [Troop::Spearman, Troop::Archer, Troop::MountedKnight] {
        let (mut sim, (x, y)) = yard();
        let ids = [0, 4].map(|east| squad(&mut sim, 0, kind, (x + east, y)));
        run(&mut sim, 20);
        let laid = drag(&mut sim, 0, LineKind::Palisade, (x - 2, y), (x + 7, y));
        assert_eq!(laid, Reason::Ok);
        for _ in 0..400 {
            sim.tick();
            assert_nobody_in_walls(&sim);
        }
        assert!(sim.walls.pieces.iter().all(|piece| piece.is_up), "{kind:?}");
        for id in ids {
            let squad = state(&sim, id);
            assert_eq!(squad.order, Order::Idle, "{kind:?}");
            let men = sim.soldiers.iter().filter(|man| man.squad == id);
            let rows: Vec<i32> = men.map(|man| man.pos.tile().1).collect();
            let is_together = rows.iter().all(|&at| at < y) || rows.iter().all(|&at| at > y);
            assert!(is_together, "{kind:?}: {rows:?}");
        }
    }
}

/// Through the hole beside a shut gate one gets onto it, not into it.
#[test]
fn nobody_stands_in_a_shut_gate_beside_a_breach() {
    let mut sim = level(128);
    row(&mut sim, 0, 50..=78, 64);
    let gate = sim.put_piece(0, 64, 64, WallPart::Gate);
    order(
        &mut sim,
        0,
        command::SET_GATE,
        [gate, GateMode::Shut.id(), 0],
    );
    let beside = piece_at(&sim, (65, 64));
    sim.hurt_wall(beside, 5000);
    let ids = [60, 64, 68].map(|x| squad(&mut sim, 0, Troop::Spearman, (x, 60)));
    for turn in 0..6 {
        for id in ids {
            let to = if turn % 2 == 0 { 69 } else { 59 };
            send(&mut sim, 0, id, (64, to));
        }
        for _ in 0..150 {
            sim.tick();
            assert_nobody_in_walls(&sim);
        }
    }
}

/// Carriers step out of the wall of the castle there.
#[test]
fn the_tiles_before_the_gate_of_a_castle_stay_free() {
    let sim = level(128);
    let (x, y) = sim.map.castles[0];
    let plan = |line: LineKind, column: i32| {
        let tile = pack_tile((column, y + 8));
        sim.plan_line(0, line.id(), tile, tile).reason
    };
    for line in [LineKind::Palisade, LineKind::Wall] {
        let answers = [2, 3, 4, 5].map(|east| plan(line, x + east));
        let shut = Reason::Blocked;
        assert_eq!(answers, [Reason::Ok, shut, shut, Reason::Ok]);
    }
    assert_eq!(plan(LineKind::Way, x + 3), Reason::Ok);
}

#[test]
fn no_carrier_walks_through_a_palisade_that_was_just_finished() {
    std::thread::scope(|scope| {
        for seed in 1..=12 {
            scope.spawn(move || {
                let builder = Builder {
                    knights: false,
                    refills: false,
                    peace: true,
                    style: STYLES[0],
                };
                let land = Land::new(Land::SMALL, 2).expect("land");
                let mut sim = Sim::on(land, seed, Some(Difficulty::Easy));
                sim.opponent = None;
                let mut before: Vec<(i32, auenzwist_sim::math::Point)> = Vec::new();
                let mut laid = 0;
                while sim.tick < 9 * MINUTE {
                    builder.think(&mut sim);
                    sim.players[0].goods[WOOD] = sim.players[0].goods[WOOD].max(200);
                    if sim.tick > 3 * MINUTE && sim.tick % 15 == 0 {
                        // A few steps ahead of somebody, so that it closes as he comes.
                        let turn = (sim.tick / 15) as usize;
                        let worker = sim.workers.get(turn % sim.workers.len().max(1));
                        let was = worker.and_then(|w| before.iter().find(|b| b.0 == w.id));
                        if let Some((worker, (_, was))) = worker.zip(was) {
                            let steps = 8 + turn as i32 % 16;
                            let (dx, dy) = (worker.pos.x - was.x, worker.pos.y - was.y);
                            let at = (worker.pos.x + dx * steps, worker.pos.y + dy * steps);
                            let at = (at.0 / UNIT, at.1 / UNIT);
                            let answer = drag(&mut sim, 0, LineKind::Palisade, at, at);
                            laid += i32::from(answer == Reason::Ok);
                        }
                        // Only what was finished just now matters.
                        if sim.walls.pieces.len() > 8 {
                            let id = sim.walls.pieces[0].id;
                            order(&mut sim, 0, command::DEMOLISH, [id, 0, 0]);
                        }
                    }
                    before = sim.workers.iter().map(|w| (w.id, w.pos)).collect();
                    sim.tick();
                    assert_nobody_in_walls(&sim);
                }
                assert!(laid > 20, "{seed}: {laid}");
            });
        }
    });
}
