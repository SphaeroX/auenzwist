//! The four houses and who takes part in a match. A house gives no goods and no bonus: it only
//! changes the plans of the computer, `docs/research/Task_16-opponent-war.md`, section 6.

use crate::data::{Difficulty, SECOND, ids};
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

/// Whether a computer trades without a market on the other side, after its first attack.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum OwnMarket {
    Never,
    /// Sells what is left over and buys nothing.
    Sells,
    Trades,
}

/// How the plans of a house differ from those of its level.
#[derive(Clone, Copy, Debug)]
pub struct Weights {
    pub first_feud: i32,
    pub feud_pause: i32,
    /// Squads of knights more or fewer among four new ones. More also while it saves its iron.
    pub knights: i32,
    /// Squads of archers among four new ones.
    pub archers: i32,
    pub towers: i32,
    /// On the lowest level nobody else digs for iron.
    pub iron_mines: i32,
    /// Up to so many squads raid instead of storming the castle.
    pub raiders: usize,
    pub market: OwnMarket,
    /// The one that balances the houses. Beds come eight at a time, but the goal also grows late in
    /// a match, so that smaller steps count as well.
    pub residents: i32,
}

/// Of a match without houses.
const PLAIN: Weights = Weights {
    first_feud: 0,
    feud_pause: 0,
    knights: 0,
    archers: 1,
    towers: 0,
    iron_mines: 0,
    raiders: 2,
    market: OwnMarket::Never,
    residents: 0,
};

const GARBENAU: Weights = Weights {
    first_feud: 60 * SECOND,
    market: OwnMarket::Trades,
    ..PLAIN
};

const STURMHUT: Weights = Weights {
    first_feud: -60 * SECOND,
    knights: 1,
    residents: -8,
    ..PLAIN
};

const BINSENFURT: Weights = Weights {
    archers: 2,
    raiders: 3,
    ..PLAIN
};

const QUENDELSTEIN: Weights = Weights {
    first_feud: 60 * SECOND,
    feud_pause: 45 * SECOND,
    knights: -1,
    towers: 1,
    residents: -8,
    ..PLAIN
};

/// Index = `House`, then `Difficulty`.
const HOUSES: [[Weights; 3]; 4] = [
    [
        // With bought iron it had as many knights as Sturmhut.
        Weights {
            market: OwnMarket::Sells,
            residents: 8,
            ..GARBENAU
        },
        Weights {
            first_feud: 30 * SECOND,
            ..GARBENAU
        },
        GARBENAU,
    ],
    [
        // One squad of knights among four. Nobody else has any here. This level promises time to
        // build, so he comes no sooner than others, and the second mine keeps him busy: with one,
        // his first knights took the castle of whoever did nothing minutes earlier.
        Weights {
            first_feud: 0,
            knights: -2,
            iron_mines: 2,
            residents: -3,
            ..STURMHUT
        },
        Weights {
            first_feud: -30 * SECOND,
            ..STURMHUT
        },
        Weights {
            residents: -16,
            ..STURMHUT
        },
    ],
    [
        Weights {
            residents: 10,
            ..BINSENFURT
        },
        BINSENFURT,
        BINSENFURT,
    ],
    [
        Weights {
            knights: 0,
            residents: -5,
            ..QUENDELSTEIN
        },
        Weights {
            residents: -4,
            ..QUENDELSTEIN
        },
        QUENDELSTEIN,
    ],
];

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

impl Lineup {
    /// Level of the computer that plays for this player.
    pub fn level(self, player: usize) -> Option<Difficulty> {
        [self.rival, self.difficulty][player]
    }

    /// One human against the computer, both with a house. The start page offers nothing else.
    pub fn is_offered(self) -> bool {
        self.difficulty.is_some() && self.rival.is_none() && self.houses.is_some()
    }

    pub fn weights(self, player: usize) -> &'static Weights {
        let house = self.houses.map(|houses| houses.of(player));
        match (house, self.level(player)) {
            (Some(house), Some(level)) => &HOUSES[house as usize][level as usize],
            _ => &PLAIN,
        }
    }

    /// When a computer may announce its first attack.
    pub fn first_feud(self, player: usize) -> Option<i32> {
        let level = self.level(player)?;
        Some(level.data().first_feud + self.weights(player).first_feud)
    }
}
