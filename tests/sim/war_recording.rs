//! A battle of more than 400 men of all kinds as a reference for `sim.wasm`:
//! `tests/support/native-war.ts` starts this file and lets the browsers go on from the same save.

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Difficulty, Formation, Kind, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::{Point, UNIT};

const MEN: usize = 420;
const TICKS: i32 = 900;
const STEP: i32 = 10;

/// `cargo test --test war_recording -- --ignored --nocapture`
#[test]
#[ignore = "prints two battles"]
fn print_battles() {
    let battles: Vec<String> = [Land::SMALL, Land::LARGE].map(print_battle).into();
    println!("battles [{}]", battles.join(","));
}

fn print_battle(size: i32) -> String {
    let land = Land::new(size, 2).expect("possible land");
    let mut sim = Sim::on(land, 12, Some(Difficulty::Hard));
    let homes = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    // Before the gate of the second player, so that towers, walls and repairs belong to it.
    let middle = homes[1].towards(homes[0], 14 * UNIT);
    let mut turn = 0;
    while sim.soldiers.len() < MEN {
        let owner = turn % 2;
        let place = middle.towards(homes[owner], (3 + turn as i32 / 12 * 2) * UNIT);
        let place = Point::new(place.x + (turn as i32 / 2 % 6 - 3) * UNIT, place.y);
        sim.spawn_squad(owner, Troop::EVERY[turn / 2 % 6], place);
        turn += 1;
    }
    let (x, y) = sim.find_place(1, Kind::Barracks).expect("place");
    let barracks = sim.add_building(1, Kind::Barracks, x, y, 0, true);
    let damaged = sim.buildings.iter_mut().find(|b| b.id == barracks);
    damaged.expect("barracks").hp = 200;
    for player in &mut sim.players {
        player.residents = 260;
    }
    let save = sim.save();

    let mut given: Vec<[i32; 7]> = Vec::new();
    let mut give = |sim: &mut Sim, player: usize, kind: i32, [a, b, c, d]: [i32; 4]| {
        sim.command(player as i32, kind, a, b, c, d);
        given.push([sim.tick, player as i32, kind, a, b, c, d]);
    };
    let menders: Vec<i32> = sim
        .squads
        .iter()
        .filter(|squad| squad.owner == 1 && squad.kind == Troop::Sapper)
        .map(|squad| squad.id)
        .collect();
    for id in menders {
        give(&mut sim, 1, command::ATTACK_BUILDING, [id, barracks, 0, 0]);
    }
    let castle = sim.castle(1).expect("castle").id;
    let ours: Vec<(i32, Troop)> = sim
        .squads
        .iter()
        .filter(|squad| squad.owner == 0)
        .map(|squad| (squad.id, squad.kind))
        .collect();
    let formations = [Formation::Wedge, Formation::ShieldWall, Formation::Line];
    for (at, (id, _)) in ours.iter().enumerate() {
        let formation = formations[at % 3].id();
        give(&mut sim, 0, command::SET_FORMATION, [*id, formation, 0, 0]);
    }
    for (id, kind) in &ours {
        if *kind == Troop::Sapper {
            give(&mut sim, 0, command::ATTACK_BUILDING, [*id, castle, 0, 0]);
        }
    }
    let mut sums = Vec::new();
    let (mut arrows, mut flights) = (0, 0);
    while sim.tick < TICKS && sim.winner.is_none() {
        sim.tick();
        arrows = arrows.max(sim.projectiles.len());
        flights = flights.max(sim.squads.iter().filter(|squad| squad.flees).count());
        if sim.tick % STEP == 0 {
            let mut words = sim.checksums().words().to_vec();
            words.extend(sim.war_words());
            sums.push(words);
        }
    }
    assert!(
        arrows > 20 && flights > 2,
        "{arrows} arrows, {flights} flights"
    );
    format!("{{\"men\":{MEN},\"save\":{save:?},\"commands\":{given:?},\"sums\":{sums:?}}}")
}
