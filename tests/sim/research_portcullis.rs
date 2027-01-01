//! The portcullis: a gate shuts at once, whoever stands below it.
//! `docs/research/Task_18-research.md`, section 5.2, F2.

#[path = "common/field_with_research.rs"]
mod common;
#[path = "common/stronghold.rs"]
mod stronghold;

use auenzwist_sim::data::{Difficulty, Kind, Reason, Troop, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::Point;
use auenzwist_sim::research::Advance;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::{GateMode, WallPart};
use auenzwist_sim::{SaveProblem, Sim, Task};
use common::{at, go, grant, men, problem, run};
use stronghold::{GATES, Tile, drawn, drop_gate, field, forged, ring, row};

/// The gate in the south of a ring.
const GATE: Tile = (64, 46);
const REST: i32 = 200;

fn gate_in(sim: &mut Sim, middle: Tile, part: WallPart) -> i32 {
    ring(sim, 0, middle, 6);
    sim.put_piece(0, middle.0, middle.1 + 6, part)
}

/// A ring in the way between the castles, whichever side of the gate the castle is on.
fn town(part: WallPart) -> (Sim, i32) {
    let mut sim = field(&GATES);
    let home = sim.castle(0).expect("a castle").center();
    let id = gate_in(&mut sim, (GATE.0, GATE.1 - 6), part);
    assert!(home.dist2(at(GATE.0, GATE.1 - 1)) != home.dist2(at(GATE.0, GATE.1 + 1)));
    (sim, id)
}

/// The tiles next to the gate: towards the castle of player 0 and away from it.
fn sides(sim: &Sim, (x, y): Tile) -> (i32, i32) {
    let home = sim.castle(0).expect("a castle").center();
    if home.dist2(at(x, y - 1)) < home.dist2(at(x, y + 1)) {
        (y - 1, y + 1)
    } else {
        (y + 1, y - 1)
    }
}

fn open(sim: &mut Sim, id: i32) {
    let mode = GateMode::Open.id();
    let done = sim.command(0, command::SET_GATE, id, mode, 0, 0);
    assert_eq!(done, Reason::Ok);
}

fn is_shut(sim: &Sim, id: i32) -> bool {
    let gate = sim.piece(id).expect("a gate");
    (gate.mode, gate.state) == (GateMode::Shut, GateMode::Shut)
}

fn below(sim: &Sim, owner: usize) -> Vec<i32> {
    let there = sim.soldiers.iter().filter(|man| man.owner == owner);
    there
        .filter(|man| man.pos.tile() == GATE)
        .map(|man| man.id)
        .collect()
}

/// Three squads march through the open gate until three men are below it.
fn trap(sim: &mut Sim, id: i32) -> Vec<i32> {
    open(sim, id);
    let (inside, outside) = sides(sim, GATE);
    let out = outside - GATE.1;
    let (from, to) = (GATE.1 + 8 * out, GATE.1 + 4 * (inside - GATE.1));
    for (n, x) in [62, 64, 66].into_iter().enumerate() {
        let squad = sim.spawn_squad(1, Troop::Spearman, at(x, from + n as i32 * out));
        go(sim, 1, squad, at(GATE.0, to));
    }
    let count = sim.soldiers.iter().filter(|man| man.owner == 1).count();
    assert_eq!(count, 36);
    while below(sim, 1).len() < 3 {
        sim.tick();
        assert!(sim.tick < 900, "nobody walks through the gate");
    }
    below(sim, 1)
}

#[test]
fn it_shuts_in_the_same_step_and_throws_the_enemy_out() {
    for part in [WallPart::Gate, WallPart::PalisadeGate] {
        let (mut sim, id) = town(part);
        let caught = trap(&mut sim, id);
        let hp = |sim: &Sim, man: i32| sim.soldiers.iter().find(|m| m.id == man).map(|m| m.hp);
        let before: Vec<i32> = caught.iter().filter_map(|&man| hp(&sim, man)).collect();
        assert_eq!(before, vec![60; caught.len()]);
        assert_eq!(drop_gate(&mut sim, 0, id), Reason::Ok);
        assert!(is_shut(&sim, id));
        let thrown = sim.stronghold_words()[8];
        assert_eq!(thrown, caught.len() as i32);
        let (_, outside) = sides(&sim, GATE);
        let out = outside - GATE.1;
        for &man in &caught {
            assert_eq!(hp(&sim, man), Some(30));
            let man = sim.soldiers.iter().find(|m| m.id == man).expect("alive");
            let (x, y) = man.pos.tile();
            let way = (y - GATE.1) * out;
            assert!((1..=3).contains(&way), "{x}, {y} is not outside");
        }
        for one in &caught {
            let place = |id: i32| sim.soldiers.iter().find(|m| m.id == id).map(|m| m.pos);
            let mut others = sim.soldiers.iter().filter(|man| man.id != *one);
            assert!(others.all(|man| Some(man.pos) != place(*one)));
        }
        assert!(sim.walls.up.is_empty(), "nobody is on the gate");
        assert!(below(&sim, 1).is_empty());
        run(&mut sim, 50);
        assert!(is_shut(&sim, id));
        assert!(sim.walls.up.is_empty());
        assert!(below(&sim, 1).is_empty());
    }
}

#[test]
fn own_men_carriers_and_gear_get_out_of_the_way_unhurt() {
    let (mut sim, id) = town(WallPart::Gate);
    let squad = sim.spawn_squad(0, Troop::Archer, at(GATE.0, GATE.1 - 3));
    let first = sim.soldiers.iter().position(|man| man.squad == squad);
    let first = first.expect("a man");
    sim.soldiers[first].pos = at(GATE.0, GATE.1);
    let life = sim.soldiers[first].hp;
    let hut = sim.add_building(0, Kind::Woodcutter, 40, 40, 0, true);
    while !sim.workers.iter().any(|worker| worker.building == hut) {
        sim.tick();
        assert!(sim.tick < 100, "nobody works");
    }
    sim.soldiers[first].pos = at(GATE.0, GATE.1);
    let worker = sim.workers.iter().position(|worker| worker.building == hut);
    let worker = worker.expect("a worker");
    sim.workers[worker].pos = at(GATE.0, GATE.1);
    sim.workers[worker].load = 6;
    sim.workers[worker].task = Task::Carrying;
    let gear = sim.put_gear(1, GearKind::Ram, at(GATE.0, GATE.1), 0, 0);
    assert_eq!(drop_gate(&mut sim, 0, id), Reason::Ok);
    let (inside, outside) = sides(&sim, GATE);
    let (inwards, outwards) = (inside - GATE.1, outside - GATE.1);
    let man = &sim.soldiers[first];
    assert_eq!(man.hp, life);
    assert!((man.pos.tile().1 - GATE.1) * inwards > 0, "{:?}", man.pos);
    let worker = &sim.workers[worker];
    assert_eq!(worker.load, 6);
    assert!((worker.pos.tile().1 - GATE.1) * inwards > 0);
    let gear = sim.walls.craft.gear.iter().find(|g| g.id == gear);
    let place = gear.expect("the ram").pos;
    assert!((place.tile().1 - GATE.1) * outwards > 0);
}

#[test]
fn without_room_for_everybody_nothing_happens() {
    let (mut sim, id) = town(WallPart::Gate);
    let (_, outside) = sides(&sim, GATE);
    // A tile outside, closed off by buildings all around.
    let out = outside - GATE.1;
    for x in [GATE.0 - 1, GATE.0, GATE.0 + 1] {
        sim.put_piece(1, x, GATE.1 + 2 * out, WallPart::Wall);
    }
    for x in [GATE.0 - 1, GATE.0 + 1] {
        sim.put_piece(1, x, outside, WallPart::Wall);
    }
    let squad = sim.spawn_squad(1, Troop::Spearman, at(30, 30));
    let men: Vec<usize> = (0..sim.soldiers.len())
        .filter(|&at| sim.soldiers[at].squad == squad)
        .collect();
    // Crowded below the gate and outside.
    for (n, &man) in men.iter().enumerate() {
        let corner = [(-256, -256), (256, -256), (-256, 256), (256, 256)][n % 4];
        let middle = at(GATE.0, if n < 4 { outside } else { GATE.1 });
        sim.soldiers[man].pos = Point::new(middle.x + corner.0, middle.y + corner.1);
    }
    let state = |sim: &Sim| -> Vec<(Point, i32)> {
        let men = sim.soldiers.iter();
        men.map(|man| (man.pos, man.hp)).collect()
    };
    let before = state(&sim);
    assert_eq!(drop_gate(&mut sim, 0, id), Reason::Blocked);
    assert_eq!(state(&sim), before);
    assert!(!is_shut(&sim, id));
}

#[test]
fn it_rests_for_twenty_seconds_but_opens_at_any_time() {
    let (mut sim, id) = town(WallPart::Gate);
    assert_eq!(drop_gate(&mut sim, 0, id), Reason::Ok);
    let words = |sim: &Sim| sim.stronghold_words()[4..8].to_vec();
    let answer = Reason::UnknownTarget.id();
    assert_eq!(words(&sim), [1, id, REST, answer], "it is shut already");
    run(&mut sim, 10);
    open(&mut sim, id);
    assert!(!is_shut(&sim, id));
    assert_eq!(drop_gate(&mut sim, 0, id), Reason::NotReady);
    assert_eq!(words(&sim), [1, id, REST - 10, Reason::NotReady.id()]);
    run(&mut sim, REST - 11);
    assert_eq!(drop_gate(&mut sim, 0, id), Reason::NotReady);
    run(&mut sim, 1);
    assert_eq!(words(&sim), [1, id, 0, Reason::Ok.id()]);
    assert_eq!(drop_gate(&mut sim, 0, id), Reason::Ok);
}

#[test]
fn only_own_finished_gates_and_only_with_the_art() {
    let (mut sim, id) = town(WallPart::Gate);
    let wall = sim.put_piece(0, 80, 80, WallPart::Wall);
    assert_eq!(drop_gate(&mut sim, 0, wall), Reason::UnknownTarget);
    assert_eq!(drop_gate(&mut sim, 0, 99_999), Reason::UnknownTarget);
    assert_eq!(drop_gate(&mut sim, 1, id), Reason::NotResearched);
    grant(&mut sim, 1, &GATES);
    assert_eq!(drop_gate(&mut sim, 1, id), Reason::NotYours);
    // A postern has no portcullis.
    row(&mut sim, 0, 80..=84, 90);
    let tile = auenzwist_sim::pack_tile((82, 90));
    let done = sim.command(0, command::BUILD_POSTERN, tile, 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    run(&mut sim, 200);
    let postern = sim
        .walls
        .pieces
        .iter()
        .find(|p| p.part == WallPart::Gate && p.id != id);
    let postern = postern.expect("a postern").id;
    assert_eq!(drop_gate(&mut sim, 0, postern), Reason::UnknownTarget);

    let mut plain = Sim::without_opponent(7);
    assert_eq!(drop_gate(&mut plain, 0, 1), Reason::UnknownTarget);
}

#[test]
fn it_hurts_nobody_in_the_truce() {
    let houses = Houses::new(House::Garbenau, House::Quendelstein);
    let lineup = Lineup {
        difficulty: Some(Difficulty::Easy),
        houses,
        ..Lineup::default()
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_research(land, 21, lineup);
    sim.opponent = None;
    while !sim.is_truce() {
        sim.tick();
        assert!(sim.tick < 20_000, "no truce");
    }
    grant(&mut sim, 0, &[Advance::MasonsLodge, Advance::Portcullis]);
    let (x, y) = {
        let (cx, cy) = sim.map.castles[0];
        let size = sim.map.size;
        let is_free = |x: i32, y: i32| {
            (1..size - 1).contains(&x)
                && (1..size - 1).contains(&y)
                && sim.view(0)[(y * size + x) as usize] > 0
        };
        let mut tiles = (0..size * size).map(|tile| (tile % size, tile / size));
        let is_open = |&(x, y): &Tile| {
            let far = (x - cx).abs().max((y - cy).abs()) > 12;
            far && (x - 5..=x + 5).all(|x| (y - 5..=y + 5).all(|y| is_free(x, y)))
        };
        tiles.find(is_open).expect("an open place")
    };
    row(&mut sim, 0, x - 2..=x + 2, y);
    let id = sim.put_piece(0, x, y, WallPart::Gate);
    let foe = sim.spawn_squad(1, Troop::Spearman, at(x, y + 3));
    let man = sim.soldiers.iter().position(|man| man.squad == foe);
    let man = man.expect("a man");
    sim.soldiers[man].pos = at(x, y);
    assert_eq!(drop_gate(&mut sim, 0, id), Reason::Truce);
    assert_eq!(sim.soldiers[man].pos, at(x, y));
    assert!(men(&sim, foe).all(|man| man.hp == 60));
    // With nobody of the other house below it is no act of war.
    sim.soldiers[man].pos = at(x, y + 3);
    assert_eq!(drop_gate(&mut sim, 0, id), Reason::Ok);
    assert!(sim.is_truce());
    assert!(men(&sim, foe).all(|man| man.hp == 60));
}

#[test]
fn a_rest_is_saved_and_forged_ones_are_refused() {
    let (mut sim, middle) = drawn(&GATES);
    let id = gate_in(&mut sim, middle, WallPart::Gate);
    assert_eq!(drop_gate(&mut sim, 0, id), Reason::Ok);
    run(&mut sim, 50);
    assert_eq!(problem(&sim), None);
    let save = sim.save();
    let mut loaded = Sim::load(&save).expect("sound");
    run(&mut sim, 200);
    run(&mut loaded, 200);
    assert_eq!(loaded.save(), sim.save());

    // The block: mark, one rest, its piece, its end and nobody thrown out, no moats.
    const PLAYERS: usize = 2;
    let block = [-4, 1, id, REST, 0, 0];
    let find = |words: &[i32]| {
        let mut windows = words.windows(block.len());
        windows
            .position(|window| window == block)
            .expect("the block")
    };
    for (at, value) in [
        (3, 50),
        (3, 251),
        (3, -1),
        (2, id - 1),
        (4, -1),
        (1, 0),
        (0, -5),
    ] {
        let forged = forged(&save, PLAYERS, |words| {
            let start = find(words);
            words[start + at] = value;
        });
        assert_eq!(
            Sim::load(&forged).err(),
            Some(SaveProblem::Damaged),
            "{at}: {value}"
        );
    }
    // A rest of a gate that is gone goes with it.
    let mut sim = Sim::load(&save).expect("sound");
    assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
    assert_eq!(problem(&sim), None);
}
