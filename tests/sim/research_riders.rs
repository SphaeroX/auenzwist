//! Charge with couched lances and set spears, the two answers to each other.
//! `docs/research/Task_18-research.md`, section 5.3, K3a and K3b.

#[path = "common/field_with_research.rs"]
mod common;

use auenzwist_sim::data::{Activity, BODY, Formation, Order, Reason, Troop, command};
use auenzwist_sim::field_craft::{CHARGE_TICKS, Charge, RUN_UP};
use auenzwist_sim::houses::Lineup;
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::path::can_stand;
use auenzwist_sim::research::Advance;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{SaveProblem, Sim};
use common::{
    LANCES, SPEARS, at, attack, form, go, grant, grass, hold, life, men, problem, refresh, run,
    squad,
};

const EAST: i32 = 256;
const WEST: i32 = 768;
const ROW: i32 = 64;
/// Column of the spearmen. The archers stand behind them.
const FRONT: i32 = 70;

struct Scene {
    sim: Sim,
    riders: Vec<i32>,
    front: Vec<i32>,
    archers: i32,
}

/// Three squads of riders west of three squads on foot, with archers behind those.
fn scene(ours: &[Advance], theirs: &[Advance], front: Troop) -> Scene {
    let mut sim = grass(5);
    grant(&mut sim, 0, ours);
    grant(&mut sim, 1, theirs);
    let rows = [-2, 0, 2];
    let front: Vec<i32> = rows
        .iter()
        .map(|row| squad(&mut sim, 1, front, at(FRONT, ROW + row), WEST))
        .collect();
    let archers = squad(&mut sim, 1, Troop::Archer, at(FRONT + 4, ROW), WEST);
    let riders: Vec<i32> = rows
        .iter()
        .map(|row| {
            let place = at(FRONT - 14, ROW + row);
            let id = squad(&mut sim, 0, Troop::MountedKnight, place, EAST);
            form(&mut sim, 0, id, Formation::Wedge);
            id
        })
        .collect();
    // Everybody finds his place first.
    run(&mut sim, 30);
    Scene {
        sim,
        riders,
        front,
        archers,
    }
}

impl Scene {
    fn hold_front(&mut self) {
        for &id in &self.front {
            hold(&mut self.sim, 1, id);
        }
        hold(&mut self.sim, 1, self.archers);
    }

    fn attack(&mut self) {
        for &id in &self.riders {
            attack(&mut self.sim, 0, id, self.archers);
        }
    }

    fn is_struck(&self) -> bool {
        self.riders
            .iter()
            .flat_map(|&id| men(&self.sim, id))
            .any(|rider| {
                let reach = Troop::MountedKnight.data().range;
                rider.activity == Activity::Fight
                    && men(&self.sim, self.archers).any(|man| man.pos.within(rider.pos, reach))
            })
    }

    /// Ticks until the first rider strikes at the archers.
    fn time_to_archers(&mut self) -> i32 {
        let begin = self.sim.tick;
        while !self.is_struck() {
            self.sim.tick();
            if self.sim.tick - begin == 600 || self.sim.squad(self.archers).is_none() {
                break;
            }
        }
        self.sim.tick - begin
    }

    fn life_of_archers(&self) -> i32 {
        life(&self.sim, self.archers, Troop::Archer)
    }
}

// ---- Charge ----

#[test]
fn a_charge_breaks_through_to_the_archers() {
    let time = |ours: &[Advance]| {
        let mut scene = scene(ours, &[], Troop::Spearman);
        scene.hold_front();
        scene.attack();
        scene.time_to_archers()
    };
    let (with, without) = (time(&LANCES), time(&LANCES[..2]));
    assert!(with <= 100, "{with}");
    assert!(without >= 140, "{without}");
}

fn is_charging(sim: &Sim) -> bool {
    charges(sim).iter().any(|charge| charge.until > 0)
}

fn charges(sim: &Sim) -> &[Charge] {
    &sim.research.as_ref().expect("research").craft.charges
}

/// Runs until a charge begins. False if there is none in half a minute.
fn waits_for_charge(sim: &mut Sim) -> bool {
    for _ in 0..300 {
        sim.tick();
        if is_charging(sim) {
            return true;
        }
    }
    false
}

#[test]
fn everybody_keeps_a_place_of_his_own_in_a_charge() {
    let mut scene = scene(&LANCES, &[], Troop::ShieldBearer);
    // A pond in the way of one of the squads, and a wall in the way of another one.
    let size = scene.sim.map.size;
    for y in ROW - 3..ROW - 1 {
        scene.sim.map.terrain[(y * size + FRONT + 1) as usize] = Terrain::Water;
    }
    for y in ROW + 1..ROW + 4 {
        scene.sim.put_piece(1, FRONT + 2, y, WallPart::Wall);
    }
    refresh(&mut scene.sim);
    scene.hold_front();
    scene.attack();
    let mut charged = 0;
    for _ in 0..300 {
        let before: Vec<_> = scene
            .sim
            .soldiers
            .iter()
            .map(|man| (man.id, man.pos))
            .collect();
        scene.sim.tick();
        charged += i32::from(is_charging(&scene.sim));
        let soldiers = &scene.sim.soldiers;
        for (at, man) in soldiers.iter().enumerate() {
            assert!(can_stand(scene.sim.walk(), man.pos), "{:?}", man.pos);
            let was = before
                .iter()
                .find(|was| was.0 == man.id)
                .expect("the man")
                .1;
            assert!(man.pos.within(was, UNIT / 2), "{:?} from {was:?}", man.pos);
            for other in &soldiers[at + 1..] {
                let gap = man.pos.dist2(other.pos);
                assert!(gap >= i64::from(BODY * BODY), "{gap}");
            }
        }
    }
    assert!(charged > 10, "{charged}");
}

/// The front is not hurt while the charge goes past it.
#[test]
fn riders_strike_only_at_the_squad_they_were_sent_to() {
    let mut scene = scene(&LANCES, &[], Troop::Spearman);
    scene.hold_front();
    scene.attack();
    assert!(waits_for_charge(&mut scene.sim));
    let front = |scene: &Scene| -> i32 {
        let men = scene.front.iter().flat_map(|&id| men(&scene.sim, id));
        men.map(|man| man.hp).sum()
    };
    let before = front(&scene);
    while charges(&scene.sim)
        .iter()
        .filter(|charge| charge.until > 0)
        .count()
        == 3
    {
        scene.sim.tick();
        assert!(front(&scene) == before || !is_charging(&scene.sim));
    }
    let archers = scene.life_of_archers();
    run(&mut scene.sim, 30);
    assert!(scene.life_of_archers() < archers);
}

#[test]
fn a_charge_lasts_three_seconds() {
    let mut scene = scene(&LANCES, &[], Troop::Spearman);
    scene.hold_front();
    scene.attack();
    assert!(waits_for_charge(&mut scene.sim));
    let first = charges(&scene.sim).iter().find(|charge| charge.until > 0);
    let first = *first.expect("a charge");
    assert_eq!(first.until, scene.sim.tick + CHARGE_TICKS);
    while scene.sim.tick < first.until - 1 {
        scene.sim.tick();
        assert!(charges(&scene.sim).contains(&first));
    }
    run(&mut scene.sim, 2);
    assert!(!charges(&scene.sim).contains(&first));
}

#[test]
fn a_repeated_order_does_not_make_a_charge_longer() {
    let mut scene = scene(&LANCES, &[], Troop::Spearman);
    scene.hold_front();
    scene.attack();
    assert!(waits_for_charge(&mut scene.sim));
    let end = scene.sim.tick + CHARGE_TICKS;
    for man in scene.sim.soldiers.iter_mut().filter(|man| man.owner == 1) {
        man.hp = 1_000_000;
    }
    while is_charging(&scene.sim) {
        scene.attack();
        scene.sim.tick();
        // The other squads begin a moment later.
        assert!(scene.sim.tick < end + CHARGE_TICKS);
    }
    for _ in 0..60 {
        scene.attack();
        scene.sim.tick();
        assert!(!is_charging(&scene.sim));
    }
}

/// Scenes with a small change, in which nobody charges.
#[test]
fn a_charge_needs_the_wedge_an_order_a_run_up_and_peace() {
    let charges = |change: fn(&mut Scene)| {
        let mut scene = scene(&LANCES, &[], Troop::ShieldBearer);
        scene.hold_front();
        change(&mut scene);
        waits_for_charge(&mut scene.sim)
    };
    assert!(charges(Scene::attack));
    // No wedge.
    assert!(!charges(|scene| {
        for id in scene.riders.clone() {
            form(&mut scene.sim, 0, id, Formation::Line);
        }
        scene.attack();
    }));
    // Only on the march.
    assert!(!charges(|scene| {
        for id in scene.riders.clone() {
            go(&mut scene.sim, 0, id, at(FRONT + 4, ROW));
        }
    }));
    // From close by.
    assert!(!charges(|scene| {
        for id in scene.riders.clone() {
            let squad = scene.sim.squads.iter_mut().find(|squad| squad.id == id);
            squad.expect("squad").anchor.x += 11 * UNIT;
            for man in scene.sim.soldiers.iter_mut().filter(|man| man.squad == id) {
                man.pos.x += 11 * UNIT;
            }
        }
        scene.attack();
    }));
}

#[test]
fn a_fight_before_the_run_up_forbids_the_charge() {
    let mut scene = scene(&LANCES, &[], Troop::ShieldBearer);
    scene.hold_front();
    let rider = scene.riders[1];
    // One foe right beside the riders, who falls after a moment.
    let foe = squad(&mut scene.sim, 1, Troop::Archer, at(FRONT - 13, ROW), WEST);
    let first = men(&scene.sim, foe).next().expect("man").id;
    scene
        .sim
        .soldiers
        .retain(|man| man.squad != foe || man.id == first);
    for man in scene.sim.soldiers.iter_mut().filter(|man| man.squad == foe) {
        man.hp = 1;
    }
    while scene.sim.squad(foe).is_some() {
        scene.sim.tick();
    }
    attack(&mut scene.sim, 0, rider, scene.archers);
    run(&mut scene.sim, 40);
    assert!(
        charges(&scene.sim)
            .iter()
            .all(|charge| charge.squad != rider)
    );
}

#[test]
fn a_shield_wall_holds_against_a_charge() {
    let passed = |wall: bool| {
        let mut scene = scene(&LANCES, &[], Troop::ShieldBearer);
        scene.hold_front();
        // One closed row of three squads.
        if wall {
            for id in scene.front.clone() {
                form(&mut scene.sim, 1, id, Formation::ShieldWall);
            }
        }
        run(&mut scene.sim, 40);
        scene.attack();
        scene.time_to_archers()
    };
    let (open, closed) = (passed(false), passed(true));
    assert!(open <= 110, "{open}");
    assert!(closed > open + 30, "{closed} {open}");
}

#[test]
fn riders_on_horseback_do_not_let_a_charge_through() {
    let mut scene = scene(&LANCES, &[], Troop::MountedKnight);
    scene.hold_front();
    scene.attack();
    assert!(!waits_for_charge(&mut scene.sim));
}

// ---- Set spears ----

/// Life of archers five tiles behind three squads of spearmen, 25 seconds after the order.
fn left_behind_spears(theirs: &[Advance], formation: Formation, order: Order) -> i32 {
    let seeds = 5..11;
    let count = seeds.len() as i32;
    let sum: i32 = seeds
        .map(|seed| {
            let mut sim = grass(seed);
            grant(&mut sim, 1, theirs);
            let archers = squad(&mut sim, 1, Troop::Archer, at(FRONT + 5, ROW), WEST);
            hold(&mut sim, 1, archers);
            let riders = [-2, 0, 2].map(|row| {
                let foe = squad(&mut sim, 1, Troop::Spearman, at(FRONT, ROW + row), WEST);
                if order == Order::Hold {
                    hold(&mut sim, 1, foe);
                }
                let place = at(FRONT - 16, ROW + row);
                let id = squad(&mut sim, 0, Troop::MountedKnight, place, EAST);
                form(&mut sim, 0, id, formation);
                id
            });
            run(&mut sim, 30);
            for id in riders {
                attack(&mut sim, 0, id, archers);
            }
            run(&mut sim, 250);
            life(&sim, archers, Troop::Archer)
        })
        .sum();
    sum / count
}

#[test]
fn set_spears_keep_riders_from_the_archers() {
    for formation in [Formation::Line, Formation::Wedge] {
        let with = left_behind_spears(&SPEARS, formation, Order::Hold);
        let without = left_behind_spears(&SPEARS[..2], formation, Order::Hold);
        assert!(with >= 30, "{formation:?} {with}");
        assert!(without <= 10, "{formation:?} {without}");
    }
}

#[test]
fn only_spears_that_hold_are_set() {
    let with = left_behind_spears(&SPEARS, Formation::Line, Order::Idle);
    let without = left_behind_spears(&SPEARS[..2], Formation::Line, Order::Idle);
    assert_eq!(with, without);
}

/// Where everybody is and how he feels, until the archers are gone. Riders from `from` go for archers at
/// `to`, past spearmen who look to the west.
fn course(theirs: &[Advance], from: Point, to: Point) -> Vec<(i32, Point, i32)> {
    let mut sim = grass(5);
    grant(&mut sim, 1, theirs);
    let spears = squad(&mut sim, 1, Troop::Spearman, at(FRONT, ROW), WEST);
    hold(&mut sim, 1, spears);
    let archers = squad(&mut sim, 1, Troop::Archer, to, WEST);
    hold(&mut sim, 1, archers);
    let riders = squad(&mut sim, 0, Troop::MountedKnight, from, EAST);
    run(&mut sim, 30);
    attack(&mut sim, 0, riders, archers);
    let mut out = Vec::new();
    // Later on they turn to the spearmen and come round to their front.
    while sim.squad(archers).is_some() && sim.tick < 300 {
        sim.tick();
        out.extend(sim.soldiers.iter().map(|man| (man.id, man.pos, man.hp)));
    }
    out
}

#[test]
fn spears_do_not_hold_from_behind() {
    let (east, west) = (at(FRONT + 14, ROW), at(FRONT - 14, ROW));
    let behind = at(FRONT + 2, ROW);
    let [with, without] = [&SPEARS[..], &SPEARS[..2]].map(|theirs| course(theirs, east, behind));
    let same = with
        .iter()
        .zip(&without)
        .take_while(|(a, b)| a == b)
        .count();
    assert!(with == without, "{same} of {}", with.len());
    assert_ne!(
        course(&SPEARS, west, behind),
        course(&SPEARS[..2], west, behind)
    );
}

#[test]
fn a_charge_ends_at_set_spears() {
    let mut scene = scene(&LANCES, &SPEARS, Troop::Spearman);
    scene.hold_front();
    scene.attack();
    let mut steps = 0;
    for _ in 0..200 {
        scene.sim.tick();
        steps += i32::from(is_charging(&scene.sim));
    }
    assert!(steps <= 5, "{steps}");
    let mut open = self::scene(&LANCES, &[], Troop::Spearman);
    open.hold_front();
    open.attack();
    let mut closed = self::scene(&LANCES, &SPEARS, Troop::Spearman);
    closed.hold_front();
    closed.attack();
    assert!(closed.time_to_archers() > open.time_to_archers() + 50);
}

// ---- Display and saves ----

#[test]
fn the_display_learns_of_spears_run_ups_and_charges() {
    let plain = Sim::with_lineup(Land::FIRST, 5, Lineup::default());
    assert_eq!(plain.field_craft_words(), []);
    let mut scene = scene(&LANCES, &SPEARS, Troop::Spearman);
    assert_eq!(scene.sim.field_craft_words(), []);
    hold(&mut scene.sim, 1, scene.front[0]);
    assert_eq!(scene.sim.field_craft_words(), [scene.front[0], 1, 0]);
    let rider = scene.riders[2];
    attack(&mut scene.sim, 0, rider, scene.archers);
    run(&mut scene.sim, 5);
    let words = scene.sim.field_craft_words();
    assert_eq!(words[..5], [scene.front[0], 1, 0, rider, 2]);
    assert!((1..4 * UNIT).contains(&words[5]));
    assert!(waits_for_charge(&mut scene.sim));
    let words = scene.sim.field_craft_words();
    assert_eq!(words[3..], [rider, 3, CHARGE_TICKS]);
}

/// On the land of the seed, a save knows no other.
fn before_the_front() -> (Sim, Vec<i32>, i32) {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_research(land, 5, Lineup::default());
    grant(&mut sim, 0, &LANCES);
    grant(&mut sim, 1, &SPEARS[..1]);
    let [home, foe] = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let way = home.dist(foe);
    let place = |tiles: i32| home.towards(foe, way / 2 + tiles * UNIT);
    let riders = vec![
        sim.spawn_squad(0, Troop::MountedKnight, place(-8)),
        sim.spawn_squad(0, Troop::MountedKnight, place(-11)),
    ];
    let front = sim.spawn_squad(1, Troop::Spearman, place(1));
    let archers = sim.spawn_squad(1, Troop::Archer, place(5));
    for player in &mut sim.players {
        player.residents = 80;
    }
    for &id in &riders {
        form(&mut sim, 0, id, Formation::Wedge);
    }
    hold(&mut sim, 1, front);
    hold(&mut sim, 1, archers);
    run(&mut sim, 20);
    for &id in &riders {
        attack(&mut sim, 0, id, archers);
    }
    (sim, riders, archers)
}

fn goes_on_the_same(sim: &Sim) {
    let words = sim.save();
    let mut one = Sim::load(&words).expect("sound save");
    let mut other = Sim::load(&words).expect("sound save");
    assert_eq!(one.save(), words);
    let mut sim = Sim::load(&words).expect("sound save");
    for _ in 0..150 {
        sim.tick();
        one.tick();
        assert_eq!(one.checksums().words(), sim.checksums().words());
    }
    run(&mut other, 150);
    assert_eq!(other.save(), sim.save());
}

#[test]
fn a_run_up_and_a_charge_go_on_from_a_save() {
    let (mut sim, _, _) = before_the_front();
    run(&mut sim, 8);
    assert!(
        charges(&sim)
            .iter()
            .any(|charge| charge.way > 0 && charge.until == 0)
    );
    goes_on_the_same(&sim);
    assert!(waits_for_charge(&mut sim));
    run(&mut sim, 5);
    assert!(is_charging(&sim));
    // A loaded match and the one that was saved do the same.
    let mut loaded = Sim::load(&sim.save()).expect("sound save");
    for _ in 0..150 {
        sim.tick();
        loaded.tick();
        assert_eq!(loaded.checksums().words(), sim.checksums().words());
    }
}

#[test]
fn a_charge_that_the_rules_do_not_know_is_no_save() {
    let (mut sim, riders, archers) = before_the_front();
    run(&mut sim, 8);
    assert_eq!(problem(&sim), None);
    let honest = charges(&sim)[0];
    assert_eq!(honest.squad, riders[0]);
    let tick = sim.tick;
    let with = |charges: Vec<Charge>| {
        let mut forged = Sim::load(&sim.save()).expect("sound save");
        forged.research.as_mut().expect("research").craft.charges = charges;
        problem(&forged)
    };
    let full = Charge {
        way: RUN_UP,
        until: tick + CHARGE_TICKS,
        ..honest
    };
    assert_eq!(with(vec![full]), None);
    let forged = [
        vec![honest, honest],
        vec![Charge {
            squad: archers,
            ..honest
        }],
        vec![Charge {
            squad: 1_000_000,
            ..honest
        }],
        vec![Charge {
            squad: -5,
            ..honest
        }],
        vec![Charge { goal: 0, ..honest }],
        vec![Charge { way: -1, ..honest }],
        vec![Charge {
            way: RUN_UP + 1,
            ..honest
        }],
        vec![Charge {
            until: tick,
            ..full
        }],
        vec![Charge { until: -1, ..full }],
        vec![Charge {
            until: tick + CHARGE_TICKS + 1,
            ..full
        }],
        vec![Charge {
            until: i32::MAX,
            ..full
        }],
        vec![Charge { way: 5, ..full }],
    ];
    for charges in forged {
        let text = format!("{charges:?}");
        assert_eq!(with(charges), Some(SaveProblem::Damaged), "{text}");
    }
    // Nobody charges who has not learned it.
    let mut unlearned = Sim::load(&sim.save()).expect("sound save");
    let houses = &mut unlearned.research.as_mut().expect("research").houses;
    houses[0] = Default::default();
    assert_eq!(problem(&unlearned), Some(SaveProblem::Damaged));
}

#[test]
fn squads_that_are_gone_leave_no_charge_behind() {
    let (mut sim, riders, _) = before_the_front();
    // Before they look for their foe, from then on they are busy.
    run(&mut sim, 1);
    assert_eq!(charges(&sim).len(), 2);
    // Both have lost men and stand close together.
    for &id in &riders {
        let last = sim.soldiers.iter().rposition(|man| man.squad == id);
        let first = sim.soldiers.iter().position(|man| man.squad == id);
        let (first, last) = (first.expect("man"), last.expect("man"));
        sim.soldiers.drain(first..=first + (last - first) / 2);
    }
    let place = sim.squad(riders[0]).expect("squad").anchor;
    let men: Vec<i32> = men(&sim, riders[1]).map(|man| man.id).collect();
    for (step, id) in men.into_iter().enumerate() {
        let man = sim.soldiers.iter_mut().find(|man| man.id == id);
        man.expect("man").pos = place.offset(step as i32 * 300, UNIT);
    }
    let done = sim.command(0, command::MERGE, riders[0], riders[1], 0, 0);
    assert_eq!(done, Reason::Ok);
    assert!(sim.squad(riders[1]).is_none());
    assert_eq!(charges(&sim).len(), 1);
    assert_eq!(problem(&sim), None);
}
