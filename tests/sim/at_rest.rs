//! Squads without an order see what is near enough.

mod common;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Kind, Troop, command};
use auenzwist_sim::data::{Order, Reason};
use auenzwist_sim::math::{Point, UNIT};
use common::{SEED, meadow, quiet, run};

fn squad_at(sim: &mut Sim, owner: usize, kind: Troop, place: Point) -> i32 {
    let id = sim.spawn_squad(owner, kind, place);
    let hold = sim.command(owner as i32, command::HOLD, id, 1, 0, 0);
    assert_eq!(hold, Reason::Ok);
    id
}

fn squad_mut(sim: &mut Sim, id: i32) -> &mut auenzwist_sim::Squad {
    let mut squads = sim.squads.iter_mut();
    squads.find(|squad| squad.id == id).expect("squad")
}

/// Whoever once shot at the squad and is too far away now must not hide a building beside it.
#[test]
fn archers_out_of_reach_do_not_hide_a_building_in_sight() {
    let mut sim = quiet(SEED);
    let place = meadow(&sim);
    let ours = squad_at(&mut sim, 0, Troop::FootKnight, place);
    let archers = squad_at(&mut sim, 1, Troop::Archer, place.offset(0, 5 * UNIT));
    let is_hurt = |sim: &Sim| {
        let mut men = sim.soldiers.iter().filter(|man| man.squad == ours);
        men.any(|man| man.hp < Troop::FootKnight.data().hp)
    };
    for _ in 0..300 {
        run(&mut sim, 1);
        if is_hurt(&sim) {
            break;
        }
    }
    assert!(is_hurt(&sim), "an arrow has hit");
    // They have gone 12 tiles away. That is a short way, but beyond the leash of an idle squad.
    let (x, y) = place.tile();
    let far = (0..8)
        .map(|turn| place.offset(turn * 128, 12 * UNIT))
        .find(|&far| {
            let field = sim
                .walk()
                .tile_of(far)
                .map(|tile| auenzwist_sim::path::distances(sim.walk(), &[tile]));
            let here = sim.walk().tile_of(place).expect("place");
            field.is_some_and(|field| field[here] < 150)
        })
        .expect("a short way to somewhere 12 tiles away");
    let by = Point::new(far.x - place.x, far.y - place.y);
    let from = squad_mut(&mut sim, archers).anchor;
    for man in sim.soldiers.iter_mut().filter(|man| man.squad == archers) {
        let there = Point::new(man.pos.x - from.x, man.pos.y - from.y);
        man.pos = Point::new(place.x + by.x + there.x / 4, place.y + by.y + there.y / 4);
    }
    squad_mut(&mut sim, archers).anchor = far;
    squad_mut(&mut sim, archers).target = far;
    let house = sim.add_building(1, Kind::House, x - 4, y, 0, true);
    let full = sim.building(house).expect("house").hp;
    squad_mut(&mut sim, ours).order = Order::Idle;
    run(&mut sim, 200);
    let left = sim.building(house).map_or(0, |house| house.hp);
    assert!(left < full, "nobody has touched the house");
}
