//! The outwall: a low wall before the wall that only the own people climb over.
//! `docs/research/Task_18-research.md`, section 5.2, F3b.

#[path = "common/field_with_research.rs"]
mod common;
#[path = "common/stronghold.rs"]
mod stronghold;

use auenzwist_sim::data::{Kind, LineKind, Reason, SECOND, STONE, Spot, Troop, command};
use auenzwist_sim::field::Field;
use auenzwist_sim::ground::Ground;
use auenzwist_sim::houses::Lineup;
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::path::FAR;
use auenzwist_sim::research::Advance;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};
use common::{at, go, grant, men, problem, run};
use stronghold::{Tile, drawn, field, hp, hurt, ring, row, tile};

const OUTWALLS: [Advance; 3] = [Advance::MasonsLodge, Advance::Portcullis, Advance::Outwall];
/// `bastions::OUTWALL_LINE`.
const LINE: i32 = 4;
const TILE_TICKS: i32 = 4 * SECOND;
const MIDDLE: Tile = (64, 50);

fn build(sim: &mut Sim, owner: i32, from: Tile, to: Tile) -> Reason {
    let (from, to) = (pack_tile(from), pack_tile(to));
    let planned = sim.plan_line(owner, LINE, from, to).reason;
    let done = sim.command(owner, command::BUILD_OUTWALL, from, to, 0, 0);
    assert_eq!(done, planned, "the preview tells the truth");
    done
}

/// A row of stone from west to east and the outwall two tiles south of it.
fn double() -> Sim {
    let mut sim = field(&OUTWALLS);
    row(&mut sim, 0, 54..=74, 50);
    for x in 54..=74 {
        sim.put_piece(0, x, 52, WallPart::Outwall);
    }
    sim
}

fn piece_at(sim: &Sim, at: Tile) -> i32 {
    let tile = tile(sim, at) as u32;
    let mut pieces = sim.walls.pieces.iter();
    pieces.find(|piece| piece.tile == tile).expect("a piece").id
}

fn has_piece(sim: &Sim, at: Tile) -> bool {
    let tile = tile(sim, at) as u32;
    sim.walls.pieces.iter().any(|piece| piece.tile == tile)
}

fn way(sim: &Sim, player: usize, from: Tile, to: Tile) -> u32 {
    let ground = Ground::new(sim.view(player));
    let place = |at| ground.place(0, tile(sim, at));
    Field::new(&ground, vec![place(to)]).way(&ground, place(from))
}

#[test]
fn it_costs_fourteen_stone_and_four_seconds_a_tile() {
    let mut sim = field(&OUTWALLS);
    row(&mut sim, 0, 50..=70, 50);
    let plan = sim.plan_line(0, LINE, pack_tile((56, 52)), pack_tile((60, 52)));
    assert_eq!((plan.reason, plan.cost), (Reason::Ok, [0, 70, 0, 0, 0]));
    assert!(!plan.locks_in, "the own people climb over");
    assert_eq!(build(&mut sim, 0, (56, 52), (60, 52)), Reason::Ok);
    assert_eq!(sim.players[0].goods[STONE], 2000 - 70);
    run(&mut sim, TILE_TICKS);
    let pieces = sim.walls.pieces.iter();
    let outer: Vec<_> = pieces.filter(|p| p.part == WallPart::Outwall).collect();
    let states: Vec<bool> = outer.iter().map(|piece| piece.is_up).collect();
    assert_eq!(states, [true, false, false, false, false]);
    let data = WallPart::Outwall.data();
    assert_eq!((data.hp, data.height, data.harm), (900, 250, 32));
    assert!(!data.has_crown);
    // Torn down as a whole: half of what stands, all of what does not.
    let id = outer[0].id;
    assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
    assert_eq!(sim.players[0].goods[STONE], 2000 - 7);
    assert!(!has_piece(&sim, (56, 52)) && !has_piece(&sim, (60, 52)));
    assert!(has_piece(&sim, (56, 50)), "the wall stays");
}

#[test]
fn it_belongs_close_before_an_own_wall_of_stone() {
    let mut sim = field(&OUTWALLS);
    row(&mut sim, 0, 50..=70, 50);
    for (y, answer) in [
        (48, Reason::Ok),
        (51, Reason::Ok),
        (52, Reason::Ok),
        (53, Reason::NeedsOwnWall),
    ] {
        let place = pack_tile((60, y));
        assert_eq!(sim.plan_line(0, LINE, place, place).reason, answer, "{y}");
    }
    // Neither a palisade nor another outwall nor a hostile wall will do.
    for x in 56..=64 {
        sim.put_piece(0, x, 70, WallPart::Palisade);
        sim.put_piece(0, x, 80, WallPart::Outwall);
        sim.put_piece(1, x, 90, WallPart::Wall);
    }
    for y in [71, 81, 91] {
        let place = pack_tile((60, y));
        let plan = sim.plan_line(0, LINE, place, place);
        assert_eq!(plan.reason, Reason::NeedsOwnWall, "{y}");
    }
    // Over what stands there already it goes on and costs nothing.
    sim.put_piece(0, 58, 52, WallPart::Outwall);
    let plan = sim.plan_line(0, LINE, pack_tile((56, 52)), pack_tile((60, 52)));
    assert_eq!((plan.reason, plan.cost[STONE]), (Reason::Ok, 56));
    assert_eq!(plan.tiles[2].1, Spot::Paved);
    for (terrain, answer) in [
        (Terrain::Water, Reason::NotOnWater),
        (Terrain::Ford, Reason::NotOnWater),
        (Terrain::Stone, Reason::Blocked),
    ] {
        let spot = tile(&sim, (57, 52));
        sim.map.terrain[spot] = terrain;
        assert_eq!(build(&mut sim, 0, (56, 52), (60, 52)), answer);
        sim.map.terrain[spot] = Terrain::Grass;
    }
    sim.players[0].goods[STONE] = 55;
    assert_eq!(
        build(&mut sim, 0, (56, 52), (60, 52)),
        Reason::NotEnoughGoods
    );
}

/// The oracle: straight across for the own squad, a detour or a breach for the other.
#[test]
fn the_own_squad_walks_over_it_and_a_hostile_one_around() {
    let sim = double();
    assert_eq!(way(&sim, 0, (64, 53), (64, 51)), 22 + 10);
    assert!(way(&sim, 1, (64, 53), (64, 51)) > 100);

    let ends = [0, 1].map(|owner| {
        let mut sim = double();
        let id = sim.spawn_squad(owner, Troop::Spearman, at(64, 57));
        go(&mut sim, owner as i32, id, at(64, 51));
        let mut farthest = 0;
        let mut took = 0;
        while !men(&sim, id).all(|man| man.pos.tile().1 <= 52) && took < 2000 {
            run(&mut sim, 1);
            took += 1;
            let aside = men(&sim, id).map(|man| (man.pos.tile().0 - 64).abs());
            farthest = farthest.max(aside.max().unwrap_or(0));
        }
        (farthest, took)
    });
    assert!(ends[0].0 <= 4, "straight across: {ends:?}");
    assert!(ends[1].0 >= 10 && ends[1].1 > ends[0].1, "around: {ends:?}");

    // All around there is no way for the enemy, for the own side there is.
    let mut sim = field(&OUTWALLS);
    ring(&mut sim, 0, MIDDLE, 3);
    for x in 59..=69 {
        for y in 45..=55 {
            if (x - 64i32).abs() == 5 || (y - 50i32).abs() == 5 {
                sim.put_piece(0, x, y, WallPart::Outwall);
            }
        }
    }
    assert_eq!(way(&sim, 1, (64, 60), (64, 54)), FAR);
    assert_ne!(way(&sim, 0, (64, 60), (64, 54)), FAR);
    let foe = sim.spawn_squad(1, Troop::Spearman, at(64, 60));
    let inner = piece_at(&sim, (64, 53));
    let done = sim.command(1, command::ATTACK_WALL, foe, inner, 0, 0);
    assert_eq!(done, Reason::Unreachable);
    let outer = piece_at(&sim, (64, 55));
    let done = sim.command(1, command::ATTACK_WALL, foe, outer, 0, 0);
    assert_eq!(done, Reason::Ok);
    run(&mut sim, 1200);
    assert!(!has_piece(&sim, (64, 55)), "broken through");
}

#[test]
fn a_site_waits_for_enemies_but_not_for_own_men() {
    for owner in [0, 1] {
        let mut sim = field(&OUTWALLS);
        row(&mut sim, 0, 54..=74, 50);
        let id = sim.spawn_squad(owner, Troop::Spearman, at(64, 52));
        common::hold(&mut sim, owner as i32, id);
        assert_eq!(build(&mut sim, 0, (64, 52), (64, 52)), Reason::Ok);
        run(&mut sim, TILE_TICKS + 20);
        let id = piece_at(&sim, (64, 52));
        assert_eq!(sim.piece(id).expect("a piece").is_up, owner == 0);
    }
}

#[test]
fn weapons_blunt_on_it_fire_does_nothing_and_ladders_find_no_hold() {
    let mut sim = double();
    let outer = piece_at(&sim, (64, 52));
    let crew = sim.spawn_squad(1, Troop::Sapper, at(64, 58));
    run(&mut sim, 10);
    let pitch = sim.command(1, command::THROW, crew, 0, pack_tile((64, 52)), 0);
    assert_eq!(pitch, Reason::NoRoomForGear);
    sim.light(at(64, 53));
    run(&mut sim, 250);
    assert_eq!(hp(&sim, outer), 900);
    let place = sim.squad(crew).expect("a squad").anchor;
    let ladder = sim.put_gear(1, GearKind::Ladder, place, crew, 0);
    let done = sim.command(1, command::USE_GEAR, ladder, outer, 0, 0);
    assert_eq!(done, Reason::LadderNeedsStone);

    // The same blows take as much from it as from a wall of stone.
    let loss = [WallPart::Outwall, WallPart::Wall].map(|part| {
        let mut sim = field(&OUTWALLS);
        for x in 54..=74 {
            sim.put_piece(0, x, 52, part);
        }
        let goal = piece_at(&sim, (64, 52));
        let squad = sim.spawn_squad(1, Troop::Spearman, at(64, 55));
        sim.command(1, command::ATTACK_WALL, squad, goal, 0, 0);
        run(&mut sim, 150);
        part.data().hp - hp(&sim, goal)
    });
    assert!(loss[0] > 50);
    assert_eq!(loss[0], loss[1]);
}

#[test]
fn stone_mends_it_and_nothing_is_built_into_it() {
    let mut sim = double();
    let outer = piece_at(&sim, (64, 52));
    hurt(&mut sim, outer, 400);
    let stone = sim.players[0].goods[STONE];
    run(&mut sim, 101);
    assert_eq!(hp(&sim, outer), 540);
    assert_eq!(sim.players[0].goods[STONE], stone - 1);
    for part in [WallPart::Tower, WallPart::Gate] {
        let answer = sim.plan_part(0, part.id(), pack_tile((64, 52)));
        assert!(answer == Reason::NeedsStoneWall || answer == Reason::NeedsStraightWall);
    }
    // A gate behind it needs a straight wall, and the outwall is none of it.
    for x in 54..=74 {
        sim.put_piece(0, x, 51, WallPart::Outwall);
    }
    let answer = sim.plan_part(0, WallPart::Gate.id(), pack_tile((64, 50)));
    assert_eq!(answer, Reason::Ok);
    // Nobody stands on it for good.
    let squad = sim.spawn_squad(0, Troop::Spearman, at(64, 58));
    let to = at(64, 52);
    let done = sim.command(0, command::MOVE, squad, to.x, to.y, 0);
    assert_eq!(done, Reason::PalisadeNotWalkable);
}

/// The computer breaks the outer one, then the inner one, and never stands still for long.
#[test]
fn the_computer_breaks_one_after_the_other() {
    let lineup = Lineup {
        difficulty: Some(auenzwist_sim::data::Difficulty::Hard),
        ..Lineup::default()
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_research(land, 7, lineup);
    grant(&mut sim, 0, &OUTWALLS);
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    let (cx, cy) = sim.map.castles[0];
    for (reach, part) in [(4, WallPart::Wall), (6, WallPart::Outwall)] {
        for x in cx - reach..=cx + 7 + reach {
            for y in cy - reach..=cy + 7 + reach {
                let is_rim = x == cx - reach
                    || x == cx + 7 + reach
                    || y == cy - reach
                    || y == cy + 7 + reach;
                if is_rim {
                    sim.put_piece(0, x, y, part);
                }
            }
        }
    }
    let castle = sim.castle(0).expect("castle").id;
    let mut squads = Vec::new();
    for dx in [-4, 0, 4] {
        let id = sim.spawn_squad(1, Troop::Spearman, at(cx + 4 + dx, cy + 22));
        let done = sim.command(1, command::ATTACK_BUILDING, id, castle, 0, 0);
        assert_eq!(done, Reason::Ok);
        squads.push(id);
    }
    sim.opponent = None;
    // Nobody shoots at them, this is about the way.
    let count = |sim: &Sim, part| sim.walls.pieces.iter().filter(|p| p.part == part).count();
    let (outer, inner) = (count(&sim, WallPart::Outwall), count(&sim, WallPart::Wall));
    let mut fell = [None, None];
    for _ in 0..6000 {
        for man in &mut sim.soldiers {
            man.hp = man.kind.data().hp;
        }
        sim.tick();
        for (at, (part, whole)) in [(WallPart::Outwall, outer), (WallPart::Wall, inner)]
            .into_iter()
            .enumerate()
        {
            if count(&sim, part) < whole {
                fell[at].get_or_insert(sim.tick);
            }
        }
        if sim.winner.is_some() {
            break;
        }
    }
    let [Some(first), Some(second)] = fell else {
        panic!("still stands: {fell:?}");
    };
    assert!(first < second, "{fell:?}");
    assert_eq!(sim.winner, Some(1), "nobody stood still in between");
}

#[test]
fn only_with_the_art_and_never_without_research() {
    let mut sim = field(&OUTWALLS[..2]);
    row(&mut sim, 0, 50..=70, 50);
    assert_eq!(
        build(&mut sim, 0, (56, 52), (57, 52)),
        Reason::NotResearched
    );
    let place = pack_tile((56, 52));
    let mut plain = Sim::without_opponent(7);
    assert_eq!(
        plain.plan_line(0, LINE, place, place).reason,
        Reason::UnknownTarget
    );
    let done = plain.command(0, command::BUILD_OUTWALL, place, place, 0, 0);
    assert_eq!(done, Reason::UnknownTarget);
    grant(&mut sim, 0, &[Advance::Outwall]);
    let done = sim.command(0, command::BUILD_LINE, LINE, place, place, 0);
    assert_eq!(done, Reason::UnknownTarget);
    // The lists of a match without research stay as long as they were.
    assert_eq!((WallPart::ALL.len(), LineKind::ALL.len()), (5, 3));
}

#[test]
fn it_is_saved_while_it_is_built_and_forged_ones_are_refused() {
    let (mut sim, (x, y)) = drawn(&OUTWALLS);
    ring(&mut sim, 0, (x, y), 4);
    assert_eq!(
        build(&mut sim, 0, (x - 3, y + 6), (x + 3, y + 6)),
        Reason::Ok
    );
    run(&mut sim, 3 * TILE_TICKS + 5);
    assert_eq!(problem(&sim), None);
    let mut loaded = Sim::load(&sim.save()).expect("sound");
    for _ in 0..40 {
        run(&mut sim, 10);
        run(&mut loaded, 10);
        assert_eq!(loaded.save(), sim.save());
    }
    // Without the art nobody has one.
    sim.research.as_mut().expect("research").houses[0].known = 0;
    assert!(problem(&sim).is_some());
}

/// Whatever is built around a castle and a market, both sides get there.
#[test]
fn castles_and_markets_stay_within_reach_of_both() {
    let (mut sim, _) = drawn(&OUTWALLS);
    let size = sim.map.size;
    let castles = sim.map.castles;
    for (player, (cx, cy)) in castles.into_iter().enumerate() {
        grant(&mut sim, player, &OUTWALLS);
        for x in cx - 3..=cx + 10 {
            for y in cy - 3..=cy + 10 {
                let is_rim = x == cx - 3 || x == cx + 10 || y == cy - 3 || y == cy + 10;
                let spot = (y * size + x) as usize;
                if is_rim
                    && (x + y) % 3 != 0
                    && sim.view(0)[spot] > 0
                    && !sim.map.terrain[spot].is_wet()
                {
                    sim.put_piece(player, x, y, WallPart::Wall);
                }
            }
        }
    }
    for y in 1..size - 1 {
        for x in 1..size - 1 {
            for player in 0..2 {
                sim.players[player].goods = [2000; 5];
                build(&mut sim, player as i32, (x, y), (x, y));
            }
        }
    }
    run(&mut sim, TILE_TICKS + 20);
    let count = sim.walls.pieces.iter();
    assert!(count.filter(|p| p.part == WallPart::Outwall).count() > 40);
    // Whoever has to break through finds a breach, so an order to storm is always taken.
    for (player, (x, y)) in castles.into_iter().enumerate() {
        let door = at(x + 1, y + Kind::Castle.data().size);
        let id = sim.spawn_squad(player, Troop::Spearman, door);
        let goal = sim.castle(1 - player).expect("castle").id;
        let done = sim.command(player as i32, command::ATTACK_BUILDING, id, goal, 0, 0);
        assert_eq!(done, Reason::Ok, "{player}");
        for &(mx, my) in &sim.map.markets.clone() {
            let (from, to) = ((x + 1, y + Kind::Castle.data().size), (mx, my));
            assert_ne!(way(&sim, player, from, to), FAR, "{player} to {to:?}");
        }
    }
}
