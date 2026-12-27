//! Why a workshop stands still: follows its chain backwards to the first cause.

use crate::data::{self, Kind, Shortage, Stall, Ware};
use crate::sim::{Building, Sim};

/// Something a workshop waits for.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Lack {
    /// The workshop that stands still.
    pub stalled: i32,
    /// What is missing at the beginning of the chain, not always its own input.
    pub ware: Ware,
    pub cause: Shortage,
    /// The kind of building that makes this ware.
    pub kind: Kind,
    /// Where the cause is, if there is such a building.
    pub building: Option<i32>,
    /// Per minute: what all workshops of the player want, and what is made at the moment.
    pub need: i32,
    pub supply: i32,
}

/// The kind that makes a ware. Nobody makes coins, and food comes from several places.
fn maker(ware: Ware) -> Option<Kind> {
    let makes = |kind: &&Kind| {
        let data = kind.data();
        let from_trade = data.trade.map(|trade| Ware::ALL[trade.good]);
        from_trade.or(data.recipe.map(|recipe| recipe.output)) == Some(ware)
    };
    match ware {
        Ware::Arms => Some(Kind::Smithy),
        _ => Kind::ALL.iter().find(makes).copied(),
    }
}

impl Sim {
    /// One entry for each workshop of a player without material.
    pub fn lacks(&mut self, player: usize) -> Vec<Lack> {
        let stalled: Vec<(i32, Ware)> = self
            .finished(player)
            .filter(|building| building.stall == Stall::NoMaterial)
            .filter_map(|building| Some((building.id, building.recipe()?.input?.0)))
            .collect();
        stalled
            .into_iter()
            .filter_map(|(id, input)| self.trace(player, id, input))
            .collect()
    }

    fn trace(&mut self, player: usize, stalled: i32, mut ware: Ware) -> Option<Lack> {
        // Every step leads one stage back, and no chain has more than three.
        loop {
            let kind = maker(ware)?;
            let (cause, building) = self.cause(player, ware);
            if cause == Shortage::None {
                ware = building
                    .and_then(|at| self.buildings[at].recipe()?.input)?
                    .0;
                continue;
            }
            return Some(Lack {
                stalled,
                ware,
                cause,
                kind,
                building: building.map(|at| self.buildings[at].id),
                need: self.need(player, ware),
                supply: self.supply(player, ware),
            });
        }
    }

    /// Why a ware does not come, with the place of the building. `None` if that building itself
    /// waits for something.
    fn cause(&self, player: usize, ware: Ware) -> (Shortage, Option<usize>) {
        let makers = || {
            let all = self.buildings.iter().enumerate();
            all.filter(move |(_, b)| b.owner == player && b.output_ware() == Some(ware))
        };
        let runs = makers().find(|(_, b)| b.is_finished() && b.stall == Stall::None);
        let stands = makers().find(|(_, b)| b.is_finished());
        let Some((at, building)) = runs.or(stands).or(makers().next()) else {
            return (Shortage::NoBuilding, None);
        };
        let cause = match building.stall {
            _ if !building.is_finished() => Shortage::UnderConstruction,
            Stall::None | Stall::UnderConstruction => Shortage::TooLittle,
            Stall::NoWorkers => Shortage::NoWorkers,
            Stall::NoPath => Shortage::NoWay,
            Stall::StorageFull => Shortage::StoreFull,
            Stall::NoMaterial => Shortage::None,
        };
        (cause, Some(at))
    }

    /// Wanted per minute by all workshops with all their people and an average way.
    fn need(&self, player: usize, ware: Ware) -> i32 {
        let wanted = |building: &Building| {
            let recipe = building.recipe()?;
            let (_, needed) = recipe.input.filter(|(input, _)| *input == ware)?;
            let mut turn = recipe.as_trade();
            turn.load = needed;
            Some(data::output_per_minute(
                &turn,
                building.max_workers(),
                data::AVERAGE_WAY,
            ))
        };
        self.finished(player).filter_map(wanted).sum()
    }

    fn supply(&mut self, player: usize, ware: Ware) -> i32 {
        let makers: Vec<i32> = self
            .finished(player)
            .filter(|building| building.output_ware() == Some(ware))
            .map(|building| building.id)
            .collect();
        makers.into_iter().map(|id| self.output(id)).sum()
    }
}
