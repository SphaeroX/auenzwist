//! What the computer needs next for its town, from nothing but a plain view of it. This file
//! knows neither the match nor the other side: `town.rs` fills in the view and carries out what
//! is chosen here. Reasons and numbers: `docs/research/Task_15-opponent-economy.md`.
//!
//! Rates are tenths of a piece per minute. Comparisons multiply out instead of dividing.

use crate::data::{
    COINS, FOOD, Goods, Kind, LATE_MATCH, MINUTE, OpponentData, SECOND, STONE, Troop, WOOD, Why,
};
use crate::store::stored;

/// Those that rest. Later kinds are not part of `Memory`, so that saves stay readable.
const FIRST_KINDS: usize = Kind::ALL.len();

/// What the computer knows when it decides about a building.
#[derive(Clone, Debug, Default)]
pub struct View {
    pub tick: i32,
    pub goods: Goods,
    pub residents: i32,
    /// Beds that are wanted, see `residents_goal`.
    pub goal: i32,
    /// With those under construction, like `count`, `jobs` and `rate`.
    pub beds: i32,
    /// Index = `Kind`.
    pub count: [i32; Kind::EVERY.len()],
    /// What comes in once every place has its people.
    pub rate: Goods,
    /// Workers for all workplaces together.
    pub jobs: i32,
    pub squads: i32,
    /// Without work and without arms.
    pub idle: i32,
    /// The other side trades at a market, so it wants one too.
    pub wants_market: bool,
    /// The other side trades and feasts.
    pub wants_green: bool,
    /// Missing for the troop that beats the hostile army.
    pub for_answer: Vec<Kind>,
    /// There is something to study and no scriptorium for it, see `scholar.rs`.
    pub wants_desk: bool,
    /// It has the staple and no landing for it, see `practice.rs`.
    pub wants_landing: bool,
}

/// The smallest stage comes first.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Need {
    pub stage: i32,
    pub kind: Kind,
    pub why: Why,
}

impl Need {
    /// Not even the army comes before it.
    pub fn is_emergency(&self) -> bool {
        self.stage < 20
    }
}

/// Stages that differ in their tens differ enough to give up a goal.
const URGENCY: i32 = 10;

/// What the computer is saving for, and what it does not try again for now.
#[derive(Clone, Debug, Default)]
pub struct Memory {
    pub goal: Option<Kind>,
    /// Step in which it chose the goal.
    pub since: i32,
    /// Until when a kind rests after it found no place. Index = `Kind`, only for `Kind::ALL`.
    pub rests: [i32; FIRST_KINDS],
}

stored!(Memory { goal, since, rests });

/// Steps a kind rests.
pub(crate) const REST: i32 = 30 * SECOND;

impl Memory {
    /// The goal it has, unless that is no longer needed or something much more urgent came up.
    /// `needs` in their order.
    pub fn pick(&self, needs: &[Need], tick: i32) -> Option<Need> {
        let possible = |need: &&Need| self.rest_of(need.kind) <= tick;
        let first = needs.iter().find(possible)?;
        let kept = needs.iter().filter(possible).find(|need| {
            Some(need.kind) == self.goal && need.stage / URGENCY <= first.stage / URGENCY
        });
        kept.or(Some(first)).copied()
    }

    /// The same, and keeps it in mind.
    pub fn choose(&mut self, needs: &[Need], tick: i32) -> Option<Need> {
        let next = self.pick(needs, tick);
        let goal = next.map(|need| need.kind);
        if goal != self.goal {
            self.goal = goal;
            self.since = tick;
        }
        next
    }

    pub fn built(&mut self) {
        self.goal = None;
    }

    pub fn refused(&mut self, kind: Kind, tick: i32) {
        self.goal = None;
        if let Some(rest) = self.rests.get_mut(kind as usize) {
            *rest = tick + REST;
        }
    }

    /// Until when this kind rests. A later kind never does.
    pub(crate) fn rest_of(&self, kind: Kind) -> i32 {
        self.rests.get(kind as usize).copied().unwrap_or(0)
    }

    /// Do these numbers come from a match?
    pub(crate) fn is_sound(&self, tick: i32) -> bool {
        (0..=tick).contains(&self.since)
            && self.goal != Some(Kind::Castle)
            && self
                .rests
                .iter()
                .all(|&until| until >= 0 && i64::from(until) <= i64::from(tick) + i64::from(REST))
    }
}

/// Beds the town should have by now.
pub fn residents_goal(tick: i32, data: &OpponentData) -> i32 {
    let late_minutes = (tick - LATE_MATCH).max(0) / MINUTE;
    data.residents + late_minutes * data.late_growth
}

/// Everything the town needs, the most urgent first and among equals the first kind.
pub fn needs(view: &View, data: &OpponentData) -> Vec<Need> {
    /// Beds at the start. Fewer hands than this never keep it from cutting wood.
    const FIRST_BEDS: i32 = 22;
    /// From so many residents on the tavern comes before the next house.
    const TAVERN_TOWN: i32 = 40;
    const WOODCUTTERS: i32 = 3;
    /// Then a town that lacks nothing thinks of comfort.
    const SETTLED: i32 = 12 * MINUTE;
    /// So many people without work are enough for the next squad.
    const IDLE: i32 = 12;

    let count = |kind: Kind| view.count[kind as usize];
    let lacks = |kind: Kind| count(kind) < 1;
    let mut needs = Vec::new();
    let mut add = |is_needed: bool, stage: i32, kind: Kind, why: Why| {
        if is_needed {
            needs.push(Need { stage, kind, why });
        }
    };

    let hunger = lack_of_food(view);
    if let Some((stage, why)) = hunger {
        add(true, stage, next_food_place(view), why);
    }

    // Whoever makes something comes before whoever needs it.
    let planned = planned_costs(view, data, hunger.is_some());
    let woodcutters = count(Kind::Woodcutter);
    let has_hands = view.jobs + Kind::Woodcutter.data().workers <= view.beds.max(FIRST_BEDS);
    let is_wood_short = has_hands && is_short(view, &planned, WOOD);
    add(woodcutters < 1, 5, Kind::Woodcutter, Why::Wood);
    let wood_stage = if woodcutters < 2 { 20 } else { 22 };
    add(
        is_wood_short && woodcutters < WOODCUTTERS,
        wood_stage,
        Kind::Woodcutter,
        Why::Wood,
    );
    let is_stone_short = view.goods[STONE] < planned[STONE];
    add(
        is_stone_short && lacks(Kind::Quarry),
        28,
        Kind::Quarry,
        Why::Stone,
    );

    let is_wanted = view.beds < data.residents || view.idle < IDLE;
    let is_full =
        is_wanted && view.beds < view.goal && view.residents + data.spare_beds > view.beds;
    add(lacks(Kind::Garden), 24, Kind::Garden, Why::Mood);
    let tavern_stage = if view.residents >= TAVERN_TOWN {
        24
    } else {
        40
    };
    add(lacks(Kind::Tavern), tavern_stage, Kind::Tavern, Why::Mood);
    add(is_full, 25, Kind::House, Why::Beds);

    add(lacks(Kind::Barracks), 32, Kind::Barracks, Why::Army);
    add(
        view.wants_market && lacks(Kind::Market),
        41,
        Kind::Market,
        Why::Trade,
    );
    let mines = count(Kind::IronMine);
    add(
        mines < data.iron_mines.min(1),
        42,
        Kind::IronMine,
        Why::Iron,
    );
    // Before the mine it cost the town nearly twice as many goods and won it nothing.
    add(view.wants_desk, 43, Kind::Scriptorium, Why::Study);
    for &kind in &view.for_answer {
        let stage = if kind == Kind::Smithy { 43 } else { 44 };
        add(true, stage, kind, Why::Answer);
    }
    add(lacks(Kind::Storehouse), 45, Kind::Storehouse, Why::Room);
    add(
        (1..data.iron_mines).contains(&mines),
        46,
        Kind::IronMine,
        Why::Iron,
    );
    add(view.wants_landing, 47, Kind::Landing, Why::Trade);
    add(
        view.wants_green && lacks(Kind::Green),
        48,
        Kind::Green,
        Why::Mood,
    );

    add(
        count(Kind::Tower) < data.towers,
        50,
        Kind::Tower,
        Why::Guard,
    );
    add(woodcutters == 1, 52, Kind::Woodcutter, Why::Wood);
    let barracks = count(Kind::Barracks);
    add(
        (1..data.barracks).contains(&barracks),
        53,
        Kind::Barracks,
        Why::Army,
    );
    add(
        view.tick >= SETTLED && data.digs_well && lacks(Kind::Well),
        60,
        Kind::Well,
        Why::Mood,
    );
    needs.sort_by_key(|need| (need.stage, need.kind));
    needs
}

/// Everybody eats so many tenths a minute.
pub(crate) const EATEN: i32 = 6;

fn lack_of_food(view: &View) -> Option<(i32, Why)> {
    /// Then the first harvests are in.
    const FIRST_HARVESTS: i32 = 5 * MINUTE;
    /// Tenths of a piece for each resident in the store, a meal for a minute and a half.
    const LEAST_STORE: i32 = 9;
    /// A fifth more than what will be eaten once all beds are taken.
    const PLENTY_PERCENT: i32 = 120;
    let eaten = EATEN * view.residents;
    let income = view.rate[FOOD];
    if income < eaten {
        return Some((10, Why::Hunger));
    }
    // By its plan it has enough, by its store it has not.
    let is_empty = view.goods[FOOD] * 10 < LEAST_STORE * view.residents;
    if view.tick > FIRST_HARVESTS && is_empty && income < 2 * eaten {
        return Some((11, Why::EmptyStore));
    }
    let settlers = view.beds.min(view.goal.max(view.residents));
    (income * 100 < PLENTY_PERCENT * EATEN * settlers).then_some((30, Why::MoreFood))
}

/// Fish and vegetables in turn, because several dishes please people.
fn next_food_place(view: &View) -> Kind {
    /// Only a large town spares three people for cheese.
    const DAIRY_TOWN: i32 = 60;
    let count = |kind: Kind| view.count[kind as usize];
    let fishers = count(Kind::Fisher);
    if view.residents >= DAIRY_TOWN && count(Kind::Dairy) < 1 {
        Kind::Dairy
    } else if fishers > 0 && count(Kind::Garden) <= fishers {
        Kind::Garden
    } else {
        Kind::Fisher
    }
}

/// What everything costs that is still missing from the finished town and its army.
fn planned_costs(view: &View, data: &OpponentData, lacks_food: bool) -> Goods {
    let missing = |kind: Kind, wanted: i32| (kind, (wanted - view.count[kind as usize]).max(0));
    let beds = Kind::House.data().housing;
    let houses = ((view.goal - view.beds).max(0) + beds - 1) / beds;
    let picture = [
        (Kind::House, houses),
        (Kind::Garden, i32::from(lacks_food)),
        missing(Kind::Barracks, data.barracks),
        missing(Kind::Quarry, 1),
        missing(Kind::IronMine, data.iron_mines),
        missing(Kind::Tavern, 1),
        missing(Kind::Storehouse, 1),
        missing(Kind::Tower, data.towers),
        (Kind::Scriptorium, i32::from(view.wants_desk)),
    ];
    let mut costs = [0; COINS + 1];
    for (kind, count) in picture {
        for (sum, cost) in costs.iter_mut().zip(kind.data().cost) {
            *sum += cost * count;
        }
    }
    let squads = (data.max_squads - view.squads).max(0);
    costs[WOOD] += Troop::Spearman.data().cost[WOOD] * squads;
    costs
}

/// Whether the plan takes longer than it may, as far as one good is concerned.
fn is_short(view: &View, planned: &Goods, good: usize) -> bool {
    /// Minutes until everything should stand.
    const SPAN: i32 = 10;
    (planned[good] - view.goods[good]) * 10 > SPAN * view.rate[good]
}
