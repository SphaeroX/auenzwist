//! The store sets a limit to every good but coins. A load that somebody already carries is put
//! on top so that nothing vanishes, but nobody can fill the store without end that way.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Goods, Kind, Reason, Stall, Troop, WOOD, command};
use auenzwist_sim::map::Land;

/// Only the castle stores something here.
const LIMIT: i32 = 200;
const WOODCUTTERS: i32 = 3;
/// Three men with five pieces of wood each.
const LOADS: i32 = WOODCUTTERS * 3 * 5;

fn town() -> (Sim, i32) {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, 5, None);
    let mut put = |kind: Kind| {
        let (x, y) = sim.find_place(0, kind).expect("place");
        sim.add_building(0, kind, x, y, 0, true)
    };
    for _ in 0..WOODCUTTERS {
        put(Kind::Woodcutter);
    }
    let barracks = put(Kind::Barracks);
    sim.players[0].goods = [LIMIT - 10, 0, 0, 150, 150];
    (sim, barracks)
}

fn call_up(sim: &mut Sim, barracks: i32) {
    let men = Troop::Spearman.id();
    let answer = sim.command(0, command::TRAIN, barracks, men, 0, 0);
    assert_eq!(answer, Reason::Ok);
}

fn send_back(sim: &mut Sim, barracks: i32) {
    let answer = sim.command(0, command::CANCEL_TRAINING, barracks, 0, 0, 0);
    assert_eq!(answer, Reason::Ok);
}

fn woodcutters(sim: &Sim) -> usize {
    let is_wood = |id: i32| sim.building(id).is_some_and(|b| b.kind == Kind::Woodcutter);
    let own = sim.workers.iter().filter(|w| w.owner == 0 && !w.leaving);
    own.filter(|w| is_wood(w.building)).count()
}

/// Whoever calls men up and sends them back at once gets their loads once, not every time.
#[test]
fn calling_up_and_sending_back_does_not_fill_the_store_without_end() {
    let (mut sim, barracks) = town();
    let mut most = 0;
    for step in 1..=7500 {
        if step % 450 == 0 {
            // Neither food nor coins shall be what ends it.
            let goods: &mut Goods = &mut sim.players[0].goods;
            (goods[3], goods[4]) = (150, 150);
            call_up(&mut sim, barracks);
            send_back(&mut sim, barracks);
        }
        sim.tick();
        most = most.max(sim.players[0].goods[WOOD]);
    }
    println!("at most {most} wood");
    assert!(most > LIMIT, "nobody was called up before the full store");
    assert!(most <= LIMIT + LOADS, "{most} wood");
}

#[test]
fn nobody_begins_to_work_for_an_overfull_store_until_there_is_room() {
    let (mut sim, barracks) = town();
    for _ in 0..1500 {
        sim.tick();
    }
    assert_eq!(sim.players[0].goods[WOOD], LIMIT);
    let before = woodcutters(&sim);
    call_up(&mut sim, barracks);
    send_back(&mut sim, barracks);
    let left = woodcutters(&sim);
    assert!(left < before, "nobody was called up");
    assert!(sim.players[0].goods[WOOD] > LIMIT);
    for _ in 0..100 {
        sim.tick();
    }
    assert_eq!(woodcutters(&sim), left);
    for building in sim.buildings.iter() {
        if building.kind == Kind::Woodcutter {
            assert_eq!(building.stall, Stall::StorageFull, "not for want of men");
        }
    }
    sim.players[0].goods[WOOD] = LIMIT - 50;
    for _ in 0..20 {
        sim.tick();
    }
    assert_eq!(woodcutters(&sim), before);
}
