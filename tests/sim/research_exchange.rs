//! The exchange: coins for the wood and stone that a building lacks. `docs/research/
//! Task_18-research.md`, section 5.1, H4. A piece of wood costs 1.12 coins and one of stone 1.82,
//! rounded up once for each ware.

#[path = "common/town_with_research.rs"]
mod common;

use auenzwist_sim::data::{Goods, Kind, LineKind, Reason, STONE, Troop, WOOD, command};
use auenzwist_sim::trade_rights::Share;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{SaveProblem, Sim, pack_tile};
use common::{TRADE, coins, grant, order, problem, put, river, still, stone, wood};

/// One after the other in the order of the ids: 24 tiles of wall.
const WALL: i32 = 24;

fn exchange(sim: &mut Sim, player: usize, is_on: i32) -> Reason {
    order(sim, player, command::EXCHANGE, [is_on, 0, 0, 0])
}

fn town(goods: Goods) -> Sim {
    let mut sim = river(3);
    grant(&mut sim, 0, &TRADE);
    assert_eq!(exchange(&mut sim, 0, 1), Reason::Ok);
    sim.players[0].goods = goods;
    sim
}

/// Ends of a straight line with so many new tiles.
fn line(sim: &mut Sim, kind: LineKind, length: i32) -> (i32, i32) {
    let goods = std::mem::replace(&mut sim.players[0].goods, [9999; 5]);
    let (left, top) = sim.map.castles[0];
    let found = (top - 20..top + 25)
        .flat_map(|y| (left - 20..left + 20).map(move |x| (x, y)))
        .map(|(x, y)| (pack_tile((x, y)), pack_tile((x + length - 1, y))))
        .find(|&(from, to)| {
            let plan = sim.plan_line(0, kind.id(), from, to);
            let cost = kind.data().cost.map(|amount| amount * length);
            plan.reason == Reason::Ok && plan.cost == cost
        });
    sim.players[0].goods = goods;
    found.expect("open ground")
}

fn build_line(sim: &mut Sim, kind: LineKind, (from, to): (i32, i32)) -> Reason {
    let plan = sim.plan_line(0, kind.id(), from, to).reason;
    let answer = order(sim, 0, command::BUILD_LINE, [kind.id(), from, to, 0]);
    assert_eq!(plan, answer, "the preview promises something else");
    answer
}

fn build(sim: &mut Sim, kind: Kind) -> Reason {
    let (x, y) = sim.find_place(0, kind).expect("place");
    let plan = sim.can_place(0, kind.id(), x, y, 0);
    let answer = order(sim, 0, command::BUILD, [kind.id(), x, y, 0]);
    assert_eq!(plan, answer, "the preview promises something else");
    answer
}

fn demolish(sim: &mut Sim, id: i32) -> Reason {
    order(sim, 0, command::DEMOLISH, [id, 0, 0, 0])
}

fn shares(sim: &Sim) -> &[Share] {
    &sim.research.as_ref().expect("research").trade.shares
}

#[test]
fn a_wall_is_paid_with_exactly_the_coins_for_what_is_missing() {
    let mut sim = town([0, 300, 0, 0, 677]);
    let ends = line(&mut sim, LineKind::Wall, WALL);
    let before = sim.save();
    assert_eq!(
        build_line(&mut sim, LineKind::Wall, ends),
        Reason::NotEnoughGoods
    );
    assert_eq!(sim.players[0].goods, [0, 300, 0, 0, 677]);
    assert!(sim.walls.pieces.is_empty() && shares(&sim).is_empty());
    assert_eq!(Sim::load(&before).expect("loads").research, sim.research);
    sim.players[0].goods[4] = 678;
    assert_eq!(build_line(&mut sim, LineKind::Wall, ends), Reason::Ok);
    assert_eq!(sim.players[0].goods, [0; 5]);
    assert_eq!(sim.walls.pieces.len(), WALL as usize);
    let (missing, paid) = shares(&sim).iter().fold((0, 0), |(stone, coins), share| {
        (stone + share.stone, coins + share.coins)
    });
    assert_eq!((missing, paid), (372, 678));
}

#[test]
fn building_and_cancelling_restores_everything() {
    let mut sim = town([15, 300, 0, 0, 2000]);
    let before = sim.players[0].goods;
    let wall = line(&mut sim, LineKind::Wall, WALL);
    for kind in [LineKind::Wall, LineKind::Palisade] {
        assert_eq!(build_line(&mut sim, kind, wall), Reason::Ok, "{kind:?}");
        assert!(coins(&sim) < 2000);
        let id = sim.walls.pieces[7].id;
        assert_eq!(demolish(&mut sim, id), Reason::Ok);
        assert_eq!(sim.players[0].goods, before, "{kind:?}");
    }
    for kind in Kind::ALL {
        if *kind == Kind::Castle || *kind == Kind::Smithy {
            continue;
        }
        sim.players[0].goods = [3, 4, 0, 0, 2000];
        if sim.find_place(0, *kind).is_none() {
            continue;
        }
        assert_eq!(build(&mut sim, *kind), Reason::Ok, "{kind:?}");
        assert!(coins(&sim) < 2000, "{kind:?}");
        still(&mut sim, 3);
        let id = sim.buildings.last().expect("site").id;
        assert_eq!(demolish(&mut sim, id), Reason::Ok);
        assert_eq!(sim.players[0].goods, [3, 4, 0, 0, 2000], "{kind:?}");
        assert!(shares(&sim).is_empty());
    }
}

#[test]
fn a_way_a_gate_a_tower_and_a_postern_can_be_paid_with_coins() {
    let mut sim = town([0, 0, 0, 0, 5000]);
    let ends = line(&mut sim, LineKind::Way, 10);
    assert_eq!(build_line(&mut sim, LineKind::Way, ends), Reason::Ok);
    let cost = LineKind::Way.data().cost;
    let price = |goods: &Goods| {
        let wood = (goods[WOOD] * 1120 + 999) / 1000;
        wood + (goods[STONE] * 1820 + 999) / 1000 + goods[4]
    };
    assert_eq!(coins(&sim), 5000 - price(&cost.map(|amount| amount * 10)));
    let id = sim.stretches[0].id;
    assert_eq!(demolish(&mut sim, id), Reason::Ok);
    assert_eq!(sim.players[0].goods, [0, 0, 0, 0, 5000]);

    let (from, to) = line(&mut sim, LineKind::Wall, 9);
    let (x, y) = (from & 0xffff, from >> 16);
    assert_eq!(pack_tile((x + 8, y)), to);
    for x in x..x + 9 {
        sim.put_piece(0, x, y, WallPart::Wall);
    }
    let parts = [
        (command::BUILD_GATE, WallPart::Gate.data().cost),
        (command::BUILD_TOWER, WallPart::Tower.data().cost),
        (command::BUILD_POSTERN, auenzwist_sim::siege::POSTERN_COST),
    ];
    for (at, (kind, cost)) in parts.into_iter().enumerate() {
        let tile = pack_tile((x + 1 + 3 * at as i32, y));
        sim.players[0].goods = [
            1,
            1,
            0,
            0,
            price(&[cost[0] - 1, cost[1] - 1, 0, 0, cost[4]]) - 1,
        ];
        let poor = sim.players[0].goods;
        assert_eq!(
            order(&mut sim, 0, kind, [tile, 0, 0, 0]),
            Reason::NotEnoughGoods
        );
        assert_eq!(sim.players[0].goods, poor);
        sim.players[0].goods[4] += 1;
        let rich = sim.players[0].goods;
        assert_eq!(order(&mut sim, 0, kind, [tile, 0, 0, 0]), Reason::Ok);
        assert_eq!(sim.players[0].goods, [0; 5]);
        assert_eq!(problem(&sim), None);
        let share = *shares(&sim).last().expect("share");
        assert_eq!((share.wood, share.stone), (cost[0] - 1, cost[1] - 1));
        // Torn down with the wall, half of which comes back.
        let half = WallPart::Wall.data().cost[STONE] / 2;
        assert_eq!(demolish(&mut sim, share.id), Reason::Ok);
        let mut expected = rich;
        // The wall of one order goes as a whole, but here each piece is an order of its own.
        expected[STONE] += half;
        assert_eq!(sim.players[0].goods, expected);
        sim.put_piece(0, x + 1 + 3 * at as i32, y, WallPart::Wall);
    }
}

#[test]
fn the_share_is_forgotten_when_the_work_is_done() {
    let mut sim = town([0, 60, 0, 0, 3000]);
    let ends = line(&mut sim, LineKind::Wall, 4);
    build_line(&mut sim, LineKind::Wall, ends);
    // 60 stones of 112: two pieces from the store, four stones for the third.
    let of = |sim: &Sim| {
        shares(sim)
            .iter()
            .map(|share| share.stone)
            .collect::<Vec<_>>()
    };
    assert_eq!(of(&sim), [24, 28]);
    let spent = 3000 - coins(&sim);
    assert_eq!(spent, 95, "52 x 1.82 = 94.64");
    let last = sim.walls.pieces[3].clone();
    let earlier = sim.walls.pieces[2].ready;
    let until = earlier - sim.tick;
    still(&mut sim, until);
    assert_eq!(of(&sim), [28], "the third stands");
    let of_last = shares(&sim)[0].coins;
    let before = coins(&sim);
    demolish(&mut sim, last.id);
    // Three pieces stand and give back half, the last one its coins.
    assert_eq!(coins(&sim) - before, of_last);
    assert_eq!(stone(&sim), 42);
    assert!(shares(&sim).is_empty());
}

#[test]
fn a_finished_building_gives_back_half_its_goods_and_no_coins() {
    let mut sim = town([0, 0, 0, 0, 500]);
    build(&mut sim, Kind::House);
    let paid = coins(&sim);
    let id = sim.buildings.last().expect("site").id;
    let done = sim.buildings.last().expect("site").work_needed();
    sim.buildings.last_mut().expect("site").built = done;
    still(&mut sim, 1);
    assert!(shares(&sim).is_empty());
    demolish(&mut sim, id);
    let cost = Kind::House.data().cost;
    assert_eq!((wood(&sim), stone(&sim)), (cost[WOOD] / 2, cost[STONE] / 2));
    assert_eq!(coins(&sim), paid);
}

#[test]
fn only_wood_and_stone_and_only_for_building() {
    let mut sim = town([0, 0, 0, 0, 5000]);
    let barracks = put(&mut sim, 0, Kind::Barracks);
    sim.players[0].residents = 30;
    for &troop in Troop::ALL {
        let answer = order(&mut sim, 0, command::TRAIN, [barracks, troop.id(), 0, 0]);
        assert_ne!(answer, Reason::Ok, "{troop:?}");
    }
    assert_eq!(coins(&sim), 5000);
    assert_eq!(sim.trade.prices, [0; 12]);
    build(&mut sim, Kind::Barracks);
    assert_eq!(sim.trade.prices, [0; 12], "the market does not notice");
}

#[test]
fn it_is_off_until_switched_on_and_after_switching_off() {
    let mut sim = town([0, 0, 0, 0, 5000]);
    assert_eq!(exchange(&mut sim, 0, 0), Reason::Ok);
    assert_eq!(build(&mut sim, Kind::House), Reason::NotEnoughGoods);
    assert_eq!(exchange(&mut sim, 0, 2), Reason::UnknownTarget);
    assert_eq!(exchange(&mut sim, 0, -1), Reason::UnknownTarget);
    exchange(&mut sim, 0, 1);
    assert_eq!(build(&mut sim, Kind::House), Reason::Ok);
    assert_eq!(exchange(&mut sim, 1, 1), Reason::NotResearched);
    // What was paid with coins comes back as coins, whatever the switch says now.
    exchange(&mut sim, 0, 0);
    let id = sim.buildings.last().expect("site").id;
    demolish(&mut sim, id);
    assert_eq!(sim.players[0].goods, [0, 0, 0, 0, 5000]);
}

#[test]
fn nothing_costs_extra_as_long_as_the_store_has_it() {
    let mut sim = town([500, 500, 0, 0, 0]);
    assert_eq!(build(&mut sim, Kind::House), Reason::Ok);
    assert!(shares(&sim).is_empty());
}

#[test]
fn a_site_that_burns_down_takes_its_share_along() {
    let mut sim = town([0, 0, 0, 0, 5000]);
    build(&mut sim, Kind::House);
    let left = coins(&sim);
    sim.buildings.last_mut().expect("site").hp = 0;
    still(&mut sim, 1);
    assert!(shares(&sim).is_empty());
    assert_eq!(coins(&sim), left);
    assert_eq!(problem(&sim), None);
}

#[test]
fn a_site_can_be_cancelled_after_loading() {
    let mut sim = town([0, 0, 0, 0, 5000]);
    build(&mut sim, Kind::House);
    let ends = line(&mut sim, LineKind::Wall, 5);
    build_line(&mut sim, LineKind::Wall, ends);
    still(&mut sim, 5);
    let mut sim = Sim::load(&sim.save()).expect("sound save");
    assert_eq!(
        build(&mut sim, Kind::House),
        Reason::Ok,
        "still switched on"
    );
    let house = sim.buildings[2].id;
    let wall = sim.walls.pieces[0].id;
    let last = sim.buildings.last().expect("site").id;
    for id in [house, wall, last] {
        assert_eq!(demolish(&mut sim, id), Reason::Ok);
    }
    assert_eq!(sim.players[0].goods, [0, 0, 0, 0, 5000]);
}

#[test]
fn forged_shares_are_refused() {
    let mut sim = town([0, 0, 0, 0, 5000]);
    build(&mut sim, Kind::House);
    let castle = sim.buildings[0].id;
    let honest = shares(&sim)[0];
    let save = sim.save();
    assert_eq!(problem(&sim), None);
    let forged = [
        Share {
            id: castle,
            ..honest
        },
        Share { id: 9999, ..honest },
        Share {
            wood: honest.wood + 1,
            ..honest
        },
        Share { wood: -1, ..honest },
        Share {
            coins: honest.coins + 2,
            ..honest
        },
        Share {
            coins: honest.coins - 2,
            ..honest
        },
        Share {
            wood: 0,
            stone: 0,
            coins: 0,
            ..honest
        },
    ];
    for share in forged {
        let mut sim = Sim::load(&save).expect("loads");
        sim.research.as_mut().expect("research").trade.shares = vec![share];
        assert_eq!(problem(&sim), Some(SaveProblem::Damaged), "{share:?}");
    }
    let mut twice = Sim::load(&save).expect("loads");
    twice.research.as_mut().expect("research").trade.shares = vec![honest; 2];
    assert_eq!(problem(&twice), Some(SaveProblem::Damaged));
    let mut unlearned = river(3);
    unlearned
        .research
        .as_mut()
        .expect("research")
        .trade
        .exchange[1] = true;
    assert_eq!(problem(&unlearned), Some(SaveProblem::Damaged));
}
