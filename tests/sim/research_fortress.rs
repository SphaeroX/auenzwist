//! A match played by orders alone in which the art of fortification is studied and used: a row
//! of palisades with a gate, a moat before it and a portcullis that falls. A save in the middle
//! of it goes on the same, `prove` accepts it, and `tests/support/native-research.ts` plays the
//! same orders with `sim.wasm`.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::data::{
    Difficulty, GateMode, Kind, LineKind, MINUTE, Reason, SECOND, Spot, command,
};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::research::Advance;
use auenzwist_sim::strongholds::MOAT_LINE;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};
use builder::{Builder, STYLES};

const SEED: u32 = 1_809_300;
const LAST: i32 = 40 * MINUTE;
const OWN: House = House::Garbenau;
const FOE: House = House::Quendelstein;
/// Tiles from the gate to each end of the wall, and to the water.
const HALF: i32 = 4;
const GAP: i32 = 2;

type Tile = (i32, i32);

const ART: [Advance; 3] = [Advance::MasonsLodge, Advance::Portcullis, Advance::Moat];

fn lineup() -> Lineup {
    Lineup {
        difficulty: Some(Difficulty::Easy),
        houses: Houses::new(OWN, FOE),
        ..Lineup::default()
    }
}

fn land() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

fn order(sim: &mut Sim, kind: i32, [a, b, c]: [i32; 3]) -> Reason {
    sim.command(0, kind, a, b, c, 0)
}

fn has(sim: &Sim, kind: Kind, is_finished: bool) -> bool {
    let mut own = sim.buildings.iter().filter(|b| b.owner == 0);
    own.any(|b| b.kind == kind && (!is_finished || b.is_finished()))
}

fn ends((x, y): Tile) -> (i32, i32) {
    (pack_tile((x - HALF, y)), pack_tile((x + HALF, y)))
}

/// The middle of a free row near the castle, not above `top`, that has room for water below it.
fn place_of_wall(sim: &Sim, top: i32) -> Option<Tile> {
    let is_free = |at: Tile| {
        let (from, to) = ends(at);
        let plan = sim.plan_line(0, LineKind::Palisade.id(), from, to);
        plan.reason == Reason::Ok
            && !plan.locks_in
            && plan.tiles.iter().all(|(_, spot)| *spot == Spot::New)
            // No way that would stay dry.
            && sim.trails.iter().flatten().all(|&tile| {
                plan.tiles.iter().all(|(other, _)| *other != tile)
            })
    };
    let (cx, cy) = sim.map.castles[0];
    let mut places: Vec<Tile> = (top..=cy + 16)
        .flat_map(|y| (cx - 14..=cx + 16).map(move |x| (x, y)))
        .collect();
    places.sort_by_key(|&(x, y)| ((x - cx).pow(2) + (y - cy).pow(2), y, x));
    let mut places = places.into_iter();
    places.find(|&(x, y)| (0..=GAP).all(|down| is_free((x, y + down))))
}

/// The gate or its site.
fn gate(sim: &Sim) -> Option<(i32, Tile, bool)> {
    let mut own = sim.walls.pieces.iter().filter(|piece| piece.owner == 0);
    let size = sim.map.size;
    own.find(|p| p.part.is_gate() || p.becomes.is_some())
        .map(|p| {
            let tile = p.tile.cast_signed();
            (p.id, (tile % size, tile / size), p.part.is_gate())
        })
}

fn fortify(sim: &mut Sim) {
    if sim.is_truce() {
        order(sim, command::ANSWER_FEUD, [0; 3]);
    }
    if sim.tick % (4 * SECOND) != 0 {
        return;
    }
    if has(sim, Kind::Barracks, true)
        && !has(sim, Kind::Scriptorium, false)
        && let Some((x, y)) = sim.find_place(0, Kind::Scriptorium)
    {
        order(sim, command::BUILD, [Kind::Scriptorium.id(), x, y]);
    }
    for advance in ART {
        order(sim, command::RESEARCH, [advance.id(), 0, 0]);
    }
    if !sim.has(0, Advance::Moat) {
        return;
    }
    if sim.walls.pieces.iter().all(|piece| piece.owner != 0) {
        if let Some(place) = place_of_wall(sim, sim.map.castles[0].1 - 14) {
            let (from, to) = ends(place);
            order(
                sim,
                command::BUILD_LINE,
                [LineKind::Palisade.id(), from, to],
            );
        }
        return;
    }
    let Some((id, (x, y), is_ready)) = gate(sim) else {
        let own: Vec<_> = sim.walls.pieces.iter().filter(|p| p.owner == 0).collect();
        if own.iter().all(|piece| piece.is_up) {
            let middle = own[own.len() / 2].tile.cast_signed();
            let size = sim.map.size;
            let place = pack_tile((middle % size, middle / size));
            order(sim, command::BUILD_GATE, [place, 0, 0]);
        }
        return;
    };
    if !is_ready {
        return;
    }
    let (from, to) = ends((x, y + GAP));
    order(sim, command::BUILD_MOAT, [from, to, 0]);
    if order(sim, command::DROP_GATE, [id, 0, 0]) != Reason::Ok {
        order(sim, command::SET_GATE, [id, GateMode::Open.id(), 0]);
    }
}

/// The portcullis rests, and the water has not come in yet.
fn is_in_the_middle(sim: &Sim) -> bool {
    let words = sim.stronghold_words();
    let rests = words[4] == 1 && words[6] > 0;
    let research = sim.research.as_ref().expect("research");
    let mut moats = research.strongholds.moats.iter();
    rests && moats.any(|moat| sim.tick - moat.begun < moat.build_ticks() / 2)
}

fn step(sim: &mut Sim) {
    fortify(sim);
    let player = Builder {
        knights: false,
        refills: true,
        peace: true,
        style: STYLES[2],
    };
    player.think(sim);
    sim.tick();
    sim.events.clear();
}

struct Played {
    sim: Sim,
    half: Vec<i32>,
    saved_at: i32,
    sums: Vec<Vec<i32>>,
}

/// From a new match until three minutes after the save.
fn play() -> Played {
    let mut sim = Sim::with_research(land(), SEED, lineup());
    let (mut half, mut saved_at, mut sums) = (Vec::new(), LAST, Vec::new());
    while sim.tick < saved_at + 3 * MINUTE && sim.winner.is_none() {
        if half.is_empty() && is_in_the_middle(&sim) {
            (half, saved_at) = (sim.save(), sim.tick);
        }
        assert!(!half.is_empty() || sim.tick < LAST, "never in the middle");
        step(&mut sim);
        if sim.tick % 100 == 0 {
            let mut sum = sim.checksums().words().to_vec();
            sum.extend(sim.research_words());
            sums.push(sum);
        }
    }
    Played {
        sim,
        half,
        saved_at,
        sums,
    }
}

#[test]
fn a_match_of_fortification_goes_on_the_same_from_the_middle() {
    let Played { sim, half, .. } = play();
    let loaded = Sim::load(&half).expect("sound save");
    assert!(is_in_the_middle(&loaded));
    let proved = Sim::prove(&half).expect("an honest save");
    for mut other in [loaded, proved] {
        assert_eq!(other.save(), half);
        while other.tick < sim.tick {
            step(&mut other);
        }
        assert_eq!(other.checksums(), sim.checksums());
        assert_eq!(other.save(), sim.save());
    }
    let words = sim.stronghold_words();
    assert!(words.len() > 10, "the moat is there: {words:?}");
    let played = Sim::replay_with_research(land(), SEED, lineup(), sim.log(), sim.tick);
    assert_eq!(played.save(), sim.save());
}

/// `cargo test --test research_fortress -- --ignored --nocapture`
#[test]
#[ignore = "prints a whole match"]
fn print_matches() {
    let Played {
        sim,
        half,
        saved_at,
        mut sums,
    } = play();
    let last = sim.tick;
    if last % 100 != 0 {
        let mut sum = sim.checksums().words().to_vec();
        sum.extend(sim.research_words());
        sums.push(sum);
    }
    let commands: Vec<[i32; 7]> = sim
        .log()
        .iter()
        .filter(|command| command.tick <= last)
        .map(|command| {
            let [a, b, c, d] = command.operands;
            [command.tick, command.player, command.kind, a, b, c, d]
        })
        .collect();
    let start = [
        SEED as i32,
        Difficulty::Easy as i32,
        Land::SMALL,
        2,
        OWN.id(),
        FOE.id(),
    ];
    println!(
        "fortress [{{\"start\":{start:?},\"commands\":{commands:?},\"savedAt\":{saved_at},\"last\":{last},\"half\":{half:?},\"sums\":{sums:?}}}]"
    );
}

/// A stone wall with an open gate near the castle, one piece of it damaged.
fn scene() -> (Sim, Tile) {
    let people = Lineup {
        difficulty: None,
        ..lineup()
    };
    let mut sim = Sim::with_research(land(), SEED, people);
    let research = sim.research.as_mut().expect("research");
    for advance in ART {
        research.houses[0].learn(advance);
    }
    for player in &mut sim.players {
        player.goods = [900; 5];
        player.residents = 80;
    }
    // Before the castle, or its towers would hide the water.
    let below = sim.map.castles[0].1 + Kind::Castle.data().size + 2;
    let (x, y) = place_of_wall(&sim, below).expect("a place");
    for column in x - HALF..=x + HALF {
        sim.put_piece(0, column, y, WallPart::Wall);
    }
    let id = sim.put_piece(0, x, y, WallPart::Gate);
    order(&mut sim, command::SET_GATE, [id, GateMode::Open.id(), 0]);
    let hurt = sim.walls.pieces.iter_mut().find(|piece| piece.id != id);
    hurt.expect("a wall").hp = 2160;
    (sim, (x, y))
}

#[test]
fn the_scene_of_the_page_is_sound() {
    let (sim, (x, y)) = scene();
    let mut sim = Sim::load(&sim.save()).expect("sound save");
    let (id, ..) = gate(&sim).expect("a gate");
    let (from, to) = ends((x, y + GAP));
    let plan = sim.plan_line(0, MOAT_LINE, from, to);
    assert_eq!((plan.reason, plan.cost[0]), (Reason::Ok, 8 * HALF));
    assert_eq!(order(&mut sim, command::DROP_GATE, [id, 0, 0]), Reason::Ok);
}

/// `cargo test --test research_fortress -- --ignored --nocapture`
#[test]
#[ignore = "prints a save"]
fn print_scenes() {
    let (sim, (x, y)) = scene();
    println!(
        "forts [{{\"save\":{:?},\"gate\":[{x},{y}],\"half\":{HALF},\"gap\":{GAP},\"size\":{}}}]",
        sim.save(),
        sim.map.size
    );
}
