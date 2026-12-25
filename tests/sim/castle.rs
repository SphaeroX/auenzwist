//! The castle in the land and in battle. Holds for every size of the castle.

mod common;

use auenzwist_sim::data::{CASTLE_SIZE, Kind, Order, Reason, Troop, command};
use auenzwist_sim::map::{Map, SIZE, Terrain, castle_center};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::path::{self, STEP};
use common::{SEED, quiet, rich, run};

const SEEDS: std::ops::Range<u32> = 0..40;

#[test]
fn the_middle_of_the_castle_follows_its_size() {
    let sim = quiet(SEED);
    for player in 0..2 {
        let castle = sim.castle(player).expect("castle");
        assert_eq!(castle.kind.data().size, CASTLE_SIZE);
        assert_eq!(castle_center(sim.map.castles[player]), castle.center());
    }
}

#[test]
fn the_castles_lie_opposite_each_other_on_every_map() {
    for seed in SEEDS {
        let map = Map::generate(seed);
        let [a, b] = map.castles.map(castle_center);
        let whole = SIZE * UNIT;
        // Turned by half, and mirrored on some maps, but always equally far from the middle.
        assert_eq!((a.x - whole / 2).abs(), (b.x - whole / 2).abs());
        assert_eq!((a.y - whole / 2).abs(), (b.y - whole / 2).abs());
    }
}

#[test]
fn the_ground_around_the_walls_is_free_and_deposits_keep_their_distance() {
    const LANE: i32 = 2;
    for seed in SEEDS {
        let map = Map::generate(seed);
        for (player, (x, y)) in map.castles.into_iter().enumerate() {
            for ty in y - LANE..y + CASTLE_SIZE + LANE {
                for tx in x - LANE..x + CASTLE_SIZE + LANE {
                    assert_eq!(map.at(tx, ty), Some(Terrain::Grass), "seed {seed}");
                }
            }
            let nearest = map.resource_ways(player).into_iter().min();
            assert!(nearest >= Some(3 * STEP), "seed {seed}: {nearest:?}");
        }
    }
}

#[test]
fn both_sides_have_about_the_same_room_for_houses() {
    for seed in 0..12 {
        let sim = rich(seed);
        let rooms = [0, 1].map(|player| {
            (0..SIZE * SIZE)
                .filter(|tile| {
                    let (x, y) = (tile % SIZE, tile / SIZE);
                    sim.can_place(player, Kind::House.id(), x, y, 0) == Reason::Ok
                })
                .count()
        });
        let (less, more) = (rooms[0].min(rooms[1]), rooms[0].max(rooms[1]));
        assert!(
            less >= 300 && more * 2 <= less * 3,
            "seed {seed}: {rooms:?}"
        );
    }
}

#[test]
fn a_click_on_the_own_castle_leads_to_its_wall() {
    let mut sim = quiet(SEED);
    let castle = sim.castle(0).expect("castle").clone();
    let center = castle.center();
    let start = Point::new(center.x, center.y + castle_half() + 5 * UNIT);
    let id = sim.spawn_squad(0, Troop::Spearman, start);
    let answer = sim.command(0, command::MOVE, id, center.x, center.y, 0);
    assert_eq!(answer, Reason::Ok);
    let target = sim.squad(id).expect("squad").target;
    assert!(target.within(castle.nearest_point(target), 2 * UNIT));
    assert!(path::tile_of(target).is_some_and(|tile| castle.tiles().all(|other| other != tile)));
}

fn castle_half() -> i32 {
    CASTLE_SIZE * UNIT / 2
}

#[test]
fn a_retreat_ends_before_the_wall_and_heals_there() {
    let mut sim = quiet(SEED);
    let castle = sim.castle(0).expect("castle").clone();
    let center = castle.center();
    for (dx, dy) in [(0, 1), (0, -1), (1, 1), (-1, 1)] {
        let far = castle_half() + 9 * UNIT;
        let start = Point::new(center.x + dx * far, center.y + dy * far);
        let id = sim.spawn_squad(0, Troop::Spearman, start);
        sim.command(0, command::RETREAT, id, 0, 0, 0);
        run(&mut sim, 400);
        let squad = sim.squad(id).expect("squad").clone();
        assert_eq!(squad.order, Order::Idle);
        let gap = squad.anchor.dist(castle.nearest_point(squad.anchor));
        assert!(gap <= 6 * UNIT, "{gap}");
        for soldier in sim.soldiers.iter_mut().filter(|s| s.squad == id) {
            soldier.hp = 20;
        }
        run(&mut sim, 60);
        let healed = sim.soldiers.iter().filter(|s| s.squad == id && s.hp > 20);
        assert_eq!(healed.count(), 12);
    }
}

#[test]
fn the_castle_shoots_at_everybody_before_its_walls() {
    for (dx, dy) in [(0, 1), (1, 0), (0, -1), (-1, 0)] {
        let mut sim = quiet(SEED);
        let center = sim.castle(0).expect("castle").center();
        let away = castle_half() + 4 * UNIT;
        let place = Point::new(center.x + dx * away, center.y + dy * away);
        let id = sim.spawn_squad(1, Troop::Spearman, place);
        sim.command(1, command::HOLD, id, 1, 0, 0);
        run(&mut sim, 20);
        assert!(!sim.projectiles.is_empty() || sim.soldiers.iter().any(|s| s.hp < 60));
    }
}

#[test]
fn the_castle_fits_into_every_land() {
    for seed in 0..240 {
        let mut sim = rich(seed);
        let castles = sim.map.castles;
        for (player, (x, y)) in castles.into_iter().enumerate() {
            let last = SIZE - CASTLE_SIZE;
            let margin = x.min(y).min(last - x).min(last - y);
            assert!(margin >= 8, "seed {seed}: {margin} tiles to the edge");
            let is_wet = |x, y| sim.map.at(x, y).is_none_or(Terrain::is_wet);
            let near_river = (y - 4..y + CASTLE_SIZE + 4)
                .any(|ty| (x - 4..x + CASTLE_SIZE + 4).any(|tx| is_wet(tx, ty)));
            assert!(!near_river, "seed {seed}: river at the wall");
            // From the gate to the other gate.
            let gate = |(x, y): (i32, i32)| {
                path::tile_of(Point::tile_center(x + CASTLE_SIZE / 2, y + CASTLE_SIZE))
                    .expect("gate")
            };
            let mut walk = sim.map.walk();
            for tile in (0..2).flat_map(|side| sim.map.castle_tiles(side)) {
                walk[tile] = 0;
            }
            let ways = path::distances(&walk, &[gate(castles[player])]);
            assert_ne!(ways[gate(castles[1 - player])], path::FAR, "seed {seed}");
            for &kind in &Kind::ALL[1..] {
                assert!(sim.find_place(player, kind).is_some(), "{seed} {kind:?}");
            }
        }
    }
}

#[test]
fn squads_leave_and_find_back_to_the_castle_on_every_side() {
    for seed in 0..60 {
        let mut sim = quiet(seed);
        let castle = sim.castle(0).expect("castle").clone();
        let center = castle.center();
        let away = castle_half() + 2 * UNIT;
        let sides = [(0, 1), (1, 0), (0, -1), (-1, 0)];
        // Everybody goes to the opposite side, right around the walls.
        let ids = sides.map(|(dx, dy)| {
            let start = Point::new(center.x + dx * away, center.y + dy * away);
            let id = sim.spawn_squad(0, Troop::FootKnight, start);
            let goal = Point::new(center.x - dx * away, center.y - dy * away);
            sim.command(0, command::MOVE, id, goal.x, goal.y, 0);
            (id, goal)
        });
        run(&mut sim, 500);
        for (id, goal) in ids {
            for man in sim.soldiers.iter().filter(|man| man.squad == id) {
                assert!(man.pos.within(goal, 5 * UNIT), "seed {seed}: {man:?}");
            }
            sim.command(0, command::RETREAT, id, 0, 0, 0);
        }
        run(&mut sim, 200);
        for squad in &sim.squads {
            assert_eq!(squad.order, Order::Idle, "seed {seed}");
        }
    }
}

const ALL_AROUND: [(i32, i32); 8] = [
    (0, 1),
    (1, 1),
    (1, 0),
    (1, -1),
    (0, -1),
    (-1, -1),
    (-1, 0),
    (-1, 1),
];

/// Archers and men left after a lone squad has attacked the castle for 10 minutes.
fn lone_archers(seed: u32, (dx, dy): (i32, i32)) -> (i32, usize) {
    let mut sim = quiet(seed);
    let castle = sim.castle(1).expect("castle").clone();
    let center = castle.center();
    let far = castle_half() + 9 * UNIT;
    let start = Point::new(center.x + dx * far, center.y + dy * far);
    let id = sim.spawn_squad(0, Troop::Archer, start);
    run(&mut sim, 50);
    sim.command(0, command::ATTACK_BUILDING, id, castle.id, 0, 0);
    run(&mut sim, 6000);
    let men = sim.soldiers.iter().filter(|man| man.squad == id).count();
    (sim.castle(1).map_or(0, |castle| castle.hp), men)
}

#[test]
fn the_castle_has_no_blind_corner() {
    for seed in [SEED, 23, 47] {
        for side in ALL_AROUND {
            let (hp, men) = lone_archers(seed, side);
            assert!(
                hp > Kind::Castle.data().hp / 2 && men <= 5,
                "seed {seed}, from {side:?}: castle {hp}, {men} men left"
            );
        }
    }
}

#[test]
fn the_reach_of_the_castle_begins_at_its_wall() {
    for (dx, dy) in ALL_AROUND {
        for (gap, is_shot) in [(4 * UNIT, true), (6 * UNIT, false)] {
            let mut sim = quiet(SEED);
            let castle = sim.castle(0).expect("castle").clone();
            let center = castle.center();
            let corner = Point::new(center.x + dx * castle_half(), center.y + dy * castle_half());
            // As far from the wall across a corner as before a side.
            let away = if dx * dy == 0 { gap } else { gap * 100 / 141 };
            let place = Point::new(corner.x + dx * away, corner.y + dy * away);
            let id = sim.spawn_squad(1, Troop::Spearman, place);
            sim.soldiers.truncate(1);
            sim.soldiers[0].pos = place;
            sim.command(1, command::HOLD, id, 1, 0, 0);
            run(&mut sim, 2);
            assert_eq!(
                !sim.projectiles.is_empty(),
                is_shot,
                "from {dx}, {dy}: {gap}"
            );
        }
    }
}

/// Tiles before the gate that the computer keeps free: width and depth.
const SQUARE: (i32, i32) = (6, 4);

#[test]
fn the_square_before_the_gate_stays_free() {
    let mut crowded = Vec::new();
    for seed in 0..240 {
        let mut sim = rich(seed);
        let (x, y) = sim.map.castles[1];
        let left = x + (CASTLE_SIZE - SQUARE.0) / 2;
        let top = y + CASTLE_SIZE;
        for &kind in &Kind::ALL[1..] {
            let size = kind.data().size;
            let (px, py) = sim.find_place(1, kind).expect("place");
            let is_beside = px + size <= left || px >= left + SQUARE.0;
            if !is_beside && py + size > top && py < top + SQUARE.1 {
                crowded.push((seed, kind));
            }
        }
    }
    assert!(crowded.is_empty(), "{crowded:?}");
}
