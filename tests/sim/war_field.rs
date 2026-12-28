//! Two states of a match that the browser tests play on in the finished game: a camp in which
//! every kind can be armed, and a field with 400 men against 400. Read by
//! `tests/support/native-field.ts`.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Kind, Troop};
use auenzwist_sim::math::{Point, UNIT};

const EACH: usize = 400;

/// A finished barracks, smithy and field, goods and people for one squad of every kind.
fn camp() -> Sim {
    let mut sim = Sim::new(12, Difficulty::Easy);
    let me = &mut sim.players[0];
    me.residents = 120;
    me.goods = [900; 5];
    for kind in [Kind::GrainField, Kind::Smithy, Kind::Barracks] {
        let (x, y) = sim.find_place(0, kind).expect("place");
        sim.add_building(0, kind, x, y, 0, true);
    }
    sim
}

/// Both armies in ranks, close enough that they fight at once.
fn field() -> Sim {
    let mut sim = Sim::new(12, Difficulty::Easy);
    let homes = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let middle = homes[0].towards(homes[1], 17 * UNIT);
    for owner in [0, 1] {
        let mut squads = 0;
        while men(&sim, owner) < EACH {
            let place = middle.towards(homes[owner], (2 + squads / 7 * 2) * UNIT);
            let place = Point::new(place.x, place.y + (squads % 7 - 3) * 2 * UNIT);
            let kind = Troop::EVERY[squads as usize % 6];
            sim.spawn_squad(owner, kind, place);
            squads += 1;
        }
    }
    for player in &mut sim.players {
        player.residents = 420;
    }
    sim
}

fn men(sim: &Sim, owner: usize) -> usize {
    sim.soldiers.iter().filter(|man| man.owner == owner).count()
}

#[test]
fn the_armies_meet_at_once() {
    let mut sim = field();
    assert!(men(&sim, 0) >= EACH && men(&sim, 1) >= EACH);
    for _ in 0..300 {
        sim.tick();
    }
    assert!(sim.players[0].fallen + sim.players[1].fallen > 20);
}

/// `cargo test --test war_field -- --ignored --nocapture`
#[test]
#[ignore = "prints two saves"]
fn print_saves() {
    println!(
        "saves {{\"camp\":{:?},\"field\":{:?}}}",
        camp().save(),
        field().save()
    );
}
