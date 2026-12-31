//! Matches played by orders alone in which the way of trade is studied and used: market order,
//! staple and exchange. Saves in the middle of it go on the same, `prove` accepts them, and
//! `tests/support/native-research.ts` plays the same orders with `sim.wasm`.

#[path = "common/builder.rs"]
mod builder;

use auenzwist_sim::data::{
    COINS, Difficulty, Kind, LineKind, MINUTE, Reason, SECOND, Ware, command,
};
use auenzwist_sim::houses::{House, Houses, Lineup};
use auenzwist_sim::map::Land;
use auenzwist_sim::research::Advance;
use auenzwist_sim::{Sim, pack_tile};
use builder::{Builder, STYLES};

const SEED: u32 = 1_809_100;
const LAST: i32 = 40 * MINUTE;
const WAY: [Advance; 4] = [
    Advance::MarketOrder,
    Advance::Staple,
    Advance::TollRight,
    Advance::Exchange,
];

type Case = (House, House, Difficulty);
const CASE: Case = (House::Garbenau, House::Quendelstein, Difficulty::Easy);

fn lineup() -> Lineup {
    let (own, foe, difficulty) = CASE;
    Lineup {
        difficulty: Some(difficulty),
        houses: Some(Houses::new(own, foe).expect("two houses")),
        ..Lineup::default()
    }
}

fn land() -> Land {
    Land::new(Land::SMALL, 2).expect("possible land")
}

fn first(sim: &Sim, kind: Kind) -> Option<i32> {
    let mut own = sim.buildings.iter().filter(|b| b.owner == 0);
    own.find(|b| b.kind == kind && b.is_finished())
        .map(|b| b.id)
}

/// Every four seconds something of the way of trade, between two thoughts of the builder.
fn trade(sim: &mut Sim) {
    let knows = |sim: &Sim, advance| sim.has(0, advance);
    let order = |sim: &mut Sim, kind, [a, b, c, d]: [i32; 4]| sim.command(0, kind, a, b, c, d);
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
    for advance in WAY {
        order(sim, command::RESEARCH, [advance.id(), 0, 0, 0]);
    }
    if knows(sim, Advance::MarketOrder) && sim.tick % MINUTE == 2 * SECOND {
        // Changes its mind now and then.
        let rest = 90 + sim.tick / MINUTE % 3 * 10;
        order(sim, command::PRESET, [Ware::Wood.id(), 2, -4, rest]);
        order(sim, command::PRESET, [Ware::Stone.id(), 2, -2, 90]);
        order(sim, command::PRESET, [Ware::Flax.id(), 1, 1, 20]);
    }
    if knows(sim, Advance::Staple)
        && let Some(landing) = first(sim, Kind::Landing)
        && sim.tick % (4 * MINUTE) == 2 * SECOND
    {
        let is_even = sim.tick / (4 * MINUTE) % 2 == 0;
        let second = if is_even { Ware::Wood } else { Ware::Stone };
        order(sim, command::STAPLE, [landing, second.id(), 60, 0]);
    }
    if knows(sim, Advance::Exchange) {
        order(sim, command::EXCHANGE, [1, 0, 0, 0]);
        let (left, top) = sim.map.castles[0];
        let line = |row: i32| (pack_tile((left - 3, row)), pack_tile((left + 8, row)));
        let wall = LineKind::Wall.id();
        let mut rows = (top + 8..top + 24).map(line);
        if let Some((from, to)) =
            rows.find(|&(from, to)| sim.plan_line(0, wall, from, to).reason == Reason::Ok)
        {
            order(sim, command::BUILD_LINE, [wall, from, to, 0]);
        }
        if sim.tick % MINUTE == 6 * SECOND
            && let Some(piece) = sim.walls.pieces.iter().find(|p| p.owner == 0 && !p.is_up)
        {
            order(sim, command::DEMOLISH, [piece.id, 0, 0, 0]);
        }
    }
}

struct Played {
    sim: Sim,
    /// In the middle of everything: presets, a filled pile and a wall paid with coins.
    half: Vec<i32>,
    saved_at: i32,
    sums: Vec<Vec<i32>>,
}

fn is_in_the_middle(sim: &Sim) -> bool {
    let rights = &sim.research.as_ref().expect("research").trade;
    let is_filled = |piles: [i32; 2]| piles.iter().all(|pile| *pile > 0);
    rights.presets[0].iter().any(Option::is_some)
        && rights.staples.iter().any(|staple| is_filled(staple.piles))
        && rights.shares.iter().any(|share| share.stone > 0)
}

fn step(sim: &mut Sim) {
    let player = Builder {
        knights: false,
        refills: false,
        peace: true,
        style: STYLES[3],
    };
    player.think(sim);
    trade(sim);
    sim.tick();
    sim.events.clear();
}

/// From a new match until three minutes after the save.
fn play() -> Played {
    let mut sim = Sim::with_research(land(), SEED, lineup());
    let (mut half, mut saved_at, mut sums) = (Vec::new(), LAST, Vec::new());
    while sim.tick < saved_at + 3 * MINUTE && sim.winner.is_none() {
        if half.is_empty() && is_in_the_middle(&sim) {
            (half, saved_at) = (sim.save(), sim.tick);
        }
        assert!(
            !half.is_empty() || sim.tick < LAST,
            "never in the middle of it"
        );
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
fn a_match_of_trade_goes_on_the_same_from_the_middle_of_everything() {
    let Played { sim, half, .. } = play();
    assert!(!half.is_empty());
    let stores = &sim.trade.stores[0];
    assert!(stores.shipped.iter().filter(|sent| **sent > 0).count() >= 2);
    let answers = sim.players[0].goods[COINS];
    assert!(answers >= 0);
    let loaded = Sim::load(&half).expect("sound save");
    let proved = Sim::prove(&half).expect("an honest save");
    for mut other in [loaded, proved] {
        assert_eq!(other.save(), half);
        while other.tick < sim.tick {
            step(&mut other);
        }
        assert_eq!(other.checksums(), sim.checksums());
        assert_eq!(other.save(), sim.save());
    }
    let played = Sim::replay_with_research(land(), SEED, lineup(), sim.log(), sim.tick);
    assert_eq!(played.save(), sim.save());
}

#[test]
fn what_nobody_ordered_does_not_pass_the_replay() {
    let Played { half, .. } = play();
    let honest = Sim::load(&half).expect("sound save");
    type Change = fn(&mut Sim);
    let changes: [(&str, Change); 3] = [
        ("coins of a share", |sim| {
            let rights = &mut sim.research.as_mut().expect("research").trade;
            rights.shares.pop();
        }),
        ("rest of a preset", |sim| {
            let rights = &mut sim.research.as_mut().expect("research").trade;
            let preset = rights.presets[0].iter_mut().flatten().next();
            preset.expect("preset").stock += 1;
        }),
        ("pieces on the pile", |sim| {
            let rights = &mut sim.research.as_mut().expect("research").trade;
            rights.staples[0].piles[0] -= 1;
        }),
    ];
    for (what, change) in changes {
        let mut sim = Sim::load(&half).expect("sound save");
        change(&mut sim);
        let forged = sim.save();
        assert_ne!(forged, honest.save(), "{what}");
        assert!(Sim::load(&forged).is_ok(), "{what}: sound in itself");
        assert!(Sim::prove(&forged).is_err(), "{what}");
    }
}

/// `cargo test --test research_trade -- --ignored --nocapture`
#[test]
#[ignore = "prints a match"]
fn print_matches() {
    let Played {
        sim,
        half,
        saved_at,
        sums,
    } = play();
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
    let (own, foe, difficulty) = CASE;
    let start = [
        SEED as i32,
        difficulty as i32,
        Land::SMALL,
        2,
        own.id(),
        foe.id(),
    ];
    // Tiles of the middle, for a page that looks there.
    let place = |kind: Kind| {
        let found = sim
            .buildings
            .iter()
            .find(|b| b.owner == 0 && b.kind == kind);
        let building = found.expect("building");
        let half = (kind.data().size - 1) / 2;
        [building.x + half, building.y + half]
    };
    let (market, landing, size) = (place(Kind::Market), place(Kind::Landing), sim.map.size);
    println!(
        "trade [{{\"market\":{market:?},\"landing\":{landing:?},\"size\":{size},\"start\":{start:?},\"commands\":{commands:?},\"savedAt\":{saved_at},\"last\":{last},\"half\":{half:?},\"sums\":{sums:?}}}]"
    );
}

/// Layout: `TRADE_RIGHTS` in `src/sim/protocol.ts`.
#[test]
fn the_display_learns_what_the_player_ordered() {
    let plain = Sim::with_lineup(land(), SEED, lineup());
    assert_eq!(plain.trade_rights_words(), []);
    let fresh = Sim::with_research(land(), SEED, lineup()).trade_rights_words();
    let mut expected = vec![0; 42];
    expected[1..4].copy_from_slice(&[1120, 1820, 60]);
    assert_eq!(fresh, expected);

    let Played { half, .. } = play();
    let sim = Sim::load(&half).expect("sound save");
    let words = sim.trade_rights_words();
    let rights = &sim.research.as_ref().expect("research").trade;
    assert_eq!(words[..4], [1, 1120, 1820, 60]);
    let stone = 4 + 3 * Ware::Stone as usize;
    assert_eq!(words[stone..stone + 3], [2, -2, 90]);
    let flax = 4 + 3 * Ware::Flax as usize;
    assert_eq!(words[flax..flax + 3], [1, 1, 20]);
    let staple = rights.staples[0];
    let second = staple.second.expect("second ware").id();
    let [first_pile, second_pile] = staple.piles;
    let expected = [1, staple.landing, second, 60, first_pile, second_pile];
    assert_eq!(words[40..46], expected);
    assert_eq!(words[46] as usize, rights.shares.len());
    assert_eq!(words.len(), 47 + 4 * rights.shares.len());
    let share = rights.shares[0];
    assert_eq!(
        words[47..51],
        [share.id, share.wood, share.stone, share.coins]
    );
}

#[test]
fn the_exchange_answers_like_its_preview() {
    let Played { half, .. } = play();
    let mut sim = Sim::load(&half).expect("sound save");
    let (x, y) = sim.find_place(0, Kind::House).expect("place");
    sim.players[0].goods[0] = 3;
    for coins in 20..30 {
        sim.players[0].goods[COINS] = coins;
        let plan = sim.can_place(0, Kind::House.id(), x, y, 0);
        // 22 pieces of wood at 1.12.
        let expected = if coins < 25 {
            Reason::NotEnoughGoods
        } else {
            Reason::Ok
        };
        assert_eq!(plan, expected, "{coins}");
    }
}
