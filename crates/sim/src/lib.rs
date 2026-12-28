//! Deterministic simulation of an Auenzwist match. Contract: `src/sim/protocol.ts`,
//! rules: `docs/demo.md`. Integers only.
#![deny(unsafe_code)]

mod buildings;
pub mod checksum;
mod combat;
mod construction;
pub mod data;
mod economy;
mod ffi;
pub mod field;
pub mod folk;
mod fortify;
pub mod ground;
pub mod land;
mod lines;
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
mod shortage;
pub mod siege;
mod sim;
mod snapshot;
mod store;
pub mod trade;
pub mod trails;
mod troops;
pub mod walls;
mod war;
mod workshops;

pub use lines::{LinePlan, Stretch, pack_tile};
pub use orders::{Receipt, TimedCommand};
pub use reinforce::Refill;
pub use save::{Checksums, Difference, Part, SaveProblem, differences};
pub use shortage::Lack;
pub use sim::{Building, Event, Foe, Player, Projectile, Sim, Soldier, Squad, Task, Worker};
pub use snapshot::{definition_words, folk_definition_words, works_definition_words};
pub use war::{Arc, war_definition_words};
