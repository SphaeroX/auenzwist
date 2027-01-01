//! Encirclement: squads on all four sides of a castle keep goods out of it.
//! `docs/research/Task_18-research.md`, section 5.3, K5b.

#[path = "common/town_with_research.rs"]
mod common;

use auenzwist_sim::blockade::Blockade;
use auenzwist_sim::data::{EventKind, Kind, Reason, SECOND, Troop, WOOD, Ware, command};
use auenzwist_sim::map::Terrain;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use auenzwist_sim::{Sim, Task};
use common::{TRADE, coins, grant, order, problem, put, river, set, wood};

const ART: [Advance; 5] = [
    Advance::Smithcraft,
    Advance::MarchOrder,
    Advance::SpearWall,
    Advance::FieldCamp,
    Advance::Encirclement,
];
const ESCORT: [Advance; 3] = [Advance::MarketOrder, Advance::Staple, Advance::EscortRight];
/// North, east, south, west.
const SIDES: [(i32, i32); 4] = [(0, -15), (15, 0), (0, 15), (-15, 0)];
const HOLD: i32 = 5 * SECOND;

fn since(sim: &Sim, player: usize) -> i32 {
    let Blockade { since } = sim.research.as_ref().expect("research").blockade;
    since[player]
}

fn told(sim: &mut Sim) -> Vec<(EventKind, usize)> {
    let news = [EventKind::EncirclementBegins, EventKind::EncirclementEnds];
    let all = std::mem::take(&mut sim.events);
    let ours = all.iter().filter(|event| news.contains(&event.kind));
    ours.map(|event| (event.kind, event.owner)).collect()
}

/// A river land that is dry around the castle of player 0, so that squads stand anywhere.
fn land() -> Sim {
    let mut sim = river(3);
    let (x, y) = sim.castle(0).expect("castle").center().tile();
    for ty in y - 24..y + 24 {
        for tx in x - 24..x + 24 {
            if let Some(tile) = sim.map.index(tx, ty)
                && !sim.map.terrain[tile].is_wet()
            {
                sim.map.terrain[tile] = Terrain::Grass;
            }
        }
    }
    grant(&mut sim, 1, &ART);
    sim
}

/// Nobody is hurt, whatever shoots at them, and nobody lives in the towns.
fn rest(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        for man in &mut sim.soldiers {
            man.hp = man.hp.max(1000);
        }
        for player in &mut sim.players {
            player.residents = 0;
        }
        sim.tick();
        sim.events.clear();
    }
}

fn post(sim: &mut Sim, side: usize) -> i32 {
    let castle = sim.castle(0).expect("castle").center();
    let (x, y) = SIDES[side];
    let at = Point::new(castle.x + x * UNIT, castle.y + y * UNIT);
    let id = sim.spawn_squad(1, Troop::Spearman, at);
    assert_eq!(order(sim, 1, command::HOLD, [id, 1, 0, 0]), Reason::Ok);
    id
}

fn surround(sim: &mut Sim) -> [i32; 4] {
    let squads = [0, 1, 2, 3].map(|side| post(sim, side));
    rest(sim, HOLD + 1);
    assert!(sim.is_encircled(0), "on all four sides");
    squads
}

fn outer_store(sim: &mut Sim) -> i32 {
    let castle = sim.castle(0).expect("castle").center();
    let (x, y) = castle.tile();
    for far in 19..26 {
        for across in -far..=far {
            for (tx, ty) in [
                (x + far, y + across),
                (x - far, y + across),
                (x + across, y - far),
                (x + across, y + far),
            ] {
                let size = Kind::Storehouse.data().size;
                let middle = Point::new(tx * UNIT + size * UNIT / 2, ty * UNIT + size * UNIT / 2);
                let around =
                    (ty - 1..=ty + size).flat_map(|y| (tx - 1..=tx + size).map(move |x| (x, y)));
                let is_free = { around }.all(|(x, y)| {
                    let tile = sim.map.index(x, y);
                    tile.is_some_and(|tile| sim.map.terrain[tile] == Terrain::Grass)
                });
                if is_free && !middle.within(castle, 18 * UNIT + UNIT / 2) {
                    return sim.add_building(0, Kind::Storehouse, tx, ty, 0, true);
                }
            }
        }
    }
    panic!("no place for a store outside");
}

#[test]
fn three_quarters_are_not_enough_and_the_fourth_takes_five_seconds() {
    let mut sim = land();
    for side in 0..3 {
        post(&mut sim, side);
    }
    rest(&mut sim, 3 * HOLD);
    assert_eq!((since(&sim, 0), sim.is_encircled(0)), (0, false));
    sim.events.clear();
    post(&mut sim, 3);
    let begun = sim.tick + 1;
    for _ in 0..HOLD {
        for man in &mut sim.soldiers {
            man.hp = man.hp.max(1000);
        }
        sim.tick();
        assert!(!sim.is_encircled(0));
    }
    assert_eq!((since(&sim, 0), told(&mut sim)), (begun, vec![]));
    sim.tick();
    assert!(sim.is_encircled(0) && !sim.is_encircled(1));
    assert_eq!(told(&mut sim), [(EventKind::EncirclementBegins, 0)]);
    assert_eq!(problem(&sim), None);
}

#[test]
fn it_ends_at_once_when_a_quarter_is_free() {
    let mut sim = land();
    let squads = surround(&mut sim);
    sim.events.clear();
    // Three men hold no side.
    let mut men = 0;
    sim.soldiers.retain(|man| {
        men += i32::from(man.squad == squads[2]);
        man.squad != squads[2] || men <= 3
    });
    sim.tick();
    assert_eq!((since(&sim, 0), sim.is_encircled(0)), (0, false));
    assert_eq!(told(&mut sim), [(EventKind::EncirclementEnds, 0)]);
    sim.tick();
    assert_eq!(told(&mut sim), []);
}

#[test]
fn whoever_flees_or_stands_too_far_away_holds_no_side() {
    for change in [0, 1] {
        let mut sim = land();
        let [north, ..] = surround(&mut sim);
        let castle = sim.castle(0).expect("castle").center();
        if change == 0 {
            sim.squads
                .iter_mut()
                .find(|s| s.id == north)
                .expect("squad")
                .flees = true;
        } else {
            for man in sim.soldiers.iter_mut().filter(|man| man.squad == north) {
                man.pos = Point::new(castle.x, castle.y - 20 * UNIT);
            }
        }
        sim.tick();
        assert!(!sim.is_encircled(0), "{change}");
    }
}

#[test]
fn without_the_advance_four_squads_change_nothing() {
    let mut sim = land();
    sim.research.as_mut().expect("research").houses[1].known = 0;
    for side in 0..4 {
        post(&mut sim, side);
    }
    rest(&mut sim, 3 * HOLD);
    assert_eq!((since(&sim, 0), sim.is_encircled(0)), (0, false));
}

#[test]
fn the_castle_yields_nothing_while_it_is_surrounded() {
    let mut sim = land();
    surround(&mut sim);
    sim.players[0].goods = [10, 0, 0, 10, 0];
    for _ in 0..300 {
        for man in &mut sim.soldiers {
            man.hp = man.hp.max(1000);
        }
        for player in &mut sim.players {
            player.residents = 0;
        }
        sim.tick();
    }
    assert_eq!(sim.players[0].goods, [10, 0, 0, 10, 0]);
    assert!(sim.players[1].goods[WOOD] > 0, "the other castle yields");
}

/// Everything ever brought in, taken out or lying about.
fn carried(sim: &Sim) -> i32 {
    let bearers = sim.workers.iter().filter(|man| man.owner == 0);
    bearers.map(|man| man.load).sum()
}

fn woodcutters(sim: &mut Sim) -> i32 {
    let castle = sim.castle(0).expect("castle").center();
    let (x, y) = (castle.tile().0 + 7, castle.tile().1 + 7);
    for (dx, dy) in [(3, 0), (3, 1), (3, 2), (4, 0), (4, 1)] {
        let tile = sim.map.index(x + dx, y + dy).expect("tile");
        sim.map.terrain[tile] = Terrain::Forest;
    }
    let id = sim.add_building(0, Kind::Woodcutter, x, y, 0, true);
    while !sim
        .workers
        .iter()
        .any(|man| man.building == id && man.load > 0)
    {
        sim.tick();
        assert!(sim.tick < 1000, "nobody carries wood");
    }
    id
}

/// With everybody at home, the castle closed and nobody dying.
fn besieged(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        for man in &mut sim.soldiers {
            man.hp = man.hp.max(1000);
        }
        sim.tick();
    }
}

#[test]
fn carriers_keep_their_load_until_the_way_is_free() {
    let mut sim = land();
    woodcutters(&mut sim);
    let squads = [0, 1, 2, 3].map(|side| post(&mut sim, side));
    besieged(&mut sim, HOLD + 1);
    assert!(sim.is_encircled(0));
    let received = sim.players[0].received[WOOD];
    besieged(&mut sim, 900);
    assert_eq!(sim.players[0].received[WOOD], received, "nothing came in");
    let waiting = carried(&sim);
    assert!(waiting > 0);
    assert!(sim.workers.iter().any(|man| man.task == Task::Carrying));
    // Who is called away keeps his load as well.
    let home = sim
        .buildings
        .iter()
        .find(|b| b.owner == 0 && b.kind == Kind::Woodcutter);
    let id = home.expect("woodcutter").id;
    assert_eq!(
        order(&mut sim, 0, command::DEMOLISH, [id, 0, 0, 0]),
        Reason::Ok
    );
    let received = sim.players[0].received[WOOD];
    besieged(&mut sim, 100);
    assert_eq!(sim.players[0].received[WOOD], received);
    assert_eq!(carried(&sim), waiting);
    assert_eq!(problem(&sim), None);

    sim.soldiers.retain(|man| man.squad != squads[0]);
    sim.squads.retain(|squad| squad.id != squads[0]);
    for _ in 0..200 {
        sim.players[0].goods[WOOD] = 50;
        besieged(&mut sim, 1);
    }
    assert!(!sim.is_encircled(0));
    assert_eq!(carried(&sim), 0, "all of it was brought in");
    assert!(sim.players[0].received[WOOD] >= received + waiting);
}

#[test]
fn carriers_go_to_a_store_outside_the_ring() {
    let mut sim = land();
    outer_store(&mut sim);
    woodcutters(&mut sim);
    for side in 0..4 {
        post(&mut sim, side);
    }
    besieged(&mut sim, HOLD + 1);
    let castle = sim.castle(0).expect("castle").center();
    let received = sim.players[0].received[WOOD];
    let mut farthest = 0;
    for _ in 0..1500 {
        besieged(&mut sim, 1);
        for man in sim.workers.iter().filter(|man| man.task == Task::Carrying) {
            farthest = farthest.max(man.pos.dist(castle));
        }
    }
    assert!(sim.is_encircled(0));
    assert!(farthest > 17 * UNIT, "{}", farthest / UNIT);
    assert!(sim.players[0].received[WOOD] > received);
}

#[test]
fn the_market_sells_nothing_to_the_surrounded_but_buys() {
    let mut sim = land();
    put(&mut sim, 0, Kind::Market);
    put(&mut sim, 1, Kind::Market);
    for player in 0..2 {
        sim.players[player].goods = [100, 0, 0, 100, 200];
    }
    surround(&mut sim);
    let stone = [Ware::Stone.id(), 1, 0, 0];
    assert_eq!(order(&mut sim, 0, command::BUY, stone), Reason::Encircled);
    assert_eq!(order(&mut sim, 1, command::BUY, stone), Reason::Ok);
    let timber = [Ware::Wood.id(), 1, 0, 0];
    assert_eq!(order(&mut sim, 0, command::SELL, timber), Reason::Ok);
}

fn landing(sim: &mut Sim) -> i32 {
    let id = put(sim, 0, Kind::Landing);
    while !sim
        .workers
        .iter()
        .any(|man| man.building == id && matches!(man.task, Task::Working(_)))
    {
        sim.tick();
        assert!(sim.tick < 1500, "nobody at the landing");
    }
    order(sim, 0, command::CARGO, [id, Ware::Wood.id(), 0, 0]);
    id
}

/// Rafts that leave in two minutes. The ferryman is never called away.
fn rafts(sim: &mut Sim) -> usize {
    let before = sim.trade.stores[0].shipped[WOOD];
    set(sim, 0, Ware::Wood, 60);
    besieged(sim, 1200);
    let shipped = sim.trade.stores[0].shipped[WOOD] - before;
    usize::try_from(shipped).expect("no less than before")
}

#[test]
fn rafts_stay_at_home_without_the_right_of_escort() {
    let rights: [(&[Advance], bool); 4] = [
        (&[], false),
        (&[Advance::MarketOrder, Advance::Staple], false),
        (&TRADE, false),
        (&ESCORT, true),
    ];
    for (known, goes) in rights {
        let mut sim = river(3);
        grant(&mut sim, 1, &ART);
        grant(&mut sim, 0, known);
        landing(&mut sim);
        for side in 0..4 {
            post(&mut sim, side);
        }
        besieged(&mut sim, HOLD + 1);
        assert!(sim.is_encircled(0));
        assert_eq!(rafts(&mut sim) > 0, goes, "{known:?}");
        assert!(sim.is_encircled(0), "until the end");
    }
}

/// The oracle of H3b holds through the ring.
#[test]
fn a_cart_pays_after_a_minute_through_the_ring() {
    let mut sim = land();
    grant(&mut sim, 0, &ESCORT);
    let id = put(&mut sim, 0, Kind::Market);
    surround(&mut sim);
    sim.players[0].goods = [20, 0, 0, 100, 0];
    order(&mut sim, 0, command::CART, [id, Ware::Wood.id(), 0, 0]);
    let carts = |sim: &Sim| {
        sim.research
            .as_ref()
            .expect("research")
            .commerce
            .carts
            .len()
    };
    while carts(&sim) == 0 {
        rest(&mut sim, 1);
        assert!(sim.tick < 1000, "no cart left");
    }
    assert_eq!((wood(&sim), coins(&sim)), (0, 0));
    rest(&mut sim, 599);
    assert_eq!(coins(&sim), 0);
    rest(&mut sim, 1);
    assert_eq!(coins(&sim), 16);
    assert!(sim.is_encircled(0));
}

#[test]
fn a_save_in_the_middle_goes_on_the_same() {
    for ticks in [HOLD / 2, HOLD + 40] {
        let mut sim = land();
        woodcutters(&mut sim);
        for side in 0..4 {
            post(&mut sim, side);
        }
        besieged(&mut sim, ticks);
        assert!(since(&sim, 0) > 0);
        // The land of a save is the one of its seed.
        sim.map = river(3).map;
        let Ok(mut other) = Sim::load(&sim.save()) else {
            panic!("{:?}", problem(&sim));
        };
        assert_eq!(other.save(), sim.save());
        assert_eq!(other.is_encircled(0), sim.is_encircled(0));
        assert_eq!(since(&other, 0), since(&sim, 0));
        other.tick();
    }
}

#[test]
fn a_ring_without_the_advance_or_from_the_future_is_refused() {
    let mut sim = river(3);
    let change = |sim: &mut Sim, player: usize, since: i32| {
        sim.research.as_mut().expect("research").blockade.since[player] = since;
    };
    rest(&mut sim, 20);
    change(&mut sim, 0, 5);
    assert!(problem(&sim).is_some(), "without the advance");
    grant(&mut sim, 1, &ART);
    assert_eq!(problem(&sim), None);
    for bad in [-1, 21] {
        change(&mut sim, 0, bad);
        assert!(problem(&sim).is_some(), "{bad}");
    }
    change(&mut sim, 0, 0);
    change(&mut sim, 1, 5);
    assert!(problem(&sim).is_some(), "the other house knows nothing");
}
