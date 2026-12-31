//! Open grass in a match with research, for the ways and fights of the art of war.
#![allow(dead_code, reason = "not every test file uses every helper")]

use auenzwist_sim::data::{Formation, Kind, Reason, Troop, command};
use auenzwist_sim::houses::Lineup;
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::Point;
use auenzwist_sim::research::Advance;
use auenzwist_sim::{SaveProblem, Sim, Soldier};

/// Everything that leads to the second step of the art of war.
pub const MARCH: [Advance; 2] = [Advance::Smithcraft, Advance::MarchOrder];
pub const LANCES: [Advance; 3] = [
    Advance::Smithcraft,
    Advance::MarchOrder,
    Advance::LanceCharge,
];
pub const SPEARS: [Advance; 3] = [Advance::Smithcraft, Advance::MarchOrder, Advance::SpearWall];

/// Level grass without a computer. Both castles stand where the seed put them.
pub fn grass(seed: u32) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_research(land, seed, Lineup::default());
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    refresh(&mut sim);
    sim
}

/// Building and tearing down makes the simulation work out the ground again.
pub fn refresh(sim: &mut Sim) {
    let id = sim.add_building(0, Kind::House, 1, 1, 0, true);
    let done = sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    sim.events.clear();
}

/// As if it had been studied long ago.
pub fn grant(sim: &mut Sim, player: usize, advances: &[Advance]) {
    let research = sim.research.as_mut().expect("research");
    for &advance in advances {
        research.houses[player].learn(advance);
    }
}

pub fn at(x: i32, y: i32) -> Point {
    Point::tile_center(x, y)
}

pub fn go(sim: &mut Sim, owner: i32, id: i32, to: Point) {
    let done = sim.command(owner, command::MOVE, id, to.x, to.y, 0);
    assert_eq!(done, Reason::Ok);
}

pub fn attack(sim: &mut Sim, owner: i32, id: i32, foe: i32) {
    let done = sim.command(owner, command::ATTACK_SQUAD, id, foe, 0, 0);
    assert_eq!(done, Reason::Ok);
}

pub fn hold(sim: &mut Sim, owner: i32, id: i32) {
    let done = sim.command(owner, command::HOLD, id, 1, 0, 0);
    assert_eq!(done, Reason::Ok);
}

pub fn form(sim: &mut Sim, owner: i32, id: i32, formation: Formation) {
    let done = sim.command(owner, command::SET_FORMATION, id, formation.id(), 0, 0);
    assert_eq!(done, Reason::Ok);
}

/// A squad that looks to the east or the west, all its men in their places.
pub fn squad(sim: &mut Sim, owner: usize, kind: Troop, place: Point, facing: i32) -> i32 {
    let id = sim.spawn_squad(owner, kind, place);
    turn(sim, id, facing);
    id
}

/// Looks this way from now on.
pub fn turn(sim: &mut Sim, id: i32, facing: i32) {
    let squad = sim.squads.iter_mut().find(|squad| squad.id == id);
    squad.expect("squad").facing = facing;
}

pub fn men(sim: &Sim, id: i32) -> impl Iterator<Item = &Soldier> {
    sim.soldiers.iter().filter(move |man| man.squad == id)
}

/// Life of a squad in percent of its beginning.
pub fn life(sim: &Sim, id: i32, kind: Troop) -> i32 {
    let hp: i32 = men(sim, id).map(|man| man.hp.max(0)).sum();
    hp * 100 / (kind.data().figures * kind.data().hp)
}

pub fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.tick();
    }
}

pub fn problem(sim: &Sim) -> Option<SaveProblem> {
    Sim::load(&sim.save()).err()
}
