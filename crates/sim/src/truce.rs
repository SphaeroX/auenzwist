//! The letter that announces the first feud in a match with houses, and the peace until its
//! grace is over: `docs/research/Task_16-opponent-war.md`, section 7. Nobody attacks in peace,
//! neither by order nor by himself, and nobody marches to the hostile castle.

use crate::data::{EventKind, Goods, MINUTE, Reason, SECOND, command, ids};
use crate::math::{Point, UNIT};
use crate::sim::{Foe, Sim};
use crate::store::{Damaged, Reader, Stored, stored};

/// The letter comes this long before the first feud could be announced.
const NOTICE: i32 = 30 * SECOND;
/// The first attack comes this long after that at the earliest, and so long the peace holds.
const GRACE: i32 = MINUTE;
/// For the pastures the peace holds two days longer.
const LONGER: i32 = MINUTE;
/// Without a price ceding was always right on "schwer". `CEDE_COINS` in `src/sim/protocol.ts`.
const PRICE_OF_CEDING: Goods = [0, 0, 0, 0, 40];
/// Around the middle of a hostile castle. Else an army would wait at the gate for the end.
const NEAR_CASTLE: i32 = 16 * UNIT;

ids!(
    /// What the receiver of the letter answers. He cannot take it back.
    Answer {
        Accept,
        /// For coins. The own castle brings no food any more.
        Cede,
    }
);

/// There is one in a match at most.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Letter {
    /// Who has written it. The other one answers.
    pub from: usize,
    pub arrived: i32,
    /// Whoever has taken up arms before gets none.
    pub has_grace: bool,
    pub answer: Option<Answer>,
}

stored!(Letter {
    from,
    arrived,
    has_grace,
    answer
});

/// The last but one entry of the core. Without a letter it takes up no words, so that a match
/// without houses keeps its checksums.
#[derive(Clone, Copy, Debug, Default)]
pub(crate) struct Mail(pub Option<Letter>);

impl Stored for Mail {
    fn write(&self, out: &mut Vec<i32>) {
        if let Some(letter) = &self.0 {
            letter.write(out);
        }
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        /// Only the next id follows.
        const REST: usize = 1;
        let has_letter = input.left() > REST;
        has_letter
            .then(|| Letter::read(input))
            .transpose()
            .map(Self)
    }
}

impl Sim {
    pub fn letter(&self) -> Option<Letter> {
        self.mail.0
    }

    /// First step in which both sides may attack again. `None` without a letter with grace.
    pub fn truce_end(&self) -> Option<i32> {
        let letter = self.letter().filter(|letter| letter.has_grace)?;
        let longer = i32::from(letter.answer == Some(Answer::Cede)) * LONGER;
        Some(self.lineup.first_feud(letter.from)? + GRACE + longer)
    }

    pub fn is_truce(&self) -> bool {
        self.truce_end().is_some_and(|end| self.tick < end)
    }

    /// The first feud of the match and who begins it.
    fn first_sender(&self) -> Option<(i32, usize)> {
        self.lineup.houses?;
        // From the lineup, because `opponent` may change later.
        let feuds = (0..2).filter_map(|player| Some((self.lineup.first_feud(player)?, player)));
        feuds.min()
    }

    pub(crate) fn deliver_letter(&mut self) {
        if self.letter().is_some() {
            return;
        }
        let Some((feud, from)) = self.first_sender().filter(|(f, _)| self.tick >= f - NOTICE)
        else {
            return;
        };
        let is_late = self.tick >= feud + GRACE;
        let has_grace = !is_late && !self.is_at_war() && !self.is_anybody_at_hostile_castle();
        self.mail.0 = Some(Letter {
            from,
            arrived: self.tick,
            has_grace,
            answer: None,
        });
        let house = self.house_words()[from];
        let castle = self.castle_center(from);
        self.emit(EventKind::FeudLetter, from, castle, house);
    }

    pub(crate) fn answer_feud(&mut self, player: usize, value: i32) -> Result<(), Reason> {
        let is_open = self.is_truce();
        let letter = self.letter().filter(|_| is_open);
        let letter = letter.ok_or(Reason::UnknownTarget)?;
        if letter.from == player {
            return Err(Reason::NotYours);
        }
        let answer = Answer::from_id(value).filter(|_| letter.answer.is_none());
        let answer = answer.ok_or(Reason::UnknownTarget)?;
        if answer == Answer::Cede {
            if !self.can_pay(player, &PRICE_OF_CEDING) {
                return Err(Reason::NotEnoughGoods);
            }
            self.pay(player, &PRICE_OF_CEDING);
        }
        self.mail.0 = Some(Letter {
            answer: Some(answer),
            ..letter
        });
        Ok(())
    }

    /// Whether the castle of a player brings no food any more.
    pub(crate) fn has_ceded(&self, player: usize) -> bool {
        self.letter()
            .is_some_and(|letter| letter.answer == Some(Answer::Cede) && letter.from != player)
    }

    // ---- What peace forbids ----

    pub(crate) fn is_hostile(&self, player: usize, foe: Foe) -> bool {
        let owner = match foe {
            Foe::Squad(id) => self.squad(id).map(|squad| squad.owner),
            Foe::Building(id) => self.building(id).map(|building| building.owner),
            Foe::Wall(id) => self.piece(id).map(|piece| piece.owner),
            Foe::Gear(id) => self.gear(id).map(|gear| gear.owner),
        };
        owner.is_some_and(|owner| owner != player)
    }

    /// Refused as long as there is peace.
    pub(crate) fn needs_war(&self) -> Result<(), Reason> {
        if self.is_truce() {
            Err(Reason::Truce)
        } else {
            Ok(())
        }
    }

    fn is_at_hostile_castle(&self, player: usize, place: Point) -> bool {
        place.within(self.castle_center(1 - player), NEAR_CASTLE)
    }

    /// Whether a player may send somebody to a place, which is where he really comes to stand.
    pub(crate) fn may_go_to(&self, player: usize, place: Point) -> Result<(), Reason> {
        if self.is_at_hostile_castle(player, place) {
            self.needs_war()
        } else {
            Ok(())
        }
    }

    // ---- What costs the grace ----

    /// Somebody has come to harm or is about to.
    fn is_at_war(&self) -> bool {
        self.has_seen_blood()
            || !self.projectiles.is_empty()
            || self.is_siege_on()
            || (0..self.squads.len()).any(|at| self.is_in_battle(at) && !self.is_at_own_work(at))
    }

    /// The part of it that peace rules out for good.
    fn has_seen_blood(&self) -> bool {
        self.players
            .iter()
            .any(|player| player.fallen > 0 || player.harm_done > 0)
            || self.squads.iter().any(|squad| {
                let mut aims = [squad.goal, squad.foe].into_iter().flatten();
                aims.any(|foe| self.is_hostile(squad.owner, foe))
            })
    }

    /// Sappers have a building or a wall of their own as their foe while they work.
    fn is_at_own_work(&self, at: usize) -> bool {
        let squad = &self.squads[at];
        squad
            .foe
            .is_some_and(|foe| !self.is_hostile(squad.owner, foe))
            && !self.has_just_fought(at)
    }

    fn is_anybody_at_hostile_castle(&self) -> bool {
        self.squads.iter().any(|squad| {
            let men = &self.soldiers[self.members(squad.id)];
            let places = men.iter().map(|man| man.pos);
            let mut places = places.chain([squad.anchor, squad.target]);
            places.any(|place| self.is_at_hostile_castle(squad.owner, place))
        })
    }

    // ---- Saves and display ----

    /// Whether the letter is the one that this match brings, with the answer that was given.
    pub(crate) fn is_letter_sound(&self) -> bool {
        let given = self.log.iter().filter(|c| c.kind == command::ANSWER_FEUD);
        let given = given.map(|command| (command.player, command.operands[0]));
        let Some(letter) = self.letter() else {
            let is_due = |(feud, _): (i32, usize)| self.tick >= feud - NOTICE;
            return !self.first_sender().is_some_and(is_due) && given.count() == 0;
        };
        let Some((feud, from)) = self.first_sender() else {
            return false;
        };
        let latest = if letter.has_grace {
            self.tick.min(feud + GRACE - 1)
        } else {
            self.tick
        };
        let receiver = 1 - from as i32;
        letter.from == from
            && (feud - NOTICE..=latest).contains(&letter.arrived)
            && (letter.has_grace || letter.answer.is_none())
            && given.eq(letter.answer.map(|answer| (receiver, answer.id())))
            && !(self.is_truce() && self.has_seen_blood())
    }

    /// Layout: `FEUD_LETTER` in `src/sim/protocol.ts`.
    pub fn letter_words(&self) -> [i32; 8] {
        let Some(letter) = self.letter() else {
            return [0, -1, -1, -1, -1, -1, 0, 0];
        };
        let is_truce = self.is_truce();
        [
            i32::from(is_truce && letter.answer.is_none()),
            letter.from as i32,
            self.house_words()[letter.from],
            letter.arrived,
            self.truce_end().unwrap_or(-1),
            letter.answer.map_or(-1, Answer::id),
            i32::from(letter.has_grace),
            i32::from(is_truce),
        ]
    }

    /// Houses of both players, -1 in a match without houses.
    pub fn house_words(&self) -> [i32; 2] {
        let houses = self.lineup.houses;
        [0, 1].map(|player| houses.map_or(-1, |houses| houses.of(player).id()))
    }
}
