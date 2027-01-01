//! What the computer studies for its house, and what it does with it. Every scene gives it what it
//! needs and watches the next steps of its thoughts. `docs/research/Task_18-research.md`, section 7.

#[path = "common/builder.rs"]
mod builder;
#[path = "common/research.rs"]
mod common;

use auenzwist_sim::data::{
    COINS, Difficulty, Formation, GateMode, Kind, MINUTE, Order, Reason, SECOND, STONE, Troop,
    WOOD, Ware, command,
};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance::{self, *};
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Foe, Sim};
use builder::{Builder, STYLES};
use common::{grant, put, running};

/// The computer.
const FOE: usize = 1;
const LEVELS: [Difficulty; 2] = [Difficulty::Medium, Difficulty::Hard];

/// Plays for the other side, without any research.
const BUILDER: Builder = Builder {
    knights: true,
    refills: true,
    peace: true,
    style: STYLES[1],
};

fn begin(house: House, difficulty: Difficulty, seed: u32) -> Sim {
    let other = if house == House::Sturmhut {
        House::Garbenau
    } else {
        House::Sturmhut
    };
    let lineup = Lineup {
        difficulty: Some(difficulty),
        rival: None,
        houses: Houses::new(other, house),
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    Sim::with_research(land, seed, lineup)
}

/// A town that lacks nothing urgent, with a market, and only coins and food in the store.
fn town(house: House, difficulty: Difficulty, coins: i32) -> Sim {
    let mut sim = begin(house, difficulty, 1_809_900);
    for kind in [
        Kind::Woodcutter,
        Kind::Woodcutter,
        Kind::Garden,
        Kind::Garden,
        Kind::Garden,
        Kind::House,
        Kind::Market,
    ] {
        put(&mut sim, FOE, kind);
    }
    sim.players[FOE].goods = [0, 0, 0, 100, coins];
    sim
}

fn knows(sim: &mut Sim, advances: &[Advance]) {
    grant(sim, FOE, &[Smithcraft]);
    grant(sim, FOE, advances);
}

fn until_it_thinks(sim: &mut Sim) {
    loop {
        // Nobody defends the other side, and its fall would end the match.
        let castle = sim.castle(0).expect("castle").id;
        let castle = sim.buildings.iter_mut().find(|b| b.id == castle);
        castle.expect("castle").hp = Kind::Castle.data().hp;
        assert_eq!(sim.winner, None);
        sim.tick();
        sim.events.clear();
        if sim.tick % 50 == 0 {
            return;
        }
    }
}

fn until(sim: &mut Sim, limit: i32, what: &str, is_there: impl Fn(&Sim) -> bool) {
    let end = sim.tick + limit;
    while !is_there(sim) {
        assert!(sim.tick < end, "never: {what}");
        sim.tick();
        sim.events.clear();
    }
}

/// Its gate as `fortify` would place it, without the ring.
fn gate(sim: &mut Sim) -> i32 {
    let (x, y) = sim.map.castles[FOE];
    let at = (x + 2, y + 11);
    sim.put_piece(FOE, at.0, at.1, WallPart::PalisadeGate);
    let piece = sim.walls.pieces.iter().find(|piece| piece.owner == FOE);
    piece.expect("gate").id
}

fn own(sim: &Sim, kind: Kind) -> impl Iterator<Item = &auenzwist_sim::Building> {
    let all = sim.buildings.iter();
    all.filter(move |building| building.owner == FOE && building.kind == kind)
}

fn middle_of(sim: &Sim, player: usize) -> Point {
    sim.castle(player).expect("castle").center()
}

/// The stock stays as it is, whatever comes in and goes out meanwhile.
fn keep(sim: &mut Sim, goods: [i32; 5]) {
    sim.players[FOE].goods = goods;
}

// ---- What it studies ----

fn studies(house: House, difficulty: Difficulty) -> Vec<Advance> {
    let mut sim = town(house, difficulty, 1000);
    put(&mut sim, FOE, Kind::Scriptorium);
    gate(&mut sim);
    let mut order = Vec::new();
    for _ in 0..30 {
        keep(&mut sim, [0, 0, 0, 100, 1000]);
        until_it_thinks(&mut sim);
        if let Some(project) = running(&sim, FOE) {
            order.push(project.advance);
            sim.research.as_mut().expect("research").houses[FOE].running = None;
            grant(&mut sim, FOE, &[project.advance]);
        }
    }
    order
}

#[test]
fn every_house_goes_its_own_way_through_research() {
    let ways: [(House, &[Advance]); 4] = [
        (
            House::Garbenau,
            &[
                Smithcraft,
                MarketOrder,
                Staple,
                EscortRight,
                Exchange,
                MarketDay,
            ],
        ),
        (
            House::Binsenfurt,
            &[
                Smithcraft,
                MarketOrder,
                Staple,
                TollRight,
                Exchange,
                HiredTroops,
            ],
        ),
        (
            House::Quendelstein,
            &[
                Smithcraft,
                MasonsLodge,
                Portcullis,
                Moat,
                MarketOrder,
                Staple,
                EscortRight,
            ],
        ),
        (
            House::Sturmhut,
            &[
                Smithcraft,
                MarchOrder,
                LanceCharge,
                FieldCamp,
                MarketOrder,
                Staple,
                TollRight,
            ],
        ),
    ];
    for (house, way) in ways {
        for difficulty in LEVELS {
            assert_eq!(studies(house, difficulty), way, "{house:?} {difficulty:?}");
        }
    }
}

/// Without a market nobody learns to trade, without a gate nobody learns to guard one.
#[test]
fn it_studies_only_what_it_can_use() {
    for (house, next) in [
        (House::Garbenau, None),
        (House::Quendelstein, None),
        (House::Sturmhut, Some(MarchOrder)),
    ] {
        let mut sim = begin(house, Difficulty::Hard, 1_809_901);
        for kind in [Kind::Woodcutter, Kind::Garden, Kind::Garden, Kind::House] {
            put(&mut sim, FOE, kind);
        }
        put(&mut sim, FOE, Kind::Scriptorium);
        knows(&mut sim, &[]);
        keep(&mut sim, [0, 0, 0, 100, 1000]);
        until_it_thinks(&mut sim);
        let running = running(&sim, FOE).map(|project| project.advance);
        assert_eq!(running, next, "{house:?}");
    }
}

/// The lords of the river own no market by themselves, but their way through research begins there.
/// Whoever has other steps before him waits with it.
#[test]
fn a_market_is_wanted_as_soon_as_trade_comes_next() {
    let wants_market = |sim: &mut Sim| {
        let words = sim.town_plan_words();
        let kinds = words[22..].as_chunks::<4>().0;
        kinds.iter().any(|need| need[0] == Kind::Market.id())
    };
    for (house, before, last) in [
        (House::Binsenfurt, vec![], Smithcraft),
        (House::Garbenau, vec![], Smithcraft),
        (
            House::Sturmhut,
            vec![Smithcraft, MarchOrder, LanceCharge],
            FieldCamp,
        ),
        (
            House::Quendelstein,
            vec![Smithcraft, MasonsLodge, Portcullis],
            Moat,
        ),
    ] {
        for difficulty in LEVELS {
            let mut sim = begin(house, difficulty, 1_809_901);
            grant(&mut sim, FOE, &before);
            assert!(!wants_market(&mut sim), "{house:?} {difficulty:?}");
            grant(&mut sim, FOE, &[last]);
            assert!(wants_market(&mut sim), "{house:?} {difficulty:?}");
            put(&mut sim, FOE, Kind::Market);
            assert!(!wants_market(&mut sim));
        }
    }
}

// ---- Trade ----

#[test]
fn market_order_sells_what_is_left_over() {
    let mut sim = town(House::Garbenau, Difficulty::Hard, 0);
    knows(&mut sim, &[MarketOrder]);
    until_it_thinks(&mut sim);
    let presets = sim.research.as_ref().expect("research").trade.presets[FOE];
    for ware in [Ware::Wood, Ware::Stone] {
        let preset = presets[ware as usize].expect("noted down");
        assert!(preset.is_sale);
        assert_eq!((preset.steps, preset.stock), (-5, 200));
    }
    assert_eq!(presets.iter().flatten().count(), 2);
    keep(&mut sim, [0, 260, 0, 100, 0]);
    until(&mut sim, 20 * SECOND, "six lots of stone", |sim| {
        sim.players[FOE].goods[STONE] <= 209
    });
    assert!(sim.players[FOE].goods[COINS] > 0);
}

#[test]
fn a_staple_gets_a_landing_that_ships_wood_and_stone() {
    let mut sim = town(House::Binsenfurt, Difficulty::Hard, 0);
    for kind in [
        Kind::Tavern,
        Kind::Barracks,
        Kind::Storehouse,
        Kind::IronMine,
        Kind::IronMine,
    ] {
        put(&mut sim, FOE, kind);
    }
    assert_eq!(own(&sim, Kind::Landing).count(), 0);
    knows(&mut sim, &[MarketOrder, Staple]);
    for _ in 0..40 {
        keep(&mut sim, [300, 300, 0, 300, 0]);
        until_it_thinks(&mut sim);
        let rights = &sim.research.as_ref().expect("research").trade;
        if !rights.staples.is_empty() {
            break;
        }
    }
    let landing = own(&sim, Kind::Landing).next().expect("built").clone();
    assert!(landing.is_finished(), "loaded only once it stands");
    assert_eq!((landing.cargo, landing.reserve), (Some(Ware::Wood), 150));
    let staples = &sim.research.as_ref().expect("research").trade.staples;
    assert_eq!(staples.len(), 1);
    assert_eq!(
        (staples[0].second, staples[0].reserve),
        (Some(Ware::Stone), 150)
    );
    assert_eq!(own(&sim, Kind::Landing).count(), 1);
}

#[test]
fn the_right_of_escort_sends_carts_with_what_there_is_most_of() {
    let mut sim = town(House::Garbenau, Difficulty::Hard, 0);
    knows(&mut sim, &[MarketOrder, Staple, EscortRight]);
    let route = |sim: &Sim| {
        let commerce = &sim.research.as_ref().expect("research").commerce;
        let routes = &commerce.routes;
        assert!(routes.len() <= 1);
        routes.first().map(|route| (route.ware, route.reserve))
    };
    keep(&mut sim, [155, 190, 0, 100, 0]);
    until_it_thinks(&mut sim);
    assert_eq!(route(&sim), Some((Some(Ware::Stone), 150)));
    // It does not change its mind as long as the carts have something to load.
    keep(&mut sim, [199, 165, 0, 100, 0]);
    until_it_thinks(&mut sim);
    assert_eq!(route(&sim), Some((Some(Ware::Stone), 150)));
    keep(&mut sim, [199, 100, 0, 100, 0]);
    until_it_thinks(&mut sim);
    assert_eq!(route(&sim), Some((Some(Ware::Wood), 150)));
}

/// What it is after, as `TOWN_PLAN` names it.
fn goal(sim: &mut Sim) -> Kind {
    Kind::from_id(sim.town_plan_words()[9]).expect("something is missing")
}

#[test]
fn the_exchange_pays_only_for_the_next_building_and_leaves_sixty_coins() {
    for (spare, builds) in [(-1, false), (0, true)] {
        let mut sim = town(House::Garbenau, Difficulty::Hard, 0);
        knows(&mut sim, &[MarketOrder, Staple, EscortRight, Exchange]);
        let next = goal(&mut sim);
        let cost = next.data().cost;
        // Ten pieces of wood are missing, a lot for eight coins and two fifths more, rounded up.
        keep(&mut sim, [cost[WOOD] - 10, cost[STONE], cost[2], 100, 0]);
        assert_eq!(goal(&mut sim), next);
        sim.players[FOE].goods[COINS] = 12 + 60 + spare;
        let count = sim.buildings.len();
        // One thought of "schwer", before anything comes in.
        for _ in 0..10 {
            sim.tick();
        }
        assert_eq!(sim.buildings.len() > count, builds, "{next:?} {spare}");
        if builds {
            assert_eq!(sim.players[FOE].goods[COINS], 60);
            assert_eq!(sim.players[FOE].goods[WOOD], 0);
        }
        let rights = &sim.research.as_ref().expect("research").trade;
        assert!(!rights.exchange[FOE], "off again");
    }
}

#[test]
fn whoever_lacks_people_hires_squads() {
    // Without the exchange, which would pay for a house first.
    let advances = [MarketOrder, Staple, TollRight, HiredTroops];
    for (coins, residents, hires) in [(160, 10, true), (159, 10, false), (160, 60, false)] {
        let mut sim = town(House::Binsenfurt, Difficulty::Hard, 0);
        put(&mut sim, FOE, Kind::Barracks);
        knows(&mut sim, &advances);
        // By now it should have two squads.
        sim.tick = 6 * MINUTE + 1;
        sim.players[FOE].residents = residents;
        keep(&mut sim, [0, 0, 0, 200, coins]);
        for _ in 0..10 {
            sim.tick();
        }
        let squads = sim.squads.iter().filter(|squad| squad.owner == FOE).count();
        assert_eq!(squads == 1, hires, "{coins} {residents}: {squads}");
    }
}

#[test]
fn a_market_day_waits_for_a_full_store_and_sells_it() {
    let mut sim = town(House::Garbenau, Difficulty::Hard, 0);
    put(&mut sim, FOE, Kind::Storehouse);
    knows(
        &mut sim,
        &[MarketOrder, Staple, EscortRight, Exchange, MarketDay],
    );
    let day = |sim: &Sim| sim.research.as_ref().expect("research").commerce.days[FOE];
    keep(&mut sim, [249, 400, 0, 200, 100]);
    for _ in 0..10 {
        sim.tick();
    }
    assert_eq!(day(&sim), 0, "one of both is not enough");
    // Meanwhile nothing below the stock for the day is sold.
    assert!(sim.players[FOE].goods[STONE] >= 250);
    keep(&mut sim, [260, 260, 0, 200, 100]);
    for _ in 0..10 {
        sim.tick();
    }
    assert!(day(&sim) > sim.tick, "called");
    until(&mut sim, MINUTE, "both sold", |sim| {
        let goods = sim.players[FOE].goods;
        goods[WOOD] < 165 && goods[STONE] < 165
    });
    assert!(day(&sim) > sim.tick, "on the same day");
    assert!(sim.players[FOE].goods[COINS] > 150);
}

// ---- Fortress ----

fn stand(sim: &mut Sim, owner: usize, kind: Troop, (x, y): (i32, i32)) -> i32 {
    sim.spawn_squad(owner, kind, Point::tile_center(x, y))
}

fn piece(sim: &Sim, id: i32) -> &auenzwist_sim::walls::Piece {
    let mut pieces = sim.walls.pieces.iter();
    pieces.find(|piece| piece.id == id).expect("piece")
}

#[test]
fn its_portcullis_falls_on_whoever_stands_in_the_gate_and_rises_again() {
    let mut sim = town(House::Quendelstein, Difficulty::Hard, 0);
    let id = gate(&mut sim);
    knows(&mut sim, &[MasonsLodge, Portcullis]);
    let (x, y) = sim.map.castles[FOE];
    let open = sim.command(1, command::SET_GATE, id, GateMode::Open.id(), 0, 0);
    assert_eq!(open, Reason::Ok);
    let rests = |sim: &Sim| {
        let research = sim.research.as_ref().expect("research");
        research.strongholds.rests.len()
    };
    until_it_thinks(&mut sim);
    assert_eq!(rests(&sim), 0, "nobody is there");
    // It thinks in the second step from there on, before they have gone anywhere.
    while sim.tick % 10 != 8 {
        sim.tick();
    }
    let foe = stand(&mut sim, 0, Troop::Spearman, (x + 2, y + 11));
    sim.tick();
    sim.tick();
    assert_eq!(rests(&sim), 1);
    assert_eq!(piece(&sim, id).mode, GateMode::Shut);
    sim.soldiers.retain(|man| man.squad != foe);
    sim.squads.retain(|squad| squad.id != foe);
    until(&mut sim, 30 * SECOND, "open for its people", |sim| {
        piece(sim, id).mode == GateMode::Automatic
    });
}

/// The display lets it fall as well. Nothing is added as long as no hostile gate rests.
#[test]
fn the_player_sees_its_portcullis_fall() {
    let mut sim = town(House::Quendelstein, Difficulty::Hard, 0);
    let id = gate(&mut sim);
    knows(&mut sim, &[MasonsLodge, Portcullis]);
    let words = sim.stronghold_words();
    assert_eq!(words[4..], [0, 0, 0]);
    let done = sim.command(1, command::DROP_GATE, id, 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    let rest = sim.research.as_ref().expect("research").strongholds.rests[0].until - sim.tick;
    assert!(rest > 0);
    assert_eq!(sim.stronghold_words()[4..], [0, 0, 0, 1, id, rest]);
}

/// Level grass, so that the whole ring fits.
fn fortress(wood: i32) -> Sim {
    let mut sim = town(House::Quendelstein, Difficulty::Hard, 0);
    knows(&mut sim, &[MasonsLodge, Portcullis, Moat]);
    for kind in [Kind::Barracks, Kind::Tavern] {
        put(&mut sim, FOE, kind);
    }
    let castle = sim.castle(FOE).expect("castle").center();
    for _ in 0..3 {
        sim.spawn_squad(FOE, Troop::Spearman, castle);
    }
    keep(&mut sim, [wood, 0, 0, 300, 0]);
    sim
}

#[test]
fn a_moat_comes_before_its_ring_once_that_stands() {
    let mut sim = fortress(400);
    let moats = |sim: &Sim| {
        let research = sim.research.as_ref().expect("research");
        research.strongholds.moats.clone()
    };
    let mut ring_at = None;
    while sim.tick < 12 * MINUTE {
        keep(&mut sim, [400, 0, 0, 300, 0]);
        until_it_thinks(&mut sim);
        let is_open = sim.walls.pieces.iter().any(|piece| !piece.is_up);
        if !moats(&sim).is_empty() && ring_at.is_none() {
            assert!(!is_open, "the ring is not finished");
            ring_at = Some(sim.tick);
        }
    }
    let dug: Vec<u32> = moats(&sim)
        .into_iter()
        .flat_map(|moat| moat.tiles)
        .collect();
    assert!(dug.len() >= 20, "{} tiles", dug.len());
    // All of them lie right before a piece of the ring and none before the gate.
    let size = sim.map.size;
    let place = |tile: u32| (tile as i32 % size, tile as i32 / size);
    for &tile in &dug {
        let (x, y) = place(tile);
        let mut near = sim.walls.pieces.iter().filter(|piece| piece.owner == FOE);
        assert!(near.any(|piece| {
            let (px, py) = place(piece.tile);
            (px - x).abs().max((py - y).abs()) <= 2
        }));
    }
    // Its people still get out: whoever goes for the other castle has a way.
    let castle = sim.castle(FOE).expect("castle").center();
    let scout = sim.spawn_squad(FOE, Troop::Spearman, castle);
    let goal = middle_of(&sim, 0);
    assert_eq!(
        sim.command(1, command::MOVE, scout, goal.x, goal.y, 0),
        Reason::Ok
    );
    let target = sim.squad(scout).expect("scout").target;
    assert!(target.within(goal, 12 * UNIT), "shut in by its own moat");
}

#[test]
fn a_moat_leaves_sixty_wood_for_the_town() {
    let mut sim = fortress(400);
    while sim.tick < 8 * MINUTE {
        keep(&mut sim, [400, 0, 0, 300, 0]);
        // Without coins for the moat the ring stands first.
        sim.research
            .as_mut()
            .expect("research")
            .strongholds
            .moats
            .clear();
        until_it_thinks(&mut sim);
    }
    sim.research
        .as_mut()
        .expect("research")
        .strongholds
        .moats
        .clear();
    for _ in 0..20 {
        keep(&mut sim, [63, 0, 0, 300, 0]);
        until_it_thinks(&mut sim);
    }
    let research = sim.research.as_ref().expect("research");
    assert!(research.strongholds.moats.is_empty());
}

// ---- War ----

#[test]
fn sturmhut_puts_every_fourth_squad_on_horses() {
    let mut sim = town(House::Sturmhut, Difficulty::Hard, 0);
    put(&mut sim, FOE, Kind::Barracks);
    knows(&mut sim, &[MarchOrder, LanceCharge]);
    for _ in 0..2 * 60 {
        keep(&mut sim, [500, 500, 300, 500, 300]);
        until_it_thinks(&mut sim);
    }
    for kind in [Kind::Smithy, Kind::GrainField] {
        assert!(own(&sim, kind).count() >= 1, "{kind:?} for the horses");
    }
    sim.players[FOE].residents = 90;
    let mut kinds = std::collections::BTreeMap::new();
    for _ in 0..4 * 60 {
        keep(&mut sim, [500, 500, 300, 500, 300]);
        sim.players[FOE].residents = sim.players[FOE].residents.max(90);
        until_it_thinks(&mut sim);
        let squads = sim.squads.iter().filter(|squad| squad.owner == FOE);
        kinds.extend(squads.map(|squad| (squad.id, squad.kind)));
    }
    let riders = kinds
        .values()
        .filter(|kind| **kind == Troop::MountedKnight)
        .count();
    println!("{riders} of {}", kinds.len());
    assert!(riders >= 1 && riders * 2 <= kinds.len());
}

#[test]
fn its_riders_charge_at_archers_in_a_wedge() {
    for is_known in [true, false] {
        let mut sim = town(House::Sturmhut, Difficulty::Hard, 0);
        if is_known {
            knows(&mut sim, &[MarchOrder, LanceCharge]);
        }
        let (x, y) = sim.map.castles[FOE];
        // Alone they would wait under the arrows of the castle.
        for dx in [-3, 2, 7] {
            stand(&mut sim, FOE, Troop::FootKnight, (x + dx, y + 8));
        }
        let riders = stand(&mut sim, FOE, Troop::MountedKnight, (x + 2, y + 9));
        // Spearmen stand in front, where an ordinary attack would stop.
        stand(&mut sim, 0, Troop::Spearman, (x + 2, y + 15));
        let archers = stand(&mut sim, 0, Troop::Archer, (x + 2, y + 18));
        for _ in 0..20 {
            sim.tick();
        }
        let squad = sim.squad(riders).expect("riders");
        if is_known {
            assert_eq!(squad.goal, Some(Foe::Squad(archers)));
            assert_eq!(
                (squad.order, squad.formation),
                (Order::Attack, Formation::Wedge)
            );
        } else {
            assert_ne!(squad.goal, Some(Foe::Squad(archers)));
        }
    }
}

/// An army of three squads that is on its way to its meeting place.
fn campaign(advances: &[Advance]) -> Sim {
    let mut sim = town(House::Sturmhut, Difficulty::Hard, 0);
    knows(&mut sim, advances);
    let castle = sim.castle(FOE).expect("castle").center();
    for _ in 0..4 {
        sim.spawn_squad(FOE, Troop::Spearman, castle);
    }
    sim.opponent.as_mut().expect("computer").feud = Some(sim.tick + 5);
    sim
}

#[test]
fn an_army_pitches_a_camp_where_it_gathers_and_waits_for_it() {
    let mut sim = campaign(&[MarchOrder, LanceCharge, FieldCamp]);
    let camp = |sim: &Sim| own(sim, Kind::Camp).next().cloned();
    let goal = middle_of(&sim, 0);
    while camp(&sim).is_none() {
        keep(&mut sim, [100, 0, 0, 300, 0]);
        until_it_thinks(&mut sim);
        assert!(sim.tick < 6 * MINUTE, "never pitched");
    }
    let place = camp(&sim).expect("camp").center();
    assert!(!place.within(goal, 18 * UNIT) && place.within(goal, 40 * UNIT));
    until(&mut sim, MINUTE, "finished", |sim| {
        camp(sim).expect("camp").is_finished()
    });
    let castle = Foe::Building(sim.castle(0).expect("castle").id);
    until(&mut sim, MINUTE, "the attack", |sim| {
        let mut squads = sim.squads.iter().filter(|squad| squad.owner == FOE);
        squads.any(|squad| squad.order == Order::Attack || squad.goal == Some(castle))
    });
}

/// The camp heals, but whoever is well again there comes home instead of staying for ever.
#[test]
fn whoever_rested_in_the_camp_comes_home() {
    let mut sim = campaign(&[MarchOrder, LanceCharge, FieldCamp]);
    sim.opponent.as_mut().expect("computer").feud = None;
    let (home, goal) = (middle_of(&sim, FOE), middle_of(&sim, 0));
    let squad = sim
        .squads
        .iter()
        .find(|s| s.owner == FOE)
        .expect("squad")
        .id;
    let middle = home.towards(goal, home.dist(goal) / 2);
    let to = sim.command(1, command::MOVE, squad, middle.x, middle.y, 0);
    assert_eq!(to, Reason::Ok);
    until(&mut sim, 3 * MINUTE, "on the way", |sim| {
        !sim.squad(squad)
            .expect("squad")
            .anchor
            .within(home, 25 * UNIT)
    });
    let anchor = sim.squad(squad).expect("squad").anchor;
    sim.add_building(
        FOE,
        Kind::Camp,
        anchor.tile().0 + 1,
        anchor.tile().1 + 1,
        0,
        true,
    );
    until(&mut sim, 4 * MINUTE, "home", |sim| {
        sim.squad(squad)
            .expect("squad")
            .anchor
            .within(home, 11 * UNIT)
    });
}

// ---- Whole matches ----

/// Everything it does follows from the match alone, so a save or a proof goes on the same.
#[test]
fn all_of_it_goes_on_the_same_after_loading_and_proving() {
    for (house, seed) in [
        (House::Garbenau, 1_809_910),
        (House::Binsenfurt, 1_809_911),
        (House::Quendelstein, 1_809_912),
        (House::Sturmhut, 1_809_913),
    ] {
        let mut sim = begin(house, Difficulty::Hard, seed);
        let play = |sim: &mut Sim| {
            BUILDER.think(sim);
            sim.tick();
            sim.events.clear();
        };
        let mut saves = Vec::new();
        while sim.tick < 30 * MINUTE && sim.winner.is_none() {
            play(&mut sim);
            if sim.tick % (4 * MINUTE) == 7 {
                saves.push(sim.save());
            }
        }
        let last = sim.save();
        let known = sim.research.as_ref().expect("research").houses[FOE].known;
        println!(
            "{house:?}: {} steps, knows {}",
            sim.tick,
            known.count_ones()
        );
        for save in saves {
            let mut other = Sim::load(&save).expect("sound");
            while other.tick < sim.tick {
                play(&mut other);
            }
            assert_eq!(other.save(), last, "{house:?}");
        }
        assert_eq!(Sim::prove(&last).expect("proof").save(), last);
    }
}

/// The same bans as in `town.rs` and `storm.rs`: it opens only its own books, sees of the other
/// side what the map shows, and changes the match only by commands.
#[test]
fn the_files_for_research_keep_to_the_same_bans() {
    let own = ["me", "self.player", "self.player()", "player"];
    for file in ["practice.rs", "scholar.rs"] {
        let path = format!("{}/src/{file}", env!("CARGO_MANIFEST_DIR"));
        let code = std::fs::read_to_string(path).expect("source");
        for mark in [
            "players[",
            ".stock(",
            ".recruits(",
            ".can_pay(",
            ".finished(",
            ".own_gates(",
        ] {
            for (at, _) in code.match_indices(mark) {
                let rest = &code[at + mark.len()..];
                let end = rest.find([',', ']', ')']).expect("operand");
                let whose = rest[..end].trim().trim_end_matches('(');
                assert!(own.contains(&whose), "{file}: {mark}{whose}");
            }
        }
        for forbidden in [
            "rng",
            ".buildings",
            ".walls.",
            ".research.as_mut",
            ".houses[",
            "add_building",
            "spawn_squad",
            ".pay(",
            ".earn(",
            ".execute(",
            "iter_mut",
            "1 - self.player()].",
        ] {
            assert!(!code.contains(forbidden), "{file}: {forbidden}");
        }
        for line in code.lines().map(str::trim) {
            let is_write = line.starts_with("sim.") && line.contains(" = ");
            assert!(!is_write, "{file}: {line}");
        }
    }
}

/// How often the houses know and use the steps, in matches of two computers.
/// `cargo test --release --test research_practice -- --ignored --nocapture uses_report`, the lands
/// with `RESEARCH_SEEDS=1809000-1809004`.
#[test]
#[ignore = "long report"]
fn uses_report() {
    let range = std::env::var("RESEARCH_SEEDS").unwrap_or_else(|_| "1809000-1809004".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse::<u32>().expect("from")..to.parse().expect("to");
    let pairs = [
        (House::Garbenau, House::Binsenfurt),
        (House::Quendelstein, House::Sturmhut),
        (House::Binsenfurt, House::Quendelstein),
        (House::Sturmhut, House::Garbenau),
    ];
    for level in LEVELS {
        let mut sums = std::collections::BTreeMap::<String, [i32; 4]>::new();
        for seed in seeds.clone() {
            for (one, other) in pairs {
                let houses = Houses::new(one, other).expect("two houses");
                let lineup = Lineup {
                    difficulty: Some(level),
                    rival: Some(level),
                    houses: Some(houses),
                };
                let land = Land::new(Land::SMALL, 2).expect("possible land");
                let mut sim = Sim::with_research(land, seed, lineup);
                let mut uses = std::collections::BTreeSet::<(usize, String, i32)>::new();
                while sim.winner.is_none() {
                    sim.tick();
                    sim.events.clear();
                    let research = sim.research.as_ref().expect("research");
                    let mut add = |player: usize, what: &str, id: i32| {
                        uses.insert((player, what.into(), id));
                    };
                    for building in &sim.buildings {
                        match building.kind {
                            Kind::Landing => add(building.owner, "landing", building.id),
                            Kind::Camp if building.is_finished() => {
                                add(building.owner, "camp", building.id);
                            }
                            _ => {}
                        }
                    }
                    for player in 0..2 {
                        for &advance in Advance::ALL {
                            if research.houses[player].knows(advance) {
                                add(player, &format!("knows {advance:?}"), 0);
                            }
                        }
                        if research.commerce.days[player] > sim.tick {
                            add(player, "market day", research.commerce.days[player]);
                        }
                    }
                    for cart in &research.commerce.carts {
                        add(cart.owner, "cart", cart.id);
                    }
                    for &(barracks, until) in &research.commerce.rests {
                        let own = sim.buildings.iter().find(|b| b.id == barracks);
                        if let Some(own) = own {
                            add(own.owner, "hired", until);
                        }
                    }
                    for rest in &research.strongholds.rests {
                        let gate = sim.walls.pieces.iter().find(|p| p.id == rest.piece);
                        if let Some(gate) = gate {
                            add(gate.owner, "gate fell", rest.until);
                        }
                    }
                    for moat in &research.strongholds.moats {
                        for &tile in &moat.tiles {
                            add(moat.owner, "moat", tile as i32);
                        }
                    }
                    for squad in &sim.squads {
                        if squad.kind == Troop::MountedKnight {
                            add(squad.owner, "riders", squad.id);
                        }
                    }
                    for charge in research.craft.charges.iter().filter(|c| c.until > 0) {
                        let squad = sim.squad(charge.squad).expect("riders");
                        add(squad.owner, "charge", charge.until);
                    }
                }
                for (player, what, _) in uses {
                    sums.entry(what).or_default()[houses.of(player) as usize] += 1;
                }
            }
        }
        println!(
            "{level:?}, {} matches for each house: {:?}",
            2 * seeds.len(),
            House::ALL
        );
        for (what, counts) in sums {
            println!("  {what}: {counts:?}");
        }
    }
}

/// A portcullis of the computer that has just fallen, in a fence near its castle. Whoever stood
/// below it walks away.
fn scene() -> (Sim, (i32, i32)) {
    let mut sim = town(House::Quendelstein, Difficulty::Hard, 0);
    let id = gate(&mut sim);
    knows(&mut sim, &[MasonsLodge, Portcullis]);
    let size = sim.map.size;
    let tile = piece(&sim, id).tile.cast_signed();
    let (x, y) = (tile % size, tile / size);
    for dx in [-2, -1, 1, 2] {
        sim.put_piece(FOE, x + dx, y, WallPart::Palisade);
    }
    let done = sim.command(1, command::DROP_GATE, id, 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    let squad = stand(&mut sim, 0, Troop::Spearman, (x, y + 2));
    let to = Point::tile_center(x, y + 22);
    let done = sim.command(0, command::MOVE, squad, to.x, to.y, 0);
    assert_eq!(done, Reason::Ok);
    (sim, (x, y))
}

/// `tests/e2e/research-foe-gate.spec.ts` waits for both.
#[test]
fn the_gate_of_the_page_rests_and_opens_again() {
    let (sim, _) = scene();
    let mut sim = Sim::load(&sim.save()).expect("sound save");
    let is_shut = |sim: &Sim| sim.walls.pieces.iter().any(|p| p.mode == GateMode::Shut);
    for _ in 0..8 * SECOND {
        sim.tick();
        assert!(is_shut(&sim), "too soon at {}", sim.tick);
    }
    until(&mut sim, 25 * SECOND, "open again", |sim| !is_shut(sim));
}

/// `cargo test --test research_practice -- --ignored --nocapture print_scenes`
#[test]
#[ignore = "prints a save"]
fn print_scenes() {
    let (sim, (x, y)) = scene();
    println!(
        "gates [{{\"save\":{:?},\"gate\":[{x},{y}],\"size\":{}}}]",
        sim.save(),
        sim.map.size
    );
}

// ---- Values from the balance, section 11 ----

/// What it trains with all goods it can want, in this order. Whoever stands in the field is taken
/// away every minute, so that it always lacks squads.
fn trained(house: House, difficulty: Difficulty, advances: &[Advance], minutes: i32) -> Vec<Troop> {
    let mut sim = town(house, difficulty, 0);
    for kind in [
        Kind::Barracks,
        Kind::IronMine,
        Kind::Smithy,
        Kind::GrainField,
    ] {
        if kind == Kind::Smithy {
            knows(&mut sim, advances);
        }
        put(&mut sim, FOE, kind);
    }
    // Nothing beyond what it is given.
    sim.trials[FOE] = Some(&[]);
    let mut kinds = std::collections::BTreeMap::new();
    let end = sim.tick + minutes * MINUTE;
    while sim.tick < end {
        keep(&mut sim, [500, 500, 300, 500, 300]);
        sim.players[FOE].residents = 90;
        until_it_thinks(&mut sim);
        let squads = sim.squads.iter().filter(|squad| squad.owner == FOE);
        kinds.extend(squads.map(|squad| (squad.id, squad.kind)));
        if sim.tick % MINUTE == 0 {
            sim.squads.clear();
            sim.soldiers.clear();
        }
    }
    kinds.into_values().collect()
}

fn count_of(kind: Troop, kinds: &[Troop]) -> usize {
    kinds.iter().filter(|&&other| other == kind).count()
}

/// With every fourth squad on horses the way of war won 68 % of all matches.
#[test]
fn only_every_eighth_squad_rides() {
    let advances = [MarchOrder, LanceCharge];
    let kinds = trained(House::Sturmhut, Difficulty::Hard, &advances, 30);
    let rides = kinds.iter().enumerate();
    let rides = rides.filter(|(_, kind)| **kind == Troop::MountedKnight);
    let turns: Vec<usize> = rides.map(|(at, _)| at).collect();
    println!("riders are {turns:?} of {}", kinds.len());
    assert!(turns.len() >= 2, "{kinds:?}");
    // Now and then it answers the other army out of turn, but here there is none.
    assert!(turns.windows(2).all(|two| two[1] - two[0] == 8));
}

/// Carts bring more coins than a medium town can use otherwise.
#[test]
fn who_sends_carts_sends_one_more_squad_of_knights_on_medium() {
    let escort = [MarketOrder, Staple, EscortRight];
    let knights = |house, level, advances: &[Advance]| {
        let kinds = trained(house, level, advances, 20);
        let share = count_of(Troop::FootKnight, &kinds) * 100 / kinds.len();
        println!("{house:?} {level:?}: {share} % of {}", kinds.len());
        share
    };
    for house in [House::Garbenau, House::Quendelstein] {
        let [without, with] =
            [&escort[..2], &escort].map(|advances| knights(house, Difficulty::Medium, advances));
        assert!(with >= without + 15, "{house:?}: {without} -> {with}");
    }
    let [without, with] = [&escort[..2], &escort]
        .map(|advances| knights(House::Garbenau, Difficulty::Hard, advances));
    assert_eq!(without, with, "a hard one has other ways to answer");
}

/// Mercenaries whenever somebody was missing won nine of ten matches. Now they save whoever has
/// next to nobody left, one squad at a time.
#[test]
fn mercenaries_come_only_when_hardly_anybody_is_left() {
    for (own, hired, hires) in [(0, 0, true), (1, 0, true), (2, 0, false), (0, 1, false)] {
        let mut sim = town(House::Binsenfurt, Difficulty::Hard, 0);
        let barracks = put(&mut sim, FOE, Kind::Barracks);
        knows(&mut sim, &[MarketOrder, Staple, TollRight, HiredTroops]);
        let (x, y) = sim.map.castles[FOE];
        for at in 0..own {
            stand(&mut sim, FOE, Troop::Spearman, (x + 5 * at, y + 9));
        }
        if hired > 0 {
            sim.players[FOE].goods[COINS] = 120;
            let troop = Troop::Spearman.id();
            let done = sim.command(1, command::HIRE, barracks, troop, 0, 0);
            assert_eq!(done, Reason::Ok);
        }
        // By now it should have five squads, and the barracks rest no more.
        sim.tick = 13 * MINUTE;
        sim.players[FOE].residents = 10 + 12 * own;
        keep(&mut sim, [0, 0, 0, 200, 400]);
        let before = sim.squads.len();
        for _ in 0..10 {
            sim.tick();
        }
        let has_hired = sim.squads.len() > before;
        assert_eq!(has_hired, hires, "{own} own, {hired} hired");
    }
}
