//! The only source of chance in a match.

use crate::store::stored;

#[derive(Clone, Debug)]
pub struct Rng {
    state: u64,
}

stored!(Rng { state });

impl Rng {
    pub fn new(seed: u64) -> Self {
        Self {
            state: seed ^ 0x9e37_79b9_7f4a_7c15,
        }
    }

    pub fn draw(&mut self) -> u32 {
        self.state = self.state.wrapping_add(0x9e37_79b9_7f4a_7c15);
        (mix(self.state) >> 32) as u32
    }

    /// Both ends included.
    pub fn range(&mut self, low: i32, high: i32) -> i32 {
        assert!(low <= high, "low <= high");
        let span = (high - low + 1) as u32;
        low + (self.draw() % span) as i32
    }
}

pub fn mix(value: u64) -> u64 {
    let value = (value ^ (value >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
    let value = (value ^ (value >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
    value ^ (value >> 31)
}
