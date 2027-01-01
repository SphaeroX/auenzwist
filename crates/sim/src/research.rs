//! Research: three ways of five steps, with one of two choices on the third and the fifth. It only
//! exists in matches that were begun with it. Table, rules and numbers:
//! `docs/research/Task_18-research.md`, sections 2 to 4.
//!
//! Nothing is ever added up: every rule asks `Sim::has` in one place. So neither loading nor a
//! second order can count an advance twice.

use crate::bastions::Bastions;
use crate::blockade::Blockade;
use crate::commerce::Commerce;
use crate::data::{COINS, EventKind, Goods, Kind, PROTOCOL_VERSION, Reason, SECOND, command, ids};
use crate::field_craft::FieldCraft;
use crate::opponent::Opponent;
use crate::sim::{Building, Sim, Task};
use crate::snapshot::write_kind;
use crate::steward::REST;
use crate::store::{Damaged, Reader, Stored, stored};
use crate::strongholds::Strongholds;
use crate::trade_rights::TradeRights;

ids!(Way {
    Trade,
    Fortress,
    War
});

ids!(
    /// Seven in each way: the first and the second step, both choices of the third, the fourth,
    /// both choices of the fifth.
    Advance {
        MarketOrder,
        Staple,
        TollRight,
        EscortRight,
        Exchange,
        HiredTroops,
        MarketDay,
        MasonsLodge,
        Portcullis,
        Moat,
        Outwall,
        Hoardings,
        Keep,
        Outwork,
        Smithcraft,
        MarchOrder,
        LanceCharge,
        SpearWall,
        FieldCamp,
        MasterArmourer,
        Encirclement,
    }
);

#[derive(Clone, Copy, Debug)]
pub struct AdvanceData {
    pub way: Way,
    /// From 1 to 5. Any advance of the step before in the same way opens it.
    pub step: i32,
    /// Shuts this one out in the same match.
    pub alternative: Option<Advance>,
    pub coins: i32,
    /// With all scribes.
    pub ticks: i32,
}

const fn first(way: Way) -> AdvanceData {
    advance(way, 1, None, 40, 60)
}

const fn second(way: Way) -> AdvanceData {
    advance(way, 2, None, 70, 90)
}

const fn third(way: Way, other: Advance) -> AdvanceData {
    advance(way, 3, Some(other), 110, 120)
}

const fn fourth(way: Way) -> AdvanceData {
    advance(way, 4, None, 150, 150)
}

const fn fifth(way: Way, other: Advance) -> AdvanceData {
    advance(way, 5, Some(other), 200, 180)
}

const fn advance(
    way: Way,
    step: i32,
    alternative: Option<Advance>,
    coins: i32,
    seconds: i32,
) -> AdvanceData {
    AdvanceData {
        way,
        step,
        alternative,
        coins,
        ticks: seconds * SECOND,
    }
}

/// Index = `Advance`.
const ADVANCES: [AdvanceData; 21] = [
    first(Way::Trade),
    second(Way::Trade),
    third(Way::Trade, Advance::EscortRight),
    third(Way::Trade, Advance::TollRight),
    fourth(Way::Trade),
    fifth(Way::Trade, Advance::MarketDay),
    fifth(Way::Trade, Advance::HiredTroops),
    first(Way::Fortress),
    second(Way::Fortress),
    third(Way::Fortress, Advance::Outwall),
    third(Way::Fortress, Advance::Moat),
    fourth(Way::Fortress),
    fifth(Way::Fortress, Advance::Outwork),
    fifth(Way::Fortress, Advance::Keep),
    first(Way::War),
    second(Way::War),
    third(Way::War, Advance::SpearWall),
    third(Way::War, Advance::LanceCharge),
    fourth(Way::War),
    fifth(Way::War, Advance::Encirclement),
    fifth(Way::War, Advance::MasterArmourer),
];

/// Orders that only an advance allows.
const ORDERS: [(i32, Advance); 13] = [
    (command::PRESET, Advance::MarketOrder),
    (command::STAPLE, Advance::Staple),
    (command::CART, Advance::EscortRight),
    (command::EXCHANGE, Advance::Exchange),
    (command::HIRE, Advance::HiredTroops),
    (command::MARKET_DAY, Advance::MarketDay),
    (command::DROP_GATE, Advance::Portcullis),
    (command::BUILD_MOAT, Advance::Moat),
    (command::BUILD_OUTWALL, Advance::Outwall),
    (command::BUILD_HOARDING, Advance::Hoardings),
    (command::GARRISON, Advance::Keep),
    (command::BUILD_OUTWORK, Advance::Outwork),
    (command::BUILD_CAMP, Advance::FieldCamp),
];

/// Scribes that write at the same time. Work is counted in steps of one of them.
const SCRIBES: i32 = 2;
/// So long nobody writes before it is told.
const SILENCE: i32 = 30 * SECOND;

impl Advance {
    pub fn data(self) -> &'static AdvanceData {
        &ADVANCES[self as usize]
    }

    fn bit(self) -> u32 {
        1 << self as u32
    }

    /// Steps of a single scribe.
    fn work(self) -> i32 {
        self.data().ticks * SCRIBES
    }

    pub(crate) fn price(self) -> Goods {
        let mut price = [0; COINS + 1];
        price[COINS] = self.data().coins;
        price
    }
}

/// What is being studied.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Project {
    pub advance: Advance,
    /// Steps of a single scribe that are still missing.
    pub left: i32,
}

stored!(Project { advance, left });

/// The research of one house.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Study {
    /// One bit for each `Advance`.
    pub known: u32,
    pub running: Option<Project>,
    /// Steps since somebody wrote, up to `SILENCE`.
    pub silent: i32,
}

stored!(Study {
    known,
    running,
    silent
});

impl Study {
    pub fn knows(&self, advance: Advance) -> bool {
        self.known & advance.bit() != 0
    }

    /// Without any check. Rules are in `Sim::check_research`.
    pub fn learn(&mut self, advance: Advance) {
        self.known |= advance.bit();
    }

    fn studies(&self, advance: Advance) -> bool {
        self.running
            .is_some_and(|project| project.advance == advance)
    }

    fn is_excluded(&self, advance: Advance) -> bool {
        let other = advance.data().alternative;
        other.is_some_and(|other| self.knows(other) || self.studies(other))
    }

    fn has_step_before(&self, advance: Advance) -> bool {
        let AdvanceData { way, step, .. } = *advance.data();
        let leads_here = |other: &&Advance| {
            let other = other.data();
            other.way == way && other.step == step - 1
        };
        let mut before = Advance::ALL.iter().filter(leads_here);
        step == 1 || before.any(|&other| self.knows(other))
    }

    /// Whether the rules can have led here.
    fn is_sound(&self) -> bool {
        let is_possible = |advance| !self.is_excluded(advance) && self.has_step_before(advance);
        let mut known = Advance::ALL.iter().filter(|advance| self.knows(**advance));
        let is_project_sound = match self.running {
            Some(Project { advance, left }) => {
                is_possible(advance)
                    && !self.knows(advance)
                    && (1..=advance.work()).contains(&left)
                    && (0..=SILENCE).contains(&self.silent)
            }
            None => self.silent == 0,
        };
        self.known >> Advance::ALL.len() == 0
            && known.all(|&advance| is_possible(advance))
            && is_project_sound
    }
}

/// The last entry of the players, behind the market rights. As long as nothing has happened it
/// takes up no words. Otherwise it begins with `BLOCK`, which no market rights begin with.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Research {
    pub houses: [Study; 2],
    /// Until when a computer does not look for a place for its scriptorium again. Index = player.
    /// Only written once one of them rests, `steward.rs` has no room for later kinds.
    pub desk_rests: [i32; 2],
    /// Between the houses and the rests, with a mark of its own.
    pub trade: TradeRights,
    /// Behind the trade, with a mark of its own as well.
    pub craft: FieldCraft,
    /// Behind the art of war, with a mark of its own.
    pub strongholds: Strongholds,
    /// The later steps of trade, behind the fortress, with a mark of its own.
    pub commerce: Commerce,
    /// Who is encircled, behind the later steps of trade, with a mark of its own.
    pub blockade: Blockade,
    /// The later steps of the fortress, behind the blockade, with a mark of its own.
    pub bastions: Bastions,
}

const BLOCK: i32 = -1;

impl Stored for Research {
    fn write(&self, out: &mut Vec<i32>) {
        if *self != Self::default() {
            out.push(BLOCK);
            self.houses.write(out);
            self.trade.write_block(out);
            self.craft.write_block(out);
            self.strongholds.write_block(out);
            self.commerce.write_block(out);
            self.blockade.write_block(out);
            self.bastions.write_block(out);
            if self.desk_rests != [0; 2] {
                self.desk_rests.write(out);
            }
        }
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        if input.is_empty() {
            return Ok(Self::default());
        }
        if input.word()? != BLOCK {
            return Err(Damaged);
        }
        let houses = Stored::read(input)?;
        let trade = TradeRights::read_block(input)?;
        let craft = FieldCraft::read_block(input)?;
        let strongholds = Strongholds::read_block(input)?;
        let commerce = Commerce::read_block(input)?;
        let blockade = Blockade::read_block(input)?;
        let bastions = Bastions::read_block(input)?;
        let desk_rests = if input.is_empty() {
            None
        } else {
            Some(Stored::read(input)?)
        };
        let research = Self {
            houses,
            desk_rests: desk_rests.unwrap_or_default(),
            trade,
            craft,
            strongholds,
            commerce,
            blockade,
            bastions,
        };
        // Neither the beginning nor a computer that does not rest has two ways to be written.
        let is_beginning = research == Self::default() || desk_rests == Some([0; 2]);
        (!is_beginning).then_some(research).ok_or(Damaged)
    }
}

impl Sim {
    fn study(&self, player: usize) -> Option<&Study> {
        self.research.as_ref().map(|all| &all.houses[player])
    }

    /// The only question that rules may ask about research.
    pub fn has(&self, player: usize, advance: Advance) -> bool {
        self.study(player).is_some_and(|study| study.knows(advance))
    }

    /// The oldest finished scriptorium. Any further one brings nothing.
    fn desk(&self, player: usize) -> Option<&Building> {
        self.finished(player)
            .find(|building| building.kind == Kind::Scriptorium)
    }

    /// Whether scribes are needed here right now.
    pub(crate) fn is_studied_in(&self, building: &Building) -> bool {
        building.kind == Kind::Scriptorium
            && self
                .study(building.owner)
                .is_some_and(|study| study.running.is_some())
            && self
                .desk(building.owner)
                .is_some_and(|desk| desk.id == building.id)
    }

    /// Whether scribes sit in a scriptorium of this player, or will as soon as it stands.
    pub(crate) fn needs_scribes(&self, player: usize) -> bool {
        self.study(player)
            .is_some_and(|study| study.running.is_some())
    }

    pub(crate) fn does_desk_rest(&self, player: usize) -> bool {
        let research = self.research.as_ref();
        research.is_some_and(|research| research.desk_rests[player] > self.tick)
    }

    /// The computer found no place for a scriptorium.
    pub(crate) fn rest_desk(&mut self, player: usize) {
        if let Some(research) = &mut self.research {
            research.desk_rests[player] = self.tick + REST;
        }
    }

    /// What an order for this advance would be answered with. For the display as well.
    pub fn can_research(&self, player: i32, advance: i32) -> Reason {
        let Some(player) = usize::try_from(player).ok().filter(|player| *player < 2) else {
            return Reason::UnknownTarget;
        };
        if self.winner.is_some() {
            return Reason::MatchOver;
        }
        self.check_research(player, advance)
            .err()
            .unwrap_or(Reason::Ok)
    }

    fn check_research(&self, player: usize, advance: i32) -> Result<Advance, Reason> {
        let study = self.study(player).ok_or(Reason::UnknownTarget)?;
        let advance = Advance::from_id(advance).ok_or(Reason::UnknownTarget)?;
        // What is missing for good comes before what is missing at the moment.
        if study.knows(advance) {
            Err(Reason::AlreadyKnown)
        } else if study.is_excluded(advance) {
            Err(Reason::Excluded)
        } else if !study.has_step_before(advance) {
            Err(Reason::EarlierStep)
        } else if self.desk(player).is_none() {
            Err(Reason::NeedsScriptorium)
        } else if study.running.is_some() {
            Err(Reason::ResearchRunning)
        } else if !self.can_pay(player, &advance.price()) {
            Err(Reason::NotEnoughGoods)
        } else {
            Ok(advance)
        }
    }

    /// The coins are gone at once, and nobody can call it off.
    pub(crate) fn begin_research(&mut self, player: usize, advance: i32) -> Result<(), Reason> {
        let advance = self.check_research(player, advance)?;
        self.pay(player, &advance.price());
        if let Some(research) = &mut self.research {
            research.houses[player].running = Some(Project {
                advance,
                left: advance.work(),
            });
        }
        Ok(())
    }

    /// Whether research allows this order.
    pub(crate) fn allows_order(&self, player: usize, order: i32) -> Result<(), Reason> {
        match ORDERS.iter().find(|(kind, _)| *kind == order) {
            Some(_) if self.research.is_none() => Err(Reason::UnknownTarget),
            Some(&(_, advance)) if !self.has(player, advance) => Err(Reason::NotResearched),
            _ => Ok(()),
        }
    }

    /// Whether research allows this kind of building. Without research there is no scriptorium,
    /// and everybody may build a smithy.
    pub(crate) fn allows_kind(&self, player: usize, kind: Kind) -> Result<(), Reason> {
        let has_research = self.research.is_some();
        match kind {
            // Only squads build a camp, see `camp.rs`.
            Kind::Camp => Err(Reason::UnknownTarget),
            Kind::Scriptorium if !has_research => Err(Reason::UnknownTarget),
            Kind::Smithy if has_research && !self.has(player, Advance::Smithcraft) => {
                Err(Reason::NotResearched)
            }
            _ => Ok(()),
        }
    }

    /// Those who write, not those who are on their way.
    fn scribes(&self, player: usize) -> i32 {
        let Some(desk) = self.desk(player) else {
            return 0;
        };
        let writes = |task: Task| matches!(task, Task::Working(_));
        let scribes = self.workers_of(desk.id).filter(|man| writes(man.task));
        (scribes.count() as i32).min(SCRIBES)
    }

    pub(crate) fn step_research(&mut self) {
        for player in 0..2 {
            let scribes = match self.study(player) {
                Some(study) if study.running.is_some() => self.scribes(player),
                _ => continue,
            };
            let Some(news) = self
                .research
                .as_mut()
                .and_then(|research| research.houses[player].write_on(scribes))
            else {
                continue;
            };
            let at = self
                .desk(player)
                .map_or_else(|| self.castle_center(player), Building::center);
            let (kind, advance) = news;
            self.emit(kind, player, at, advance.id());
        }
    }

    /// For the display, `RESEARCH` in `docs/architecture.md`. What player 0 knows as bits, what he
    /// studies or -1, what is missing in steps of a single scribe, scribes who write, 1 with a
    /// finished scriptorium, what the other house knows or -1 until the match is over, then for
    /// each `Advance` the answer to an order. Empty without research.
    pub fn research_words(&self) -> Vec<i32> {
        let Some(Research {
            houses: [own, foe], ..
        }) = &self.research
        else {
            return Vec::new();
        };
        let foe = self.winner.map_or(-1, |_| foe.known.cast_signed());
        let mut out = vec![
            own.known.cast_signed(),
            own.running.map_or(-1, |project| project.advance.id()),
            own.running.map_or(0, |project| project.left),
            self.scribes(0),
            i32::from(self.desk(0).is_some()),
            foe,
        ];
        let ids = Advance::ALL.iter().map(|advance| advance.id());
        out.extend(ids.map(|id| self.can_research(0, id).id()));
        out
    }

    /// Whether the rules can have led to this research, and to what needs it.
    pub(crate) fn is_research_sound(&self) -> bool {
        let is_old = |kind: Kind| Kind::ALL.contains(&kind);
        match &self.research {
            Some(research) => {
                let computers = [&self.rival, &self.opponent];
                let mut rests = research.desk_rests.iter().zip(computers);
                let is_rest_sound = |(&until, computer): (&i32, &Option<Opponent>)| {
                    let latest = i64::from(self.tick) + i64::from(REST);
                    until == 0 || (computer.is_some() && until > 0 && i64::from(until) <= latest)
                };
                let is_allowed = |building: &Building| {
                    building.kind != Kind::Smithy || self.has(building.owner, Advance::Smithcraft)
                };
                research.houses.iter().all(Study::is_sound)
                    && rests.all(is_rest_sound)
                    && self.are_trade_rights_sound(&research.trade)
                    && self.is_field_craft_sound(&research.craft)
                    && self.are_strongholds_sound(&research.strongholds)
                    && self.is_commerce_sound(&research.commerce)
                    && self.is_blockade_sound(&research.blockade)
                    && self.are_bastions_sound(&research.bastions)
                    && self.are_camps_sound()
                    && self.buildings.iter().all(is_allowed)
            }
            None => {
                let computers = [&self.opponent, &self.rival].into_iter().flatten();
                let mut goals = computers.filter_map(|computer| computer.town.goal);
                self.buildings.iter().all(|building| is_old(building.kind)) && goals.all(is_old)
            }
        }
    }
}

impl Study {
    /// One step with so many scribes. Result: what there is to tell.
    fn write_on(&mut self, scribes: i32) -> Option<(EventKind, Advance)> {
        let project = self.running.as_mut()?;
        let advance = project.advance;
        if scribes == 0 {
            let was_told = self.silent == SILENCE;
            self.silent = (self.silent + 1).min(SILENCE);
            let is_news = !was_told && self.silent == SILENCE;
            return is_news.then_some((EventKind::ResearchHalted, advance));
        }
        self.silent = 0;
        project.left -= scribes;
        if project.left > 0 {
            return None;
        }
        self.running = None;
        self.learn(advance);
        Some((EventKind::ResearchDone, advance))
    }
}

/// Version, number of advances and words of each, first kind that only exists with research,
/// number of such kinds that a town builds and words of each, scribes. Then for each `Advance` way, step,
/// alternative or -1, coins and steps, and for each kind the words of `definition_words`.
pub fn research_definition_words() -> Vec<i32> {
    let mut kinds = Vec::new();
    // The camp has words of its own, see `camp.rs`.
    let new = &[Kind::Scriptorium];
    for &kind in new {
        write_kind(kind, &mut kinds);
    }
    let mut out = vec![
        PROTOCOL_VERSION,
        Advance::ALL.len() as i32,
        5,
        Kind::ALL.len() as i32,
        new.len() as i32,
        (kinds.len() / new.len()) as i32,
        SCRIBES,
    ];
    for advance in Advance::ALL {
        let data = advance.data();
        out.extend([
            data.way.id(),
            data.step,
            data.alternative.map_or(-1, Advance::id),
            data.coins,
            data.ticks,
        ]);
    }
    out.extend(kinds);
    out
}
