//! How an army of the computer storms a castle behind a wall:
//! `docs/research/Task_16-opponent-war.md`, sections 4.2 to 4.6.

#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Difficulty, Kind, MINUTE, Order, Troop, command};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Foe, Sim};
use walls::{Tile, order, piece_at, run};

const LEVELS: [Difficulty; 3] = [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard];
/// Tiles between the castle and the wall around it.
const MARGIN: i32 = 5;

/// Level grass, a computer with nothing but its castle, and a player who does nothing.
fn field(difficulty: Difficulty) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("land");
    let mut sim = Sim::on(land, 7, Some(difficulty));
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    // Any change of buildings makes the simulation work out the ground again.
    let id = sim.add_building(0, Kind::House, 1, 1, 0, true);
    sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    sim.players[1].goods = [0; 5];
    sim
}

fn center(sim: &Sim, player: usize) -> Point {
    sim.castle(player).expect("castle").center()
}

/// The wall around the castle of player 0.
fn wall_in(sim: &mut Sim, part: WallPart) {
    let (x, y) = sim.map.castles[0];
    let (left, top) = (x - MARGIN, y - MARGIN);
    let edge = 7 + 2 * MARGIN;
    for row in top..=top + edge {
        for column in left..=left + edge {
            if row == top || row == top + edge || column == left || column == left + edge {
                sim.put_piece(0, column, row, part);
            }
        }
    }
}

/// Squads of the computer at its castle that may set out at once.
fn army(sim: &mut Sim, kinds: &[Troop], difficulty: Difficulty) -> Vec<i32> {
    let home = center(sim, 1);
    let place = Point::new(home.x, home.y + 5 * UNIT);
    let ids = kinds
        .iter()
        .map(|&kind| sim.spawn_squad(1, kind, place))
        .collect();
    sim.tick = difficulty.data_on(sim.map.size).first_feud;
    ids
}

fn goal(sim: &Sim, id: i32) -> Option<Foe> {
    sim.squad(id)
        .filter(|squad| squad.order == Order::Attack)
        .and_then(|squad| squad.goal)
}

/// What a squad works at or is on its way to, whatever the order says.
fn piece_of(sim: &Sim, id: i32) -> Option<i32> {
    let foe = sim.squad(id).and_then(|squad| squad.foe);
    match goal(sim, id) {
        Some(Foe::Wall(piece)) => Some(piece),
        _ => match foe {
            Some(Foe::Wall(piece)) => Some(piece),
            _ => None,
        },
    }
}

fn wait_until(sim: &mut Sim, what: &str, is_so: impl Fn(&Sim) -> bool) {
    let until = sim.tick + 8 * MINUTE;
    while !is_so(sim) {
        assert!(sim.tick < until && sim.winner.is_none(), "never {what}");
        sim.tick();
    }
}

fn tile_of(sim: &Sim, piece: i32) -> Tile {
    let piece = sim.piece(piece).expect("piece");
    let size = sim.map.size;
    (piece.tile as i32 % size, piece.tile as i32 / size)
}

fn storms(difficulty: Difficulty, prepare: impl Fn(&mut Sim)) -> (Sim, Vec<i32>, i32) {
    let mut sim = field(difficulty);
    wall_in(&mut sim, WallPart::Wall);
    prepare(&mut sim);
    let ids = army(&mut sim, &[Troop::Spearman; 3], difficulty);
    // The second and third wave are larger, so that all of them may go.
    wait_until(&mut sim, "at the wall", |sim| {
        ids.iter().any(|&id| piece_of(sim, id).is_some())
    });
    let first = ids.iter().find_map(|&id| piece_of(&sim, id)).expect("one");
    (sim, ids, first)
}

/// Archers stand above the piece that lies nearest. The gate is out of their reach.
#[test]
fn an_army_goes_for_the_weak_place_and_not_for_the_strong_one() {
    let (sim, _, nearest) = storms(Difficulty::Easy, |_| {});
    let strong = tile_of(&sim, nearest);
    let (x, y) = sim.map.castles[0];
    let is_row = strong.1 == y + 7 + MARGIN || strong.1 == y - MARGIN;
    // Along the wall, away from the nearer corner.
    let along = if is_row {
        let way = if strong.0 > x + 3 { -10 } else { 10 };
        (strong.0 + way, strong.1)
    } else {
        let way = if strong.1 > y + 3 { -10 } else { 10 };
        (strong.0, strong.1 + way)
    };
    let prepare = |sim: &mut Sim| {
        sim.put_piece(0, along.0, along.1, WallPart::Gate);
        for _ in 0..2 {
            let id = sim.spawn_squad(0, Troop::Archer, Point::tile_center(x + 3, y + 10));
            order(sim, 0, command::MOVE, {
                let to = Point::tile_center(strong.0, strong.1);
                [id, to.x, to.y]
            });
        }
        run(sim, 300);
        assert!(!sim.walls.up.is_empty(), "nobody on the wall");
    };
    for difficulty in LEVELS {
        let (sim, _, piece) = storms(difficulty, prepare);
        let place = tile_of(&sim, piece);
        let gate = piece_at(&sim, along);
        if difficulty == Difficulty::Easy {
            assert_ne!(piece, gate, "the easy one looks no farther");
        } else {
            assert_eq!(piece, gate, "{difficulty:?} at {place:?}");
        }
    }
}

/// Everybody works at the same piece, and once it has fallen they go for the castle.
#[test]
fn a_whole_army_breaks_one_piece_and_goes_on_to_the_castle() {
    let difficulty = Difficulty::Hard;
    let mut sim = field(difficulty);
    wall_in(&mut sim, WallPart::Palisade);
    let kinds = [Troop::Spearman, Troop::Archer, Troop::Spearman];
    let ids = army(&mut sim, &kinds, difficulty);
    wait_until(&mut sim, "at the wall", |sim| {
        ids.iter().filter(|&&id| goal(sim, id).is_some()).count() == 2
    });
    let goals: Vec<i32> = ids
        .iter()
        .filter_map(|&id| match goal(&sim, id) {
            Some(Foe::Wall(piece)) => Some(piece),
            _ => None,
        })
        .collect();
    assert_eq!(goals.len(), 2);
    assert_eq!(goals[0], goals[1]);
    wait_until(&mut sim, "through", |sim| sim.piece(goals[0]).is_none());
    run(&mut sim, 20);
    let castle = sim.castle(0).expect("castle").id;
    for &id in &ids {
        if let Some(goal) = goal(&sim, id) {
            assert_eq!(goal, Foe::Building(castle));
        }
    }
    assert_eq!(sim.walls.rubble.len(), 1);
}

/// Player 0 has squads that stay where they are, near his castle.
fn guards(sim: &mut Sim, kind: Troop, count: usize) {
    let home = center(sim, 0);
    for at in 0..count as i32 {
        let place = Point::new(
            home.x + (at % 4 - 2) * 2 * UNIT,
            home.y - (6 + at / 4) * UNIT,
        );
        let id = sim.spawn_squad(0, kind, place);
        order(sim, 0, command::HOLD, [id, 1, 0]);
    }
}

/// The third attack of a computer that lost two bands before: three squads.
fn third_attack(difficulty: Difficulty, prepare: impl Fn(&mut Sim)) -> (Sim, Vec<i32>) {
    let mut sim = field(difficulty);
    prepare(&mut sim);
    let ids = army(&mut sim, &[Troop::Spearman; 6], difficulty);
    let wanted = 3;
    loop {
        wait_until(&mut sim, "an attack", |sim| {
            ids.iter().any(|&id| goal(sim, id).is_some())
        });
        let gone: Vec<i32> = ids
            .iter()
            .copied()
            .filter(|&id| goal(&sim, id).is_some())
            .collect();
        if gone.len() >= wanted {
            return (sim, gone);
        }
        // They come home.
        for &id in &gone {
            order(&mut sim, 1, command::RETREAT, [id, 0, 0]);
        }
    }
}

/// Without a chance the storm becomes a raid on what lies outside. Without anything there the
/// castle is left, so that a match always goes on.
#[test]
fn an_army_without_a_chance_raids_instead_of_storming() {
    for (guards_there, has_house) in [(1, true), (14, true), (14, false)] {
        let (sim, ids) = third_attack(Difficulty::Hard, |sim| {
            guards(sim, Troop::FootKnight, guards_there);
            if has_house {
                let (x, y) = sim.map.castles[0];
                sim.add_building(0, Kind::House, x - 20, y, 0, true);
            }
        });
        let castle = sim.castle(0).expect("castle").id;
        let is_raid = guards_there == 14 && has_house;
        for id in ids {
            let goal = goal(&sim, id);
            let is_castle = goal == Some(Foe::Building(castle));
            assert_eq!(is_castle, !is_raid, "{guards_there} {has_house}: {goal:?}");
        }
    }
}

/// Raids brought the lower levels nothing, so they storm as before.
#[test]
fn only_the_hard_computer_raids() {
    for difficulty in LEVELS {
        let (sim, ids) = third_attack(difficulty, |sim| {
            guards(sim, Troop::FootKnight, 14);
            let (x, y) = sim.map.castles[0];
            sim.add_building(0, Kind::House, x - 20, y, 0, true);
        });
        let castle = sim.castle(0).expect("castle").id;
        for id in ids {
            let is_castle = goal(&sim, id) == Some(Foe::Building(castle));
            assert_eq!(is_castle, difficulty != Difficulty::Hard, "{difficulty:?}");
        }
    }
}

/// The choice falls before the castle. Whoever has begun to storm does not turn to a hut because
/// some have fallen meanwhile.
#[test]
fn a_storm_that_has_begun_does_not_become_a_raid() {
    let (mut sim, ids) = third_attack(Difficulty::Hard, |sim| {
        let (x, y) = sim.map.castles[0];
        sim.add_building(0, Kind::House, x - 20, y, 0, true);
    });
    guards(&mut sim, Troop::FootKnight, 14);
    for &id in &ids {
        // As after a fight on the way.
        order(&mut sim, 1, command::HOLD, [id, 0, 0]);
    }
    run(&mut sim, 11);
    let castle = sim.castle(0).expect("castle").id;
    for id in ids {
        assert_eq!(goal(&sim, id), Some(Foe::Building(castle)));
    }
}

/// Three squads work at the wall when a much stronger enemy comes out. All leave together.
#[test]
fn an_army_at_the_wall_leaves_when_a_much_stronger_one_comes() {
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        let (mut sim, ids, piece) = storms(difficulty, |_| {});
        let storming: Vec<i32> = ids
            .into_iter()
            .filter(|&id| piece_of(&sim, id).is_some())
            .collect();
        assert!(storming.len() >= 2);
        let (x, y) = tile_of(&sim, piece);
        wait_until(&mut sim, "at work", |sim| {
            let place = Point::tile_center(x, y);
            storming.iter().all(|&id| {
                let squad = sim.squad(id).expect("squad");
                squad.anchor.within(place, 4 * UNIT)
            })
        });
        let place = sim.squad(storming[0]).expect("squad").anchor;
        for _ in 0..8 {
            let id = sim.spawn_squad(0, Troop::FootKnight, place);
            order(&mut sim, 0, command::HOLD, [id, 1, 0]);
        }
        run(&mut sim, difficulty.data().think_ticks + 1);
        for &id in &storming {
            let order = sim.squad(id).map(|squad| squad.order);
            assert!(matches!(order, None | Some(Order::Retreat)), "{order:?}");
        }
    }
}

/// Whoever hacks at a wall is not slain without lifting his spear against somebody else.
#[test]
fn an_army_at_the_wall_turns_on_whoever_falls_upon_it() {
    let difficulty = Difficulty::Hard;
    let (mut sim, ids, piece) = storms(difficulty, |_| {});
    let (x, y) = tile_of(&sim, piece);
    let place = Point::tile_center(x, y);
    wait_until(&mut sim, "at work", |sim| {
        ids.iter().any(|&id| {
            piece_of(sim, id).is_some()
                && sim.squad(id).expect("squad").anchor.within(place, 2 * UNIT)
        })
    });
    let at_work: Vec<i32> = ids
        .into_iter()
        .filter(|&id| piece_of(&sim, id).is_some())
        .collect();
    let anchor = sim.squad(at_work[0]).expect("squad").anchor;
    let foe = sim.spawn_squad(0, Troop::Spearman, anchor);
    run(&mut sim, 25);
    let fights = |id: &&i32| {
        let squad = sim.squad(**id);
        squad.is_some_and(|squad| squad.foe == Some(Foe::Squad(foe)))
    };
    assert!(
        at_work.iter().filter(fights).count() >= 1,
        "nobody defends himself"
    );
    wait_until(&mut sim, "rid of him", |sim| {
        sim.squad(foe).is_none_or(|squad| squad.flees)
    });
    run(&mut sim, 60);
    let back = at_work.iter().filter(|&&id| piece_of(&sim, id).is_some());
    assert!(back.count() >= 1, "nobody goes back to the wall");
}

/// Arrows do little to a wall, but much to whoever stands behind a palisade.
#[test]
fn archers_before_a_wall_shoot_at_whoever_is_in_reach() {
    let difficulty = Difficulty::Hard;
    let mut sim = field(difficulty);
    wall_in(&mut sim, WallPart::Palisade);
    let id = army(&mut sim, &[Troop::Archer, Troop::Archer], difficulty)[0];
    wait_until(&mut sim, "at the wall", |sim| {
        let squad = sim.squad(id).expect("squad");
        matches!(goal(sim, id), Some(Foe::Wall(piece)) if {
            let (x, y) = tile_of(sim, piece);
            squad.anchor.within(Point::tile_center(x, y), 5 * UNIT)
        })
    });
    let (x, y) = tile_of(&sim, piece_of(&sim, id).expect("a piece"));
    let (wall, home) = (Point::tile_center(x, y), center(&sim, 0));
    let foe = sim.spawn_squad(0, Troop::Spearman, wall.towards(home, 2 * UNIT));
    order(&mut sim, 0, command::HOLD, [foe, 1, 0]);
    run(&mut sim, 15);
    assert_eq!(goal(&sim, id), Some(Foe::Squad(foe)));
}

/// Archers on the ground go wherever the army goes, so they make no place worse than others.
#[test]
fn archers_on_the_ground_do_not_send_the_army_around() {
    let nearest = |archers: usize| {
        let mut sim = field(Difficulty::Hard);
        wall_in(&mut sim, WallPart::Palisade);
        let ids = army(&mut sim, &[Troop::Spearman; 3], Difficulty::Hard);
        let is_near = |sim: &Sim| {
            let castle = center(sim, 0);
            let squad = sim.squad(ids[0]).expect("squad");
            squad.anchor.within(castle, 24 * UNIT)
        };
        wait_until(&mut sim, "near", is_near);
        let from = sim.squad(ids[0]).expect("squad").anchor;
        let place = center(&sim, 0).towards(from, 7 * UNIT);
        for _ in 0..archers {
            let id = sim.spawn_squad(0, Troop::Archer, place);
            order(&mut sim, 0, command::HOLD, [id, 1, 0]);
        }
        wait_until(&mut sim, "a goal", |sim| {
            ids.iter()
                .any(|&id| matches!(goal(sim, id), Some(Foe::Wall(_))))
        });
        let piece = ids.iter().find_map(|&id| piece_of(&sim, id));
        tile_of(&sim, piece.expect("a piece"))
    };
    assert_eq!(nearest(1), nearest(0));
}

/// The place gets much worse while they work at it: only the hard one goes elsewhere.
#[test]
fn only_the_hard_computer_thinks_again_during_a_storm() {
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        let (mut sim, ids, piece) = storms(difficulty, |_| {});
        let (x, y) = sim.map.castles[0];
        let (px, py) = tile_of(&sim, piece);
        // A gate beside it: a third cheaper, as good as at the same distance.
        let near = if py == y - MARGIN || py == y + 7 + MARGIN {
            let way = if px > x + 3 { -4 } else { 4 };
            (px + way, py)
        } else {
            let way = if py > y + 3 { -4 } else { 4 };
            (px, py + way)
        };
        sim.put_piece(0, near.0, near.1, WallPart::PalisadeGate);
        run(&mut sim, 60);
        let gate = piece_at(&sim, near);
        let there = ids
            .iter()
            .filter(|&&id| goal(&sim, id) == Some(Foe::Wall(gate)));
        let is_there = there.count() >= 2;
        assert_eq!(is_there, difficulty == Difficulty::Hard, "{difficulty:?}");
    }
}

/// Sappers and spearmen against a stone wall.
fn with_sappers(liking: Option<i32>) -> (Sim, Vec<i32>) {
    let mut sim = field(Difficulty::Medium);
    wall_in(&mut sim, WallPart::Wall);
    sim.opponent.as_mut().expect("computer").ram = liking;
    let kinds = [Troop::Spearman, Troop::Spearman, Troop::Sapper];
    let ids = army(&mut sim, &kinds, Difficulty::Medium);
    (sim, ids)
}

/// Runs until the ram is begun. The computer always has the wood for it.
fn wait_for_ram(sim: &mut Sim) {
    let until = sim.tick + 8 * MINUTE;
    while !has_ram(sim) {
        assert!(sim.tick < until && sim.winner.is_none(), "never a ram");
        sim.players[1].goods = [100, 0, 0, 0, 0];
        sim.tick();
    }
}

fn has_ram(sim: &Sim) -> bool {
    !sim.walls.craft.gear.is_empty()
}

/// Two squads set out first. Whoever likes rams takes his sappers along, and the others wait
/// out of reach until the ram is there.
#[test]
fn whoever_likes_rams_breaks_a_stone_wall_with_one() {
    let (mut sim, ids) = with_sappers(Some(60));
    wait_for_ram(&mut sim);
    let goal_of_ram = sim.walls.craft.gear[0].goal;
    let place = {
        let (x, y) = tile_of(&sim, goal_of_ram);
        Point::tile_center(x, y)
    };
    let is_there = |sim: &Sim| {
        let ram = sim.walls.craft.gear.first().expect("the ram");
        ram.site == 0 && ram.pos.within(place, 2 * UNIT)
    };
    while !is_there(&sim) {
        assert!(sim.tick < 20 * MINUTE, "never at the wall");
        for &id in &ids {
            assert_eq!(goal(&sim, id), None, "nobody storms without the ram");
        }
        sim.tick();
    }
    wait_until(&mut sim, "through", |sim| sim.piece(goal_of_ram).is_none());
    let castle = sim.castle(0).expect("castle").id;
    wait_until(&mut sim, "on to the castle", |sim| {
        let on = ids
            .iter()
            .filter(|&&id| goal(sim, id) == Some(Foe::Building(castle)));
        on.count() >= 2
    });
}

#[test]
fn nobody_builds_a_ram_without_a_liking_for_it() {
    let (mut sim, _) = with_sappers(None);
    let until = sim.tick + 8 * MINUTE;
    while sim.walls.rubble.is_empty() {
        assert!(!has_ram(&sim) && sim.tick < until);
        sim.players[1].goods = [100, 0, 0, 0, 0];
        sim.tick();
    }
}

/// A ram without a crew is no reason to stand around for ever.
#[test]
fn an_army_goes_on_by_hand_when_its_ram_is_lost() {
    let (mut sim, ids) = with_sappers(Some(60));
    wait_for_ram(&mut sim);
    let sappers = ids[2];
    sim.soldiers.retain(|man| man.squad != sappers);
    sim.squads.retain(|squad| squad.id != sappers);
    wait_until(&mut sim, "through", |sim| !sim.walls.rubble.is_empty());
}

/// Saved while the ram is under way and while they storm, a match goes on as if nothing happened.
/// The land stays as it was drawn, because loading draws it anew.
#[test]
fn a_storm_goes_on_the_same_after_loading() {
    let land = Land::new(Land::SMALL, 2).expect("land");
    let mut sim = Sim::on(land, 7, Some(Difficulty::Hard));
    wall_in(&mut sim, WallPart::Wall);
    sim.opponent.as_mut().expect("computer").ram = Some(60);
    let kinds = [Troop::Spearman, Troop::Spearman, Troop::Sapper];
    let ids = army(&mut sim, &kinds, Difficulty::Hard);
    wait_for_ram(&mut sim);
    let mut has_stormed = false;
    for _ in 0..8 {
        let mut loaded = Sim::load(&sim.save()).expect("sound");
        run(&mut sim, MINUTE / 2);
        run(&mut loaded, MINUTE / 2);
        assert_eq!(loaded.checksums(), sim.checksums(), "{}", sim.tick);
        has_stormed |= ids.iter().any(|&id| goal(&sim, id).is_some());
    }
    assert!(has_stormed);
}

#[test]
fn sappers_are_trained_for_a_ram_once_there_is_stone() {
    for (liking, part, wanted) in [
        (Some(60), WallPart::Wall, 1),
        (Some(60), WallPart::Palisade, 0),
        (None, WallPart::Wall, 0),
    ] {
        let mut sim = field(Difficulty::Medium);
        wall_in(&mut sim, part);
        sim.opponent.as_mut().expect("computer").ram = liking;
        let (x, y) = sim.map.castles[1];
        sim.add_building(1, Kind::Barracks, x, y + 12, 0, true);
        while sim.tick < 4 * MINUTE {
            sim.players[1].goods = [190; 5];
            sim.players[1].residents = 80;
            sim.tick();
        }
        let sappers = sim
            .squads
            .iter()
            .filter(|squad| squad.kind == Troop::Sapper);
        assert_eq!(sappers.count(), wanted, "{liking:?} {part:?}");
    }
}

fn source(file: &str) -> String {
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/src/");
    std::fs::read_to_string(format!("{path}{file}")).expect("source")
}

/// What it sees of a wall is how damaged it looks, and never the exact strength.
#[test]
fn hostile_walls_have_only_kind_place_and_stage() {
    let code = source("sight.rs");
    let body = code.split("struct SeenWall {").nth(1).expect("struct");
    let body = body.split('}').next().expect("end");
    let fields: Vec<&str> = body
        .lines()
        .filter_map(|line| line.trim().strip_prefix("pub ")?.split(':').next())
        .collect();
    assert_eq!(fields, ["id", "part", "tile", "stage"]);
}

/// The same bans as in `town.rs` for the files that came later.
#[test]
fn the_army_sees_only_what_a_player_sees_and_acts_only_by_commands() {
    let imports = |file: &str| {
        let code = source(file);
        assert!(!code.contains("Sim"), "{file} knows the match");
        for word in ["rng", "tick()"] {
            assert!(!code.contains(word), "{file}: {word}");
        }
    };
    imports("assault.rs");
    imports("houses.rs");
    for file in ["storm.rs", "opponent.rs"] {
        let code = source(file);
        for forbidden in [
            "rng",
            ".buildings",
            ".walls.",
            ".piece(",
            ".pieces",
            ".craft",
            "add_building",
            "spawn_squad",
            ".pay(",
            ".earn(",
            "players.iter",
            "squads.iter_mut",
            "soldiers.iter_mut",
            "give_order",
            "hurt_wall",
        ] {
            assert!(!code.contains(forbidden), "{file}: {forbidden}");
        }
        for line in code.lines().map(str::trim) {
            let is_write = line.starts_with("sim.") && line.contains(" = ");
            assert!(!is_write, "{file}: {line}");
        }
    }
    let code = source("storm.rs");
    assert_eq!(code.matches(".execute(").count(), 0);
    let own = code.matches("players[self.player()]").count();
    assert_eq!(
        code.matches("players[").count(),
        own,
        "somebody else's books"
    );
}

/// The next feud begins while an army storms. It adds squads and does not turn the others round.
#[test]
fn a_new_feud_does_not_turn_a_storm_into_a_raid() {
    let (mut sim, ids) = third_attack(Difficulty::Hard, |sim| {
        let (x, y) = sim.map.castles[0];
        sim.add_building(0, Kind::House, x - 20, y, 0, true);
    });
    let castle = Foe::Building(sim.castle(0).expect("castle").id);
    assert!(ids.iter().all(|&id| goal(&sim, id) == Some(castle)));
    guards(&mut sim, Troop::FootKnight, 14);
    let next = sim.tick + 1;
    sim.opponent.as_mut().expect("computer").feud = Some(next);
    for &id in &ids {
        // As after a fight on the way.
        order(&mut sim, 1, command::HOLD, [id, 0, 0]);
    }
    run(&mut sim, 1);
    // Whoever gathers with the new ones storms again when they are there.
    wait_until(&mut sim, "a new goal", |sim| {
        ids.iter().all(|&id| goal(sim, id).is_some())
    });
    for id in ids {
        assert_eq!(goal(&sim, id), Some(castle));
    }
}

/// One storm is not a promise for all later ones.
#[test]
fn whoever_stormed_once_raids_later_when_he_has_no_chance() {
    let (mut sim, ids) = third_attack(Difficulty::Hard, |sim| {
        let (x, y) = sim.map.castles[0];
        sim.add_building(0, Kind::House, x - 20, y, 0, true);
    });
    let castle = Foe::Building(sim.castle(0).expect("castle").id);
    assert!(ids.iter().all(|&id| goal(&sim, id) == Some(castle)));
    for &id in &ids {
        order(&mut sim, 1, command::RETREAT, [id, 0, 0]);
    }
    guards(&mut sim, Troop::FootKnight, 14);
    run(&mut sim, 20);
    wait_until(&mut sim, "another attack", |sim| {
        ids.iter().any(|&id| goal(sim, id).is_some())
    });
    let again = ids.iter().filter_map(|&id| goal(&sim, id));
    let again: Vec<Foe> = again.collect();
    assert!(again.iter().all(|&goal| goal != castle), "{again:?}");
}

fn goals_of_an_attack(
    difficulty: Difficulty,
    army_of: &[Troop],
    knights: usize,
) -> (Vec<Foe>, Foe) {
    let mut sim = field(difficulty);
    guards(&mut sim, Troop::FootKnight, knights);
    let (x, y) = sim.map.castles[0];
    sim.add_building(0, Kind::House, x - 20, y, 0, true);
    let castle = Foe::Building(sim.castle(0).expect("castle").id);
    let ids = army(&mut sim, army_of, difficulty);
    wait_until(&mut sim, "an attack", |sim| {
        ids.iter().any(|&id| goal(sim, id).is_some())
    });
    (
        ids.iter().filter_map(|&id| goal(&sim, id)).collect(),
        castle,
    )
}

/// Two squads of spearmen have odds of 400 against the bare castle, and of 136 with a squad of
/// knights before it.
#[test]
fn a_small_band_storms_only_when_it_is_clearly_superior() {
    for (knights, storms) in [(0, true), (1, false)] {
        let (goals, castle) =
            goals_of_an_attack(Difficulty::Medium, &[Troop::Spearman; 2], knights);
        assert_eq!(goals.len(), 2);
        let is_storm = goals.iter().all(|&goal| goal == castle);
        assert_eq!(is_storm, storms, "{knights}: {goals:?}");
    }
}

/// Three squads of spearmen have odds of 50 against the castle and four squads of knights, and
/// of 34 against five.
#[test]
fn an_army_storms_against_bad_odds_but_not_against_hopeless_ones() {
    for (knights, wanted) in [(4, true), (5, false)] {
        let (sim, ids) = third_attack(Difficulty::Hard, |sim| {
            guards(sim, Troop::FootKnight, knights);
            let (x, y) = sim.map.castles[0];
            sim.add_building(0, Kind::House, x - 20, y, 0, true);
        });
        let castle = sim.castle(0).expect("castle").id;
        for id in ids {
            let is_castle = goal(&sim, id) == Some(Foe::Building(castle));
            assert_eq!(is_castle, wanted, "{knights}");
        }
    }
}

/// Two squads against four of knights have odds of 34: bad, but no reason to run.
#[test]
fn an_army_at_the_wall_stays_against_a_stronger_one() {
    let (mut sim, ids, piece) = storms(Difficulty::Hard, |_| {});
    let at_wall: Vec<i32> = ids
        .into_iter()
        .filter(|&id| piece_of(&sim, id).is_some())
        .collect();
    let (x, y) = tile_of(&sim, piece);
    wait_until(&mut sim, "at work", |sim| {
        at_wall.iter().all(|&id| {
            let squad = sim.squad(id).expect("squad");
            squad.anchor.within(Point::tile_center(x, y), 4 * UNIT)
        })
    });
    assert_eq!(at_wall.len(), 2);
    let place = sim.squad(at_wall[0]).expect("squad").anchor;
    for _ in 0..4 {
        let id = sim.spawn_squad(0, Troop::FootKnight, place);
        order(&mut sim, 0, command::HOLD, [id, 1, 0]);
    }
    run(&mut sim, 11);
    for id in at_wall {
        assert_ne!(sim.squad(id).expect("squad").order, Order::Retreat);
    }
}

/// A tower covers the nearest piece. Its arrows cost more than some steps to the side.
#[test]
fn an_army_keeps_away_from_the_arrows_of_a_tower() {
    let difficulty = Difficulty::Medium;
    let (sim, _, nearest) = storms(difficulty, |_| {});
    let (x, y) = tile_of(&sim, nearest);
    let (cx, cy) = sim.map.castles[0];
    let inside = Point::tile_center(x, y).towards(Point::tile_center(cx + 4, cy + 4), 3 * UNIT);
    let (tx, ty) = inside.tile();
    let mut sim = field(difficulty);
    wall_in(&mut sim, WallPart::Wall);
    let tower = sim.add_building(0, Kind::Tower, tx, ty, 0, true);
    let ids = army(&mut sim, &[Troop::Spearman; 3], difficulty);
    wait_until(&mut sim, "at the wall", |sim| {
        ids.iter().any(|&id| piece_of(sim, id).is_some())
    });
    let piece = ids.iter().find_map(|&id| piece_of(&sim, id)).expect("one");
    let (px, py) = tile_of(&sim, piece);
    let range = Kind::Tower.data().shooter.expect("shoots").range;
    let place = Point::tile_center(px, py);
    let near = sim.building(tower).expect("tower").nearest_point(place);
    assert!(!near.within(place, range), "{px}, {py} below {tx}, {ty}");
}

/// What the computer takes for safe before a wall has to be out of reach of castle and towers.
#[test]
fn the_judgement_of_arrows_agrees_with_where_they_hit() {
    let mut sim = field(Difficulty::Easy);
    sim.opponent = None;
    let castle = center(&sim, 0);
    let mut hits = 0;
    for (dx, dy) in [(7, 7), (-7, 7), (8, 8), (9, 0), (10, 0), (6, 8), (0, -9)] {
        let place = Point::new(castle.x + dx * UNIT, castle.y + dy * UNIT);
        let is_hit = {
            let id = sim.spawn_squad(1, Troop::Spearman, place);
            // One man, exactly there.
            let first = sim.soldiers.iter().find(|man| man.squad == id);
            let first = first.expect("a man").id;
            sim.soldiers
                .retain(|man| man.squad != id || man.id == first);
            sim.projectiles.clear();
            // Longer than the castle takes for its next arrows.
            let is_hit = (0..50).any(|_| {
                for man in sim.soldiers.iter_mut().filter(|man| man.id == first) {
                    (man.pos, man.hp) = (place, 60);
                }
                sim.tick();
                !sim.projectiles.is_empty()
            });
            sim.soldiers.retain(|man| man.squad != id);
            sim.squads.retain(|squad| squad.id != id);
            is_hit
        };
        assert_eq!(sim.fire_from_buildings(1, place) > 0, is_hit, "{dx}, {dy}");
        hits += i32::from(is_hit);
    }
    assert!((1..7).contains(&hits), "{hits}");
}

/// The first order of the archers is meant for whoever stands above the piece.
#[test]
fn archers_aim_at_the_crown() {
    let difficulty = Difficulty::Hard;
    let (plain, _, nearest) = storms(difficulty, |_| {});
    let (x, y) = tile_of(&plain, nearest);
    let mut sim = field(difficulty);
    wall_in(&mut sim, WallPart::Wall);
    let (cx, cy) = sim.map.castles[0];
    let guard = sim.spawn_squad(0, Troop::Archer, Point::tile_center(cx + 3, cy + 10));
    let to = Point::tile_center(x, y);
    order(&mut sim, 0, command::MOVE, [guard, to.x, to.y]);
    run(&mut sim, 300);
    assert!(!sim.walls.up.is_empty(), "nobody on the wall");
    // The piece below them is about to fall, and they are so few that it stays the best.
    let below = piece_at(&sim, (x, y));
    for piece in sim
        .walls
        .pieces
        .iter_mut()
        .filter(|piece| piece.id == below)
    {
        piece.hp = piece.hp / 3 - 10;
    }
    let first = sim.soldiers.iter().find(|man| man.squad == guard);
    let first = first.expect("a man").id;
    let gone: Vec<i32> = sim
        .soldiers
        .iter()
        .filter(|man| man.squad == guard && man.id != first)
        .map(|man| man.id)
        .collect();
    sim.soldiers.retain(|man| !gone.contains(&man.id));
    sim.walls.up.retain(|id| !gone.contains(id));
    let ids = army(&mut sim, &[Troop::Archer, Troop::Archer], difficulty);
    wait_until(&mut sim, "an attack", |sim| {
        ids.iter().any(|&id| goal(sim, id).is_some())
    });
    let goals: Vec<Foe> = ids.iter().filter_map(|&id| goal(&sim, id)).collect();
    assert!(
        goals.iter().all(|&goal| goal == Foe::Squad(guard)),
        "{goals:?}"
    );
}

/// Whoever stands on the other side of an unbroken wall is no sally.
#[test]
fn nobody_leaves_the_wall_for_an_enemy_behind_it() {
    let (mut sim, ids, piece) = storms(Difficulty::Hard, |_| {});
    let (x, y) = tile_of(&sim, piece);
    let wall = Point::tile_center(x, y);
    wait_until(&mut sim, "at work", |sim| {
        ids.iter().any(|&id| {
            piece_of(sim, id).is_some()
                && sim.squad(id).expect("squad").anchor.within(wall, 2 * UNIT)
        })
    });
    let at_work = ids.into_iter().filter(|&id| {
        piece_of(&sim, id).is_some() && {
            let squad = sim.squad(id).expect("squad");
            squad.anchor.within(wall, 2 * UNIT)
        }
    });
    let at_work: Vec<i32> = at_work.collect();
    let behind = wall.towards(center(&sim, 0), 3 * UNIT / 2);
    let foe = sim.spawn_squad(0, Troop::Spearman, behind);
    order(&mut sim, 0, command::HOLD, [foe, 1, 0]);
    run(&mut sim, 11);
    for id in at_work {
        assert_eq!(goal(&sim, id), Some(Foe::Wall(piece)));
    }
}

/// Too few men are left to move the ram, or it hangs somewhere: the others go on without it.
#[test]
fn nobody_waits_for_a_ram_that_does_not_come() {
    for has_crew in [false, true] {
        let (mut sim, ids) = with_sappers(Some(60));
        wait_for_ram(&mut sim);
        let sappers = ids[2];
        if !has_crew {
            siege::keep_men(&mut sim, sappers, 1);
        }
        let men: Vec<(i32, Point)> = sim
            .soldiers
            .iter()
            .filter(|man| man.squad == sappers)
            .map(|man| (man.id, man.pos))
            .collect();
        let anchor = sim.squad(sappers).expect("squad").anchor;
        let until = sim.tick + 3 * MINUTE;
        let storms = |sim: &Sim| ids[..2].iter().any(|&id| goal(sim, id).is_some());
        while !storms(&sim) {
            assert!(sim.tick < until && sim.winner.is_none(), "{has_crew}");
            sim.tick();
            for squad in sim.squads.iter_mut().filter(|squad| squad.id == sappers) {
                squad.anchor = anchor;
            }
            for man in &mut sim.soldiers {
                if let Some((_, place)) = men.iter().find(|(id, _)| *id == man.id) {
                    man.pos = *place;
                }
            }
        }
    }
}
