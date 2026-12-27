//! Several ways of building are about equally strong after 15 minutes. Strength as in
//! `docs/research/Task_10-economy.md`, section 8: coins, goods, buildings and soldiers at the
//! value of the market without its share.
//! All numbers: `cargo test --release --test trade_strength -- --nocapture`

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Goods, Kind, MINUTE};
use auenzwist_sim::map::Land;
use builder::{Builder, STYLES, Style};

/// Coins for ten pieces by hand from section 5.3, iron as raised there.
const VALUES: [i32; 11] = [8, 13, 30, 10, 10, 15, 38, 15, 80, 38, 38];
const SEEDS: std::ops::Range<u32> = 2000..2024;

/// Tenths of a coin: coins and goods, buildings, soldiers.
type Strength = [i32; 3];

fn worth(goods: &Goods) -> i32 {
    goods.iter().zip(VALUES).map(|(n, value)| n * value).sum()
}

fn strength(sim: &Sim) -> Strength {
    let wares = sim.trade.stores[0].wares.iter().zip(&VALUES[5..]);
    let stock = worth(&sim.players[0].goods) + wares.map(|(n, value)| n * value).sum::<i32>();
    let own = sim.buildings.iter().filter(|b| b.owner == 0);
    let own = own.filter(|b| b.kind != Kind::Castle && b.is_finished());
    let buildings = own.map(|b| worth(&b.kind.data().cost)).sum();
    let men = sim.soldiers.iter().filter(|s| s.owner == 0).map(|soldier| {
        let data = soldier.kind.data();
        let arms = i32::from(sim.is_armed(soldier.id)) * VALUES[10];
        worth(&data.cost) / data.figures + arms
    });
    [stock, buildings, men.sum()]
}

fn play(seed: u32, style: Style) -> Strength {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, None);
    let builder = Builder {
        knights: true,
        refills: false,
        peace: true,
        style,
    };
    while sim.tick < 15 * MINUTE {
        builder.think(&mut sim);
        sim.tick();
        sim.events.clear();
    }
    strength(&sim)
}

#[test]
fn no_way_of_building_is_a_fifth_stronger_after_15_minutes() {
    let mut sums = Vec::new();
    for style in STYLES {
        let all: Vec<Strength> = std::thread::scope(|scope| {
            let runs: Vec<_> = SEEDS
                .map(|seed| scope.spawn(move || play(seed, style)))
                .collect();
            let results = runs.into_iter().map(|run| run.join());
            results.map(|result| result.expect("match")).collect()
        });
        let mean = |part: usize| -> i32 {
            all.iter().map(|one| one[part]).sum::<i32>() / all.len() as i32 / 10
        };
        let parts = [mean(0), mean(1), mean(2)];
        let sum: i32 = parts.iter().sum();
        println!(
            "{}: {sum} coins, stock, buildings, men {parts:?}",
            style.name
        );
        sums.push(sum);
    }
    let strongest = sums.iter().max().expect("styles");
    let weakest = sums.iter().min().expect("styles");
    assert!(strongest * 100 <= weakest * 120, "{sums:?}");
}
