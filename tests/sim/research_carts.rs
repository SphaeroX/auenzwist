//! Right of escort: carts take goods over land to the nearest market of the land.
//! `docs/research/Task_18-research.md`, section 5.1, H3b.

#[path = "common/town_with_research.rs"]
mod common;

use auenzwist_sim::commerce::{Cart, Commerce};
use auenzwist_sim::data::{Kind, Reason, SECOND, Ware, command};
use auenzwist_sim::houses::Lineup;
use auenzwist_sim::map::Land;
use auenzwist_sim::math::Point;
use auenzwist_sim::research::Advance;
use auenzwist_sim::{SaveProblem, Sim};
use common::{coins, grant, order, problem, put, river, set, still, wood};

const ESCORT: [Advance; 3] = [Advance::MarketOrder, Advance::Staple, Advance::EscortRight];
const LOADING: i32 = 150;
const JOURNEY: i32 = 600;
const PAUSE: i32 = 1200;

fn market() -> (Sim, i32) {
    let mut sim = river(3);
    grant(&mut sim, 0, &ESCORT);
    let id = put(&mut sim, 0, Kind::Market);
    sim.players[0].goods = [0, 0, 0, 100, 0];
    (sim, id)
}

fn cart(sim: &mut Sim, id: i32, ware: i32, reserve: i32) -> Reason {
    order(sim, 0, command::CART, [id, ware, reserve, 0])
}

fn commerce(sim: &Sim) -> &Commerce {
    &sim.research.as_ref().expect("research").commerce
}

fn under_way(sim: &Sim) -> &[Cart] {
    &commerce(sim).carts
}

/// Until the next cart leaves.
fn departure(sim: &mut Sim, limit: i32) -> i32 {
    let start = sim.tick;
    while under_way(sim).is_empty() {
        still(sim, 1);
        assert!(sim.tick <= start + limit, "no cart left");
    }
    sim.tick
}

#[test]
fn twenty_pieces_of_wood_bring_sixteen_coins_after_a_minute() {
    let (mut sim, id) = market();
    set(&mut sim, 0, Ware::Wood, 50);
    assert_eq!(cart(&mut sim, id, Ware::Wood.id(), 10), Reason::Ok);
    still(&mut sim, LOADING - 1);
    assert!(under_way(&sim).is_empty(), "a mere try costs nothing");
    let left = departure(&mut sim, SECOND + 1);
    assert_eq!((wood(&sim), coins(&sim)), (30, 0));
    assert_eq!(sim.trade.stores[0].shipped[0], 20);
    still(&mut sim, JOURNEY - 1);
    assert_eq!((coins(&sim), under_way(&sim).len()), (0, 1));
    still(&mut sim, 1);
    assert_eq!((coins(&sim), under_way(&sim).len()), (16, 0));
    // The next one goes two minutes after the first.
    assert_eq!(departure(&mut sim, PAUSE), left + PAUSE);
    assert_eq!(wood(&sim), 10);
    still(&mut sim, 2 * PAUSE);
    assert_eq!((wood(&sim), coins(&sim)), (10, 32), "the rest stays");
}

#[test]
fn a_cart_moves_a_tile_a_second_and_waits_at_the_market() {
    let (mut sim, id) = market();
    set(&mut sim, 0, Ware::Wood, 20);
    cart(&mut sim, id, Ware::Wood.id(), 0);
    departure(&mut sim, 200);
    let path = under_way(&sim)[0].path.clone();
    let size = sim.map.size;
    let place = |tile: u32| (tile as i32 % size, tile as i32 / size);
    for pair in path.windows(2) {
        let ((ax, ay), (bx, by)) = (place(pair[0]), place(pair[1]));
        assert_eq!((ax - bx).abs().max((ay - by).abs()), 1);
    }
    let plot = sim.building(id).expect("market").clone();
    let (x, y) = place(path[0]);
    let reach = plot.kind.data().size;
    assert!((plot.x - 1..=plot.x + reach).contains(&x));
    assert!((plot.y - 1..=plot.y + reach).contains(&y));
    let (x, y) = place(*path.last().expect("goal"));
    let is_there = |&(mx, my): &(i32, i32)| (mx - x).abs() <= 1 && (my - y).abs() <= 1;
    assert!(path.len() > 60 || sim.map.markets.iter().any(is_there));
    assert!(path.len() <= 61);
}

/// The market of a large land lies far away. The coins come as fast as ever.
#[test]
fn a_far_market_pays_on_the_way() {
    let land = Land::new(256, 2).expect("large land");
    let mut sim = Sim::with_research(land, 3, Lineup::default());
    grant(&mut sim, 0, &ESCORT);
    let id = put(&mut sim, 0, Kind::Market);
    // Only the farthest one is left.
    let home = sim.castle(0).expect("castle").center();
    let far = |&(x, y): &(i32, i32)| Point::tile_center(x, y).dist2(home);
    let goal = sim.map.markets.iter().copied().max_by_key(far);
    sim.map.markets = goal.into_iter().collect();
    sim.players[0].goods = [20, 0, 0, 100, 0];
    cart(&mut sim, id, Ware::Wood.id(), 0);
    departure(&mut sim, 200);
    assert_eq!(under_way(&sim)[0].path.len(), 61);
    still(&mut sim, JOURNEY);
    assert_eq!((coins(&sim), under_way(&sim).len()), (16, 0));
}

#[test]
fn without_a_way_the_goods_stay_in_the_store() {
    let (mut sim, id) = market();
    set(&mut sim, 0, Ware::Wood, 20);
    let markets = std::mem::take(&mut sim.map.markets);
    cart(&mut sim, id, Ware::Wood.id(), 0);
    still(&mut sim, 400);
    assert_eq!((wood(&sim), under_way(&sim).len()), (20, 0));
    sim.map.markets = markets;
    departure(&mut sim, 20);
    assert_eq!(wood(&sim), 0);
}

#[test]
fn half_a_load_goes_as_well_but_no_less() {
    let (mut sim, id) = market();
    set(&mut sim, 0, Ware::Cloth, 19);
    cart(&mut sim, id, Ware::Cloth.id(), 10);
    still(&mut sim, 300);
    assert!(under_way(&sim).is_empty());
    cart(&mut sim, id, Ware::Cloth.id(), 0);
    departure(&mut sim, 20);
    assert_eq!(under_way(&sim)[0].amount, 10);
    still(&mut sim, JOURNEY);
    assert_eq!(coins(&sim), 88);
}

/// Else the pause could be skipped by choosing anew.
#[test]
fn choosing_anew_does_not_shorten_the_pause() {
    let (mut sim, id) = market();
    set(&mut sim, 0, Ware::Wood, 100);
    cart(&mut sim, id, Ware::Wood.id(), 0);
    let left = departure(&mut sim, 200);
    cart(&mut sim, id, -1, 0);
    still(&mut sim, JOURNEY + 1);
    assert!(under_way(&sim).is_empty());
    cart(&mut sim, id, Ware::Wood.id(), 0);
    assert_eq!(departure(&mut sim, PAUSE), left + PAUSE);
    // Nothing chosen and nothing to wait for: no word is left of it.
    cart(&mut sim, id, -1, 0);
    still(&mut sim, PAUSE + 1);
    assert_eq!(*commerce(&sim), Commerce::default());
}

#[test]
fn only_wares_of_an_own_finished_market_can_be_sent() {
    let (mut sim, id) = market();
    for ware in [Ware::Food.id(), Ware::Coins.id(), -2, 99] {
        assert_eq!(cart(&mut sim, id, ware, 0), Reason::UnknownTarget);
    }
    let wood = Ware::Wood.id();
    assert_eq!(cart(&mut sim, id, wood, -1), Reason::UnknownTarget);
    let castle = sim.castle(0).expect("castle").id;
    assert_eq!(cart(&mut sim, castle, wood, 0), Reason::UnknownTarget);
    let foreign = order(&mut sim, 1, command::CART, [id, wood, 0, 0]);
    assert_eq!(foreign, Reason::NotResearched);
    let (x, y) = sim.find_place(0, Kind::Market).expect("place");
    let site = sim.add_building(0, Kind::Market, x, y, 0, false);
    assert_eq!(cart(&mut sim, site, wood, 0), Reason::NotFinished);
    assert_eq!(*commerce(&sim), Commerce::default());
}

#[test]
fn a_save_on_the_way_goes_on_the_same_and_forgery_is_refused() {
    let (mut sim, id) = market();
    set(&mut sim, 0, Ware::Wood, 90);
    cart(&mut sim, id, Ware::Wood.id(), 10);
    departure(&mut sim, 200);
    still(&mut sim, 77);
    let save = sim.save();
    let mut other = Sim::load(&save).expect("sound save");
    assert_eq!(other.save(), save);
    still(&mut sim, 2 * PAUSE);
    still(&mut other, 2 * PAUSE);
    assert_eq!(other.save(), sim.save());

    type Change = fn(&mut Commerce);
    let changes: [(&str, Change); 9] = [
        ("half a lot", |all| all.carts[0].amount = 15),
        ("too much", |all| all.carts[0].amount = 30),
        ("food", |all| all.carts[0].ware = Ware::Food),
        ("paid already", |all| all.carts[0].due = 1),
        ("late", |all| all.carts[0].due += 900),
        ("endless way", |all| {
            let goal = *all.carts[0].path.last().expect("goal");
            all.carts[0].path.extend([goal; 80]);
        }),
        ("other owner", |all| all.carts[0].owner = 1),
        ("no market", |all| all.routes[0].market = 9_999),
        ("rest below zero", |all| all.routes[0].reserve = -1),
    ];
    for (what, change) in changes {
        let mut forged = Sim::load(&save).expect("sound save");
        change(&mut forged.research.as_mut().expect("research").commerce);
        assert_eq!(problem(&forged), Some(SaveProblem::Damaged), "{what}");
    }
}

#[test]
fn a_market_that_is_torn_down_sends_nothing_more() {
    let (mut sim, id) = market();
    set(&mut sim, 0, Ware::Wood, 40);
    cart(&mut sim, id, Ware::Wood.id(), 0);
    departure(&mut sim, 200);
    let gone = order(&mut sim, 0, command::DEMOLISH, [id, 0, 0, 0]);
    assert_eq!(gone, Reason::Ok);
    assert!(commerce(&sim).routes.is_empty());
    assert_eq!(problem(&sim), None);
    let before = coins(&sim);
    still(&mut sim, JOURNEY);
    assert_eq!(coins(&sim) - before, 16, "what is under way arrives");
}

/// The pause ends in the middle of a second. Every save on the way there is sound.
#[test]
fn a_cart_that_was_called_off_leaves_every_save_sound() {
    let (mut sim, id) = market();
    still(&mut sim, 3);
    assert_eq!(cart(&mut sim, id, Ware::Wood.id(), 0), Reason::Ok);
    still(&mut sim, 3);
    assert_eq!(cart(&mut sim, id, -1, 0), Reason::Ok);
    assert_eq!(commerce(&sim).routes.len(), 1, "the pause goes on");
    for _ in 0..LOADING + 2 * SECOND {
        still(&mut sim, 1);
        assert_eq!(problem(&sim), None, "tick {}", sim.tick);
    }
    assert!(commerce(&sim).routes.is_empty());
}
