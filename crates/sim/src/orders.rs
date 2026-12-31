//! Commands with a target step, the record of all commands and the replay.
//!
//! A command for step `T` works once `T` steps are done, just like a direct one between two
//! steps. All commands of a step run in the order of player and number, so their arrival does
//! not matter.

use crate::data::{Difficulty, Reason};
use crate::houses::Lineup;
use crate::map::Land;
use crate::sim::Sim;
use crate::store::stored;
use std::collections::BTreeMap;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TimedCommand {
    pub tick: i32,
    pub player: i32,
    pub kind: i32,
    pub operands: [i32; 4],
}

stored!(TimedCommand {
    tick,
    player,
    kind,
    operands,
});

/// Answer to a command with a target step. Whether it has an effect shows at its step only.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(i32)]
pub enum Receipt {
    Accepted,
    /// The same command is waiting already.
    Waiting,
    /// Its step is over. Whoever drops it alone drifts apart from the others.
    TooLate,
    /// Another command waits under the same step, player and number.
    Conflict,
    TooFarAhead,
    /// Unknown player or negative number.
    Unknown,
    /// The match is decided, no further step will come.
    MatchOver,
}

impl Receipt {
    pub fn id(self) -> i32 {
        self as i32
    }
}

/// Five minutes. Only keeps the waiting list from growing without end.
const FARTHEST: i32 = 3000;

/// Waiting commands by step, player and number.
pub(crate) type Pending = BTreeMap<(i32, i32, i32), Waiting>;

/// A waiting command as it is saved.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Waiting {
    pub tick: i32,
    pub player: i32,
    pub number: i32,
    pub kind: i32,
    pub operands: [i32; 4],
}

stored!(Waiting {
    tick,
    player,
    number,
    kind,
    operands,
});

impl Waiting {
    pub fn key(&self) -> (i32, i32, i32) {
        (self.tick, self.player, self.number)
    }
}

impl Sim {
    /// Works at once, also between two steps. Accepted commands are recorded.
    /// Unknown players, kinds and operands are refused, never fatal.
    pub fn command(&mut self, player: i32, kind: i32, a: i32, b: i32, c: i32, d: i32) -> Reason {
        let tick = self.tick;
        let reason = self.execute(player, kind, a, b, c, d);
        if reason == Reason::Ok {
            self.log.push(TimedCommand {
                tick,
                player,
                kind,
                operands: [a, b, c, d],
            });
        }
        reason
    }

    /// Lets a command wait for its step. `number` counts the commands of a player.
    pub fn schedule(&mut self, command: TimedCommand, number: i32) -> Receipt {
        let TimedCommand {
            tick,
            player,
            kind,
            operands,
        } = command;
        if !(0..2).contains(&player) || number < 0 {
            return Receipt::Unknown;
        }
        if tick < self.tick {
            return Receipt::TooLate;
        }
        if self.winner.is_some() {
            return Receipt::MatchOver;
        }
        if tick - self.tick > FARTHEST {
            return Receipt::TooFarAhead;
        }
        let waiting = Waiting {
            tick,
            player,
            number,
            kind,
            operands,
        };
        match self.pending.get(&waiting.key()) {
            Some(known) if *known == waiting => Receipt::Waiting,
            Some(_) => Receipt::Conflict,
            None => {
                self.pending.insert(waiting.key(), waiting);
                Receipt::Accepted
            }
        }
    }

    /// Runs all commands whose step has come.
    pub(crate) fn run_due_commands(&mut self) {
        while let Some(entry) = self.pending.first_entry()
            && entry.key().0 <= self.tick
        {
            let Waiting {
                player,
                kind,
                operands: [a, b, c, d],
                ..
            } = entry.remove();
            self.command(player, kind, a, b, c, d);
        }
    }

    /// Every accepted command from outside in the order of execution. Those of the computer
    /// player are missing, because it gives them again in a replay.
    pub fn log(&self) -> &[TimedCommand] {
        &self.log
    }

    /// Plays a match again up to a step or to the victory. Without a difficulty there is no
    /// computer player.
    pub fn replay(
        seed: u32,
        difficulty: Option<Difficulty>,
        log: &[TimedCommand],
        until: i32,
    ) -> Sim {
        Self::replay_on(Land::FIRST, seed, difficulty, log, until)
    }

    pub fn replay_on(
        land: Land,
        seed: u32,
        difficulty: Option<Difficulty>,
        log: &[TimedCommand],
        until: i32,
    ) -> Sim {
        let lineup = Lineup {
            difficulty,
            ..Lineup::default()
        };
        Self::replay_with(land, seed, lineup, log, until)
    }

    /// With the same second computer and the same houses.
    pub fn replay_with(
        land: Land,
        seed: u32,
        lineup: Lineup,
        log: &[TimedCommand],
        until: i32,
    ) -> Sim {
        let mut sim = Sim::with_lineup(land, seed, lineup);
        sim.play_again(log, until);
        sim
    }

    /// The same for a match with research.
    pub fn replay_with_research(
        land: Land,
        seed: u32,
        lineup: Lineup,
        log: &[TimedCommand],
        until: i32,
    ) -> Sim {
        let mut sim = Sim::with_research(land, seed, lineup);
        sim.play_again(log, until);
        sim
    }

    /// From the beginning of the match.
    pub(crate) fn play_again(&mut self, log: &[TimedCommand], until: i32) {
        for command in log.iter().take_while(|command| command.tick <= until) {
            self.run_until(command.tick);
            let [a, b, c, d] = command.operands;
            self.command(command.player, command.kind, a, b, c, d);
        }
        self.run_until(until);
    }

    fn run_until(&mut self, tick: i32) {
        while self.tick < tick && self.winner.is_none() {
            self.tick();
        }
    }
}
