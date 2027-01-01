//! Fingerprint of the rules: a save only fits the source it came from.
//!
//! Worked out while compiling, so the source itself is not in the finished file. No `build.rs`,
//! because its long path does not link on Windows in a deep folder.

macro_rules! sources {
    ($($file:literal),+ $(,)?) => {
        &[$(($file, include_bytes!($file))),+]
    };
}

/// All files of this folder. `tests/sim/numbers.rs` notices a missing one.
const SOURCES: &[(&str, &[u8])] = sources![
    "assault.rs",
    "bastions.rs",
    "blockade.rs",
    "buildings.rs",
    "camp.rs",
    "checksum.rs",
    "claims.rs",
    "combat.rs",
    "commerce.rs",
    "construction.rs",
    "data.rs",
    "economy.rs",
    "ffi.rs",
    "field.rs",
    "field_craft.rs",
    "folk.rs",
    "fortify.rs",
    "ground.rs",
    "houses.rs",
    "land.rs",
    "lib.rs",
    "lines.rs",
    "map.rs",
    "math.rs",
    "movement.rs",
    "opponent.rs",
    "orders.rs",
    "path.rs",
    "places.rs",
    "practice.rs",
    "reinforce.rs",
    "relief.rs",
    "research.rs",
    "rights.rs",
    "river_net.rs",
    "rng.rs",
    "roads.rs",
    "rules.rs",
    "save.rs",
    "scholar.rs",
    "shortage.rs",
    "siege.rs",
    "sight.rs",
    "sim.rs",
    "snapshot.rs",
    "steward.rs",
    "store.rs",
    "storm.rs",
    "strongholds.rs",
    "town.rs",
    "trade.rs",
    "trade_rights.rs",
    "trails.rs",
    "troops.rs",
    "truce.rs",
    "walls.rs",
    "war.rs",
    "workshops.rs",
];

#[allow(
    long_running_const_eval,
    reason = "a quarter of a million bytes, well below a second"
)]
pub const FINGERPRINT: u32 = fingerprint(SOURCES);

/// FNV-1a over names and contents. Carriage returns do not count, so that Windows and Linux
/// agree.
pub const fn fingerprint(files: &[(&str, &[u8])]) -> u32 {
    let mut sum = 0xcbf2_9ce4_8422_2325;
    let mut at = 0;
    while at < files.len() {
        sum = add(sum, files[at].0.as_bytes());
        sum = add(sum, files[at].1);
        at += 1;
    }
    crate::checksum::fold(sum)
}

/// Adds bytes and an end mark that no text contains.
const fn add(mut sum: u64, bytes: &[u8]) -> u64 {
    const PRIME: u64 = 0x0100_0000_01b3;
    let mut at = 0;
    while at < bytes.len() {
        if bytes[at] != b'\r' {
            sum = (sum ^ bytes[at] as u64).wrapping_mul(PRIME);
        }
        at += 1;
    }
    (sum ^ 0xff).wrapping_mul(PRIME)
}
