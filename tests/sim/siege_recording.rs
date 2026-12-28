//! A siege with every device, fire, bees and stones as a reference for `sim.wasm`:
//! `tests/support/native-siege.ts` starts this file and lets the browsers go on from the same
//! save.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Difficulty, Kind, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::Point;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};
use walls::piece_at;

const TICKS: i32 = 1200;
const STEP: i32 = 10;
const REACH: i32 = 8;

/// `cargo test --test siege_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints two sieges"]
fn print_sieges() {
    let sieges: Vec<String> = [Land::SMALL, Land::LARGE].map(print_siege).into();
    println!("sieges [{}]", sieges.join(","));
}

/// The scene is worth nothing if some of it does not happen.
#[test]
fn everything_happens_in_the_siege() {
    for size in [Land::SMALL, Land::LARGE] {
        print_siege(size);
    }
}

/// The middle of the first dry open place for a ring and an army south of it.
fn open_place(sim: &Sim) -> (i32, i32) {
    let size = sim.map.size;
    let is_free = |x: i32, y: i32| {
        let is_inside = (1..size - 1).contains(&x) && (1..size - 1).contains(&y);
        let tile = (y * size + x) as usize;
        is_inside && sim.view(0)[tile] > 0 && !sim.map.terrain[tile].is_wet()
    };
    let is_open = |x: i32, y: i32| {
        let mut columns = x - REACH - 1..=x + REACH + 1;
        columns.all(|column| (y - REACH - 1..=y + REACH + 10).all(|row| is_free(column, row)))
    };
    let mut places = (0..size).flat_map(|y| (0..size).map(move |x| (x, y)));
    places.find(|&(x, y)| is_open(x, y)).expect("an open place")
}

fn print_siege(size: i32) -> String {
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, 21, Some(Difficulty::Hard));
    // The computer would lead its crews away from the scene.
    sim.opponent = None;
    let (x, y) = open_place(&sim);
    walls::ring(&mut sim, 0, (x, y), REACH, WallPart::Wall);
    sim.put_piece(0, x, y + REACH, WallPart::Gate);
    for player in &mut sim.players {
        player.residents = 260;
        player.goods = [900; 5];
    }
    let center = |x: i32, y: i32| Point::tile_center(x, y);
    let guards =
        [-3, 0, 3].map(|east| sim.spawn_squad(0, Troop::Spearman, center(x + east, y + REACH - 2)));
    let riders = sim.spawn_squad(0, Troop::MountedKnight, center(x - 4, y));
    let crews: Vec<i32> = [-7, -2, 2, 6]
        .iter()
        .map(|east| sim.spawn_squad(1, Troop::Sapper, center(x + east, y + REACH + 5)))
        .collect();
    let foes: Vec<i32> = [-6, -2, 2, 6]
        .iter()
        .map(|east| sim.spawn_squad(1, Troop::Spearman, center(x + east, y + REACH + 9)))
        .collect();
    let gate = piece_at(&sim, (x, y + REACH));
    let wall = piece_at(&sim, (x + 5, y + REACH));
    let devices = [
        (GearKind::Sling, crews[0], gate),
        (GearKind::Ram, crews[1], gate),
        (GearKind::Shelter, crews[1], 0),
        (GearKind::Ladder, crews[3], wall),
    ]
    .map(|(kind, crew, goal)| {
        let place = sim.squad(crew).expect("a crew").anchor;
        (sim.put_gear(1, kind, place, crew, goal), goal)
    });
    let save = sim.save();

    // Between two steps, after the sums of the step before.
    let mut give: Vec<[i32; 7]> = Vec::new();
    let mut sums = Vec::new();
    let mut seen = [false; 8];
    while sim.tick <= TICKS {
        let mut orders: Vec<(i32, i32, [i32; 4])> = Vec::new();
        let ram = siege::gear(&sim, devices[1].0).map(|ram| pack_tile(ram.pos.tile()));
        match sim.tick {
            0 => {
                for (at, id) in guards.into_iter().enumerate() {
                    let to = center(x - 3 + 3 * at as i32, y + REACH);
                    orders.push((0, command::MOVE, [id, to.x, to.y, 0]));
                }
                let postern = pack_tile((x - REACH, y));
                orders.push((0, command::BUILD_POSTERN, [postern, 0, 0, 0]));
                let site = pack_tile((x + 3, y + REACH + 7));
                let build = [crews[2], GearKind::Shelter.id(), site, 0];
                orders.push((1, command::BUILD_GEAR, build));
            }
            60 => {
                for (id, goal) in [devices[1], devices[3]] {
                    orders.push((1, command::USE_GEAR, [id, goal, 0, 0]));
                }
            }
            130 => orders.push((0, command::DROP_STONES, [guards[1], 1, 0, 0])),
            200 | 500 => {
                if let Some(at) = ram {
                    orders.push((0, command::THROW, [guards[1], 0, at, 0]));
                }
            }
            220 => {
                if let Some(at) = ram {
                    orders.push((1, command::DOUSE, [crews[1], at, 0, 0]));
                }
            }
            350 | 750 => {
                let at = pack_tile((x, y + REACH));
                for id in &foes {
                    orders.push((1, command::THROW, [*id, 1, at, 0]));
                }
            }
            100 => {
                for id in &foes {
                    let to = center(x + 5, y + REACH + 2);
                    orders.push((1, command::MOVE, [*id, to.x, to.y, 0]));
                }
            }
            800 => orders.push((0, command::ATTACK_GEAR, [riders, devices[0].0, 0, 0])),
            _ => {}
        }
        for (player, kind, [a, b, c, d]) in orders {
            sim.command(player, kind, a, b, c, d);
            give.push([sim.tick, player, kind, a, b, c, d]);
        }
        if sim.tick == TICKS {
            break;
        }
        sim.tick();
        let craft = &sim.walls.craft;
        let now = [
            craft.gear.iter().any(|gear| gear.is_standing()),
            craft.gear.iter().any(|gear| !gear.climbers.is_empty()),
            !craft.fires.is_empty(),
            !craft.swarms.is_empty(),
            !craft.stones.is_empty(),
            !craft.dousing.is_empty(),
            !craft.droppers.is_empty(),
            craft.gear.iter().any(|gear| gear.site > 0),
        ];
        for (seen, now) in seen.iter_mut().zip(now) {
            *seen |= now;
        }
        if sim.tick % STEP == 0 {
            let mut words = sim.checksums().words().to_vec();
            words.extend(sim.siege_words());
            sums.push(words);
        }
    }
    assert_eq!(seen, [true; 8], "{size}: all of it happens");
    format!("{{\"save\":{save:?},\"commands\":{give:?},\"sums\":{sums:?}}}")
}

/// `cargo test --test siege_recording -- --ignored --nocapture print_crowds`
#[test]
#[ignore = "prints two crowded sieges"]
fn print_crowds() {
    let crowds: Vec<String> = [Land::SMALL, Land::LARGE].map(print_crowd).into();
    println!("crowds [{}]", crowds.join(","));
}

#[test]
fn everybody_fights_in_the_crowd() {
    for size in [Land::SMALL, Land::LARGE] {
        print_crowd(size);
    }
}

/// 800 men with a dozen devices around a ring that is too small for them.
fn print_crowd(size: i32) -> String {
    const LAST: i32 = 600;
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, 21, Some(Difficulty::Hard));
    sim.opponent = None;
    let (x, y) = open_place(&sim);
    walls::ring(&mut sim, 0, (x, y), REACH, WallPart::Wall);
    sim.put_piece(0, x, y + REACH, WallPart::Gate);
    let house = sim.add_building(0, Kind::House, x - 1, y - 1, 0, true);
    for player in &mut sim.players {
        player.goods = [900; 5];
    }
    let mut places: Vec<(i32, i32)> = (1..size - 1)
        .flat_map(|row| (1..size - 1).map(move |column| (column, row)))
        .filter(|&(column, row)| sim.view(0)[(row * size + column) as usize] > 0)
        .collect();
    places.sort_by_key(|&(column, row)| ((column - x).pow(2) + (row - y).pow(2), row, column));
    let is_inside =
        |&(column, row): &(i32, i32)| (column - x).abs() < REACH - 1 && (row - y).abs() < REACH - 1;
    let is_outside =
        |&(column, row): &(i32, i32)| (column - x).abs().max((row - y).abs()) > REACH + 3;
    let inside: Vec<_> = places
        .iter()
        .copied()
        .filter(is_inside)
        .step_by(3)
        .collect();
    let outside: Vec<_> = places
        .iter()
        .copied()
        .filter(is_outside)
        .step_by(5)
        .collect();
    let mut squads = [Vec::new(), Vec::new()];
    for (owner, places) in [inside, outside].iter().enumerate() {
        let mut men = 0;
        for (turn, &(column, row)) in places.iter().enumerate() {
            if men >= 400 {
                break;
            }
            let kind = Troop::EVERY[turn % 6];
            let id = sim.spawn_squad(owner, kind, Point::tile_center(column, row));
            men += sim.soldiers.iter().filter(|man| man.squad == id).count();
            squads[owner].push(id);
        }
        assert!(men >= 400, "{size}: {men} men of {owner}");
    }
    let men = sim.soldiers.len();
    let on_foot = squads[1]
        .iter()
        .copied()
        .filter(|&id| sim.squad(id).expect("a squad").kind != Troop::MountedKnight);
    let crews: Vec<i32> = on_foot.take(12).collect();
    let mut first = Vec::new();
    for (at, &crew) in crews.iter().enumerate() {
        let goal = piece_at(&sim, (x - 6 + at as i32, y + REACH));
        let place = sim.squad(crew).expect("a crew").anchor;
        let id = sim.put_gear(1, GearKind::ALL[at % 4], place, crew, goal);
        first.push([0, 1, command::USE_GEAR, id, goal, 0, 0]);
    }
    for id in squads[1].iter().filter(|id| !crews.contains(id)) {
        first.push([0, 1, command::ATTACK_BUILDING, *id, house, 0, 0]);
    }
    let save = sim.save();
    let mut sums = Vec::new();
    for [_, player, kind, a, b, c, d] in first.iter().copied() {
        sim.command(player, kind, a, b, c, d);
    }
    let mut most = 0;
    while sim.tick < LAST {
        sim.tick();
        most = most.max(sim.walls.craft.gear.len());
        if sim.tick % STEP == 0 {
            let mut words = sim.checksums().words().to_vec();
            words.extend(sim.siege_words());
            sums.push(words);
        }
    }
    assert_eq!(most, 12);
    assert!(sim.soldiers.len() < men, "nobody fought");
    format!("{{\"save\":{save:?},\"commands\":{first:?},\"sums\":{sums:?}}}")
}
