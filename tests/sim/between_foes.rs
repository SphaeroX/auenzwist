//! A squad with enemies on both sides decides for one of them.

mod common;

use auenzwist_sim::data::{Activity, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use common::{SEED, meadow, quiet, run};

/// Knights go for archers, while spearmen stand closer to them on the other side. At the edge of
/// the fight they must not walk to and fro under the arrows.
#[test]
fn knights_between_two_squads_come_to_blows() {
    for gap in [3 * UNIT, 7 * UNIT / 2, 15 * UNIT / 4, 4 * UNIT] {
        let mut sim = quiet(SEED);
        let middle = meadow(&sim);
        let at = |dy: i32| Point::new(middle.x, middle.y + dy);
        let archers = sim.spawn_squad(0, Troop::Archer, at(5 * UNIT));
        let spears = sim.spawn_squad(0, Troop::Spearman, at(-gap - UNIT / 2));
        for id in [archers, spears] {
            sim.command(0, command::HOLD, id, 1, 0, 0);
        }
        let knights = sim.spawn_squad(1, Troop::FootKnight, at(0));
        sim.command(1, command::ATTACK_SQUAD, knights, archers, 0, 0);
        let mut blows = 0;
        for _ in 0..100 {
            run(&mut sim, 1);
            blows += sim
                .soldiers
                .iter()
                .filter(|man| man.squad == knights && man.activity == Activity::Fight)
                .count();
        }
        assert!(blows > 100, "{blows} blows with a gap of {gap}");
    }
}
