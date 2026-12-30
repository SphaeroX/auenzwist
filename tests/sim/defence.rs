//! How the computer defends its castle and how its army sets out:
//! `docs/research/Task_16-opponent-war.md`, sections 4.6 and 4.7.

mod common;

use auenzwist_sim::data::{Difficulty, MINUTE, Order, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Foe, Sim, Squad};
use common::SEED;
use std::collections::BTreeSet;

const HARD: Difficulty = Difficulty::Hard;

fn center(sim: &Sim, player: usize) -> Point {
    sim.castle(player).expect("castle").center()
}

/// South of the castle, `tiles` away from its middle.
fn before_castle(sim: &Sim, player: usize, tiles: i32) -> Point {
    let center = center(sim, player);
    Point::new(center.x, center.y + tiles * UNIT)
}

/// Neither builds nor trains.
fn poor(difficulty: Difficulty) -> Sim {
    let mut sim = Sim::new(SEED, difficulty);
    sim.players[1].goods = [0; 5];
    sim
}

/// Squads of player 0 that stay where they are.
fn camp(sim: &mut Sim, kinds: &[Troop], place: Point) -> Vec<i32> {
    let squads = kinds.iter().map(|&kind| {
        let id = sim.spawn_squad(0, kind, place);
        sim.command(0, command::HOLD, id, 1, 0, 0);
        id
    });
    squads.collect()
}

/// Sent there by the computer.
fn is_sent_out(sim: &Sim, id: i32) -> bool {
    sim.squad(id)
        .is_some_and(|squad| matches!(squad.goal, Some(Foe::Squad(_))))
}

/// Sent there, or gone by itself because the enemy is in sight.
fn goes_for_a_squad(sim: &Sim, id: i32) -> bool {
    let is_after = |squad: &Squad| matches!(squad.foe, Some(Foe::Squad(_)));
    is_sent_out(sim, id) || sim.squad(id).is_some_and(is_after)
}

/// Without a chance in the field its squads stay together under the arrows of the castle. An idle
/// squad goes for whoever comes near by itself, so it may get as far as it walks until the
/// computer thinks again.
#[test]
fn whoever_is_outnumbered_waits_at_the_castle() {
    for difficulty in [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard] {
        let mut sim = poor(difficulty);
        let place = before_castle(&sim, 1, 7);
        let ids = [0; 2].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
        let place = before_castle(&sim, 1, 15);
        camp(&mut sim, &[Troop::FootKnight; 6], place);
        let home = center(&sim, 1);
        let step = difficulty.data().think_ticks * Troop::Spearman.data().speed;
        let farthest = 9 * UNIT + step + UNIT;
        for _ in 0..400 {
            sim.tick();
            for &id in &ids {
                assert!(!is_sent_out(&sim, id), "{difficulty:?}: goes out");
                let squad = sim.squad(id).expect("squad");
                let is_near = squad.anchor.within(home, farthest);
                assert!(is_near, "{difficulty:?}: {:?}", squad.anchor);
            }
        }
    }
}

#[test]
fn whoever_stands_too_far_out_comes_back_to_the_castle() {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 5);
    let far = Point::new(place.x, place.y + 7 * UNIT);
    let id = sim.spawn_squad(1, Troop::Spearman, far);
    let there = before_castle(&sim, 1, 17);
    camp(&mut sim, &[Troop::FootKnight; 6], there);
    let home = center(&sim, 1);
    common::run(&mut sim, 12);
    assert_eq!(sim.squad(id).expect("squad").order, Order::Retreat);
    common::run(&mut sim, 200);
    let squad = sim.squad(id).expect("squad");
    assert!(squad.anchor.within(home, 9 * UNIT), "{:?}", squad.anchor);
}

#[test]
fn whoever_is_strong_enough_goes_out_to_meet_the_enemy() {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 5);
    let ids = [0; 3].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
    let there = before_castle(&sim, 1, 15);
    camp(&mut sim, &[Troop::FootKnight], there);
    common::run(&mut sim, 12);
    assert!(ids.iter().all(|&id| goes_for_a_squad(&sim, id)));
}

/// At the wall of the castle there is nothing left to wait for.
#[test]
fn even_the_weaker_side_fights_at_the_castle_itself() {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 5);
    let id = sim.spawn_squad(1, Troop::Spearman, place);
    let there = before_castle(&sim, 1, 8);
    camp(&mut sim, &[Troop::FootKnight; 4], there);
    common::run(&mut sim, 12);
    assert!(goes_for_a_squad(&sim, id));
}

/// Two squads on their way to the hostile castle, already twelve tiles away from their own.
fn on_campaign() -> (Sim, [i32; 2]) {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 5);
    let ids = [0; 2].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
    sim.tick = HARD.data().first_feud;
    let home = center(&sim, 1);
    let is_away = |sim: &Sim| {
        ids.iter().all(|&id| {
            let squad = sim.squad(id).expect("squad");
            squad.order == Order::Move && !squad.anchor.within(home, 12 * UNIT)
        })
    };
    while !is_away(&sim) {
        assert!(
            sim.tick < 10 * MINUTE && sim.winner.is_none(),
            "nobody marches"
        );
        sim.tick();
    }
    (sim, ids)
}

#[test]
fn an_army_comes_home_when_its_castle_is_in_danger() {
    let (mut sim, ids) = on_campaign();
    let place = before_castle(&sim, 1, 13);
    camp(&mut sim, &[Troop::FootKnight; 2], place);
    common::run(&mut sim, 11);
    for id in ids {
        assert_eq!(sim.squad(id).expect("squad").order, Order::Retreat);
    }
}

#[test]
fn an_army_marches_on_while_its_guard_is_strong_enough() {
    let (mut sim, ids) = on_campaign();
    let place = before_castle(&sim, 1, 5);
    for _ in 0..3 {
        sim.spawn_squad(1, Troop::Spearman, place);
    }
    let place = before_castle(&sim, 1, 13);
    camp(&mut sim, &[Troop::FootKnight], place);
    common::run(&mut sim, 11);
    for id in ids {
        assert_ne!(sim.squad(id).expect("squad").order, Order::Retreat);
    }
}

/// Two squads against three make a good fight, one after the other does not.
#[test]
fn the_guard_waits_until_the_army_is_there() {
    let mut sim = poor(HARD);
    let far = before_castle(&sim, 0, 17);
    let ids = [0; 2].map(|_| {
        let id = sim.spawn_squad(1, Troop::Spearman, far);
        sim.command(1, command::RETREAT, id, 0, 0, 0);
        id
    });
    let place = before_castle(&sim, 1, 5);
    let guard = sim.spawn_squad(1, Troop::Spearman, place);
    let place = before_castle(&sim, 1, 15);
    camp(&mut sim, &[Troop::FootKnight; 2], place);
    let home = center(&sim, 1);
    let is_far = |sim: &Sim| {
        ids.iter().all(|&id| {
            let squad = sim.squad(id).expect("squad");
            !squad.anchor.within(home, 10 * UNIT)
        })
    };
    let is_out = |sim: &Sim| {
        let squad = sim.squad(guard).expect("squad");
        !squad.anchor.within(home, 11 * UNIT)
    };
    let from = sim.tick;
    while is_far(&sim) {
        sim.tick();
        assert!(!is_out(&sim), "alone at {}", sim.tick);
        assert!(
            sim.tick < from + MINUTE && sim.winner.is_none(),
            "nobody comes home"
        );
    }
    let goes_out = (0..200).any(|_| {
        sim.tick();
        is_out(&sim)
    });
    assert!(goes_out, "together they are strong enough");
}

/// Squads of the computer that march to a place far from home, and those that attack.
fn marching(sim: &Sim) -> (BTreeSet<i32>, BTreeSet<i32>) {
    let home = center(sim, 1);
    let own = || sim.squads.iter().filter(|squad| squad.owner == 1);
    let away = own().filter(|squad| {
        squad.order == Order::Move && !squad.target.within(home, 20 * UNIT) && !squad.flees
    });
    let attacks = own().filter(|squad| squad.order == Order::Attack);
    (
        away.map(|squad| squad.id).collect(),
        attacks.map(|squad| squad.id).collect(),
    )
}

/// A long way to a far place costs time to work out, so never two in one step.
#[test]
fn an_army_sets_out_one_squad_after_the_other_and_storms_together() {
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        let data = difficulty.data();
        let mut sim = poor(difficulty);
        sim.tick = data.first_feud;
        for wave in 0..3 {
            let size = (data.first_wave + wave) as usize;
            let place = before_castle(&sim, 1, 5);
            // More than the wave, so that nobody has to stay behind.
            while sim.squads.iter().filter(|squad| squad.owner == 1).count() < size + 2 {
                sim.spawn_squad(1, Troop::Spearman, place);
            }
            let mut sent = BTreeSet::new();
            let from = sim.tick;
            loop {
                sim.tick();
                assert!(sim.tick < from + 12 * MINUTE, "{difficulty:?}: no storm");
                let (away, attacks) = marching(&sim);
                let new = away.difference(&sent).count();
                assert!(new <= 1, "{difficulty:?}: {new} squads in one step");
                assert!(new == 0 || sim.tick % data.think_ticks == 0);
                sent.extend(away);
                if !attacks.is_empty() {
                    assert_eq!(sent.len(), size, "{difficulty:?}: before all have left");
                    assert_eq!(attacks, sent, "{difficulty:?}: not together");
                    break;
                }
            }
            // The next army is a new one.
            sim.soldiers.retain(|man| !sent.contains(&man.squad));
            sim.squads.retain(|squad| !sent.contains(&squad.id));
        }
    }
}

/// One squad does not get away from its place, as if it hung somewhere.
#[test]
fn a_squad_that_hangs_does_not_hold_the_others_up() {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 5);
    let ids = [0; 2].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
    sim.tick = HARD.data().first_feud;
    while marching(&sim).0.is_empty() {
        assert!(
            sim.tick < 10 * MINUTE && sim.winner.is_none(),
            "nobody marches"
        );
        sim.tick();
    }
    let (first, began) = (*marching(&sim).0.first().expect("one"), sim.tick);
    let other = ids.into_iter().find(|&id| id != first).expect("two");
    let anchor = sim.squad(first).expect("squad").anchor;
    let men: Vec<(i32, Point)> = sim
        .soldiers
        .iter()
        .filter(|man| man.squad == first)
        .map(|man| (man.id, man.pos))
        .collect();
    let mut orders = BTreeSet::new();
    while marching(&sim).1.is_empty() {
        assert!(sim.tick <= began + 2 * MINUTE + 20, "they wait for ever");
        sim.tick();
        for squad in sim.squads.iter_mut().filter(|squad| squad.id == first) {
            squad.anchor = anchor;
            orders.insert((squad.target.x, squad.target.y));
        }
        for man in &mut sim.soldiers {
            if let Some((_, place)) = men.iter().find(|(id, _)| *id == man.id) {
                man.pos = *place;
            }
        }
        if sim.tick == began + 2 * HARD.data().think_ticks {
            assert!(marching(&sim).0.contains(&other), "the other one waits");
        }
    }
    let home = center(&sim, 1);
    assert!(
        !sim.squad(other)
            .expect("squad")
            .anchor
            .within(home, 15 * UNIT)
    );
    assert_eq!(orders.len(), 2, "one place to gather and one to storm");
}

/// A squad that cannot go anywhere refuses the order. Nobody waits for it.
#[test]
fn a_squad_that_is_shut_in_does_not_hold_the_others_up() {
    let mut sim = poor(HARD);
    let home = center(&sim, 1);
    let place = before_castle(&sim, 1, 5);
    let shut_in = sim.spawn_squad(1, Troop::Spearman, common::meadow(&sim));
    let (x, y) = sim.squad(shut_in).expect("squad").anchor.tile();
    for row in y - 4..=y + 4 {
        for column in x - 4..=x + 4 {
            if (row - y).abs() == 4 || (column - x).abs() == 4 {
                sim.put_piece(0, column, row, WallPart::Wall);
            }
        }
    }
    let other = sim.spawn_squad(1, Troop::Spearman, place);
    sim.tick = HARD.data().first_feud;
    while marching(&sim).0.is_empty() {
        assert!(
            sim.tick < 10 * MINUTE && sim.winner.is_none(),
            "nobody marches"
        );
        sim.tick();
    }
    assert!(marching(&sim).0.contains(&other));
    let began = sim.tick;
    while marching(&sim).1.is_empty() {
        sim.tick();
        assert!(sim.tick < began + 2 * MINUTE - 100, "they wait for it");
    }
    assert!(
        !sim.squad(other)
            .expect("squad")
            .anchor
            .within(home, 15 * UNIT)
    );
}

/// The next feud begins after so many steps.
fn feud_at(sim: &mut Sim, ticks: i32) {
    sim.opponent.as_mut().expect("computer").feud = Some(sim.tick + ticks);
}

fn order_of(sim: &Sim, id: i32) -> Order {
    sim.squad(id).expect("squad").order
}

/// Runs until squads storm. Returns how far each of them is from its own castle at that time.
fn storm_begins(sim: &mut Sim, ids: &[i32]) -> Vec<i32> {
    let castle = sim.castle(0).expect("castle").id;
    let until = sim.tick + 6 * MINUTE;
    let storms = |sim: &Sim| {
        ids.iter().any(|&id| {
            let squad = sim.squad(id).expect("squad");
            squad.order == Order::Attack && squad.goal == Some(Foe::Building(castle))
        })
    };
    while !storms(sim) {
        assert!(sim.tick < until && sim.winner.is_none(), "no storm");
        sim.tick();
    }
    let home = center(sim, 1);
    let ways = ids.iter().map(|&id| {
        let squad = sim.squad(id).expect("squad");
        squad.anchor.dist(home) / UNIT
    });
    ways.collect()
}

/// Whoever still fights at home when the army sets out was never sent. He gathers with the
/// others all the same, instead of storming alone from his own castle.
#[test]
fn whoever_still_fights_at_home_gathers_with_the_others() {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 5);
    let ids = [0; 2].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
    let there = before_castle(&sim, 1, 12);
    let foe = camp(&mut sim, &[Troop::Archer], there)[0];
    for id in ids {
        sim.command(1, command::ATTACK_SQUAD, id, foe, 0, 0);
    }
    feud_at(&mut sim, 1);
    common::run(&mut sim, 1);
    assert!(ids.iter().all(|&id| order_of(&sim, id) == Order::Attack));
    // The enemy is gone, and with him the work at home.
    sim.soldiers.retain(|man| man.squad != foe);
    sim.squads.retain(|squad| squad.id != foe);
    let ways = storm_begins(&mut sim, &ids);
    assert!(ways.iter().all(|&way| way > 15), "from home: {ways:?}");
}

/// An army that would be called back at once does not set out. Its feud is not lost.
#[test]
fn an_announced_army_waits_until_its_castle_is_safe() {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 5);
    let ids = [0; 3].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
    let there = before_castle(&sim, 1, 15);
    let foes = camp(&mut sim, &[Troop::FootKnight; 6], there);
    feud_at(&mut sim, 20);
    let from = sim.tick;
    while sim.tick < from + 300 {
        sim.tick();
        assert!(marching(&sim).0.is_empty(), "sets out at {}", sim.tick);
    }
    sim.soldiers.retain(|man| !foes.contains(&man.squad));
    sim.squads.retain(|squad| !foes.contains(&squad.id));
    common::run(&mut sim, 60);
    let away = marching(&sim).0;
    assert!(ids.iter().any(|id| away.contains(id)), "the feud is lost");
}

/// A siege without end does not keep a feud open for ever. It is announced anew later.
#[test]
fn a_feud_is_called_off_when_the_danger_lasts() {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 5);
    for _ in 0..2 {
        sim.spawn_squad(1, Troop::Spearman, place);
    }
    let there = before_castle(&sim, 1, 16);
    camp(&mut sim, &[Troop::FootKnight; 6], there);
    feud_at(&mut sim, 1);
    common::run(&mut sim, 2 * MINUTE - 20);
    let feud = |sim: &Sim| sim.opponent.as_ref().expect("computer").feud;
    assert!(feud(&sim).is_some());
    common::run(&mut sim, 40);
    assert_eq!(feud(&sim), None);
}

/// Neither a squad on the run nor a last man calls an army home or keeps it there.
#[test]
fn nobody_stays_at_home_for_the_beaten() {
    for flees in [true, false] {
        let mut sim = poor(HARD);
        let place = before_castle(&sim, 1, 5);
        let ids = [0; 2].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
        let there = before_castle(&sim, 1, 16);
        let foe = camp(&mut sim, &[Troop::FootKnight], there)[0];
        if !flees {
            let last = sim.soldiers.iter().find(|man| man.squad == foe);
            let last = last.expect("a man").id;
            sim.soldiers
                .retain(|man| man.squad != foe || man.id == last);
        }
        let keep = |sim: &mut Sim| {
            let mut squads = sim.squads.iter_mut();
            let squad = squads.find(|squad| squad.id == foe).expect("squad");
            squad.flees = flees;
            squad.morale = if flees { 0 } else { 100 };
            squad.anchor = there;
            for man in sim.soldiers.iter_mut().filter(|man| man.squad == foe) {
                man.pos = there;
                man.hp = Troop::FootKnight.data().hp;
            }
        };
        feud_at(&mut sim, 10);
        for _ in 0..60 {
            keep(&mut sim);
            sim.tick();
        }
        let orders = ids.map(|id| order_of(&sim, id));
        assert!(!orders.contains(&Order::Retreat), "{flees}: {orders:?}");
        assert!(!marching(&sim).0.is_empty(), "{flees}: nobody sets out");
    }
}

/// Two squads before a castle that nobody defends, and an enemy before their own.
fn exchange(guards: usize) -> (Sim, [i32; 2]) {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 5);
    let ids = [0; 2].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
    feud_at(&mut sim, 1);
    let there = center(&sim, 0);
    let is_there = |sim: &Sim| {
        ids.iter().any(|&id| {
            let squad = sim.squad(id).expect("squad");
            squad.order == Order::Attack && squad.anchor.within(there, 10 * UNIT)
        })
    };
    while !is_there(&sim) {
        assert!(
            sim.tick < 10 * MINUTE && sim.winner.is_none(),
            "nobody storms"
        );
        sim.tick();
    }
    let place = Point::new(there.x, there.y - 6 * UNIT);
    camp(&mut sim, &vec![Troop::FootKnight; guards], place);
    let place = before_castle(&sim, 1, 13);
    camp(&mut sim, &[Troop::FootKnight; 2], place);
    common::run(&mut sim, 11);
    (sim, ids)
}

/// Whoever is about to take the hostile castle does not turn round for his own.
#[test]
fn a_storm_at_an_open_castle_is_not_called_back() {
    let (sim, ids) = exchange(0);
    for id in ids {
        assert_ne!(order_of(&sim, id), Order::Retreat);
    }
}

#[test]
fn a_storm_at_a_well_defended_castle_is_called_back() {
    let (sim, ids) = exchange(4);
    for id in ids {
        let order = sim.squad(id).map(|squad| squad.order);
        assert!(matches!(order, None | Some(Order::Retreat)), "{order:?}");
    }
}

/// Archers out of reach do not lure the weaker side out again and again.
#[test]
fn whoever_is_outnumbered_does_not_run_to_and_fro() {
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        let mut sim = poor(difficulty);
        let place = before_castle(&sim, 1, 8);
        let id = sim.spawn_squad(1, Troop::Spearman, place);
        let place = before_castle(&sim, 1, 15);
        let kinds = [Troop::Archer, Troop::FootKnight, Troop::FootKnight];
        camp(&mut sim, &kinds, place);
        let mut turns = 0;
        let mut before = Order::Idle;
        for _ in 0..MINUTE {
            sim.tick();
            let order = order_of(&sim, id);
            turns += i32::from(order == Order::Retreat && before != Order::Retreat);
            before = order;
        }
        assert!(turns <= 2, "{difficulty:?}: called back {turns} times");
        assert_eq!(order_of(&sim, id), Order::Hold, "{difficulty:?}");
        let men = sim.soldiers.iter().filter(|man| man.squad == id).count();
        assert!(men >= 6, "{difficulty:?}: {men} are left");
    }
}

/// The order to stay ends with the danger.
#[test]
fn whoever_waited_at_the_castle_is_free_again_afterwards() {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 6);
    let id = sim.spawn_squad(1, Troop::Spearman, place);
    let place = before_castle(&sim, 1, 16);
    let foes = camp(&mut sim, &[Troop::FootKnight; 4], place);
    common::run(&mut sim, 100);
    assert_eq!(order_of(&sim, id), Order::Hold);
    let (first, others) = foes.split_first().expect("four");
    sim.soldiers.retain(|man| !others.contains(&man.squad));
    sim.squads.retain(|squad| !others.contains(&squad.id));
    for _ in 0..2 {
        sim.spawn_squad(1, Troop::Spearman, center(&sim, 1));
    }
    common::run(&mut sim, 12);
    assert!(goes_for_a_squad(&sim, id), "help has come");
    sim.soldiers.retain(|man| man.squad != *first);
    sim.squads.retain(|squad| squad.id != *first);
    common::run(&mut sim, 60);
    assert_ne!(order_of(&sim, id), Order::Hold);
}

/// Whoever was told to stay goes for nobody by himself.
#[test]
fn even_the_weaker_side_is_sent_against_whoever_stands_at_the_castle() {
    let sent = |tiles: i32| {
        let mut sim = poor(HARD);
        let home = center(&sim, 1);
        let place = Point::new(home.x, home.y - 6 * UNIT);
        let id = sim.spawn_squad(1, Troop::Spearman, place);
        let there = before_castle(&sim, 1, 15);
        camp(&mut sim, &[Troop::FootKnight; 4], there);
        common::run(&mut sim, 100);
        assert_eq!(order_of(&sim, id), Order::Hold);
        let there = before_castle(&sim, 1, tiles);
        camp(&mut sim, &[Troop::FootKnight], there);
        common::run(&mut sim, 11);
        is_sent_out(&sim, id)
    };
    assert!(sent(8), "not even at the castle");
    assert!(!sent(14), "goes out against a stronger enemy");
}

/// Nobody is there to set out yet: the feud waits for him as well.
#[test]
fn a_feud_waits_until_somebody_can_go() {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 5);
    let ids = [0; 2].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
    let tired = |sim: &mut Sim, morale: i32| {
        for squad in sim
            .squads
            .iter_mut()
            .filter(|squad| ids.contains(&squad.id))
        {
            squad.morale = morale;
        }
    };
    feud_at(&mut sim, 5);
    for _ in 0..100 {
        tired(&mut sim, 40);
        sim.tick();
    }
    tired(&mut sim, 100);
    common::run(&mut sim, 20);
    assert!(!marching(&sim).0.is_empty(), "the feud is lost");
}

/// Three squads of spearmen have odds of 137 against three of knights and of 77 against four.
#[test]
fn whoever_is_only_a_little_weaker_waits_as_well() {
    for (knights, goes_out) in [(3, true), (4, false)] {
        let mut sim = poor(HARD);
        let home = center(&sim, 1);
        // Where nobody sees the enemy by himself, he is told what to do at once.
        let place = Point::new(home.x, home.y - 6 * UNIT);
        let ids = [0; 3].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
        for &id in &ids {
            sim.command(1, command::HOLD, id, 1, 0, 0);
        }
        let there = before_castle(&sim, 1, 15);
        camp(&mut sim, &vec![Troop::FootKnight; knights], there);
        common::run(&mut sim, 11);
        for id in ids {
            assert_eq!(is_sent_out(&sim, id), goes_out, "{knights}");
        }
    }
}

/// A squad of the computer that is outnumbered, eight tiles from the middle of its castle, after `prepare`.
fn outnumbered(kind: Troop, prepare: impl Fn(&mut Sim, i32)) -> (Sim, i32) {
    let mut sim = poor(HARD);
    let place = before_castle(&sim, 1, 8);
    let id = sim.spawn_squad(1, kind, place);
    prepare(&mut sim, id);
    let there = before_castle(&sim, 1, 16);
    camp(&mut sim, &[Troop::FootKnight; 6], there);
    common::run(&mut sim, 11);
    (sim, id)
}

/// Whoever holds the wall is worth more there than under the arrows of the castle.
#[test]
fn nobody_calls_the_guard_from_the_wall() {
    let (sim, id) = outnumbered(Troop::Archer, |sim, id| {
        let (x, y) = before_castle(sim, 1, 8).tile();
        for column in x - 4..=x + 4 {
            sim.put_piece(1, column, y - 2, WallPart::Wall);
        }
        let to = Point::tile_center(x, y - 2);
        sim.command(1, command::MOVE, id, to.x, to.y, 0);
        common::run(sim, 250);
        assert!(!sim.walls.up.is_empty(), "nobody on the wall");
    });
    let order = order_of(&sim, id);
    assert!(!matches!(order, Order::Retreat | Order::Hold), "{order:?}");
}

#[test]
fn nobody_calls_a_crew_from_its_gear() {
    let (sim, id) = outnumbered(Troop::Sapper, |sim, id| {
        let place = sim.squad(id).expect("squad").anchor;
        sim.put_gear(1, GearKind::Sling, place, id, 0);
    });
    let order = order_of(&sim, id);
    assert!(!matches!(order, Order::Retreat | Order::Hold), "{order:?}");
    assert_eq!(sim.walls.craft.gear[0].squad, id, "left alone");
}

/// Gear before the castle has to go, even if its guards are stronger.
#[test]
fn nobody_calls_back_whoever_goes_for_hostile_gear() {
    let (mut sim, id) = outnumbered(Troop::Spearman, |sim, id| {
        // So that he does not run at somebody by himself before he is told.
        sim.command(1, command::HOLD, id, 1, 0, 0);
        let place = before_castle(sim, 1, 17);
        let crew = camp(sim, &[Troop::Sapper], place)[0];
        sim.put_gear(0, GearKind::Sling, place, crew, 0);
    });
    let goes = |sim: &Sim| {
        let squad = sim.squad(id);
        squad.is_some_and(|squad| matches!(squad.goal, Some(Foe::Gear(_))))
    };
    assert!(goes(&sim), "{:?}", sim.squad(id));
    common::run(&mut sim, 10);
    assert!(goes(&sim), "{:?}", sim.squad(id));
}

// ---- Late matches ----

/// Before minute 25 the weaker side waits at its castle, later both sides stake everything, so
/// that a match ends before the castles decay.
#[test]
fn from_minute_25_on_the_weaker_side_goes_out_as_well() {
    for (minute, goes) in [(24, false), (25, true)] {
        let mut sim = poor(HARD);
        sim.tick = minute * MINUTE;
        let place = before_castle(&sim, 1, 5);
        let ids = [0; 2].map(|_| sim.spawn_squad(1, Troop::Spearman, place));
        let place = before_castle(&sim, 1, 15);
        camp(&mut sim, &[Troop::FootKnight; 4], place);
        let home = center(&sim, 1);
        let mut has_gone = false;
        for _ in 0..200 {
            sim.tick();
            has_gone |= ids.iter().filter_map(|&id| sim.squad(id)).any(|squad| {
                // Farther than whoever runs out by himself until the computer thinks again.
                !squad.anchor.within(home, 11 * UNIT)
            });
        }
        assert_eq!(has_gone, goes, "minute {minute}");
    }
}

#[test]
fn from_minute_25_on_nobody_calls_the_army_home() {
    for (minute, comes_home) in [(24, true), (25, false)] {
        let (mut sim, ids) = on_campaign();
        sim.tick = minute * MINUTE;
        let place = before_castle(&sim, 1, 13);
        camp(&mut sim, &[Troop::FootKnight; 2], place);
        common::run(&mut sim, 11);
        let home = ids
            .iter()
            .filter(|&&id| sim.squad(id).expect("squad").order == Order::Retreat);
        assert_eq!(
            home.count(),
            if comes_home { 2 } else { 0 },
            "minute {minute}"
        );
    }
}

/// Two squads of spearmen have odds of 15 against six of knights, and of 8 against eight.
#[test]
fn from_minute_25_on_an_army_goes_home_only_from_worse_odds() {
    for (minute, knights, goes_home) in [(24, 6, true), (25, 6, false), (25, 8, true)] {
        let (mut sim, ids) = on_campaign();
        sim.tick = minute * MINUTE;
        for id in ids {
            let anchor = sim.squad(id).expect("squad").anchor;
            for _ in 0..knights / 2 {
                sim.spawn_squad(
                    0,
                    Troop::FootKnight,
                    Point::new(anchor.x, anchor.y + 2 * UNIT),
                );
            }
        }
        // No danger for the castle, only for whoever is on his way.
        common::run(&mut sim, 11);
        let home = ids
            .iter()
            .filter_map(|&id| sim.squad(id))
            .filter(|squad| squad.order == Order::Retreat && !squad.flees);
        assert_eq!(home.count() == 2, goes_home, "minute {minute}, {knights}");
    }
}
