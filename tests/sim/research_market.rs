//! The market order: goods that sell and buy themselves. `docs/research/Task_18-research.md`,
//! section 5.1, H1. All prices by hand from `docs/research/Task_10-economy.md`, section 5.

#[path = "common/town_with_research.rs"]
mod common;

use auenzwist_sim::data::{Kind, MINUTE, Reason, SECOND, Ware, command};
use auenzwist_sim::research::Advance;
use auenzwist_sim::trade_rights::Preset;
use auenzwist_sim::{SaveProblem, Sim};
use common::{coins, grant, order, problem, put, river, set, still, wood};

const OFF: i32 = 0;
const BUY: i32 = 1;
const SELL: i32 = 2;
const WOOD: usize = Ware::Wood as usize;

/// Both sides know the market order and have a market. The step after next is a full second.
fn market() -> Sim {
    let mut sim = river(3);
    for player in 0..2 {
        grant(&mut sim, player, &[Advance::MarketOrder]);
        put(&mut sim, player, Kind::Market);
        sim.players[player].goods = [0; 5];
    }
    sim
}

fn preset(sim: &mut Sim, player: usize, ware: Ware, what: [i32; 3]) -> Reason {
    let [kind, step, stock] = what;
    order(sim, player, command::PRESET, [ware.id(), kind, step, stock])
}

#[test]
fn the_surplus_sells_itself_lot_by_lot() {
    let mut sim = market();
    set(&mut sim, 0, Ware::Wood, 125);
    assert_eq!(preset(&mut sim, 0, Ware::Wood, [SELL, 0, 100]), Reason::Ok);
    still(&mut sim, SECOND);
    assert_eq!((wood(&sim), coins(&sim)), (115, 6));
    assert_eq!(sim.trade.prices[WOOD], -1);
    // The price has to be at rest again first.
    still(&mut sim, MINUTE - 2 * SECOND);
    assert_eq!((wood(&sim), coins(&sim)), (115, 6));
    still(&mut sim, SECOND);
    assert_eq!(sim.tick, MINUTE);
    assert_eq!((wood(&sim), coins(&sim)), (105, 12));
    still(&mut sim, 3 * MINUTE);
    assert_eq!((wood(&sim), coins(&sim)), (105, 12), "less than a lot");
}

#[test]
fn a_step_with_the_same_coins_sells_a_second_later() {
    let mut sim = market();
    set(&mut sim, 0, Ware::Wood, 125);
    preset(&mut sim, 0, Ware::Wood, [SELL, -1, 100]);
    still(&mut sim, SECOND);
    assert_eq!(coins(&sim), 6);
    still(&mut sim, SECOND);
    assert_eq!((wood(&sim), coins(&sim)), (105, 12));
    still(&mut sim, MINUTE);
    assert_eq!((wood(&sim), coins(&sim)), (105, 12));
}

#[test]
fn what_is_missing_buys_itself_up_to_the_stock() {
    let mut sim = market();
    sim.players[0].goods = [35, 0, 0, 0, 100];
    assert_eq!(preset(&mut sim, 0, Ware::Wood, [BUY, 1, 60]), Reason::Ok);
    // 8 coins of value at 120 and 128 percent: 10 and 11.
    still(&mut sim, SECOND);
    assert_eq!((wood(&sim), coins(&sim)), (45, 90));
    still(&mut sim, SECOND);
    assert_eq!((wood(&sim), coins(&sim)), (55, 79));
    // Now the price is two steps up and one too many, until the full minute.
    still(&mut sim, MINUTE - 3 * SECOND);
    assert_eq!((wood(&sim), coins(&sim)), (55, 79));
    still(&mut sim, SECOND);
    assert_eq!((wood(&sim), coins(&sim)), (65, 68));
    still(&mut sim, 3 * MINUTE);
    assert_eq!((wood(&sim), coins(&sim)), (65, 68), "enough in store");
    assert_eq!(sim.trade.stores[0].bought[WOOD], 30, "in the books");
}

#[test]
fn a_ware_has_one_preset_and_loses_it() {
    let mut sim = market();
    sim.players[0].goods = [200, 0, 0, 0, 200];
    preset(&mut sim, 0, Ware::Wood, [BUY, 10, 500]);
    preset(&mut sim, 0, Ware::Wood, [SELL, -10, 180]);
    still(&mut sim, 5 * SECOND);
    assert_eq!(wood(&sim), 180);
    preset(&mut sim, 0, Ware::Wood, [SELL, -10, 0]);
    assert_eq!(preset(&mut sim, 0, Ware::Wood, [OFF, 0, 0]), Reason::Ok);
    still(&mut sim, 5 * SECOND);
    assert_eq!(wood(&sim), 180);
}

#[test]
fn each_ware_moves_one_lot_in_a_second() {
    let mut sim = market();
    for ware in [Ware::Wood, Ware::Stone, Ware::Cloth] {
        set(&mut sim, 0, ware, 100);
        preset(&mut sim, 0, ware, [SELL, -10, 0]);
    }
    still(&mut sim, SECOND);
    for ware in [Ware::Wood, Ware::Stone, Ware::Cloth] {
        assert_eq!(sim.stock(0, ware), 90, "{ware:?}");
    }
    assert_eq!(coins(&sim), 6 + 10 + 64);
}

#[test]
fn a_preset_waits_in_silence_for_market_money_and_room() {
    let mut sim = market();
    preset(&mut sim, 0, Ware::Wood, [BUY, 10, 5000]);
    sim.players[0].goods[4] = 9;
    still(&mut sim, SECOND);
    assert_eq!((wood(&sim), coins(&sim)), (0, 9), "one coin is missing");
    sim.players[0].goods[4] = 10;
    still(&mut sim, SECOND);
    assert_eq!((wood(&sim), coins(&sim)), (10, 0));
    sim.players[0].goods[4] = 1000;
    let limit = {
        still(&mut sim, 12 * MINUTE);
        wood(&sim)
    };
    assert!((100..5000).contains(&limit) && coins(&sim) > 100, "{limit}");
    let id = sim
        .buildings
        .iter()
        .find(|b| b.owner == 0 && b.kind == Kind::Market);
    let id = id.expect("market").id;
    order(&mut sim, 0, command::DEMOLISH, [id, 0, 0, 0]);
    preset(&mut sim, 0, Ware::Wood, [SELL, -10, 0]);
    set(&mut sim, 0, Ware::Wood, 100);
    still(&mut sim, MINUTE);
    assert_eq!(wood(&sim), 100, "no market");
    assert!(sim.events.is_empty());
}

#[test]
fn the_houses_take_turns_in_coming_first() {
    // Both can sell for six coins only as long as the price is at rest.
    for (seconds, first) in [(1, 1), (2, 0)] {
        let mut sim = market();
        still(&mut sim, (seconds - 1) * SECOND);
        for player in 0..2 {
            set(&mut sim, player, Ware::Wood, 10);
            preset(&mut sim, player, Ware::Wood, [SELL, 0, 0]);
        }
        still(&mut sim, SECOND);
        assert_eq!(sim.players[first].goods[WOOD], 0, "second {seconds}");
        assert_eq!(sim.players[1 - first].goods[WOOD], 10);
    }
}

#[test]
fn senseless_presets_are_refused_and_change_nothing() {
    let mut sim = market();
    let before = sim.save();
    let wood = Ware::Wood.id();
    for what in [
        [wood, BUY, -1, 10],
        [wood, BUY, 11, 10],
        [wood, SELL, 1, 10],
        [wood, SELL, -11, 10],
        [wood, SELL, 0, -1],
        [wood, SELL, 0, 100_001],
        [wood, 3, 0, 10],
        [wood, -1, 0, 10],
        [Ware::Coins.id(), SELL, 0, 10],
        [Ware::Bread.id(), SELL, 0, 10],
        [12, SELL, 0, 10],
        [-1, SELL, 0, 10],
    ] {
        let answer = order(&mut sim, 0, command::PRESET, what);
        assert_eq!(answer, Reason::UnknownTarget, "{what:?}");
    }
    let words = |save: &[i32]| Sim::load(save).expect("loads").research;
    assert_eq!(words(&before), words(&sim.save()));
}

#[test]
fn without_the_advance_no_preset_exists() {
    let mut sim = river(3);
    put(&mut sim, 0, Kind::Market);
    let answer = preset(&mut sim, 0, Ware::Wood, [SELL, 0, 0]);
    assert_eq!(answer, Reason::NotResearched);
    set(&mut sim, 0, Ware::Wood, 100);
    still(&mut sim, SECOND);
    assert_eq!(wood(&sim), 100);
}

#[test]
fn a_preset_goes_on_the_same_after_loading() {
    let mut sim = market();
    sim.players[0].goods = [150, 0, 0, 100, 400];
    preset(&mut sim, 0, Ware::Wood, [SELL, -1, 40]);
    preset(&mut sim, 1, Ware::Stone, [BUY, 3, 80]);
    preset(&mut sim, 0, Ware::Iron, [BUY, 0, 60]);
    still(&mut sim, MINUTE + 7);
    let mut loaded = Sim::load(&sim.save()).expect("sound save");
    assert_eq!(loaded.save(), sim.save());
    for sim in [&mut sim, &mut loaded] {
        still(sim, 3 * MINUTE);
    }
    assert_eq!(loaded.save(), sim.save());
    assert!(sim.trade.stores[0].bought[Ware::Iron as usize] > 0);
}

#[test]
fn forged_presets_are_refused() {
    let mut sim = market();
    preset(&mut sim, 0, Ware::Wood, [SELL, -1, 40]);
    assert_eq!(problem(&sim), None);
    let honest = Preset {
        is_sale: true,
        steps: -1,
        stock: 40,
    };
    let forged = [
        (WOOD, Preset { steps: 1, ..honest }),
        (
            WOOD,
            Preset {
                steps: -11,
                ..honest
            },
        ),
        (
            WOOD,
            Preset {
                stock: -1,
                ..honest
            },
        ),
        (
            WOOD,
            Preset {
                stock: 100_001,
                ..honest
            },
        ),
        (
            WOOD,
            Preset {
                is_sale: false,
                ..honest
            },
        ),
        (Ware::Coins as usize, honest),
        (Ware::Bread as usize, honest),
    ];
    for (ware, preset) in forged {
        let mut sim = Sim::load(&sim.save()).expect("loads");
        sim.research.as_mut().expect("research").trade.presets[0][ware] = Some(preset);
        assert_eq!(
            problem(&sim),
            Some(SaveProblem::Damaged),
            "{ware} {preset:?}"
        );
    }
    // A house that does not know the market order has none.
    let mut sim = river(3);
    grant(&mut sim, 1, &[Advance::MarketOrder]);
    sim.research.as_mut().expect("research").trade.presets[0][WOOD] = Some(honest);
    assert_eq!(problem(&sim), Some(SaveProblem::Damaged));
}
