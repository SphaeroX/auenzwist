//! Walls in saves and replays: loading goes on as if nothing had happened.

#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Difficulty, LineKind, Reason, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::walls::{GateMode, WallPart};
use auenzwist_sim::{SaveProblem, Sim, differences, pack_tile};
use walls::{drag, level, order, piece_at, ring, row, run, send, squad};

/// Goes on in both and compares every ten steps.
fn assert_goes_on(mut sim: Sim, what: &str) {
    let save = sim.save();
    let mut loaded = Sim::load(&save).unwrap_or_else(|problem| panic!("{what}: {problem:?}"));
    assert_eq!(loaded.save(), save, "{what}");
    for _ in 0..60 {
        run(&mut sim, 10);
        run(&mut loaded, 10);
        assert_eq!(
            loaded.checksums(),
            sim.checksums(),
            "{what} at {}",
            sim.tick
        );
    }
    assert_eq!(loaded.save(), sim.save(), "{what}");
}

/// A land as its seed draws it, because a save keeps no terrain. The tile is the middle of a
/// dry open place in the north of which a ring of seven tiles fits and before it an army.
fn drawn() -> (Sim, (i32, i32)) {
    let land = Land::new(128, 2).expect("land");
    let mut sim = Sim::on(land, 21, Some(Difficulty::Easy));
    sim.opponent = None;
    for player in &mut sim.players {
        player.goods = [2000; 5];
    }
    let is_free = |x: i32, y: i32| {
        let size = sim.map.size;
        let is_inside = (1..size - 1).contains(&x) && (1..size - 1).contains(&y);
        let tile = (y * size + x) as usize;
        is_inside && sim.view(0)[tile] > 0 && !sim.map.terrain[tile].is_wet()
    };
    let is_open = |x: i32, y: i32| {
        (x - 8..=x + 8).all(|column| (y - 8..=y + 15).all(|row| is_free(column, row)))
    };
    let places = (0..128).flat_map(|y| (0..128).map(move |x| (x, y)));
    let place = places
        .into_iter()
        .find(|&(x, y)| is_open(x, y))
        .expect("an open place");
    (sim, place)
}

/// Archers on the crown, foes at the wall, a piece about to fall.
fn fight() -> Sim {
    let (mut sim, (mx, my)) = drawn();
    ring(&mut sim, 0, (mx, my), 7, WallPart::Wall);
    sim.put_piece(0, mx, my - 7, WallPart::Gate);
    let archers = [-4, 4].map(|x| squad(&mut sim, 0, Troop::Archer, (mx + x, my + 2)));
    for (at, id) in archers.into_iter().enumerate() {
        let x = mx - 3 + 5 * at as i32;
        assert_eq!(send(&mut sim, 0, id, (x, my + 7)), Reason::Ok);
    }
    run(&mut sim, 200);
    assert!(!sim.walls.up.is_empty());
    // Two squads on the crown stop three of sappers before a whole wall falls.
    let target = piece_at(&sim, (mx, my + 7));
    sim.hurt_wall(target, 2050);
    for x in [mx - 4, mx, mx + 4] {
        let id = squad(&mut sim, 1, Troop::Sapper, (x, my + 14));
        let answer = order(&mut sim, 1, command::ATTACK_WALL, [id, target, 0]);
        assert_eq!(answer, Reason::Ok);
    }
    while sim.piece(target).is_some_and(|piece| piece.hp > 300) {
        sim.tick();
        assert!(sim.tick < 4000);
    }
    sim
}

#[test]
fn a_match_goes_on_after_loading_in_the_middle_of_building() {
    let (mut sim, _) = drawn();
    let (cx, cy) = sim.map.castles[0];
    let mut free = (6..20).flat_map(|south| (-9..9).map(move |east| (cx + east, cy + south)));
    let (x, y) = free
        .find(|&(x, y)| drag(&mut sim, 0, LineKind::Wall, (x, y), (x + 6, y)) == Reason::Ok)
        .expect("room for a wall");
    run(&mut sim, 60 * 7 + 5);
    let gate = [pack_tile((x + 3, y)), 0, 0];
    assert_eq!(order(&mut sim, 0, command::BUILD_GATE, gate), Reason::Ok);
    let mut rows = y + 2..y + 9;
    assert!(rows.any(|y| drag(&mut sim, 0, LineKind::Palisade, (x, y), (x + 6, y)) == Reason::Ok));
    run(&mut sim, 50);
    assert!(sim.walls.pieces.iter().any(|piece| !piece.is_up));
    assert_goes_on(sim, "building");
}

#[test]
fn a_match_goes_on_after_loading_in_a_fight_on_the_crown() {
    let mut sim = fight();
    assert_goes_on(Sim::load(&sim.save()).expect("load"), "fight");
    // Right after a piece with men on it has fallen, while the fight goes on.
    let up = sim.walls.up[0];
    let man = sim.soldiers.iter().find(|man| man.id == up).expect("a man");
    let below = piece_at(&sim, man.pos.tile());
    sim.hurt_wall(below, 5000);
    assert!(!sim.walls.rubble.is_empty() && !sim.walls.up.contains(&up));
    assert_goes_on(sim, "collapse");
}

#[test]
fn a_replay_builds_the_same_walls() {
    let land = Land::new(128, 2).expect("land");
    let mut sim = Sim::on(land, 21, Some(Difficulty::Easy));
    let (x, y) = sim.map.castles[0];
    let mut built = 0;
    for step in 0..3000 {
        if step % 300 == 5 {
            let row = y + 9 + step / 300;
            let answer = drag(&mut sim, 0, LineKind::Palisade, (x, row), (x + 6, row));
            built += i32::from(answer == Reason::Ok);
        }
        sim.tick();
    }
    assert!(built >= 2, "{built}");
    let again = Sim::replay_on(land, 21, Some(Difficulty::Easy), sim.log(), 3000);
    assert_eq!(again.checksums(), sim.checksums());
    assert_eq!(again.save(), sim.save());
}

#[test]
fn a_difference_in_a_wall_is_found() {
    let sim = fight();
    let mut other = Sim::load(&sim.save()).expect("load");
    assert!(differences(&sim, &other).is_empty());
    other.walls.pieces[3].hp -= 1;
    let found = differences(&sim, &other);
    assert_eq!(found.len(), 1, "{found:?}");
    assert_ne!(sim.checksums(), other.checksums());
}

/// Contradictions in the walls are refused instead of played.
#[test]
fn walls_that_cannot_be_are_refused() {
    let good = fight();
    assert!(Sim::load(&good.save()).is_ok());
    type Change = fn(&mut Sim);
    let changes: [(&str, Change); 11] = [
        ("off the map", |sim| sim.walls.pieces[0].tile = 128 * 128),
        ("two on a tile", |sim| {
            sim.walls.pieces[0].tile = sim.walls.pieces[1].tile;
        }),
        ("nobody's", |sim| sim.walls.pieces[0].owner = 2),
        ("too strong", |sim| sim.walls.pieces[0].hp = 99_999),
        ("dead", |sim| sim.walls.pieces[0].hp = 0),
        ("in disorder", |sim| sim.walls.pieces.swap(0, 1)),
        ("a wall with a mode", |sim| {
            sim.walls.pieces[0].mode = GateMode::Shut;
        }),
        ("rubble under a wall", |sim| {
            let tile = sim.walls.pieces[0].tile;
            sim.walls.rubble.push(tile);
        }),
        ("rubble off the map", |sim| sim.walls.rubble.push(u32::MAX)),
        ("somebody unknown on top", |sim| sim.walls.up.push(i32::MAX)),
        ("an enemy on top", |sim| {
            let foe = sim.soldiers.iter().find(|man| man.owner == 1);
            let id = foe.expect("foe").id;
            sim.walls.up.push(id);
            sim.walls.up.sort_unstable();
        }),
    ];
    for (what, change) in changes {
        let mut bad = fight_again(&good);
        change(&mut bad);
        let problem = Sim::load(&bad.save()).err();
        assert_eq!(problem, Some(SaveProblem::Damaged), "{what}");
    }
}

fn fight_again(good: &Sim) -> Sim {
    Sim::load(&good.save()).expect("load")
}

/// Without walls nothing is written, and nobody sees another land than before.
#[test]
fn a_match_without_walls_stays_as_it_was() {
    let mut sim = level(128);
    let before = sim.save().len();
    run(&mut sim, 1);
    row(&mut sim, 0, 60..=66, 64);
    assert!(sim.save().len() > before);
    assert_ne!(sim.view(0), sim.view(1));
    let id = piece_at(&sim, (60, 64));
    // Seven single pieces: each was put by itself.
    order(&mut sim, 0, command::DEMOLISH, [id, 0, 0]);
    for x in 61..=66 {
        let id = piece_at(&sim, (x, 64));
        order(&mut sim, 0, command::DEMOLISH, [id, 0, 0]);
    }
    assert!(sim.walls.pieces.is_empty() && sim.walls.rubble.is_empty());
    assert_eq!(sim.view(0), sim.view(1));
    assert!(sim.view(0).crowns().is_empty());
}
