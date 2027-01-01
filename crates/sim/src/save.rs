//! Saves, checksums and the search for differences.
//! Format: `docs/research/Task_05-deterministic-core.md`, section 7.4.

use crate::data::{DISHES, Difficulty, FOOD, Kind};
use crate::field::Fields;
use crate::folk;
use crate::houses::{Houses, Lineup};
use crate::map::{Land, Map};
use crate::opponent::Opponent;
use crate::orders::{Pending, TimedCommand, Waiting};
use crate::research::Research;
use crate::rng::Rng;
use crate::rules::FINGERPRINT;
use crate::sim::{Building, Sim};
use crate::store::{Damaged, Reader, Stored, stored, sum_of};
use crate::trails;
use crate::truce::Mail;
use std::fmt::Debug;

/// The bytes "AUEN".
const MAGIC: i32 = 1_313_166_657;
/// `Sim::prove` reads saves of other rules. Whoever changes the header, `Setup`, the place of the
/// step in `Core` or the list of commands counts this up, unless old saves keep all their words
/// like those without a `Mark`.
const FORMAT: i32 = 1;

/// Nobody plays that much: matches of an hour had at most 10 088 words. 1 MiB.
const LARGEST_PROVED: usize = 1 << 18;
/// Almost three hours.
const LATEST_PROVED: i32 = 100_000;

/// Why a save cannot be loaded. 0 stands for loaded.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(i32)]
pub enum SaveProblem {
    NotASave = 1,
    OtherFormat,
    /// Made by another version of the simulation.
    OtherRules,
    /// The seed gives another map than the one it was played on.
    OtherMap,
    Damaged,
}

impl SaveProblem {
    pub fn id(self) -> i32 {
        self as i32
    }
}

impl From<Damaged> for SaveProblem {
    fn from(_: Damaged) -> Self {
        Self::Damaged
    }
}

/// Parts of the state with a checksum of their own.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Part {
    Map,
    /// Step, winner, chance, second computer, letter of the feud and next id.
    Core,
    /// With their market rights and then their research behind them as soon as there is something
    /// to tell.
    Players,
    /// With the lines players laid out, then wares, market and rafts, then walls if there are any.
    Buildings,
    Workers,
    /// With their soldiers.
    Squads,
    Projectiles,
    Opponent,
}

impl Part {
    pub const ALL: [Self; 8] = [
        Self::Map,
        Self::Core,
        Self::Players,
        Self::Buildings,
        Self::Workers,
        Self::Squads,
        Self::Projectiles,
        Self::Opponent,
    ];

    /// Same names as in `src/sim/divergence.ts`.
    pub fn name(self) -> &'static str {
        match self {
            Self::Map => "map",
            Self::Core => "core",
            Self::Players => "players",
            Self::Buildings => "buildings",
            Self::Workers => "workers",
            Self::Squads => "squads",
            Self::Projectiles => "projectiles",
            Self::Opponent => "opponent",
        }
    }
}

/// Checksums of all parts after a step.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Checksums {
    pub tick: i32,
    /// Index = `Part`.
    sums: [u32; 8],
}

impl Checksums {
    pub fn of(&self, part: Part) -> u32 {
        self.sums[part as usize]
    }

    pub fn differing(&self, other: &Self) -> Vec<Part> {
        Part::ALL
            .into_iter()
            .filter(|&part| self.of(part) != other.of(part))
            .collect()
    }

    /// Step, then the sums in the order of `Part`.
    pub fn words(&self) -> [i32; 9] {
        let mut words = [self.tick; 9];
        for (word, sum) in words[1..].iter_mut().zip(self.sums) {
            *word = sum.cast_signed();
        }
        words
    }
}

/// The first entry of a part that is not the same in two matches.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Difference {
    pub part: Part,
    /// Place in the list of the part. Market rights come after the players as one entry,
    /// then research as one, soldiers after the squads, lines after the buildings,
    /// wares, market and rafts as one entry after the lines, then all walls as one entry.
    pub entry: usize,
    /// The entry in both matches, `None` if the list is shorter there.
    pub first: Option<String>,
    pub second: Option<String>,
}

struct Setup {
    rules: u32,
    seed: u32,
    /// At the beginning of the match, `None` without a computer player.
    difficulty: Option<Difficulty>,
    land: Land,
    /// Of the second computer.
    rival: Option<Difficulty>,
    houses: Option<Houses>,
    research: Mark,
    map_sum: u32,
}

stored!(Setup {
    rules,
    seed,
    difficulty,
    land,
    rival,
    houses,
    research,
    map_sum,
});

/// Whether the match was begun with research. Without it takes up no words, so that older saves
/// stay as they are.
struct Mark(bool);

impl Stored for Mark {
    fn write(&self, out: &mut Vec<i32>) {
        if self.0 {
            out.push(1);
        }
    }

    /// Only the sum of the map follows.
    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        if input.left() < 2 {
            return Ok(Self(false));
        }
        (input.word()? == 1).then_some(Self(true)).ok_or(Damaged)
    }
}

impl Setup {
    fn lineup(&self) -> Lineup {
        Lineup {
            difficulty: self.difficulty,
            rival: self.rival,
            houses: self.houses,
        }
    }
}

#[derive(Debug)]
struct Core {
    tick: i32,
    winner: Option<usize>,
    rng: Rng,
    rival: Option<Opponent>,
    letter: Mail,
    next_id: i32,
}

stored!(Core {
    tick,
    winner,
    rng,
    rival,
    letter,
    next_id,
});

/// Checksum of a map. Maps are not saved, their seed and their land give them again.
pub(crate) fn map_sum(map: &Map) -> u32 {
    let mut words: Vec<i32> = map.terrain.iter().map(|&terrain| terrain as i32).collect();
    words.extend(&map.heights);
    map.castles.write(&mut words);
    // The first land has none of this.
    if !map.flow.is_empty() {
        map.size.write(&mut words);
        map.starts.write(&mut words);
        map.markets.write(&mut words);
        words.extend(map.flow.iter().map(|&course| i32::from(course)));
    }
    sum_of(&words)
}

impl Sim {
    fn core(&self) -> Core {
        Core {
            tick: self.tick,
            winner: self.winner,
            rng: self.rng.clone(),
            rival: self.rival.clone(),
            letter: self.mail,
            next_id: self.next_id,
        }
    }

    /// Words of all parts except the map, in the order of `Part`.
    fn parts(&self) -> [Vec<i32>; 7] {
        let mut squads = self.squads.words();
        self.soldiers.write(&mut squads);
        let mut players = self.players.words();
        self.rights.write(&mut players);
        if let Some(research) = &self.research {
            research.write(&mut players);
        }
        let mut buildings = self.buildings.words();
        self.stretches.write(&mut buildings);
        self.trade.write(&mut buildings);
        self.walls.write(&mut buildings);
        [
            self.core().words(),
            players,
            buildings,
            self.workers.words(),
            squads,
            self.projectiles.words(),
            self.opponent.words(),
        ]
    }

    pub fn checksums(&self) -> Checksums {
        let mut sums = [self.map_sum; 8];
        for (sum, words) in sums[1..].iter_mut().zip(self.parts()) {
            *sum = sum_of(&words);
        }
        Checksums {
            tick: self.tick,
            sums,
        }
    }

    /// One sum over all parts except the map.
    pub fn checksum(&self) -> u32 {
        sum_of(&self.checksums().words()[2..])
    }

    /// The whole match with waiting and executed commands. Events are left out.
    pub fn save(&self) -> Vec<i32> {
        let setup = Setup {
            rules: FINGERPRINT,
            seed: self.seed,
            difficulty: self.lineup.difficulty,
            land: self.land,
            rival: self.lineup.rival,
            houses: self.lineup.houses,
            research: Mark(self.research.is_some()),
            map_sum: self.map_sum,
        };
        let waiting: Vec<Waiting> = self.pending.values().copied().collect();
        let mut orders = waiting.words();
        self.log.write(&mut orders);

        let mut out = vec![MAGIC, FORMAT];
        let contents = [setup.words()].into_iter().chain(self.parts());
        for content in contents.chain([orders]) {
            content.len().write(&mut out);
            sum_of(&content).write(&mut out);
            out.extend(content);
        }
        out
    }

    /// Accepts only what `save` can have written. Any words are refused without a crash and
    /// without taking much memory. Only a forged file with correct sums may still end a match
    /// later on.
    pub fn load(words: &[i32]) -> Result<Self, SaveProblem> {
        let [
            setup,
            core,
            players,
            buildings,
            workers,
            squads,
            projectiles,
            opponent,
            orders,
        ] = sections_of(words)?;

        // Other rules may have another idea of everything that follows.
        if !has_todays_rules(setup) {
            return Err(SaveProblem::OtherRules);
        }
        let setup = Setup::from_words(setup)?;
        if !setup.land.is_possible() {
            return Err(SaveProblem::Damaged);
        }
        let map = drawn(&setup)?;

        let core = Core::from_words(core)?;
        let (players, (rights, research)) = Stored::from_words(players)?;
        let research: Research = research;
        if !setup.research.0 && research != Research::default() {
            return Err(SaveProblem::Damaged);
        }
        let (buildings, (stretches, (trade, walls))) = Stored::from_words(buildings)?;
        let (squads, soldiers) = Stored::from_words(squads)?;
        let (waiting, log): (Vec<Waiting>, Vec<TimedCommand>) = Stored::from_words(orders)?;
        if !waiting.is_sorted_by(|a, b| a.key() < b.key()) {
            return Err(SaveProblem::Damaged);
        }
        let pending: Pending = waiting.into_iter().map(|w| (w.key(), w)).collect();
        let mut sim = Self {
            seed: setup.seed,
            land: setup.land,
            lineup: setup.lineup(),
            map_sum: setup.map_sum,
            tick: core.tick,
            winner: core.winner,
            players,
            rights,
            research: setup.research.0.then_some(research),
            buildings,
            stretches,
            trade,
            workers: Stored::from_words(workers)?,
            squads,
            soldiers,
            projectiles: Stored::from_words(projectiles)?,
            events: Vec::new(),
            opponent: Stored::from_words(opponent)?,
            rival: core.rival,
            trials: [None; 2],
            mail: core.letter,
            rng: core.rng,
            next_id: core.next_id,
            pending,
            log,
            trails: trails::draw(&map),
            lines_revision: 0,
            walks: vec![map.walk(), map.walk()],
            fields: vec![Fields::new(&map.walk()), Fields::new(&map.walk())],
            side: 0,
            walls,
            output: Vec::new(),
            map,
        };
        if !sim.is_consistent() {
            return Err(SaveProblem::Damaged);
        }
        sim.ways_changed();
        Ok(sim)
    }

    /// Plays a saved match again from its commands and accepts it only if exactly the saved state
    /// comes out, also under other rules. The state from the save itself is never played, so a
    /// forged one does no harm. Takes seconds after a long match.
    pub fn prove(words: &[i32]) -> Result<Self, SaveProblem> {
        if words.len() > LARGEST_PROVED {
            return Err(SaveProblem::NotASave);
        }
        let saved = sections_of(words)?;
        let [setup_words, core, .., orders] = saved;
        let setup = Setup::from_words(setup_words)?;
        let lineup = setup.lineup();
        // Everything else of `Core` may look different under other rules.
        let &until = core.first().ok_or(Damaged)?;
        let (waiting, log): (Vec<Waiting>, Vec<TimedCommand>) = Stored::from_words(orders)?;
        let is_offered = lineup.is_offered() && setup.land.is_new();
        let is_possible = (0..=LATEST_PROVED).contains(&until) && waiting.is_empty();
        // Commands of the computer are not recorded.
        if !is_offered || !is_possible || log.iter().any(|command| command.player != 0) {
            return Err(SaveProblem::Damaged);
        }
        let map = drawn(&setup)?;

        let mut sim = Self::on_map(map, setup.land, setup.seed, lineup, setup.research.0);
        sim.play_again(&log, until);
        let again = sim.save();
        let mut again = sections_of(&again)?;
        // All but the sum of the rules.
        let mut saved = saved;
        saved[0] = &saved[0][1..];
        again[0] = &again[0][1..];
        if again != saved {
            return Err(if has_todays_rules(setup_words) {
                SaveProblem::Damaged
            } else {
                SaveProblem::OtherRules
            });
        }
        // `load` tells no events either.
        sim.events.clear();
        Ok(sim)
    }

    /// How the match was set up: seed, level, size and seats of the land, houses of player 0 and
    /// player 1. -1 for a level or houses that the match does without.
    pub fn setup_words(&self) -> [i32; 6] {
        let level = self.lineup.difficulty.map_or(-1, |level| level as i32);
        let [own, foe] = self.house_words();
        let seed = self.seed.cast_signed();
        [seed, level, self.land.size(), self.land.seats(), own, foe]
    }

    /// Do numbers and references make sense? Foes, goals, targets of arrows and the workplaces
    /// of leaving workers may be gone already.
    fn is_consistent(&self) -> bool {
        let is_owner = |owner: usize| owner < 2;
        let is_player = |player: i32| (0..2).contains(&player);
        let is_id = |id: i32| (1..self.next_id).contains(&id);
        let is_on_map = |point| self.walk().tile_of(point).is_some();
        let ascend = |ids: Vec<i32>| {
            ids.iter().all(|&id| is_id(id)) && ids.is_sorted_by(|before, after| before < after)
        };

        let is_core_sound = self.tick >= 0 && self.next_id >= 1 && self.winner.is_none_or(is_owner);
        let are_players_sound = self.players.iter().all(|player| {
            let food = player.goods[FOOD];
            folk::is_sound(player.mood, &player.mood_parts, &player.larder, food)
                && player.next_dish < DISHES
        });
        // Whoever has lost his castle has lost the match.
        let have_castles = (0..2).all(|player| {
            let is_castle = |b: &&Building| b.owner == player && b.kind == Kind::Castle;
            let castles = self.buildings.iter().filter(is_castle).count();
            castles == 1 || (castles == 0 && self.winner.is_some())
        });
        let are_buildings_sound = ascend(self.buildings.iter().map(|b| b.id).collect())
            && self
                .buildings
                .iter()
                .all(|building| is_owner(building.owner) && has_ground(building, self.map.size));
        let are_lines_sound =
            ascend(self.stretches.iter().map(|s| s.id).collect()) && self.are_lines_sound();
        let are_workers_sound = ascend(self.workers.iter().map(|w| w.id).collect())
            && self.workers.iter().all(|worker| {
                is_owner(worker.owner)
                    && worker.good < 5
                    && is_on_map(worker.pos)
                    && worker.step <= worker.route.len()
                    && worker
                        .route
                        .iter()
                        .all(|&tile| (tile as usize) < self.walk().len())
            });
        let are_squads_sound = ascend(self.squads.iter().map(|s| s.id).collect())
            && self.squads.iter().all(|squad| {
                is_owner(squad.owner)
                    && squad.chase_tile < self.walk().len()
                    && [squad.anchor, squad.target, squad.post]
                        .into_iter()
                        .all(is_on_map)
            });
        let are_soldiers_sound = self.soldiers.is_sorted_by_key(|soldier| soldier.squad)
            && self.soldiers.iter().all(|soldier| {
                is_id(soldier.id)
                    && is_owner(soldier.owner)
                    && is_on_map(soldier.pos)
                    && self.squad_index(soldier.squad).is_some()
            });
        let are_arrows_sound = ascend(self.projectiles.iter().map(|p| p.id).collect())
            && self
                .projectiles
                .iter()
                .all(|arrow| is_owner(arrow.owner) && is_on_map(arrow.from) && is_on_map(arrow.to));
        let is_opponent_sound = self.opponent.as_ref().is_none_or(|opponent| {
            is_owner(opponent.player()) && opponent.is_sound(self.tick, self.map.size)
        });
        // A replay takes him from the setup, so both know him or neither does.
        let is_rival_sound = self.rival.is_some() == self.lineup.rival.is_some()
            && self.rival.as_ref().is_none_or(|rival| {
                rival.player() == 0 && rival.is_sound(self.tick, self.map.size)
            });
        let are_orders_sound = self.pending.values().all(|waiting| {
            is_player(waiting.player) && waiting.number >= 0 && waiting.tick >= self.tick
        }) && self.log.is_sorted_by_key(|command| command.tick)
            && self.log.iter().all(|command| {
                is_player(command.player) && (0..=self.tick).contains(&command.tick)
            });

        is_core_sound
            && are_players_sound
            && have_castles
            && are_buildings_sound
            && are_lines_sound
            && self.is_trade_sound()
            && self.are_walls_sound()
            && are_workers_sound
            && are_squads_sound
            && are_soldiers_sound
            && are_arrows_sound
            && is_opponent_sound
            && is_rival_sound
            && self.is_letter_sound()
            && self.is_rights_sound()
            && self.is_research_sound()
            && are_orders_sound
    }
}

/// The setup, the parts of the state but the map, and the commands. Checks form and sums only.
fn sections_of(words: &[i32]) -> Result<[&[i32]; 9], SaveProblem> {
    let [MAGIC, words @ ..] = words else {
        return Err(SaveProblem::NotASave);
    };
    let (&format, words) = words.split_first().ok_or(Damaged)?;
    if format != FORMAT {
        return Err(SaveProblem::OtherFormat);
    }
    let mut input = Reader::new(words);
    let mut sections: [&[i32]; 9] = [&[]; 9];
    for section in &mut sections {
        *section = read_section(&mut input)?;
    }
    if !input.is_empty() {
        return Err(SaveProblem::Damaged);
    }
    Ok(sections)
}

fn has_todays_rules(setup: &[i32]) -> bool {
    setup.first() == Some(&FINGERPRINT.cast_signed())
}

/// Maps are not saved. Has the seed still the same one?
fn drawn(setup: &Setup) -> Result<Map, SaveProblem> {
    Map::try_draw(setup.seed, setup.land)
        .filter(|map| map_sum(map) == setup.map_sum)
        .ok_or(SaveProblem::OtherMap)
}

/// Length, sum and content.
fn read_section<'a>(input: &mut Reader<'a>) -> Result<&'a [i32], Damaged> {
    let length = usize::read(input)?;
    let sum = u32::read(input)?;
    let content = input.take(length)?;
    (sum_of(content) == sum).then_some(content).ok_or(Damaged)
}

fn has_ground(building: &Building, land: i32) -> bool {
    let inside = 0..=land - building.kind.data().size;
    inside.contains(&building.x)
        && inside.contains(&building.y)
        && (0..4).contains(&building.rotation)
}

/// Compares two matches entry by entry: the first difference of every part that has one.
pub fn differences(a: &Sim, b: &Sim) -> Vec<Difference> {
    let squads = first_difference(Part::Squads, &a.squads, &b.squads).or_else(|| {
        let mut found = first_difference(Part::Squads, &a.soldiers, &b.soldiers)?;
        found.entry += a.squads.len();
        Some(found)
    });
    let buildings = first_difference(Part::Buildings, &a.buildings, &b.buildings).or_else(|| {
        let mut found = first_difference(Part::Buildings, &a.stretches, &b.stretches)?;
        found.entry += a.buildings.len();
        Some(found)
    });
    let buildings = buildings.or_else(|| {
        let mut found = first_difference(
            Part::Buildings,
            std::slice::from_ref(&a.trade),
            std::slice::from_ref(&b.trade),
        )?;
        found.entry += a.buildings.len() + a.stretches.len();
        Some(found)
    });
    let buildings = buildings.or_else(|| {
        let walls = [&a.walls, &b.walls].map(std::slice::from_ref);
        let mut found = first_difference(Part::Buildings, walls[0], walls[1])?;
        found.entry += a.buildings.len() + a.stretches.len() + 1;
        Some(found)
    });
    let players = first_difference(Part::Players, &a.players, &b.players).or_else(|| {
        let mut found = first_difference(Part::Players, &[a.rights], &[b.rights])?;
        found.entry += a.players.len();
        Some(found)
    });
    let players = players.or_else(|| {
        let research = [&a.research, &b.research].map(Option::as_slice);
        let mut found = first_difference(Part::Players, research[0], research[1])?;
        found.entry += a.players.len() + 1;
        Some(found)
    });
    let map = |sim: &Sim| [((sim.seed, sim.land), sim.map_sum)];
    [
        first_difference(Part::Map, &map(a), &map(b)),
        first_difference(Part::Core, &[a.core()], &[b.core()]),
        players,
        buildings,
        first_difference(Part::Workers, &a.workers, &b.workers),
        squads,
        first_difference(Part::Projectiles, &a.projectiles, &b.projectiles),
        first_difference(Part::Opponent, a.opponent.as_slice(), b.opponent.as_slice()),
    ]
    .into_iter()
    .flatten()
    .collect()
}

fn first_difference<T: Stored + Debug>(part: Part, a: &[T], b: &[T]) -> Option<Difference> {
    let words = |entry: Option<&T>| entry.map(Stored::words);
    let text = |entry: Option<&T>| entry.map(|entry| format!("{entry:?}"));
    (0..a.len().max(b.len()))
        .find(|&entry| words(a.get(entry)) != words(b.get(entry)))
        .map(|entry| Difference {
            part,
            entry,
            first: text(a.get(entry)),
            second: text(b.get(entry)),
        })
}
