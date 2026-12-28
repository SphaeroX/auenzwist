//! Fights with chosen men, formations and ground for the tests of the war rules.
#![allow(dead_code, reason = "not every test file uses every helper")]

use super::common::{meadow, quiet};
use auenzwist_sim::Sim;
use auenzwist_sim::data::{Formation, Goods, Order, Troop, command};
use auenzwist_sim::math::{Point, UNIT};

/// What wood, stone, iron, food and coins are worth against each other, in tenths of a coin.
/// Fixed here and not in the simulation: iron is mined slowly, wood is felled everywhere.
const WORTH: Goods = [8, 13, 30, 10, 10];

pub fn worth(kind: Troop) -> i32 {
    let cost = kind.data().cost;
    cost.iter().zip(WORTH).map(|(a, b)| a * b).sum::<i32>() / 10
}

/// Squads of a kind for the same money, at least one.
pub fn squads_for(money: i32, kind: Troop) -> i32 {
    ((money + worth(kind) / 2) / worth(kind)).max(1)
}

/// Ground of one height west of the middle and another one east of it, with a slope of two tiles
/// between them. Only the heights change, so ways stay as they are.
pub fn terrace(sim: &mut Sim, middle: Point, west: i32, east: i32) {
    let size = sim.map.size;
    let edge = middle.x / UNIT;
    for y in 0..=size {
        for x in 0..=size {
            let height = match x - edge {
                ..=-1 => west,
                0 => i32::midpoint(west, east),
                _ => east,
            };
            sim.map.heights[(y * (size + 1) + x) as usize] = height;
        }
    }
}

/// A squad that consists of one man who does not fall.
pub fn lone_man(sim: &mut Sim, owner: usize, kind: Troop, place: Point) -> i32 {
    let id = sim.spawn_squad(owner, kind, place);
    let first = sim.soldiers.iter().find(|man| man.squad == id);
    let first = first.expect("a man").id;
    sim.soldiers
        .retain(|man| man.squad != id || man.id == first);
    let man = sim.soldiers.iter_mut().find(|man| man.id == first);
    let man = man.expect("a man");
    man.hp = 100_000_000;
    man.pos = place;
    id
}

pub fn set_formation(sim: &mut Sim, owner: usize, id: i32, formation: Formation) {
    sim.command(
        owner as i32,
        command::SET_FORMATION,
        id,
        formation.id(),
        0,
        0,
    );
}

/// One side of a duel.
#[derive(Clone, Copy)]
pub struct Side {
    pub kind: Troop,
    pub formation: Formation,
    /// Ground under his feet in centimetres.
    pub ground: i32,
    pub is_armed: bool,
}

pub const fn man(kind: Troop) -> Side {
    Side {
        kind,
        formation: Formation::Line,
        ground: 1_000,
        is_armed: false,
    }
}

/// Weakest and strongest blow or hit that a lone man of the left side lands on one of the right.
pub fn harm(left: Side, right: Side) -> (i32, i32) {
    let mut range = (i32::MAX, 0);
    for seed in 0..8 {
        let mut sim = quiet(seed);
        let middle = meadow(&sim);
        terrace(&mut sim, middle, left.ground, right.ground);
        let ids = [(0, left, -1), (1, right, 1)].map(|(owner, side, way)| {
            sim.trade.stores[owner].wares[5] = 100 * i32::from(side.is_armed);
            let place = Point::new(middle.x + way * 5 * UNIT / 2, middle.y);
            let id = lone_man(&mut sim, owner, side.kind, place);
            set_formation(&mut sim, owner, id, side.formation);
            id
        });
        // Whoever shoots stays where he is, and his target as well.
        if left.kind.data().shoots {
            sim.command(1, command::HOLD, ids[1], 1, 0, 0);
        } else {
            sim.command(1, command::ATTACK_SQUAD, ids[1], ids[0], 0, 0);
        }
        sim.command(0, command::ATTACK_SQUAD, ids[0], ids[1], 0, 0);
        let hp = |sim: &Sim| {
            let mut men = sim.soldiers.iter();
            men.find(|man| man.squad == ids[1]).expect("target").hp
        };
        let mut before = hp(&sim);
        for _ in 0..2_000 {
            sim.tick();
            let now = hp(&sim);
            // Two arrows never land in the same step, the bow needs longer.
            if now < before {
                range = (range.0.min(before - now), range.1.max(before - now));
            }
            before = now;
        }
    }
    range
}

/// Squads of one side.
#[derive(Clone, Copy)]
pub struct Troops {
    pub kind: Troop,
    pub squads: i32,
    pub formation: Formation,
    pub ground: i32,
}

pub const fn troops(kind: Troop, squads: i32) -> Troops {
    Troops {
        kind,
        squads,
        formation: Formation::Line,
        ground: 1_000,
    }
}

/// Fights until one side is routed. Strength left on both sides in percent.
/// `flips` lets the first side come from the east.
pub fn fight(seed: u32, sides: [Troops; 2], flips: bool) -> (i32, i32) {
    let mut sim = quiet(seed);
    let middle = meadow(&sim);
    let grounds = sides.map(|side| side.ground);
    let (west, east) = if flips {
        (grounds[1], grounds[0])
    } else {
        (grounds[0], grounds[1])
    };
    terrace(&mut sim, middle, west, east);
    let gap = if sides.iter().any(|side| side.kind.data().shoots) {
        7
    } else {
        4
    };
    for (owner, side) in sides.into_iter().enumerate() {
        let way = if (owner == 0) == flips { 1 } else { -1 };
        for number in 0..side.squads {
            let (row, column) = (number % 4, number / 4);
            let rows = side.squads.min(4);
            let place = Point::new(
                middle.x + way * (gap + column * 2) * UNIT,
                middle.y + (row * 2 - rows + 1) * UNIT,
            );
            let id = sim.spawn_squad(owner, side.kind, place);
            set_formation(&mut sim, owner, id, side.formation);
        }
    }
    for _ in 0..40 {
        sim.tick();
    }
    for step in 0..2_400 {
        if step % 20 == 0 {
            attack_nearest(&mut sim);
        }
        sim.tick();
        let is_routed = |owner: usize| {
            let mut squads = sim.squads.iter().filter(|squad| squad.owner == owner);
            squads.all(|squad| squad.flees || squad.morale < 20)
        };
        if is_routed(0) || is_routed(1) {
            break;
        }
    }
    let left = |owner: usize| {
        let side = sides[owner];
        let full = side.squads * side.kind.data().figures * side.kind.data().hp;
        let stands = |id: i32| {
            sim.squad(id)
                .is_some_and(|squad| !squad.flees && squad.morale >= 20)
        };
        let men = sim.soldiers.iter().filter(|man| man.owner == owner);
        let hp: i32 = men
            .filter(|man| stands(man.squad))
            .map(|man| man.hp.max(0))
            .sum();
        hp * 100 / full
    };
    (left(0), left(1))
}

/// Every squad without an order goes for the nearest enemy who does not flee.
pub fn attack_nearest(sim: &mut Sim) {
    let squads: Vec<(i32, usize, Point, bool)> = sim
        .squads
        .iter()
        .map(|squad| {
            let is_busy = squad.flees || squad.order == Order::Attack;
            (squad.id, squad.owner, squad.anchor, is_busy)
        })
        .collect();
    for &(id, owner, place, is_busy) in &squads {
        if is_busy {
            continue;
        }
        let foe = squads
            .iter()
            .filter(|other| other.1 != owner && sim.squad(other.0).is_some_and(|foe| !foe.flees))
            .min_by_key(|other| other.2.dist2(place))
            .map(|other| other.0);
        if let Some(foe) = foe {
            sim.command(owner as i32, command::ATTACK_SQUAD, id, foe, 0, 0);
        }
    }
}

/// Fights of a hundred the first side wins. Every other one with changed places.
pub fn wins(sides: [Troops; 2], fights: u32) -> i32 {
    let won: usize = std::thread::scope(|scope| {
        let handles: Vec<_> = (0..fights)
            .map(|number| scope.spawn(move || fight(100 + number, sides, number % 2 == 1)))
            .collect();
        handles
            .into_iter()
            .map(|handle| handle.join().expect("fight"))
            .filter(|(ours, theirs)| ours > theirs)
            .count()
    });
    won as i32 * 100 / fights as i32
}
