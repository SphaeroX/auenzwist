//! Coins that stood for missing goods are shown under the piece that the player can choose, so the
//! question before tearing down names what really comes back. `Sim::trade_rights_words`.

#[path = "common/field_with_research.rs"]
mod common;
#[path = "common/stronghold.rs"]
#[allow(unused_imports, reason = "not every helper is needed here")]
mod stronghold;

use auenzwist_sim::data::{COINS, Goods, Reason, SECOND, STONE, Troop, WOOD, command};
use auenzwist_sim::research::Advance;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};
use common::{at, grant, grass, run};
use stronghold::{Tile, field};

const ART: [Advance; 9] = [
    Advance::MasonsLodge,
    Advance::Portcullis,
    Advance::Moat,
    Advance::Hoardings,
    Advance::Outwork,
    Advance::MarketOrder,
    Advance::Staple,
    Advance::TollRight,
    Advance::Exchange,
];

/// Id, wood, stone and coins, as the display gets them.
fn shown(sim: &Sim) -> Vec<[i32; 4]> {
    let words = sim.trade_rights_words();
    let staples = 4 + 3 * 12;
    let at = staples + 1 + 5 * words[staples] as usize;
    let (list, rest) = words[at + 1..].as_chunks::<4>();
    assert_eq!((words[at] as usize, 0), (list.len(), rest.len()));
    list.to_vec()
}

/// What comes back, by the rule of `withShares` in `src/ui/trade-rights.ts`.
fn told(sim: &Sim, mut back: Goods, pieces: &[i32]) -> Goods {
    for [id, wood, stone, coins] in shown(sim) {
        if pieces.contains(&id) {
            back[WOOD] -= wood;
            back[STONE] -= stone;
            back[COINS] += coins;
        }
    }
    back
}

fn torn(sim: &mut Sim, piece: i32) -> Goods {
    let before = sim.players[0].goods;
    let done = sim.command(0, command::DEMOLISH, piece, 0, 0, 0);
    assert_eq!(done, Reason::Ok);
    std::array::from_fn(|good| sim.players[0].goods[good] - before[good])
}

fn ids(sim: &Sim) -> Vec<i32> {
    sim.walls.pieces.iter().map(|piece| piece.id).collect()
}

/// An outwork that was just begun, 70 stone and 20 wood of it paid with coins.
fn outwork() -> (Sim, i32, Tile) {
    let mut sim = grass(3);
    grant(&mut sim, 0, &ART);
    sim.command(0, command::EXCHANGE, 1, 0, 0, 0);
    sim.players[0].goods = [10, 50, 0, 0, 900];
    let [own, foe] = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let (x, y) = own.towards(foe, own.dist(foe) / 2).tile();
    sim.map.markets.clear();
    let squad = sim.spawn_squad(0, Troop::Archer, at(x, y));
    let tile = (x - 1, y + 2);
    let order = sim.command(0, command::BUILD_OUTWORK, squad, pack_tile(tile), 0, 0);
    assert_eq!(order, Reason::Ok);
    (sim, squad, tile)
}

#[test]
fn an_outwork_names_the_coins_that_come_back() {
    let (mut sim, ..) = outwork();
    let pieces = ids(&sim);
    let told = told(&sim, [30, 120, 0, 0, 0], &pieces);
    assert_eq!(told[..2], [10, 50]);
    assert!(told[COINS] > 0);
    assert_eq!(torn(&mut sim, pieces[1]), told);
    assert_eq!(sim.players[0].goods, [10, 50, 0, 0, 900]);
}

/// Three pieces stand, somebody is in the place of the fourth. Only that one gives coins back.
#[test]
fn an_outwork_with_an_open_piece_names_only_its_part() {
    let (mut sim, squad, (x, y)) = outwork();
    let man = sim.soldiers.iter().position(|man| man.squad == squad);
    let man = man.expect("a man");
    for _ in 0..25 * SECOND {
        sim.soldiers[man].pos = at(x, y);
        sim.tick();
    }
    let open = sim.walls.pieces.iter().filter(|piece| !piece.is_up).count();
    assert_eq!((open, sim.walls.pieces.len()), (1, 4));
    // 7 and 30 for the open piece, 11 and 45 for the others, as `wallRefund` counts.
    let pieces = ids(&sim);
    let told = told(&sim, [7 + 11, 30 + 45, 0, 0, 0], &pieces);
    assert!(told[COINS] > 0);
    assert_eq!(torn(&mut sim, pieces[0]), told);
}

/// A tower that is being set has a share under the same piece. Both are told together.
#[test]
fn hoardings_name_their_coins_with_those_of_their_piece() {
    let mut sim = field(&ART);
    for x in 60..63 {
        sim.put_piece(0, x, 50, WallPart::Wall);
    }
    let pieces = ids(&sim);
    for piece in &mut sim.walls.pieces {
        piece.line = pieces[0];
    }
    sim.command(0, command::EXCHANGE, 1, 0, 0, 0);
    sim.players[0].goods = [14, 20, 0, 0, 900];
    let order = sim.command(0, command::BUILD_HOARDING, pieces[0], 0, 0, 0);
    assert_eq!(order, Reason::Ok);
    let tower = sim.command(0, command::BUILD_TOWER, pack_tile((61, 50)), 0, 0, 0);
    assert_eq!(tower, Reason::Ok);
    assert!(shown(&sim).iter().all(|one| pieces.contains(&one[0])));
    let mut once: Vec<i32> = shown(&sim).iter().map(|one| one[0]).collect();
    once.dedup();
    assert_eq!(once.len(), shown(&sim).len(), "one entry for each piece");

    let wall = WallPart::Wall.data().cost[STONE];
    let tower = WallPart::Tower.data().cost;
    let back = std::array::from_fn(|good| {
        tower[good] + [30, 0, 0, 0, 0][good] + [0, 3 * wall / 2, 0, 0, 0][good]
    });
    let told = told(&sim, back, &pieces);
    assert!(told[COINS] > 0);
    assert_eq!(torn(&mut sim, pieces[0]), told);
}

/// Once they stand they give goods back, as everything that is finished.
#[test]
fn what_stands_names_no_coins() {
    let (mut sim, ..) = outwork();
    run(&mut sim, 25 * SECOND + 1);
    assert!(sim.walls.pieces.iter().all(|piece| piece.is_up));
    assert_eq!(shown(&sim), Vec::<[i32; 4]>::new());
    let pieces = ids(&sim);
    assert_eq!(torn(&mut sim, pieces[0])[COINS], 0);
}
