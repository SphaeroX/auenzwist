//! The whole computer against a player who knows every step of research: it finds a way through all
//! of it and never stands still. `docs/research/Task_18-research.md`, section 7.

#[path = "common/research.rs"]
mod common;

use auenzwist_sim::data::{DECAY_FROM, Difficulty, GateMode, Kind, MINUTE, Order, Reason};
use auenzwist_sim::data::{SECOND, Troop, WallPart, command};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::{Land, Terrain};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::{Foe, Sim, pack_tile};
use common::grant;

const LEVELS: [Difficulty; 2] = [Difficulty::Medium, Difficulty::Hard];
/// Tiles between the castle and the wall around it.
const MARGIN: i32 = 4;
const CASTLE: i32 = 7;
/// So long an army before a castle may neither move nor hurt anything.
const STILL: i32 = MINUTE;

type Tile = (i32, i32);

/// Level grass. The player knows everything and has a full store, the computer only an army.
fn field(difficulty: Difficulty) -> Sim {
    let lineup = Lineup {
        difficulty: Some(difficulty),
        rival: None,
        houses: Houses::new(House::Quendelstein, House::Sturmhut),
    };
    let land = Land::new(Land::SMALL, 2).expect("possible land");
    let mut sim = Sim::with_research(land, 1_809_910, lineup);
    grant(&mut sim, 0, Advance::ALL);
    grant(&mut sim, 1, &[Advance::Smithcraft]);
    sim.trails.clear();
    sim.map.heights.fill(100);
    sim.map.terrain.fill(Terrain::Grass);
    // Any change of buildings makes the simulation work out the ground again.
    let id = sim.add_building(0, Kind::House, 1, 1, 0, true);
    sim.command(0, command::DEMOLISH, id, 0, 0, 0);
    sim.players[0].goods = [2000; 5];
    sim.players[1].goods = [0; 5];
    sim
}

fn middle_of(sim: &Sim, player: usize) -> Point {
    sim.castle(player).expect("castle").center()
}

fn ring(sim: &mut Sim, owner: usize, margin: i32, part: WallPart) {
    let (x, y) = sim.map.castles[owner];
    let (left, top, edge) = (x - margin, y - margin, CASTLE + 2 * margin);
    for row in top..top + edge {
        for column in left..left + edge {
            let is_rim = row == top || row == top + edge - 1;
            if is_rim || column == left || column == left + edge - 1 {
                sim.put_piece(owner, column, row, part);
            }
        }
    }
}

fn stand(sim: &mut Sim, owner: usize, kind: Troop, (x, y): Tile) -> i32 {
    sim.spawn_squad(owner, kind, Point::tile_center(x, y))
}

/// As many squads as it may have at most, at its castle, and a feud that begins at once.
fn army(sim: &mut Sim) {
    let (x, y) = sim.map.castles[1];
    for at in 0..6 {
        let kind = [Troop::FootKnight, Troop::Spearman, Troop::Archer][at as usize % 3];
        stand(sim, 1, kind, (x - 4 + 3 * at, y + 10));
    }
    sim.opponent.as_mut().expect("computer").feud = Some(sim.tick + 5);
}

/// Everything of the player that can be hurt.
fn strength(sim: &Sim) -> i64 {
    let men = sim.soldiers.iter().filter(|man| man.owner == 0);
    let men: i64 = men.map(|man| i64::from(man.hp)).sum();
    let walls = sim.walls.pieces.iter().filter(|piece| piece.owner == 0);
    let walls: i64 = walls.map(|piece| i64::from(piece.hp)).sum();
    let houses = sim.buildings.iter().filter(|b| b.owner == 0);
    men + walls + houses.map(|b| i64::from(b.hp)).sum::<i64>()
}

/// Squads of the computer that are far from home.
fn abroad(sim: &Sim) -> Vec<(i32, Point)> {
    let home = middle_of(sim, 1);
    let mut all: Vec<(i32, Point)> = sim
        .squads
        .iter()
        .filter(|squad| squad.owner == 1 && !squad.anchor.within(home, 20 * UNIT))
        .map(|squad| (squad.id, squad.anchor))
        .collect();
    all.sort_unstable_by_key(|&(id, _)| id);
    all
}

/// Plays until the castle falls. New squads come as long as there are few, so that it is the way
/// that counts and not the number. The player does what `act` says.
fn conquers(sim: &mut Sim, what: &str, act: impl Fn(&mut Sim)) {
    let (mut before, mut since) = ((strength(sim), abroad(sim)), sim.tick);
    while sim.winner.is_none() {
        sim.tick();
        sim.events.clear();
        act(sim);
        if sim.tick % MINUTE == 0 && sim.squads.iter().filter(|s| s.owner == 1).count() < 6 {
            let (x, y) = sim.map.castles[1];
            for at in 0..3 {
                stand(sim, 1, Troop::FootKnight, (x - 2 + 3 * at, y + 10));
            }
        }
        let now = (strength(sim), abroad(sim));
        let has_moved = now.1.len() != before.1.len() || { now.1.iter().zip(&before.1) }
            .any(|(a, b)| a.0 != b.0 || !a.1.within(b.1, 2 * UNIT));
        if now.0 < before.0 || has_moved || now.1.is_empty() {
            (before, since) = (now, sim.tick);
        }
        assert!(sim.tick - since < STILL, "{what}: stands still at {since}");
        assert!(sim.tick < DECAY_FROM, "{what}: never gets in");
    }
    assert_eq!(sim.winner, Some(1), "{what}");
}

fn piece_at(sim: &Sim, (x, y): Tile) -> i32 {
    let tile = (y * sim.map.size + x) as u32;
    let mut pieces = sim.walls.pieces.iter();
    pieces.find(|piece| piece.tile == tile).expect("a piece").id
}

#[test]
fn it_breaks_an_outwall_and_the_wall_behind_it() {
    for difficulty in LEVELS {
        let mut sim = field(difficulty);
        ring(&mut sim, 0, MARGIN, WallPart::Wall);
        ring(&mut sim, 0, MARGIN + 2, WallPart::Outwall);
        army(&mut sim);
        conquers(&mut sim, &format!("{difficulty:?}"), |_| {});
    }
}

#[test]
fn it_breaks_a_wall_with_hoardings_and_guards_on_it() {
    for difficulty in LEVELS {
        let mut sim = field(difficulty);
        ring(&mut sim, 0, MARGIN, WallPart::Wall);
        let (x, y) = sim.map.castles[0];
        for row in [y - MARGIN, y + CASTLE - 1 + MARGIN] {
            let first = piece_at(&sim, (x, row));
            for column in x..x + CASTLE {
                let id = piece_at(&sim, (column, row));
                let mut pieces = sim.walls.pieces.iter_mut();
                pieces.find(|piece| piece.id == id).expect("piece").line = first;
            }
            let done = sim.command(0, command::BUILD_HOARDING, first, 0, 0, 0);
            assert_eq!(done, Reason::Ok);
            let guard = stand(&mut sim, 0, Troop::Archer, (x + 3, y + CASTLE + 1));
            let to = Point::tile_center(x + 3, row);
            let done = sim.command(0, command::MOVE, guard, to.x, to.y, 0);
            assert_eq!(done, Reason::Ok);
        }
        army(&mut sim);
        conquers(&mut sim, &format!("{difficulty:?}"), |_| {});
    }
}

#[test]
fn it_goes_on_against_a_castle_with_a_garrison() {
    for difficulty in LEVELS {
        let mut sim = field(difficulty);
        ring(&mut sim, 0, MARGIN, WallPart::Wall);
        let (x, y) = sim.map.castles[0];
        let guard = stand(&mut sim, 0, Troop::Archer, (x + 3, y + CASTLE + 1));
        assert_eq!(
            sim.command(0, command::GARRISON, guard, 1, 0, 0),
            Reason::Ok
        );
        army(&mut sim);
        conquers(&mut sim, &format!("{difficulty:?}"), |_| {});
    }
}

/// Four pieces of wall halfway, with archers who live long on them.
#[test]
fn an_outwork_on_its_way_does_not_hold_it_up() {
    for difficulty in LEVELS {
        let mut sim = field(difficulty);
        let (own, foe) = (middle_of(&sim, 1), middle_of(&sim, 0));
        let (x, y) = own.towards(foe, own.dist(foe) / 2).tile();
        sim.map.markets.clear();
        let guard = stand(&mut sim, 0, Troop::Archer, (x, y));
        let place = pack_tile((x - 1, y + 2));
        let done = sim.command(0, command::BUILD_OUTWORK, guard, place, 0, 0);
        assert_eq!(done, Reason::Ok);
        for _ in 0..30 * SECOND {
            sim.tick();
        }
        assert!(sim.walls.pieces.iter().all(|piece| piece.is_up));
        let to = Point::tile_center(x, y + 2);
        sim.command(0, command::MOVE, guard, to.x, to.y, 0);
        army(&mut sim);
        conquers(&mut sim, &format!("{difficulty:?}"), |_| {});
    }
}

#[test]
fn it_wades_through_a_moat_and_breaks_the_wall_behind_it() {
    for difficulty in LEVELS {
        let mut sim = field(difficulty);
        ring(&mut sim, 0, MARGIN, WallPart::Wall);
        let (x, y) = sim.map.castles[0];
        let (low, high) = (-MARGIN - 1, CASTLE + MARGIN);
        let corners = [
            ((low, low), (high, low)),
            ((high, low + 1), (high, high)),
            ((high - 1, high), (low, high)),
            ((low, high - 1), (low, low + 1)),
        ];
        for (from, to) in corners {
            let ends = [from, to].map(|(dx, dy)| pack_tile((x + dx, y + dy)));
            let done = sim.command(0, command::BUILD_MOAT, ends[0], ends[1], 0, 0);
            assert_eq!(done, Reason::Ok);
        }
        army(&mut sim);
        conquers(&mut sim, &format!("{difficulty:?}"), |_| {});
    }
}

/// The player opens his gate whenever he may and drops it on whoever comes in.
#[test]
fn a_portcullis_that_falls_again_and_again_does_not_stop_it() {
    for difficulty in LEVELS {
        let mut sim = field(difficulty);
        ring(&mut sim, 0, MARGIN, WallPart::Wall);
        let (x, y) = sim.map.castles[0];
        let place = (x + 3, y + CASTLE - 1 + MARGIN);
        let old = piece_at(&sim, place);
        sim.walls.pieces.retain(|piece| piece.id != old);
        sim.put_piece(0, place.0, place.1, WallPart::Gate);
        let gate = piece_at(&sim, place);
        army(&mut sim);
        let under = Point::tile_center(place.0, place.1);
        let falls = std::cell::Cell::new(0);
        conquers(&mut sim, &format!("{difficulty:?}"), |sim| {
            let mut men = sim.soldiers.iter();
            let is_entered = men.any(|man| man.owner == 1 && man.pos.within(under, UNIT / 2));
            let all = &sim.research.as_ref().expect("research").strongholds;
            let is_resting = all.rests.iter().any(|rest| rest.piece == gate);
            if is_entered && !is_resting {
                let done = sim.command(0, command::DROP_GATE, gate, 0, 0, 0);
                falls.set(falls.get() + i32::from(done == Reason::Ok));
            } else if !is_entered && !is_resting && sim.tick % 50 == 0 {
                sim.command(0, command::SET_GATE, gate, GateMode::Open.id(), 0, 0);
            }
        });
        assert!(
            falls.get() > 0,
            "{difficulty:?}: nobody came in by the gate"
        );
    }
}

/// Everything at once, as somebody builds it who has the whole match for it.
#[test]
fn it_gets_through_all_of_it_together() {
    for difficulty in LEVELS {
        let mut sim = field(difficulty);
        ring(&mut sim, 0, MARGIN, WallPart::Wall);
        ring(&mut sim, 0, MARGIN + 2, WallPart::Outwall);
        let (x, y) = sim.map.castles[0];
        let guard = stand(&mut sim, 0, Troop::Archer, (x + 3, y + CASTLE + 1));
        assert_eq!(
            sim.command(0, command::GARRISON, guard, 1, 0, 0),
            Reason::Ok
        );
        let (low, high) = (-MARGIN - 3, CASTLE + MARGIN + 2);
        for (from, to) in [((low, high), (high, high)), ((low, low), (high, low))] {
            let ends = [from, to].map(|(dx, dy)| pack_tile((x + dx, y + dy)));
            let done = sim.command(0, command::BUILD_MOAT, ends[0], ends[1], 0, 0);
            assert_eq!(done, Reason::Ok);
        }
        // A camp beside the castle, with somebody who lives there.
        let camp = (x + CASTLE + 14, y + 2);
        sim.add_building(0, Kind::Camp, camp.0, camp.1, 0, true);
        stand(&mut sim, 0, Troop::Spearman, (camp.0 + 1, camp.1 + 4));
        army(&mut sim);
        conquers(&mut sim, &format!("{difficulty:?}"), |_| {});
    }
}

/// Two rams that the master armourer builds in half the time. Its people break them or drive
/// their crews away before both have a way in.
#[test]
fn its_people_meet_rams_before_their_own_fence() {
    for difficulty in LEVELS {
        let mut sim = field(difficulty);
        ring(&mut sim, 1, MARGIN, WallPart::Palisade);
        let pieces = sim.walls.pieces.len();
        let (x, y) = sim.map.castles[1];
        for dx in [0, 3, 6] {
            stand(&mut sim, 1, Troop::FootKnight, (x + dx, y + CASTLE + 1));
        }
        let mut crews = Vec::new();
        for dx in [0, 6] {
            let at = (x + dx, y + CASTLE + MARGIN + 6);
            let crew = stand(&mut sim, 0, Troop::Sapper, at);
            let goal = piece_at(&sim, (x + dx, y + CASTLE - 1 + MARGIN));
            let (kind, place) = (GearKind::Ram.id(), pack_tile(at));
            let done = sim.command(0, command::BUILD_GEAR, crew, kind, place, goal);
            assert_eq!(done, Reason::Ok);
            crews.push(crew);
        }
        let fence = middle_of(&sim, 1);
        let is_there = |sim: &Sim, crew: i32| {
            let squad = sim.squad(crew);
            squad.is_some_and(|squad| squad.anchor.within(fence, 20 * UNIT))
        };
        let start = sim.tick;
        while !sim.walls.craft.gear.is_empty() || crews.iter().any(|&crew| is_there(&sim, crew)) {
            sim.tick();
            sim.events.clear();
            assert!(sim.tick < start + 3 * MINUTE, "{difficulty:?}: still there");
        }
        assert!(sim.walls.pieces.len() + 4 > pieces, "the fence holds");
        assert!(sim.castle(1).is_some());
    }
}

// ---- Encirclement ----

/// Squads of the player on all four sides, so many on each, and the guard of the computer.
fn surrounded(difficulty: Difficulty, counts: [i32; 4]) -> (Sim, [Vec<i32>; 4]) {
    let mut sim = field(difficulty);
    let (x, y) = middle_of(&sim, 1).tile();
    let sides = [(0, -15), (15, 0), (0, 15), (-15, 0)];
    let mut at = 0;
    let squads = sides.map(|(dx, dy)| {
        let count = counts[at];
        at += 1;
        (0..count)
            .map(|nth| {
                // Beside each other along the side.
                let (ax, ay) = if dx == 0 { (4 * nth, 0) } else { (0, 4 * nth) };
                let id = stand(&mut sim, 0, Troop::Spearman, (x + dx + ax, y + dy + ay));
                sim.command(0, command::HOLD, id, 1, 0, 0);
                id
            })
            .collect::<Vec<i32>>()
    });
    for dx in [-3, 0, 3] {
        stand(&mut sim, 1, Troop::FootKnight, (x + dx, y + 6));
    }
    (sim, squads)
}

#[test]
fn whoever_is_encircled_falls_upon_the_weakest_side() {
    for difficulty in LEVELS {
        for weakest in 0..4 {
            let mut counts = [2; 4];
            counts[weakest] = 1;
            let (mut sim, squads) = surrounded(difficulty, counts);
            let what = format!("{difficulty:?}, side {weakest}");
            let start = sim.tick;
            while !sim.is_encircled(1) {
                sim.tick();
                assert!(sim.tick < start + 20 * SECOND, "{what}: never closed");
            }
            let closed = sim.tick;
            let goes_out = |sim: &Sim| {
                let mut own = sim.squads.iter().filter(|squad| squad.owner == 1);
                own.all(|squad| {
                    let goal = squad.goal;
                    let is_there = |&id: &i32| goal == Some(Foe::Squad(id));
                    squad.order == Order::Attack && squads[weakest].iter().any(is_there)
                })
            };
            while !goes_out(&sim) {
                sim.tick();
                assert!(sim.tick < closed + 15 * SECOND, "{what}: waits");
            }
            while sim.is_encircled(1) {
                sim.tick();
                assert!(sim.tick < closed + 90 * SECOND, "{what}: still closed");
            }
        }
    }
}
