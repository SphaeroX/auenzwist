//! How the computer leads its army, and what an army can do to a castle.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{
    Difficulty, EventKind, FULL_MORALE, Formation, Kind, MINUTE, Order, ROUT_MORALE, Troop, command,
};
use auenzwist_sim::map::Terrain;
use auenzwist_sim::math::{Point, UNIT};
use common::{SEED, meadow, quiet, run};

/// South of the castle, `tiles` away from its middle.
fn before_castle(sim: &Sim, player: usize, tiles: i32) -> Point {
    let center = sim.castle(player).expect("castle").center();
    Point::new(center.x, center.y + tiles * UNIT)
}

fn men(sim: &Sim, squad: i32) -> usize {
    sim.soldiers.iter().filter(|s| s.squad == squad).count()
}

fn thin_out(sim: &mut Sim, squad: i32, left: usize) {
    let mut seen = 0;
    sim.soldiers.retain(|soldier| {
        seen += usize::from(soldier.squad == squad);
        soldier.squad != squad || seen <= left
    });
}

/// Damage to the castle of player 1 by these squads.
fn storm(start: i32, kinds: &[Troop], formation: Formation, ticks: i32) -> i32 {
    let mut sim = quiet(SEED);
    sim.tick = start;
    let castle = sim.castle(1).expect("castle").id;
    let place = before_castle(&sim, 1, 4);
    for &kind in kinds {
        let id = sim.spawn_squad(0, kind, place);
        sim.command(0, command::SET_FORMATION, id, formation.id(), 0, 0);
        sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
    }
    run(&mut sim, ticks);
    let left = sim.building(castle).map_or(0, |castle| castle.hp);
    Kind::Castle.data().hp - left
}

#[test]
fn a_lone_squad_does_not_take_the_castle_in_any_formation() {
    let full = Kind::Castle.data().hp;
    for start in [0, 20 * MINUTE] {
        for &kind in Troop::ALL {
            for &formation in Formation::ALL {
                let harm = storm(start, &[kind], formation, 3000);
                assert!(harm < full, "{kind:?} {formation:?} from {start}");
            }
        }
    }
}

#[test]
fn many_men_at_the_wall_do_more_than_each_alone() {
    let knights = [Troop::FootKnight; 3];
    let alone = storm(0, &knights[..1], Formation::Line, 80);
    let together = storm(0, &knights, Formation::Line, 80);
    assert!(alone > 0 && together > alone * 4, "{alone}, {together}");
}

/// The computer has these squads at its castle and may attack at once.
fn army(difficulty: Difficulty, kinds: &[Troop]) -> (Sim, Vec<i32>) {
    let mut sim = Sim::new(SEED, difficulty);
    let place = before_castle(&sim, 1, 5);
    let ids = kinds
        .iter()
        .map(|&kind| sim.spawn_squad(1, kind, place))
        .collect();
    sim.tick = difficulty.data().first_feud;
    (sim, ids)
}

fn next_feud(sim: &mut Sim, ticks: i32) -> Option<i32> {
    for _ in 0..ticks {
        sim.tick();
        let is_feud = sim.events.iter().any(|e| e.kind == EventKind::Feud);
        sim.events.clear();
        if is_feud {
            return Some(sim.tick);
        }
    }
    None
}

#[test]
fn squads_gather_before_the_hostile_castle_and_attack_together() {
    let (mut sim, ids) = army(Difficulty::Hard, &[Troop::FootKnight, Troop::Spearman]);
    let home = sim.castle(1).expect("castle").center();
    let attacks = |sim: &Sim| {
        ids.iter()
            .filter_map(|&id| sim.squad(id))
            .filter(|squad| squad.order == Order::Attack)
            .map(|squad| squad.anchor)
            .collect::<Vec<Point>>()
    };
    while attacks(&sim).is_empty() && sim.tick < 15 * MINUTE {
        sim.tick();
    }
    let places = attacks(&sim);
    assert_eq!(places.len(), 2);
    assert!(places[0].within(places[1], 8 * UNIT), "{places:?}");
    assert!(!places[0].within(home, 20 * UNIT), "still at home");
}

#[test]
fn a_band_that_meets_an_army_goes_home_in_time() {
    let (mut sim, ids) = army(Difficulty::Hard, &[Troop::Spearman, Troop::Spearman]);
    let place = before_castle(&sim, 0, 5);
    for _ in 0..6 {
        sim.spawn_squad(0, Troop::FootKnight, place);
    }
    let retreating = |sim: &Sim| {
        let band = ids.iter().filter_map(|&id| sim.squad(id));
        band.filter(|squad| squad.order == Order::Retreat && squad.morale >= ROUT_MORALE)
            .count()
    };
    let is_whole = |sim: &Sim| ids.iter().all(|&id| sim.squad(id).is_some());
    while retreating(&sim) == 0 && is_whole(&sim) && sim.tick < 15 * MINUTE {
        sim.tick();
    }
    assert_eq!(retreating(&sim), 2, "both leave before they are beaten");
}

#[test]
fn after_the_first_raid_a_weak_army_does_not_march_into_defeat() {
    let (mut sim, _) = army(Difficulty::Medium, &[Troop::Spearman; 3]);
    let place = before_castle(&sim, 0, 5);
    for _ in 0..12 {
        sim.spawn_squad(0, Troop::FootKnight, place);
    }
    // Nobody pays or trains during this test.
    sim.players[1].goods = [0; 5];
    let first = next_feud(&mut sim, 100).expect("first feud");
    let pause = Difficulty::Medium.data().feud_pause;
    let waited = MINUTE + pause + pause / 2;
    assert_eq!(next_feud(&mut sim, waited), None, "after {first}");
}

/// Formation of a squad of the computer some moments after it met this enemy.
fn formation_against(left: usize, enemy: &[Troop]) -> Formation {
    let mut sim = Sim::new(SEED, Difficulty::Hard);
    let middle = meadow(&sim);
    let id = sim.spawn_squad(1, Troop::Spearman, middle);
    thin_out(&mut sim, id, left);
    for &kind in enemy {
        let place = Point::new(middle.x + 5 * UNIT, middle.y);
        let foe = sim.spawn_squad(0, kind, place);
        sim.command(0, command::ATTACK_SQUAD, foe, id, 0, 0);
    }
    let mut last = Formation::Line;
    for _ in 0..60 {
        sim.tick();
        if let Some(squad) = sim.squad(id)
            && squad.foe.is_some()
        {
            last = squad.formation;
        }
    }
    last
}

#[test]
fn the_computer_chooses_a_sensible_formation() {
    assert_eq!(formation_against(12, &[Troop::Archer]), Formation::Wedge);
    let superior = [Troop::FootKnight];
    assert_eq!(formation_against(7, &superior), Formation::ShieldWall);
}

#[test]
fn remnants_of_one_kind_join_and_strays_come_home() {
    let mut sim = Sim::new(SEED, Difficulty::Easy);
    let place = before_castle(&sim, 1, 5);
    let far = meadow(&sim);
    let ids = [(4, place), (5, place)].map(|(left, place)| {
        let id = sim.spawn_squad(1, Troop::Spearman, place);
        thin_out(&mut sim, id, left);
        id
    });
    let stray = sim.spawn_squad(1, Troop::Archer, far);
    sim.players[1].goods = [0; 5];
    run(&mut sim, 60);
    let left: Vec<usize> = ids.iter().map(|&id| men(&sim, id)).collect();
    assert_eq!(left.iter().max(), Some(&9), "{left:?}");
    assert_eq!(sim.squad(stray).expect("stray").order, Order::Retreat);
    run(&mut sim, 900);
    let home = sim.castle(1).expect("castle").center();
    let squad = sim.squad(stray).expect("stray");
    assert!(squad.anchor.within(home, 12 * UNIT));
    assert_eq!(squad.morale, FULL_MORALE);
}

/// A river that is shallow everywhere has no shore for a fisher.
#[test]
fn a_castle_without_a_shore_grows_all_the_same() {
    let mut sim = Sim::new(200, Difficulty::Easy);
    for terrain in &mut sim.map.terrain {
        if *terrain == Terrain::Water {
            *terrain = Terrain::Ford;
        }
    }
    assert_eq!(sim.find_place(1, Kind::Fisher), None);
    run(&mut sim, 6 * MINUTE);
    assert!(
        sim.players[1].residents > 20,
        "{}",
        sim.players[1].residents
    );
    let count = |kind| {
        sim.buildings
            .iter()
            .filter(|b| b.owner == 1 && b.kind == kind)
            .count()
    };
    assert!(count(Kind::House) > 0 && count(Kind::Barracks) > 0);
}

/// Knights alone would leave a player without iron no chance.
#[test]
fn the_hard_computer_mixes_its_troops_even_with_plenty_of_iron() {
    let mut sim = Sim::new(SEED, Difficulty::Hard);
    common::put(&mut sim, 1, Kind::Barracks);
    let mut trained = Vec::new();
    while trained.len() < 4 && sim.tick < 10 * MINUTE {
        sim.players[1].goods = [190; 5];
        sim.players[1].residents = 80;
        sim.tick();
        for event in sim.events.drain(..) {
            if event.kind == EventKind::SquadReady && event.owner == 1 {
                trained.push(event.value);
            }
        }
    }
    for kind in Troop::ALL {
        assert!(trained.contains(&kind.id()), "{kind:?} in {trained:?}");
    }
}
