//! What tells the houses of the computer apart, `docs/research/Task_16-opponent-war.md`, 6.1.

use auenzwist_sim::data::{COINS, Difficulty, IRON, Kind, MINUTE, Order, SECOND, Troop, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Foe, Sim};
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Mutex, PoisonError};

const HOUSES: usize = House::ALL.len();
const GARBENAU: usize = House::Garbenau as usize;
const STURMHUT: usize = House::Sturmhut as usize;
const BINSENFURT: usize = House::Binsenfurt as usize;
const QUENDELSTEIN: usize = House::Quendelstein as usize;

/// What a house showed in its matches, summed up.
#[derive(Clone, Copy, Debug, Default)]
struct Seen {
    matches: i32,
    squads: i32,
    knights: i32,
    archers: i32,
    towers: i32,
    markets: i32,
}

/// Two computers of the same level against each other.
fn duel(seed: u32, difficulty: Difficulty, houses: Houses) -> Sim {
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let lineup = Lineup {
        difficulty: Some(difficulty),
        rival: Some(difficulty),
        houses: Some(houses),
    };
    Sim::with_lineup(land, seed, lineup)
}

/// Follows a match for 25 minutes and adds up what both sides trained and built.
fn watch(sim: &mut Sim, houses: Houses, seen: &Mutex<[Seen; HOUSES]>) {
    let mut squads: BTreeMap<i32, (usize, Troop)> = BTreeMap::new();
    let mut most = [[0; 2]; 2];
    while sim.winner.is_none() && sim.tick < 25 * MINUTE {
        sim.tick();
        sim.events.clear();
        for squad in &sim.squads {
            squads.insert(squad.id, (squad.owner, squad.kind));
        }
        for (player, most) in most.iter_mut().enumerate() {
            for (most, kind) in most.iter_mut().zip([Kind::Tower, Kind::Market]) {
                let own = sim.buildings.iter().filter(|b| b.owner == player);
                *most = own.filter(|b| b.kind == kind).count().max(*most);
            }
        }
    }
    let mut seen = seen.lock().expect("no panic");
    for (player, [towers, markets]) in most.into_iter().enumerate() {
        let sum = &mut seen[houses.of(player) as usize];
        let count = |wanted: Option<Troop>| {
            let own = squads.values().filter(|(owner, _)| *owner == player);
            own.filter(|(_, kind)| wanted.is_none_or(|wanted| wanted == *kind))
                .count() as i32
        };
        sum.matches += 1;
        sum.squads += count(None);
        sum.knights += count(Some(Troop::FootKnight));
        sum.archers += count(Some(Troop::Archer));
        sum.towers += towers as i32;
        sum.markets += markets as i32;
    }
}

/// Of the four houses each one meets every other.
const PAIRS: [[(House, House); 2]; 3] = [
    [
        (House::Garbenau, House::Sturmhut),
        (House::Binsenfurt, House::Quendelstein),
    ],
    [
        (House::Garbenau, House::Binsenfurt),
        (House::Quendelstein, House::Sturmhut),
    ],
    [
        (House::Garbenau, House::Quendelstein),
        (House::Sturmhut, House::Binsenfurt),
    ],
];

#[test]
fn every_house_shows_who_it_is_on_the_lowest_level() {
    every_house_shows_who_it_is(Difficulty::Easy);
}

#[test]
fn every_house_shows_who_it_is_on_the_middle_level() {
    every_house_shows_who_it_is(Difficulty::Medium);
}

#[test]
fn every_house_shows_who_it_is_on_the_highest_level() {
    every_house_shows_who_it_is(Difficulty::Hard);
}

/// 40 lands, on each of them every house once.
fn every_house_shows_who_it_is(difficulty: Difficulty) {
    // Eight threads each, so one level after the other.
    static TURN: Mutex<()> = Mutex::new(());
    let _turn = TURN.lock().unwrap_or_else(PoisonError::into_inner);
    const FROM: u32 = 1_200_000;
    let seen = Mutex::new([Seen::default(); HOUSES]);
    let next = AtomicU32::new(0);
    std::thread::scope(|scope| {
        for _ in 0..8 {
            scope.spawn(|| {
                loop {
                    let turn = next.fetch_add(1, Ordering::Relaxed);
                    if turn >= 80 {
                        return;
                    }
                    let (land, half) = (turn / 2, turn as usize % 2);
                    let (one, other) = PAIRS[land as usize % 3][half];
                    let pair = if land / 3 % 2 == 0 {
                        Houses::new(one, other)
                    } else {
                        Houses::new(other, one)
                    };
                    let pair = pair.expect("two houses");
                    let mut sim = duel(FROM + land, difficulty, pair);
                    watch(&mut sim, pair, &seen);
                }
            });
        }
    });
    let seen = seen.into_inner().expect("no panic");
    for (house, seen) in House::ALL.iter().zip(&seen) {
        println!("{difficulty:?} {house:?}: {seen:?}");
    }
    assert!(seen.iter().all(|seen| seen.matches == 40));
    let others = |house: usize| (0..HOUSES).filter(move |&other| other != house);
    // Shares compared without dividing.
    let has_most = |house: usize, part: fn(&Seen) -> i32| {
        let mine = &seen[house];
        others(house).all(|other| {
            let theirs = &seen[other];
            part(mine) * theirs.squads > part(theirs) * mine.squads
        })
    };
    assert!(has_most(STURMHUT, |seen| seen.knights), "knights");
    assert!(has_most(BINSENFURT, |seen| seen.archers), "archers");
    let towers = seen[QUENDELSTEIN].towers;
    assert!(others(QUENDELSTEIN).all(|other| seen[other].towers < towers));
    assert!(seen[GARBENAU].markets > 20);
    // On the highest level everybody answers a market on the other side with his own.
    let answers = difficulty == Difficulty::Hard;
    let most = if answers { 40 / 3 + 1 } else { 0 };
    assert!(others(GARBENAU).all(|other| seen[other].markets <= most));
}

// ---- Single weights, from the table in 6.1 ----

const LEVELS: [Difficulty; 3] = [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard];

/// A computer of this house against somebody who does nothing.
fn against(house: House, difficulty: Difficulty, seed: u32) -> Sim {
    let other = House::ALL.iter().find(|&&other| other != house);
    let houses = Houses::new(*other.expect("another"), house).expect("two houses");
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    Sim::with_houses(land, seed, difficulty, houses)
}

fn center(sim: &Sim, player: usize) -> Point {
    sim.castle(player).expect("castle").center()
}

/// Level grass, and a computer with nothing but its castle.
fn field(house: House, difficulty: Difficulty) -> Sim {
    let mut sim = against(house, difficulty, 7);
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    // Any change of buildings makes the simulation work out the ground again.
    let id = sim.add_building(0, Kind::House, 1, 1, 0, true);
    sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    sim.players[1].goods = [0; 5];
    sim
}

fn spearmen(sim: &mut Sim, count: usize) -> Vec<i32> {
    let home = center(sim, 1);
    let place = Point::new(home.x, home.y + 5 * UNIT);
    let men = (0..count).map(|_| sim.spawn_squad(1, Troop::Spearman, place));
    men.collect()
}

/// Letter, end of the peace and first announcement move together.
#[test]
fn every_house_begins_its_feud_in_its_own_time() {
    for (house, seconds) in [
        (House::Garbenau, [60, 30, 60]),
        (House::Sturmhut, [-60, -30, -60]),
        (House::Binsenfurt, [0, 0, 0]),
        (House::Quendelstein, [60, 60, 60]),
    ] {
        for (difficulty, seconds) in LEVELS.into_iter().zip(seconds) {
            let feud = difficulty.data().first_feud + seconds * SECOND;
            let mut sim = field(house, difficulty);
            spearmen(&mut sim, 3);
            sim.tick = feud - 400;
            let announced = |sim: &Sim| sim.opponent.as_ref().expect("computer").feud;
            while announced(&sim).is_none() {
                assert!(sim.tick < feud + 100, "{house:?} {difficulty:?}: no feud");
                sim.tick();
            }
            let think = difficulty.data().think_ticks;
            assert!((feud..feud + think).contains(&sim.tick), "{house:?}");
            let letter = sim.letter().expect("a letter");
            assert_eq!(letter.arrived, feud - 300, "{house:?} {difficulty:?}");
            assert_eq!(sim.truce_end(), Some(feud + 600), "{house:?}");
        }
    }
}

/// The pause from one departure to the next announcement.
#[test]
fn quendelstein_waits_longer_between_feuds() {
    let pause = |house| {
        let mut sim = field(house, Difficulty::Medium);
        spearmen(&mut sim, 5);
        sim.tick = 3000;
        let feud = |sim: &Sim| sim.opponent.as_ref().expect("computer").feud;
        let mut departure = None;
        loop {
            assert!(sim.tick < 20 * MINUTE, "{house:?}: no second feud");
            // It is to wait for the time and for nothing else.
            for castle in &mut sim.buildings {
                castle.hp = castle.kind.data().hp;
            }
            let was_announced = feud(&sim).is_some();
            sim.tick();
            match departure {
                None if was_announced && feud(&sim).is_none() => departure = Some(sim.tick),
                Some(departure) if feud(&sim).is_some() => return sim.tick - departure,
                _ => {}
            }
        }
    };
    let usual = pause(House::Binsenfurt);
    let longer = pause(House::Quendelstein) - usual;
    assert!(
        (425..=475).contains(&longer),
        "{longer} ticks more than {usual}"
    );
}

/// Against a stone wall a ram did more harm than good to whoever built it.
#[test]
fn no_house_trains_sappers_for_a_ram() {
    for &house in House::ALL {
        for difficulty in LEVELS {
            let mut sim = field(house, difficulty);
            let (x, y) = sim.map.castles[0];
            sim.put_piece(0, x - 4, y, WallPart::Wall);
            let (x, y) = sim.map.castles[1];
            sim.add_building(1, Kind::Barracks, x, y + 12, 0, true);
            while sim.tick < 3 * MINUTE {
                sim.players[1].goods = [190; 5];
                sim.players[1].residents = 80;
                sim.tick();
            }
            assert!(!sim.squads.is_empty(), "{house:?} {difficulty:?}");
            let mut sappers = sim.squads.iter().filter(|s| s.kind == Troop::Sapper);
            assert!(sappers.next().is_none(), "{house:?} {difficulty:?}");
        }
    }
}

/// Without a market on the other side. On the lowest level Garbenau only sells.
#[test]
fn only_garbenau_trades_on_its_own_after_its_first_feud() {
    for &house in House::ALL {
        for difficulty in LEVELS {
            let mut sim = against(house, difficulty, 11);
            let mut before_feud = 0;
            while sim.tick < 16 * MINUTE {
                let castle = sim.buildings.iter_mut().find(|b| b.owner == 0);
                castle.expect("castle").hp = 5000;
                if sim.tick % MINUTE == 0 {
                    // Mines may give enough of it, coins may be short.
                    let goods = &mut sim.players[1].goods;
                    (goods[IRON], goods[COINS]) = (0, 180);
                }
                sim.tick();
                sim.events.clear();
                let markets = sim.buildings.iter().filter(|b| b.kind == Kind::Market);
                if sim.tick <= difficulty.data().first_feud {
                    before_feud = before_feud.max(markets.count());
                }
            }
            let markets = sim.buildings.iter().filter(|b| b.kind == Kind::Market);
            let is_merchant = house == House::Garbenau;
            assert_eq!(before_feud, 0);
            assert_eq!(
                markets.count(),
                usize::from(is_merchant),
                "{house:?} {difficulty:?}"
            );
            let bought = sim.bought_iron(1);
            let buys = is_merchant && difficulty != Difficulty::Easy;
            assert_eq!(bought > 0, buys, "{house:?} {difficulty:?}: {bought} iron");
        }
    }
}

/// The third attack, three squads: the others storm the castle, Binsenfurt burns a hut.
#[test]
fn binsenfurt_raids_with_three_squads_where_others_storm() {
    for &house in House::ALL {
        let mut sim = field(house, Difficulty::Medium);
        let home = center(&sim, 0);
        for at in 0..4 {
            let place = Point::new(home.x + (at - 2) * 2 * UNIT, home.y - 6 * UNIT);
            let id = sim.spawn_squad(0, Troop::FootKnight, place);
            sim.command(0, command::HOLD, id, 1, 0, 0);
        }
        let (x, y) = sim.map.castles[0];
        let hut = sim.add_building(0, Kind::House, x - 20, y, 0, true);
        let castle = sim.castle(0).expect("castle").id;
        let ids = spearmen(&mut sim, 6);
        sim.tick = Difficulty::Medium.data().first_feud;
        let goals = loop {
            assert!(sim.tick < 25 * MINUTE, "{house:?}: no third attack");
            sim.tick();
            let attack = |id: &i32| {
                let squad = sim.squad(*id).filter(|s| s.order == Order::Attack)?;
                Some((*id, squad.goal))
            };
            let gone: Vec<(i32, Option<Foe>)> = ids.iter().filter_map(attack).collect();
            if gone.len() >= 3 {
                break gone;
            }
            for (id, _) in gone {
                sim.command(1, command::RETREAT, id, 0, 0, 0);
            }
        };
        let raids = house == House::Binsenfurt;
        let wanted = Some(Foe::Building(if raids { hut } else { castle }));
        assert!(
            goals.iter().all(|(_, goal)| *goal == wanted),
            "{house:?}: {goals:?}"
        );
    }
}
