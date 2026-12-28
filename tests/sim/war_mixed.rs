//! Armies of one or two kinds for the same money against each other. A kind that no good army
//! contains would be a kind without a use.

mod common;
#[path = "common/war.rs"]
mod war;

use auenzwist_sim::data::{Formation, Troop};
use auenzwist_sim::math::{Point, UNIT};
use common::{meadow, quiet};
use war::{attack_nearest, set_formation, terrace, troops, worth};

/// Sappers are no fighters.
const FIGHTERS: [Troop; 5] = [
    Troop::Spearman,
    Troop::Archer,
    Troop::FootKnight,
    Troop::ShieldBearer,
    Troop::MountedKnight,
];

#[derive(Clone, Debug)]
struct Army {
    squads: Vec<Troop>,
    formation: Formation,
}

impl Army {
    fn has(&self, kind: Troop) -> bool {
        self.squads.contains(&kind)
    }

    fn money(&self) -> i32 {
        self.squads.iter().map(|&kind| worth(kind)).sum()
    }
}

/// Every army of one or two kinds that costs the sum, give or take four percent.
fn armies(money: i32, formations: &[Formation]) -> Vec<Army> {
    let mut found = Vec::new();
    for (at, &first) in FIGHTERS.iter().enumerate() {
        for &second in &FIGHTERS[at..] {
            let most = |kind| money * 104 / 100 / worth(kind);
            for count in 1..=most(first) {
                let others = if first == second {
                    0..=0
                } else {
                    1..=most(second)
                };
                for other in others {
                    let sum = count * worth(first) + other * worth(second);
                    if (sum - money).abs() * 25 > money {
                        continue;
                    }
                    let mut squads = vec![first; count as usize];
                    squads.extend(vec![second; other as usize]);
                    // Whoever shoots stands behind.
                    squads.sort_by_key(|kind| kind.data().shoots);
                    for &formation in formations {
                        let squads = squads.clone();
                        found.push(Army { squads, formation });
                    }
                }
            }
        }
    }
    found
}

/// Whether the first army has more strength left. `flips` lets it come from the east.
fn wins(seed: u32, sides: [&Army; 2], flips: bool) -> bool {
    let mut sim = quiet(seed);
    let middle = meadow(&sim);
    terrace(&mut sim, middle, 1_000, 1_000);
    for (owner, army) in sides.into_iter().enumerate() {
        let way = if (owner == 0) == flips { 1 } else { -1 };
        for (number, &kind) in army.squads.iter().enumerate() {
            let (row, column) = (number as i32 % 4, number as i32 / 4);
            let place = Point::new(
                middle.x + way * (6 + column * 2) * UNIT,
                middle.y + (row * 2 - 3) * UNIT,
            );
            let id = sim.spawn_squad(owner, kind, place);
            if kind.data().formations.contains(&army.formation) {
                set_formation(&mut sim, owner, id, army.formation);
            }
        }
    }
    for step in 0..2_400 {
        if step % 20 == 0 {
            attack_nearest(&mut sim);
        }
        sim.tick();
        let is_routed = |owner| {
            let mut squads = sim.squads.iter().filter(|squad| squad.owner == owner);
            squads.all(|squad| squad.flees)
        };
        if is_routed(0) || is_routed(1) {
            break;
        }
    }
    let left = |owner: usize| {
        let men = sim.soldiers.iter().filter(|man| man.owner == owner);
        let men = men.filter(|man| sim.squad(man.squad).is_some_and(|squad| !squad.flees));
        let hp: i32 = men.map(|man| man.hp.max(0)).sum();
        let full = sides[owner].squads.iter().map(|kind| kind.data());
        hp * 100 / full.map(|data| data.figures * data.hp).sum::<i32>()
    };
    left(0) > left(1)
}

/// Points of every army in percent against all others.
fn tournament(armies: &[Army], fights: u32) -> Vec<(i32, i32, &Army)> {
    let threads = std::thread::available_parallelism().map_or(8, usize::from);
    let count = armies.len();
    let parts: Vec<Vec<[i32; 2]>> = std::thread::scope(|scope| {
        let handles: Vec<_> = (0..threads)
            .map(|part| {
                scope.spawn(move || {
                    let mut won = vec![[0, 0]; count];
                    let pairs = (0..count).flat_map(|a| (a + 1..count).map(move |b| (a, b)));
                    for (a, b) in pairs.skip(part).step_by(threads) {
                        let is_won = |n: u32| wins(500 + n, [&armies[a], &armies[b]], n % 2 == 1);
                        let first = (0..fights).filter(|&n| is_won(n)).count() as i32;
                        let all = fights as i32;
                        won[a][0] += first;
                        won[b][0] += all - first;
                        won[a][1] += i32::from(first * 2 > all);
                        won[b][1] += i32::from(first * 2 < all);
                    }
                    won
                })
            })
            .collect();
        handles
            .into_iter()
            .map(|h| h.join().expect("fights"))
            .collect()
    });
    let all = (count as i32 - 1) * fights as i32;
    let mut points: Vec<(i32, i32, &Army)> = armies
        .iter()
        .enumerate()
        .map(|(at, army)| {
            let sum = |what: usize| parts.iter().map(|part| part[at][what]).sum::<i32>();
            (sum(0) * 100 / all, sum(1), army)
        })
        .collect();
    points.sort_by_key(|&(points, ..)| -points);
    points
}

/// About four minutes: `cargo test --release --test war_mixed -- --ignored --nocapture`, with
/// `MIXED_MONEY=820` one sum only.
#[test]
#[ignore = "prints the whole tournament"]
fn print_tournament() {
    let only = std::env::var("MIXED_MONEY")
        .ok()
        .and_then(|money| money.parse().ok());
    for (money, formations) in [
        (450, Formation::ALL),
        (820, &Formation::ALL[..1]),
        (1_220, &Formation::ALL[..1]),
    ] {
        if only.is_some_and(|only: i32| only != money) {
            continue;
        }
        let armies = armies(money, formations);
        let table = tournament(&armies, 6);
        println!("{money}: {} armies", table.len());
        for (rank, (points, beaten, army)) in table.iter().enumerate() {
            if rank < 6 {
                println!(
                    "  {points} %, beats {beaten}: {} {:?}",
                    army.money(),
                    (army.formation, &army.squads)
                );
            }
        }
        for kind in FIGHTERS {
            let at = |is_pure: bool| {
                let is_meant = |army: &Army| {
                    army.has(kind) && (!is_pure || army.squads.iter().all(|&other| other == kind))
                };
                table
                    .iter()
                    .position(|(.., army)| is_meant(army))
                    .map(|at| (at + 1, table[at].0))
            };
            let with: Vec<i32> = table
                .iter()
                .filter(|t| t.2.has(kind))
                .map(|t| t.0)
                .collect();
            let mean = with.iter().sum::<i32>() / with.len().max(1) as i32;
            println!(
                "  {kind:?}: best (rank, %) {:?}, pure {:?}, mean {mean} %",
                at(false),
                at(true)
            );
        }
    }
}

/// Squads of two kinds for nearly the same money, between 400 and 900 coins.
fn even(ours: Troop, theirs: Troop) -> (i32, i32) {
    let pairs = (1..=15).flat_map(|a| (1..=15).map(move |b| (a, b)));
    let sums = |(a, b): (i32, i32)| (a * worth(ours), b * worth(theirs));
    let is_fit = |&pair: &(i32, i32)| {
        let (a, b) = sums(pair);
        (400..=900).contains(&a) && (400..=900).contains(&b)
    };
    let gap = |&pair: &(i32, i32)| {
        let (a, b) = sums(pair);
        ((a - b).abs() * 1_000 / a.max(b), a)
    };
    pairs.filter(is_fit).min_by_key(gap).expect("a fair pair")
}

fn wins_even(ours: Troop, theirs: Troop, fights: u32) -> (i32, [i32; 2]) {
    let (a, b) = even(ours, theirs);
    let won = war::wins([troops(ours, a), troops(theirs, b)], fights);
    (won, [a * worth(ours), b * worth(theirs)])
}

/// Whole squads never cost exactly the same. Here both sides differ by five percent at most.
#[test]
fn the_counter_wins_for_almost_exactly_the_same_money() {
    for &beaten in Troop::EVERY {
        let counter = beaten.data().counter;
        let (won, [ours, theirs]) = wins_even(counter, beaten, 40);
        assert!((ours - theirs).abs() * 20 <= ours.max(theirs));
        assert!(
            won >= 80,
            "{counter:?} {ours} beat {beaten:?} {theirs}: {won} %"
        );
    }
}

/// The dearest kind has to do something that cheaper ones cannot: it breaks the rows of shields
/// that nothing but knights breaks, with a few spears at its side as well. Shields and archers
/// together still beat this army, `docs/demo.md` says so.
#[test]
fn riders_are_worth_their_money_in_a_mixed_army() {
    let army = |parts: &[(Troop, usize)]| Army {
        squads: parts
            .iter()
            .flat_map(|&(kind, count)| vec![kind; count])
            .collect(),
        formation: Formation::Line,
    };
    use Troop::{Archer, MountedKnight, ShieldBearer, Spearman};
    let riders = army(&[(Spearman, 4), (MountedKnight, 3)]);
    for hostile in [army(&[(ShieldBearer, 11)]), army(&[(Archer, 12)])] {
        assert!((riders.money() - hostile.money()).abs() * 20 <= riders.money());
        let won = (0..20).filter(|&n| wins(700 + n, [&riders, &hostile], n % 2 == 1));
        let won = won.count() * 5;
        assert!(won >= 60, "{won} % against {:?}", hostile.squads);
    }
}

/// The table of `docs/demo.md`: `cargo test --release --test war_mixed -- --ignored even`
#[test]
#[ignore = "prints the whole table"]
fn print_even_pairs() {
    for &ours in Troop::EVERY {
        for &theirs in Troop::EVERY {
            let (won, money) = wins_even(ours, theirs, 80);
            print!("{won} ({}/{})  ", money[0], money[1]);
        }
        println!("{ours:?}");
    }
}
