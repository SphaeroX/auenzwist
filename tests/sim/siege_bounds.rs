//! No man and no goods appear or vanish: whatever is ordered, everything is accounted for.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Reason, Troop, command};
use auenzwist_sim::rng::Rng;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};
use walls::{level, order, ring, send, squad};

/// Prices as the plan names them, apart from the code.
const PRICES: [i32; 4] = [10, 90, 80, 30];

fn men(sim: &Sim, owner: usize) -> i32 {
    let alive = sim.soldiers.iter().filter(|man| man.owner == owner);
    alive.count() as i32 + sim.players[owner].fallen
}

#[test]
fn every_log_and_every_man_is_accounted_for() {
    std::thread::scope(|scope| {
        for size in [96, 128, 256] {
            for seed in 1..=4 {
                scope.spawn(move || account(size, seed));
            }
        }
    });
}

fn account(size: i32, seed: u64) {
    let mut sim = level(size);
    let mut rng = Rng::new(seed);
    let (x, y) = (size / 2, size / 2);
    ring(&mut sim, 0, (x, y), 7, WallPart::Wall);
    sim.put_piece(0, x, y + 7, WallPart::Gate);
    let up = squad(&mut sim, 0, Troop::Archer, (x + 3, y + 3));
    squad(&mut sim, 0, Troop::Spearman, (x - 3, y + 3));
    send(&mut sim, 0, up, (x + 3, y + 7));
    for at in 0..4 {
        squad(&mut sim, 1, Troop::Sapper, (x - 6 + 4 * at, y + 13));
        squad(&mut sim, 1, Troop::Spearman, (x - 6 + 4 * at, y + 17));
    }
    let start = [0, 1].map(|owner| men(&sim, owner));
    let mut goods = [0, 1].map(|owner| sim.players[owner].goods);
    let mut done = [0; 4];
    for step in 0..3000 {
        if step % 7 == 0 && !sim.squads.is_empty() {
            let last = sim.squads.len() as i32 - 1;
            let at = &sim.squads[rng.range(0, last) as usize];
            let (id, owner, (ax, ay)) = (at.id, at.owner, at.anchor.tile());
            let near = (ax + rng.range(-4, 4), ay + rng.range(-4, 4));
            let pieces = &sim.walls.pieces;
            let last = pieces.len() as i32 - 1;
            let goal = pieces.get(rng.range(0, last.max(0)) as usize);
            let goal = goal.map_or(0, |piece| piece.id);
            match rng.range(0, 6) {
                0 | 1 => {
                    let kind = GearKind::ALL[rng.range(0, 3) as usize];
                    let before = sim.walls.craft.gear.clone();
                    let goal = if rng.range(0, 1) == 0 { 0 } else { goal };
                    let answer = siege::build(&mut sim, owner, id, kind, near, goal);
                    if answer == Reason::Ok {
                        done[0] += 1;
                        goods[owner][0] -= PRICES[kind.id() as usize];
                    }
                    returned(&sim, &before, &mut goods, &mut done);
                }
                2 => {
                    let what = rng.range(0, 1);
                    let to = pack_tile(near);
                    if order(&mut sim, owner, command::THROW, [id, what, to]) == Reason::Ok {
                        done[1] += 1;
                        if what == 0 {
                            goods[owner][0] -= 5;
                            goods[owner][4] -= 4;
                        } else {
                            goods[owner][3] -= 12;
                        }
                    }
                }
                3 => {
                    let tile = sim.piece(goal).map_or(0, |piece| piece.tile as i32);
                    let to = pack_tile((tile % size, tile / size));
                    let answer = order(&mut sim, owner, command::BUILD_POSTERN, [to, 0, 0]);
                    if answer == Reason::Ok {
                        done[2] += 1;
                        goods[owner][0] -= 10;
                        goods[owner][1] -= 20;
                    }
                }
                _ => {
                    let before = sim.walls.craft.gear.clone();
                    send(&mut sim, owner, id, near);
                    returned(&sim, &before, &mut goods, &mut done);
                }
            }
            let now = [0, 1].map(|owner| sim.players[owner].goods);
            assert_eq!(now, goods, "{size}, {seed}, order at {step}");
        }
        let before = sim.walls.craft.gear.clone();
        sim.tick();
        returned(&sim, &before, &mut goods, &mut done);
        let now = [0, 1].map(|owner| sim.players[owner].goods);
        for (now, goods) in now.iter().zip(&mut goods) {
            // Soldiers eat and people pay taxes, a little at a time.
            assert!((0..=2).contains(&(now[4] - goods[4])), "step {step}");
            goods[4] = now[4];
            assert!((0..=2).contains(&(goods[3] - now[3])), "step {step}");
            goods[3] = now[3];
        }
        assert_eq!(now, goods, "{size}, {seed}, step {step}");
        assert_eq!([0, 1].map(|owner| men(&sim, owner)), start, "step {step}");
        // Nobody is counted twice or on a wall he has left.
        assert!(sim.walls.up.is_sorted_by(|a, b| a < b));
        for id in &sim.walls.up {
            assert!(sim.soldiers.iter().any(|man| man.id == *id));
        }
        if sim.winner.is_some() {
            break;
        }
    }
    println!("{size}, {seed}: built, thrown, small gates, taken back {done:?}");
    assert!(done[0] > 5 && done[1] > 5, "{done:?}");
}

/// Whoever leaves a site before the first stroke gets its price back, and nobody else does.
fn returned(
    sim: &Sim,
    before: &[auenzwist_sim::siege::Gear],
    goods: &mut [[i32; 5]; 2],
    done: &mut [i32; 4],
) {
    const WORK: [i32; 4] = [1500, 4500, 6000, 2500];
    for old in before {
        let kind = old.kind.id() as usize;
        let is_gone = siege::gear(sim, old.id).is_none();
        if is_gone && old.site == WORK[kind] && old.hp > 0 {
            goods[old.owner][0] += PRICES[kind];
            done[3] += 1;
        }
    }
}

/// A small gate pulled down gives half of its own price back, not that of a large one.
#[test]
fn a_small_gate_gives_its_own_price_back() {
    let (mut sim, piece) = siege::front(WallPart::Wall);
    let tile = pack_tile(siege::GOAL);
    order(&mut sim, 0, command::BUILD_POSTERN, [tile, 0, 0]);
    walls::run(&mut sim, 101);
    let before = sim.players[0].goods;
    let half = [5, 10, 0, 0, 0];
    assert_eq!(
        order(&mut sim, 0, command::DEMOLISH, [piece, 0, 0]),
        Reason::Ok
    );
    let now = sim.players[0].goods;
    let gained: Vec<i32> = now
        .iter()
        .zip(before)
        .map(|(now, before)| now - before)
        .collect();
    assert_eq!(gained, half);
    assert!(sim.walls.craft.posterns.is_empty());
}
