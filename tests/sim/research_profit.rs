//! Whatever is sold brings less than the cheapest way to buy it, so that no circle of trade makes
//! coins out of nothing. `docs/research/Task_18-research.md`, section 5.1.

use auenzwist_sim::commerce::day_price;
use auenzwist_sim::data::Ware;
use auenzwist_sim::trade::{PRICE_STEPS, VALUES, buy_price, raft_price, sell_price};

#[test]
fn no_way_to_sell_reaches_the_cheapest_purchase() {
    let steps = -PRICE_STEPS..=PRICE_STEPS;
    let mut wares = 0;
    for &ware in Ware::ALL {
        if VALUES[ware as usize] == 0 {
            continue;
        }
        wares += 1;
        let cheapest = steps.clone().map(|step| buy_price(ware, step)).min();
        let cheapest = cheapest.expect("steps");
        assert!(cheapest * 100 >= VALUES[ware as usize] * 120, "{ware:?}");
        // Rafts and carts pay the same at any time.
        assert!(raft_price(ware) < cheapest, "{ware:?}");
        for step in steps.clone() {
            assert!(sell_price(ware, step) < cheapest, "{ware:?} at {step}");
            let day = day_price(ware, step);
            assert!(day < cheapest, "{ware:?} at {step}");
            assert!(day >= sell_price(ware, step), "{ware:?} at {step}");
        }
    }
    assert_eq!(wares, 10);
}
