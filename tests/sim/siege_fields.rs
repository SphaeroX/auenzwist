//! Mended fields equal those worked out anew and a slow search, also while ladders are raised
//! and fall and fire closes the ground.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Reason, Troop};
use auenzwist_sim::field::Field;
use auenzwist_sim::ground::Ground;
use auenzwist_sim::math::Point;
use auenzwist_sim::path::FAR;
use auenzwist_sim::rng::Rng;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use walls::{level, run, send, slow_ways, squad};

const PARTS: [WallPart; 6] = [
    WallPart::Wall,
    WallPart::Wall,
    WallPart::Wall,
    WallPart::Gate,
    WallPart::Tower,
    WallPart::Palisade,
];

#[test]
fn ladders_and_fire_leave_every_field_right() {
    let (mut ladders, mut fires) = (0, 0);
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
        for step in 0..260 {
            let count = sim.walls.pieces.len() as i32;
            let gear = sim.walls.craft.gear.len() as i32;
            match rng.range(0, 7) {
                0 if count > 0 => {
                    let id = sim.walls.pieces[rng.range(0, count - 1) as usize].id;
                    sim.hurt_wall(id, 100_000);
                }
                1 if gear > 0 => {
                    let id = sim.walls.craft.gear[rng.range(0, gear - 1) as usize].id;
                    sim.push_ladder(id, 10_000);
                    run(&mut sim, 1);
                }
                2 | 3 if count > 0 => {
                    let piece = &sim.walls.pieces[rng.range(0, count - 1) as usize];
                    let (id, foe) = (piece.id, 1 - piece.owner);
                    let tile = piece.tile as i32;
                    let near = Point::tile_center(tile % size, tile / size);
                    let ladder = sim.put_gear(foe, GearKind::Ladder, near, 0, id);
                    ladders += i32::from(sim.raise_ladder(ladder));
                }
                4 => {
                    let (x, y) = place(&mut rng);
                    sim.light(Point::tile_center(x, y));
                    fires += 1;
                }
                5 => run(&mut sim, 60),
                _ => {
                    let owner = rng.range(0, 1) as usize;
                    let part = PARTS[rng.range(0, 5) as usize];
                    let (x, y) = place(&mut rng);
                    for more in 0..rng.range(1, 6) {
                        sim.put_piece(owner, x + more, y, part);
                    }
                }
            }
            for side in 0..2 {
                let changed = grounds[side].update(sim.view(side));
                fields[side].mend(&grounds[side], &changed);
                let (x, y) = place(&mut rng);
                let place = grounds[side].place(0, walls::tile(&sim, (x, y)));
                fields[side].way(&grounds[side], place);
            }
            if step % 8 != 7 {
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
                    assert_eq!(ways[0], ways[1], "{size}, {side}, step {step}, {tile}");
                    if walk[tile] > 0 {
                        assert_eq!(ways[1], slow[tile], "{size}, side {side}, tile {tile}");
                    }
                    let steps = [known.next(&grounds[side], place), full.next(&fresh, place)];
                    assert_eq!(steps[0], steps[1], "{size}, side {side}, tile {tile}");
                }
                for tile in (0..walk.len()).filter(|&tile| walk[tile] > 0 && walk[source] > 0) {
                    let isles = [source, tile].map(|t| grounds[side].isle(fresh.place(0, t)));
                    assert_eq!(isles[0] == isles[1], slow[tile] != FAR, "tile {tile}");
                }
            }
        }
    }
    assert!(
        ladders > 60 && fires > 60,
        "{ladders} ladders, {fires} fires"
    );
}

/// The field a marching squad really uses, on open land without any wall.
#[test]
fn a_squad_on_the_march_goes_around_a_fire() {
    let mut sim = level(128);
    let id = squad(&mut sim, 0, Troop::Spearman, (40, 64));
    assert_eq!(send(&mut sim, 0, id, (70, 64)), Reason::Ok);
    for step in 0..400 {
        if step % 50 == 20 {
            let (x, y) = sim.squad(id).expect("a squad").anchor.tile();
            sim.light(Point::tile_center(x + 3, y));
        }
        sim.tick();
        let words = sim.way_field_words(id);
        if step % 10 != 0 || words.is_empty() {
            continue;
        }
        let slow = slow_ways(sim.view(0), walls::tile(&sim, (70, 64)));
        for (tile, known) in words[1..].iter().step_by(2).enumerate() {
            if *known >= 0 {
                assert_eq!(known.cast_unsigned(), slow[tile], "step {step}, {tile}");
            }
        }
    }
    assert_eq!(sim.squad(id).expect("a squad").anchor.tile(), (70, 64));
}
