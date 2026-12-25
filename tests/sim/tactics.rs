//! What a player may rely on: every formation has a use, an army arrives together,
//! and the computer does not get in its own way.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{
    Difficulty, EventKind, Formation, Kind, MINUTE, Order, Troop, WEAR_FROM, command,
};
use auenzwist_sim::math::{Point, UNIT};
use common::{SEED, meadow, quiet, run};

const DUELS: u32 = 40;

/// Of 40 fights between equal squads of spearmen, those the left formation wins.
fn formation_wins(left: Formation, right: Formation, gap: i32) -> u32 {
    let won = |seed: &u32| {
        let mut sim = quiet(*seed);
        let middle = meadow(&sim);
        let ids = [(0, left, -1), (1, right, 1)].map(|(owner, formation, side)| {
            let place = Point::new(middle.x + side * gap * UNIT / 2, middle.y);
            let id = sim.spawn_squad(owner, Troop::Spearman, place);
            sim.command(
                owner as i32,
                command::SET_FORMATION,
                id,
                formation.id(),
                0,
                0,
            );
            id
        });
        sim.command(0, command::ATTACK_SQUAD, ids[0], ids[1], 0, 0);
        sim.command(1, command::ATTACK_SQUAD, ids[1], ids[0], 0, 0);
        let is_beaten = |sim: &Sim, id: i32| {
            sim.squad(id)
                .is_none_or(|squad| squad.order == Order::Retreat)
        };
        for _ in 0..1500 {
            sim.tick();
            if is_beaten(&sim, ids[1]) {
                return true;
            }
            if is_beaten(&sim, ids[0]) {
                return false;
            }
        }
        false
    };
    (0..DUELS).filter(won).count() as u32
}

#[test]
fn no_formation_beats_all_others() {
    use Formation::{Line, ShieldWall, Wedge};
    for gap in [3, 8] {
        let wedge = formation_wins(Wedge, Line, gap);
        assert!(
            (14..=32).contains(&wedge),
            "wedge against line, {gap}: {wedge}"
        );
        let wall = formation_wins(ShieldWall, Wedge, gap);
        assert!(wall >= 26, "wall against wedge, {gap}: {wall}");
        let line = formation_wins(Line, ShieldWall, gap);
        assert!(line >= 20, "line against wall, {gap}: {line}");
    }
}

/// Places of the squads at the moment the first of them meets the hostile castle.
fn places_at_first_contact(sim: &mut Sim, ids: &[i32]) -> Vec<Point> {
    for _ in 0..4000 {
        sim.tick();
        let squads: Vec<_> = ids.iter().filter_map(|&id| sim.squad(id)).collect();
        let goal = sim.castle(1).expect("castle");
        let is_there = |at: Point| at.within(goal.nearest_point(at), 6 * UNIT);
        if squads.iter().any(|squad| is_there(squad.anchor)) {
            return squads.iter().map(|squad| squad.anchor).collect();
        }
    }
    panic!("nobody arrived");
}

#[test]
fn squads_sent_together_arrive_together() {
    for seed in 0..6 {
        let mut sim = quiet(seed);
        let home = sim.castle(0).expect("castle").center();
        let kinds = [Troop::Archer, Troop::Spearman, Troop::FootKnight];
        let ids = kinds.map(|kind| sim.spawn_squad(0, kind, Point::new(home.x, home.y + 5 * UNIT)));
        let castle = sim.castle(1).expect("castle").id;
        for id in ids {
            sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
        }
        let places = places_at_first_contact(&mut sim, &ids);
        for place in &places {
            let gap = place.dist(places[0]) / UNIT;
            assert!(gap <= 7, "seed {seed}: {gap} tiles apart");
        }
    }
}

#[test]
fn a_squad_sent_alone_does_not_wait_for_others() {
    let marched = |with_knights: bool| {
        let mut sim = quiet(SEED);
        let home = sim.castle(0).expect("castle").center();
        let place = Point::new(home.x, home.y + 5 * UNIT);
        let id = sim.spawn_squad(0, Troop::Spearman, place);
        let knights = sim.spawn_squad(0, Troop::FootKnight, place);
        let castle = sim.castle(1).expect("castle").id;
        let order = |sim: &mut Sim, id| sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
        if with_knights {
            order(&mut sim, knights);
        }
        run(&mut sim, 20);
        order(&mut sim, id);
        run(&mut sim, 200);
        sim.squad(id).expect("squad").anchor
    };
    let gap = marched(true).dist(marched(false));
    assert!(gap < UNIT / 2, "{gap}");
}

/// The computer attacks with a small band, and its next feud begins meanwhile.
#[test]
fn a_new_feud_does_not_call_an_attack_off() {
    let mut sim = Sim::new(SEED, Difficulty::Hard);
    let home = sim.castle(1).expect("castle").center();
    let place = Point::new(home.x, home.y + 5 * UNIT);
    sim.spawn_squad(1, Troop::Spearman, place);
    sim.spawn_squad(1, Troop::Spearman, place);
    sim.tick = Difficulty::Hard.data().first_feud;
    let mut feuds = 0;
    let mut storming: Vec<i32> = Vec::new();
    let mut has_reserve = false;
    for _ in 0..12 * MINUTE {
        sim.tick();
        // Nobody falls and nothing breaks, so the band is at work the whole time.
        sim.projectiles.clear();
        for soldier in &mut sim.soldiers {
            soldier.hp = soldier.kind.data().hp;
        }
        for building in sim.buildings.iter_mut().filter(|b| b.owner == 0) {
            building.hp = building.kind.data().hp;
        }
        if !storming.is_empty() && !has_reserve {
            sim.spawn_squad(1, Troop::FootKnight, place);
            sim.spawn_squad(1, Troop::FootKnight, place);
            has_reserve = true;
        }
        feuds += sim
            .events
            .drain(..)
            .filter(|event| event.kind == EventKind::Feud)
            .count();
        for &id in &storming {
            let order = sim.squad(id).map(|squad| squad.order);
            assert_ne!(order, Some(Order::Move), "squad {id} at {}", sim.tick);
        }
        storming = sim
            .squads
            .iter()
            .filter(|squad| squad.owner == 1 && squad.order == Order::Attack && squad.foe.is_some())
            .map(|squad| squad.id)
            .collect();
    }
    assert!(feuds >= 2 && !storming.is_empty(), "{feuds}, {storming:?}");
}

/// Harm that three squads of knights do to a castle within eight seconds.
fn storm_from(start: i32) -> i32 {
    let mut sim = quiet(SEED);
    sim.tick = start;
    let castle = sim.castle(1).expect("castle");
    let (id, center) = (castle.id, castle.center());
    for _ in 0..3 {
        let place = Point::new(center.x, center.y + 4 * UNIT);
        let squad = sim.spawn_squad(0, Troop::FootKnight, place);
        sim.command(0, command::ATTACK_BUILDING, squad, id, 0, 0);
    }
    run(&mut sim, 80);
    Kind::Castle.data().hp - sim.building(id).map_or(0, |castle| castle.hp)
}

#[test]
fn walls_never_wear_to_less_than_half_their_strength() {
    let fresh = storm_from(0);
    let worn = storm_from(WEAR_FROM + 5 * MINUTE);
    let ancient = storm_from(WEAR_FROM + 40 * MINUTE);
    assert!(worn > fresh * 3 / 2, "{fresh}, {worn}");
    assert_eq!(worn, ancient);
}

#[test]
fn the_hard_computer_is_never_slower_than_the_medium_one() {
    let (medium, hard) = (Difficulty::Medium.data(), Difficulty::Hard.data());
    assert!(hard.feud_pause <= medium.feud_pause);
    assert!(hard.squad_pace <= medium.squad_pace);
    assert!(hard.first_feud <= medium.first_feud);
}

/// Even against a much stronger player something happens every few minutes.
#[test]
fn the_easy_computer_does_not_hide_for_long() {
    let mut sim = Sim::new(SEED, Difficulty::Easy);
    let home = sim.castle(1).expect("castle").center();
    let castle = sim.castle(0).expect("castle").center();
    sim.tick = Difficulty::Easy.data().first_feud;
    for _ in 0..10 {
        let place = Point::new(castle.x, castle.y + 5 * UNIT);
        sim.spawn_squad(0, Troop::FootKnight, place);
    }
    let mut last = sim.tick;
    let mut longest = 0;
    for tick in 0..20 * MINUTE {
        // One squad is always ready.
        if tick % MINUTE == 0 && sim.squads.iter().filter(|s| s.owner == 1).count() == 0 {
            sim.spawn_squad(1, Troop::Spearman, Point::new(home.x, home.y + 5 * UNIT));
        }
        sim.tick();
        if sim.events.drain(..).any(|e| e.kind == EventKind::Feud) {
            longest = longest.max(sim.tick - last);
            last = sim.tick;
        }
    }
    longest = longest.max(sim.tick - last);
    assert!(longest <= 6 * MINUTE, "{} s", longest / 10);
}

/// `cargo test --release --test tactics -- --ignored --nocapture`
#[test]
#[ignore = "prints the outcome of all formations"]
fn report() {
    for gap in [3, 8] {
        for &left in Formation::ALL {
            let wins = Formation::ALL
                .iter()
                .map(|&right| formation_wins(left, right, gap));
            println!("{left:?}, {gap} tiles: {:?}", wins.collect::<Vec<_>>());
        }
    }
}
