//! What the computer sees of the buildings in the land. Of the other side it gets no more than
//! the map shows a player: kind, place and whether the building is finished. The files that
//! decide for it (`opponent.rs`, `town.rs`, `roads.rs`, `fortify.rs`) read buildings only from here;
//! `tests/sim/town.rs` keeps watch over that.

use crate::data::Kind;
use crate::math::Point;
use crate::sim::{Building, Sim};

pub(crate) struct SeenBuilding {
    pub id: i32,
    pub kind: Kind,
    pub center: Point,
    pub is_finished: bool,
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

    pub(crate) fn is_built_on(&self, tile: usize) -> bool {
        let mut buildings = self.buildings.iter();
        buildings.any(|building| building.tiles_on(self.map.size).any(|other| other == tile))
    }
}
