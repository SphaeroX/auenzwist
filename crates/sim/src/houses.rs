//! The four houses and who takes part in a match. A house gives no goods and no bonus.

use crate::data::{Difficulty, ids};
use crate::store::{Damaged, Reader, Stored};

ids!(House {
    /// Rich merchants.
    Garbenau,
    /// Knights who like to attack.
    Sturmhut,
    /// Lords of the river.
    Binsenfurt,
    /// Builders of fortresses.
    Quendelstein,
});

/// The houses of both sides, never the same one twice.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Houses([House; 2]);

impl Houses {
    /// House of player 0, then of player 1. `None` if they are the same.
    pub fn new(own: House, foe: House) -> Option<Self> {
        (own != foe).then_some(Self([own, foe]))
    }

    pub fn of(self, player: usize) -> House {
        self.0[player]
    }
}

impl Stored for Houses {
    fn write(&self, out: &mut Vec<i32>) {
        self.0.write(out);
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        let [own, foe] = Stored::read(input)?;
        Self::new(own, foe).ok_or(Damaged)
    }
}

/// Who takes part in a match. By default two people without houses.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Lineup {
    /// Of the computer that is player 1.
    pub difficulty: Option<Difficulty>,
    /// Of a second computer that plays for player 0. Only for measurements.
    pub rival: Option<Difficulty>,
    pub houses: Option<Houses>,
}
