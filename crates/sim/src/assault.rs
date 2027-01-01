//! How the computer judges a fight before it happens. Pure functions that do not know the match:
//! who wins on level ground follows from men, health and the tables of the troops, and the best
//! place to break a wall from its strength, the arrows before it and the way there.
//! Derivation: `docs/research/Task_16-opponent-war.md`, sections 4.1 to 4.6.

use crate::data::{Stage, WallPart};
use crate::math::UNIT;
use crate::siege::{CARRY_SPEED, CREW_MOST, GearKind, RAM_HIT, RAM_WORK};
use crate::troops::Troop;

const KINDS: usize = Troop::EVERY.len();

/// Everybody who takes part on one side.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Host {
    /// Index = `Troop`.
    men: [i64; KINDS],
    health: [i64; KINDS],
}

impl Host {
    pub fn add(&mut self, kind: Troop, men: i32, health: i32) {
        self.men[kind as usize] += i64::from(men);
        self.health[kind as usize] += i64::from(health);
    }

    /// The arrows of a castle are worth about one full squad.
    pub fn add_castle(&mut self) {
        let data = Troop::Spearman.data();
        self.add(Troop::Spearman, data.figures, data.figures * data.hp);
    }

    pub(crate) fn total_health(&self) -> i64 {
        self.health.iter().sum()
    }

    /// Harm to the other side, weighted by whom it meets there, times the own health.
    fn strength_against(&self, other: &Self) -> i64 {
        let mut harm_done = 0;
        for &by in Troop::EVERY {
            for &on in Troop::EVERY {
                let share = self.men[by as usize] * other.health[on as usize];
                harm_done += share * i64::from(harm(by, on));
            }
        }
        harm_done / other.total_health().max(1) * self.total_health()
    }
}

/// Harm that one man does to men of a kind, in thousandths of a point of health per tick.
pub fn harm(by: Troop, on: Troop) -> i32 {
    let (data, target) = (by.data(), on.data());
    if data.shoots {
        // Half as much again for the arrows before the others arrive.
        10 * data.damage * target.arrow_harm * 3 / (2 * data.cooldown)
    } else {
        10 * data.close_damage * data.against[on as usize] / data.cooldown
    }
}

/// Strength in percent of the hostile one. It grows with the square of the men: twice as many
/// equal ones give 400.
pub fn odds(ours: &Host, theirs: &Host) -> i32 {
    if ours.total_health() == 0 {
        return 0;
    }
    if theirs.total_health() == 0 {
        return i32::MAX;
    }
    let [ours, theirs] = [ours.strength_against(theirs), theirs.strength_against(ours)];
    i32::try_from(100 * ours / theirs.max(1)).unwrap_or(i32::MAX)
}

/// An army below these odds has no chance.
pub const HOPELESS_ODDS: i32 = 42;
/// Men who find a place at one piece of a wall.
const MEN_AT_A_PIECE: i64 = 27;
/// Price of a tick without any arrows, in thousandths of a point of health.
const TIME_PRICE: i64 = 440;
/// Price of a tile of the way, in points of health.
const TILE_PRICE: i64 = 4;
/// Ticks that nobody lives to see.
const NEVER: i64 = 1_000_000_000;
/// Nobody goes farther around a wall. The long way to the empty side never paid.
const LONGEST_DETOUR: i32 = 12;

/// A piece of a wall and the place before it.
#[derive(Clone, Copy, Debug)]
pub struct Spot {
    pub id: i32,
    pub part: WallPart,
    pub stage: Stage,
    /// Harm by arrows in thousandths of a point of health per tick.
    pub fire: i64,
    /// Tiles from the army.
    pub way: i32,
}

/// Harm that one archer does from his place, in thousandths of a point of health per tick.
pub fn archer_fire() -> i64 {
    let data = Troop::Archer.data();
    arrow_fire(1, data.damage, data.cooldown)
}

pub(crate) fn arrow_fire(arrows: i32, damage: i32, cooldown: i32) -> i64 {
    i64::from(1000 * arrows * damage / cooldown)
}

/// What one man takes from a piece, in thousandths of a point per tick.
fn blow(by: Troop, part: WallPart) -> i64 {
    let (data, harm) = (by.data(), part.data().harm);
    let harm = if harm < 100 {
        1000 * data.damage * data.siege * harm / (100 * 100 * data.cooldown)
    } else {
        1000 * (data.damage * data.siege / 100) / data.cooldown
    };
    i64::from(harm)
}

/// How long these men need for a piece. Archers stand behind the others.
pub fn breach_ticks(ours: &Host, part: WallPart, stage: Stage) -> i64 {
    let count = |shoots: bool| {
        let kinds = Troop::EVERY.iter().copied();
        let kinds = kinds.filter(move |kind| kind.data().shoots == shoots);
        kinds.fold((0, 0), |(men, sum), kind| {
            let more = ours.men[kind as usize];
            (men + more, sum + more * blow(kind, part))
        })
    };
    let (men, sum) = match count(false) {
        (0, _) => count(true),
        others => others,
    };
    if men == 0 {
        return NEVER;
    }
    1000 * i64::from(part.left(stage)) / (men.min(MEN_AT_A_PIECE) * (sum / men)).max(1)
}

/// Expected loss at a place in points of health, with a price for the time.
pub fn loss(fire: i64, ticks: i64) -> i64 {
    (fire + TIME_PRICE) * ticks / 1000
}

/// Whether a piece is so much cheaper that the army leaves the one it has begun.
pub fn is_worth_a_change(old: i64, new: i64) -> bool {
    new < old && 100 * new <= 75 * old
}

/// Where these men break through. `begun` is the piece they are already at.
pub fn first_choice<'a>(ours: &Host, spots: &'a [Spot], begun: Option<i32>) -> Option<&'a Spot> {
    let nearest = spots.iter().map(|spot| spot.way).min()?;
    let price = |spot: &Spot| {
        let ticks = breach_ticks(ours, spot.part, spot.stage);
        loss(spot.fire, ticks) + TILE_PRICE * i64::from(spot.way - nearest)
    };
    let best = spots
        .iter()
        .filter(|spot| spot.way - nearest <= LONGEST_DETOUR)
        .min_by_key(|spot| (price(spot), spot.id))?;
    let begun = begun.and_then(|id| spots.iter().find(|spot| spot.id == id));
    begun
        .filter(|begun| !is_worth_a_change(price(begun), price(best)))
        .or(Some(best))
}

/// How long a full squad of sappers needs to build a ram, bring it there and break the piece.
pub fn ram_ticks(part: WallPart, stage: Stage, way: i32) -> i64 {
    let build = GearKind::Ram.data().work / Troop::Sapper.data().figures;
    let blows = (part.left(stage) + RAM_HIT - 1) / RAM_HIT;
    i64::from(build + UNIT / CARRY_SPEED * way + RAM_WORK / CREW_MOST * blows)
}

/// `liking` says how many percent of the time of a ram the work by hand may take before he
/// builds one. `None` is never.
pub fn prefers_ram(liking: Option<i32>, by_hand: i64, by_ram: i64) -> bool {
    liking.is_some_and(|liking| 100 * by_hand > i64::from(liking) * by_ram)
}
