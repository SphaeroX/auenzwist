//! Market rights, the second way to win in a match with houses: whoever stands alone at a market
//! long enough holds its right, also without a guard, until the other side does the same. Whoever
//! holds all three for ten minutes in sum has won: `docs/research/Task_17-full-match.md`,
//! section 2.

use crate::data::{MINUTE, SECOND};
use crate::math::{Point, UNIT};
use crate::places::MARKET;
use crate::sim::Sim;
use crate::store::{Damaged, Reader, Stored, stored};

/// Steps alone at a market until its right is won.
pub const TAKING: i32 = 45 * SECOND;
/// Steps with all three rights until the match is won.
pub const TERM: i32 = 10 * MINUTE;
/// The middle of a squad is nearer than five tiles. `Point::within` counts the edge as inside.
pub(crate) const NEAR: i32 = 5 * UNIT - 1;
/// A smaller rest of a squad does not count.
const LEAST_MEN: usize = 4;

/// The right of one market.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Right {
    pub owner: Option<usize>,
    /// Who is about to take it, never the owner.
    pub claimant: Option<usize>,
    /// Steps he has stood there alone, less than `TAKING`.
    pub progress: i32,
}

stored!(Right {
    owner,
    claimant,
    progress
});

impl Right {
    /// One step with these houses at the market.
    fn step(&mut self, is_there: [bool; 2]) {
        let alone = match is_there {
            // Nothing moves while both are there.
            [true, true] => return,
            [true, false] => Some(0),
            [false, true] => Some(1),
            [false, false] => None,
        };
        let claimant = alone.filter(|house| self.owner != Some(*house));
        let before = if claimant == self.claimant {
            self.progress
        } else {
            0
        };
        self.claimant = claimant;
        self.progress = before + i32::from(claimant.is_some());
        if self.progress >= TAKING {
            *self = Self {
                owner: claimant,
                ..Self::default()
            };
        }
    }

    fn is_sound(&self) -> bool {
        let is_house = |house: Option<usize>| house.is_none_or(|house| house < 2);
        let is_progress_sound = match self.claimant {
            Some(_) => (1..TAKING).contains(&self.progress) && self.claimant != self.owner,
            None => self.progress == 0,
        };
        is_house(self.owner) && is_house(self.claimant) && is_progress_sound
    }
}

/// Behind the players, only research follows. As long as nothing has happened it takes up no
/// words, so that a match without houses keeps its checksums.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Rights {
    /// In the order of `Map::markets`.
    pub rights: [Right; 3],
    /// Steps each house has held all three. A loss does not take them away.
    pub held: [i32; 2],
}

impl Stored for Rights {
    fn write(&self, out: &mut Vec<i32>) {
        if *self != Self::default() {
            self.rights.write(out);
            self.held.write(out);
        }
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        // Research follows with a negative word, rights begin with 0 or 1.
        if input.next().is_none_or(|word| word < 0) {
            return Ok(Self::default());
        }
        let (rights, held) = Stored::read(input)?;
        let rights = Self { rights, held };
        // The beginning has only one way to be written.
        (rights != Self::default()).then_some(rights).ok_or(Damaged)
    }
}

impl Rights {
    /// The house that holds all three.
    pub(crate) fn holder(&self) -> Option<usize> {
        let owner = self.rights[0].owner?;
        let has_all = self.rights.iter().all(|right| right.owner == Some(owner));
        has_all.then_some(owner)
    }
}

impl Sim {
    /// From the end of the peace on. Before the letter comes there is no peace either.
    pub(crate) fn are_rights_open(&self) -> bool {
        self.lineup.houses.is_some()
            && self.map.markets.len() == self.rights.rights.len()
            && self.letter().is_some()
            && !self.is_truce()
    }

    /// The last thing in a step. A castle that has just fallen decides before.
    pub(crate) fn step_rights(&mut self) {
        if self.winner.is_some() || !self.are_rights_open() {
            return;
        }
        if let Some(holder) = self.rights.holder() {
            self.rights.held[holder] += 1;
            if self.rights.held[holder] >= TERM {
                self.winner = Some(holder);
                return;
            }
        }
        for at in 0..self.rights.rights.len() {
            let (x, y) = self.map.markets[at];
            let is_there = self.houses_at(Point::tile_center(x, y));
            self.rights.rights[at].step(is_there);
        }
    }

    /// Which houses have a squad there that can claim something.
    fn houses_at(&self, market: Point) -> [bool; 2] {
        let mut is_there = [false; 2];
        for squad in &self.squads {
            is_there[squad.owner] |= !squad.flees
                && squad.anchor.within(market, NEAR)
                && self.members(squad.id).len() >= LEAST_MEN;
        }
        is_there
    }

    /// For the display, `MARKET_RIGHTS` in `src/sim/protocol.ts`: 1 as soon as rights can be won;
    /// per market owner and claimant or -1, steps of taking, and 1 while both houses are there;
    /// then `held` of both houses.
    pub fn rights_words(&self) -> [i32; 15] {
        let is_open = self.are_rights_open();
        let id = |house: Option<usize>| house.map_or(-1, |house| house as i32);
        let mut words = [0; 15];
        words[0] = i32::from(is_open);
        for (at, right) in self.rights.rights.iter().enumerate() {
            let middle = self.map.markets.get(at).filter(|_| is_open);
            let is_contested =
                middle.is_some_and(|&(x, y)| self.houses_at(Point::tile_center(x, y)) == [true; 2]);
            words[1 + at * 4..5 + at * 4].copy_from_slice(&[
                id(right.owner),
                id(right.claimant),
                right.progress,
                i32::from(is_contested),
            ]);
        }
        words[13..].copy_from_slice(&self.rights.held);
        words
    }

    /// Whether a plot touches a market where nobody may build. Without houses anybody may.
    pub(crate) fn is_on_market(&self, x: i32, y: i32, size: i32) -> bool {
        let touches =
            |from: i32, middle: i32| from <= middle + MARKET && from + size > middle - MARKET;
        let mut markets = self.map.markets.iter();
        self.lineup.houses.is_some() && markets.any(|&(mx, my)| touches(x, mx) && touches(y, my))
    }

    /// Whether the rules can have led to these rights.
    pub(crate) fn is_rights_sound(&self) -> bool {
        let Rights { rights, held } = &self.rights;
        let is_term_sound = |house: usize| match held[house] {
            0..TERM => true,
            TERM => self.winner == Some(house),
            _ => false,
        };
        self.rights == Rights::default()
            || self.are_rights_open()
                && rights.iter().all(Right::is_sound)
                && (0..2).all(is_term_sound)
                && held[0] + held[1] <= self.tick
    }
}
