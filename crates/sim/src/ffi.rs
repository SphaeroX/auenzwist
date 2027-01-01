//! C interface for WebAssembly. Exporting a name counts as unsafe code, everything else is safe.
//!
//! Pointers stay valid until the next call that fills the same buffer.
#![allow(
    unsafe_code,
    reason = "`no_mangle` is an unsafe attribute; there are no unsafe blocks"
)]

use crate::data::{Difficulty, Reason};
use crate::houses::{House, Houses, Lineup};
use crate::map::{Land, Map};
use crate::orders::{Receipt, TimedCommand};
use crate::research::research_definition_words;
use crate::save::SaveProblem;
use crate::siege::siege_definition_words;
use crate::sim::Sim;
use crate::snapshot::{
    definition_words, folk_definition_words, map_words, places_words, works_definition_words,
};
use crate::war::war_definition_words;
use std::cell::RefCell;

#[derive(Default)]
struct Session {
    sim: Option<Sim>,
    map: Vec<i32>,
    places: Vec<i32>,
    preview_map: Vec<i32>,
    preview_places: Vec<i32>,
    definitions: Vec<i32>,
    snapshot: Vec<i32>,
    save: Vec<i32>,
    /// Filled by JavaScript.
    load: Vec<i32>,
    checksums: Vec<i32>,
    line_plan: Vec<i32>,
    ways: Vec<i32>,
    walls: Vec<i32>,
    folk_definitions: Vec<i32>,
    folk: Vec<i32>,
    trade_definitions: Vec<i32>,
    trade: Vec<i32>,
    way_field: Vec<i32>,
    war_definitions: Vec<i32>,
    war: Vec<i32>,
    siege_definitions: Vec<i32>,
    siege: Vec<i32>,
    letter: Vec<i32>,
    houses: Vec<i32>,
    rights: Vec<i32>,
    research_definitions: Vec<i32>,
    research: Vec<i32>,
    trade_rights: Vec<i32>,
    field_craft: Vec<i32>,
    strongholds: Vec<i32>,
    commerce: Vec<i32>,
    campaign: Vec<i32>,
    bastions: Vec<i32>,
    town_plan: Vec<i32>,
    setup: Vec<i32>,
}

impl Session {
    fn begin(&mut self, sim: Sim) {
        self.map = sim.map_words();
        self.places = sim.places_words();
        self.definitions = definition_words();
        self.folk_definitions = folk_definition_words();
        self.trade_definitions = works_definition_words();
        self.war_definitions = war_definition_words();
        self.siege_definitions = siege_definition_words();
        self.research_definitions = research_definition_words();
        self.snapshot.clear();
        self.sim = Some(sim);
    }
}

thread_local! {
    static SESSION: RefCell<Session> = RefCell::default();
}

fn with<R>(action: impl FnOnce(&mut Session) -> R) -> R {
    SESSION.with_borrow_mut(action)
}

/// Unknown difficulties count as the easiest one.
fn difficulty_of(id: u32) -> Difficulty {
    i32::try_from(id)
        .ok()
        .and_then(Difficulty::from_id)
        .unwrap_or(Difficulty::Easy)
}

/// On the first land.
#[unsafe(no_mangle)]
pub extern "C" fn sim_new(seed: u32, difficulty: u32) {
    let sim = Sim::new(seed, difficulty_of(difficulty));
    with(|session| session.begin(sim));
}

/// Result: 0, or 1 if there is no such land; then the running match goes on unchanged.
#[unsafe(no_mangle)]
pub extern "C" fn sim_new_on(seed: u32, difficulty: u32, size: i32, seats: i32) -> i32 {
    let Some(land) = Land::new(size, seats) else {
        return 1;
    };
    let sim = Sim::on(land, seed, Some(difficulty_of(difficulty)));
    with(|session| session.begin(sim));
    0
}

/// With the house of the human and that of the computer. Result: 0, 1 if there is no such land,
/// 2 if a house is unknown or both are the same; then the running match goes on unchanged.
#[unsafe(no_mangle)]
pub extern "C" fn sim_new_houses(
    seed: u32,
    difficulty: u32,
    size: i32,
    seats: i32,
    house: i32,
    foe: i32,
) -> i32 {
    begin_with_houses(seed, difficulty, [size, seats], [house, foe], false)
}

/// The same with research. Operands and result as for `sim_new_houses`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_new_research(
    seed: u32,
    difficulty: u32,
    size: i32,
    seats: i32,
    house: i32,
    foe: i32,
) -> i32 {
    begin_with_houses(seed, difficulty, [size, seats], [house, foe], true)
}

fn begin_with_houses(
    seed: u32,
    difficulty: u32,
    [size, seats]: [i32; 2],
    [house, foe]: [i32; 2],
    has_research: bool,
) -> i32 {
    let Some(land) = Land::new(size, seats) else {
        return 1;
    };
    let pair = House::from_id(house).zip(House::from_id(foe));
    let Some(houses) = pair.and_then(|(own, foe)| Houses::new(own, foe)) else {
        return 2;
    };
    let lineup = Lineup {
        difficulty: Some(difficulty_of(difficulty)),
        rival: None,
        houses: Some(houses),
    };
    let sim = if has_research {
        Sim::with_research(land, seed, lineup)
    } else {
        Sim::with_lineup(land, seed, lineup)
    };
    with(|session| session.begin(sim));
    0
}

/// Draws a land without a match. Result as for `sim_new_on`; then the preview stays as it was.
#[unsafe(no_mangle)]
pub extern "C" fn sim_preview(seed: u32, size: i32, seats: i32) -> i32 {
    let Some(land) = Land::new(size, seats) else {
        return 1;
    };
    let map = Map::draw(seed, land);
    with(|session| {
        session.preview_map = map_words(&map);
        session.preview_places = places_words(seed, &map);
    });
    0
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_preview_map() -> *const i32 {
    with(|session| session.preview_map.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_preview_map_len() -> u32 {
    with(|session| session.preview_map.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_preview_places() -> *const i32 {
    with(|session| session.preview_places.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_preview_places_len() -> u32 {
    with(|session| session.preview_places.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_places() -> *const i32 {
    with(|session| session.places.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_places_len() -> u32 {
    with(|session| session.places.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_map() -> *const i32 {
    with(|session| session.map.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_map_len() -> u32 {
    with(|session| session.map.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_definitions() -> *const i32 {
    with(|session| session.definitions.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_definitions_len() -> u32 {
    with(|session| session.definitions.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_command(player: i32, kind: i32, a: i32, b: i32, c: i32, d: i32) -> i32 {
    with(|session| {
        session
            .sim
            .as_mut()
            .map_or(Reason::MatchOver, |sim| {
                sim.command(player, kind, a, b, c, d)
            })
            .id()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_can_place(player: i32, building: i32, x: i32, y: i32, rotation: i32) -> i32 {
    with(|session| {
        session
            .sim
            .as_ref()
            .map_or(Reason::MatchOver, |sim| {
                sim.can_place(player, building, x, y, rotation)
            })
            .id()
    })
}

/// What a line from tile to tile would do and cost. Layout: `LinePlan::words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_plan_line(player: i32, line: i32, from: i32, to: i32) -> *const i32 {
    with(|session| {
        let plan = session
            .sim
            .as_ref()
            .map(|sim| sim.plan_line(player, line, from, to).words());
        session.line_plan = plan.unwrap_or_default();
        session.line_plan.as_ptr()
    })
}

/// Length of the last plan.
#[unsafe(no_mangle)]
pub extern "C" fn sim_plan_line_len() -> u32 {
    with(|session| session.line_plan.len() as u32)
}

/// Layout: `Sim::lines_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_ways() -> *const i32 {
    with(|session| {
        session.ways = session
            .sim
            .as_ref()
            .map(Sim::lines_words)
            .unwrap_or_default();
        session.ways.as_ptr()
    })
}

/// Length of the last list of ways.
#[unsafe(no_mangle)]
pub extern "C" fn sim_ways_len() -> u32 {
    with(|session| session.ways.len() as u32)
}

/// Another number whenever a stretch of a match was added or removed.
#[unsafe(no_mangle)]
pub extern "C" fn sim_ways_revision() -> u32 {
    with(|session| session.sim.as_ref().map_or(0, Sim::lines_revision))
}

/// Whether a gate or tower could be built into the wall on a tile. Id of a reason.
#[unsafe(no_mangle)]
pub extern "C" fn sim_plan_part(player: i32, part: i32, tile: i32) -> i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        let answer = sim.map(|sim| sim.plan_part(player, part, tile));
        answer.unwrap_or(Reason::UnknownTarget).id()
    })
}

/// Layout: `Sim::wall_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_walls() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.walls = sim.map(Sim::wall_words).unwrap_or_default();
        session.walls.as_ptr()
    })
}

/// Length of the last list of walls.
#[unsafe(no_mangle)]
pub extern "C" fn sim_walls_len() -> u32 {
    with(|session| session.walls.len() as u32)
}

/// Another number whenever something about a wall or the men on it changed.
#[unsafe(no_mangle)]
pub extern "C" fn sim_walls_revision() -> u32 {
    with(|session| session.sim.as_ref().map_or(0, Sim::walls_revision))
}

/// What an order of a siege would be answered with. Operands as of the order, id of a reason.
#[unsafe(no_mangle)]
pub extern "C" fn sim_plan_siege(player: i32, kind: i32, a: i32, b: i32, c: i32, d: i32) -> i32 {
    with(|session| {
        let sim = session.sim.as_mut();
        let answer = sim.map(|sim| sim.plan_siege(player, kind, [a, b, c, d]));
        answer.unwrap_or(Reason::UnknownTarget).id()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_siege_definitions() -> *const i32 {
    with(|session| session.siege_definitions.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_siege_definitions_len() -> u32 {
    with(|session| session.siege_definitions.len() as u32)
}

/// Layout: `Sim::siege_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_siege() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.siege = sim.map(Sim::siege_words).unwrap_or_default();
        session.siege.as_ptr()
    })
}

/// Length of the last list of gear, fire and bees.
#[unsafe(no_mangle)]
pub extern "C" fn sim_siege_len() -> u32 {
    with(|session| session.siege.len() as u32)
}

/// Another number whenever something about a siege changed.
#[unsafe(no_mangle)]
pub extern "C" fn sim_siege_revision() -> u32 {
    with(|session| session.sim.as_ref().map_or(0, Sim::siege_revision))
}

/// Layout: `Sim::letter_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_feud_letter() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.letter = sim.map_or_else(Vec::new, |sim| sim.letter_words().to_vec());
        session.letter.as_ptr()
    })
}

/// Length of the last letter, 0 before the first match.
#[unsafe(no_mangle)]
pub extern "C" fn sim_feud_letter_len() -> u32 {
    with(|session| session.letter.len() as u32)
}

/// Layout: `Sim::rights_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_market_rights() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.rights = sim.map_or_else(Vec::new, |sim| sim.rights_words().to_vec());
        session.rights.as_ptr()
    })
}

/// Length of the last market rights, 0 before the first match.
#[unsafe(no_mangle)]
pub extern "C" fn sim_market_rights_len() -> u32 {
    with(|session| session.rights.len() as u32)
}

/// 1 if the running match was begun or loaded with research, else 0.
#[unsafe(no_mangle)]
pub extern "C" fn sim_has_research() -> i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        i32::from(sim.is_some_and(|sim| sim.research.is_some()))
    })
}

/// Layout: `research_definition_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_research_definitions() -> *const i32 {
    with(|session| session.research_definitions.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_research_definitions_len() -> u32 {
    with(|session| session.research_definitions.len() as u32)
}

/// Layout: `Sim::research_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_research() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.research = sim.map(Sim::research_words).unwrap_or_default();
        session.research.as_ptr()
    })
}

/// Length of the last research, 0 in a match without it.
#[unsafe(no_mangle)]
pub extern "C" fn sim_research_len() -> u32 {
    with(|session| session.research.len() as u32)
}

/// Layout: `Sim::trade_rights_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_trade_rights() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.trade_rights = sim.map(Sim::trade_rights_words).unwrap_or_default();
        session.trade_rights.as_ptr()
    })
}

/// Length of the last trade rights, 0 in a match without research.
#[unsafe(no_mangle)]
pub extern "C" fn sim_trade_rights_len() -> u32 {
    with(|session| session.trade_rights.len() as u32)
}

/// Layout: `Sim::field_craft_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_field_craft() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.field_craft = sim.map(Sim::field_craft_words).unwrap_or_default();
        session.field_craft.as_ptr()
    })
}

/// Length of the last field craft, 0 while no squad makes use of it.
#[unsafe(no_mangle)]
pub extern "C" fn sim_field_craft_len() -> u32 {
    with(|session| session.field_craft.len() as u32)
}

/// Layout: `Sim::stronghold_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_strongholds() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.strongholds = sim.map(Sim::stronghold_words).unwrap_or_default();
        session.strongholds.as_ptr()
    })
}

/// Length of the last state of the strongholds, 0 without research.
#[unsafe(no_mangle)]
pub extern "C" fn sim_strongholds_len() -> u32 {
    with(|session| session.strongholds.len() as u32)
}

/// Layout: `Sim::commerce_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_commerce() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.commerce = sim.map(Sim::commerce_words).unwrap_or_default();
        session.commerce.as_ptr()
    })
}

/// Length of the last state of the later steps of trade, 0 without research.
#[unsafe(no_mangle)]
pub extern "C" fn sim_commerce_len() -> u32 {
    with(|session| session.commerce.len() as u32)
}

/// Layout: `Sim::campaign_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_campaign() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.campaign = sim.map(Sim::campaign_words).unwrap_or_default();
        session.campaign.as_ptr()
    })
}

/// Length of the last state of camps and encirclements, 0 without research.
#[unsafe(no_mangle)]
pub extern "C" fn sim_campaign_len() -> u32 {
    with(|session| session.campaign.len() as u32)
}

/// Layout: `Sim::bastion_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_bastions() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.bastions = sim.map(Sim::bastion_words).unwrap_or_default();
        session.bastions.as_ptr()
    })
}

/// Length of the last state of hoardings, outworks and garrisons, 0 without research.
#[unsafe(no_mangle)]
pub extern "C" fn sim_bastions_len() -> u32 {
    with(|session| session.bastions.len() as u32)
}

/// The houses of the running match, as they were given or loaded: `Sim::house_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_houses() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.houses = sim.map_or_else(Vec::new, |sim| sim.house_words().to_vec());
        session.houses.as_ptr()
    })
}

/// Length of the last list of houses, 0 before the first match.
#[unsafe(no_mangle)]
pub extern "C" fn sim_houses_len() -> u32 {
    with(|session| session.houses.len() as u32)
}

/// How the running match was set up: `Sim::setup_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_match_setup() -> *const i32 {
    with(|session| {
        let sim = session.sim.as_ref();
        session.setup = sim.map_or_else(Vec::new, |sim| sim.setup_words().to_vec());
        session.setup.as_ptr()
    })
}

/// Length of the last setup, 0 before the first match.
#[unsafe(no_mangle)]
pub extern "C" fn sim_match_setup_len() -> u32 {
    with(|session| session.setup.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_folk_definitions() -> *const i32 {
    with(|session| session.folk_definitions.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_folk_definitions_len() -> u32 {
    with(|session| session.folk_definitions.len() as u32)
}

/// Layout: `Sim::folk_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_folk() -> *const i32 {
    with(|session| {
        session.folk = session
            .sim
            .as_ref()
            .map(Sim::folk_words)
            .unwrap_or_default();
        session.folk.as_ptr()
    })
}

/// Length of the last list of people.
#[unsafe(no_mangle)]
pub extern "C" fn sim_folk_len() -> u32 {
    with(|session| session.folk.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_trade_definitions() -> *const i32 {
    with(|session| session.trade_definitions.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_trade_definitions_len() -> u32 {
    with(|session| session.trade_definitions.len() as u32)
}

/// Layout: `Sim::trade_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_trade() -> *const i32 {
    with(|session| {
        session.trade = session
            .sim
            .as_mut()
            .map(Sim::trade_words)
            .unwrap_or_default();
        session.trade.as_ptr()
    })
}

/// Length of the last list of wares and rafts.
#[unsafe(no_mangle)]
pub extern "C" fn sim_trade_len() -> u32 {
    with(|session| session.trade.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_war_definitions() -> *const i32 {
    with(|session| session.war_definitions.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_war_definitions_len() -> u32 {
    with(|session| session.war_definitions.len() as u32)
}

/// Layout: `Sim::war_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_war() -> *const i32 {
    with(|session| {
        session.war = session.sim.as_ref().map(Sim::war_words).unwrap_or_default();
        session.war.as_ptr()
    })
}

/// Length of the last list of squads and arrows.
#[unsafe(no_mangle)]
pub extern "C" fn sim_war_len() -> u32 {
    with(|session| session.war.len() as u32)
}

/// Only for finding mistakes. Layout: `Sim::way_field_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_way_field(squad: i32) -> *const i32 {
    with(|session| {
        session.way_field = session
            .sim
            .as_ref()
            .map(|sim| sim.way_field_words(squad))
            .unwrap_or_default();
        session.way_field.as_ptr()
    })
}

/// Length of the last field.
#[unsafe(no_mangle)]
pub extern "C" fn sim_way_field_len() -> u32 {
    with(|session| session.way_field.len() as u32)
}

/// Iron that a player bought at the market so far.
#[unsafe(no_mangle)]
pub extern "C" fn sim_bought_iron(player: u32) -> i32 {
    with(|session| {
        let player = player as usize;
        let sim = session.sim.as_ref().filter(|_| player < 2);
        sim.map_or(0, |sim| sim.bought_iron(player))
    })
}

/// Only for finding mistakes. Layout: `Sim::town_plan_words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_town_plan() -> *const i32 {
    with(|session| {
        session.town_plan = session
            .sim
            .as_mut()
            .map(Sim::town_plan_words)
            .unwrap_or_default();
        session.town_plan.as_ptr()
    })
}

/// Length of the last plan.
#[unsafe(no_mangle)]
pub extern "C" fn sim_town_plan_len() -> u32 {
    with(|session| session.town_plan.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_tick() {
    with(|session| {
        if let Some(sim) = &mut session.sim {
            sim.tick();
        }
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_snapshot() -> *const i32 {
    with(|session| {
        if let Some(sim) = &mut session.sim {
            session.snapshot.clear();
            session.snapshot.extend(sim.snapshot());
        }
        session.snapshot.as_ptr()
    })
}

/// Length of the last snapshot.
#[unsafe(no_mangle)]
pub extern "C" fn sim_snapshot_len() -> u32 {
    with(|session| session.snapshot.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_checksum() -> u32 {
    with(|session| session.sim.as_ref().map_or(0, Sim::checksum))
}

/// Result: `Receipt`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_schedule(
    tick: i32,
    player: i32,
    number: i32,
    kind: i32,
    a: i32,
    b: i32,
    c: i32,
    d: i32,
) -> i32 {
    let command = TimedCommand {
        tick,
        player,
        kind,
        operands: [a, b, c, d],
    };
    with(|session| {
        session
            .sim
            .as_mut()
            .map_or(Receipt::Unknown, |sim| sim.schedule(command, number))
            .id()
    })
}

/// Layout: `Checksums::words`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_checksums() -> *const i32 {
    with(|session| {
        session.checksums.clear();
        if let Some(sim) = &session.sim {
            session.checksums.extend(sim.checksums().words());
        }
        session.checksums.as_ptr()
    })
}

/// Length of the last list of checksums.
#[unsafe(no_mangle)]
pub extern "C" fn sim_checksums_len() -> u32 {
    with(|session| session.checksums.len() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn sim_save() -> *const i32 {
    with(|session| {
        session.save = session.sim.as_ref().map(Sim::save).unwrap_or_default();
        session.save.as_ptr()
    })
}

/// Length of the last save.
#[unsafe(no_mangle)]
pub extern "C" fn sim_save_len() -> u32 {
    with(|session| session.save.len() as u32)
}

/// 16 MiB. Even a long match needs less than a hundredth of it.
const LARGEST_SAVE: u32 = 1 << 22;

/// Room for a save of `len` words. Null if no save is that large: then nothing may be written.
#[unsafe(no_mangle)]
pub extern "C" fn sim_load_buffer(len: u32) -> *mut i32 {
    with(|session| {
        session.load = Vec::new();
        if len > LARGEST_SAVE {
            return std::ptr::null_mut();
        }
        session.load.resize(len as usize, 0);
        session.load.as_mut_ptr()
    })
}

/// Loads what is in the buffer and empties it. Result: 0 or `SaveProblem`; then the running
/// match goes on unchanged.
#[unsafe(no_mangle)]
pub extern "C" fn sim_load() -> i32 {
    take_up(Sim::load)
}

/// Like `sim_load`, but plays the match in the buffer again: `Sim::prove`.
#[unsafe(no_mangle)]
pub extern "C" fn sim_prove() -> i32 {
    take_up(Sim::prove)
}

fn take_up(read: fn(&[i32]) -> Result<Sim, SaveProblem>) -> i32 {
    with(|session| {
        let words = std::mem::take(&mut session.load);
        match read(&words) {
            Ok(sim) => {
                session.begin(sim);
                0
            }
            Err(problem) => SaveProblem::id(problem),
        }
    })
}
