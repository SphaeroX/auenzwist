mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{BODY, CASTLE_SIZE, Formation, Kind, Order, Reason, Troop, command};
use auenzwist_sim::map::Terrain;
use auenzwist_sim::math::{Point, UNIT, heading, turn_between};
use common::{SEED, duel, meadow, put, quiet, run};
use std::collections::BTreeMap;

const SEEDS: std::ops::Range<u32> = 0..12;

/// Matches won by the left side.
fn wins(left: &[Troop], right: &[Troop]) -> usize {
    SEEDS
        .filter(|&seed| {
            let (ours, theirs) = duel(seed, left, right);
            ours > theirs
        })
        .count()
}

#[test]
fn headings_point_along_the_axes() {
    assert_eq!(heading(0, 10), 0);
    assert_eq!(heading(10, 0), 256);
    assert_eq!(heading(0, -10), 512);
    assert_eq!(heading(-10, 0), 768);
    assert!(turn_between(heading(10, 10), 128).abs() <= 2);
    let point = Point::new(0, 0).offset(256, 1000);
    assert!((point.x - 1000).abs() < 5 && point.y.abs() < 5);
}

#[test]
fn spearmen_beat_foot_knights() {
    assert!(wins(&[Troop::Spearman], &[Troop::FootKnight]) >= 8);
}

#[test]
fn foot_knights_beat_archers() {
    assert!(wins(&[Troop::FootKnight], &[Troop::Archer]) >= 11);
}

#[test]
fn archers_alone_lose_but_strengthen_a_front_line() {
    assert!(wins(&[Troop::Spearman], &[Troop::Archer]) >= 10);
    let mixed = [Troop::Spearman, Troop::Archer];
    assert!(wins(&mixed, &[Troop::Spearman, Troop::Spearman]) >= 5);
}

#[test]
fn two_squads_beat_one() {
    let two = [Troop::Spearman, Troop::Spearman];
    assert_eq!(wins(&two, &[Troop::Spearman]), SEEDS.len());
}

#[test]
fn equal_squads_win_about_equally_often() {
    let left = (0..40)
        .filter(|&seed| {
            let (ours, theirs) = duel(seed, &[Troop::Spearman], &[Troop::Spearman]);
            ours > theirs
        })
        .count();
    assert!((10..=30).contains(&left), "{left} of 40");
}

/// Spearmen in a formation walk past nothing but arrows for a while.
fn left_after_arrows(formation: Formation) -> i32 {
    SEEDS
        .map(|seed| {
            let mut sim = quiet(seed);
            let middle = meadow(&sim);
            let target = sim.spawn_squad(0, Troop::Spearman, middle);
            sim.command(0, command::SET_FORMATION, target, formation.id(), 0, 0);
            sim.command(0, command::HOLD, target, 1, 0, 0);
            let archers =
                sim.spawn_squad(1, Troop::Archer, Point::new(middle.x + 5 * UNIT, middle.y));
            sim.command(1, command::ATTACK_SQUAD, archers, target, 0, 0);
            run(&mut sim, 100);
            sim.soldiers
                .iter()
                .filter(|soldier| soldier.owner == 0)
                .map(|soldier| soldier.hp.max(0))
                .sum::<i32>()
        })
        .sum()
}

#[test]
fn the_shield_wall_protects_against_arrows() {
    let (line, wall) = (
        left_after_arrows(Formation::Line),
        left_after_arrows(Formation::ShieldWall),
    );
    let full = 12 * 60 * SEEDS.len() as i32;
    assert!(line < full);
    assert!((full - wall) * 2 < full - line, "line {line}, wall {wall}");
}

#[test]
fn formations_change_the_pace() {
    let distance = |formation: Formation| {
        let mut sim = quiet(SEED);
        let (from, to) = long_way(&sim);
        let id = sim.spawn_squad(0, Troop::Spearman, from);
        sim.command(0, command::SET_FORMATION, id, formation.id(), 0, 0);
        assert_eq!(sim.command(0, command::MOVE, id, to.x, to.y, 0), Reason::Ok);
        run(&mut sim, 60);
        sim.squad(id).expect("squad").anchor.dist(from)
    };
    let (line, wedge, wall) = (
        distance(Formation::Line),
        distance(Formation::Wedge),
        distance(Formation::ShieldWall),
    );
    assert!(wedge > line && line > wall, "{wedge} {line} {wall}");
}

fn long_way(sim: &Sim) -> (Point, Point) {
    let near = |player: usize| {
        let (x, y) = sim.map.castles[player];
        Point::tile_center(x + CASTLE_SIZE + 1, y + CASTLE_SIZE + 1)
    };
    (near(0), near(1))
}

#[test]
fn archers_know_only_the_line() {
    let mut sim = quiet(SEED);
    let place = meadow(&sim);
    let id = sim.spawn_squad(0, Troop::Archer, place);
    let answer = sim.command(0, command::SET_FORMATION, id, Formation::Wedge.id(), 0, 0);
    assert_eq!(answer, Reason::UnknownTarget);
    assert_eq!(sim.squad(id).expect("squad").formation, Formation::Line);
}

#[test]
fn squads_cross_the_river_to_the_other_castle_on_every_map() {
    for seed in 0..12 {
        let mut sim = quiet(seed);
        let (from, to) = long_way(&sim);
        let ids: Vec<i32> = [
            Troop::Spearman,
            Troop::Archer,
            Troop::FootKnight,
            Troop::Spearman,
        ]
        .into_iter()
        .map(|kind| sim.spawn_squad(0, kind, from))
        .collect();
        // Without defenders and castle walls in the way.
        let castle = sim.castle(1).expect("castle").id;
        sim.buildings.retain(|building| building.id != castle);
        for &id in &ids {
            assert_eq!(sim.command(0, command::MOVE, id, to.x, to.y, 0), Reason::Ok);
        }
        for _ in 0..2600 {
            sim.tick();
            for soldier in &sim.soldiers {
                let (x, y) = soldier.pos.tile();
                assert_ne!(sim.map.at(x, y), Some(Terrain::Water), "seed {seed}");
            }
        }
        for soldier in &sim.soldiers {
            let distance = soldier.pos.dist(to) / UNIT;
            assert!(distance < 9, "seed {seed}: {distance} tiles away");
        }
        assert!(
            sim.squads.iter().all(|squad| squad.order == Order::Idle),
            "seed {seed}"
        );
    }
}

fn assert_nobody_overlaps(sim: &Sim) {
    let mut cells: BTreeMap<(i32, i32), Vec<Point>> = BTreeMap::new();
    for soldier in &sim.soldiers {
        cells
            .entry(soldier.pos.tile())
            .or_default()
            .push(soldier.pos);
    }
    for (&(x, y), here) in &cells {
        for (at, a) in here.iter().enumerate() {
            let others = (-1..=1).flat_map(|dy| (-1..=1).map(move |dx| (x + dx, y + dy)));
            for cell in others {
                for (other, b) in cells.get(&cell).into_iter().flatten().enumerate() {
                    let is_same = cell == (x, y) && at == other;
                    assert!(is_same || a.dist2(*b) >= i64::from(BODY * BODY));
                }
            }
        }
    }
}

#[test]
fn soldiers_never_overlap() {
    let mut sim = quiet(SEED);
    let middle = meadow(&sim);
    for turn in 0..5 {
        for (owner, x) in [(0, -5 * UNIT), (1, 5 * UNIT)] {
            let kind = Troop::ALL[turn % 3];
            let id = sim.spawn_squad(owner, kind, Point::new(middle.x + x, middle.y));
            sim.command(owner as i32, command::MOVE, id, middle.x, middle.y, 0);
        }
    }
    for _ in 0..600 {
        sim.tick();
        assert_nobody_overlaps(&sim);
    }
}

#[test]
fn losses_break_the_morale_and_the_castle_restores_it() {
    let mut sim = quiet(SEED);
    let middle = meadow(&sim);
    let weak = sim.spawn_squad(0, Troop::Spearman, middle);
    for _ in 0..3 {
        sim.spawn_squad(
            1,
            Troop::FootKnight,
            Point::new(middle.x + 3 * UNIT, middle.y),
        );
    }
    let mut fled = false;
    for _ in 0..600 {
        sim.tick();
        match sim.squad(weak) {
            Some(squad) if squad.order == Order::Retreat => {
                assert!(squad.morale < 20);
                fled = true;
                break;
            }
            Some(_) => {}
            None => break,
        }
    }
    assert!(fled);
    sim.squads.retain(|squad| squad.owner == 0);
    sim.soldiers.retain(|soldier| soldier.owner == 0);
    run(&mut sim, 1500);
    let squad = sim.squad(weak).expect("squad");
    assert_eq!(squad.order, Order::Idle);
    assert!(squad.morale > 60, "{}", squad.morale);
}

#[test]
fn a_retreating_squad_does_not_fight() {
    let mut sim = quiet(SEED);
    let middle = meadow(&sim);
    let ours = sim.spawn_squad(0, Troop::Spearman, middle);
    sim.spawn_squad(
        1,
        Troop::Spearman,
        Point::new(middle.x + 3 * UNIT, middle.y),
    );
    run(&mut sim, 20);
    assert!(sim.squad(ours).expect("squad").foe.is_some());
    sim.command(0, command::RETREAT, ours, 0, 0, 0);
    run(&mut sim, 5);
    let squad = sim.squad(ours).expect("squad");
    assert_eq!((squad.order, squad.foe), (Order::Retreat, None));
}

#[test]
fn towers_shoot_at_enemies_only() {
    let mut sim = quiet(SEED);
    let id = put(&mut sim, 0, Kind::Tower);
    let tower = sim.building(id).expect("tower").center();
    let near = Point::new(tower.x, tower.y + 3 * UNIT);
    sim.spawn_squad(0, Troop::Spearman, near);
    run(&mut sim, 50);
    assert!(sim.projectiles.is_empty());
    let enemy = sim.spawn_squad(1, Troop::Archer, near);
    sim.command(1, command::HOLD, enemy, 1, 0, 0);
    run(&mut sim, 60);
    assert!(sim.soldiers.iter().filter(|s| s.owner == 1).count() < 10);
}

/// `cargo test --release --test combat -- --ignored --nocapture`
#[test]
#[ignore = "prints the outcome of all duels"]
fn report() {
    let (s, a, k) = (Troop::Spearman, Troop::Archer, Troop::FootKnight);
    let pairs: [(&[Troop], &[Troop]); 10] = [
        (&[s], &[s]),
        (&[s], &[k]),
        (&[k], &[s]),
        (&[k], &[k]),
        (&[k], &[a]),
        (&[s], &[a]),
        (&[a], &[s]),
        (&[s, a], &[s, s]),
        (&[s, s], &[s, a]),
        (&[s, s], &[k, a]),
    ];
    for (left, right) in pairs {
        let results: Vec<_> = SEEDS.map(|seed| duel(seed, left, right)).collect();
        println!("{left:?} - {right:?}: {results:?}");
    }
}

/// An own squad stands idle on one side of the castle, an enemy storms it from the other.
fn storm_with_guard(order_hold: bool) -> (Sim, i32, i32) {
    let mut sim = quiet(SEED);
    let castle = sim.castle(0).expect("castle");
    let (id, center) = (castle.id, castle.center());
    let guard = sim.spawn_squad(
        0,
        Troop::Spearman,
        Point::new(center.x - 6 * UNIT, center.y),
    );
    let enemy = sim.spawn_squad(
        1,
        Troop::Spearman,
        Point::new(center.x + 9 * UNIT, center.y),
    );
    if order_hold {
        sim.command(0, command::HOLD, guard, 1, 0, 0);
    }
    sim.command(1, command::ATTACK_BUILDING, enemy, id, 0, 0);
    (sim, guard, enemy)
}

#[test]
fn idle_squads_at_the_castle_defend_it_on_their_own() {
    let (mut sim, guard, _) = storm_with_guard(false);
    let post = sim.squad(guard).expect("guard").target;
    run(&mut sim, 10);
    assert!(sim.squad(guard).expect("guard").foe.is_some());
    // Afterwards they go back to their place.
    sim.soldiers.retain(|soldier| soldier.owner == 0);
    sim.squads.retain(|squad| squad.owner == 0);
    run(&mut sim, 300);
    let squad = sim.squad(guard).expect("guard");
    assert_eq!(squad.foe, None);
    assert!(squad.anchor.within(post, UNIT));
}

#[test]
fn holding_squads_at_the_castle_stay_where_they_are() {
    let (mut sim, guard, _) = storm_with_guard(true);
    let post = sim.squad(guard).expect("guard").anchor;
    run(&mut sim, 50);
    assert!(sim.squad(guard).expect("guard").anchor.within(post, UNIT));
}

fn max_distance(sim: &mut Sim, squad: i32, from: Point, ticks: i32) -> i32 {
    (0..ticks)
        .map(|_| {
            sim.tick();
            sim.squad(squad)
                .map_or(0, |squad| squad.anchor.dist(from) / UNIT)
        })
        .max()
        .unwrap_or(0)
}

#[test]
fn an_attack_order_does_not_follow_a_fleeing_enemy_across_the_land() {
    let mut sim = quiet(SEED);
    let home = sim.castle(0).expect("castle").center();
    let guard = sim.spawn_squad(0, Troop::Spearman, Point::new(home.x, home.y + 4 * UNIT));
    let enemy = sim.spawn_squad(1, Troop::Archer, Point::new(home.x + 9 * UNIT, home.y));
    let post = sim.squad(guard).expect("guard").anchor;
    sim.command(1, command::RETREAT, enemy, 0, 0, 0);
    sim.command(0, command::ATTACK_SQUAD, guard, enemy, 0, 0);
    let farthest = max_distance(&mut sim, guard, home, 900);
    assert!(farthest < 25, "{farthest} tiles from home");
    let squad = sim.squad(guard).expect("guard");
    assert_eq!((squad.order, squad.goal), (Order::Idle, None));
    assert!(squad.anchor.within(post, 2 * UNIT), "back at its post");
}

#[test]
fn an_attack_order_reaches_an_enemy_far_away() {
    let mut sim = quiet(SEED);
    let home = sim.castle(0).expect("castle").center();
    let ours = sim.spawn_squad(0, Troop::Spearman, Point::new(home.x, home.y + 4 * UNIT));
    let place = meadow(&sim);
    let enemy = sim.spawn_squad(1, Troop::Archer, place);
    sim.command(1, command::HOLD, enemy, 1, 0, 0);
    sim.command(0, command::ATTACK_SQUAD, ours, enemy, 0, 0);
    let met = (0..1500).any(|_| {
        sim.tick();
        sim.soldiers.iter().filter(|s| s.owner == 1).count() < 8
    });
    assert!(met);
}

/// Five knights stand before the castle of player 0, three never left their own.
fn torn_attackers() -> (Sim, i32) {
    let mut sim = quiet(SEED);
    let castles = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let id = sim.spawn_squad(
        1,
        Troop::FootKnight,
        Point::new(castles[0].x, castles[0].y + 8 * UNIT),
    );
    let far = Point::new(castles[1].x, castles[1].y + 4 * UNIT);
    for (at, soldier) in sim
        .soldiers
        .iter_mut()
        .filter(|s| s.squad == id)
        .enumerate()
    {
        if at < 3 {
            soldier.pos = Point::new(far.x + at as i32 * 300, far.y);
        }
    }
    (sim, id)
}

#[test]
fn a_torn_squad_is_where_most_of_its_soldiers_are() {
    let (mut sim, _) = torn_attackers();
    let castle = sim.castle(0).expect("castle").center();
    let words = sim.snapshot().to_vec();
    let squads = 10 + 2 * 15 + words[4] as usize * 17;
    let shown = Point::new(words[squads + 3], words[squads + 4]);
    assert!(shown.within(castle, 10 * UNIT), "{shown:?}");
}

#[test]
fn idle_squads_fight_torn_attackers_before_their_castle() {
    for near_ones in [5, 2] {
        let (mut sim, enemy) = torn_attackers();
        if near_ones == 2 {
            // Now most of them are at home and only two before the castle.
            let far = sim.soldiers[0].pos;
            for at in 3..6 {
                sim.soldiers[at].pos = Point::new(far.x, far.y + at as i32 * 300);
            }
        }
        let (goal, castle) = {
            let castle = sim.castle(0).expect("castle");
            (castle.id, castle.center())
        };
        sim.command(1, command::ATTACK_BUILDING, enemy, goal, 0, 0);
        for _ in 0..2 {
            let place = Point::new(castle.x - 6 * UNIT, castle.y);
            sim.spawn_squad(0, Troop::Spearman, place);
        }
        let near: Vec<i32> = sim
            .soldiers
            .iter()
            .filter(|soldier| soldier.owner == 1 && soldier.pos.within(castle, 14 * UNIT))
            .map(|soldier| soldier.id)
            .collect();
        run(&mut sim, 500);
        let left = sim.soldiers.iter().filter(|s| near.contains(&s.id)).count();
        assert_eq!(left, 0, "{near_ones} before the castle");
    }
}

#[test]
fn a_marching_squad_gets_past_own_squads_that_block_the_bridge() {
    for seed in 0..6 {
        let mut sim = quiet(seed);
        let bridge: Vec<Point> = (0..96 * 96)
            .map(|tile| (tile % 96, tile / 96))
            .filter(|&(x, y)| sim.map.at(x, y) == Some(Terrain::Bridge))
            .map(|(x, y)| Point::tile_center(x, y))
            .collect();
        let middle = bridge[bridge.len() / 2];
        for _ in 0..3 {
            sim.spawn_squad(0, Troop::Spearman, middle);
        }
        run(&mut sim, 50);
        let (from, to) = long_way(&sim);
        let castle = sim.castle(1).expect("castle").id;
        sim.buildings.retain(|building| building.id != castle);
        let id = sim.spawn_squad(0, Troop::FootKnight, from);
        sim.command(0, command::MOVE, id, to.x, to.y, 0);
        run(&mut sim, 1800);
        for soldier in sim.soldiers.iter().filter(|soldier| soldier.squad == id) {
            let distance = soldier.pos.dist(to) / UNIT;
            assert!(distance < 6, "seed {seed}: {distance} tiles away");
        }
        assert_nobody_overlaps(&sim);
    }
}
