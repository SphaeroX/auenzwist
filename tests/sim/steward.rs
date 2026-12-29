//! What the computer needs next. Every number here is worked out by hand from the tables of
//! `docs/demo.md` and `docs/research/Task_15-opponent-economy.md`, none is read from the code.

use auenzwist_sim::data::{Difficulty, FOOD, Kind, MINUTE, OpponentData, STONE, WOOD, Why};
use auenzwist_sim::steward::{Memory, Need, View, needs, residents_goal};

fn medium() -> OpponentData {
    Difficulty::Medium.data_on(128)
}

fn view(tick: i32, residents: i32, beds: i32, kinds: &[(Kind, i32)]) -> View {
    let mut view = View {
        tick,
        residents,
        beds,
        goal: 52,
        goods: [500, 500, 500, 500, 500],
        rate: [500, 0, 0, 1000, 0],
        ..View::default()
    };
    for &(kind, count) in kinds {
        view.count[kind as usize] = count;
    }
    view
}

/// Castle, one house and the first workplaces.
const SMALL_TOWN: [(Kind, i32); 5] = [
    (Kind::Castle, 1),
    (Kind::House, 1),
    (Kind::Woodcutter, 2),
    (Kind::Fisher, 1),
    (Kind::Garden, 1),
];

fn stage_of(view: &View, kind: Kind) -> Option<i32> {
    let needs = needs(view, &medium());
    needs
        .iter()
        .find(|need| need.kind == kind)
        .map(|need| need.stage)
}

fn food_needs(view: &View) -> Vec<(Why, Kind)> {
    needs(view, &medium())
        .iter()
        .filter(|need| matches!(need.why, Why::Hunger | Why::EmptyStore | Why::MoreFood))
        .map(|need| (need.why, need.kind))
        .collect()
}

#[test]
fn an_empty_town_begins_with_wood() {
    let view = view(1, 14, 14, &[(Kind::Castle, 1)]);
    let first = needs(&view, &medium())[0];
    assert_eq!((first.kind, first.why), (Kind::Woodcutter, Why::Wood));
}

/// 22 people eat 13.2 a minute.
#[test]
fn it_is_an_emergency_when_people_eat_more_than_comes_in() {
    let mut view = view(1, 22, 22, &SMALL_TOWN);
    view.rate[FOOD] = 132;
    assert_eq!(food_needs(&view), [(Why::MoreFood, Kind::Garden)]);
    view.rate[FOOD] = 131;
    assert_eq!(food_needs(&view), [(Why::Hunger, Kind::Garden)]);
    let first = needs(&view, &medium())[0];
    assert_eq!(first.why, Why::Hunger, "nothing comes before bread");
}

/// 44 beds will hold 44 people, who eat 26.4 a minute; a fifth more is 31.68.
#[test]
fn food_is_planned_for_every_bed_and_a_fifth_more() {
    let mut view = view(1, 30, 44, &SMALL_TOWN);
    view.rate[FOOD] = 317;
    assert_eq!(food_needs(&view), []);
    view.rate[FOOD] = 316;
    assert_eq!(food_needs(&view), [(Why::MoreFood, Kind::Garden)]);
}

/// 40 people: from minute 5 on the store should last a minute and a half, 36 pieces, unless
/// twice as much comes in as is eaten.
#[test]
fn an_empty_store_counts_after_five_minutes() {
    let mut view = view(5 * MINUTE + 1, 40, 40, &SMALL_TOWN);
    view.rate[FOOD] = 479;
    view.goods[FOOD] = 36;
    assert_eq!(food_needs(&view), []);
    view.goods[FOOD] = 35;
    assert_eq!(food_needs(&view), [(Why::EmptyStore, Kind::Garden)]);
    view.rate[FOOD] = 480;
    assert_eq!(food_needs(&view), []);
    view.rate[FOOD] = 479;
    view.tick = 5 * MINUTE;
    assert_eq!(food_needs(&view), []);
}

#[test]
fn food_comes_from_several_places() {
    let kinds = |fishers, gardens, dairies| {
        [
            (Kind::Woodcutter, 3),
            (Kind::Fisher, fishers),
            (Kind::Garden, gardens),
            (Kind::Dairy, dairies),
        ]
    };
    let next = |residents, fishers, gardens, dairies| {
        let mut view = view(1, residents, residents, &kinds(fishers, gardens, dairies));
        view.rate[FOOD] = 0;
        food_needs(&view)[0].1
    };
    assert_eq!(next(22, 0, 0, 0), Kind::Fisher);
    assert_eq!(next(22, 0, 2, 0), Kind::Fisher);
    assert_eq!(next(22, 1, 1, 0), Kind::Garden);
    assert_eq!(next(22, 1, 2, 0), Kind::Fisher);
    // Only a large town spares three people for cheese.
    assert_eq!(next(59, 1, 1, 0), Kind::Garden);
    assert_eq!(next(60, 1, 1, 0), Kind::Dairy);
    assert_eq!(next(60, 1, 1, 1), Kind::Garden);
}

/// Four houses 100, barracks 50, quarry 25, iron mine 30, tavern 35, storehouse 40 and five
/// squads of spearmen 150 take 430 wood. 38 a minute are 380 in ten minutes.
#[test]
fn the_third_woodcutter_comes_before_the_wood_runs_short() {
    let mut view = view(1, 22, 22, &SMALL_TOWN);
    view.rate[WOOD] = 380;
    view.goods[WOOD] = 50;
    assert_eq!(stage_of(&view, Kind::Woodcutter), None);
    view.goods[WOOD] = 49;
    let of_wood = stage_of(&view, Kind::Woodcutter).expect("too little wood");
    assert!(of_wood < stage_of(&view, Kind::House).expect("beds"));
    // Squads that stand already are paid.
    view.squads = 1;
    assert_eq!(stage_of(&view, Kind::Woodcutter), None);
}

#[test]
fn a_workplace_without_hands_is_no_help() {
    let mut view = view(1, 22, 22, &SMALL_TOWN);
    view.goods[WOOD] = 0;
    view.rate[WOOD] = 100;
    view.jobs = 19;
    assert!(stage_of(&view, Kind::Woodcutter).is_some());
    view.jobs = 20;
    assert_eq!(stage_of(&view, Kind::Woodcutter), None);
}

/// The barracks need 40 stone, tavern and storehouse 20 each, the iron mine 15: 95.
#[test]
fn the_quarry_comes_before_everything_that_needs_its_stone() {
    let mut view = view(MINUTE * 4, 22, 22, &SMALL_TOWN);
    view.goods[STONE] = 95;
    assert_eq!(stage_of(&view, Kind::Quarry), None);
    view.goods[STONE] = 94;
    let quarry = stage_of(&view, Kind::Quarry).expect("too little stone");
    assert!(quarry < stage_of(&view, Kind::Barracks).expect("barracks"));
}

/// Whoever waits with them stands there without a single man when somebody attacks early.
#[test]
fn the_barracks_are_wanted_from_the_start_and_before_iron_and_storehouse() {
    let view = view(1, 22, 22, &SMALL_TOWN);
    let barracks = stage_of(&view, Kind::Barracks).expect("barracks");
    for later in [Kind::IronMine, Kind::Storehouse] {
        assert!(
            barracks < stage_of(&view, later).expect("later"),
            "{later:?}"
        );
    }
}

/// Bread and wood come before the army, everything else does not.
#[test]
fn only_hunger_and_a_town_without_woodcutters_are_emergencies() {
    let mut view = view(6 * MINUTE, 22, 22, &SMALL_TOWN);
    view.rate[FOOD] = 200;
    let emergencies = |view: &View| -> Vec<Kind> {
        let needs = needs(view, &medium());
        let urgent = needs.iter().filter(|need| need.is_emergency());
        urgent.map(|need| need.kind).collect()
    };
    assert_eq!(emergencies(&view), []);
    view.rate[FOOD] = 131;
    assert_eq!(emergencies(&view), [Kind::Garden]);
    view.count[Kind::Woodcutter as usize] = 0;
    assert_eq!(emergencies(&view), [Kind::Woodcutter, Kind::Garden]);
}

#[test]
fn houses_are_built_while_beds_run_out_and_the_goal_is_not_reached() {
    let house = |residents, beds| {
        let view = view(1, residents, beds, &SMALL_TOWN);
        stage_of(&view, Kind::House).is_some()
    };
    assert!(house(21, 22));
    assert!(!house(20, 22));
    assert!(house(45, 46));
    assert!(!house(54, 54), "52 is enough");
}

#[test]
fn long_matches_let_the_town_grow() {
    let hard = Difficulty::Hard.data_on(128);
    let goal = |minutes| residents_goal(minutes * MINUTE, &hard);
    assert_eq!([goal(0), goal(11), goal(15)], [60, 60, 60]);
    // Four more each minute from the 15th on.
    assert_eq!([goal(16), goal(20)], [64, 80]);
}

const BEDS: Need = Need {
    stage: 25,
    kind: Kind::House,
    why: Why::Beds,
};
const WOOD_FIRST: Need = Need {
    stage: 22,
    kind: Kind::Woodcutter,
    why: Why::Wood,
};
const HUNGER: Need = Need {
    stage: 10,
    kind: Kind::Garden,
    why: Why::Hunger,
};
const TOWER: Need = Need {
    stage: 50,
    kind: Kind::Tower,
    why: Why::Guard,
};

#[test]
fn it_keeps_to_its_goal_until_something_more_urgent_turns_up() {
    let mut memory = Memory::default();
    assert_eq!(memory.choose(&[BEDS, TOWER], 100), Some(BEDS));
    assert_eq!((memory.goal, memory.since), (Some(Kind::House), 100));
    // Not more urgent by a whole stage.
    assert_eq!(memory.choose(&[WOOD_FIRST, BEDS], 125), Some(BEDS));
    assert_eq!(memory.since, 100);
    assert_eq!(
        memory.choose(&[HUNGER, WOOD_FIRST, BEDS], 150),
        Some(HUNGER)
    );
    assert_eq!((memory.goal, memory.since), (Some(Kind::Garden), 150));
    // No longer needed.
    assert_eq!(memory.choose(&[TOWER], 175), Some(TOWER));
    assert_eq!(memory.choose(&[], 200), None);
    assert_eq!(memory.goal, None);
}

/// Two needs that change places all the time.
#[test]
fn it_never_wavers_between_two_equal_needs() {
    let mut memory = Memory::default();
    let first = memory.choose(&[WOOD_FIRST, BEDS], 0);
    for step in 1..1000 {
        let turned = if step % 2 == 0 {
            [WOOD_FIRST, BEDS]
        } else {
            [Need { stage: 21, ..BEDS }, WOOD_FIRST]
        };
        assert_eq!(
            memory.choose(&turned, step).map(|n| n.kind),
            first.map(|n| n.kind)
        );
    }
    assert_eq!(memory.since, 0);
}

#[test]
fn whatever_found_no_place_rests_for_half_a_minute() {
    let mut memory = Memory::default();
    memory.choose(&[BEDS, TOWER], 1000);
    memory.refused(Kind::House, 1000);
    assert_eq!(memory.choose(&[BEDS, TOWER], 1299), Some(TOWER));
    memory.built();
    assert_eq!(memory.goal, None);
    assert_eq!(memory.choose(&[BEDS, TOWER], 1300), Some(BEDS));
}

/// Five squads of spearmen, 20 workers and a dozen people to spare: nobody needs more beds then.
#[test]
fn beyond_its_plan_the_town_grows_only_for_people_that_are_needed() {
    let house = |idle| {
        let mut view = view(20 * MINUTE, 70, 70, &SMALL_TOWN);
        view.goal = 72;
        view.idle = idle;
        stage_of(&view, Kind::House).is_some()
    };
    assert!(house(11));
    assert!(!house(12));
    // The beds of the plan itself do not depend on that.
    let mut early = view(1, 45, 46, &SMALL_TOWN);
    early.idle = 40;
    assert!(stage_of(&early, Kind::House).is_some());
}

/// A well comes last, once the town has settled.
#[test]
fn a_well_is_dug_when_nothing_else_is_missing() {
    let mut view = view(12 * MINUTE - 1, 46, 54, &SMALL_TOWN);
    assert_eq!(stage_of(&view, Kind::Well), None);
    view.tick += 1;
    let needs = needs(&view, &Difficulty::Easy.data_on(128));
    let last = needs.last().expect("needs");
    assert_eq!((last.kind, last.why), (Kind::Well, Why::Mood));
}
