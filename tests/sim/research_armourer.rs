//! Master armourer: everybody on foot who stands by lends a hand with gear.
//! `docs/research/Task_18-research.md`, section 5.3, K5a.

#[path = "common/field_with_research.rs"]
mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Kind, Reason, Troop, command};
use auenzwist_sim::pack_tile;
use auenzwist_sim::research::Advance;
use auenzwist_sim::siege::GearKind;
use common::{at, attack, grant, grass, life, run};

const ART: [Advance; 5] = [
    Advance::Smithcraft,
    Advance::MarchOrder,
    Advance::SpearWall,
    Advance::FieldCamp,
    Advance::MasterArmourer,
];
const SITE: (i32, i32) = (64, 64);

/// Ten sappers and these others, all of them around a new ram.
fn site(advances: &[Advance], others: &[(usize, Troop)]) -> (Sim, i32) {
    let mut sim = grass(3);
    grant(&mut sim, 1, advances);
    sim.players[1].goods = [2000; 5];
    let sappers = sim.spawn_squad(1, Troop::Sapper, at(SITE.0, SITE.1 + 1));
    let squads: Vec<i32> = others
        .iter()
        .map(|&(owner, kind)| sim.spawn_squad(owner, kind, at(SITE.0 + 1, SITE.1)))
        .collect();
    let order = [sappers, GearKind::Ram.id(), pack_tile(SITE), 0];
    let [a, b, c, d] = order;
    assert_eq!(sim.command(1, command::BUILD_GEAR, a, b, c, d), Reason::Ok);
    for id in squads {
        gather(&mut sim, id);
    }
    gather(&mut sim, sappers);
    (sim, sappers)
}

fn gather(sim: &mut Sim, id: i32) {
    let place = at(SITE.0, SITE.1);
    for man in sim.soldiers.iter_mut().filter(|man| man.squad == id) {
        man.pos = place;
    }
    let squad = sim.squads.iter_mut().find(|squad| squad.id == id);
    let squad = squad.expect("squad");
    (squad.anchor, squad.target) = (place, place);
}

fn left(sim: &Sim) -> i32 {
    sim.walls.craft.gear[0].site
}

/// Steps until the ram is ready, with all of them on the spot.
fn duration(sim: &mut Sim) -> i32 {
    let start = sim.tick;
    while left(sim) > 0 {
        let squads: Vec<i32> = sim.squads.iter().map(|squad| squad.id).collect();
        for id in squads {
            gather(sim, id);
        }
        sim.tick();
        assert!(sim.tick < start + 1000, "never ready");
    }
    sim.tick - start
}

#[test]
fn twelve_spearmen_more_than_halve_the_time_of_ten_sappers() {
    let (mut alone, _) = site(&ART, &[]);
    assert_eq!(left(&alone), 4500);
    assert_eq!(duration(&mut alone), 450);
    let (mut helped, _) = site(&ART, &[(1, Troop::Spearman)]);
    assert_eq!(duration(&mut helped), 205);
}

#[test]
fn without_the_advance_bystanders_do_not_count() {
    let (mut sim, _) = site(&ART[..4], &[(1, Troop::Spearman)]);
    assert_eq!(duration(&mut sim), 450);
}

#[test]
fn nothing_goes_on_without_a_sapper() {
    let (mut sim, sappers) = site(&ART, &[(1, Troop::Spearman)]);
    sim.soldiers.retain(|man| man.squad != sappers);
    run(&mut sim, 30);
    assert_eq!(left(&sim), 4500);
}

#[test]
fn riders_and_enemies_do_not_help_and_two_dozen_are_enough() {
    let (mut sim, _) = site(&ART, &[(1, Troop::MountedKnight)]);
    assert_eq!(duration(&mut sim), 450);
    let three = [(1, Troop::Spearman); 3];
    let (mut sim, _) = site(&ART, &three);
    sim.tick();
    assert_eq!(left(&sim), 4500 - 24);
}

#[test]
fn who_helps_may_fight_at_the_same_time() {
    let (mut sim, _) = site(&ART, &[]);
    let helpers = sim.spawn_squad(1, Troop::Spearman, at(SITE.0, SITE.1));
    let foe = sim.spawn_squad(0, Troop::Archer, at(SITE.0 + 2, SITE.1));
    attack(&mut sim, 1, helpers, foe);
    let (before, mut most) = (life(&sim, foe, Troop::Archer), 0);
    for _ in 0..60 {
        let was = left(&sim);
        sim.tick();
        if life(&sim, foe, Troop::Archer) < before {
            most = most.max(was - left(&sim));
        }
    }
    assert!(most > 10, "{most} hands during the fight");
}

#[test]
fn a_finished_ram_needs_its_own_crew() {
    let (mut sim, _) = site(&ART, &[(1, Troop::Spearman)]);
    duration(&mut sim);
    assert_eq!(sim.walls.craft.gear.len(), 1);
    // The smithy has nothing to do with it.
    assert!(!sim.buildings.iter().any(|b| b.kind == Kind::Smithy));
    let crew = sim.walls.craft.gear[0].squad;
    assert_eq!(sim.squad(crew).map(|squad| squad.kind), Some(Troop::Sapper));
}
