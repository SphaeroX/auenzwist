//! The computer in matches with research: it studies smithcraft before it thinks of a smithy, and
//! never saves for what it may not build. `docs/research/Task_18-research.md`, section 7.

#[path = "common/builder.rs"]
mod builder;
#[path = "common/research.rs"]
mod common;

use auenzwist_sim::data::{
    COINS, Difficulty, Goods, Kind, MINUTE, Reason, SECOND, Troop, Why, command,
};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::research::{Advance, Study};
use auenzwist_sim::steward::{View, needs};
use auenzwist_sim::{SaveProblem, Sim};
use builder::{Builder, STYLES};
use common::{grant, put, running};

/// The computer.
const FOE: usize = 1;
const LEVELS: [Difficulty; 2] = [Difficulty::Medium, Difficulty::Hard];

/// He builds and trains, but never marches. Of spearmen he has most, whom shield bearers beat.
const PEACEFUL: Builder = Builder {
    knights: false,
    refills: true,
    peace: true,
    style: STYLES[0],
};

fn begin(seed: u32, difficulty: Difficulty) -> Sim {
    let lineup = Lineup {
        difficulty: Some(difficulty),
        rival: None,
        houses: Houses::new(House::Sturmhut, House::Garbenau),
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    Sim::with_research(land, seed, lineup)
}

fn play(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        PEACEFUL.think(sim);
        sim.tick();
        sim.events.clear();
    }
}

fn count(sim: &Sim, kind: Kind) -> usize {
    let own = sim.buildings.iter().filter(|b| b.owner == FOE);
    own.filter(|b| b.kind == kind).count()
}

fn study_of(sim: &Sim) -> Study {
    sim.research.as_ref().expect("research").houses[FOE]
}

/// What the computer needs, the most urgent first, and what it is after. `TOWN_PLAN`.
fn plan(sim: &mut Sim) -> Vec<Kind> {
    let words = sim.town_plan_words();
    let kinds = words[22..].as_chunks::<4>().0.iter().map(|need| need[0]);
    let goal = Some(words[9]).filter(|&kind| kind >= 0);
    let all = goal.into_iter().chain(kinds);
    all.map(|id| Kind::from_id(id).expect("kind")).collect()
}

/// A town that lacks nothing urgent, and no barracks that would take the coins.
fn settled(difficulty: Difficulty, coins: i32) -> Sim {
    let mut sim = begin(1_800_900, difficulty);
    for kind in [
        Kind::Woodcutter,
        Kind::Woodcutter,
        Kind::Garden,
        Kind::Garden,
        Kind::Garden,
        Kind::House,
    ] {
        put(&mut sim, FOE, kind);
    }
    sim.players[FOE].goods = [0, 0, 0, 100, coins];
    sim
}

fn until_it_thinks(sim: &mut Sim) {
    loop {
        sim.tick();
        if sim.tick % 50 == 0 {
            return;
        }
    }
}

// ---- What it needs ----

#[test]
fn a_desk_comes_after_the_first_iron_mine_and_before_the_storehouse() {
    let data = Difficulty::Hard.data_on(128);
    let mut view = View {
        tick: MINUTE,
        residents: 20,
        beds: 30,
        goal: 30,
        goods: [500; 5],
        rate: [500, 0, 0, 1000, 0],
        wants_market: true,
        ..View::default()
    };
    let desk = |view: &View| {
        let needs = needs(view, &data);
        let at = needs.iter().position(|need| need.kind == Kind::Scriptorium);
        at.map(|at| (needs[at - 1].kind, needs[at], needs[at + 1].kind))
    };
    assert_eq!(desk(&view), None);
    view.wants_desk = true;
    let (before, need, after) = desk(&view).expect("needed");
    assert_eq!((need.stage, need.why), (43, Why::Study));
    assert_eq!((before, after), (Kind::IronMine, Kind::Storehouse));
}

// ---- Whole matches ----

#[test]
fn it_studies_smithcraft_before_it_thinks_of_a_smithy() {
    let mut smithies = 0;
    for difficulty in LEVELS {
        for seed in 1_800_910..1_800_914 {
            let mut sim = begin(seed, difficulty);
            let mut known_at = None;
            while sim.tick < 18 * MINUTE && sim.winner.is_none() {
                play(&mut sim, 10);
                let knows = sim.has(FOE, Advance::Smithcraft);
                if knows {
                    known_at.get_or_insert(sim.tick);
                } else {
                    assert_eq!(count(&sim, Kind::Smithy), 0);
                    assert!(!plan(&mut sim).contains(&Kind::Smithy), "{}", sim.tick);
                }
            }
            println!("{difficulty:?} {seed}: known at {known_at:?}");
            assert!(known_at.is_some(), "{difficulty:?} {seed}: never");
            smithies += count(&sim, Kind::Smithy);
        }
    }
    assert!(smithies >= 4, "it studied for nothing: {smithies} of 8");
}

/// It answers no army, so a smithy would be no use to it, and other steps do nothing yet.
#[test]
fn the_easy_one_studies_nothing_and_builds_no_desk() {
    for seed in [1_800_920, 1_800_921] {
        let mut sim = begin(seed, Difficulty::Easy);
        play(&mut sim, 15 * MINUTE);
        assert_eq!(count(&sim, Kind::Scriptorium), 0);
        assert_eq!(study_of(&sim), Study::default());
    }
}

#[test]
fn without_research_there_is_no_desk() {
    let lineup = Lineup {
        difficulty: Some(Difficulty::Hard),
        rival: None,
        houses: Houses::new(House::Sturmhut, House::Garbenau),
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_lineup(land, 1_800_922, lineup);
    for _ in 0..12 {
        play(&mut sim, MINUTE);
        assert!(!plan(&mut sim).contains(&Kind::Scriptorium));
    }
}

#[test]
fn its_research_goes_on_the_same_after_loading_and_proving() {
    for difficulty in LEVELS {
        let mut sim = begin(1_800_930, difficulty);
        while study_of(&sim).running.is_none() || sim.tick % 97 != 0 {
            play(&mut sim, 1);
            assert!(sim.tick < 18 * MINUTE, "too slow");
        }
        let save = sim.save();
        let mut others = [Sim::load(&save), Sim::prove(&save)].map(|sim| sim.expect("sound"));
        play(&mut sim, 4 * MINUTE);
        assert!(sim.has(FOE, Advance::Smithcraft));
        for other in &mut others {
            assert_eq!(other.save(), save);
            play(other, 4 * MINUTE);
            assert_eq!(other.save(), sim.save(), "{difficulty:?}");
        }
    }
}

// ---- Money ----

#[test]
fn it_studies_only_if_forty_coins_are_left() {
    for difficulty in LEVELS {
        for (coins, begins) in [(79, false), (80, true)] {
            let mut sim = settled(difficulty, coins);
            put(&mut sim, FOE, Kind::Scriptorium);
            until_it_thinks(&mut sim);
            assert_eq!(running(&sim, FOE).is_some(), begins, "{coins}");
            let left = if begins { 40 } else { coins };
            assert_eq!(sim.players[FOE].goods[COINS], left);
        }
    }
}

#[test]
fn nobody_studies_while_the_town_starves() {
    let mut sim = settled(Difficulty::Hard, 300);
    put(&mut sim, FOE, Kind::Scriptorium);
    sim.players[FOE].residents = 60;
    until_it_thinks(&mut sim);
    assert!(running(&sim, FOE).is_none());
}

// ---- The desk ----

fn fell(sim: &mut Sim) {
    let own = sim.buildings.iter().filter(|b| b.owner == FOE);
    let desk = own.filter(|b| b.kind == Kind::Scriptorium).map(|b| b.id);
    for id in desk.collect::<Vec<i32>>() {
        let answer = sim.command(FOE as i32, command::DEMOLISH, id, 0, 0, 0);
        assert_eq!(answer, Reason::Ok);
    }
}

#[test]
fn a_lost_desk_is_built_again_only_while_something_is_left_to_study() {
    let mut sim = settled(Difficulty::Hard, 80);
    assert!(plan(&mut sim).contains(&Kind::Scriptorium));
    put(&mut sim, FOE, Kind::Scriptorium);
    assert!(!plan(&mut sim).contains(&Kind::Scriptorium));
    until_it_thinks(&mut sim);
    assert!(running(&sim, FOE).is_some());
    fell(&mut sim);
    assert!(plan(&mut sim).contains(&Kind::Scriptorium), "paid for");
    grant(&mut sim, FOE, &[Advance::Smithcraft]);
    sim.research.as_mut().expect("research").houses[FOE].running = None;
    assert!(!plan(&mut sim).contains(&Kind::Scriptorium));
}

/// Nobody works at a desk where nothing is studied, so nobody has to be fed or housed for it.
#[test]
fn an_idle_desk_needs_nobody() {
    let mut sim = settled(Difficulty::Hard, 0);
    // Short of wood, it wants a third woodcutter only while there are beds for his people.
    let workers = |sim: &Sim| {
        let own = sim.buildings.iter().filter(|b| b.owner == FOE);
        let data = own.map(|b| b.kind.data());
        data.fold((0, 0), |(jobs, beds), data| {
            (jobs + data.workers, beds + data.housing)
        })
    };
    let spare = |sim: &Sim| {
        let (jobs, beds) = workers(sim);
        beds.max(22) - jobs - Kind::Woodcutter.data().workers
    };
    while spare(&sim) >= 2 {
        put(&mut sim, FOE, Kind::Tavern);
    }
    assert!((0..2).contains(&spare(&sim)), "{}", spare(&sim));
    let wants_wood = |sim: &mut Sim| plan(sim).contains(&Kind::Woodcutter);
    grant(&mut sim, FOE, &[Advance::MarketOrder, Advance::Smithcraft]);
    assert!(wants_wood(&mut sim));
    put(&mut sim, FOE, Kind::Scriptorium);
    assert!(wants_wood(&mut sim), "idle");
    sim.players[FOE].goods[COINS] = 100;
    let staple = Advance::Staple.id();
    let answer = sim.command(FOE as i32, command::RESEARCH, staple, 0, 0, 0);
    assert_eq!(answer, Reason::Ok);
    assert!(!wants_wood(&mut sim), "two scribes write");
}

/// Every place for a desk is taken, and it must not wait for one for ever.
#[test]
fn without_a_place_the_desk_rests_and_the_town_goes_on() {
    let mut sim = settled(Difficulty::Hard, 100);
    put(&mut sim, FOE, Kind::Barracks);
    put(&mut sim, FOE, Kind::Tavern);
    while let Some((x, y)) = sim.find_place(FOE, Kind::Scriptorium) {
        sim.add_building(FOE, Kind::Well, x, y, 0, true);
    }
    sim.players[FOE].goods = [500, 500, 0, 500, 0];
    let rests = |sim: &Sim| sim.research.as_ref().expect("research").desk_rests;
    let mut refused = None;
    while refused.is_none() {
        sim.tick();
        assert!(sim.tick < MINUTE, "never tried");
        refused = Some(rests(&sim)[FOE]).filter(|&until| until > 0);
    }
    let until = refused.expect("refused");
    assert_eq!(rests(&sim), [0, until]);
    assert!(until - sim.tick <= 30 * SECOND && until > sim.tick + 29 * SECOND);
    assert!(!plan(&mut sim).contains(&Kind::Scriptorium));

    let save = sim.save();
    let mut loaded = Sim::load(&save).expect("sound save");
    assert_eq!(loaded.save(), save);
    for sim in [&mut sim, &mut loaded] {
        while sim.tick < until - 1 {
            sim.tick();
        }
        assert_eq!(rests(sim), [0, until]);
        // It thinks in this very step, finds no place once more and rests again.
        sim.tick();
        assert_eq!(rests(sim), [0, until + 30 * SECOND]);
    }
    assert_eq!(loaded.save(), sim.save());

    // Longer than a rest, before the beginning, or for a house without a computer.
    for forged in [[0, sim.tick + 301], [0, -1], [1, 0], [0, i32::MAX]] {
        sim.research.as_mut().expect("research").desk_rests = forged;
        let answer = Sim::load(&sim.save()).err();
        assert_eq!(answer, Some(SaveProblem::Damaged), "{forged:?}");
    }
}

// ---- Its army ----

/// It can pay for everything but research, and faces spearmen, whom only shield bearers beat.
/// Iron kept for these would lie there for ever. From the fifth squad on it answers.
#[test]
fn it_keeps_no_iron_for_a_smithy_it_may_not_build() {
    const PLENTY: Goods = [500, 500, 300, 500, 60];
    let mut sim = begin(1_800_940, Difficulty::Hard);
    let castle = sim.castle(0).expect("castle").clone();
    let mut squads = std::collections::BTreeMap::new();
    while squads.len() < 10 && sim.tick < 40 * MINUTE {
        sim.players[FOE].goods = PLENTY;
        let own = sim.buildings.iter_mut().find(|b| b.id == castle.id);
        own.expect("castle").hp = castle.hp;
        if sim.squads.iter().filter(|squad| squad.owner == 0).count() < 4 {
            sim.spawn_squad(0, Troop::Spearman, castle.center());
        }
        sim.tick();
        sim.events.clear();
        let own = sim.squads.iter().filter(|squad| squad.owner == FOE);
        squads.extend(own.map(|squad| (squad.id, squad.kind)));
    }
    assert!(!sim.has(FOE, Advance::Smithcraft));
    let later: Vec<Troop> = squads.into_values().skip(4).collect();
    println!("{later:?}");
    assert!(later.len() == 6 && !later.contains(&Troop::ShieldBearer));
    assert!(later.contains(&Troop::FootKnight));
}
