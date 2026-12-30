//! The computer and the market rights: `docs/research/Task_17-full-match.md`, section 3. The
//! tests carry the numbers of its section 3.4, C1 to C8.

use auenzwist_sim::checksum::{fold, xxh64};
use auenzwist_sim::data::{Difficulty, Kind, Order, Reason, Troop, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::rights::{Right, Rights};
use auenzwist_sim::{Part, SaveProblem, Sim, Squad};

/// Longer than the longest march to a market on this land and its taking.
const LONG: i32 = 3000;
/// Squads that stay at home before one goes for a market, the fallback of section 3.3.
const KEPT: usize = 4;

const fn won(owner: usize) -> Right {
    Right {
        owner: Some(owner),
        claimant: None,
        progress: 0,
    }
}

fn all_for(owner: usize) -> Rights {
    Rights {
        rights: [won(owner); 3],
        held: [0; 2],
    }
}

fn small() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

fn houses() -> Houses {
    Houses::new(House::Sturmhut, House::Binsenfurt).expect("two houses")
}

/// Level grass. The computer thinks, but has nothing to train or to build with.
fn level(difficulty: Difficulty, houses: Option<Houses>) -> Sim {
    let lineup = Lineup {
        difficulty: Some(difficulty),
        houses,
        ..Lineup::default()
    };
    let mut sim = Sim::with_lineup(small(), 7, lineup);
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    refresh(&mut sim);
    empty_its_store(&mut sim);
    sim
}

/// Any change of buildings makes the simulation work out the ground again.
fn refresh(sim: &mut Sim) {
    let id = sim.add_building(0, Kind::House, 1, 1, 0, true);
    assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
}

fn empty_its_store(sim: &mut Sim) {
    sim.players[1].goods = [0; 5];
}

/// When peace has come. The letter comes 90 seconds before its end.
fn begin_peace(sim: &mut Sim, difficulty: Difficulty) {
    let end = sim.lineup().first_feud(1).expect("computer") + 600;
    sim.tick = end - 901;
    sim.tick();
    assert!(sim.is_truce(), "{difficulty:?}");
    assert_eq!(sim.truce_end(), Some(end), "{difficulty:?}");
}

/// Level grass, and the next step is the first one after the peace.
fn free(difficulty: Difficulty) -> Sim {
    let mut sim = level(difficulty, Some(houses()));
    begin_peace(&mut sim, difficulty);
    sim.tick = sim.truce_end().expect("peace") - 1;
    sim
}

/// Squads of the computer at its castle.
fn at_home(sim: &mut Sim, count: usize) -> Vec<i32> {
    let center = sim.castle(1).expect("castle").center();
    let place = |at: i32| Point::new(center.x + (at - 2) * 3 * UNIT, center.y + 6 * UNIT);
    let places = (0..count as i32).map(place);
    places
        .map(|place| sim.spawn_squad(1, Troop::Spearman, place))
        .collect()
}

fn market(sim: &Sim, at: usize) -> Point {
    let (x, y) = sim.map.markets[at];
    Point::tile_center(x, y)
}

/// Every squad that is on its way to a market or stands at one, with its market.
fn posted(sim: &Sim) -> Vec<(i32, usize)> {
    let market_of = |squad: &Squad| {
        let is_sent = matches!(squad.order, Order::Move | Order::Idle);
        (0..3).find(|&at| is_sent && squad.target.within(market(sim, at), 5 * UNIT))
    };
    let own = sim.squads.iter().filter(|squad| squad.owner == 1);
    own.filter_map(|squad| Some((squad.id, market_of(squad)?)))
        .collect()
}

fn think_ticks(difficulty: Difficulty) -> i32 {
    difficulty.data().think_ticks
}

/// Without food nobody stays for long, and only the army counts here.
fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        empty_its_store(sim);
        sim.tick();
        sim.events.clear();
    }
}

/// Runs on until it is so, at most this long.
fn run_until(sim: &mut Sim, ticks: i32, what: &str, is_so: impl Fn(&Sim) -> bool) {
    for _ in 0..ticks {
        if is_so(sim) {
            return;
        }
        run(sim, 1);
    }
    assert!(is_so(sim), "{what}: not after {ticks} steps");
}

/// The market that any of its squads is nearest to.
fn nearest_market(sim: &Sim) -> usize {
    let own = sim.squads.iter().filter(|squad| squad.owner == 1);
    let ways = own.flat_map(|squad| (0..3).map(|at| (market(sim, at).dist2(squad.anchor), at)));
    ways.min().expect("squad").1
}

// ---- It steps in ----

#[test]
fn c1_a_squad_sets_out_when_the_other_side_holds_all_three_and_arrives() {
    for &difficulty in Difficulty::ALL {
        let mut sim = free(difficulty);
        at_home(&mut sim, 2);
        sim.rights = all_for(0);
        let nearest = nearest_market(&sim);
        run(&mut sim, 2 * think_ticks(difficulty));
        let posted = posted(&sim);
        assert!(!posted.is_empty(), "{difficulty:?}: nobody went");
        let (id, at) = posted[0];
        assert_eq!(at, nearest, "{difficulty:?}");
        run_until(&mut sim, LONG, "arrival", |sim| {
            let squad = sim.squad(id).expect("squad");
            squad.anchor.within(market(sim, at), 5 * UNIT - 1)
        });
    }
}

/// More than two would leave the castle bare.
#[test]
fn c1_no_more_than_two_go() {
    for &difficulty in Difficulty::ALL {
        let mut sim = free(difficulty);
        at_home(&mut sim, 5);
        sim.rights = all_for(0);
        let mut most = 0;
        // The announced feud sets out 600 steps later.
        for _ in 0..10 {
            run(&mut sim, 50);
            most = most.max(posted(&sim).len());
        }
        assert_eq!(most, 2, "{difficulty:?}");
    }
}

#[test]
fn c2_it_takes_the_right_and_the_term_rests() {
    for &difficulty in Difficulty::ALL {
        let mut sim = free(difficulty);
        at_home(&mut sim, 2);
        sim.rights = all_for(0);
        let at = nearest_market(&sim);
        run_until(&mut sim, LONG, "taking", |sim| {
            sim.rights.rights[at] == won(1)
        });
        let held = sim.rights.held[0];
        assert!((450..LONG).contains(&held), "{difficulty:?}: {held}");
        run(&mut sim, 100);
        assert_eq!(sim.rights.held, [held, 0], "{difficulty:?}");
        // Its work is done, and a right needs no guard.
        run_until(&mut sim, LONG, "nobody there", |sim| posted(sim).is_empty());
    }
}

// ---- Nobody calls them back ----

#[test]
fn c3_neither_the_way_home_nor_an_attack_calls_them_back() {
    for &difficulty in Difficulty::ALL {
        let mut sim = free(difficulty);
        at_home(&mut sim, 2);
        sim.rights = all_for(0);
        let at = nearest_market(&sim);
        run(&mut sim, 2 * think_ticks(difficulty));
        let sent = posted(&sim);
        assert!(!sent.is_empty(), "{difficulty:?}: nobody went");
        // On the other side of the castle, out of sight of whoever marches.
        let home = sim.castle(1).expect("castle").center();
        let there = market(&sim, at);
        let beyond = |from: i32, to: i32| if to > from { -12 * UNIT } else { 12 * UNIT };
        let place = Point::new(
            home.x + beyond(home.x, there.x),
            home.y + beyond(home.y, there.y) / 2,
        );
        for _ in 0..3 {
            sim.spawn_squad(0, Troop::Spearman, place);
        }
        while sim.rights.rights[at] != won(1) {
            for &(id, at) in &sent {
                let squad = sim.squad(id).expect("squad");
                assert!(
                    matches!(squad.order, Order::Move | Order::Idle)
                        && squad.target.within(market(&sim, at), 5 * UNIT),
                    "{difficulty:?}: {:?} at {}",
                    squad.order,
                    sim.tick
                );
            }
            assert!(sim.winner.is_none() && sim.tick < 9 * LONG);
            run(&mut sim, 1);
        }
    }
}

/// The castle is under attack and its last squad already fights there.
#[test]
fn c3_it_steps_in_although_the_castle_is_in_danger() {
    for &difficulty in Difficulty::ALL {
        let mut sim = free(difficulty);
        at_home(&mut sim, 1);
        let home = sim.castle(1).expect("castle").center();
        sim.spawn_squad(0, Troop::Spearman, Point::new(home.x, home.y - 13 * UNIT));
        sim.rights = all_for(0);
        run(&mut sim, 2 * think_ticks(difficulty));
        assert_eq!(posted(&sim).len(), 1, "{difficulty:?}");
    }
}

/// Whoever was drawn away from his market into a fight goes on.
#[test]
fn c3_whoever_stands_idle_on_the_way_gets_his_order_again() {
    let mut sim = free(Difficulty::Hard);
    let id = at_home(&mut sim, 1)[0];
    sim.rights = all_for(0);
    run(&mut sim, 50);
    assert_eq!(posted(&sim).len(), 1);
    // As if a fight had ended there.
    let squad = sim.squads.iter_mut().find(|squad| squad.id == id);
    let squad = squad.expect("squad");
    (squad.order, squad.target) = (Order::Idle, squad.anchor);
    assert!(posted(&sim).is_empty());
    run(&mut sim, 2 * think_ticks(Difficulty::Hard));
    assert_eq!(posted(&sim).len(), 1);
}

// ---- When nobody can go ----

#[test]
fn c4_the_first_squad_that_is_ready_goes() {
    for &difficulty in Difficulty::ALL {
        let mut sim = free(difficulty);
        sim.rights = all_for(0);
        run(&mut sim, 300);
        assert!(posted(&sim).is_empty(), "{difficulty:?}");
        let id = at_home(&mut sim, 1)[0];
        run(&mut sim, 2 * think_ticks(difficulty));
        let sent: Vec<i32> = posted(&sim).iter().map(|(id, _)| *id).collect();
        assert_eq!(sent, [id], "{difficulty:?}");
    }
}

/// Water in a ring around a market.
fn shut_off(sim: &mut Sim, at: usize) {
    let (mx, my) = sim.map.markets[at];
    let size = sim.map.size;
    for y in (my - 9).max(0)..=(my + 9).min(size - 1) {
        for x in (mx - 9).max(0)..=(mx + 9).min(size - 1) {
            if (x - mx).abs().max((y - my).abs()) > 1 {
                sim.map.terrain[(y * size + x) as usize] = Terrain::Water;
            }
        }
    }
    refresh(sim);
}

#[test]
fn c4_without_a_way_to_one_market_it_takes_the_next() {
    for &difficulty in Difficulty::ALL {
        let mut sim = free(difficulty);
        at_home(&mut sim, 1);
        let shut = nearest_market(&sim);
        shut_off(&mut sim, shut);
        sim.rights = all_for(0);
        run(&mut sim, 2 * think_ticks(difficulty));
        let sent = posted(&sim);
        assert_eq!(sent.len(), 1, "{difficulty:?}");
        assert_ne!(sent[0].1, shut, "{difficulty:?}");
    }
}

/// Its first feud is over, four squads wait for the next one against as many. Whether it
/// announces that within a few steps.
fn hurries(rights: Option<Rights>, is_shut: bool) -> bool {
    let mut sim = free(Difficulty::Medium);
    at_home(&mut sim, 4);
    run_until(&mut sim, 2000, "first feud", |sim| {
        sim.opponent.as_ref().expect("computer").feud.is_some()
    });
    run_until(&mut sim, 2000, "departure", |sim| {
        sim.opponent.as_ref().expect("computer").feud.is_none()
    });
    let all: Vec<i32> = sim.squads.iter().map(|squad| squad.id).collect();
    sim.squads.clear();
    sim.soldiers.retain(|man| !all.contains(&man.squad));
    if is_shut {
        for at in 0..3 {
            shut_off(&mut sim, at);
        }
    }
    at_home(&mut sim, 4);
    let guard = sim.castle(0).expect("castle").center();
    for at in 0..4 {
        let place = Point::new(guard.x + (at - 2) * 3 * UNIT, guard.y + 6 * UNIT);
        sim.spawn_squad(0, Troop::Spearman, place);
    }
    sim.rights = rights.unwrap_or_default();
    run(&mut sim, 3 * think_ticks(Difficulty::Medium));
    assert!(!is_shut || posted(&sim).is_empty());
    sim.opponent.as_ref().expect("computer").feud.is_some()
}

/// Else walls around all markets would be a sure victory.
#[test]
fn c4_without_a_way_to_any_market_a_feud_follows() {
    assert!(hurries(Some(all_for(0)), true));
    assert!(!hurries(None, true), "it would have come anyway");
    assert!(!hurries(Some(all_for(0)), false), "there is a way");
}

// ---- It goes for rights itself ----

#[test]
fn c5_only_the_higher_levels_go_for_rights_and_only_with_enough_at_home() {
    for (difficulty, count, expected) in [
        (Difficulty::Easy, KEPT + 2, 0),
        (Difficulty::Medium, KEPT, 0),
        (Difficulty::Medium, KEPT + 1, 1),
        (Difficulty::Medium, KEPT + 2, 2),
        (Difficulty::Hard, KEPT, 0),
        (Difficulty::Hard, KEPT + 1, 1),
        (Difficulty::Hard, KEPT + 3, 3),
    ] {
        let mut sim = free(difficulty);
        at_home(&mut sim, count);
        run(&mut sim, 1);
        // The announced feud sets out 600 steps later.
        run(&mut sim, 500);
        let mut markets: Vec<usize> = posted(&sim).iter().map(|(_, at)| *at).collect();
        assert_eq!(markets.len(), expected, "{difficulty:?} with {count}");
        // Everybody to another one.
        markets.sort_unstable();
        markets.dedup();
        assert_eq!(markets.len(), expected, "{difficulty:?} with {count}");
    }
}

/// One in each step of thought.
#[test]
fn c5_they_go_one_after_the_other() {
    let mut sim = free(Difficulty::Hard);
    at_home(&mut sim, KEPT + 3);
    let mut before = 0;
    for _ in 0..100 {
        run(&mut sim, 1);
        let now = posted(&sim).len();
        assert!(now <= before + 1, "{before}, then {now}");
        before = now;
    }
    assert_eq!(before, 3);
}

#[test]
fn c5_it_goes_only_where_there_is_something_to_win_or_to_lose() {
    let taken = |claimant| Right {
        owner: Some(1),
        claimant,
        progress: claimant.map_or(0, |_| 1),
    };
    for (difficulty, claimant, expected) in [
        (Difficulty::Medium, None, 0),
        (Difficulty::Medium, Some(0), 1),
        (Difficulty::Easy, Some(0), 0),
    ] {
        let mut sim = free(difficulty);
        at_home(&mut sim, KEPT + 1);
        let place = market(&sim, 1);
        sim.spawn_squad(0, Troop::Spearman, place);
        // Whoever has more than one right would win by them in this test.
        sim.rights.rights = [won(1), taken(claimant), won(1)];
        if claimant.is_none() {
            sim.squads.retain(|squad| squad.owner == 1);
            sim.soldiers.retain(|man| man.owner == 1);
        }
        run(&mut sim, 2 * think_ticks(difficulty));
        let markets: Vec<usize> = posted(&sim).iter().map(|(_, at)| *at).collect();
        assert_eq!(markets, vec![1; expected], "{difficulty:?} {claimant:?}");
    }
}

#[test]
fn c5_with_intruders_at_the_castle_it_stays() {
    let mut sim = free(Difficulty::Hard);
    at_home(&mut sim, KEPT + 2);
    let home = sim.castle(1).expect("castle").center();
    let id = sim.spawn_squad(0, Troop::Spearman, Point::new(home.x, home.y - 13 * UNIT));
    for _ in 0..40 {
        if sim.squad(id).is_none_or(|squad| squad.flees) {
            break;
        }
        run(&mut sim, 1);
        assert!(posted(&sim).is_empty(), "at {}", sim.tick);
    }
}

/// On "leicht" it steps in, but takes no more than it needs.
#[test]
fn c5_the_lowest_level_goes_home_after_the_first_right() {
    let mut sim = free(Difficulty::Easy);
    at_home(&mut sim, 2);
    sim.rights = all_for(0);
    run_until(&mut sim, LONG, "taking", |sim| {
        sim.rights.rights.contains(&won(1))
    });
    run(&mut sim, LONG);
    let owned = sim.rights.rights.iter().filter(|right| **right == won(1));
    assert_eq!(owned.count(), 1);
}

/// The second one is still on its way to another market then.
#[test]
fn c5_nor_does_a_second_squad_go_on_there() {
    let mut sim = free(Difficulty::Easy);
    at_home(&mut sim, 1);
    let slow = nearest_market(&sim);
    // Far from the castle, so the first order has to be his: else he would be called home.
    let fast = (slow + 1) % 3;
    let middle = market(&sim, fast);
    let inwards = if middle.x < 64 * UNIT { 8 } else { -8 };
    let place = Point::new(middle.x + inwards * UNIT, middle.y);
    sim.spawn_squad(1, Troop::Spearman, place);
    sim.rights = all_for(0);
    run(&mut sim, 2 * think_ticks(Difficulty::Easy));
    let mut markets: Vec<usize> = posted(&sim).iter().map(|(_, at)| *at).collect();
    markets.sort_unstable();
    assert_eq!(markets, [slow.min(fast), slow.max(fast)]);
    run(&mut sim, LONG);
    let mut expected = [won(0); 3];
    expected[fast] = won(1);
    assert_eq!(sim.rights.rights, expected);
}

// ---- Who can go ----

fn keep_men(sim: &mut Sim, id: i32, count: usize) {
    let mut left = count;
    sim.soldiers.retain(|man| {
        let stays = man.squad != id || left > 0;
        left -= usize::from(man.squad == id && left > 0);
        stays
    });
}

/// Two may go. Another one goes only if one of them does not count any more.
#[test]
fn c3_whoever_cannot_go_on_is_replaced() {
    type Change = fn(&mut Sim, i32);
    let cases: [(&str, Change, usize); 5] = [
        ("as it is", |_, _| {}, 0),
        ("four men", |sim, id| keep_men(sim, id, 4), 0),
        ("three men", |sim, id| keep_men(sim, id, 3), 1),
        (
            "in flight",
            |sim, id| {
                let squad = sim.squads.iter_mut().find(|squad| squad.id == id);
                squad.expect("squad").flees = true;
            },
            1,
        ),
        (
            "on its way home",
            |sim, id| {
                let answer = sim.command(1, command::RETREAT, id, 0, 0, 0);
                assert_eq!(answer, Reason::Ok);
            },
            1,
        ),
    ];
    for (what, change, expected) in cases {
        let mut sim = free(Difficulty::Hard);
        at_home(&mut sim, 2);
        sim.rights = all_for(0);
        run(&mut sim, 3 * think_ticks(Difficulty::Hard));
        let sent = posted(&sim);
        assert_eq!(sent.len(), 2, "{what}");
        change(&mut sim, sent[0].0);
        let others = at_home(&mut sim, 1);
        run(&mut sim, 2 * think_ticks(Difficulty::Hard));
        let new = posted(&sim)
            .iter()
            .filter(|(id, _)| others.contains(id))
            .count();
        assert_eq!(new, expected, "{what}");
    }
}

/// As for a feud. A squad of spearmen has twelve men.
#[test]
fn c4_half_a_squad_goes_and_less_does_not() {
    for (men, expected) in [(6, 1), (5, 0)] {
        let mut sim = free(Difficulty::Medium);
        let id = at_home(&mut sim, 1)[0];
        keep_men(&mut sim, id, men);
        sim.rights = all_for(0);
        run(&mut sim, 2 * think_ticks(Difficulty::Medium));
        assert_eq!(posted(&sim).len(), expected, "{men} men");
    }
}

// ---- Where there are no rights ----

#[test]
fn c6_in_peace_and_without_houses_nobody_goes() {
    for &difficulty in Difficulty::ALL {
        let mut in_peace = level(difficulty, Some(houses()));
        begin_peace(&mut in_peace, difficulty);
        let mut without = level(difficulty, None);
        without.tick = in_peace.tick;
        let mut before = level(difficulty, Some(houses()));
        before.tick = in_peace.tick - 700;
        for (what, mut sim) in [
            ("in peace", in_peace),
            ("without houses", without),
            ("before the letter", before),
        ] {
            at_home(&mut sim, 5);
            // Nothing can have been won, but he must not even look.
            sim.rights = all_for(0);
            for _ in 0..500 {
                run(&mut sim, 1);
                assert!(posted(&sim).is_empty(), "{difficulty:?} {what}");
            }
        }
    }
}

// ---- What it may know and do ----

fn source(name: &str) -> String {
    let folder = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let text = std::fs::read_to_string(folder.join(name)).expect(name);
    let code = text
        .lines()
        .filter(|line| !line.trim_start().starts_with("//"));
    code.collect::<Vec<_>>().join("\n")
}

/// The same bans as in `town.rs` and `storm.rs`, and nothing but marches.
#[test]
fn c7_it_acts_only_by_marching_and_reads_nothing_hidden() {
    let code = source("claims.rs");
    for forbidden in [
        "rng",
        ".buildings",
        ".walls.",
        ".piece(",
        ".pieces",
        ".craft",
        "add_building",
        "spawn_squad",
        ".pay(",
        ".earn(",
        "players",
        "stores[",
        ".stock(",
        "squads.iter_mut",
        "soldiers.iter_mut",
        "give_order",
        ".execute(",
        "order_at(",
    ] {
        assert!(!code.contains(forbidden), "{forbidden}");
    }
    for line in code.lines().map(str::trim) {
        let is_write = line.starts_with("sim.") && line.contains(" = ");
        assert!(!is_write, "{line}");
    }
    let marches = code.matches("command::MOVE").count();
    assert!(marches > 0);
    assert_eq!(code.matches("command::").count(), marches);
}

// ---- Saves ----

/// On the drawn land, because loading draws it again: one squad is on its way to a market.
fn on_the_way() -> (Sim, i32, usize) {
    let mut sim = Sim::with_houses(small(), 7, Difficulty::Medium, houses());
    begin_peace(&mut sim, Difficulty::Medium);
    sim.tick = sim.truce_end().expect("peace") - 1;
    let id = at_home(&mut sim, 1)[0];
    // Somebody must have taken them in time.
    sim.rights = all_for(0);
    run(&mut sim, 2 * think_ticks(Difficulty::Medium));
    let sent = posted(&sim);
    assert_eq!(sent.len(), 1, "nobody went");
    assert_eq!(sent[0].0, id);
    (sim, id, sent[0].1)
}

#[test]
fn c8_a_loaded_match_goes_on_the_same() {
    let (mut sim, _, at) = on_the_way();
    let words = sim.save();
    let mut other = Sim::load(&words).expect("loads");
    assert_eq!(other.save(), words);
    for _ in 0..LONG {
        run(&mut sim, 1);
        run(&mut other, 1);
        assert_eq!(other.checksums(), sim.checksums(), "{}", sim.tick);
    }
    assert_eq!(sim.rights.rights[at].owner, Some(1));
}

fn sum_of(words: &[i32]) -> i32 {
    let bytes: Vec<u8> = words.iter().flat_map(|word| word.to_le_bytes()).collect();
    fold(xxh64(&bytes, 0)).cast_signed()
}

/// Where the content of the part "opponent" lies in a save: after setup, core, players,
/// buildings, workers, squads and arrows.
fn opponent_part(words: &[i32]) -> std::ops::Range<usize> {
    let mut at = 2;
    for _ in 0..7 {
        at += 2 + words[at] as usize;
    }
    at + 2..at + 2 + words[at] as usize
}

/// The list of posts is a negative count, then squad and market of each.
fn with_posts(sim: &Sim, had: [i32; 3], posts: &[i32]) -> Result<Sim, SaveProblem> {
    let words = sim.save();
    let part = opponent_part(&words);
    let content = &words[part.clone()];
    let found: Vec<usize> = (0..content.len() - 2)
        .filter(|&at| content[at..at + 3] == had)
        .collect();
    assert_eq!(found.len(), 1, "the list of posts");
    let content = [&content[..found[0]], posts, &content[found[0] + 3..]].concat();
    let mut out = words[..part.start - 2].to_vec();
    out.extend([content.len() as i32, sum_of(&content)]);
    out.extend(&content);
    out.extend(&words[part.end..]);
    Sim::load(&out)
}

#[test]
fn c8_forged_posts_are_refused_or_do_no_harm() {
    let (mut sim, id, at) = on_the_way();
    let foe = sim.spawn_squad(0, Troop::Spearman, market(&sim, (at + 1) % 3));
    let market = at as i32;
    let had = [-1, id, market];
    let load = |posts: &[i32]| with_posts(&sim, had, posts);
    assert_eq!(load(&had).expect("as saved").save(), sim.save());
    for (what, posts) in [
        ("market 3", vec![-1, id, 3]),
        ("market below none", vec![-1, id, -1]),
        ("one squad at two markets", vec![-2, id, 0, id, 1]),
        ("cut off", vec![-2, id, market]),
        ("far too many", vec![i32::MIN, id, market]),
    ] {
        assert_eq!(load(&posts).err(), Some(SaveProblem::Damaged), "{what}");
    }
    let mut nobody = load(&[]).expect("nobody");
    run(&mut nobody, 1000);
    for (what, posts) in [
        ("unknown squad", vec![-1, 999_999, market]),
        ("no squad", vec![-1, -5, market]),
        ("a squad of the other side", vec![-1, foe, market]),
        ("one that has arrived", vec![-1, foe, (market + 1) % 3]),
    ] {
        let mut loaded = load(&posts).unwrap_or_else(|problem| panic!("{what}: {problem:?}"));
        run(&mut loaded, 1000);
        // It is as if they had never been there.
        assert_eq!(loaded.checksums(), nobody.checksums(), "{what}");
    }
}

/// Else the checksums of every match without houses would change.
#[test]
fn c8_without_posts_the_save_is_as_long_as_before() {
    let (sim, _, _) = on_the_way();
    let mut idle = Sim::load(&sim.save()).expect("loads");
    // Nobody is left to go anywhere.
    idle.squads.clear();
    idle.soldiers.clear();
    run(&mut idle, 2 * think_ticks(Difficulty::Medium));
    let length = |sim: &Sim| opponent_part(&sim.save()).len();
    assert_eq!(length(&sim), length(&idle) + 3);
    let parts = sim.checksums().differing(&idle.checksums());
    assert!(parts.contains(&Part::Opponent));
}
