//! Matches played by orders alone in which the whole way of trade is studied and used: toll and
//! hired troops in the first, carts and market days in the second. Saves in the middle of it go on
//! the same, `prove` accepts them, and `tests/support/native-research.ts` plays the same orders
//! with `sim.wasm`.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::commerce::Commerce;
use auenzwist_sim::data::{COINS, Difficulty, Kind, MINUTE, Reason, SECOND, Troop, Ware, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::research::Advance;
use auenzwist_sim::{Sim, Task};
use builder::{Builder, STYLES};

const LAST: i32 = 55 * MINUTE;
const START: [Advance; 3] = [Advance::MarketOrder, Advance::Staple, Advance::Exchange];

#[derive(Clone, Copy)]
struct Case {
    seed: u32,
    houses: (House, House),
    choices: [Advance; 2],
}

const CASES: [Case; 2] = [
    Case {
        seed: 1_809_200,
        houses: (House::Binsenfurt, House::Quendelstein),
        choices: [Advance::TollRight, Advance::HiredTroops],
    },
    Case {
        seed: 1_809_201,
        houses: (House::Garbenau, House::Binsenfurt),
        choices: [Advance::EscortRight, Advance::MarketDay],
    },
];

fn land() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

impl Case {
    fn lineup(&self) -> Lineup {
        let (own, foe) = self.houses;
        Lineup {
            difficulty: Some(Difficulty::Easy),
            houses: Some(Houses::new(own, foe).expect("two houses")),
            ..Lineup::default()
        }
    }

    fn begin(&self) -> Sim {
        Sim::with_research(land(), self.seed, self.lineup())
    }
}

fn first(sim: &Sim, kind: Kind) -> Option<i32> {
    let mut own = sim.buildings.iter().filter(|b| b.owner == 0);
    own.find(|b| b.kind == kind && b.is_finished())
        .map(|b| b.id)
}

fn order(sim: &mut Sim, kind: i32, [a, b, c, d]: [i32; 4]) -> Reason {
    sim.command(0, kind, a, b, c, d)
}

/// Every four seconds something of the way of trade, between two thoughts of the builder.
fn trade(sim: &mut Sim, case: &Case) {
    if sim.is_truce() {
        order(sim, command::ANSWER_FEUD, [0; 4]);
    }
    if sim.tick % (4 * SECOND) != 2 * SECOND {
        return;
    }
    let has_desk = sim
        .buildings
        .iter()
        .any(|b| b.owner == 0 && b.kind == Kind::Scriptorium);
    if first(sim, Kind::Barracks).is_some()
        && !has_desk
        && let Some((x, y)) = sim.find_place(0, Kind::Scriptorium)
    {
        order(sim, command::BUILD, [Kind::Scriptorium.id(), x, y, 0]);
    }
    for advance in START.into_iter().chain(case.choices) {
        order(sim, command::RESEARCH, [advance.id(), 0, 0, 0]);
    }
    if let Some(market) = first(sim, Kind::Market) {
        // Changes its mind now and then.
        let is_even = sim.tick / (5 * MINUTE) % 2 == 0;
        let ware = if is_even { Ware::Wood } else { Ware::Stone };
        order(sim, command::CART, [market, ware.id(), 60, 0]);
        if order(sim, command::MARKET_DAY, [0; 4]) == Reason::Ok {
            order(sim, command::SELL, [Ware::Wood.id(), 2, 0, 0]);
        }
    }
    if sim.players[0].goods[COINS] >= 200
        && let Some(barracks) = first(sim, Kind::Barracks)
    {
        let troop = [Troop::Spearman, Troop::Archer][(sim.tick / MINUTE % 2) as usize];
        order(sim, command::HIRE, [barracks, troop.id(), 0, 0]);
    }
}

fn commerce(sim: &Sim) -> &Commerce {
    &sim.research.as_ref().expect("research").commerce
}

fn is_in_the_middle(sim: &Sim, case: &Case) -> bool {
    let all = commerce(sim);
    if case.choices[0] == Advance::TollRight {
        !all.hired.is_empty() && !all.rests.is_empty() && !all.merchants.is_empty()
    } else {
        !all.carts.is_empty() && all.days[0] > sim.tick
    }
}

struct Played {
    sim: Sim,
    half: Vec<i32>,
    saved_at: i32,
    sums: Vec<Vec<i32>>,
}

fn step(sim: &mut Sim, case: &Case) {
    let player = Builder {
        knights: false,
        refills: false,
        peace: true,
        style: STYLES[3],
    };
    player.think(sim);
    trade(sim, case);
    sim.tick();
    sim.events.clear();
}

/// From a new match until three minutes after the save.
fn play(case: &Case) -> Played {
    let mut sim = case.begin();
    let (mut half, mut saved_at, mut sums) = (Vec::new(), LAST, Vec::new());
    while sim.tick < saved_at + 3 * MINUTE && sim.winner.is_none() {
        if half.is_empty() && is_in_the_middle(&sim, case) {
            (half, saved_at) = (sim.save(), sim.tick);
        }
        assert!(
            !half.is_empty() || sim.tick < LAST,
            "never in the middle of it"
        );
        step(&mut sim, case);
        if sim.tick % 100 == 0 {
            let mut sum = sim.checksums().words().to_vec();
            sum.extend(sim.research_words());
            sums.push(sum);
        }
    }
    assert!(!half.is_empty(), "over too early");
    Played {
        sim,
        half,
        saved_at,
        sums,
    }
}

#[test]
fn matches_go_on_the_same_from_the_middle_of_everything() {
    for case in &CASES {
        let Played { sim, half, .. } = play(case);
        let loaded = Sim::load(&half).expect("sound save");
        let proved = Sim::prove(&half).expect("an honest save");
        for mut other in [loaded, proved] {
            assert_eq!(other.save(), half);
            while other.tick < sim.tick {
                step(&mut other, case);
            }
            assert_eq!(other.checksums(), sim.checksums());
            assert_eq!(other.save(), sim.save());
        }
        let (log, tick) = (sim.log(), sim.tick);
        let played = Sim::replay_with_research(land(), case.seed, case.lineup(), log, tick);
        assert_eq!(played.save(), sim.save());
    }
}

#[test]
fn what_nobody_ordered_does_not_pass_the_replay() {
    type Change = fn(&mut Commerce);
    let changes: [(usize, &str, Change); 5] = [
        (0, "one mercenary less", |all| {
            all.hired.pop();
        }),
        (0, "a shorter rest", |all| all.rests[0].1 -= 1),
        (0, "the other merchant", |all| {
            all.tolls[0].is_cart_next = !all.tolls[0].is_cart_next;
        }),
        (1, "an early cart", |all| all.carts[0].due -= 1),
        (1, "a shorter day", |all| all.days[0] -= 1),
    ];
    let halves = CASES.each_ref().map(|case| play(case).half);
    for (case, what, change) in changes {
        let mut sim = Sim::load(&halves[case]).expect("sound save");
        change(&mut sim.research.as_mut().expect("research").commerce);
        let forged = sim.save();
        assert_ne!(forged, halves[case], "{what}");
        assert!(Sim::load(&forged).is_ok(), "{what}: sound in itself");
        assert!(Sim::prove(&forged).is_err(), "{what}");
    }
}

/// Layout: `COMMERCE` in `src/sim/protocol.ts`.
#[test]
fn the_display_learns_of_everything() {
    let plain = Sim::with_lineup(land(), CASES[0].seed, CASES[0].lineup());
    assert_eq!(plain.commerce_words(), []);
    let fresh = CASES[0].begin().commerce_words();
    let day = Reason::NotResearched.id();
    let head = [-1, 0, 8, 120, 400, 600, 1200, 40, 20, 600, 0, 0, day, 0];
    assert_eq!(fresh[..14], head);
    // What ten pieces bring now, and four empty lists.
    assert_eq!(fresh[14..26], [6, 10, 24, 8, 0, 12, 30, 12, 64, 30, 30, 0]);
    assert_eq!(fresh[26..], [0; 4]);

    let halves = CASES.each_ref().map(|case| play(case).half);
    let sim = Sim::load(&halves[0]).expect("sound save");
    let (words, all) = (sim.commerce_words(), commerce(&sim));
    assert_eq!(Some(words[0]), first(&sim, Kind::Landing));
    assert_eq!(words[26], 0);
    let (barracks, until) = all.rests[0];
    assert_eq!(words[27..30], [1, barracks, until - sim.tick]);
    let squads = words[30] as usize;
    let men: i32 = words[31..31 + 2 * squads].iter().skip(1).step_by(2).sum();
    assert_eq!(men as usize, all.hired.len());
    let rest = &words[31 + 2 * squads..];
    assert_eq!(rest.len(), 1 + 8 * rest[0] as usize);
    for wagon in rest[1..].chunks(8) {
        // Nobody's, a raft or a cart, without goods to tell of.
        assert_eq!((wagon[1], wagon[3], wagon[4]), (-1, -1, 0));
        assert!((0..2).contains(&wagon[2]));
    }

    let sim = Sim::load(&halves[1]).expect("sound save");
    let (words, all) = (sim.commerce_words(), commerce(&sim));
    assert_eq!(words[..2], [-1, 0]);
    let left = all.days[0] - sim.tick;
    let not_yet = Reason::NotReady.id();
    assert_eq!(words[10..14], [left, left + 4800, not_yet, 0]);
    let route = all.routes[0];
    let ware = route.ware.expect("ware").id();
    let expected = [1, route.market, ware, 60, route.next - sim.tick, 1];
    assert_eq!(words[26..32], expected);
    assert_eq!(words[32..35], [0, 0, all.carts.len() as i32]);
    let cart = &all.carts[0];
    assert_eq!(words[35..40], [cart.id, 0, 1, cart.ware.id(), cart.amount]);
}

/// Somebody is at work there.
fn is_manned(sim: &Sim, id: i32) -> bool {
    let mut men = sim.workers.iter().filter(|man| man.building == id);
    men.any(|man| matches!(man.task, Task::Working(_)))
}

/// A quiet town with market, landing and barracks, and this way of trade known.
/// The display keeps only matches against a computer.
fn scene(case: &Case) -> Sim {
    let mut sim = Sim::with_research(land(), 3, case.lineup());
    for kind in [Kind::Landing, Kind::Market, Kind::Barracks] {
        let (x, y) = sim.find_place(0, kind).expect("place");
        sim.add_building(0, kind, x, y, 0, true);
    }
    let landing = first(&sim, Kind::Landing).expect("landing");
    while !is_manned(&sim, landing) {
        sim.tick();
        assert!(sim.tick < 5 * MINUTE, "nobody came");
    }
    let research = sim.research.as_mut().expect("research");
    for advance in START.into_iter().chain(case.choices) {
        research.houses[0].learn(advance);
    }
    sim.players[0].goods = [150, 150, 20, 150, 400];
    sim.events.clear();
    sim
}

/// Middle tile of the first building of this kind.
fn place(sim: &Sim, kind: Kind) -> [i32; 2] {
    let id = first(sim, kind).expect("building");
    let building = sim.building(id).expect("building");
    let half = (kind.data().size - 1) / 2;
    [building.x + half, building.y + half]
}

#[test]
fn the_scenes_for_the_browser_can_be_loaded() {
    for case in &CASES {
        let sim = scene(case);
        assert_eq!(
            Sim::load(&sim.save()).expect("sound save").save(),
            sim.save()
        );
    }
}

/// `cargo test --test research_commerce -- --ignored --nocapture`
#[test]
#[ignore = "prints scenes"]
fn print_scenes() {
    let scenes = CASES.each_ref().map(|case| {
        let sim = scene(case);
        let [market, landing, barracks] =
            [Kind::Market, Kind::Landing, Kind::Barracks].map(|kind| place(&sim, kind));
        format!(
            "{{\"save\":{:?},\"market\":{market:?},\"landing\":{landing:?},\"barracks\":{barracks:?},\"size\":{}}}",
            sim.save(),
            sim.map.size
        )
    });
    println!("wares [{}]", scenes.join(","));
}

/// `cargo test --test research_commerce -- --ignored --nocapture`
#[test]
#[ignore = "prints matches"]
fn print_matches() {
    let matches = CASES.each_ref().map(|case| {
        let Played {
            sim,
            half,
            saved_at,
            sums,
        } = play(case);
        let last = sim.tick / 100 * 100;
        let commands: Vec<[i32; 7]> = sim
            .log()
            .iter()
            // The replay ends with the last sum.
            .filter(|command| command.tick <= last)
            .map(|command| {
                let [a, b, c, d] = command.operands;
                [command.tick, command.player, command.kind, a, b, c, d]
            })
            .collect();
        let (own, foe) = case.houses;
        let level = Difficulty::Easy as i32;
        let start = [
            case.seed as i32,
            level,
            Land::SMALL,
            2,
            own.id(),
            foe.id(),
        ];
        format!(
            "{{\"start\":{start:?},\"commands\":{commands:?},\"savedAt\":{saved_at},\"last\":{last},\"half\":{half:?},\"sums\":{sums:?}}}"
        )
    });
    println!("commerce [{}]", matches.join(","));
}
