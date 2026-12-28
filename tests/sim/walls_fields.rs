//! Mended fields equal those worked out anew, and both equal a slow search that knows only
//! the rules, with gates, crowns, stairs and rubble.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{LineKind, Reason, Troop, command};
use auenzwist_sim::field::Field;
use auenzwist_sim::ground::Ground;
use auenzwist_sim::path::FAR;
use auenzwist_sim::rng::Rng;
use auenzwist_sim::walls::WallPart;
use walls::{drag, level, order, run, send, slow_ways, squad};

const PARTS: [WallPart; 7] = [
    WallPart::Wall,
    WallPart::Wall,
    WallPart::Wall,
    WallPart::Gate,
    WallPart::Tower,
    WallPart::Palisade,
    WallPart::PalisadeGate,
];

#[test]
fn two_hundred_changes_of_walls_leave_every_field_right() {
    for size in [96, 128, 256] {
        let mut sim = level(size);
        let mut rng = Rng::new(size as _);
        let from = size / 2 - 10;
        let place = |rng: &mut Rng| (from + rng.range(0, 19), from + rng.range(0, 19));
        let source = walls::tile(&sim, (from + 10, from + 10));
        let mut grounds = [0, 1].map(|side| Ground::new(sim.view(side)));
        let mut fields = [0, 1].map(|side| {
            let ground: &Ground = &grounds[side];
            Field::new(ground, vec![ground.place(0, source)])
        });
        for step in 0..200 {
            let count = sim.walls.pieces.len() as i32;
            match rng.range(0, 5) {
                0 | 1 if count > 0 => {
                    let id = sim.walls.pieces[rng.range(0, count - 1) as usize].id;
                    if rng.range(0, 1) == 0 {
                        sim.hurt_wall(id, 100_000);
                    } else {
                        order(&mut sim, 0, command::DEMOLISH, [id, 0, 0]);
                    }
                }
                2 => {
                    let gates = sim.walls.pieces.iter().filter(|p| p.part.is_gate());
                    let gates: Vec<(usize, i32)> = gates.map(|p| (p.owner, p.id)).collect();
                    for (owner, id) in gates {
                        let mode = rng.range(0, 2);
                        order(&mut sim, owner, command::SET_GATE, [id, mode, 0]);
                    }
                    run(&mut sim, 1);
                }
                _ => {
                    let owner = rng.range(0, 1) as usize;
                    let part = PARTS[rng.range(0, 6) as usize];
                    let (x, y) = place(&mut rng);
                    // Short rows, so that crowns touch each other.
                    for more in 0..rng.range(1, 6) {
                        sim.put_piece(owner, x + more, y, part);
                    }
                }
            }
            for side in 0..2 {
                let changed = grounds[side].update(sim.view(side));
                fields[side].mend(&grounds[side], &changed);
                // Only a part is known each time, the rest grows later.
                let (x, y) = place(&mut rng);
                let place = grounds[side].place(0, walls::tile(&sim, (x, y)));
                fields[side].way(&grounds[side], place);
            }
            if step % 10 != 9 {
                continue;
            }
            for side in 0..2 {
                let walk = sim.view(side);
                let fresh = Ground::new(walk);
                let mut full = Field::new(&fresh, vec![fresh.place(0, source)]);
                let slow = slow_ways(walk, source);
                let mut known = fields[side].clone();
                for tile in 0..walk.len() {
                    let place = fresh.place(0, tile);
                    let ways = [known.way(&grounds[side], place), full.way(&fresh, place)];
                    assert_eq!(
                        ways[0], ways[1],
                        "{size}, side {side}, step {step}, tile {tile}"
                    );
                    if walk[tile] > 0 {
                        assert_eq!(ways[1], slow[tile], "{size}, side {side}, tile {tile}");
                    }
                    let steps = [known.next(&grounds[side], place), full.next(&fresh, place)];
                    assert_eq!(steps[0], steps[1], "{size}, side {side}, tile {tile}");
                }
                // The same land, whether a way leads there or not.
                for tile in (0..walk.len()).filter(|&tile| walk[tile] > 0 && walk[source] > 0) {
                    let isles = [source, tile].map(|t| grounds[side].isle(fresh.place(0, t)));
                    assert_eq!(isles[0] == isles[1], slow[tile] != FAR, "tile {tile}");
                }
            }
        }
    }
}

/// The field a marching squad really uses, after walls went up and down on its way.
#[test]
fn a_squad_on_the_march_knows_every_change() {
    let mut sim = level(128);
    let (x, y) = sim.map.castles[0];
    let goal = (x, y + 20);
    let id = squad(&mut sim, 0, Troop::Spearman, (x + 1, y + 7));
    assert_eq!(send(&mut sim, 0, id, goal), Reason::Ok);
    let ends = ((x - 5, y + 14), (x + 9, y + 14));
    assert_eq!(
        drag(&mut sim, 0, LineKind::Palisade, ends.0, ends.1),
        Reason::Ok
    );
    let mut checks = 0;
    for step in 0..500 {
        if step == 200 {
            let id = walls::piece_at(&sim, (x - 3, y + 14));
            sim.hurt_wall(id, 100_000);
        }
        sim.tick();
        let words = sim.way_field_words(id);
        if step % 10 != 0 || words.is_empty() {
            continue;
        }
        assert_eq!(words[0], 128);
        let slow = slow_ways(sim.view(0), walls::tile(&sim, goal));
        // Pairs of distance and next tile, -1 for what nobody asked for yet.
        for (tile, known) in words[1..].iter().step_by(2).enumerate() {
            if *known >= 0 {
                assert_eq!(
                    known.cast_unsigned(),
                    slow[tile],
                    "step {step}, tile {tile}"
                );
                checks += 1;
            }
        }
    }
    assert!(checks > 1000, "{checks}");
    let men = sim.soldiers.iter().filter(|man| man.squad == id);
    assert!(men.map(|man| man.pos.tile().1).all(|row| row > y + 14));
}
