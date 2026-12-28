//! The computer uses no gear itself, but it does not watch how others bring theirs.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{Difficulty, MINUTE, Order, Troop, command};
use auenzwist_sim::map::Land;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Foe, Sim};
use walls::{order, run, squad};

/// The computer with some squads before its castle and the middle of that.
fn home(kinds: &[Troop]) -> (Sim, walls::Tile, Vec<i32>) {
    let land = Land::new(128, 2).expect("land");
    let mut sim = Sim::on(land, 21, Some(Difficulty::Hard));
    sim.players[1].residents = 260;
    sim.players[1].goods = [900; 5];
    let (x, y) = sim.map.castles[1];
    let squads = kinds
        .iter()
        .enumerate()
        .map(|(at, &kind)| squad(&mut sim, 1, kind, (x - 1 + 4 * at as i32, y + 10)));
    let squads = squads.collect();
    (sim, (x, y), squads)
}

#[test]
fn it_attacks_gear_before_its_castle() {
    let (mut sim, (x, y), _) = home(&[Troop::Spearman, Troop::MountedKnight]);
    let castle = sim.castle(1).expect("a castle").id;
    // Out of their sight, so that nobody falls upon the crew without an order.
    let crew = squad(&mut sim, 0, Troop::Sapper, (x + 3, y + 23));
    order(&mut sim, 0, command::HOLD, [crew, 1, 0]);
    let place = sim.squad(crew).expect("a crew").anchor;
    let sling = sim.put_gear(0, GearKind::Sling, place, crew, castle);
    let mut attackers = 0;
    let mut sent = 0;
    for _ in 0..900 {
        sim.tick();
        let after = |squad: &auenzwist_sim::Squad| {
            squad.goal == Some(Foe::Gear(sling)) || squad.foe == Some(Foe::Squad(crew))
        };
        // The crew is an intruder like any other. Only an order sends somebody to the gear.
        let at_gear = |squad: &auenzwist_sim::Squad| squad.goal == Some(Foe::Gear(sling));
        sent += sim.squads.iter().filter(|squad| at_gear(squad)).count();
        attackers = attackers.max(sim.squads.iter().filter(|squad| after(squad)).count());
    }
    assert!(attackers >= 1);
    assert!(sent >= 1, "nobody is sent to the gear itself");
    assert!(siege::gear(&sim, sling).is_none(), "nothing is left of it");
}

#[test]
fn it_puts_out_what_burns_of_its_own() {
    let (mut sim, (x, y), _) = home(&[Troop::Spearman, Troop::Archer]);
    let at = (x + 4, y + 13);
    let wood = sim.put_piece(1, at.0, at.1, WallPart::Palisade);
    sim.light(siege::center(at));
    let before = sim.walls.craft.blazes.len();
    assert_eq!(before, 1);
    run(&mut sim, 130);
    assert!(
        sim.walls.craft.blazes.is_empty(),
        "put out before it burnt down"
    );
    assert!(sim.piece(wood).is_some_and(|piece| piece.hp > 300));
}

#[test]
fn it_drops_stones_on_whoever_is_below() {
    let (mut sim, (x, y), squads) = home(&[Troop::Archer]);
    for east in 0..7 {
        sim.put_piece(1, x + 1 + east, y + 13, WallPart::Wall);
    }
    walls::send(&mut sim, 1, squads[0], (x + 4, y + 13));
    run(&mut sim, 150);
    // It may have other plans for them, so only a squad that stayed up counts.
    if siege::men_up(&sim, 1, squads[0]) < 9 {
        walls::send(&mut sim, 1, squads[0], (x + 4, y + 13));
        run(&mut sim, 100);
    }
    let crew = squad(&mut sim, 0, Troop::Sapper, (x + 4, y + 18));
    let goal = walls::piece_at(&sim, (x + 4, y + 13));
    let place = siege::center((x + 4, y + 15));
    sim.put_gear(0, GearKind::Ram, place, crew, goal);
    let has_thrown = (0..200).any(|_| {
        sim.tick();
        !sim.walls.craft.droppers.is_empty()
    });
    assert!(has_thrown);
}

/// A match with an army and gear before the castle ends, one way or the other.
#[test]
fn a_match_with_gear_comes_to_an_end() {
    let army = [
        Troop::Sapper,
        Troop::Sapper,
        Troop::Spearman,
        Troop::Spearman,
        Troop::Archer,
        Troop::Archer,
        Troop::FootKnight,
        Troop::FootKnight,
        Troop::Spearman,
        Troop::Archer,
    ];
    let (mut sim, (x, y), _) = home(&[Troop::Spearman, Troop::Archer, Troop::Archer]);
    let castle = sim.castle(1).expect("a castle").id;
    walls::ring(&mut sim, 1, (x + 4, y + 4), 9, WallPart::Wall);
    let gate = sim.put_piece(1, x + 4, y + 13, WallPart::Gate);
    let ids: Vec<i32> = army
        .iter()
        .enumerate()
        .map(|(at, &kind)| {
            let at = at as i32;
            squad(&mut sim, 0, kind, (x - 4 + at % 5 * 4, y + 21 + at / 5 * 3))
        })
        .collect();
    run(&mut sim, 5);
    for (kind, crew) in [(GearKind::Sling, ids[0]), (GearKind::Ram, ids[1])] {
        let place = sim.squad(crew).expect("a crew").anchor;
        let id = sim.put_gear(0, kind, place, crew, gate);
        siege::use_gear(&mut sim, 0, id, gate);
    }
    let start = sim.tick;
    while sim.winner.is_none() && sim.tick < start + 15 * MINUTE {
        run(&mut sim, 50);
        if sim.piece(gate).is_none() {
            let idle = sim
                .squads
                .iter()
                .filter(|squad| squad.owner == 0 && squad.order == Order::Idle && !squad.flees);
            for id in idle.map(|squad| squad.id).collect::<Vec<_>>() {
                order(&mut sim, 0, command::ATTACK_BUILDING, [id, castle, 0]);
            }
        }
        if !sim.squads.iter().any(|squad| squad.owner == 0) {
            break;
        }
    }
    let left = sim.squads.iter().filter(|squad| squad.owner == 0).count();
    println!(
        "winner {:?} after {} s, {left} squads left",
        sim.winner,
        (sim.tick - start) / 10
    );
    assert!(sim.winner.is_some() || left == 0);
}
