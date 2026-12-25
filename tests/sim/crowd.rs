//! Room between men: at a wall, in a fight, and for whoever wants to get past.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Activity, Kind, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use common::{SEED, meadow, quiet};

/// Distance of every fighting man to the nearest other one, on average.
fn usual_gap(sim: &Sim) -> i32 {
    let gaps: Vec<i32> = sim
        .soldiers
        .iter()
        .filter(|man| man.activity == Activity::Fight)
        .filter_map(|man| {
            let others = sim.soldiers.iter().filter(|other| other.id != man.id);
            others.map(|other| other.pos.dist(man.pos)).min()
        })
        .collect();
    gaps.iter().sum::<i32>() / (gaps.len() as i32).max(1)
}

/// Squads storm the castle of player 1 from this side. Nobody falls.
fn storm(kinds: &[Troop], side: (i32, i32), ticks: i32) -> Sim {
    let mut sim = quiet(SEED);
    let castle = sim.castle(1).expect("castle");
    let (id, center) = (castle.id, castle.center());
    let place = Point::new(center.x + side.0 * 9 * UNIT, center.y + side.1 * 9 * UNIT);
    for &kind in kinds {
        let squad = sim.spawn_squad(0, kind, place);
        sim.command(0, command::ATTACK_BUILDING, squad, id, 0, 0);
    }
    for _ in 0..ticks {
        sim.tick();
        sim.projectiles.clear();
        for building in &mut sim.buildings {
            building.hp = Kind::Castle.data().hp;
        }
    }
    sim
}

#[test]
fn a_whole_army_finds_room_at_the_wall() {
    let army = [
        Troop::FootKnight,
        Troop::Spearman,
        Troop::FootKnight,
        Troop::Spearman,
        Troop::FootKnight,
    ];
    for side in [(0, 1), (1, 1), (-1, 0), (1, -1)] {
        let sim = storm(&army, side, 300);
        let at_work = |man: &&auenzwist_sim::Soldier| man.activity == Activity::Fight;
        let busy = sim.soldiers.iter().filter(at_work).count();
        assert!(
            busy * 10 >= sim.soldiers.len() * 9,
            "{side:?}: {busy} of {} strike",
            sim.soldiers.len()
        );
        let gap = usual_gap(&sim);
        assert!(gap >= 270, "{side:?}: {gap}");
    }
}

#[test]
fn nobody_is_pushed_into_the_wall() {
    let sim = storm(&[Troop::FootKnight; 5], (1, 1), 300);
    let castle = sim.castle(1).expect("castle");
    for man in &sim.soldiers {
        let gap = man.pos.dist(castle.nearest_point(man.pos));
        assert!(gap >= 150, "{gap}");
    }
}

#[test]
fn men_in_a_fight_have_room_for_their_elbows() {
    let mut gaps = 0;
    for seed in 0..6 {
        let mut sim = quiet(seed);
        let middle = meadow(&sim);
        for kind in [Troop::Spearman, Troop::FootKnight, Troop::Spearman] {
            for (owner, side) in [(0, -1), (1, 1)] {
                let place = Point::new(middle.x + side * 3 * UNIT, middle.y);
                let id = sim.spawn_squad(owner, kind, place);
                sim.command(owner as i32, command::MOVE, id, middle.x, middle.y, 0);
            }
        }
        for _ in 0..200 {
            sim.tick();
            for man in &mut sim.soldiers {
                man.hp = man.kind.data().hp;
            }
        }
        let gap = usual_gap(&sim);
        println!("seed {seed}: {gap}");
        gaps += gap;
    }
    assert!(gaps / 6 >= 250, "{}", gaps / 6);
}

/// Own archers shoot from a narrow place. Whoever stands among them has to get out.
#[test]
fn nobody_is_locked_in_by_own_men_who_fight() {
    let mut sim = quiet(SEED);
    let middle = meadow(&sim);
    let foe = sim.spawn_squad(1, Troop::FootKnight, Point::new(middle.x, middle.y));
    sim.command(1, command::HOLD, foe, 1, 0, 0);
    let place = Point::new(middle.x + 5 * UNIT, middle.y);
    let inside = sim.spawn_squad(0, Troop::Spearman, place);
    for _ in 0..5 {
        let id = sim.spawn_squad(0, Troop::Archer, place);
        sim.command(0, command::HOLD, id, 1, 0, 0);
    }
    // Shoulder to shoulder, the spearmen in the middle.
    let mut grid: Vec<(i32, i32)> = (-4..=4)
        .flat_map(|y| (-4..=4).map(move |x| (x, y)))
        .collect();
    grid.sort_by_key(|(x, y): &(i32, i32)| (x * x + y * y, *x, *y));
    let own = sim.soldiers.iter_mut().filter(|man| man.owner == 0);
    for (man, (x, y)) in own.zip(grid) {
        man.pos = Point::new(place.x + x * 230, place.y + y * 230);
    }
    for _ in 0..30 {
        sim.tick();
        heal(&mut sim);
    }
    sim.command(0, command::RETREAT, inside, 0, 0, 0);
    for _ in 0..250 {
        sim.tick();
        heal(&mut sim);
    }
    let left = sim
        .soldiers
        .iter()
        .filter(|man| man.squad == inside && man.pos.within(place, 3 * UNIT))
        .count();
    assert_eq!(left, 0, "still among the archers");
}

fn heal(sim: &mut Sim) {
    for man in &mut sim.soldiers {
        man.hp = man.kind.data().hp;
    }
}

/// A lane of one tile between two houses, full of own men.
fn lane() -> (Sim, Point) {
    let mut sim = quiet(SEED);
    let middle = meadow(&sim);
    let (x, y) = middle.tile();
    for dy in [-4, -2, 0, 2] {
        sim.add_building(0, Kind::House, x - 2, y + dy, 0, true);
        sim.add_building(0, Kind::House, x + 1, y + dy, 0, true);
    }
    (sim, Point::tile_center(x, y))
}

#[test]
fn squads_of_one_side_pass_each_other_in_a_narrow_lane() {
    let (mut sim, middle) = lane();
    let ends = [-6, 6].map(|dy| Point::new(middle.x, middle.y + dy * UNIT));
    let mut squads = Vec::new();
    for kind in [Troop::Archer, Troop::Spearman, Troop::FootKnight] {
        for turn in 0..2 {
            let id = sim.spawn_squad(0, kind, ends[turn]);
            squads.push((id, ends[1 - turn]));
        }
    }
    for &(id, to) in &squads {
        sim.command(0, command::MOVE, id, to.x, to.y, 0);
    }
    for _ in 0..700 {
        sim.tick();
    }
    for (id, to) in squads {
        for man in sim.soldiers.iter().filter(|man| man.squad == id) {
            assert!(man.pos.within(to, 5 * UNIT), "{man:?} on the way to {to:?}");
        }
    }
}

#[test]
fn a_man_gets_past_comrades_who_stand_in_a_lane() {
    let (mut sim, middle) = lane();
    let end = Point::new(middle.x, middle.y + 7 * UNIT);
    let late = sim.spawn_squad(
        0,
        Troop::FootKnight,
        Point::new(middle.x, middle.y - 7 * UNIT),
    );
    for dy in [-2, 0, 2] {
        let place = Point::new(middle.x, middle.y + dy * UNIT);
        let id = sim.spawn_squad(0, Troop::Archer, place);
        sim.command(0, command::HOLD, id, 1, 0, 0);
    }
    sim.command(0, command::MOVE, late, end.x, end.y, 0);
    for _ in 0..500 {
        sim.tick();
    }
    let stuck = sim
        .soldiers
        .iter()
        .filter(|man| man.squad == late && !man.pos.within(end, 4 * UNIT))
        .count();
    assert_eq!(stuck, 0);
}

/// At the corner of a wall one man used to walk to and fro between two places.
#[test]
fn whoever_reaches_the_wall_soon_strikes() {
    for seed in 0..12 {
        let mut sim = quiet(seed);
        let castle = sim.castle(1).expect("castle").clone();
        let center = castle.center();
        for turn in 0..4 {
            let place = Point::new(center.x - 8 * UNIT, center.y - (6 + turn) * UNIT);
            let id = sim.spawn_squad(0, Troop::Spearman, place);
            sim.command(0, command::ATTACK_BUILDING, id, castle.id, 0, 0);
        }
        let mut idle = std::collections::BTreeMap::new();
        for _ in 0..600 {
            sim.tick();
            sim.projectiles.clear();
            sim.buildings[1].hp = castle.hp;
            for man in &sim.soldiers {
                let is_near = man.pos.within(castle.nearest_point(man.pos), UNIT / 2);
                let since = idle.entry(man.id).or_insert(0);
                *since = if is_near && man.activity != Activity::Fight {
                    *since + 1
                } else {
                    0
                };
                assert!(*since < 100, "seed {seed}: {man:?}");
            }
        }
    }
}
