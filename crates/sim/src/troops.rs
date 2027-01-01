//! Kinds of troops and formations as tables. Every kind has one job and at least one other kind
//! that beats it for the same money: `tests/sim/war_counters.rs` plays that out.

use crate::data::{Formation, Goods, Kind, SECOND};
use crate::math::UNIT;
use crate::store::{Damaged, Reader, Stored};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[repr(i32)]
pub enum Troop {
    Spearman,
    Archer,
    FootKnight,
    Sapper,
    ShieldBearer,
    MountedKnight,
}

impl Troop {
    /// The first three, as in `definition_words`.
    pub const ALL: &'static [Self] = &[Self::Spearman, Self::Archer, Self::FootKnight];
    pub const EVERY: &'static [Self] = &[
        Self::Spearman,
        Self::Archer,
        Self::FootKnight,
        Self::Sapper,
        Self::ShieldBearer,
        Self::MountedKnight,
    ];

    pub fn from_id(id: i32) -> Option<Self> {
        let index = usize::try_from(id).ok()?;
        Self::EVERY.get(index).copied()
    }

    pub fn id(self) -> i32 {
        self as i32
    }

    pub fn data(self) -> &'static TroopData {
        &TROOPS[self as usize]
    }

    /// Riders keep more distance than anybody else.
    pub(crate) fn is_on_foot(self) -> bool {
        self.data().spacing <= 100
    }

    /// Price, time, men, health, reach and speed, as the display gets them.
    pub(crate) fn write_words(self, out: &mut Vec<i32>) {
        let data = self.data();
        out.extend(data.cost);
        out.extend([
            data.train_ticks,
            data.figures,
            data.hp,
            data.range,
            data.speed,
        ]);
    }
}

impl Stored for Troop {
    fn write(&self, out: &mut Vec<i32>) {
        out.push(self.id());
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        Self::from_id(input.word()?).ok_or(Damaged)
    }
}

#[derive(Clone, Copy, Debug)]
pub struct TroopData {
    pub cost: Goods,
    /// Finished buildings without which nobody can be trained.
    pub needs: &'static [Kind],
    pub train_ticks: i32,
    pub figures: i32,
    pub hp: i32,
    /// Fixed point.
    pub range: i32,
    /// Fixed point per tick.
    pub speed: i32,
    pub damage: i32,
    pub cooldown: i32,
    /// Damage against buildings in percent.
    pub siege: i32,
    pub shoots: bool,
    /// Differs from `damage` for archers only: they draw the knife on whoever stands next to them.
    pub close_damage: i32,
    /// Close damage in percent by the kind of the defender. Index = `Troop`.
    pub against: [i32; 6],
    /// How much of an arrow gets through, in percent.
    pub arrow_harm: i32,
    pub formations: &'static [Formation],
    /// Distance between the men in percent.
    pub spacing: i32,
    /// Whom to send against them.
    pub counter: Troop,
}

const ONLY_LINE: &[Formation] = &[Formation::Line];
const EVERY_FORMATION: &[Formation] = &[Formation::Line, Formation::Wedge, Formation::ShieldWall];
const NO_WALL: &[Formation] = &[Formation::Line, Formation::Wedge];

/// Index = `Troop`.
const TROOPS: [TroopData; 6] = [
    // Spearman: stops knights, on foot or on horseback.
    TroopData {
        cost: [30, 0, 0, 20, 15],
        needs: &[],
        train_ticks: 25 * SECOND,
        figures: 12,
        hp: 60,
        range: 420,
        speed: 112,
        damage: 9,
        cooldown: 12,
        siege: 60,
        shoots: false,
        close_damage: 9,
        against: [100, 100, 250, 100, 70, 170],
        arrow_harm: 100,
        formations: EVERY_FORMATION,
        spacing: 100,
        counter: Troop::ShieldBearer,
    },
    // Archer: hits from afar, weak in close combat.
    TroopData {
        cost: [35, 0, 0, 20, 20],
        needs: &[],
        train_ticks: 28 * SECOND,
        figures: 10,
        hp: 45,
        range: 7 * UNIT,
        speed: 116,
        damage: 14,
        cooldown: 17,
        siege: 20,
        shoots: true,
        close_damage: 4,
        against: [100; 6],
        arrow_harm: 100,
        formations: ONLY_LINE,
        spacing: 100,
        counter: Troop::MountedKnight,
    },
    // FootKnight: breaks shield bearers. Arrows and spears stop him.
    TroopData {
        cost: [0, 0, 40, 30, 40],
        needs: &[],
        train_ticks: 40 * SECOND,
        figures: 8,
        hp: 130,
        range: 340,
        speed: 98,
        damage: 17,
        cooldown: 12,
        siege: 60,
        shoots: false,
        close_damage: 17,
        against: [100, 100, 100, 100, 165, 95],
        arrow_harm: 50,
        formations: EVERY_FORMATION,
        spacing: 100,
        counter: Troop::Spearman,
    },
    // Sapper: builds, mends and breaks buildings, weak in a fight.
    TroopData {
        cost: [40, 0, 0, 20, 15],
        needs: &[],
        train_ticks: 25 * SECOND,
        figures: 10,
        hp: 50,
        range: 340,
        speed: 112,
        damage: 5,
        cooldown: 13,
        siege: 220,
        shoots: false,
        close_damage: 5,
        against: [100; 6],
        arrow_harm: 100,
        formations: ONLY_LINE,
        spacing: 100,
        counter: Troop::Archer,
    },
    // ShieldBearer: withstands arrows and spears, but no knights. Hardly reaches a rider.
    TroopData {
        cost: [15, 0, 10, 20, 15],
        needs: &[Kind::Smithy],
        train_ticks: 30 * SECOND,
        figures: 10,
        hp: 86,
        range: 340,
        speed: 96,
        damage: 8,
        cooldown: 13,
        siege: 40,
        shoots: false,
        close_damage: 8,
        against: [150, 100, 55, 100, 100, 26],
        arrow_harm: 38,
        formations: EVERY_FORMATION,
        spacing: 100,
        counter: Troop::FootKnight,
    },
    // MountedKnight: fast, rides archers and shield bearers down.
    TroopData {
        cost: [10, 0, 35, 40, 50],
        needs: &[Kind::Smithy, Kind::GrainField],
        train_ticks: 50 * SECOND,
        figures: 6,
        hp: 170,
        range: 400,
        speed: 190,
        damage: 21,
        cooldown: 12,
        siege: 20,
        shoots: false,
        close_damage: 21,
        against: [100, 290, 100, 200, 100, 100],
        arrow_harm: 60,
        formations: NO_WALL,
        spacing: 170,
        counter: Troop::Spearman,
    },
];

/// All values in percent.
#[derive(Clone, Copy, Debug)]
pub struct FormationData {
    pub speed: i32,
    pub attack: i32,
    pub close_harm: i32,
    pub arrow_harm: i32,
}

/// Index = `Formation`.
const FORMATIONS: [FormationData; 3] = [
    FormationData {
        speed: 100,
        attack: 100,
        close_harm: 100,
        arrow_harm: 100,
    },
    FormationData {
        speed: 115,
        attack: 130,
        close_harm: 125,
        arrow_harm: 130,
    },
    FormationData {
        speed: 65,
        attack: 86,
        close_harm: 88,
        arrow_harm: 25,
    },
];

impl Formation {
    pub fn data(self) -> &'static FormationData {
        &FORMATIONS[self as usize]
    }
}

/// Damage in percent by the formations of attacker and defender in close combat.
pub fn formation_matchup(attacker: Formation, defender: Formation) -> i32 {
    match (attacker, defender) {
        // The wedge has to break in. Closed shields do not let it.
        (Formation::Wedge, Formation::ShieldWall) => WEDGE_ON_SHIELDS,
        _ => 100,
    }
}
pub const WEDGE_ON_SHIELDS: i32 = 78;

/// Whoever stands this many centimetres higher does more damage.
pub const HIGHER_BY: i32 = 100;
/// Damage from above in percent.
pub const HEIGHT_PERCENT: i32 = 120;

/// A routed squad obeys again at its castle from this morale on.
pub const RALLY_MORALE: i32 = 40;
/// It leaves the field when it has got no nearer to its castle for so long.
pub const LOST_AFTER: i32 = 30 * SECOND;

/// Strength one blow of a sapper gives back to a damaged building.
pub const MEND: i32 = 4;
/// Steps of a builder that one blow of a sapper is worth on a site.
pub const HELP: i32 = 3;
/// So much strength costs one wood.
pub const MEND_PER_WOOD: i32 = 40;
