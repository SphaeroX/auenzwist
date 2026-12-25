//! Deterministic simulation of an Auenzwist match. Contract: `src/sim/protocol.ts`,
//! rules: `docs/demo.md`. Integers only.
#![deny(unsafe_code)]

pub mod checksum;
mod combat;
mod construction;
pub mod data;
mod economy;
mod ffi;
pub mod land;
pub mod map;
pub mod math;
mod movement;
mod opponent;
mod orders;
pub mod path;
mod places;
mod reinforce;
mod relief;
pub mod river_net;
pub mod rng;
pub mod rules;
mod save;
mod sim;
mod snapshot;
mod store;

pub use orders::{Receipt, TimedCommand};
pub use reinforce::Refill;
pub use save::{Checksums, Difference, Part, SaveProblem, differences};
pub use sim::{Building, Event, Player, Projectile, Sim, Soldier, Squad, Task, Worker};
pub use snapshot::definition_words;
