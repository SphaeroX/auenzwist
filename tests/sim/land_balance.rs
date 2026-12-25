//! Whole matches on the small new land, where the start page begins: the same players as in
//! `balance.rs`, which stays with the first land.
//! All numbers: `cargo test --release --test land_balance -- --ignored --nocapture`

use auenzwist_sim::Sim;
use auenzwist_sim::data::{
    COINS, Difficulty, EventKind, FOOD, IRON, Kind, LATE_MATCH, MINUTE, Order, Troop, command,
};
use auenzwist_sim::map::Land;
use auenzwist_sim::math::UNIT;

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
struct Result {
    winner: Option<usize>,
    minutes: i32,
    /// First harm done to player 0.
    first_attack: Option<i32>,
}

fn play(seed: u32, difficulty: Difficulty, builder: Option<&Builder>) -> Result {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::on(land, seed, Some(difficulty));
    let mut first_attack = None;
    while sim.winner.is_none() && sim.tick < LIMIT {
        if let Some(builder) = builder {
            builder.think(&mut sim);
        }
        sim.tick();
        for event in sim.events.drain(..) {
            if event.kind == EventKind::UnderAttack && event.owner == 0 {
                first_attack.get_or_insert(sim.tick);
            }
        }
    }
    Result {
        winner: sim.winner,
        minutes: sim.tick / MINUTE,
        first_attack,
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

/// Room for residents of the computer before long matches make it grow, against an idle player
/// whose castle does not fall in time.
fn town_of(land: Land, difficulty: Difficulty) -> i32 {
    let mut sim = Sim::on(land, 4, Some(difficulty));
    let mut most = 0;
    while sim.winner.is_none() && sim.tick < LATE_MATCH {
        sim.tick();
        let homes = sim.buildings.iter().filter(|b| b.owner == 1);
        most = most.max(homes.map(|b| b.kind.data().housing).sum());
    }
    most
}

/// Ways to the enemy are longer on the new lands and the first attack finds a stronger computer.
/// With the town of the first land it won too often against every way of playing.
#[test]
fn the_medium_computer_settles_a_smaller_town_on_new_lands() {
    let small = Land::new(Land::SMALL, 2).expect("possible land");
    assert_eq!(town_of(small, Difficulty::Medium), 54);
    assert_eq!(Difficulty::Medium.data_on(Land::FIRST.size()).residents, 66);
}

/// Of 240 matches the player wins 84 %, so 24 are enough to notice a collapse only.
#[test]
fn a_sensible_player_usually_beats_the_medium_computer() {
    let results = play_all(300..324, Difficulty::Medium, Some(&SENSIBLE));
    let won = results.iter().filter(|r| r.winner == Some(0)).count();
    println!("{won} of 24 won");
    assert!((15..=23).contains(&won), "{won} of 24 won");
}
