//! A player who depends on nothing but the state, so the same state is always played the same way.
#![allow(dead_code, reason = "not every test file uses every helper")]

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Formation, Kind, Order, Troop, command};

const TOWN: [Kind; 14] = [
    Kind::Woodcutter,
    Kind::Garden,
    Kind::House,
    Kind::Woodcutter,
    Kind::Fisher,
    Kind::Quarry,
    Kind::Barracks,
    Kind::House,
    Kind::Garden,
    Kind::Tavern,
    Kind::Storehouse,
    Kind::Tower,
    Kind::House,
    Kind::Woodcutter,
];

/// Gives the commands of one player for the present step.
pub fn act(sim: &mut Sim, player: usize) {
    let side = player as i32;
    let tick = sim.tick + side * 7;
    if tick % 40 == 0 {
        let count = sim.buildings.iter().filter(|b| b.owner == player).count();
        if let Some(&kind) = TOWN.get(count - 1)
            && let Some((x, y)) = sim.find_place(player, kind)
        {
            sim.command(side, command::BUILD, kind.id(), x, y, tick / 40 % 4);
        }
    }
    if tick % 90 == 0 {
        let barracks = sim
            .buildings
            .iter()
            .find(|b| b.owner == player && b.kind == Kind::Barracks)
            .map(|b| b.id);
        if let Some(id) = barracks {
            let troop = Troop::ALL[(tick / 90 % 2) as usize];
            sim.command(side, command::TRAIN, id, troop.id(), 0, 0);
        }
    }
    if tick % 100 == 0 {
        lead(sim, player, tick / 100);
    }
}

fn lead(sim: &mut Sim, player: usize, turn: i32) {
    let side = player as i32;
    let own: Vec<(i32, Order)> = sim
        .squads
        .iter()
        .filter(|squad| squad.owner == player)
        .map(|squad| (squad.id, squad.order))
        .collect();
    let goal = sim.castle(1 - player).map(|castle| castle.id);
    let enemy = sim.squads.iter().find(|s| s.owner != player).map(|s| s.id);
    for (at, &(id, order)) in own.iter().enumerate() {
        match (turn + at as i32) % 9 {
            0 => sim.command(side, command::REFILL, id, 0, 0, 0),
            1 => {
                let formation = Formation::ALL[(turn / 9 % 3) as usize];
                sim.command(side, command::SET_FORMATION, id, formation.id(), 0, 0)
            }
            2 if own.len() > 1 => {
                let other = own[(at + 1) % own.len()].0;
                sim.command(side, command::MERGE, id, other, 0, 0)
            }
            5 if order == Order::Idle => {
                sim.command(side, command::ATTACK_SQUAD, id, enemy.unwrap_or(0), 0, 0)
            }
            6 if order == Order::Idle && own.len() > 1 => {
                sim.command(side, command::ATTACK_BUILDING, id, goal.unwrap_or(0), 0, 0)
            }
            8 => sim.command(side, command::RETREAT, id, 0, 0, 0),
            _ => continue,
        };
    }
}

/// Lets the scripted players play for a while.
pub fn play(sim: &mut Sim, players: &[usize], ticks: i32) {
    for _ in 0..ticks {
        if sim.winner.is_some() {
            return;
        }
        for &player in players {
            act(sim, player);
        }
        sim.tick();
    }
}
