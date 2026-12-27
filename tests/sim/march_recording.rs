//! A march of 800 men as a reference for `sim.wasm`: `tests/support/native-march.ts` starts this
//! file and lets the browsers go on from the same save.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, LineKind, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::pack_tile;

const MEN: usize = 800;
const TICKS: i32 = 300;
const STEP: i32 = 10;

/// `cargo test --test march_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints two marches"]
fn print_marches() {
    let marches: Vec<String> = [Land::SMALL, Land::LARGE].map(print_march).into();
    println!("marches [{}]", marches.join(","));
}

fn print_march(size: i32) -> String {
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, 7, Some(Difficulty::Hard));
    let mut turn = 0;
    while sim.soldiers.len() < MEN {
        let owner = turn % 2;
        let home = sim.castle(owner).expect("castle").center();
        let place = Point::new(home.x, home.y + 7 * UNIT);
        sim.spawn_squad(owner, Troop::ALL[turn / 2 % 3], place);
        turn += 1;
    }
    let save = sim.save();

    let mut given: Vec<[i32; 7]> = Vec::new();
    let mut give = |sim: &mut Sim, player: usize, kind: i32, [a, b, c, d]: [i32; 4]| {
        sim.command(player as i32, kind, a, b, c, d);
        given.push([sim.tick, player as i32, kind, a, b, c, d]);
    };
    let squads: Vec<(i32, usize)> = sim.squads.iter().map(|s| (s.id, s.owner)).collect();
    for (at, (id, owner)) in squads.into_iter().enumerate() {
        let goal = sim.castle(1 - owner).expect("castle").center();
        let x = goal.x + (at as i32 % 7 - 3) * 2 * UNIT;
        let y = goal.y + (9 + at as i32 % 5) * UNIT;
        give(&mut sim, owner, command::MOVE, [id, x, y, 0]);
    }
    let mut sums = Vec::new();
    let mut torn = 0;
    while sim.tick < TICKS {
        // Ways that are finished or torn down change the costs on the march.
        if sim.tick % 60 == 5 {
            let (x, y) = sim.map.castles[0];
            let row = y + 9 + sim.tick / 60 % 4;
            let line = [
                LineKind::Way.id(),
                pack_tile((x - 6, row)),
                pack_tile((x + 12, row)),
                0,
            ];
            give(&mut sim, 0, command::BUILD_LINE, line);
        }
        if sim.tick % 60 == 58
            && let Some(id) = sim.stretches.first().map(|stretch| stretch.id)
        {
            give(&mut sim, 0, command::DEMOLISH, [id, 0, 0, 0]);
            torn += 1;
        }
        sim.tick();
        if sim.tick % STEP == 0 {
            sums.push(sim.checksums().words());
        }
    }
    assert!(torn > 2, "{torn} ways laid and torn down");
    format!("{{\"men\":{MEN},\"save\":{save:?},\"commands\":{given:?},\"sums\":{sums:?}}}")
}
