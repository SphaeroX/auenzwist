//! What the people need and how they feel about it, as pure functions: food, safety and company.
//! The mood is always `BASE` plus one part for each `Cause`, so its reasons add up at any
//! moment, also while it is still on its way. `economy.rs` applies the rules here to a match.

use crate::data::{
    ARRIVAL_MOOD, DISHES, Dish, GREEN_RESERVE, LEAVING_GRACE, LEAVING_MOOD, MIN_RESIDENTS,
    PEOPLE_PER_FEAST_MEAL,
};
pub use crate::data::{Cause, Movement, Need};
use std::ops::RangeInclusive;

/// The mood of people who neither lack nor enjoy anything.
pub const BASE: i32 = 50;

/// One part of the mood for each `Cause`.
pub type Parts = [i32; Cause::ALL.len()];

const HUNGER: i32 = -35;
/// Index = number of different dishes. Bread will be the fourth one.
const VARIETY: [i32; 5] = [0, 0, 14, 20, 24];
const SUPPLIES: i32 = 6;
const NO_BED: i32 = -10;
const LOSSES: i32 = -5;
const WATER: i32 = 6;
const TAVERN: i32 = 8;
const FEAST: i32 = 6;

impl Cause {
    pub fn need(self) -> Need {
        match self {
            Self::Hunger | Self::Variety | Self::Supplies => Need::Food,
            Self::Beds | Self::Losses | Self::Water => Need::Safety,
            Self::Tavern | Self::Feast => Need::Company,
        }
    }

    /// Everything this cause can do to the mood. All of them together stay within 0 and 100.
    pub fn range(self) -> RangeInclusive<i32> {
        match self {
            Self::Hunger => HUNGER..=0,
            Self::Variety => 0..=VARIETY[VARIETY.len() - 1],
            Self::Supplies => 0..=SUPPLIES,
            Self::Beds => NO_BED..=0,
            Self::Losses => LOSSES..=0,
            Self::Water => 0..=WATER,
            Self::Tavern => 0..=TAVERN,
            Self::Feast => 0..=FEAST,
        }
    }
}

/// How a settlement is provided for at the moment.
#[derive(Clone, Copy, Debug)]
pub struct Care {
    pub is_hungry: bool,
    /// Different kinds of food on the table.
    pub dishes: usize,
    pub food: i32,
    /// Eaten per minute.
    pub food_use: i32,
    pub residents: i32,
    pub homeless: i32,
    /// Residents whose home has water nearby.
    pub with_water: i32,
    pub has_losses: bool,
    pub has_tavern: bool,
    pub has_feast: bool,
}

/// Food for two minutes lies in the store.
pub fn has_supplies(food: i32, food_use: i32) -> bool {
    food >= 2 * food_use
}

/// Where the parts of the mood are heading.
pub fn wanted(care: &Care) -> Parts {
    let given = |is: bool, effect: i32| if is { effect } else { 0 };
    let eats = !care.is_hungry;
    let variety = VARIETY[care.dishes.min(VARIETY.len() - 1)];
    // Index = `Cause`.
    [
        given(care.is_hungry, HUNGER),
        given(eats, variety),
        given(eats && has_supplies(care.food, care.food_use), SUPPLIES),
        -care.homeless.clamp(0, -NO_BED),
        given(care.has_losses, LOSSES),
        WATER * care.with_water / care.residents.max(1),
        given(care.has_tavern, TAVERN),
        given(care.has_feast, FEAST),
    ]
}

pub fn mood_of(parts: &Parts) -> i32 {
    BASE + parts.iter().sum::<i32>()
}

/// One step towards `wanted`: the mood changes by one point at most. If some parts rise while
/// others fall, one of each moves. What is over goes first, so that no reason stays longer than
/// it holds: people who starve do not praise their varied meals.
pub fn step(mut parts: Parts, wanted: &Parts) -> Parts {
    let gaps = |parts: &Parts| -> Parts { std::array::from_fn(|at| wanted[at] - parts[at]) };
    let open = gaps(&parts);
    let up: i32 = open.iter().map(|gap| (*gap).max(0)).sum();
    let down: i32 = open.iter().map(|gap| (-gap).max(0)).sum();
    let both = up.min(down).min(1);
    for (sign, steps) in [
        (1, both + i32::from(up > down)),
        (-1, both + i32::from(down > up)),
    ] {
        for _ in 0..steps {
            let ways = gaps(&parts).map(|gap| gap * sign);
            let over: Parts =
                std::array::from_fn(|at| if wanted[at] == 0 { ways[at].max(0) } else { 0 });
            let is_any_over = over.iter().any(|way| *way > 0);
            parts[widest(if is_any_over { over } else { ways })] += sign;
        }
    }
    parts
}

/// The first of the widest gaps.
fn widest(gaps: Parts) -> usize {
    let mut found = 0;
    for (at, gap) in gaps.iter().enumerate() {
        if *gap > gaps[found] {
            found = at;
        }
    }
    found
}

/// People in each home, in the order of the homes. Who is left over has no bed.
pub fn households(residents: i32, beds: &[i32]) -> Vec<i32> {
    let mut left = residents;
    beds.iter()
        .map(|&beds| {
            let people = left.min(beds);
            left -= people;
            people
        })
        .collect()
}

/// What decides whether people come or go.
#[derive(Clone, Copy, Debug)]
pub struct Outlook {
    pub mood: i32,
    pub is_hungry: bool,
    /// Residents who are neither soldiers nor in training.
    pub civilians: i32,
    pub free_beds: i32,
    pub is_safe: bool,
    /// So long the mood has been below `LEAVING_MOOD`.
    pub unrest: i32,
}

impl Outlook {
    /// Soldiers stay, and so do the last who work.
    fn can_anybody_leave(&self) -> bool {
        self.civilians > MIN_RESIDENTS
    }
}

/// The first reason that applies.
pub fn movement(outlook: &Outlook) -> Movement {
    if outlook.mood < LEAVING_MOOD {
        if !outlook.can_anybody_leave() {
            Movement::Loyal
        } else if outlook.unrest < LEAVING_GRACE {
            Movement::Restless
        } else {
            Movement::Leaving
        }
    } else if outlook.free_beds < 0 && outlook.can_anybody_leave() {
        Movement::Homeless
    } else if outlook.mood < ARRIVAL_MOOD {
        Movement::Wavering
    } else if outlook.is_hungry {
        Movement::Hungry
    } else if !outlook.is_safe {
        Movement::Threatened
    } else if outlook.free_beds <= 0 {
        Movement::Full
    } else {
        Movement::Arriving
    }
}

/// Food of each `Dish` in the store. The rest of the food is the stock of the castle, of no
/// particular kind.
pub type Larder = [i32; DISHES];

/// Food left the store for something else than a meal. It came from the stock of the castle
/// first, then from what there is most of.
pub fn fit(larder: &mut Larder, food: i32) {
    while larder.iter().sum::<i32>() > food.max(0) {
        let mut most = 0;
        for (at, amount) in larder.iter().enumerate() {
            if *amount > larder[most] {
                most = at;
            }
        }
        larder[most] -= 1;
    }
}

/// One meal: the stock of the castle first, then each dish in its turn. So a dish that nobody
/// makes any more runs out. `food` is the whole store before the meal, `turn` the next dish.
pub fn eat(larder: &mut Larder, turn: &mut usize, food: i32) {
    if larder.iter().sum::<i32>() < food {
        return;
    }
    for later in 0..DISHES {
        let dish = (*turn + later) % DISHES;
        if larder[dish] > 0 {
            larder[dish] -= 1;
            *turn = (dish + 1) % DISHES;
            return;
        }
    }
}

/// As `fit`, but bread gives way as well.
pub fn fit_table(larder: &mut Larder, bread: &mut i32, food: i32) {
    let food = food.max(0);
    while larder.iter().sum::<i32>() + *bread > food {
        let most = larder.iter().max().copied().unwrap_or(0);
        if *bread > most {
            *bread -= 1;
        } else {
            fit(larder, larder.iter().sum::<i32>() - 1);
        }
    }
}

/// As `eat`, but bread has its turn after the last dish.
pub fn eat_at_table(
    larder: &mut Larder,
    bread: &mut i32,
    turn: &mut usize,
    is_bread_next: &mut bool,
    food: i32,
) {
    let dishes = larder.iter().sum::<i32>();
    if dishes + *bread < food {
        return;
    }
    if *bread > 0 && (*is_bread_next || dishes == 0) {
        *bread -= 1;
        *is_bread_next = false;
        return;
    }
    let before = *turn;
    eat(larder, turn, dishes);
    // Once around the table.
    *is_bread_next = *turn <= before;
}

/// Food for one feast.
pub fn feast_cost(residents: i32) -> i32 {
    residents / PEOPLE_PER_FEAST_MEAL
}

/// So much food has to be there before a feast. What is left feeds everybody for two minutes.
pub fn feast_need(residents: i32, food_use: i32) -> i32 {
    feast_cost(residents) + GREEN_RESERVE.max(2 * food_use)
}

/// Do these numbers come from a match? Checked one by one, so that no sum runs over.
pub(crate) fn is_sound(mood: i32, parts: &Parts, larder: &Larder, food: i32) -> bool {
    let in_range = |(cause, part): (&Cause, &i32)| cause.range().contains(part);
    let stored: i64 = larder.iter().map(|&amount| i64::from(amount)).sum();
    Cause::ALL.iter().zip(parts).all(in_range)
        && mood == mood_of(parts)
        && larder.iter().all(|&amount| amount >= 0)
        && stored <= i64::from(food)
}

const _: () = assert!(Dish::ALL.len() < VARIETY.len());
