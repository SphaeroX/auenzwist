//! The moat: men wade through it, ladders and rams do not get across.
//! `docs/research/Task_18-research.md`, section 5.2, F3a.

#[path = "common/field_with_research.rs"]
mod common;
#[path = "common/stronghold.rs"]
mod stronghold;

use auenzwist_sim::data::{Kind, LineKind, Reason, Spot, Troop, command};
use auenzwist_sim::field::Field;
use auenzwist_sim::ground::Ground;
use auenzwist_sim::map::Terrain;
use auenzwist_sim::path::FAR;
use auenzwist_sim::research::Advance;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{SaveProblem, Sim, pack_tile};
use common::{at, go, grant, problem, run};
use stronghold::{GATES, MOATS, Tile, dig, drawn, field, forged, ring, row, tile};

const MIDDLE: Tile = (64, 50);
/// `strongholds::MOAT_LINE`.
const LINE: i32 = 3;
const TILE_TICKS: i32 = 20;

type Change<'a> = &'a dyn Fn(&mut [i32]);

/// Water around a ring of walls, `gap` tiles before it.
fn moat_around(sim: &mut Sim, (cx, cy): Tile, reach: i32) {
    let (west, east, north, south) = (cx - reach, cx + reach, cy - reach, cy + reach);
    for (from, to) in [
        ((west, north), (east, north)),
        ((east, north + 1), (east, south)),
        ((east - 1, south), (west, south)),
        ((west, south - 1), (west, north + 1)),
    ] {
        assert_eq!(dig(sim, 0, from, to), Reason::Ok, "{from:?} to {to:?}");
    }
    run(sim, 24 * TILE_TICKS);
}

/// A ring with water before it, and how far out the water is.
fn castle(gap: i32) -> Sim {
    let mut sim = field(&MOATS);
    ring(&mut sim, 0, MIDDLE, 5);
    moat_around(&mut sim, MIDDLE, 5 + gap);
    sim
}

fn piece_at(sim: &Sim, at: Tile) -> i32 {
    let tile = tile(sim, at) as u32;
    let mut pieces = sim.walls.pieces.iter();
    pieces.find(|piece| piece.tile == tile).expect("a piece").id
}

fn way(sim: &Sim, player: usize, from: Tile, to: Tile) -> u32 {
    let ground = Ground::new(sim.view(player));
    let place = |at| ground.place(0, tile(sim, at));
    Field::new(&ground, vec![place(to)]).way(&ground, place(from))
}

fn plan(sim: &Sim, from: Tile, to: Tile) -> auenzwist_sim::LinePlan {
    sim.plan_line(0, LINE, pack_tile(from), pack_tile(to))
}

fn use_gear(sim: &mut Sim, gear: i32, goal: i32) -> Reason {
    sim.command(1, command::USE_GEAR, gear, goal, 0, 0)
}

#[test]
fn it_costs_wood_and_time_and_slows_both_sides() {
    let mut sim = field(&MOATS);
    row(&mut sim, 0, 50..=70, 50);
    let before = sim.players[0].goods;
    let plan = plan(&sim, (52, 52), (61, 52));
    assert_eq!((plan.reason, plan.cost), (Reason::Ok, [40, 0, 0, 0, 0]));
    assert_eq!(dig(&mut sim, 0, (52, 52), (61, 52)), Reason::Ok);
    assert_eq!(sim.players[0].goods[0], before[0] - 40);
    let dry = way(&sim, 1, (55, 53), (55, 51));
    run(&mut sim, 10 * TILE_TICKS - 1);
    assert_eq!(way(&sim, 1, (55, 53), (55, 51)), dry, "it helps as a whole");
    run(&mut sim, 1);
    for player in [0, 1] {
        assert_eq!(way(&sim, player, (55, 53), (55, 51)), 32, "22 and 10");
    }
}

#[test]
fn it_belongs_close_before_an_own_wall() {
    let mut sim = field(&MOATS);
    sim.put_piece(0, 60, 50, WallPart::Palisade);
    sim.put_piece(1, 80, 50, WallPart::Wall);
    for (at, reason) in [
        ((60, 52), Reason::Ok),
        ((62, 52), Reason::Ok),
        ((60, 53), Reason::NeedsOwnWall),
        ((63, 50), Reason::NeedsOwnWall),
        ((80, 52), Reason::NeedsOwnWall),
        ((60, 50), Reason::Blocked),
    ] {
        assert_eq!(plan(&sim, at, at).reason, reason, "{at:?}");
    }
    assert_eq!(dig(&mut sim, 0, (60, 53), (60, 53)), Reason::NeedsOwnWall);
}

#[test]
fn ways_water_buildings_and_driveways_stay_as_they_are() {
    let mut sim = field(&MOATS);
    row(&mut sim, 0, 50..=70, 50);
    sim.put_piece(0, 60, 50, WallPart::Gate);
    let size = sim.map.size;
    let put = |sim: &mut Sim, (x, y): Tile, terrain: Terrain| {
        sim.map.terrain[(y * size + x) as usize] = terrain;
    };
    put(&mut sim, (52, 52), Terrain::Water);
    put(&mut sim, (53, 52), Terrain::Ford);
    put(&mut sim, (54, 52), Terrain::Stone);
    sim.add_building(0, Kind::House, 65, 52, 0, true);
    let way = LineKind::Way.id();
    let laid = sim.plan_line(0, way, pack_tile((56, 52)), pack_tile((56, 52)));
    if laid.reason == Reason::Ok {
        let place = pack_tile((56, 52));
        sim.command(0, command::BUILD_LINE, way, place, place, 0);
        assert_eq!(plan(&sim, (56, 52), (56, 52)).tiles[0].1, Spot::Crossing);
    }
    for (at, reason) in [
        ((52, 52), Reason::NotOnWater),
        ((53, 52), Reason::NotOnWater),
        ((54, 52), Reason::Blocked),
        ((65, 52), Reason::Blocked),
        ((60, 51), Reason::NothingToBuild),
        ((60, 52), Reason::NothingToBuild),
        ((60, 48), Reason::NothingToBuild),
    ] {
        assert_eq!(plan(&sim, at, at).reason, reason, "{at:?}");
    }
    // The line goes on beyond the driveway.
    let across = plan(&sim, (58, 52), (62, 52));
    let spots: Vec<Spot> = across.tiles.iter().map(|(_, spot)| *spot).collect();
    use Spot::{Crossing, New};
    assert_eq!(spots, [New, New, Crossing, New, New]);
    assert_eq!(across.cost[0], 16);
    // In turn nothing else is built on it.
    assert_eq!(dig(&mut sim, 0, (57, 52), (59, 52)), Reason::Ok);
    assert_eq!(plan(&sim, (58, 52), (58, 52)).tiles[0].1, Spot::Paved);
    for line in LineKind::ALL {
        let place = pack_tile((58, 52));
        let answer = sim.plan_line(0, line.id(), place, place).reason;
        assert_eq!(answer, Reason::Blocked, "{line:?}");
    }
    let house = sim.can_place(0, Kind::House.id(), 58, 52, 0);
    assert_ne!(house, Reason::Ok);
}

#[test]
fn it_is_filled_up_for_half_of_the_wood() {
    let mut sim = field(&MOATS);
    row(&mut sim, 0, 50..=70, 50);
    for (ticks, back) in [(10, 40), (10 * TILE_TICKS, 20)] {
        assert_eq!(dig(&mut sim, 0, (52, 52), (61, 52)), Reason::Ok);
        let words = sim.stronghold_words();
        let id = words[words.len() - 15];
        assert_eq!(
            words[words.len() - 14..words.len() - 10],
            [0, sim.tick, 200, 10]
        );
        run(&mut sim, ticks);
        let wood = sim.players[0].goods[0];
        assert_eq!(
            sim.command(1, command::DEMOLISH, id, 0, 0, 0),
            Reason::NotYours
        );
        assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
        assert_eq!(sim.players[0].goods[0], wood + back);
        assert_eq!(way(&sim, 1, (55, 53), (55, 51)), 20);
        assert_eq!(plan(&sim, (52, 52), (61, 52)).cost[0], 40);
    }
}

#[test]
fn neither_ladder_nor_ram_gets_across() {
    for gap in [1, 2] {
        let mut sim = castle(gap);
        let goal = piece_at(&sim, (64, 55));
        let crew = sim.spawn_squad(1, Troop::Sapper, at(64, 64));
        run(&mut sim, 10);
        for kind in [GearKind::Ladder, GearKind::Ram] {
            let place = sim.squad(crew).expect("a squad").anchor;
            let gear = sim.put_gear(1, kind, place, crew, 0);
            assert_eq!(use_gear(&mut sim, gear, goal), Reason::MoatStopsGear);
            // Not told, they do not get there either.
            let done = sim.command(1, command::MOVE, crew, at(64, 57).x, at(64, 56).y, 0);
            assert!(
                matches!(done, Reason::Ok | Reason::MoatStopsGear),
                "{done:?}"
            );
            run(&mut sim, 300);
            let pos = sim.walls.craft.gear.iter().find(|g| g.id == gear);
            let (x, y) = pos.expect("the gear").pos.tile();
            let reach = (x - MIDDLE.0).abs().max((y - MIDDLE.1).abs());
            assert!(reach > 5 + gap, "{kind:?} at {x}, {y}");
            // No site in the water or behind it.
            let site = [pack_tile((64, 55 + gap)), goal];
            let answer = sim.plan_siege(1, command::BUILD_GEAR, [crew, kind.id(), site[0], 0]);
            assert_eq!(answer, Reason::MoatStopsGear, "{kind:?}");
            let outside = pack_tile((64, 62));
            let answer =
                sim.plan_siege(1, command::BUILD_GEAR, [crew, kind.id(), outside, site[1]]);
            assert_eq!(answer, Reason::MoatStopsGear, "{kind:?}");
            assert_eq!(
                sim.command(1, command::TAKE_GEAR, crew, 0, 0, 0),
                Reason::Ok
            );
        }
    }
}

#[test]
fn men_on_foot_and_shelters_do() {
    let mut sim = castle(1);
    let spears = sim.spawn_squad(1, Troop::Spearman, at(64, 64));
    let archers = sim.spawn_squad(1, Troop::Archer, at(60, 64));
    run(&mut sim, 10);
    let roof = sim.squad(archers).expect("a squad").anchor;
    let roof = sim.put_gear(1, GearKind::Shelter, roof, archers, 0);
    let goal = piece_at(&sim, (64, 55));
    let done = sim.command(1, command::ATTACK_WALL, spears, goal, 0, 0);
    assert_eq!(done, Reason::Ok);
    // Through the water to the ground right before the wall is too narrow for a squad.
    let before = sim.piece(goal).expect("a piece").hp;
    go(&mut sim, 1, archers, at(60, 56));
    run(&mut sim, 400);
    assert!(sim.piece(goal).is_none_or(|piece| piece.hp < before));
    let roof = sim.walls.craft.gear.iter().find(|gear| gear.id == roof);
    let (_, y) = roof.expect("the shelter").pos.tile();
    assert!(y <= 57, "the roof stayed behind at {y}");
}

#[test]
fn a_dry_gate_or_an_open_end_lets_gear_through() {
    // An open row: the ladder is carried around the water.
    let mut sim = field(&MOATS);
    row(&mut sim, 0, 56..=72, 50);
    assert_eq!(dig(&mut sim, 0, (56, 51), (72, 51)), Reason::Ok);
    run(&mut sim, 17 * TILE_TICKS);
    let crew = sim.spawn_squad(1, Troop::Spearman, at(64, 60));
    run(&mut sim, 10);
    let place = sim.squad(crew).expect("a squad").anchor;
    let gear = sim.put_gear(1, GearKind::Ladder, place, crew, 0);
    let goal = piece_at(&sim, (64, 50));
    assert_eq!(use_gear(&mut sim, gear, goal), Reason::Ok);
    for _ in 0..900 {
        sim.tick();
        let ladder = sim.walls.craft.gear.iter().find(|g| g.id == gear);
        let (x, y) = ladder.expect("the ladder").pos.tile();
        assert!(!(y == 51 && (56..=72).contains(&x)), "it swims at {x}");
    }
    let ladder = sim.walls.craft.gear.iter().find(|g| g.id == gear);
    assert!(ladder.expect("the ladder").is_standing());

    // The driveway before a gate stays dry, so the ram gets to the gate.
    let mut sim = field(&MOATS);
    ring(&mut sim, 0, MIDDLE, 5);
    let gate = sim.put_piece(0, 64, 55, WallPart::Gate);
    moat_around(&mut sim, MIDDLE, 6);
    let crew = sim.spawn_squad(1, Troop::Spearman, at(64, 64));
    run(&mut sim, 10);
    let place = sim.squad(crew).expect("a squad").anchor;
    let ram = sim.put_gear(1, GearKind::Ram, place, crew, 0);
    let side = piece_at(&sim, (59, 50));
    assert_eq!(use_gear(&mut sim, ram, side), Reason::MoatStopsGear);
    assert_eq!(use_gear(&mut sim, ram, gate), Reason::Ok);
    run(&mut sim, 400);
    let hit = sim.piece(gate).is_none_or(|gate| gate.hp < 1600);
    assert!(hit, "the ram never got to the gate");
}

#[test]
fn a_device_on_the_ground_keeps_its_tile_dry() {
    let mut sim = field(&MOATS);
    row(&mut sim, 0, 50..=70, 50);
    assert_eq!(dig(&mut sim, 0, (56, 52), (62, 52)), Reason::Ok);
    let ram = sim.put_gear(1, GearKind::Ram, at(59, 52), 0, 0);
    run(&mut sim, 7 * TILE_TICKS);
    assert_eq!(way(&sim, 1, (59, 53), (59, 51)), 20);
    assert_eq!(way(&sim, 1, (57, 53), (57, 51)), 32);
    assert!(sim.walls.craft.gear.iter().any(|gear| gear.id == ram));
}

#[test]
fn a_gate_that_comes_later_gets_its_driveway() {
    let mut sim = field(&MOATS);
    row(&mut sim, 0, 50..=70, 50);
    assert_eq!(dig(&mut sim, 0, (56, 52), (64, 52)), Reason::Ok);
    run(&mut sim, 9 * TILE_TICKS);
    let place = pack_tile((60, 50));
    assert_eq!(
        sim.command(0, command::BUILD_GATE, place, 0, 0, 0),
        Reason::Ok
    );
    run(&mut sim, 50);
    assert_eq!(way(&sim, 1, (60, 53), (60, 51)), 32, "not before it stands");
    run(&mut sim, 60);
    assert_eq!(way(&sim, 1, (60, 53), (60, 51)), 20);
    assert_eq!(way(&sim, 1, (58, 53), (58, 51)), 32);
}

/// Whatever is dug around a castle and a market, both sides get there.
#[test]
fn castles_and_markets_stay_within_reach_of_both() {
    let (mut sim, _) = drawn(&MOATS);
    let foe = &MOATS;
    grant(&mut sim, 1, foe);
    let size = sim.map.size;
    let castles = sim.map.castles;
    let (cx, cy) = castles[0];
    for x in cx - 3..=cx + 6 {
        for y in cy - 3..=cy + 6 {
            let is_rim = x == cx - 3 || x == cx + 6 || y == cy - 3 || y == cy + 6;
            let tile = (y * size + x) as usize;
            // Every third tile stays open.
            if is_rim
                && (x + y) % 3 != 0
                && sim.view(0)[tile] > 0
                && !sim.map.terrain[tile].is_wet()
            {
                sim.put_piece(0, x, y, WallPart::Wall);
            }
        }
    }
    for y in 1..size - 1 {
        for x in 1..size - 1 {
            for player in 0..2 {
                sim.players[player].goods = [2000; 5];
                dig(&mut sim, player as i32, (x, y), (x, y));
            }
        }
    }
    run(&mut sim, 30);
    let words = sim.stronghold_words();
    assert!(words[6] > 20, "{} moats", words[6]);
    let before = |(x, y): Tile| (x + 1, y + Kind::Castle.data().size);
    let goals = castles
        .map(before)
        .into_iter()
        .chain(sim.map.markets.clone());
    for goal in goals {
        for player in [0, 1] {
            let from = before(castles[player]);
            assert_ne!(way(&sim, player, from, goal), FAR, "{player} to {goal:?}");
        }
    }
}

#[test]
fn only_with_the_art_and_never_without_research() {
    let mut sim = field(&GATES);
    row(&mut sim, 0, 50..=70, 50);
    assert_eq!(plan(&sim, (56, 52), (57, 52)).reason, Reason::NotResearched);
    assert_eq!(dig(&mut sim, 0, (56, 52), (57, 52)), Reason::NotResearched);
    let mut plain = Sim::without_opponent(7);
    let place = pack_tile((56, 52));
    assert_eq!(
        plain.plan_line(0, LINE, place, place).reason,
        Reason::UnknownTarget
    );
    assert_eq!(
        dig(&mut plain, 0, (56, 52), (57, 52)),
        Reason::UnknownTarget
    );
    grant(&mut sim, 0, &[Advance::Moat]);
    // The general order for lines does not know it.
    let done = sim.command(0, command::BUILD_LINE, LINE, place, place, 0);
    assert_eq!(done, Reason::UnknownTarget);
}

#[test]
fn a_moat_is_saved_and_forged_ones_are_refused() {
    let (mut sim, (x, y)) = drawn(&MOATS);
    ring(&mut sim, 0, (x, y), 4);
    assert_eq!(dig(&mut sim, 0, (x - 3, y - 5), (x + 3, y - 5)), Reason::Ok);
    run(&mut sim, 7 * TILE_TICKS);
    assert_eq!(dig(&mut sim, 0, (x - 3, y + 5), (x + 3, y + 5)), Reason::Ok);
    let crew = sim.spawn_squad(1, Troop::Spearman, at(x, y + 8));
    let place = sim.squad(crew).expect("a squad").anchor;
    sim.put_gear(1, GearKind::Ladder, place, crew, piece_at(&sim, (x, y - 4)));
    run(&mut sim, 60);
    assert_eq!(problem(&sim), None);
    let save = sim.save();
    let mut loaded = Sim::load(&save).expect("sound");
    for _ in 0..60 {
        run(&mut sim, 10);
        run(&mut loaded, 10);
        assert_eq!(loaded.save(), sim.save(), "step {}", sim.tick);
    }

    const PLAYERS: usize = 2;
    let first = sim.stronghold_words();
    assert!(first.len() > 20);
    let find = |words: &[i32]| {
        let mut windows = words.windows(3);
        windows.position(|w| w == [-4, 0, 2]).expect("the block")
    };
    // Behind mark, rests and number of moats: id, owner, number of tiles, tiles, begun.
    let forge = |change: Change| {
        forged(&save, PLAYERS, |words| {
            let start = find(words) + 3;
            change(&mut words[start..]);
        })
    };
    let changes: [Change; 7] = [
        &|moat| moat[0] = 1,
        &|moat| moat[1] = 1,
        &|moat| moat[1] = 2,
        &|moat| moat[3] = moat[4],
        &|moat| moat[3] = i32::MAX,
        &|moat| moat[3] += 128,
        &|moat| moat[10] = 1_000_000,
    ];
    for (at, change) in changes.into_iter().enumerate() {
        let forged = forge(change);
        assert_eq!(Sim::load(&forged).err(), Some(SaveProblem::Damaged), "{at}");
    }
    let untouched = forge(&|_| {});
    assert_eq!(untouched, save);
}

/// Wood that was missing comes from the exchange and goes back as coins.
#[test]
fn the_exchange_pays_for_it() {
    let mut sim = field(&MOATS);
    grant(
        &mut sim,
        0,
        &[Advance::MarketOrder, Advance::Staple, Advance::Exchange],
    );
    row(&mut sim, 0, 50..=70, 50);
    sim.players[0].goods = [10, 0, 0, 100, 400];
    assert_eq!(sim.command(0, command::EXCHANGE, 1, 0, 0, 0), Reason::Ok);
    let coins = sim.players[0].goods[4];
    assert_eq!(dig(&mut sim, 0, (52, 52), (61, 52)), Reason::Ok);
    assert_eq!(sim.players[0].goods[0], 0);
    assert!(sim.players[0].goods[4] < coins);
    run(&mut sim, 5);
    let words = sim.stronghold_words();
    let id = words[words.len() - 15];
    assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
    assert_eq!(sim.players[0].goods[0], 10);
    assert_eq!(sim.players[0].goods[4], coins);
}
