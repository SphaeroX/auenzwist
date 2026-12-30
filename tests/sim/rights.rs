//! Market rights, the second way to win: `docs/research/Task_17-full-match.md`, section 2. The
//! tests carry the numbers of its section 2.5, R1 to R14.

use auenzwist_sim::checksum::{fold, xxh64};
use auenzwist_sim::data::{Difficulty, Kind, LineKind, MINUTE, Reason, Troop, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::rights::{Right, Rights};
use auenzwist_sim::{Part, SaveProblem, Sim, differences, pack_tile};
use std::sync::atomic::{AtomicU32, Ordering};

/// On "mittel" with Binsenfurt: the letter, and the first step after the peace.
const LETTER: i32 = 3300;
const END: i32 = 4200;
/// Steps alone at a market until the right is won.
const TAKING: i32 = 450;
/// Steps with all three rights until the match is won.
const TERM: i32 = 6000;
/// Nobody within seven tiles, so that nobody begins a fight, and still at the market.
const ASIDE: i32 = 4 * UNIT;

fn small() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

fn houses() -> Houses {
    Houses::new(House::Sturmhut, House::Binsenfurt).expect("two houses")
}

/// On the drawn land, with a computer that does not think.
fn drawn() -> Sim {
    let mut sim = Sim::with_houses(small(), 7, Difficulty::Medium, houses());
    sim.opponent = None;
    sim
}

/// Level grass everywhere.
fn level() -> Sim {
    let mut sim = drawn();
    flatten(&mut sim);
    sim
}

fn flatten(sim: &mut Sim) {
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    for player in &mut sim.players {
        player.goods = [2000; 5];
    }
    // Any change of buildings makes the simulation work out the ground again.
    let id = sim.add_building(0, Kind::House, 1, 1, 0, true);
    assert_eq!(sim.command(0, command::DEMOLISH, id, 0, 0, 0), Reason::Ok);
}

/// Goes on to the last step in which no right can be won.
fn end_peace(sim: &mut Sim) {
    sim.tick = LETTER - 1;
    sim.tick();
    assert!(sim.is_truce());
    sim.tick = END - 1;
}

/// Level grass right after the peace.
fn free() -> Sim {
    let mut sim = level();
    end_peace(&mut sim);
    sim
}

fn run(sim: &mut Sim, ticks: i32) {
    for _ in 0..ticks {
        sim.tick();
    }
}

fn market(sim: &Sim, market: usize) -> Point {
    let (x, y) = sim.map.markets[market];
    Point::tile_center(x, y)
}

/// A squad so far east of a market.
fn come(sim: &mut Sim, owner: usize, at: usize, east: i32) -> i32 {
    let middle = market(sim, at);
    let place = Point::new(middle.x + east, middle.y);
    let id = sim.spawn_squad(owner, Troop::Spearman, place);
    assert_eq!(sim.squad(id).expect("squad").anchor, place);
    id
}

/// At once.
fn leave(sim: &mut Sim, id: i32) {
    sim.squads.retain(|squad| squad.id != id);
    sim.soldiers.retain(|man| man.squad != id);
}

fn keep_men(sim: &mut Sim, id: i32, count: usize) {
    let mut left = count;
    sim.soldiers.retain(|man| {
        let stays = man.squad != id || left > 0;
        left -= usize::from(man.squad == id && left > 0);
        stays
    });
}

const fn won(owner: usize) -> Right {
    Right {
        owner: Some(owner),
        claimant: None,
        progress: 0,
    }
}

const fn taking(owner: Option<usize>, claimant: usize, progress: i32) -> Right {
    Right {
        owner,
        claimant: Some(claimant),
        progress,
    }
}

const FREE: Right = Right {
    owner: None,
    claimant: None,
    progress: 0,
};

/// All three for one house, which has held them so long.
fn all_for(owner: usize, held: i32) -> Rights {
    let mut rights = Rights {
        rights: [won(owner); 3],
        held: [0; 2],
    };
    rights.held[owner] = held;
    rights
}

// ---- Taking a right ----

#[test]
fn r1_whoever_stands_alone_at_a_market_for_45_seconds_holds_its_right() {
    for owner in 0..2 {
        for at in 0..3 {
            let mut sim = free();
            come(&mut sim, owner, at, 0);
            run(&mut sim, TAKING - 1);
            assert_eq!(sim.rights.rights[at], taking(None, owner, TAKING - 1));
            sim.tick();
            let mut expected = [FREE; 3];
            expected[at] = won(owner);
            assert_eq!(sim.rights.rights, expected);
            assert_eq!(sim.rights.held, [0, 0]);
        }
    }
}

#[test]
fn r2_whoever_leaves_begins_again() {
    let mut sim = free();
    let id = come(&mut sim, 0, 1, 0);
    run(&mut sim, TAKING - 1);
    leave(&mut sim, id);
    sim.tick();
    assert_eq!(sim.rights, Rights::default());
    come(&mut sim, 0, 1, 0);
    sim.tick();
    assert_eq!(sim.rights.rights[1], taking(None, 0, 1));
}

#[test]
fn r3_while_both_are_there_nothing_moves() {
    let mut sim = free();
    let own = come(&mut sim, 0, 2, ASIDE);
    run(&mut sim, 100);
    let foe = come(&mut sim, 1, 2, -ASIDE);
    run(&mut sim, 50);
    assert_eq!(sim.rights.rights[2], taking(None, 0, 100));
    leave(&mut sim, foe);
    sim.tick();
    assert_eq!(sim.rights.rights[2], taking(None, 0, 101));
    // If the other one stays, he begins at one.
    come(&mut sim, 1, 2, -ASIDE);
    sim.tick();
    assert_eq!(sim.rights.rights[2], taking(None, 0, 101));
    leave(&mut sim, own);
    sim.tick();
    assert_eq!(sim.rights.rights[2], taking(None, 1, 1));
}

/// What somebody has begun is gone as soon as the owner stands there alone.
#[test]
fn r3_the_owner_alone_drives_the_claim_out() {
    let mut sim = free();
    sim.rights.rights[0] = won(0);
    let foe = come(&mut sim, 1, 0, -ASIDE);
    run(&mut sim, 30);
    assert_eq!(sim.rights.rights[0], taking(Some(0), 1, 30));
    come(&mut sim, 0, 0, ASIDE);
    sim.tick();
    assert_eq!(sim.rights.rights[0], taking(Some(0), 1, 30));
    leave(&mut sim, foe);
    sim.tick();
    assert_eq!(sim.rights.rights[0], won(0));
}

#[test]
fn r4_only_four_men_who_stand_near_enough_and_do_not_flee_count() {
    type Change = fn(&mut Sim, i32);
    let as_it_is: Change = |_, _| {};
    let cases: [(&str, i32, Change, bool); 7] = [
        ("four men", 0, |sim, id| keep_men(sim, id, 4), true),
        ("three men", 0, |sim, id| keep_men(sim, id, 3), false),
        (
            "fleeing",
            0,
            |sim, id| {
                // The first one who falls takes the courage of the others.
                sim.squads.last_mut().expect("squad").morale = 0;
                let mut men = sim.soldiers.iter_mut();
                men.find(|man| man.squad == id).expect("man").hp = 0;
            },
            false,
        ),
        ("just inside", 5 * UNIT - 1, as_it_is, true),
        ("five tiles", 5 * UNIT, as_it_is, false),
        ("just inside in the west", 1 - 5 * UNIT, as_it_is, true),
        ("five tiles in the west", -5 * UNIT, as_it_is, false),
    ];
    for (what, east, change, counts) in cases {
        let mut sim = free();
        let id = come(&mut sim, 0, 1, 0);
        // Squads gather in the middle of a tile, so it is moved there by hand.
        let middle = market(&sim, 1);
        let place = Point::new(middle.x + east, middle.y);
        let squad = sim.squads.last_mut().expect("squad");
        (squad.anchor, squad.target) = (place, place);
        change(&mut sim, id);
        sim.tick();
        let squad = sim.squad(id).expect("squad");
        assert_eq!(squad.flees, what == "fleeing", "{what}");
        // Whoever flees is still near enough, the others have not moved at all.
        assert!(squad.anchor.within(middle, 5 * UNIT), "{what}");
        assert!(squad.flees || squad.anchor == place, "{what}");
        let expected = if counts { taking(None, 0, 1) } else { FREE };
        assert_eq!(sim.rights.rights[1], expected, "{what}");
    }
}

/// Two weak squads are not one strong one.
#[test]
fn r4_squads_are_not_added_up() {
    let mut sim = free();
    for _ in 0..2 {
        let id = come(&mut sim, 0, 1, 0);
        keep_men(&mut sim, id, 3);
    }
    sim.tick();
    assert_eq!(sim.rights, Rights::default());
}

#[test]
fn r5_a_right_needs_no_guard() {
    let mut sim = free();
    let id = come(&mut sim, 0, 0, 0);
    run(&mut sim, TAKING);
    let home = sim.castle(0).expect("castle").center();
    let answer = sim.command(0, command::MOVE, id, home.x, home.y + 7 * UNIT, 0);
    assert_eq!(answer, Reason::Ok);
    run(&mut sim, 1200);
    let place = sim.squad(id).expect("squad").anchor;
    assert!(!place.within(market(&sim, 0), 6 * UNIT), "still there");
    assert_eq!(sim.rights.rights, [won(0), FREE, FREE]);
}

// ---- When there are rights ----

/// Contents of the part "players" in a save.
fn players_part(sim: &Sim) -> Vec<i32> {
    let words = sim.save();
    let [_, _, part, _] = split(&words);
    part
}

/// Head, core with length and sum, contents of the players, the rest.
fn split(words: &[i32]) -> [Vec<i32>; 4] {
    let core = 2 + 2 + words[2] as usize;
    let players = core + 2 + words[core] as usize;
    let end = players + 2 + words[players] as usize;
    [
        words[..core].to_vec(),
        words[core..players].to_vec(),
        words[players + 2..end].to_vec(),
        words[end..].to_vec(),
    ]
}

#[test]
fn r6_without_the_rule_nothing_happens_and_nothing_is_saved() {
    let level_on = |land: Land, houses: Option<Houses>| {
        let lineup = Lineup {
            difficulty: Some(Difficulty::Medium),
            houses,
            ..Lineup::default()
        };
        let mut sim = Sim::with_lineup(land, 7, lineup);
        sim.opponent = None;
        flatten(&mut sim);
        sim
    };
    let with_houses = || level_on(small(), Some(houses()));

    let before_the_letter = with_houses();
    let mut in_peace = with_houses();
    in_peace.tick = LETTER - 1;
    in_peace.tick();
    let mut without_houses = level_on(small(), None);
    without_houses.tick = END;
    let mut first_land = level_on(Land::FIRST, Some(houses()));
    end_peace(&mut first_land);

    for (what, mut sim) in [
        ("before the letter", before_the_letter),
        ("in peace", in_peace),
        ("without houses", without_houses),
        ("on 96 tiles", first_land),
    ] {
        let middle = if sim.map.markets.is_empty() {
            Point::tile_center(48, 48)
        } else {
            market(&sim, 0)
        };
        sim.spawn_squad(0, Troop::Spearman, middle);
        run(&mut sim, TAKING + 50);
        assert_eq!(sim.rights, Rights::default(), "{what}");
        // The words of two players and not one more.
        let part = players_part(&sim);
        let mut other = Sim::on(small(), 7, None);
        other.players = sim.players.clone();
        assert_eq!(part, players_part(&other), "{what}");
    }
}

/// The first step after the peace is the first one that counts.
#[test]
fn r6_the_rule_begins_with_the_end_of_the_peace() {
    let mut sim = level();
    end_peace(&mut sim);
    sim.tick = END - 11;
    come(&mut sim, 0, 0, 0);
    run(&mut sim, 10);
    assert!(sim.is_truce());
    assert_eq!(sim.rights, Rights::default());
    sim.tick();
    assert!(!sim.is_truce());
    assert_eq!(sim.rights.rights[0], taking(None, 0, 1));
}

// ---- The term ----

#[test]
fn r7_all_three_rights_win_after_ten_minutes() {
    for owner in 0..2 {
        let mut sim = free();
        come(&mut sim, owner, 0, 0);
        come(&mut sim, owner, 1, 0);
        run(&mut sim, TAKING);
        come(&mut sim, owner, 2, 0);
        run(&mut sim, TAKING);
        let won_at = sim.tick;
        assert_eq!(sim.rights, all_for(owner, 0));
        run(&mut sim, TERM - 1);
        assert_eq!((sim.winner, sim.rights.held[owner]), (None, TERM - 1));
        sim.tick();
        assert_eq!(sim.winner, Some(owner));
        assert_eq!(sim.tick, won_at + TERM);
        assert_eq!(sim.rights, all_for(owner, TERM));
        // Over is over.
        sim.tick();
        assert_eq!((sim.tick, sim.rights.held[owner]), (won_at + TERM, TERM));
    }
}

#[test]
fn r8_two_rights_do_not_win() {
    for third in [FREE, won(1)] {
        let mut sim = free();
        sim.rights.rights = [won(0), won(0), third];
        run(&mut sim, TERM + 1);
        assert_eq!((sim.winner, sim.rights.held), (None, [0, 0]));
        assert_eq!(sim.rights.rights, [won(0), won(0), third]);
    }
}

#[test]
fn r9_after_a_loss_the_term_rests_and_then_goes_on() {
    let mut sim = free();
    sim.rights = all_for(0, 5989);
    sim.rights.rights[1] = taking(Some(0), 1, TAKING - 1);
    let foe = come(&mut sim, 1, 1, 0);
    // At the beginning of this step he still held all three.
    sim.tick();
    assert_eq!(sim.rights.rights, [won(0), won(1), won(0)]);
    assert_eq!(sim.rights.held, [5990, 0]);
    run(&mut sim, 300);
    assert_eq!(sim.rights.held, [5990, 0]);
    leave(&mut sim, foe);
    come(&mut sim, 0, 1, 0);
    run(&mut sim, TAKING);
    assert_eq!(sim.rights, all_for(0, 5990));
    run(&mut sim, 9);
    assert_eq!((sim.winner, sim.rights.held), (None, [5999, 0]));
    sim.tick();
    assert_eq!((sim.winner, sim.rights.held), (Some(0), [TERM, 0]));
}

#[test]
fn r10_a_castle_that_falls_in_the_last_step_decides() {
    let mut sim = free();
    sim.rights = all_for(0, TERM - 1);
    let at = sim.buildings.iter().position(|b| b.kind == Kind::Castle);
    let castle = &mut sim.buildings[at.expect("castle")];
    assert_eq!(castle.owner, 0);
    castle.hp = 0;
    sim.tick();
    assert_eq!((sim.winner, sim.rights.held), (Some(1), [TERM - 1, 0]));
}

/// Both castles fall by decay, and the one of the house with the rights is the weaker one.
#[test]
fn r10_so_does_decay() {
    let mut sim = free();
    sim.rights = all_for(0, TERM - 1);
    sim.tick = 41 * MINUTE - 1;
    for building in &mut sim.buildings {
        building.hp = 1 + building.owner as i32;
    }
    sim.tick();
    assert_eq!((sim.winner, sim.rights.held), (Some(1), [TERM - 1, 0]));
}

#[test]
fn r11_the_term_may_end_in_a_step_of_decay() {
    let mut sim = free();
    sim.rights = all_for(1, TERM - 1);
    sim.tick = 41 * MINUTE - 1;
    let before = sim.castle(0).expect("castle").hp;
    sim.tick();
    assert_eq!(sim.tick % 100, 0);
    for player in 0..2 {
        let castle = sim.castle(player).expect("castle");
        assert!(castle.hp > 0 && castle.hp < before, "no decay");
    }
    assert_eq!((sim.winner, sim.rights.held), (Some(1), [0, TERM]));
}

// ---- Saves ----

/// The drawn land, because loading draws it again.
fn in_the_middle() -> Sim {
    let mut sim = drawn();
    for player in &mut sim.players {
        player.goods = [400; 5];
    }
    end_peace(&mut sim);
    come(&mut sim, 0, 0, 0);
    come(&mut sim, 0, 1, 0);
    come(&mut sim, 0, 2, 0);
    sim
}

#[test]
fn r12_a_loaded_match_goes_on_the_same() {
    let mut sim = in_the_middle();
    let mut loaded = Vec::new();
    while sim.winner.is_none() {
        // In the middle of the claim, right after it, in the term and just before its end.
        let since = sim.tick - (END - 1);
        if [0, 200, TAKING, 3000, TAKING + TERM - 1].contains(&since) {
            let words = sim.save();
            let other = Sim::load(&words).expect("loads");
            assert_eq!((other.save(), other.rights), (words, sim.rights));
            loaded.push(other);
        }
        sim.tick();
        for other in &mut loaded {
            other.tick();
            assert_eq!(other.checksums(), sim.checksums(), "{since}");
        }
    }
    assert_eq!(loaded.len(), 5);
    assert_eq!((sim.winner, sim.rights), (Some(0), all_for(0, TERM)));
    assert_eq!(sim.tick, END - 1 + TAKING + TERM);
    let words = sim.save();
    let over = Sim::load(&words).expect("loads after the victory");
    assert_eq!((over.save(), over.winner), (words, Some(0)));
}

#[test]
fn a_right_belongs_to_the_players_in_checksums_and_differences() {
    let sim = in_the_middle();
    let mut other = Sim::load(&sim.save()).expect("loads");
    assert!(differences(&sim, &other).is_empty());
    other.rights.rights[1] = won(1);
    let parts = other.checksums().differing(&sim.checksums());
    assert_eq!(parts, [Part::Players]);
    let found = differences(&sim, &other);
    assert_eq!(found.len(), 1);
    assert_eq!((found[0].part, found[0].entry), (Part::Players, 2));
    assert_ne!(found[0].first, found[0].second);
}

fn sum_of(words: &[i32]) -> i32 {
    let bytes: Vec<u8> = words.iter().flat_map(|word| word.to_le_bytes()).collect();
    fold(xxh64(&bytes, 0)).cast_signed()
}

/// Loads a save with other words for the rights behind the players, length and sum put right.
fn with_rights(sim: &Sim, rights: &[i32]) -> Result<Sim, SaveProblem> {
    let mut plain = Sim::on(small(), 7, None);
    plain.players = sim.players.clone();
    let mut part = players_part(&plain);
    part.extend(rights);
    let [head, core, _, rest] = split(&sim.save());
    let mut out = [head, core].concat();
    out.extend([part.len() as i32, sum_of(&part)]);
    out.extend(part);
    out.extend(rest);
    Sim::load(&out)
}

/// Per market the owner (0, or 1 and the house), who takes it (the same) and his steps, then the
/// steps with all three per house.
#[test]
fn r13_forged_rights_are_refused() {
    let mut sim = in_the_middle();
    run(&mut sim, 20);
    let tick = sim.tick;
    let load = |rights: &[i32]| with_rights(&sim, rights);
    for (what, words) in [
        (
            "as saved",
            vec![0, 1, 0, 20, 0, 1, 0, 20, 0, 1, 0, 20, 0, 0],
        ),
        (
            "won and taken",
            vec![1, 0, 1, 1, 449, 1, 1, 0, 0, 0, 0, 0, 7, 9],
        ),
        ("long terms", vec![0, 0, 0, 0, 0, 0, 0, 0, 0, tick - 9, 9]),
        ("nothing yet", vec![]),
    ] {
        let loaded = load(&words);
        let loaded = loaded.unwrap_or_else(|problem| panic!("{what}: {problem:?}"));
        assert!(what != "as saved" || loaded.save() == sim.save());
    }
    // The first market, the other two are free.
    let first = |right: &[i32], held: [i32; 2]| [right, &[0; 6], &held].concat();
    for (what, words) in [
        ("the beginning in words", vec![0; 11]),
        ("cut off", vec![0, 1, 0, 20]),
        (
            "one word too many",
            vec![1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        ),
        ("unknown owner", first(&[1, 2, 0, 0], [0, 0])),
        ("neither owner nor none", first(&[2, 0, 0, 0], [0, 0])),
        ("unknown claimant", first(&[0, 1, 2, 5], [0, 0])),
        ("the owner takes his own", first(&[1, 0, 1, 0, 5], [0, 0])),
        ("a claimant without steps", first(&[0, 1, 0, 0], [0, 0])),
        ("steps below none", first(&[0, 1, 0, -1], [0, 0])),
        ("too many steps", first(&[0, 1, 0, 450], [0, 0])),
        ("steps of nobody", first(&[0, 0, 5], [0, 0])),
        ("a term below none", first(&[1, 0, 0, 0], [-1, 0])),
        ("a term too long", first(&[1, 0, 0, 0], [6001, 0])),
        (
            "a term without its victory",
            first(&[1, 0, 0, 0], [0, 6000]),
        ),
        ("longer than the match", first(&[0, 0, 0], [tick - 9, 10])),
    ] {
        assert_eq!(load(&words).err(), Some(SaveProblem::Damaged), "{what}");
    }

    // The term of the winner may be full, that of the loser not.
    let mut over = in_the_middle();
    over.tick = 2 * TERM;
    assert_eq!(over.command(1, command::SURRENDER, 0, 0, 0, 0), Reason::Ok);
    let full = |held| with_rights(&over, &[1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, held, 0]);
    assert!(full(TERM).is_ok());
    let lost = with_rights(&over, &[1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, TERM]);
    assert_eq!(lost.err(), Some(SaveProblem::Damaged));

    // Where there can be none.
    let right = first(&[1, 0, 0, 0], [0, 0]);
    let before = drawn();
    let mut peace = drawn();
    peace.tick = LETTER - 1;
    peace.tick();
    let without = Sim::on(small(), 7, Some(Difficulty::Medium));
    let mut on_first = Sim::with_houses(Land::FIRST, 7, Difficulty::Medium, houses());
    end_peace(&mut on_first);
    on_first.tick();
    for (what, sim) in [
        ("before the letter", before),
        ("in peace", peace),
        ("without houses", without),
        ("on 96 tiles", on_first),
    ] {
        assert!(Sim::load(&sim.save()).is_ok(), "{what}");
        let forged = with_rights(&sim, &right).err();
        assert_eq!(forged, Some(SaveProblem::Damaged), "{what}");
    }
}

// ---- No buildings on a market ----

/// Level grass with storehouses on both sides of the first market, so that everything there is in reach.
fn beside_a_market(houses: Option<Houses>) -> Sim {
    let lineup = Lineup {
        difficulty: Some(Difficulty::Medium),
        houses,
        ..Lineup::default()
    };
    let mut sim = Sim::with_lineup(small(), 7, lineup);
    sim.opponent = None;
    flatten(&mut sim);
    let (x, y) = sim.map.markets[0];
    sim.add_building(0, Kind::Storehouse, x + 6, y, 0, true);
    sim.add_building(0, Kind::Storehouse, x - 10, y, 0, true);
    sim
}

#[test]
fn r14_nobody_builds_on_a_market() {
    let mut sim = beside_a_market(Some(houses()));
    let (mx, my) = sim.map.markets[0];
    let size = Kind::House.data().size;
    // Every plot that touches the square, and the plots right beside it.
    for y in my - 4 - size..=my + 5 {
        for x in mx - 4 - size..=mx + 3 {
            let touches = x + size > mx - 3 && y + size > my - 3 && y <= my + 3;
            let expected = if touches { Reason::Blocked } else { Reason::Ok };
            let answer = sim.can_place(0, Kind::House.id(), x, y, 0);
            assert_eq!(answer, expected, "{x}, {y} at {mx}, {my}");
        }
    }
    let wall = |sim: &mut Sim, line: LineKind, from: (i32, i32), to: (i32, i32)| {
        let (from, to) = (pack_tile(from), pack_tile(to));
        sim.command(0, command::BUILD_LINE, line.id(), from, to, 0)
    };
    for line in [LineKind::Palisade, LineKind::Wall] {
        for (x, y) in [(mx - 3, my - 3), (mx, my), (mx + 3, my + 3)] {
            let answer = wall(&mut sim, line, (x, y), (x, y));
            assert_eq!(answer, Reason::Blocked, "{line:?}");
        }
        // Across it as well.
        let answer = wall(&mut sim, line, (mx - 6, my), (mx - 2, my));
        assert_eq!(answer, Reason::Blocked, "{line:?}");
    }
    assert!(sim.walls.is_empty());
    let answer = wall(&mut sim, LineKind::Way, (mx - 5, my), (mx + 5, my));
    assert_eq!(answer, Reason::Ok, "a way");
    let beside = [(mx - 4, my - 4), (mx - 4, my + 2)];
    let answer = wall(&mut sim, LineKind::Palisade, beside[0], beside[1]);
    assert_eq!(answer, Reason::Ok, "a palisade beside it");
    let plot = [Kind::House.id(), mx - 2, my + 4, 0];
    let [kind, x, y, turn] = plot;
    let answer = sim.command(0, command::BUILD, kind, x, y, turn);
    assert_eq!(answer, Reason::Ok, "a house beside it");
}

/// Old matches keep their rules.
#[test]
fn r14_without_houses_a_market_is_ground_like_any_other() {
    let mut sim = beside_a_market(None);
    let (x, y) = sim.map.markets[0];
    assert_eq!(sim.can_place(0, Kind::House.id(), x, y, 0), Reason::Ok);
    let (from, to) = (pack_tile((x - 3, y)), pack_tile((x - 1, y)));
    let line = LineKind::Palisade.id();
    let answer = sim.command(0, command::BUILD_LINE, line, from, to, 0);
    assert_eq!(answer, Reason::Ok);
}

/// Whether a building or a piece of a wall stands on one of the markets.
fn is_market_built_on(sim: &Sim) -> bool {
    let is_near = |(x, y): (i32, i32), size: i32| {
        let mut markets = sim.map.markets.iter();
        markets
            .any(|&(mx, my)| x + size > mx - 3 && x <= mx + 3 && y + size > my - 3 && y <= my + 3)
    };
    let side = sim.map.size;
    let mut buildings = sim.buildings.iter();
    let mut pieces = sim
        .walls
        .pieces
        .iter()
        .map(|piece| piece.tile.cast_signed());
    buildings.any(|building| is_near((building.x, building.y), building.kind.data().size))
        || pieces.any(|tile| is_near((tile % side, tile / side), 1))
}

/// Its gardens lie next to a store. With one at every market they would lie on the market too.
#[test]
fn r14_the_computer_builds_beside_a_market_but_not_on_it() {
    let next = AtomicU32::new(0);
    let beside = AtomicU32::new(0);
    std::thread::scope(|scope| {
        for _ in 0..4 {
            scope.spawn(|| {
                loop {
                    let number = next.fetch_add(1, Ordering::Relaxed);
                    let Some(&difficulty) = Difficulty::ALL.get(number as usize / 4) else {
                        break;
                    };
                    let mut sim = Sim::with_houses(small(), number, difficulty, houses());
                    for (x, y) in sim.map.markets.clone() {
                        sim.add_building(1, Kind::Storehouse, x + 5, y - 1, 0, true);
                    }
                    while sim.tick < 12 * MINUTE && sim.winner.is_none() {
                        sim.tick();
                        sim.events.clear();
                        if sim.tick % 100 == 0 {
                            assert!(!is_market_built_on(&sim), "{difficulty:?}, {number}");
                        }
                    }
                    let is_near = |x: i32, y: i32| {
                        let mut markets = sim.map.markets.iter();
                        markets.any(|&(mx, my)| (x - mx).abs().max((y - my).abs()) <= 12)
                    };
                    let stores = sim.map.markets.len();
                    let near = sim.buildings.iter().filter(|b| is_near(b.x, b.y)).count();
                    beside.fetch_add((near - stores) as u32, Ordering::Relaxed);
                }
            });
        }
    });
    assert!(beside.into_inner() > 0, "it never built near a market");
}
