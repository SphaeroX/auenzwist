//! The staple: two wares for each landing, a pile on the bank, two rafts at once.
//! `docs/research/Task_18-research.md`, section 5.1, H2.

#[path = "common/town_with_research.rs"]
mod common;

use auenzwist_sim::data::{Kind, MINUTE, Reason, SECOND, Ware, command};
use auenzwist_sim::research::Advance;
use auenzwist_sim::trade_rights::Staple;
use auenzwist_sim::{SaveProblem, Sim, Task};
use common::{coins, grant, order, problem, put, river, set, without_income, wood};

const FIRST: [Advance; 2] = [Advance::MarketOrder, Advance::Staple];
const WOOD: usize = Ware::Wood as usize;
const NOTHING: i32 = -1;

/// A landing with its man at work, wood chosen and an empty store.
fn landing(knows: bool) -> (Sim, i32) {
    let mut sim = river(3);
    if knows {
        grant(&mut sim, 0, &FIRST);
    }
    let id = put(&mut sim, 0, Kind::Landing);
    cargo(&mut sim, id, Ware::Wood.id(), 0);
    sim.players[0].goods = [0, 0, 0, 100, 0];
    while !is_manned(&sim, id) || sim.tick % SECOND != 0 || sim.tick < 20 * SECOND {
        without_income(&mut sim);
        sim.tick();
        assert!(sim.tick < 5 * MINUTE, "nobody came");
    }
    sim.players[0].goods = [0, 0, 0, 100, 0];
    (sim, id)
}

fn is_manned(sim: &Sim, id: i32) -> bool {
    let mut men = sim.workers.iter().filter(|man| man.building == id);
    men.any(|man| matches!(man.task, Task::Working(_)))
}

fn cargo(sim: &mut Sim, id: i32, ware: i32, reserve: i32) -> Reason {
    order(sim, 0, command::CARGO, [id, ware, reserve, 0])
}

fn staple(sim: &mut Sim, id: i32, ware: i32, reserve: i32) -> Reason {
    order(sim, 0, command::STAPLE, [id, ware, reserve, 0])
}

fn piles(sim: &Sim) -> [i32; 2] {
    let staples = &sim.research.as_ref().expect("research").trade.staples;
    staples.first().map_or([0; 2], |staple| staple.piles)
}

/// Steps without the coins and meals of the residents.
fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        let taxes = sim.players[0].coins_earned;
        without_income(sim);
        sim.tick();
        sim.players[0].goods[4] -= sim.players[0].coins_earned - taxes;
        sim.players[0].goods[3] = 100;
    }
}

fn aboard(sim: &Sim) -> Vec<(Ware, i32, i32)> {
    let rafts = sim.trade.rafts.iter();
    rafts
        .map(|raft| (raft.ware, raft.amount, raft.due))
        .collect()
}

#[test]
fn two_rafts_leave_at_once_and_bring_twice_as_much() {
    for (knows, revenue) in [(false, 16), (true, 32)] {
        let (mut sim, _) = landing(knows);
        set(&mut sim, 0, Ware::Wood, 100);
        while sim.trade.rafts.is_empty() {
            run(&mut sim, 1);
            assert!(sim.tick < 5 * MINUTE);
        }
        let due = sim.tick + 300;
        let expected = vec![(Ware::Wood, 20, due); if knows { 2 } else { 1 }];
        assert_eq!(aboard(&sim), expected);
        let before = coins(&sim);
        run(&mut sim, 299);
        assert_eq!(coins(&sim), before);
        run(&mut sim, 1);
        assert_eq!(coins(&sim) - before, revenue);
    }
}

#[test]
fn nothing_vanishes_between_store_pile_and_river() {
    let (mut sim, id) = landing(true);
    set(&mut sim, 0, Ware::Wood, 137);
    set(&mut sim, 0, Ware::Cloth, 95);
    staple(&mut sim, id, Ware::Cloth.id(), 15);
    for _ in 0..5 * MINUTE {
        run(&mut sim, 1);
        let shipped = sim.trade.stores[0].shipped;
        assert_eq!(wood(&sim) + piles(&sim)[0] + shipped[WOOD], 137);
        let cloth = sim.stock(0, Ware::Cloth) + piles(&sim)[1];
        assert_eq!(cloth + shipped[Ware::Cloth as usize], 95);
    }
    assert_eq!(sim.stock(0, Ware::Cloth), 15, "its own rest");
    assert_eq!(
        wood(&sim),
        47,
        "137 less 60 on the river and 30 in the pile"
    );
}

#[test]
fn ten_pieces_a_second_go_to_the_pile() {
    let (mut sim, id) = landing(true);
    let due = sim.building(id).expect("landing").next_raft;
    assert!(due <= sim.tick);
    // Long before the next raft, so that only the pile fills.
    let at = sim
        .buildings
        .iter()
        .position(|b| b.id == id)
        .expect("landing");
    sim.buildings[at].next_raft = sim.tick + 900;
    set(&mut sim, 0, Ware::Wood, 200);
    cargo(&mut sim, id, Ware::Wood.id(), 45);
    for second in 1..=6 {
        run(&mut sim, SECOND);
        assert_eq!(
            (wood(&sim), piles(&sim)),
            (200 - 10 * second, [10 * second, 0])
        );
    }
    run(&mut sim, 5 * SECOND);
    assert_eq!((wood(&sim), piles(&sim)), (140, [60, 0]), "sixty at most");
    set(&mut sim, 0, Ware::Wood, 0);
    cargo(&mut sim, id, Ware::Stone.id(), 0);
    assert_eq!((wood(&sim), piles(&sim)), (60, [0, 0]), "another ware");
    set(&mut sim, 0, Ware::Stone, 48);
    cargo(&mut sim, id, Ware::Stone.id(), 45);
    run(&mut sim, 2 * SECOND);
    assert_eq!(
        sim.stock(0, Ware::Stone),
        45,
        "down to the rest and no further"
    );
    assert_eq!(piles(&sim), [3, 0]);
}

#[test]
fn two_wares_share_the_pile_and_have_a_raft_each() {
    let (mut sim, id) = landing(true);
    let at = sim
        .buildings
        .iter()
        .position(|b| b.id == id)
        .expect("landing");
    sim.buildings[at].next_raft = sim.tick + 900;
    set(&mut sim, 0, Ware::Wood, 100);
    set(&mut sim, 0, Ware::Cloth, 25);
    run(&mut sim, 6 * SECOND);
    assert_eq!(piles(&sim), [60, 0]);
    assert_eq!(staple(&mut sim, id, Ware::Cloth.id(), 5), Reason::Ok);
    assert_eq!((wood(&sim), piles(&sim)), (70, [30, 0]), "thirty go back");
    run(&mut sim, 6 * SECOND);
    assert_eq!(piles(&sim), [30, 20]);
    while sim.trade.rafts.is_empty() {
        run(&mut sim, 1);
    }
    let due = sim.tick + 300;
    assert_eq!(
        aboard(&sim),
        [(Ware::Wood, 20, due), (Ware::Cloth, 20, due)]
    );
    let before = coins(&sim);
    run(&mut sim, 300);
    assert_eq!(coins(&sim) - before, 16 + 176);
}

#[test]
fn a_second_ware_that_is_missing_holds_up_nothing() {
    let (mut sim, id) = landing(true);
    staple(&mut sim, id, Ware::Cloth.id(), 0);
    set(&mut sim, 0, Ware::Wood, 15);
    let start = sim.tick;
    while sim.trade.rafts.is_empty() {
        run(&mut sim, 1);
    }
    assert!(sim.tick - start <= 17 * SECOND);
    assert_eq!(aboard(&sim), [(Ware::Wood, 10, sim.tick + 300)]);
    assert_eq!(piles(&sim), [5, 0]);
}

#[test]
fn choosing_other_wares_gives_the_pile_back() {
    let (mut sim, id) = landing(true);
    let at = sim
        .buildings
        .iter()
        .position(|b| b.id == id)
        .expect("landing");
    sim.buildings[at].next_raft = sim.tick + 900;
    set(&mut sim, 0, Ware::Wood, 100);
    set(&mut sim, 0, Ware::Cloth, 100);
    staple(&mut sim, id, Ware::Cloth.id(), 0);
    run(&mut sim, 3 * SECOND);
    assert_eq!(piles(&sim), [30, 30]);
    // The second ware moves up, with what lies there already.
    assert_eq!(cargo(&mut sim, id, Ware::Cloth.id(), 0), Reason::Ok);
    assert_eq!((wood(&sim), piles(&sim)), (100, [30, 0]));
    staple(&mut sim, id, Ware::Stone.id(), 0);
    assert_eq!(piles(&sim), [30, 0]);
    staple(&mut sim, id, NOTHING, 0);
    assert_eq!(cargo(&mut sim, id, NOTHING, 0), Reason::Ok);
    assert_eq!(sim.stock(0, Ware::Cloth), 100);
    assert_eq!(piles(&sim), [0, 0]);
    let staples = &sim.research.as_ref().expect("research").trade.staples;
    assert!(staples.is_empty(), "nothing left to write down");
}

#[test]
fn demolition_gives_the_pile_back_and_a_fire_takes_it() {
    for burns in [false, true] {
        let (mut sim, id) = landing(true);
        let at = sim
            .buildings
            .iter()
            .position(|b| b.id == id)
            .expect("landing");
        sim.buildings[at].next_raft = sim.tick + 900;
        set(&mut sim, 0, Ware::Cloth, 100);
        staple(&mut sim, id, Ware::Cloth.id(), 0);
        run(&mut sim, 2 * SECOND);
        assert_eq!(piles(&sim), [0, 20]);
        if burns {
            sim.buildings[at].hp = 0;
            run(&mut sim, 1);
        } else {
            order(&mut sim, 0, command::DEMOLISH, [id, 0, 0, 0]);
        }
        let lost = sim.trade.stores[0].lost[Ware::Cloth as usize];
        let expected = if burns { (80, 20) } else { (100, 0) };
        assert_eq!((sim.stock(0, Ware::Cloth), lost), expected);
        assert_eq!(piles(&sim), [0, 0]);
        assert_eq!(problem(&sim), None);
    }
}

#[test]
fn senseless_orders_are_refused() {
    let (mut sim, id) = landing(true);
    let castle = sim.buildings[0].id;
    let foreign = sim.buildings[1].id;
    let cloth = Ware::Cloth.id();
    for (what, reason) in [
        ([castle, cloth, 0], Reason::UnknownTarget),
        ([id, Ware::Wood.id(), 0], Reason::UnknownTarget),
        ([id, Ware::Food.id(), 0], Reason::UnknownTarget),
        ([id, Ware::Coins.id(), 0], Reason::UnknownTarget),
        ([id, 12, 0], Reason::UnknownTarget),
        ([id, -2, 0], Reason::UnknownTarget),
        ([id, cloth, -1], Reason::UnknownTarget),
        ([id, cloth, 100_001], Reason::UnknownTarget),
        ([foreign, cloth, 0], Reason::NotYours),
        ([9999, cloth, 0], Reason::UnknownTarget),
    ] {
        let [id, ware, reserve] = what;
        assert_eq!(staple(&mut sim, id, ware, reserve), reason, "{what:?}");
    }
    assert_eq!(
        staple(&mut landing(false).0, id, cloth, 0),
        Reason::NotResearched
    );
}

#[test]
fn a_filling_pile_goes_on_the_same_after_loading() {
    let (mut sim, id) = landing(true);
    set(&mut sim, 0, Ware::Wood, 200);
    set(&mut sim, 0, Ware::Cloth, 90);
    staple(&mut sim, id, Ware::Cloth.id(), 10);
    run(&mut sim, 13);
    assert_eq!(piles(&sim), [10, 10]);
    let mut loaded = Sim::load(&sim.save()).expect("sound save");
    assert_eq!(loaded.save(), sim.save());
    for sim in [&mut sim, &mut loaded] {
        run(sim, 5 * MINUTE);
    }
    assert_eq!(loaded.save(), sim.save());
    assert!(sim.trade.stores[0].shipped[Ware::Cloth as usize] >= 40);
}

#[test]
fn forged_piles_are_refused() {
    let (mut sim, id) = landing(true);
    set(&mut sim, 0, Ware::Wood, 200);
    staple(&mut sim, id, Ware::Cloth.id(), 10);
    run(&mut sim, SECOND);
    let save = sim.save();
    assert_eq!(problem(&sim), None);
    let research = sim.research.as_ref().expect("research");
    let honest = research.trade.staples[0];
    let castle = sim.buildings[0].id;
    let forged = [
        Staple {
            landing: castle,
            ..honest
        },
        Staple {
            landing: 9999,
            ..honest
        },
        Staple {
            second: Some(Ware::Wood),
            ..honest
        },
        Staple {
            second: Some(Ware::Food),
            ..honest
        },
        Staple {
            reserve: -1,
            ..honest
        },
        Staple {
            piles: [31, 0],
            ..honest
        },
        Staple {
            piles: [-1, 0],
            ..honest
        },
        Staple {
            piles: [0, 31],
            ..honest
        },
        Staple {
            second: None,
            piles: [0, 5],
            reserve: 0,
            ..honest
        },
        Staple {
            second: None,
            piles: [61, 0],
            reserve: 0,
            ..honest
        },
        Staple {
            second: None,
            piles: [20, 0],
            reserve: 10,
            ..honest
        },
        Staple {
            second: None,
            piles: [0, 0],
            reserve: 0,
            ..honest
        },
    ];
    for staple in forged {
        let mut sim = Sim::load(&save).expect("loads");
        sim.research.as_mut().expect("research").trade.staples = vec![staple];
        assert_eq!(problem(&sim), Some(SaveProblem::Damaged), "{staple:?}");
    }
    let mut twice = Sim::load(&save).expect("loads");
    twice.research.as_mut().expect("research").trade.staples = vec![honest; 2];
    assert_eq!(problem(&twice), Some(SaveProblem::Damaged));
}
