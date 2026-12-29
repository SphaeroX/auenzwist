//! The computer runs its town like a player: it sees no more, may do no more, and the same match
//! always leads it to the same decisions.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::data::{
    Difficulty, FOOD, Goods, Kind, MINUTE, Reason, START_GOODS, Troop, command,
};
use auenzwist_sim::map::Land;
use auenzwist_sim::{SaveProblem, Sim};
use builder::{Builder, STYLES};

const PEACEFUL: Builder = Builder {
    knights: true,
    refills: true,
    peace: true,
    style: STYLES[0],
};

fn begin(size: i32, seed: u32, difficulty: Difficulty) -> Sim {
    Sim::on(
        Land::new(size, 2).expect("possible land"),
        seed,
        Some(difficulty),
    )
}

/// Against a player who builds and trains, but never marches.
fn play(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        PEACEFUL.think(sim);
        sim.tick();
        sim.events.clear();
    }
}

/// Everything the computer owns, without what the player did to it.
fn town_of(sim: &Sim) -> Vec<(Kind, i32, i32, bool)> {
    let own = sim.buildings.iter().filter(|b| b.owner == 1);
    own.map(|b| (b.kind, b.x, b.y, b.priority)).collect()
}

fn kept(sim: &Sim) -> [Goods; 3] {
    let owner = &sim.players[1];
    [owner.goods, owner.spent, owner.received]
}

/// The computer plays on alone from here, perhaps with a change to the other side.
fn alone(save: &[i32], change: impl Fn(&mut Sim)) -> Sim {
    let mut sim = Sim::load(save).expect("loads");
    change(&mut sim);
    for _ in 0..MINUTE / 4 {
        sim.tick();
    }
    sim
}

/// What no player can see of the other side.
fn hide(sim: &mut Sim) {
    let other = &mut sim.players[0];
    other.goods = [777, 555, 333, 199, 999];
    other.mood = 40;
    other.residents += 9;
    for building in sim.buildings.iter_mut().filter(|b| b.owner == 0) {
        building.priority = !building.priority;
        if building.kind == Kind::Barracks {
            building.queue = vec![Troop::Archer; 3];
        }
    }
    sim.trade.stores[0].wares = [40; 6];
}

#[test]
fn nothing_hidden_changes_its_decisions() {
    for (difficulty, seed) in [
        (Difficulty::Easy, 62_300),
        (Difficulty::Medium, 62_301),
        (Difficulty::Hard, 62_302),
        (Difficulty::Hard, 62_303),
    ] {
        let mut sim = begin(128, seed, difficulty);
        for minute in 1..=10 {
            play(&mut sim, MINUTE);
            let save = sim.save();
            let plan_with = |change: &dyn Fn(&mut Sim)| {
                let mut sim = Sim::load(&save).expect("loads");
                change(&mut sim);
                sim.town_plan_words()
            };
            assert_eq!(
                plan_with(&|_| ()),
                plan_with(&hide),
                "{difficulty:?} minute {minute}"
            );
            let (seen, unseen) = (alone(&save, |_| ()), alone(&save, hide));
            assert_eq!(
                town_of(&seen),
                town_of(&unseen),
                "{difficulty:?} minute {minute}"
            );
            assert_eq!(kept(&seen), kept(&unseen), "{difficulty:?} minute {minute}");
        }
    }
}

/// The counterpart: a market that everybody can see does change them. Without it the test above
/// would prove nothing.
#[test]
fn what_everybody_sees_changes_its_decisions() {
    let mut sim = begin(128, 62_302, Difficulty::Hard);
    play(&mut sim, 6 * MINUTE);
    let save = sim.save();
    let with_market = |sim: &mut Sim| {
        let (x, y) = sim.find_place(0, Kind::Market).expect("place");
        sim.add_building(0, Kind::Market, x, y, 0, true);
    };
    let differs = [1, 2, 3, 4].into_iter().any(|quarters| {
        let run = |change: &dyn Fn(&mut Sim)| {
            let mut sim = alone(&save, change);
            for _ in 0..quarters * MINUTE {
                sim.tick();
            }
            town_of(&sim)
        };
        run(&|_| ()) != run(&with_market)
    });
    assert!(differs);
}

fn source(name: &str) -> String {
    let folder = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let text = std::fs::read_to_string(folder.join(name)).expect(name);
    let code = text
        .lines()
        .filter(|line| !line.trim_start().starts_with("//"));
    code.collect::<Vec<_>>().join("\n")
}

/// Whoever chooses does not even know the match.
#[test]
fn the_choice_knows_nothing_but_its_own_view() {
    let code = source("steward.rs");
    let imports: Vec<&str> = code
        .lines()
        .filter(|line| line.contains("crate::"))
        .collect();
    assert!(!imports.is_empty());
    for line in imports {
        assert!(
            line.contains("crate::data") || line.contains("crate::store"),
            "{line}"
        );
    }
    assert!(!code.contains("Sim"));
}

/// Books of a player are opened only for the computer itself, and the match is changed only
/// by commands.
#[test]
fn the_computer_opens_only_its_own_books_and_acts_only_by_commands() {
    let own = ["me", "self.player", "self.player()", "player"];
    let private = [
        "players[",
        "stores[",
        ".stock(",
        ".recruits(",
        ".free_residents(",
        ".in_training(",
        ".food_use(",
        ".can_pay(",
        ".storage_limit(",
        ".housing(",
        ".lacks(",
        ".food_balance(",
        ".finished(",
        ".own_buildings(",
    ];
    let mut seen = 0;
    for file in ["opponent.rs", "town.rs", "roads.rs", "fortify.rs"] {
        let code = source(file);
        for mark in private {
            for (at, _) in code.match_indices(mark) {
                let rest = &code[at + mark.len()..];
                let end = rest.find([',', ']', ')']).expect("operand");
                let whose = rest[..end].trim().trim_end_matches('(');
                assert!(own.contains(&whose), "{file}: {mark}{whose}");
                seen += 1;
            }
        }
        for forbidden in [
            "rng",
            // Only through `sight.rs`, which names nothing of a hostile building but kind and place.
            ".buildings",
            "add_building",
            "spawn_squad",
            ".pay(",
            "buildings.iter_mut",
            "players.iter",
            "squads.iter_mut",
            "soldiers.iter_mut",
            ".earn(",
        ] {
            assert!(!code.contains(forbidden), "{file}: {forbidden}");
        }
        for line in code.lines().map(str::trim) {
            let is_write = line.starts_with("sim.") && line.contains(" = ");
            assert!(!is_write, "{file}: {line}");
        }
    }
    assert!(seen >= 12, "the marks are out of date: {seen}");
    assert_eq!(source("opponent.rs").matches(".execute(").count(), 1);
}

/// What it gets to see of a hostile building has no room for a queue or a priority.
#[test]
fn hostile_buildings_have_only_kind_place_and_whether_they_stand() {
    let code = source("sight.rs");
    let body = code.split("struct SeenBuilding {").nth(1).expect("struct");
    let body = body.split('}').next().expect("end");
    let fields: Vec<&str> = body
        .lines()
        .filter_map(|line| line.trim().strip_prefix("pub ")?.split(':').next())
        .collect();
    assert_eq!(fields, ["id", "kind", "center", "is_finished"]);
    // Whole buildings only for their owner.
    assert_eq!(code.matches("&Building").count(), 1);
    assert!(
        code.contains("fn own_buildings(&self, player: usize) -> impl Iterator<Item = &Building>")
    );
}

/// Whatever it began is asked of the match once more, this time by the open command of a player
/// one step earlier: the same answer, the same price.
#[test]
fn a_player_in_its_place_could_have_done_the_same() {
    let mut checked = [0; 2];
    for seed in [62_310, 62_311] {
        let mut sim = begin(128, seed, Difficulty::Hard);
        while sim.tick < 12 * MINUTE && sim.winner.is_none() {
            PEACEFUL.think(&mut sim);
            let thinks = (sim.tick + 1) % 10 == 0;
            let before = thinks.then(|| sim.save());
            let last = sim.buildings.iter().map(|b| b.id).max();
            let queued = |sim: &Sim| -> Vec<(i32, Vec<Troop>)> {
                let own = sim.buildings.iter().filter(|b| b.owner == 1);
                let barracks = own.filter(|b| b.kind == Kind::Barracks);
                barracks.map(|b| (b.id, b.queue.clone())).collect()
            };
            let waiting = queued(&sim);
            sim.tick();
            sim.events.clear();
            let new = sim
                .buildings
                .iter()
                .filter(|b| b.owner == 1 && Some(b.id) > last);
            let new: Vec<(Kind, i32, i32)> = new.map(|b| (b.kind, b.x, b.y)).collect();
            let trained = queued(&sim).into_iter().find_map(|(id, queue)| {
                let old = waiting.iter().find(|(other, _)| *other == id)?;
                (queue.len() > old.1.len()).then(|| (id, queue[queue.len() - 1]))
            });
            let Some(before) = before else {
                assert!(new.is_empty() && trained.is_none(), "it acts out of turn");
                continue;
            };
            for (kind, x, y) in new {
                let mut other = Sim::load(&before).expect("loads");
                let spent = other.players[1].spent;
                let answer = other.command(1, command::BUILD, kind.id(), x, y, 0);
                assert_eq!(
                    answer,
                    Reason::Ok,
                    "{kind:?} at {x}, {y}, step {}",
                    sim.tick
                );
                let paid: Vec<i32> = (0..5)
                    .map(|g| other.players[1].spent[g] - spent[g])
                    .collect();
                assert_eq!(paid, kind.data().cost);
                checked[0] += 1;
            }
            if let Some((id, troop)) = trained {
                let mut other = Sim::load(&before).expect("loads");
                let answer = other.command(1, command::TRAIN, id, troop.id(), 0, 0);
                assert_eq!(answer, Reason::Ok, "{troop:?}, step {}", sim.tick);
                checked[1] += 1;
            }
        }
    }
    assert!(checked[0] > 20 && checked[1] > 5, "{checked:?}");
}

/// Everything it has comes from the start, from its workers, its castle and its people. Counted
/// from outside in every step.
#[test]
fn nothing_is_given_to_it() {
    for (size, difficulty) in [(128, Difficulty::Hard), (256, Difficulty::Medium)] {
        let mut sim = begin(size, 62_320, difficulty);
        let mut won = [0; 5];
        let mut loads = std::collections::BTreeMap::new();
        while sim.tick < 12 * MINUTE && sim.winner.is_none() {
            let limit: i32 = sim
                .buildings
                .iter()
                .filter(|b| b.owner == 1 && b.is_finished())
                .map(|b| b.kind.data().storage)
                .sum();
            let before = sim.players[1].goods;
            play(&mut sim, 1);
            let mut now = std::collections::BTreeMap::new();
            for worker in sim.workers.iter().filter(|w| w.owner == 1) {
                let had = loads.get(&worker.id).copied().unwrap_or(0);
                won[worker.good] += (worker.load - had).max(0);
                now.insert(worker.id, worker.load);
            }
            loads = now;
            if sim.tick % 150 == 0 {
                for good in [0, FOOD] {
                    won[good] += i32::from(before[good] < limit);
                }
            }
            won[4] = sim.players[1].coins_earned;
            let owner = &sim.players[1];
            for good in 0..5 {
                let own = sim
                    .workers
                    .iter()
                    .filter(|w| w.owner == 1 && w.good == good);
                let carried: i32 = own.map(|w| w.load).sum();
                assert_eq!(
                    START_GOODS[good] + won[good],
                    owner.goods[good] + carried + owner.spent[good],
                    "{difficulty:?}, good {good}, step {}",
                    sim.tick
                );
                assert!(owner.goods[good] >= 0);
            }
        }
        assert!(sim.tick > 8 * MINUTE);
    }
}

/// Goal, reason and all that belongs to it, step by step.
fn decisions(sim: &mut Sim, ticks: i32) -> Vec<Vec<i32>> {
    let mut all = Vec::new();
    for _ in 0..ticks {
        play(sim, 1);
        if sim.tick % 10 == 0 {
            all.push(sim.town_plan_words());
        }
    }
    all
}

#[test]
fn the_same_seed_gives_the_same_decisions() {
    let run = |seed| decisions(&mut begin(128, seed, Difficulty::Hard), 6 * MINUTE);
    let first = run(62_330);
    assert_eq!(first, run(62_330));
    assert_ne!(first, run(62_331));
}

/// Also in the middle of saving for a goal and while a kind rests.
#[test]
fn a_loaded_match_goes_on_with_the_same_goals() {
    for difficulty in [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard] {
        let mut sim = begin(128, 62_340, difficulty);
        for part in 0..12 {
            play(&mut sim, 397 + part);
            let mut loaded = Sim::load(&sim.save()).expect("loads");
            assert_eq!(loaded.town_plan_words(), sim.town_plan_words());
            let mut here = Sim::load(&sim.save()).expect("loads");
            assert_eq!(decisions(&mut loaded, 300), decisions(&mut here, 300));
            play(&mut sim, 300);
            assert_eq!(loaded.checksums(), sim.checksums(), "{difficulty:?} {part}");
        }
    }
}

/// The display may ask whenever it likes.
#[test]
fn looking_at_the_plan_changes_nothing() {
    let (mut watched, mut alone) = [(); 2]
        .map(|()| begin(128, 62_350, Difficulty::Hard))
        .into();
    for step in 0..9 * MINUTE {
        play(&mut watched, 1);
        play(&mut alone, 1);
        if step % 7 == 0 {
            assert!(watched.town_plan_words().len() >= 22);
        }
        if step % 500 == 0 {
            assert_eq!(watched.save(), alone.save());
        }
    }
    assert_eq!(watched.checksums(), alone.checksums());
    let mut without = Sim::without_opponent(1);
    assert!(without.town_plan_words().is_empty());
}

#[test]
fn the_plan_says_what_is_missing() {
    let mut sim = begin(128, 62_360, Difficulty::Medium);
    sim.players[1].goods = [6, 0, 0, 100, 0];
    let words = sim.town_plan_words();
    let (head, goal) = (&words[..9], &words[9..13]);
    // Player, 12 people in 14 beds, 52 wanted, 4 food from the castle and 7.2 eaten.
    assert_eq!(head, [1, 12, 14, 52, 40, 72, 0, 2, 0]);
    let woodcutter = Kind::Woodcutter.id();
    assert_eq!(goal[..3], [woodcutter, 3, 5]);
    assert_eq!(
        (words[13], &words[16..21]),
        (woodcutter, &[9, 0, 0, 0, 0][..])
    );
    let (x, y) = (words[14], words[15]);
    sim.players[1].goods[0] = 15;
    let answer = sim.command(1, command::BUILD, woodcutter, x, y, 0);
    assert_eq!(answer, Reason::Ok);
}

/// Its gardens have a shorter way to the store than by the simple rule of the players, which puts
/// them around the castle: the same two people harvest more.
#[test]
fn fields_lie_where_the_way_to_the_store_is_short() {
    let harvest = |save: &[i32], (x, y): (i32, i32)| {
        let mut sim = Sim::load(save).expect("loads");
        sim.add_building(1, Kind::Garden, x, y, 0, true);
        sim.players[1].goods = [0, 0, 0, 100, 0];
        for _ in 0..MINUTE {
            sim.tick();
        }
        sim.food_balance(1).0
    };
    let (mut near, mut by_rule) = (Vec::new(), Vec::new());
    for seed in 62_370..62_380 {
        let mut sim = begin(128, seed, Difficulty::Medium);
        let save = sim.save();
        let rule = sim.find_place(1, Kind::Garden).expect("place");
        while !town_of(&sim).iter().any(|(kind, ..)| *kind == Kind::Garden) {
            assert!(sim.tick < 4 * MINUTE, "no garden on {seed}");
            sim.tick();
        }
        let garden = sim
            .buildings
            .iter()
            .find(|b| b.owner == 1 && b.kind == Kind::Garden);
        let garden = garden.expect("garden");
        near.push(harvest(&save, (garden.x, garden.y)));
        by_rule.push(harvest(&save, rule));
    }
    assert!(
        near.iter().sum::<i32>() > by_rule.iter().sum(),
        "{near:?} {by_rule:?}"
    );
}

/// How often a goal was given up before it was built, 15 minutes long.
#[test]
fn it_rarely_gives_up_a_goal_and_never_tears_anything_down() {
    for difficulty in [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard] {
        for seed in 62_400..62_404 {
            let mut sim = begin(128, seed, difficulty);
            let (mut goals, mut built) = (0, 0);
            let mut goal = None;
            let mut known = 1;
            while sim.tick < 15 * MINUTE && sim.winner.is_none() {
                let before = town_of(&sim).len();
                play(&mut sim, 1);
                let lost = sim.players[1].fallen;
                let own: Vec<i32> = sim
                    .buildings
                    .iter()
                    .filter(|b| b.owner == 1)
                    .map(|b| b.id)
                    .collect();
                let new = own.iter().filter(|id| **id > known).count();
                known = known.max(own.iter().copied().max().unwrap_or(0));
                built += new as i32;
                assert!(own.len() >= before || lost > 0, "torn down");
                let words = sim.town_plan_words();
                let next = (words[12], words[9]);
                if words[9] >= 0 && words[12] < sim.tick && goal != Some(next) {
                    goals += 1;
                    goal = Some(next);
                }
            }
            assert!(built >= 12, "{difficulty:?} {seed}: {built}");
            assert!(
                goals - built <= 10,
                "{difficulty:?} {seed}: {goals} for {built}"
            );
        }
    }
}

/// Whoever forges a file puts the sums right as well: section 7 holds the computer, and what it
/// has in mind stands at its end.
#[test]
fn impossible_memories_are_refused() {
    let mut sim = begin(128, 62_410, Difficulty::Hard);
    play(&mut sim, 2 * MINUTE + 5);
    let save = sim.save();
    let mut at = 2;
    for _ in 0..7 {
        at += 2 + save[at] as usize;
    }
    let length = save[at] as usize;
    let forged = |from_end: usize, value: i32| {
        let mut words = save.clone();
        words[at + 2 + length - from_end] = value;
        let bytes = words[at + 2..at + 2 + length].iter();
        let bytes: Vec<u8> = bytes.flat_map(|word| word.to_le_bytes()).collect();
        let sum = auenzwist_sim::checksum::xxh64(&bytes, 0);
        words[at + 1] = auenzwist_sim::checksum::fold(sum).cast_signed();
        Sim::load(&words).err()
    };
    let since = Kind::ALL.len() + 1;
    assert_eq!(forged(1, 0), None);
    assert_eq!(forged(since, sim.tick), None);
    for (from_end, value) in [
        (1, -1),
        (1, sim.tick + 301),
        (1, i32::MAX),
        (since, -1),
        (since, sim.tick + 1),
    ] {
        let problem = forged(from_end, value);
        assert_eq!(problem, Some(SaveProblem::Damaged), "{from_end}: {value}");
    }
}

/// Food first is an answer to a lack, not something to try out: whoever turns it on leaves it on
/// for a while.
#[test]
fn it_does_not_turn_the_priority_on_and_off() {
    /// All changes, and those less than ten seconds after the one before.
    fn changes(difficulty: Difficulty, seed: u32) -> [i32; 2] {
        let mut sim = begin(128, seed, difficulty);
        let (mut all, mut hasty) = (0, 0);
        let (mut since, mut was_on) = (0, false);
        while sim.tick < 20 * MINUTE && sim.winner.is_none() {
            play(&mut sim, 1);
            let is_on = sim.buildings.iter().any(|b| b.owner == 1 && b.priority);
            if is_on != was_on {
                all += 1;
                hasty += i32::from(all > 1 && sim.tick - since < 100);
                (since, was_on) = (sim.tick, is_on);
            }
        }
        [all, hasty]
    }
    let mut changes_of_all = [0; 2];
    std::thread::scope(|scope| {
        let mut runs = Vec::new();
        for difficulty in [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard] {
            for seed in 62_420..62_428 {
                runs.push(scope.spawn(move || changes(difficulty, seed)));
            }
        }
        for run in runs {
            let [all, hasty] = run.join().expect("match");
            changes_of_all[0] += all;
            changes_of_all[1] += hasty;
        }
    });
    let changes = changes_of_all;
    println!("{changes:?}");
    assert!(changes[0] > 10, "nothing to see: {changes:?}");
    // Twice in twenty minutes and a few more. Without any margin for hands it is 71 times.
    assert!(changes[0] <= 60 && changes[1] <= 2, "{changes:?}");
}

/// On below 40 pieces of food, off again only from 80 on.
#[test]
fn the_store_has_to_fill_up_before_food_is_no_longer_first() {
    let mut sim = begin(128, 62_440, Difficulty::Medium);
    let (x, y) = sim.find_place(1, Kind::Garden).expect("place");
    let garden = sim.add_building(1, Kind::Garden, x, y, 0, true);
    let mut is_first_with = |food| {
        sim.players[1].goods[FOOD] = food;
        // It thinks every 25 steps.
        for _ in 0..25 {
            sim.tick();
        }
        sim.buildings.iter().any(|b| b.id == garden && b.priority)
    };
    assert_eq!(
        [60, 30, 60, 90, 60].map(&mut is_first_with),
        [false, true, true, false, false]
    );
}

/// Everything that feeds or cheers people is put first together.
#[test]
fn the_tavern_is_put_first_together_with_the_food() {
    let mut seen = 0;
    for seed in 62_430..62_434 {
        let mut sim = begin(128, seed, Difficulty::Medium);
        while sim.tick < 20 * MINUTE && sim.winner.is_none() {
            play(&mut sim, 25);
            let own = sim.buildings.iter().filter(|b| b.owner == 1);
            let first: Vec<bool> = own
                .filter(|b| b.kind == Kind::Tavern || b.kind.data().dish.is_some())
                .filter(|b| b.is_finished())
                .map(|b| b.priority)
                .collect();
            let has_tavern = sim
                .buildings
                .iter()
                .any(|b| b.owner == 1 && b.kind == Kind::Tavern);
            if has_tavern && first.contains(&true) {
                assert!(!first.contains(&false), "{seed}, step {}", sim.tick);
                seen += 1;
            }
        }
    }
    assert!(seen > 0);
}
