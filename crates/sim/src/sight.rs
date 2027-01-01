//! What the computer sees of the buildings in the land. Of the other side it gets no more than
//! the map shows a player: kind, place and whether the building is finished, and of a wall how
//! damaged it looks. The files that decide for it (`opponent.rs`, `storm.rs`, `claims.rs`,
//! `town.rs`, `roads.rs`, `fortify.rs`) read buildings only from here; `tests/sim/town.rs` and
//! `tests/sim/storm.rs` keep watch over that.

use crate::assault::arrow_fire;
use crate::data::{GateMode, Kind, Stage, Troop, WallPart};
use crate::math::{Point, UNIT};
use crate::siege::GearKind;
use crate::sim::{Building, Foe, Sim};

pub(crate) struct SeenBuilding {
    pub id: i32,
    pub kind: Kind,
    pub center: Point,
    pub is_finished: bool,
}

/// A piece of a hostile wall that stands.
pub(crate) struct SeenWall {
    pub id: i32,
    pub part: WallPart,
    pub tile: usize,
    pub stage: Stage,
}

/// A gate of its own that stands.
pub(crate) struct OwnGate {
    pub id: i32,
    pub center: Point,
    pub is_shut: bool,
    /// Somebody of the other side stands below it.
    pub is_entered: bool,
}

/// A ram that an own squad builds or brings.
pub(crate) struct OwnRam {
    /// The piece it is meant for.
    pub goal: i32,
    pub pos: Point,
}

impl Sim {
    pub(crate) fn own_buildings(&self, player: usize) -> impl Iterator<Item = &Building> {
        let all = self.buildings.iter();
        all.filter(move |building| building.owner == player)
    }

    pub(crate) fn hostile_buildings(&self, player: usize) -> impl Iterator<Item = SeenBuilding> {
        let all = self.buildings.iter();
        all.filter(move |building| building.owner != player)
            .map(|building| SeenBuilding {
                id: building.id,
                kind: building.kind,
                center: building.center(),
                is_finished: building.is_finished(),
            })
    }

    /// The other side has a finished building of this kind.
    pub(crate) fn sees_hostile(&self, player: usize, kind: Kind) -> bool {
        self.hostile_buildings(player)
            .any(|building| building.kind == kind && building.is_finished)
    }

    /// Pieces of land from which one gets to a building.
    pub(crate) fn lands_around(&self, building: i32) -> Vec<u16> {
        let ground = self.ground();
        let mut lands: Vec<u16> = self
            .buildings
            .iter()
            .filter(|other| other.id == building)
            .flat_map(|building| building.tiles_on(self.map.size))
            .flat_map(|tile| ground.isles_from(ground.place(0, tile)))
            .collect();
        lands.sort_unstable();
        lands.dedup();
        lands
    }

    pub(crate) fn hostile_walls(&self, player: usize) -> impl Iterator<Item = SeenWall> {
        let all = self.walls.pieces.iter();
        all.filter(move |piece| piece.owner != player && piece.is_up)
            .map(|piece| SeenWall {
                id: piece.id,
                part: piece.part,
                tile: piece.tile as usize,
                stage: piece.part.stage(piece.hp),
            })
    }

    /// Without posterns.
    pub(crate) fn own_gates(&self, player: usize) -> impl Iterator<Item = OwnGate> {
        let all = self.walls.pieces.iter();
        let gates = all.filter(move |piece| {
            let is_gate = piece.part.is_gate() && !self.is_postern(piece.id);
            piece.owner == player && piece.is_up && is_gate
        });
        gates.map(move |piece| OwnGate {
            id: piece.id,
            center: self.walks[0].center(piece.tile as usize),
            is_shut: piece.mode == GateMode::Shut,
            is_entered: self.soldiers.iter().any(|man| {
                let is_there = self.walks[0].tile_of(man.pos) == Some(piece.tile as usize);
                man.owner != player && is_there && !self.walls.is_up(man.id)
            }),
        })
    }

    /// Whether somebody of the other side is so near to a place.
    pub(crate) fn is_foe_near(&self, player: usize, place: Point, reach: i32) -> bool {
        let mut men = self.soldiers.iter();
        men.any(|man| man.owner != player && man.pos.within(place, reach))
    }

    /// Whoever of the other side strikes at the castle, a building or a wall of this player, or has
    /// come so near to the middle of the castle. Sappers open it at once, so they count from farther
    /// away, but not from the ring itself. Nobody who runs.
    pub(crate) fn stormers(&self, player: usize, reach: i32) -> Vec<i32> {
        const SAPPERS: i32 = 14 * UNIT;
        let castle = self.castle_center(player);
        let squads = self.squads.iter().enumerate();
        let storming = squads.filter(|&(at, squad)| {
            let strikes = match squad.foe {
                Some(Foe::Building(id)) => self.building(id).is_some_and(|b| b.owner == player),
                Some(Foe::Wall(id)) => self.piece(id).is_some_and(|p| p.owner == player),
                _ => false,
            };
            let reach = match squad.kind {
                Troop::Sapper => reach.max(SAPPERS),
                _ => reach,
            };
            let is_near = || self.nearest_member(at, castle).within(castle, reach);
            squad.owner != player && !squad.flees && (strikes || is_near())
        });
        storming.map(|(_, squad)| squad.id).collect()
    }

    /// Harm by towers and the castle to whoever stands at a place, in thousandths of a point of
    /// health per tick.
    pub fn fire_from_buildings(&self, player: usize, place: Point) -> i64 {
        let hostile = self.buildings.iter();
        let fires = hostile
            .filter(|building| building.owner != player && building.is_finished())
            .filter_map(|building| {
                let shooter = building.kind.data().shooter?;
                // As in `shoot_from_buildings`: they shoot from their nearest point.
                let hits = building.nearest_point(place).within(place, shooter.range);
                hits.then(|| arrow_fire(shooter.arrows, shooter.damage, shooter.cooldown))
            });
        fires.sum()
    }

    pub(crate) fn own_ram(&self, squad: i32) -> Option<OwnRam> {
        let mut gear = self.walls.craft.gear.iter();
        gear.find(|gear| gear.squad == squad && gear.kind == GearKind::Ram)
            .map(|gear| OwnRam {
                goal: gear.goal,
                pos: gear.pos,
            })
    }

    pub(crate) fn is_built_on(&self, tile: usize) -> bool {
        let mut buildings = self.buildings.iter();
        buildings.any(|building| building.tiles_on(self.map.size).any(|other| other == tile))
    }
}
