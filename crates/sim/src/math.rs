//! Integer geometry. Positions are fixed point, angles are 0..1023 for a full turn.

pub const UNIT: i32 = 1024;
pub const TURN: i32 = 1024;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Point {
    pub x: i32,
    pub y: i32,
}

impl Point {
    pub fn new(x: i32, y: i32) -> Self {
        Self { x, y }
    }

    pub fn tile_center(x: i32, y: i32) -> Self {
        Self::new(x * UNIT + UNIT / 2, y * UNIT + UNIT / 2)
    }

    pub fn tile(self) -> (i32, i32) {
        (self.x.div_euclid(UNIT), self.y.div_euclid(UNIT))
    }

    pub fn dist2(self, other: Self) -> i64 {
        let dx = i64::from(self.x - other.x);
        let dy = i64::from(self.y - other.y);
        dx * dx + dy * dy
    }

    pub fn dist(self, other: Self) -> i32 {
        self.dist2(other).isqrt() as i32
    }

    /// The distance, but at most `limit`. Quick for the many places that are farther away.
    pub fn dist_within(self, other: Self, limit: i32) -> i32 {
        let is_far = (self.x - other.x).abs().max((self.y - other.y).abs()) >= limit;
        if is_far {
            limit
        } else {
            self.dist(other).min(limit)
        }
    }

    pub fn within(self, other: Self, range: i32) -> bool {
        self.dist2(other) <= i64::from(range) * i64::from(range)
    }

    /// Moves at most `length` towards `target`.
    pub fn towards(self, target: Self, length: i32) -> Self {
        let distance = self.dist(target);
        if distance <= length {
            return target;
        }
        let scale =
            |delta: i32| (i64::from(delta) * i64::from(length) / i64::from(distance)) as i32;
        Self::new(
            self.x + scale(target.x - self.x),
            self.y + scale(target.y - self.y),
        )
    }

    /// Point at `length` in the direction `angle` (0 = south, a quarter turn = east).
    pub fn offset(self, angle: i32, length: i32) -> Self {
        Self::new(
            self.x + sin(angle) * length / UNIT,
            self.y + cos(angle) * length / UNIT,
        )
    }
}

/// Result is scaled by 1024. Off by at most 5.3 of 1024, 0.52 %.
pub fn sin(angle: i32) -> i32 {
    let angle = angle.rem_euclid(TURN);
    let half = angle % 512;
    let product = half * (512 - half);
    let value = 4 * product * 256 / (327_680 - product) * 4;
    if angle < 512 { value } else { -value }
}

pub fn cos(angle: i32) -> i32 {
    sin(angle + TURN / 4)
}

/// Direction of a vector: 0 looks south (+y), 256 looks east (+x).
pub fn heading(dx: i32, dy: i32) -> i32 {
    let (ax, ay) = (i64::from(dx.abs()), i64::from(dy.abs()));
    if ax == 0 && ay == 0 {
        return 0;
    }
    let ratio = ax.min(ay) * 1024 / ax.max(ay);
    let angle = (ratio * 128 / 1024 + ratio * (1024 - ratio) * 44 / (1024 * 1024)) as i32;
    let from_south = if ax <= ay { angle } else { 256 - angle };
    let eastern = if dy >= 0 {
        from_south
    } else {
        512 - from_south
    };
    if dx >= 0 {
        eastern
    } else {
        (TURN - eastern) % TURN
    }
}

/// Signed shortest turn from one angle to the other, -512..511.
pub fn turn_between(from: i32, to: i32) -> i32 {
    (to - from + TURN / 2).rem_euclid(TURN) - TURN / 2
}
