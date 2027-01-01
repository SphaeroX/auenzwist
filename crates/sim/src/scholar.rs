//! What the computer studies, and when. Like everything it does this goes through commands, and it
//! knows nothing of the research of the other side. `docs/research/Task_18-research.md`, section 7.

use crate::data::{COINS, Difficulty, Kind, command};
use crate::houses::House;
use crate::opponent::Opponent;
use crate::research::Advance::{self, *};
use crate::research::Way;
use crate::sim::Sim;

/// Coins that must be left once an advance is paid for: enough for the next squad.
const COINS_LEFT: i32 = 40;
/// Tiles without which a moat is not worth its price.
const LEAST_MOAT: usize = 10;

impl Opponent {
    /// What it studies, in this order.
    fn studies(&self, sim: &Sim) -> &'static [Advance] {
        if let Some(advances) = sim.trials[self.player()] {
            return advances;
        }
        if self.level() == Difficulty::Easy {
            // It answers no army, and so it never needs a smithy. The rest is still to be allowed.
            return &[];
        }
        match sim.lineup.houses.map(|houses| houses.of(self.player())) {
            None => &[Smithcraft],
            Some(House::Garbenau) => &[
                Smithcraft,
                MarketOrder,
                Staple,
                EscortRight,
                Exchange,
                MarketDay,
            ],
            Some(House::Binsenfurt) => &[
                Smithcraft,
                MarketOrder,
                Staple,
                TollRight,
                Exchange,
                HiredTroops,
            ],
            Some(House::Quendelstein) => &[
                Smithcraft,
                MasonsLodge,
                Portcullis,
                Moat,
                MarketOrder,
                Staple,
                EscortRight,
            ],
            Some(House::Sturmhut) => &[
                Smithcraft,
                MarchOrder,
                LanceCharge,
                FieldCamp,
                MarketOrder,
                Staple,
                TollRight,
            ],
        }
    }

    /// Whether houses and rocks around its ring leave too little room for a moat. Lodge and
    /// portcullis bring it nothing by themselves, so it learns them only for that.
    fn lacks_room(&self, sim: &Sim) -> bool {
        let room = sim.room_for_moat(self.player());
        room.is_some_and(|tiles| tiles < LEAST_MOAT)
    }

    /// Nobody pays for the art of trade without a market or for that of walls without a gate.
    fn is_of_use(&self, sim: &Sim, advance: Advance) -> bool {
        let me = self.player();
        match advance.data().way {
            Way::Trade => sim.finished(me).any(|b| b.kind == Kind::Market),
            Way::Fortress => sim.own_gates(me).next().is_some() && !self.lacks_room(sim),
            Way::War => true,
        }
    }

    /// The first of use that it does not know yet, also while it is being studied.
    fn next_study(&self, sim: &Sim) -> Option<Advance> {
        sim.research.as_ref()?;
        let mut studies = self.studies(sim).iter().copied();
        studies.find(|&advance| !sim.has(self.player(), advance) && self.is_of_use(sim, advance))
    }

    /// Whether its way leads on through trade, which begins with a market.
    pub(crate) fn studies_trade_next(&self, sim: &Sim) -> bool {
        if sim.research.is_none() {
            return false;
        }
        let skips = |advance: Advance| advance.data().way == Way::Fortress && self.lacks_room(sim);
        let mut studies = self.studies(sim).iter();
        let next = studies.find(|&&advance| !sim.has(self.player(), advance) && !skips(advance));
        next.is_some_and(|advance| advance.data().way == Way::Trade)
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
