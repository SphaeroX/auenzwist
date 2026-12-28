//! Single rules of war that no fight as a whole shows: each of them could change without any
//! other test noticing.

mod common;
#[path = "common/war.rs"]
mod war;

use auenzwist_sim::data::{
    Activity, Difficulty, Formation, Kind, LOST_AFTER, MINUTE, Order, RALLY_MORALE, Troop, command,
};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::{Sim, Squad};
use common::{SEED, meadow, put, quiet, rich, run};
use std::collections::BTreeMap;
use war::{harm, man};

fn squad(sim: &Sim, id: i32) -> &Squad {
    sim.squad(id).expect("squad")
}

fn squad_mut(sim: &mut Sim, id: i32) -> &mut Squad {
    let mut squads = sim.squads.iter_mut();
    squads.find(|squad| squad.id == id).expect("squad")
}

fn lose_nerve(sim: &mut Sim, id: i32) {
    let squad = squad_mut(sim, id);
    squad.flees = true;
    squad.morale = 10;
}

fn wall_in(sim: &mut Sim, middle: Point, owner: usize) {
    let (x, y) = middle.tile();
    for step in -4..=4 {
        for (dx, dy) in [(step * 2, -8), (step * 2, 8), (-8, step * 2), (8, step * 2)] {
            sim.add_building(owner, Kind::House, x + dx, y + dy, 0, true);
        }
    }
}

// ---- Flight ----

/// In a throng nobody gets nearer to the castle. That is no way home either.
#[test]
fn whoever_only_steps_on_the_spot_leaves_the_field() {
    let mut sim = quiet(SEED);
    let place = meadow(&sim);
    let id = sim.spawn_squad(0, Troop::Spearman, place);
    // The next loss breaks its nerve. Only so its way is measured from the start.
    squad_mut(&mut sim, id).morale = 10;
    sim.soldiers[0].hp = 0;
    run(&mut sim, 1);
    assert!(squad(&sim, id).flees && squad(&sim, id).order == Order::Retreat);
    let men: Vec<Point> = sim.soldiers.iter().map(|man| man.pos).collect();
    let mut ticks = 0;
    while sim.squad(id).is_some() {
        assert!(ticks <= LOST_AFTER + 1, "still on the field");
        squad_mut(&mut sim, id).anchor = place;
        for (man, &pos) in sim.soldiers.iter_mut().zip(&men) {
            man.pos = pos;
        }
        run(&mut sim, 1);
        ticks += 1;
    }
    assert!(ticks >= LOST_AFTER);
    assert!(sim.soldiers.is_empty());
}

/// Beside the castle, but without a place before it and without a way to one.
#[test]
fn whoever_has_stopped_near_the_castle_rallies_there() {
    let mut sim = quiet(SEED);
    let (castle, away) = (
        sim.castle(0).expect("castle").center(),
        sim.castle(1).expect("castle").center(),
    );
    // Beyond the refuge, 11 tiles, and within the alarm, 16 tiles.
    let place = castle.towards(away, 14 * UNIT);
    let id = sim.spawn_squad(0, Troop::Spearman, place);
    wall_in(&mut sim, place, 1);
    let anchor = squad(&sim, id).anchor;
    assert!(!anchor.within(castle, 11 * UNIT) && anchor.within(castle, 16 * UNIT));
    lose_nerve(&mut sim, id);
    for _ in 0..3 * LOST_AFTER {
        run(&mut sim, 1);
        if !squad(&sim, id).flees {
            break;
        }
    }
    assert!(!squad(&sim, id).flees, "never rallied");
    // There, not after a walk to the castle.
    assert!(!squad(&sim, id).anchor.within(castle, 11 * UNIT));
    assert!(squad(&sim, id).morale >= RALLY_MORALE);
}

/// Stopped by a closed way it stands beside an enemy and still thinks of nothing but home.
#[test]
fn whoever_flees_looks_for_no_enemy() {
    let mut sim = quiet(SEED);
    let place = meadow(&sim);
    let id = sim.spawn_squad(0, Troop::Spearman, place);
    let foe = sim.spawn_squad(1, Troop::Sapper, Point::new(place.x + 3 * UNIT, place.y));
    sim.command(1, command::HOLD, foe, 1, 0, 0);
    wall_in(&mut sim, place, 0);
    lose_nerve(&mut sim, id);
    assert_eq!(squad(&sim, id).order, Order::Idle);
    for _ in 0..100 {
        run(&mut sim, 1);
        assert_eq!(squad(&sim, id).foe, None);
    }
}

// ---- Values ----

/// 8 x 26 % = 2.08, so 1.66 to 2.5. In whole points that is 2.
#[test]
fn shield_bearers_scratch_riders() {
    let found = harm(man(Troop::ShieldBearer), man(Troop::MountedKnight));
    assert_eq!(found, (2, 2));
}

/// Half of the men with arms are enough for the sign, one less is not.
#[test]
fn a_squad_counts_as_armed_from_half_of_its_men_on() {
    const ARMED: i32 = 16;
    for (armed, is_shown) in [(0, false), (5, false), (6, true), (12, true)] {
        let mut sim = quiet(SEED);
        let place = meadow(&sim);
        sim.trade.stores[0].wares[5] = armed;
        sim.spawn_squad(0, Troop::Spearman, place);
        let men = sim.soldiers.iter().filter(|man| sim.is_armed(man.id));
        assert_eq!(men.count() as i32, armed);
        assert_eq!(sim.war_words()[4] & ARMED != 0, is_shown, "{armed} of 12");
    }
}

/// Horses need 170 % of the room between men on foot.
#[test]
fn riders_stand_further_apart() {
    let nearest = |kind| {
        let mut sim = quiet(SEED);
        let place = meadow(&sim);
        sim.spawn_squad(0, kind, place);
        run(&mut sim, 200);
        let mut gaps: Vec<i32> = sim
            .soldiers
            .iter()
            .map(|man| {
                let others = sim.soldiers.iter().filter(|other| other.id != man.id);
                let gaps = others.map(|other| other.pos.dist(man.pos));
                gaps.min().expect("a comrade")
            })
            .collect();
        gaps.sort_unstable();
        gaps[gaps.len() / 2]
    };
    let (foot, horse) = (nearest(Troop::FootKnight), nearest(Troop::MountedKnight));
    let percent = horse * 100 / foot;
    assert!((150..=190).contains(&percent), "{horse} and {foot}");
}

// ---- Work and rest ----

/// Morale only returns in peace. Hammering on an own house is peace.
#[test]
fn sappers_take_heart_while_they_work() {
    let mut sim = rich(SEED);
    let barracks = put(&mut sim, 0, Kind::Barracks);
    let building = sim.buildings.iter_mut().find(|b| b.id == barracks);
    let building = building.expect("barracks");
    building.hp = 100;
    let beside = Point::new(building.center().x, building.center().y + 3 * UNIT);
    let id = sim.spawn_squad(0, Troop::Sapper, beside);
    sim.command(0, command::ATTACK_BUILDING, id, barracks, 0, 0);
    run(&mut sim, 40);
    squad_mut(&mut sim, id).morale = 50;
    for _ in 0..200 {
        let building = sim.buildings.iter_mut().find(|b| b.id == barracks);
        building.expect("barracks").hp = 100;
        run(&mut sim, 1);
    }
    let mut men = sim.soldiers.iter();
    assert!(men.any(|man| man.activity == Activity::Fight), "no work");
    assert!(squad(&sim, id).morale >= 60, "{}", squad(&sim, id).morale);
}

/// Ten squads on almost the same spot: not everybody finds his place, and the men beside theirs
/// come to rest all the same.
#[test]
fn nobody_steps_to_and_fro_for_a_place_that_is_taken() {
    for shift in [0, 130] {
        let mut sim = quiet(SEED);
        let place = meadow(&sim);
        for i in 0..10 {
            let kinds = [Troop::ShieldBearer, Troop::FootKnight];
            sim.spawn_squad(0, kinds[i % 2], place);
        }
        for (i, squad) in (0..).zip(&mut sim.squads) {
            squad.anchor = Point::new(place.x + i % 3 * shift, place.y + i / 3 * shift);
            squad.target = squad.anchor;
        }
        run(&mut sim, 1_500);
        let mut steps: BTreeMap<i32, (Point, i32)> = BTreeMap::new();
        for _ in 0..300 {
            run(&mut sim, 1);
            for man in &sim.soldiers {
                let entry = steps.entry(man.id).or_insert((man.pos, 0));
                if entry.0 != man.pos {
                    *entry = (man.pos, entry.1 + 1);
                }
            }
        }
        let restless = steps.values().filter(|entry| entry.1 > 20).count();
        assert_eq!(restless, 0, "{shift}");
    }
}

// ---- The computer ----

/// Kinds in the order in which the computer sent for them in 40 minutes. The hostile army never
/// gets smaller, and its own goes home after four minutes, so that it always needs new squads.
fn sent_for(difficulty: Difficulty, army: &[Troop]) -> Vec<Troop> {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, 2003, Some(difficulty));
    let home = sim.castle(0).expect("castle").center();
    for (at, &kind) in army.iter().enumerate() {
        let way = at as i32 * 2 - army.len() as i32;
        sim.spawn_squad(0, kind, Point::new(home.x + way * UNIT, home.y + 7 * UNIT));
    }
    let mut seen: BTreeMap<i32, (Troop, i32)> = BTreeMap::new();
    while sim.tick < 40 * MINUTE {
        for building in sim.buildings.iter_mut().filter(|b| b.owner == 0) {
            building.hp = building.kind.data().hp;
        }
        for man in sim.soldiers.iter_mut().filter(|man| man.owner == 0) {
            man.hp = man.kind.data().hp;
        }
        sim.players[1].goods = [300; 5];
        run(&mut sim, 1);
        sim.events.clear();
        for squad in sim.squads.iter().filter(|squad| squad.owner == 1) {
            seen.entry(squad.id).or_insert((squad.kind, sim.tick));
        }
        let is_old = |id: i32| {
            let since = seen.get(&id).map_or(sim.tick, |entry| entry.1);
            sim.tick - since > 4 * MINUTE
        };
        sim.squads.retain(|squad| !is_old(squad.id));
        sim.soldiers.retain(|man| !is_old(man.squad));
    }
    // Ids grow in the order of training.
    seen.into_values().map(|(kind, _)| kind).collect()
}

const MIXED: [Troop; 5] = [
    Troop::Archer,
    Troop::Archer,
    Troop::Archer,
    Troop::Spearman,
    Troop::Spearman,
];

/// By turns it answers the strongest kind and the second strongest.
#[test]
fn it_thinks_of_the_second_strongest_kind_as_well() {
    let sent = sent_for(Difficulty::Hard, &MIXED);
    let answers: Vec<Troop> = sent.into_iter().filter(|kind| kind.id() > 2).collect();
    for kind in [Troop::MountedKnight, Troop::ShieldBearer] {
        let count = answers.iter().filter(|&&other| other == kind).count();
        assert!(count >= 2, "{kind:?}: {answers:?}");
    }
    let is_same = |pair: &[Troop]| pair[0] == pair[1];
    assert!(!answers.windows(2).any(is_same), "{answers:?}");
}

/// One squad among several is an answer, in the turn that the values tell.
#[test]
fn its_answers_come_in_their_turn() {
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        let every = difficulty.data_on(Land::SMALL).answers as usize;
        let sent = sent_for(difficulty, &[Troop::Spearman; 4]);
        let turns: Vec<usize> = (0..sent.len())
            .filter(|&at| sent[at] == Troop::ShieldBearer)
            .collect();
        assert!(turns.len() >= 2, "{difficulty:?}: {sent:?}");
        for turn in turns {
            assert_eq!(turn % every, every - 1, "{difficulty:?}: {sent:?}");
        }
    }
}

/// Riders cannot form a wall of shields. Against a stronger enemy they give up the wedge at
/// least, instead of keeping it because of a refused order.
#[test]
fn its_riders_give_up_the_wedge_against_a_stronger_enemy() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, SEED, Some(Difficulty::Hard));
    let homes = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let place = homes[1].towards(homes[0], 12 * UNIT);
    let id = sim.spawn_squad(1, Troop::MountedKnight, place);
    let beside = homes[1].towards(homes[0], 15 * UNIT);
    let foe = sim.spawn_squad(0, Troop::FootKnight, beside);
    let men: Vec<i32> = sim
        .soldiers
        .iter()
        .filter(|m| m.squad == id)
        .map(|m| m.id)
        .collect();
    sim.soldiers
        .retain(|man| man.squad != id || man.id == men[0]);
    sim.command(1, command::SET_FORMATION, id, Formation::Wedge.id(), 0, 0);
    sim.command(1, command::ATTACK_SQUAD, id, foe, 0, 0);
    assert_eq!(squad(&sim, id).formation, Formation::Wedge);
    for _ in 0..60 {
        run(&mut sim, 1);
        let riders = squad(&sim, id);
        if riders.foe.is_some() && riders.formation == Formation::Line {
            return;
        }
    }
    panic!("still a wedge: {:?}", squad(&sim, id));
}
