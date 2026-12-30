//! Fences around markets: neither may one keep the computer waiting before it for ever, nor may
//! fences around all three be a sure victory. `docs/research/Task_17-full-match.md`, section 13.

use auenzwist_sim::data::{Difficulty, Kind, Order, Reason, Troop, command};
use auenzwist_sim::houses::{House, Houses};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::rights::{Right, Rights, TERM};
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Foe, Sim, Squad};

/// Nearest ring of walls that the rule allows. `MOVE` leads whoever wants in to just before it.
const CLOSE: i32 = 4;
/// `MOVE` is refused.
const WIDE: i32 = 7;
/// The rule: nearer than five tiles.
const NEAR: i32 = 5 * UNIT - 1;

const fn won(owner: usize) -> Right {
    Right {
        owner: Some(owner),
        claimant: None,
        progress: 0,
    }
}

const fn all_for(owner: usize) -> Rights {
    Rights {
        rights: [won(owner); 3],
        held: [0; 2],
    }
}

/// Level grass, and the next step is the first one after the peace. The computer has nothing to
/// train or to build with.
fn free(difficulty: Difficulty) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let houses = Houses::new(House::Sturmhut, House::Binsenfurt).expect("two houses");
    let mut sim = Sim::with_houses(land, 7, difficulty, houses);
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    refresh(&mut sim);
    sim.players[1].goods = [0; 5];
    after_peace(&mut sim);
    sim
}

/// The letter comes 90 seconds before the end of the peace.
fn after_peace(sim: &mut Sim) {
    sim.tick = sim.lineup().first_feud(1).expect("computer") + 600 - 901;
    sim.tick();
    sim.tick = sim.truce_end().expect("peace") - 1;
}

/// Any change of buildings makes the simulation work out the ground again.
fn refresh(sim: &mut Sim) {
    let id = sim.add_building(0, Kind::House, 1, 1, 0, true);
    assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
}

fn at_home(sim: &mut Sim, count: i32) -> Vec<i32> {
    let center = sim.castle(1).expect("castle").center();
    let place = |at: i32| Point::new(center.x + (at - 2) * 3 * UNIT, center.y + 6 * UNIT);
    let places = (0..count).map(place);
    places
        .map(|place| sim.spawn_squad(1, Troop::Spearman, place))
        .collect()
}

fn market(sim: &Sim, at: usize) -> Point {
    let (x, y) = sim.map.markets[at];
    Point::tile_center(x, y)
}

fn nearest_market(sim: &Sim) -> usize {
    let own = sim.squads.iter().filter(|squad| squad.owner == 1);
    let ways = own.flat_map(|squad| (0..3).map(|at| (market(sim, at).dist2(squad.anchor), at)));
    ways.min().expect("squad").1
}

/// A palisade of the player around a market, so many tiles from its middle.
fn fence(sim: &mut Sim, at: usize, distance: i32) {
    let (mx, my) = sim.map.markets[at];
    for y in my - distance..=my + distance {
        for x in mx - distance..=mx + distance {
            let is_water = sim.map.terrain[(y * sim.map.size + x) as usize] == Terrain::Water;
            if (x - mx).abs().max((y - my).abs()) == distance && !is_water {
                sim.put_piece(0, x, y, WallPart::Palisade);
            }
        }
    }
}

fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.players[1].goods = [0; 5];
        sim.tick();
        sim.events.clear();
    }
}

fn think_ticks(difficulty: Difficulty) -> i32 {
    difficulty.data().think_ticks
}

/// The market that a squad stands at or marches to.
fn aim(sim: &Sim, squad: &Squad) -> Option<usize> {
    let is_sent = matches!(squad.order, Order::Move | Order::Idle);
    (0..3).find(|&at| is_sent && squad.target.within(market(sim, at), NEAR))
}

fn aims(sim: &Sim) -> Vec<usize> {
    let own = sim.squads.iter().filter(|squad| squad.owner == 1);
    own.filter_map(|squad| aim(sim, squad)).collect()
}

fn find(sim: &mut Sim, id: i32) -> &mut Squad {
    let squad = sim.squads.iter_mut().find(|squad| squad.id == id);
    squad.expect("squad")
}

/// Until the computer holds a right again.
fn takes_one(sim: &mut Sim) -> bool {
    while sim.winner.is_none() && !sim.rights.rights.contains(&won(1)) {
        run(sim, 1);
    }
    sim.winner.is_none()
}

// ---- One fence ----

#[test]
fn a_close_fence_around_one_market_sends_it_to_the_next() {
    for &difficulty in Difficulty::ALL {
        let mut sim = free(difficulty);
        at_home(&mut sim, 2);
        let shut = nearest_market(&sim);
        fence(&mut sim, shut, CLOSE);
        sim.rights = all_for(0);
        run(&mut sim, 3 * think_ticks(difficulty));
        let aims = aims(&sim);
        assert_eq!(aims.len(), 2, "{difficulty:?}");
        assert!(!aims.contains(&shut), "{difficulty:?}");
        assert!(takes_one(&mut sim), "{difficulty:?}: the player has won");
        assert!(sim.rights.held[0] < TERM / 2, "{difficulty:?}");
    }
}

/// The fence stands when the squad is on its way already.
#[test]
fn a_fence_before_a_marching_squad_sends_it_to_the_next() {
    for distance in [CLOSE, WIDE] {
        let mut sim = free(Difficulty::Hard);
        at_home(&mut sim, 1);
        let shut = nearest_market(&sim);
        sim.rights = all_for(0);
        run(&mut sim, 2 * think_ticks(Difficulty::Hard));
        assert_eq!(aims(&sim), [shut]);
        fence(&mut sim, shut, distance);
        assert!(takes_one(&mut sim), "the player has won at {distance}");
        assert_eq!(sim.rights.rights[shut], won(0));
        assert!(sim.walls.rubble.is_empty(), "another market was open");
    }
}

// ---- Fences around all markets ----

/// Whoever strikes at a close fence stands near enough to win the right already. A wide one has
/// to fall.
#[test]
fn fences_around_all_markets_are_no_sure_victory() {
    for distance in [CLOSE, WIDE] {
        for &difficulty in Difficulty::ALL {
            let mut sim = free(difficulty);
            at_home(&mut sim, 2);
            for at in 0..3 {
                fence(&mut sim, at, distance);
            }
            sim.rights = all_for(0);
            let is_taken = takes_one(&mut sim);
            assert!(is_taken, "{difficulty:?} at {distance}: the player has won");
            let held = sim.rights.held[0];
            assert!(held < TERM / 2, "{difficulty:?} at {distance}: {held}");
            let is_broken = !sim.walls.rubble.is_empty();
            assert!(is_broken || distance == CLOSE, "{difficulty:?}");
        }
    }
}

/// Behind the first fence stands another. Both squads go on there, nobody is called home.
#[test]
fn two_fences_around_each_market_hold_nobody_up() {
    let mut sim = free(Difficulty::Hard);
    at_home(&mut sim, 2);
    for at in 0..3 {
        fence(&mut sim, at, WIDE);
        fence(&mut sim, at, WIDE + 2);
    }
    sim.rights = all_for(0);
    run(&mut sim, 3 * think_ticks(Difficulty::Hard));
    while sim.rights.rights == all_for(0).rights {
        run(&mut sim, 1);
        for squad in &sim.squads {
            assert_ne!(squad.order, Order::Retreat, "at {}", sim.tick);
        }
        assert!(sim.winner.is_none(), "the player has won");
    }
    assert!(sim.walls.rubble.len() >= 2);
}

#[test]
fn it_strikes_the_fence_of_the_nearest_market() {
    let mut sim = free(Difficulty::Medium);
    let ids = at_home(&mut sim, 1);
    let nearest = nearest_market(&sim);
    for at in 0..3 {
        fence(&mut sim, at, CLOSE);
    }
    sim.rights = all_for(0);
    run(&mut sim, 2 * think_ticks(Difficulty::Medium));
    let squad = sim.squad(ids[0]).expect("squad");
    assert_eq!(squad.order, Order::Attack);
    let Some(Foe::Wall(piece)) = squad.goal else {
        panic!("{:?}", squad.goal);
    };
    let (x, y) = {
        let tile = sim.piece(piece).expect("piece").tile as i32;
        (tile % sim.map.size, tile / sim.map.size)
    };
    let place = Point::tile_center(x, y);
    assert!(place.within(market(&sim, nearest), 6 * UNIT));
}

/// Whoever strikes at the fence turns round to whoever falls upon him.
#[test]
fn whoever_breaks_a_fence_meets_a_sally() {
    let mut sim = free(Difficulty::Hard);
    let id = at_home(&mut sim, 1)[0];
    for at in 0..3 {
        fence(&mut sim, at, CLOSE);
    }
    sim.rights = all_for(0);
    for _ in 0..3000 {
        let squad = sim.squad(id).expect("squad");
        if matches!(squad.foe, Some(Foe::Wall(_))) {
            break;
        }
        run(&mut sim, 1);
    }
    let squad = sim.squad(id).expect("squad");
    assert!(matches!(squad.foe, Some(Foe::Wall(_))), "never at the wall");
    let (anchor, home) = (squad.anchor, sim.castle(1).expect("castle").center());
    let place = anchor.towards(home, 3 * UNIT);
    let foe = sim.spawn_squad(0, Troop::Archer, place);
    run(&mut sim, 2 * think_ticks(Difficulty::Hard));
    let squad = sim.squad(id).expect("squad");
    assert_eq!(squad.foe, Some(Foe::Squad(foe)));
}

/// Its own wish for rights is worth no wall, and nobody stands before one for ever.
#[test]
fn without_need_it_leaves_fences_alone_and_stays_at_home() {
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        let mut sim = free(difficulty);
        at_home(&mut sim, 7);
        for at in 0..3 {
            fence(&mut sim, at, CLOSE);
        }
        let home = sim.castle(1).expect("castle").center();
        // The announced feud sets out 600 steps later.
        for _ in 0..550 {
            run(&mut sim, 1);
            for squad in sim.squads.iter().filter(|squad| squad.owner == 1) {
                assert!(squad.target.within(home, 16 * UNIT), "{difficulty:?}");
                assert!(!matches!(squad.goal, Some(Foe::Wall(_))), "{difficulty:?}");
            }
        }
    }
}

/// The same when the fences come while it is on its way: it turns back.
#[test]
fn without_need_it_turns_back_from_new_fences() {
    let mut sim = free(Difficulty::Hard);
    at_home(&mut sim, 5);
    run(&mut sim, 2 * think_ticks(Difficulty::Hard));
    assert_eq!(aims(&sim).len(), 1);
    for at in 0..3 {
        fence(&mut sim, at, WIDE);
    }
    for _ in 0..550 {
        run(&mut sim, 1);
        let is_at_wall = |squad: &Squad| matches!(squad.goal, Some(Foe::Wall(_)));
        assert!(!sim.squads.iter().any(is_at_wall), "at {}", sim.tick);
    }
    let home = sim.castle(1).expect("castle").center();
    let mut own = sim.squads.iter().filter(|squad| squad.owner == 1);
    assert!(own.all(|squad| squad.target.within(home, 16 * UNIT)));
}

// ---- Whom it sends, and when a feud is due ----

/// One squad has a way: it stands at its market already. Then no feud is due.
#[test]
fn no_feud_is_hurried_as_long_as_somebody_is_at_a_market() {
    for (is_inside, expected) in [(true, false), (false, true)] {
        let mut sim = free(Difficulty::Medium);
        // The first feud would come anyway.
        sim.opponent.as_mut().expect("computer").feud = Some(sim.tick + 1);
        at_home(&mut sim, 4);
        run(&mut sim, 700);
        assert!(sim.opponent.as_ref().expect("computer").feud.is_none());
        let all: Vec<i32> = sim.squads.iter().map(|squad| squad.id).collect();
        sim.squads.clear();
        sim.soldiers.retain(|man| !all.contains(&man.squad));
        for at in 0..3 {
            flood(&mut sim, at);
        }
        at_home(&mut sim, 4);
        let guard = sim.castle(0).expect("castle").center();
        for at in 0..4 {
            let place = Point::new(guard.x + (at - 2) * 3 * UNIT, guard.y + 6 * UNIT);
            sim.spawn_squad(0, Troop::Spearman, place);
        }
        if is_inside {
            let place = market(&sim, 1);
            sim.spawn_squad(1, Troop::Spearman, place);
        }
        sim.rights = all_for(0);
        run(&mut sim, 5 * think_ticks(Difficulty::Medium));
        let feud = sim.opponent.as_ref().expect("computer").feud;
        assert_eq!(feud.is_some(), expected, "inside: {is_inside}");
    }
}

/// Water in a ring around a market, which nobody can break.
fn flood(sim: &mut Sim, at: usize) {
    let (mx, my) = sim.map.markets[at];
    let size = sim.map.size;
    for y in (my - 9).max(0)..=(my + 9).min(size - 1) {
        for x in (mx - 9).max(0)..=(mx + 9).min(size - 1) {
            if (x - mx).abs().max((y - my).abs()) > 1 {
                sim.map.terrain[(y * size + x) as usize] = Terrain::Water;
            }
        }
    }
    refresh(sim);
}

/// One squad on its way to a market, stopped there so many tiles from the middle.
fn stopped(distance: i32) -> (Sim, i32, usize) {
    let mut sim = free(Difficulty::Hard);
    let id = at_home(&mut sim, 1)[0];
    let at = nearest_market(&sim);
    sim.rights = all_for(0);
    run(&mut sim, 2 * think_ticks(Difficulty::Hard));
    assert_eq!(aims(&sim), [at]);
    let (middle, home) = (market(&sim, at), sim.castle(1).expect("castle").center());
    let place = middle.towards(home, distance);
    let from = sim.squad(id).expect("squad").anchor;
    for man in sim.soldiers.iter_mut().filter(|man| man.squad == id) {
        man.pos = Point::new(man.pos.x + place.x - from.x, man.pos.y + place.y - from.y);
    }
    let squad = find(&mut sim, id);
    (squad.order, squad.anchor, squad.target) = (Order::Idle, place, place);
    (sim, id, at)
}

/// The rule counts nobody at five tiles, so there he has not arrived.
#[test]
fn whoever_stops_just_outside_the_market_goes_in() {
    let (mut sim, _, at) = stopped(5 * UNIT);
    assert!(aims(&sim).is_empty());
    run(&mut sim, 2 * think_ticks(Difficulty::Hard));
    assert_eq!(aims(&sim), [at]);
}

/// He would turn his back to the enemy.
#[test]
fn whoever_fights_on_the_way_is_not_sent_on() {
    let (mut sim, id, _) = stopped(12 * UNIT);
    let anchor = sim.squad(id).expect("squad").anchor;
    let home = sim.castle(1).expect("castle").center();
    let place = anchor.towards(home, 3 * UNIT);
    let foe = sim.spawn_squad(0, Troop::Spearman, place);
    find(&mut sim, id).foe = Some(Foe::Squad(foe));
    for _ in 0..3 * think_ticks(Difficulty::Hard) {
        let squad = sim.squad(id).expect("squad");
        assert_eq!(squad.order, Order::Idle);
        assert_eq!(squad.foe, Some(Foe::Squad(foe)));
        run(&mut sim, 1);
    }
}

/// Whether a palisade may stand on every tile of a ring that is not water: none on a ford.
fn is_dry(sim: &Sim, at: usize, distance: i32) -> bool {
    let (mx, my) = sim.map.markets[at];
    let size = sim.map.size;
    (0..size * size).all(|tile| {
        let (x, y) = (tile % size, tile / size);
        let terrain = sim.map.terrain[tile as usize];
        let is_in_ring = (x - mx).abs().max((y - my).abs()) == distance;
        !is_in_ring || terrain == Terrain::Water || !terrain.is_wet()
    })
}

/// On the drawn land, because loading draws it again.
#[test]
fn a_match_saved_before_a_fence_goes_on_the_same() {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let houses = Houses::new(House::Sturmhut, House::Binsenfurt).expect("two houses");
    let mut sim = Sim::with_houses(land, 7, Difficulty::Hard, houses);
    after_peace(&mut sim);
    at_home(&mut sim, 2);
    for at in 0..3 {
        let mut distances = CLOSE..12;
        let distance = distances.find(|&distance| is_dry(&sim, at, distance));
        fence(&mut sim, at, distance.expect("no ring without a ford"));
    }
    sim.rights = all_for(0);
    run(&mut sim, 3 * think_ticks(Difficulty::Hard));
    let is_at_wall = |squad: &&Squad| matches!(squad.goal, Some(Foe::Wall(_)));
    assert_eq!(sim.squads.iter().filter(is_at_wall).count(), 2);
    let words = sim.save();
    let mut other = Sim::load(&words).expect("loads");
    assert_eq!(other.save(), words);
    for _ in 0..2500 {
        run(&mut sim, 1);
        run(&mut other, 1);
        assert_eq!(other.checksums(), sim.checksums(), "{}", sim.tick);
    }
    assert!(!sim.walls.rubble.is_empty());
}
