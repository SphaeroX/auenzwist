//! C interface for WebAssembly. Exporting a name counts as unsafe code, everything else is safe.
//!
//! Pointers stay valid until the next call that fills the same buffer.
#![allow(
    unsafe_code,
    reason = "`no_mangle` is an unsafe attribute; there are no unsafe blocks"
)]

use crate::data::{Difficulty, Reason};
use crate::orders::{Receipt, TimedCommand};
use crate::save::SaveProblem;
use crate::sim::Sim;
use crate::snapshot::definition_words;
use std::cell::RefCell;

#[derive(Default)]
struct Session {
    sim: Option<Sim>,
    map: Vec<i32>,
    definitions: Vec<i32>,
    snapshot: Vec<i32>,
    save: Vec<i32>,
    /// Filled by JavaScript.
    load: Vec<i32>,
    checksums: Vec<i32>,
}

impl Session {
    fn begin(&mut self, sim: Sim) {
        self.map = sim.map_words();
        self.definitions = definition_words();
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
#[unsafe(no_mangle)]
pub extern "C" fn sim_new(seed: u32, difficulty: u32) {
    let difficulty = i32::try_from(difficulty)
        .ok()
        .and_then(Difficulty::from_id)
        .unwrap_or(Difficulty::Easy);
    let sim = Sim::new(seed, difficulty);
    with(|session| session.begin(sim));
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
    with(|session| {
        let words = std::mem::take(&mut session.load);
        match Sim::load(&words) {
            Ok(sim) => {
                session.begin(sim);
                0
            }
            Err(problem) => SaveProblem::id(problem),
        }
    })
}
