//! Filling up, merging and dismissing squads.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{
    Difficulty, FULL_MORALE, HOME_REACH, IRON, Kind, MERGE_REACH, Order, Reason, SECOND, Troop,
    WOOD, command,
};
use auenzwist_sim::math::{Point, UNIT};
use common::{SEED, meadow, quiet, rich, run};

fn before_castle(sim: &Sim, player: usize) -> Point {
    let castle = sim.castle(player).expect("castle");
    let half = castle.kind.data().size * UNIT / 2;
    let center = castle.center();
    Point::new(center.x, center.y + half + 2 * UNIT)
}

/// Takes men out of a squad as if they had fallen long ago.
fn thin_out(sim: &mut Sim, squad: i32, left: usize) {
    let mut kept = 0;
    sim.soldiers.retain(|soldier| {
        kept += usize::from(soldier.squad == squad);
        soldier.squad != squad || kept <= left
    });
}

fn men(sim: &Sim, squad: i32) -> usize {
    sim.soldiers.iter().filter(|s| s.squad == squad).count()
}

/// A weak squad before the castle, plenty of goods, and residents besides the soldiers.
fn weak(kind: Troop, left: usize, civilians: i32) -> (Sim, i32) {
    let mut sim = rich(SEED);
    let place = before_castle(&sim, 0);
    let id = sim.spawn_squad(0, kind, place);
    thin_out(&mut sim, id, left);
    sim.players[0].residents = left as i32 + civilians;
    (sim, id)
}

fn refill(sim: &mut Sim, squad: i32) -> Reason {
    sim.command(0, command::REFILL, squad, 0, 0, 0)
}

fn assert_sorted(sim: &Sim) {
    assert!(sim.soldiers.is_sorted_by_key(|soldier| soldier.squad));
    let mut ids: Vec<i32> = sim.soldiers.iter().map(|soldier| soldier.id).collect();
    ids.sort_unstable();
    ids.dedup();
    assert_eq!(ids.len(), sim.soldiers.len());
}

#[test]
fn missing_men_come_one_by_one_for_their_share_of_the_price() {
    for &kind in Troop::ALL {
        let data = kind.data();
        let (mut sim, id) = weak(kind, 3, 40);
        let residents = sim.players[0].residents;
        assert_eq!(refill(&mut sim, id), Reason::Ok);
        assert_eq!(men(&sim, id), 3, "nobody comes at once");
        let mut before = 3;
        let mut arrivals = Vec::new();
        for _ in 0..data.train_ticks + SECOND {
            sim.tick();
            let now = men(&sim, id);
            assert!(now - before <= 1);
            if now > before {
                arrivals.push(sim.tick);
            }
            before = now;
        }
        assert_eq!(men(&sim, id) as i32, data.figures, "{kind:?}");
        let pace = data.train_ticks / data.figures;
        assert!(arrivals.windows(2).all(|two| two[1] - two[0] == pace));
        assert_sorted(&sim);
        assert!(sim.squad(id).expect("squad").refill.is_none(), "finished");
        for (good, cost) in data.cost.into_iter().enumerate().filter(|(at, _)| *at != 3) {
            let share = cost - cost * 3 / data.figures;
            assert_eq!(sim.players[0].spent[good], share, "{kind:?}, good {good}");
        }
        // They were residents before, now they are soldiers.
        assert!(sim.players[0].residents >= residents - 1);
        assert_eq!(sim.players[0].fallen, 0);
        // The new men take their place in the formation.
        run(&mut sim, 100);
        let anchor = sim.squad(id).expect("squad").anchor;
        assert!(sim.soldiers.iter().all(|s| s.pos.within(anchor, 4 * UNIT)));
    }
}

#[test]
fn every_single_man_costs_something() {
    for &kind in Troop::ALL {
        for present in 0..kind.data().figures {
            let price: i32 = kind.price_of_next_man(present).iter().sum();
            assert!(price > 0, "{kind:?}, {present}");
        }
    }
}

#[test]
fn refilling_is_refused_with_the_matching_reason() {
    let (mut sim, id) = weak(Troop::Spearman, 12, 40);
    assert_eq!(refill(&mut sim, id), Reason::SquadFull);
    thin_out(&mut sim, id, 5);
    assert_eq!(refill(&mut sim, 9999), Reason::UnknownTarget);
    assert_eq!(
        sim.command(1, command::REFILL, id, 0, 0, 0),
        Reason::NotYours
    );

    let goods = std::mem::take(&mut sim.players[0].goods);
    assert_eq!(refill(&mut sim, id), Reason::NotEnoughGoods);
    sim.players[0].goods = goods;
    let residents = std::mem::replace(&mut sim.players[0].residents, 5);
    assert_eq!(refill(&mut sim, id), Reason::NotEnoughResidents);
    sim.players[0].residents = residents;

    let anchor = sim.squad(id).expect("squad").anchor;
    sim.command(0, command::MOVE, id, anchor.x, anchor.y + 8 * UNIT, 0);
    assert_eq!(refill(&mut sim, id), Reason::SquadBusy);

    let place = meadow(&sim);
    let far = sim.spawn_squad(0, Troop::Spearman, place);
    thin_out(&mut sim, far, 5);
    assert_eq!(refill(&mut sim, far), Reason::NotNearHome);
}

#[test]
fn refilling_ends_when_the_squad_leaves_or_is_told_to_stop() {
    let (mut sim, id) = weak(Troop::Spearman, 4, 40);
    refill(&mut sim, id);
    run(&mut sim, 25);
    assert_eq!(men(&sim, id), 5);
    let place = meadow(&sim);
    sim.command(0, command::MOVE, id, place.x, place.y, 0);
    run(&mut sim, 200);
    assert_eq!(men(&sim, id), 5);
    assert!(sim.squad(id).expect("squad").refill.is_none());

    let (mut sim, id) = weak(Troop::Spearman, 4, 40);
    refill(&mut sim, id);
    // Holding the place does not mean leaving.
    sim.command(0, command::HOLD, id, 1, 0, 0);
    run(&mut sim, 25);
    assert_eq!(men(&sim, id), 5);
    assert_eq!(sim.command(0, command::REFILL, id, 1, 0, 0), Reason::Ok);
    run(&mut sim, 100);
    assert_eq!(men(&sim, id), 5);
}

#[test]
fn refilling_waits_for_goods_and_goes_on_by_itself() {
    let (mut sim, id) = weak(Troop::FootKnight, 2, 30);
    refill(&mut sim, id);
    sim.players[0].goods[IRON] = 5;
    run(&mut sim, 200);
    assert_eq!(men(&sim, id), 3);
    assert_eq!(sim.players[0].goods[IRON], 0);
    let state = sim.squad(id).expect("squad").refill.clone().expect("waits");
    assert_eq!(state.waits_for, Reason::NotEnoughGoods);
    sim.players[0].goods[IRON] = 100;
    run(&mut sim, 20);
    assert_eq!(men(&sim, id), 4);
}

#[test]
fn nobody_joins_a_squad_in_battle() {
    let (mut sim, id) = weak(Troop::Spearman, 6, 40);
    let place = before_castle(&sim, 0);
    sim.spawn_squad(1, Troop::FootKnight, Point::new(place.x, place.y + UNIT));
    refill(&mut sim, id);
    let mut before = men(&sim, id);
    let mut fought = false;
    for _ in 0..100 {
        sim.tick();
        let now = men(&sim, id);
        fought |= now < before;
        assert!(now <= before);
        before = now;
    }
    assert!(fought);
    if sim.squad(id).is_some() {
        assert_eq!(refill(&mut sim, id), Reason::SquadBusy);
    }
}

#[test]
fn a_barracks_far_from_the_castle_fills_squads_as_well() {
    let mut sim = rich(SEED);
    let castle = sim.castle(0).expect("castle").clone();
    let (x, y) = (0..96 * 96)
        .map(|tile| (tile % 96, tile / 96))
        .filter(|&(x, y)| sim.can_place(0, Kind::Barracks.id(), x, y, 0) == Reason::Ok)
        .max_by_key(|&(x, y)| Point::tile_center(x, y).dist2(castle.center()))
        .expect("place");
    let id = sim.add_building(0, Kind::Barracks, x, y, 0, false);
    let barracks = sim.building(id).expect("barracks").center();
    let squad = sim.spawn_squad(
        0,
        Troop::Archer,
        Point::new(barracks.x, barracks.y + 2 * UNIT),
    );
    let anchor = sim.squad(squad).expect("squad").anchor;
    assert!(anchor.dist(castle.nearest_point(anchor)) > HOME_REACH);
    thin_out(&mut sim, squad, 5);
    sim.players[0].residents = 40;
    assert_eq!(refill(&mut sim, squad), Reason::NotNearHome, "still a site");

    sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    sim.add_building(0, Kind::Barracks, x, y, 0, true);
    assert_eq!(refill(&mut sim, squad), Reason::Ok);
    run(&mut sim, 30);
    assert_eq!(men(&sim, squad), 6);
    let near = sim
        .soldiers
        .iter()
        .all(|s| s.pos.within(barracks, 8 * UNIT));
    assert!(near, "the new man comes out of the barracks");
}

/// Two squads side by side on a meadow, with so many men left.
fn pair(kinds: [Troop; 2], left: [usize; 2], gap: i32) -> (Sim, [i32; 2]) {
    let mut sim = quiet(SEED);
    let middle = meadow(&sim);
    let ids = [0, 1].map(|at| {
        let x = middle.x + (2 * at as i32 - 1) * gap / 2;
        let id = sim.spawn_squad(0, kinds[at], Point::new(x, middle.y));
        thin_out(&mut sim, id, left[at]);
        id
    });
    sim.players[0].residents = 60;
    (sim, ids)
}

fn merge(sim: &mut Sim, [a, b]: [i32; 2]) -> Reason {
    sim.command(0, command::MERGE, a, b, 0, 0)
}

#[test]
fn two_weak_squads_become_one() {
    let (mut sim, ids) = pair([Troop::Spearman; 2], [5, 4], 4 * UNIT);
    sim.squads[0].morale = 90;
    sim.squads[1].morale = 45;
    let known: Vec<i32> = sim.soldiers.iter().map(|soldier| soldier.id).collect();
    assert_eq!(merge(&mut sim, ids), Reason::Ok);
    assert_eq!(men(&sim, ids[0]), 9);
    assert!(sim.squad(ids[1]).is_none());
    assert_eq!(sim.squad(ids[0]).expect("squad").morale, 70);
    assert!(
        sim.soldiers
            .iter()
            .all(|soldier| known.contains(&soldier.id))
    );
    assert_sorted(&sim);
    assert_eq!((sim.players[0].residents, sim.players[0].fallen), (60, 0));
    run(&mut sim, 100);
    let anchor = sim.squad(ids[0]).expect("squad").anchor;
    assert!(sim.soldiers.iter().all(|s| s.pos.within(anchor, 3 * UNIT)));
}

/// Nobody finds room in a full yard before a barracks, so such squads do happen.
#[test]
fn two_squads_without_men_become_one_as_well() {
    let (mut sim, ids) = pair([Troop::Spearman; 2], [0, 0], UNIT);
    assert_eq!(merge(&mut sim, ids), Reason::Ok);
    assert!(sim.squad(ids[1]).is_none());
    assert_eq!(sim.squad(ids[0]).expect("squad").morale, FULL_MORALE);
}

#[test]
fn surplus_men_stay_in_the_second_squad() {
    // Also when the squad that gives is the older one.
    for swap in [false, true] {
        let (mut sim, mut ids) = pair([Troop::Archer; 2], [7, 7], 4 * UNIT);
        if swap {
            ids.reverse();
        }
        assert_eq!(merge(&mut sim, ids), Reason::Ok);
        assert_eq!((men(&sim, ids[0]), men(&sim, ids[1])), (10, 4));
        assert_sorted(&sim);
        run(&mut sim, 50);
        assert_eq!(sim.squads.len(), 2);
    }
}

#[test]
fn merging_is_refused_with_the_matching_reason() {
    let (mut sim, [a, b]) = pair([Troop::Spearman; 2], [5, 5], 4 * UNIT);
    assert_eq!(merge(&mut sim, [a, a]), Reason::UnknownTarget);
    assert_eq!(merge(&mut sim, [a, 9999]), Reason::UnknownTarget);
    assert_eq!(sim.command(1, command::MERGE, a, b, 0, 0), Reason::NotYours);
    sim.command(0, command::RETREAT, b, 0, 0, 0);
    assert_eq!(merge(&mut sim, [a, b]), Reason::SquadBusy);

    let (mut sim, ids) = pair([Troop::Spearman, Troop::Archer], [5, 5], 4 * UNIT);
    assert_eq!(merge(&mut sim, ids), Reason::DifferentTroops);
    let (mut sim, ids) = pair([Troop::Spearman; 2], [12, 5], 4 * UNIT);
    assert_eq!(merge(&mut sim, ids), Reason::SquadFull);
    let (mut sim, ids) = pair([Troop::Spearman; 2], [5, 5], MERGE_REACH + 3 * UNIT);
    assert_eq!(merge(&mut sim, ids), Reason::SquadsTooFarApart);

    let (mut sim, [a, b]) = pair([Troop::Spearman; 2], [5, 5], 4 * UNIT);
    let place = sim.squad(b).expect("squad").anchor;
    let enemy = sim.spawn_squad(1, Troop::Spearman, Point::new(place.x + 2 * UNIT, place.y));
    run(&mut sim, 20);
    assert_eq!(merge(&mut sim, [a, b]), Reason::SquadBusy);
    assert_eq!(
        sim.command(0, command::MERGE, a, enemy, 0, 0),
        Reason::NotYours
    );
}

#[test]
fn arrows_still_hit_when_men_have_changed_the_squad() {
    let (mut sim, [a, target]) = pair([Troop::Spearman; 2], [4, 12], 4 * UNIT);
    let place = sim.squad(a).expect("squad").anchor;
    let youngest = sim.spawn_squad(0, Troop::Spearman, place);
    thin_out(&mut sim, youngest, 8);
    // Now the youngest men stand before older ones in the list.
    assert_eq!(merge(&mut sim, [a, youngest]), Reason::Ok);
    assert!(!sim.soldiers.is_sorted_by_key(|soldier| soldier.id));
    sim.command(0, command::HOLD, target, 1, 0, 0);
    let place = sim.squad(target).expect("squad").anchor;
    let archers = sim.spawn_squad(1, Troop::Archer, Point::new(place.x + 6 * UNIT, place.y));
    sim.command(1, command::ATTACK_SQUAD, archers, target, 0, 0);
    let hp = |sim: &Sim| -> i32 {
        let men = sim.soldiers.iter().filter(|s| s.squad == target);
        men.map(|soldier| soldier.hp).sum()
    };
    let before = hp(&sim);
    run(&mut sim, 60);
    assert!(before - hp(&sim) > 100, "{before}, {}", hp(&sim));
}

#[test]
fn enemies_follow_the_men_into_the_new_squad() {
    let (mut sim, [a, b]) = pair([Troop::Spearman; 2], [5, 5], 4 * UNIT);
    let place = meadow(&sim);
    let enemy = sim.spawn_squad(1, Troop::Spearman, Point::new(place.x, place.y + 12 * UNIT));
    sim.command(1, command::ATTACK_SQUAD, enemy, b, 0, 0);
    assert_eq!(merge(&mut sim, [a, b]), Reason::Ok);
    sim.tick();
    let enemy = sim.squad(enemy).expect("enemy");
    assert_eq!(enemy.order, Order::Attack);
}

#[test]
fn dismissed_soldiers_become_residents_again() {
    let (mut sim, id) = weak(Troop::Spearman, 9, 10);
    let residents = sim.players[0].residents;
    let free = sim.snapshot()[10 + 7];
    assert_eq!(sim.command(0, command::DISMISS, id, 0, 0, 0), Reason::Ok);
    assert!(sim.squads.is_empty() && sim.soldiers.is_empty());
    assert_eq!(sim.players[0].residents, residents);
    assert_eq!(sim.players[0].fallen, 0);
    assert_eq!(sim.snapshot()[10 + 7], free + 9);
    run(&mut sim, 20);
}

#[test]
fn dismissing_is_possible_only_in_peace_at_the_own_castle() {
    let mut sim = quiet(SEED);
    let place = meadow(&sim);
    let far = sim.spawn_squad(0, Troop::Spearman, place);
    let dismiss = |sim: &mut Sim, id: i32| sim.command(0, command::DISMISS, id, 0, 0, 0);
    assert_eq!(dismiss(&mut sim, far), Reason::NotNearCastle);
    assert_eq!(dismiss(&mut sim, 9999), Reason::UnknownTarget);
    let home = before_castle(&sim, 0);
    let near = sim.spawn_squad(0, Troop::Spearman, home);
    let enemy = sim.spawn_squad(1, Troop::Spearman, Point::new(home.x, home.y + UNIT));
    assert_eq!(dismiss(&mut sim, enemy), Reason::NotYours);
    run(&mut sim, 30);
    assert_eq!(dismiss(&mut sim, near), Reason::SquadBusy);
    assert!(sim.squad(near).is_some());
}

#[test]
fn the_computer_fills_its_squads_up() {
    let mut sim = Sim::new(SEED, Difficulty::Easy);
    let place = before_castle(&sim, 1);
    let id = sim.spawn_squad(1, Troop::Spearman, place);
    thin_out(&mut sim, id, 5);
    sim.players[1].residents = 40;
    sim.players[1].goods = [200; 5];
    let before = sim.players[1].received[WOOD] - sim.players[1].spent[WOOD];
    for _ in 0..400 {
        sim.tick();
    }
    assert_eq!(men(&sim, id), 12);
    let player = &sim.players[1];
    // Nothing is given to it for free.
    assert_eq!(
        200 + player.received[WOOD] - player.spent[WOOD] - before,
        player.goods[WOOD]
    );
}

#[test]
fn the_snapshot_lists_running_refills_behind_the_events() {
    let (mut sim, id) = weak(Troop::Spearman, 4, 40);
    let usual = |words: &[i32]| {
        10 + words[3] * 15
            + words[4] * 17
            + words[5] * 13
            + words[6] * 9
            + words[7] * 6
            + words[8] * 5
    };
    let words = sim.snapshot().to_vec();
    assert_eq!(words.len() as i32, usual(&words));
    refill(&mut sim, id);
    run(&mut sim, 10);
    let words = sim.snapshot().to_vec();
    let start = usual(&words) as usize;
    assert_eq!(words[start..], [id, 500, 0]);
    sim.players[0].goods[WOOD] = 0;
    run(&mut sim, 15);
    let words = sim.snapshot().to_vec();
    let start = usual(&words) as usize;
    assert_eq!(words[start..], [id, 1000, Reason::NotEnoughGoods.id()]);
}

#[test]
fn a_morale_never_leaves_its_limits() {
    let (mut sim, ids) = pair([Troop::Spearman; 2], [11, 12], 4 * UNIT);
    merge(&mut sim, ids);
    assert_eq!(sim.squad(ids[0]).expect("squad").morale, FULL_MORALE);
}
