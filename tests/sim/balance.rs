//! Whole matches of a simple human strategy against the computer.
//! All numbers: `cargo test --release --test balance -- --ignored --nocapture`

mod common;

use auenzwist_sim::data::{
    Activity, COINS, Difficulty, EventKind, FOOD, IRON, Kind, MINUTE, Order, Stall, Troop, command,
};
use auenzwist_sim::math::UNIT;
use auenzwist_sim::{Sim, Task};
use std::collections::{BTreeMap, BTreeSet};

/// Longer than any sensible match.
const LIMIT: i32 = 90 * MINUTE;

/// A calm player: a sound economy first, then an army, one decision every four seconds.
struct Builder {
    army: usize,
    /// A beginner does not discover iron and knights.
    knights: bool,
    /// Fills up squads at home before they march again.
    refills: bool,
}

const PLAN: [Kind; 24] = [
    Kind::Woodcutter,
    Kind::Fisher,
    Kind::Garden,
    Kind::House,
    Kind::Woodcutter,
    Kind::Quarry,
    Kind::House,
    Kind::Garden,
    Kind::Barracks,
    Kind::House,
    Kind::Tavern,
    Kind::Tower,
    Kind::Fisher,
    Kind::House,
    Kind::IronMine,
    Kind::Garden,
    Kind::House,
    Kind::Storehouse,
    Kind::House,
    Kind::Garden,
    Kind::Tower,
    Kind::House,
    Kind::Woodcutter,
    Kind::House,
];

impl Builder {
    fn think(&self, sim: &mut Sim) {
        if sim.tick % 40 != 0 {
            return;
        }
        self.build(sim);
        self.train(sim);
        if self.refills {
            self.refill(sim);
        }
        self.lead(sim);
    }

    /// Squads that are full, busy or away refuse by themselves.
    fn refill(&self, sim: &mut Sim) {
        let own: Vec<i32> = sim
            .squads
            .iter()
            .filter(|squad| squad.owner == 0 && squad.refill.is_none())
            .map(|squad| squad.id)
            .collect();
        for id in own {
            sim.command(0, command::REFILL, id, 0, 0, 0);
        }
    }

    /// Next building of the plan, afterwards the town grows with its people.
    fn build(&self, sim: &mut Sim) {
        let missing = PLAN.iter().enumerate().filter(|(at, kind)| {
            let needed = PLAN[..=*at].iter().filter(|other| other == kind).count();
            count(sim, **kind) < needed
        });
        let mut wanted: Vec<Kind> = missing.map(|(_, kind)| *kind).collect();
        let residents = sim.players[0].residents as usize;
        let food_places = count(sim, Kind::Fisher) + count(sim, Kind::Garden);
        if food_places * 18 < residents {
            wanted.push(Kind::Garden);
        }
        if 14 + 8 * count(sim, Kind::House) < residents + 4 {
            wanted.push(Kind::House);
        }
        for kind in wanted {
            if !affordable(sim, &kind.data().cost) {
                return;
            }
            if let Some((x, y)) = sim.find_place(0, kind) {
                sim.command(0, command::BUILD, kind.id(), x, y, 0);
                return;
            }
        }
    }

    fn train(&self, sim: &mut Sim) {
        let barracks = sim
            .buildings
            .iter()
            .find(|b| b.owner == 0 && b.kind == Kind::Barracks && b.is_finished())
            .map(|building| (building.id, building.queue.len()));
        let Some((id, 0)) = barracks else {
            return;
        };
        let count = sim.squads.iter().filter(|squad| squad.owner == 0).count();
        let goods = sim.players[0].goods;
        let troop = if self.knights && goods[IRON] >= 40 && goods[COINS] >= 40 && goods[FOOD] > 50 {
            Troop::FootKnight
        } else if count % 3 == 2 {
            Troop::Archer
        } else {
            Troop::Spearman
        };
        sim.command(0, command::TRAIN, id, troop.id(), 0, 0);
    }

    fn lead(&self, sim: &mut Sim) {
        let ready: Vec<i32> = sim
            .squads
            .iter()
            .filter(|squad| squad.owner == 0 && squad.order == Order::Idle && squad.morale > 60)
            .filter(|squad| squad.refill.is_none())
            .map(|squad| squad.id)
            .collect();
        let home = sim.castle(0).expect("castle").center();
        let intruder = sim
            .squads
            .iter()
            .filter(|squad| squad.owner == 1 && squad.anchor.within(home, 16 * UNIT))
            .min_by_key(|squad| squad.anchor.dist2(home))
            .map(|squad| squad.id);
        if let Some(intruder) = intruder {
            for id in ready {
                sim.command(0, command::ATTACK_SQUAD, id, intruder, 0, 0);
            }
            return;
        }
        let Some(castle) = sim.castle(1).map(|castle| castle.id) else {
            return;
        };
        if ready.len() >= self.army {
            for id in ready {
                sim.command(0, command::ATTACK_BUILDING, id, castle, 0, 0);
            }
        }
    }
}

fn count(sim: &Sim, kind: Kind) -> usize {
    sim.buildings
        .iter()
        .filter(|building| building.owner == 0 && building.kind == kind)
        .count()
}

fn affordable(sim: &Sim, cost: &[i32; 5]) -> bool {
    let goods = &sim.players[0].goods;
    goods.iter().zip(cost).all(|(have, need)| have >= need)
}

#[derive(Debug)]
#[allow(dead_code, reason = "shown in failures and in the report")]
struct Result {
    winner: Option<usize>,
    minutes: i32,
    /// First harm done to player 0.
    first_attack: Option<i32>,
    waves: i32,
    residents: [i32; 2],
    fallen: [i32; 2],
    castles: [i32; 2],
}

fn play(seed: u32, difficulty: Difficulty, builder: Option<&Builder>) -> Result {
    let mut sim = Sim::new(seed, difficulty);
    let (mut first_attack, mut waves) = (None, 0);
    while sim.winner.is_none() && sim.tick < LIMIT {
        if let Some(builder) = builder {
            builder.think(&mut sim);
        }
        sim.tick();
        for event in sim.events.drain(..) {
            match event.kind {
                EventKind::UnderAttack if event.owner == 0 => {
                    first_attack.get_or_insert(sim.tick);
                }
                EventKind::Feud => waves += 1,
                _ => {}
            }
        }
    }
    Result {
        winner: sim.winner,
        minutes: sim.tick / MINUTE,
        first_attack,
        waves,
        residents: [sim.players[0].residents, sim.players[1].residents],
        fallen: [sim.players[0].fallen, sim.players[1].fallen],
        castles: [0, 1].map(|player| sim.castle(player).map_or(0, |castle| castle.hp)),
    }
}

const SENSIBLE: Builder = Builder {
    army: 5,
    knights: true,
    refills: false,
};
const BEGINNER: Builder = Builder {
    knights: false,
    ..SENSIBLE
};
const REFILLING: Builder = Builder {
    refills: true,
    ..SENSIBLE
};

/// Never leaves his own land.
const DEFENDER: Builder = Builder {
    army: usize::MAX,
    refills: true,
    ..SENSIBLE
};

#[test]
fn a_feud_ends_even_if_one_side_only_defends() {
    for difficulty in [Difficulty::Easy, Difficulty::Medium] {
        for result in play_all(0..8, difficulty, Some(&DEFENDER)) {
            assert!(result.winner.is_some(), "{difficulty:?}: {result:?}");
            assert!(result.minutes <= 60, "{difficulty:?}: {result:?}");
        }
    }
}

#[test]
fn a_sensible_builder_beats_the_easy_computer() {
    let mut minutes = Vec::new();
    for seed in 0..9 {
        let result = play(seed, Difficulty::Easy, Some(&SENSIBLE));
        assert_eq!(result.winner, Some(0), "seed {seed}: {result:?}");
        assert!(
            result.first_attack.is_none_or(|tick| tick >= 6 * MINUTE),
            "seed {seed}: {result:?}"
        );
        minutes.push(result.minutes);
    }
    minutes.sort_unstable();
    assert!((12..=25).contains(&minutes[4]), "usual length: {minutes:?}");
}

#[test]
fn an_idle_player_loses_at_every_difficulty() {
    for &difficulty in Difficulty::ALL {
        for seed in 0..3 {
            let result = play(seed, difficulty, None);
            assert_eq!(
                result.winner,
                Some(1),
                "seed {seed}, {difficulty:?}: {result:?}"
            );
            assert!(
                result
                    .first_attack
                    .is_some_and(|tick| { difficulty != Difficulty::Easy || tick >= 6 * MINUTE })
            );
        }
    }
}

#[test]
fn matches_end_at_every_difficulty() {
    for difficulty in [Difficulty::Medium, Difficulty::Hard] {
        for seed in 0..4 {
            let result = play(seed, difficulty, Some(&SENSIBLE));
            assert!(
                result.winner.is_some(),
                "seed {seed}, {difficulty:?}: {result:?}"
            );
        }
    }
}

#[test]
#[ignore = "long balance report"]
fn report() {
    for &difficulty in Difficulty::ALL {
        for (name, builder) in [("builder", Some(&SENSIBLE)), ("idle", None)] {
            println!("--- {difficulty:?}, {name}");
            std::thread::scope(|scope| {
                let matches: Vec<_> = (0..15)
                    .map(|seed| scope.spawn(move || play(seed, difficulty, builder)))
                    .collect();
                for (seed, result) in matches.into_iter().enumerate() {
                    println!("{seed}: {:?}", result.join().expect("match"));
                }
            });
        }
    }
}

fn play_all(
    seeds: std::ops::Range<u32>,
    difficulty: Difficulty,
    builder: Option<&Builder>,
) -> Vec<Result> {
    std::thread::scope(|scope| {
        let matches: Vec<_> = seeds
            .map(|seed| scope.spawn(move || play(seed, difficulty, builder)))
            .collect();
        matches
            .into_iter()
            .map(|result| result.join().expect("match"))
            .collect()
    })
}

#[test]
fn a_beginner_without_knights_beats_the_easy_computer() {
    let results = play_all(0..8, Difficulty::Easy, Some(&BEGINNER));
    let won = results.iter().filter(|result| result.winner == Some(0));
    assert!(won.count() >= 7, "{results:?}");
}

#[test]
fn no_attack_before_the_sixth_minute_on_easy_and_medium() {
    for difficulty in [Difficulty::Easy, Difficulty::Medium] {
        for result in play_all(0..8, difficulty, None) {
            let first = result.first_attack.expect("attack");
            assert!(first >= 6 * MINUTE, "{difficulty:?}: {first}");
        }
    }
}

/// Length and outcome of many matches by difficulty and way of playing.
/// `PACING_SEEDS=1000-1120` chooses the seeds: tune with some, check with others.
/// `PACING_ONLY="Hard builder,Hard beginner"` plays only these.
#[test]
#[ignore = "long balance report"]
fn pacing() {
    let range = std::env::var("PACING_SEEDS").unwrap_or_else(|_| "100-130".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse().expect("from")..to.parse().expect("to");
    let only = std::env::var("PACING_ONLY").unwrap_or_default();
    let styles = [
        ("builder", Some(&SENSIBLE)),
        ("refilling", Some(&REFILLING)),
        ("beginner", Some(&BEGINNER)),
        ("defender", Some(&DEFENDER)),
        ("idle", None),
    ];
    for &difficulty in Difficulty::ALL {
        for (name, builder) in styles {
            let title = format!("{difficulty:?} {name}");
            if !only.is_empty() && !only.split(',').any(|wanted| title == wanted) {
                continue;
            }
            let results = play_all(seeds.clone(), difficulty, builder);
            let won = |player| results.iter().filter(|r| r.winner == player).count();
            let mut minutes: Vec<i32> = results.iter().map(|result| result.minutes).collect();
            minutes.sort_unstable();
            let part = |percent: usize| minutes[(minutes.len() - 1) * percent / 100];
            let first = results.iter().filter_map(|r| r.first_attack).min();
            println!(
                "{title}: {} won, {} lost, {} open; minutes {} | {} | {} | {} | {} \
                 (least, quarter, median, quarter, most); first attack after {:?} s",
                won(Some(0)),
                won(Some(1)),
                won(None),
                part(0),
                part(25),
                part(50),
                part(75),
                part(100),
                first.map(|tick| tick / 10),
            );
        }
    }
}

/// How one match unfolds, for the eye.
#[test]
#[ignore = "prints a course of play"]
fn course() {
    for seed in [3] {
        let mut sim = Sim::new(seed, Difficulty::Hard);
        for tick in 0..20 * MINUTE {
            if sim.winner.is_some() {
                break;
            }
            SENSIBLE.think(&mut sim);
            sim.tick();
            if tick % (2 * MINUTE) == 0 {
                for owner in 0..2 {
                    let player = &sim.players[owner];
                    let mut kinds = [0; 11];
                    for building in sim.buildings.iter().filter(|b| b.owner == owner) {
                        kinds[building.kind as usize] += 1;
                    }
                    let squads: Vec<_> = sim
                        .squads
                        .iter()
                        .filter(|squad| squad.owner == owner)
                        .map(|squad| (squad.kind, squad.order, squad.morale))
                        .collect();
                    println!(
                        "{seed} min {} player {owner}: goods {:?} residents {} mood {} buildings {kinds:?} {squads:?}",
                        tick / MINUTE,
                        player.goods,
                        player.residents,
                        player.mood
                    );
                }
            }
        }
    }
}

/// Squads and carriers that hang on many maps. `PACING_SEEDS=0-200` chooses the maps.
#[test]
#[ignore = "searches many matches for squads and carriers that hang"]
fn hanging() {
    let range = std::env::var("PACING_SEEDS").unwrap_or_else(|_| "0-60".into());
    let (from, to) = range.split_once('-').expect("from-to");
    let seeds = from.parse().expect("from")..to.parse().expect("to");
    let found = hanging_on(seeds);
    println!("{} hang\n{}", found.len(), found.join("\n"));
}

/// On these maps men hung at the walls of the castle and in the lanes of the town.
#[test]
fn nobody_hangs_at_the_walls_or_in_the_lanes() {
    let found = hanging_on(19..27);
    assert!(found.len() <= 1, "{found:#?}");
}

fn hanging_on(seeds: std::ops::Range<u32>) -> Vec<String> {
    std::thread::scope(|scope| {
        let matches: Vec<_> = seeds
            .flat_map(|seed| [Difficulty::Medium, Difficulty::Hard].map(|level| (seed, level)))
            .map(|(seed, level)| scope.spawn(move || watch_for_hanging(seed, level)))
            .collect();
        matches
            .into_iter()
            .flat_map(|found| found.join().expect("match"))
            .collect()
    })
}

/// Whoever has an order to go somewhere but neither moves nor fights for 40 seconds.
fn watch_for_hanging(seed: u32, difficulty: Difficulty) -> Vec<String> {
    let mut found = Vec::new();
    let mut sim = Sim::new(seed, difficulty);
    // Place, since when, by id. Squads by their men, so that a moving middle hides nobody.
    let mut men = BTreeMap::new();
    let mut carriers = BTreeMap::new();
    let mut told = BTreeSet::new();
    while sim.winner.is_none() && sim.tick < 45 * MINUTE {
        SENSIBLE.think(&mut sim);
        sim.tick();
        if sim.winner.is_some() {
            break;
        }
        if sim.tick % 10 != 0 {
            continue;
        }
        for man in &sim.soldiers {
            let squad = sim.squad(man.squad).expect("squad");
            let is_busy = matches!(man.activity, Activity::Fight | Activity::Shoot);
            let is_lost = !man.pos.within(squad.anchor, 3 * UNIT);
            let has_way = matches!(squad.order, Order::Move | Order::Attack | Order::Retreat);
            let entry = men.entry(man.id).or_insert((man.pos, sim.tick));
            if is_busy || !(has_way || is_lost) || !entry.0.within(man.pos, 3 * UNIT / 2) {
                *entry = (man.pos, sim.tick);
            } else if sim.tick - entry.1 >= 40 * 10 && told.insert(man.squad) {
                let home = sim.castle(squad.owner).expect("castle").center();
                found.push(format!(
                    "{difficulty:?} {seed} at {}: squad {} of {} {:?} {:?} foe {:?}, \
                     {} tiles from home, tile {:?}, anchor {:?}, target {:?}",
                    sim.tick,
                    squad.id,
                    squad.owner,
                    squad.kind,
                    squad.order,
                    squad.foe,
                    man.pos.dist(home) / UNIT,
                    man.pos.tile(),
                    squad.anchor.tile(),
                    squad.target.tile(),
                ));
            }
        }
        for worker in &sim.workers {
            let site = sim.building(worker.building);
            let is_full = site.is_some_and(|site| site.stall == Stall::StorageFull);
            let is_at_work = is_full || matches!(worker.task, Task::Working(_));
            let entry = carriers.entry(worker.id).or_insert((worker.pos, sim.tick));
            if is_at_work || entry.0 != worker.pos {
                *entry = (worker.pos, sim.tick);
            } else if sim.tick - entry.1 == 60 * 10 && worker.load == 0 {
                found.push(format!("{difficulty:?} {seed} at {}: {worker:?}", sim.tick));
            }
        }
    }
    found
}

/// Stricter than the test above: on these maps a single hanging squad is a step back.
#[test]
fn not_a_single_squad_hangs_on_these_maps() {
    let found = hanging_on(19..27);
    assert!(found.is_empty(), "{found:#?}");
}
