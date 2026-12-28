//! Sieges with everything at once: nobody ends up in a wall, nobody is locked in for good, and
//! no man goes missing.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Order, Reason, Troop, command};
use auenzwist_sim::math::Point;
use auenzwist_sim::rng::Rng;
use auenzwist_sim::walls::WallPart;
use walls::{assert_nobody_in_walls, level, order, piece_at, ring, run, send, squad};

const MIDDLE: (i32, i32) = (64, 64);

/// Every man is either in his squad or fell.
fn men(sim: &Sim, owner: usize) -> i32 {
    let alive = sim.soldiers.iter().filter(|man| man.owner == owner);
    alive.count() as i32 + sim.players[owner].fallen
}

/// A town inside a ring with everything, attacked from all sides with random orders.
fn siege(size: i32, seed: u64) {
    let mut sim = level(size);
    let mut rng = Rng::new(seed);
    let middle = (size / 2, size / 2);
    let (x, y) = middle;
    ring(&mut sim, 0, middle, 9, WallPart::Wall);
    ring(&mut sim, 1, (x, y - 22), 6, WallPart::Palisade);
    for (dx, dy, part) in [
        (0, 9, WallPart::Gate),
        (-9, 2, WallPart::Gate),
        (9, 9, WallPart::Tower),
        (4, -9, WallPart::Tower),
    ] {
        sim.put_piece(0, x + dx, y + dy, part);
    }
    sim.put_piece(1, x, y - 16, WallPart::PalisadeGate);
    for turn in 0..8 {
        let kind = Troop::EVERY[turn as usize % 6];
        squad(
            &mut sim,
            0,
            kind,
            (x - 4 + turn % 3 * 4, y - 4 + turn / 3 * 4),
        );
        squad(&mut sim, 1, kind, (x - 14 + turn * 4, y + 18));
        if turn < 3 {
            squad(&mut sim, 1, kind, (x - 3 + turn * 3, y - 22));
        }
    }
    let start = [0, 1].map(|owner| men(&sim, owner));
    for step in 0..2500 {
        if step % 20 == 0 {
            let squads: Vec<(i32, usize)> = sim.squads.iter().map(|s| (s.id, s.owner)).collect();
            let Some(&(id, owner)) =
                squads.get(rng.range(0, squads.len().max(1) as i32 - 1) as usize)
            else {
                break;
            };
            let foes: Vec<i32> = squads
                .iter()
                .filter(|s| s.1 != owner)
                .map(|s| s.0)
                .collect();
            let pieces: Vec<i32> = sim.walls.pieces.iter().map(|piece| piece.id).collect();
            let any = |list: &[i32], rng: &mut Rng| {
                let last = list.len().max(1) as i32 - 1;
                list.get(rng.range(0, last) as usize).copied().unwrap_or(0)
            };
            match rng.range(0, 7) {
                0 | 1 => {
                    let to = (x + rng.range(-12, 12), y + rng.range(-26, 16));
                    send(&mut sim, owner, id, to);
                }
                2 | 3 => {
                    let wall = any(&pieces, &mut rng);
                    order(&mut sim, owner, command::ATTACK_WALL, [id, wall, 0]);
                }
                4 => {
                    let foe = any(&foes, &mut rng);
                    order(&mut sim, owner, command::ATTACK_SQUAD, [id, foe, 0]);
                }
                5 => {
                    let wall = any(&pieces, &mut rng);
                    let tile = sim.piece(wall).map_or(0, |piece| piece.tile as i32);
                    send(&mut sim, owner, id, (tile % size, tile / size));
                }
                6 => {
                    let wall = any(&pieces, &mut rng);
                    let mode = rng.range(0, 2);
                    order(&mut sim, owner, command::SET_GATE, [wall, mode, 0]);
                }
                _ => {
                    let wall = any(&pieces, &mut rng);
                    sim.hurt_wall(wall, 700);
                    order(&mut sim, owner, command::MEND_WALL, [id, wall, 0]);
                }
            }
        }
        sim.tick();
        assert_nobody_in_walls(&sim);
        for id in &sim.walls.up {
            let man = sim
                .soldiers
                .iter()
                .find(|man| man.id == *id)
                .expect("alive");
            let tile = walls::tile(&sim, man.pos.tile());
            assert!(sim.view(man.owner).crowns()[tile] >= 16, "step {step}");
        }
        assert_eq!([0, 1].map(|owner| men(&sim, owner)), start, "step {step}");
        if sim.winner.is_some() {
            break;
        }
    }
    // Every gate open: now everybody who is told to gets out, wherever he stands.
    let gates = sim.walls.pieces.iter().filter(|piece| piece.part.is_gate());
    let gates: Vec<(usize, i32)> = gates.map(|piece| (piece.owner, piece.id)).collect();
    for (owner, id) in gates {
        order(&mut sim, owner, command::SET_GATE, [id, 1, 0]);
    }
    run(&mut sim, 5);
    let foes = [1, 0].map(|owner| sim.squads.iter().any(|squad| squad.owner == owner));
    sim.squads.retain(|squad| squad.owner == 0);
    sim.soldiers.retain(|man| man.owner == 0);
    sim.walls
        .up
        .retain(|id| sim.soldiers.iter().any(|man| man.id == *id));
    println!(
        "{size}, {seed}: both sides alive {foes:?}, {} men left",
        sim.soldiers.len()
    );
    let ids: Vec<i32> = sim
        .squads
        .iter()
        .filter(|s| !s.flees)
        .map(|s| s.id)
        .collect();
    for &id in &ids {
        assert_eq!(send(&mut sim, 0, id, (x + 22, y + 22)), Reason::Ok);
    }
    run(&mut sim, 1500);
    for man in sim.soldiers.iter().filter(|man| ids.contains(&man.squad)) {
        let (mx, my) = man.pos.tile();
        assert!(mx > x + 14 && my > y + 14, "{size}, {seed}: {man:?}");
    }
}

#[test]
fn nobody_is_lost_or_locked_in_whatever_happens() {
    std::thread::scope(|scope| {
        for size in [96, 128, 256] {
            for seed in 1..=8 {
                scope.spawn(move || siege(size, seed));
            }
        }
    });
}

/// Beaten men between closed walls have nowhere to run. They turn and fight.
#[test]
fn whoever_flees_inside_a_ring_turns_at_bay() {
    let mut sim = level(128);
    ring(&mut sim, 0, MIDDLE, 8, WallPart::Wall);
    let foes = squad(&mut sim, 1, Troop::Spearman, MIDDLE);
    let state = sim.squads.iter_mut().find(|squad| squad.id == foes);
    let state = state.expect("squad");
    (state.morale, state.flees) = (5, true);
    let men = sim.soldiers.len();
    let mut has_turned = false;
    for _ in 0..2400 {
        sim.tick();
        assert_nobody_in_walls(&sim);
        has_turned |= sim.squads.iter().any(|squad| !squad.flees);
    }
    assert!(has_turned);
    assert_eq!(sim.soldiers.len(), men, "nobody vanishes behind the wall");
    let state = sim.squads.iter().find(|squad| squad.id == foes);
    let state = state.expect("squad");
    assert!(!state.flees && state.order == Order::Idle, "{state:?}");
}

/// With a gap they run through it.
#[test]
fn whoever_flees_finds_the_gap() {
    let mut sim = level(128);
    ring(&mut sim, 0, MIDDLE, 8, WallPart::Wall);
    let gap = piece_at(&sim, (64, 56));
    let foes = squad(&mut sim, 1, Troop::Spearman, MIDDLE);
    sim.hurt_wall(gap, 100_000);
    order(&mut sim, 1, command::RETREAT, [foes, 0, 0]);
    run(&mut sim, 900);
    let is_inside = |pos: Point| {
        let (x, y) = pos.tile();
        (56..=72).contains(&x) && (56..=72).contains(&y)
    };
    let mut men = sim.soldiers.iter().filter(|man| man.squad == foes);
    assert!(men.all(|man| !is_inside(man.pos)));
}

/// Own men on the march wait before a shut gate and go on once it opens.
#[test]
fn whoever_waits_before_a_shut_gate_goes_on_later() {
    let mut sim = level(128);
    ring(&mut sim, 0, MIDDLE, 8, WallPart::Wall);
    let gate = sim.put_piece(0, 64, 72, WallPart::Gate);
    let own = squad(&mut sim, 0, Troop::Spearman, MIDDLE);
    assert_eq!(send(&mut sim, 0, own, (64, 82)), Reason::Ok);
    order(&mut sim, 0, command::SET_GATE, [gate, 2, 0]);
    run(&mut sim, 400);
    assert!(sim.soldiers.iter().all(|man| man.pos.tile().1 < 72));
    assert_nobody_in_walls(&sim);
    order(&mut sim, 0, command::SET_GATE, [gate, 0, 0]);
    send(&mut sim, 0, own, (64, 82));
    run(&mut sim, 300);
    assert!(sim.soldiers.iter().all(|man| man.pos.tile().1 > 78));
}
