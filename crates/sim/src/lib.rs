//! Deterministic simulation of an Auenzwist match. Contract: `src/sim/protocol.ts`,
//! rules: `docs/demo.md`. Integers only.
#![deny(unsafe_code)]

pub mod assault;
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
pub mod houses;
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
mod roads;
pub mod rules;
mod save;
mod shortage;
pub mod siege;
mod sight;
mod sim;
mod snapshot;
pub mod steward;
mod store;
mod storm;
mod town;
pub mod trade;
pub mod trails;
mod troops;
pub mod truce;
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
