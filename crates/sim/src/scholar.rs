//! What the computer studies, and when. Like everything it does this goes through commands, and it
//! knows nothing of the research of the other side. `docs/research/Task_18-research.md`, section 7.

use crate::data::{COINS, Difficulty, Kind, command};
use crate::opponent::Opponent;
use crate::research::Advance;
use crate::sim::Sim;

/// Coins that must be left once an advance is paid for: enough for the next squad.
const COINS_LEFT: i32 = 40;

impl Opponent {
    /// What it studies, in this order. For now only what it already has a use for.
    fn studies(&self) -> &'static [Advance] {
        match self.level() {
            // It answers no army, and so it never needs a smithy.
            Difficulty::Easy => &[],
            Difficulty::Medium | Difficulty::Hard => &[Advance::Smithcraft],
        }
    }

    /// The first that it does not know yet, also while it is being studied.
    fn next_study(&self, sim: &Sim) -> Option<Advance> {
        sim.research.as_ref()?;
        let mut studies = self.studies().iter().copied();
        studies.find(|&advance| !sim.has(self.player(), advance))
    }

    /// Whether it should look for a place for a scriptorium now.
    pub(crate) fn wants_desk(&self, sim: &Sim) -> bool {
        self.next_study(sim).is_some()
            && self.count(sim, Kind::Scriptorium) < 1
            && !sim.does_desk_rest(self.player())
    }

    /// Begins with the next one as soon as it can spare the coins.
    pub(crate) fn study(&self, sim: &mut Sim) {
        let Some(next) = self.next_study(sim) else {
            return;
        };
        let mut needed = next.price();
        needed[COINS] += COINS_LEFT;
        if sim.can_pay(self.player(), &needed) {
            // Refused without a finished scriptorium, and while something is being studied.
            self.order(sim, command::RESEARCH, next.id(), 0, 0);
        }
    }
}
