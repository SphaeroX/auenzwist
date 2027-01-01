//! Six advances that the computer never studies, each in a scene with and without it: 24 draws that
//! differ in chance, place and the size of the army. What the ways win against one another
//! (`research_ways.rs`) says nothing about them. `docs/research/Task_18-research.md`, section 11.

#[path = "common/field_with_research.rs"]
mod common;
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::data::{DECAY_FROM, Formation, MINUTE, Order, Reason, SECOND, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::research::Advance;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use auenzwist_sim::{Sim, pack_tile};
use common::{at, grant, grass};
use walls::{Tile, order, piece_at, run, send};

const TIMES: u32 = 24;
/// From the middle of the castle to its wall.
const RADIUS: i32 = 9;
/// Rows before the wall from which archers reach it.
const BOWSHOT: i32 = 6;
const LIMIT: i32 = 15 * MINUTE;
/// With fewer men an army has lost.
const REMNANT: usize = 6;

/// How one draw ended: whether whoever has the advance reached what he wanted, and when.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct End {
    success: bool,
    ticks: i32,
}

/// Successes of 24 for each size, without and with the advance.
type Curve = Vec<[usize; 2]>;

fn compare(name: &str, sizes: std::ops::RangeInclusive<u32>, play: Scene) -> Curve {
    let curve = sizes.map(|size| {
        let ends = [false, true].map(|has| {
            let games = |from: u32| {
                let seeds = (from..TIMES).step_by(4);
                move || seeds.map(|seed| play(seed, size, has)).collect::<Vec<_>>()
            };
            std::thread::scope(|scope| {
                let threads = [0, 1, 2, 3].map(|from| scope.spawn(games(from)));
                let ends = threads.into_iter().map(|one| one.join().expect("a scene"));
                ends.flatten().collect::<Vec<End>>()
            })
        });
        let good = |ends: &[End]| ends.iter().filter(|end| end.success).count();
        let median = |ends: &[End]| {
            let mut seconds: Vec<i32> = ends.iter().map(|end| end.ticks / SECOND).collect();
            seconds.sort_unstable();
            seconds[seconds.len() / 2]
        };
        let [without, with] = &ends;
        println!(
            "{name} {size}: {} -> {} of {TIMES}, median {} -> {} s",
            good(without),
            good(with),
            median(without),
            median(with)
        );
        [good(without), good(with)]
    });
    curve.collect()
}

type Scene = fn(u32, u32, bool) -> End;

fn learn(sim: &mut Sim, player: usize, way: &[Advance], last: Advance, has: bool) {
    grant(sim, player, way);
    if has {
        grant(sim, player, &[last]);
    }
}

fn left(sim: &Sim, owner: usize) -> usize {
    sim.soldiers.iter().filter(|man| man.owner == owner).count()
}

fn nearest(sim: &Sim, owner: usize, from: Point) -> Option<i32> {
    let foes = sim.squads.iter().filter(|squad| squad.owner == owner);
    foes.min_by_key(|squad| (squad.anchor.dist2(from), squad.id))
        .map(|squad| squad.id)
}

/// A castle in a ring of stone with one gate, and the row of the wall that will be attacked.
struct Castle {
    sim: Sim,
    middle: Tile,
    side: i32,
    front: i32,
}

fn castle(seed: u32) -> Castle {
    let mut sim = grass(3);
    sim.map.markets.clear();
    for player in &mut sim.players {
        player.goods = [2000; 5];
    }
    siege::shuffle(&mut sim, seed);
    let middle = sim.castle(0).expect("castle").center().tile();
    let side = if middle.1 < sim.map.size / 2 { 1 } else { -1 };
    walls::ring(&mut sim, 0, middle, RADIUS, WallPart::Wall);
    let front = middle.1 + side * RADIUS;
    sim.put_piece(0, middle.0, middle.1 - side * RADIUS, WallPart::Gate);
    Castle {
        sim,
        middle,
        side,
        front,
    }
}

impl Castle {
    /// Archers on the front wall, the others behind it.
    fn man(&mut self, archers: i32, others: &[Troop]) -> Vec<i32> {
        let (x, y) = (self.middle.0, self.middle.1 + self.side * 6);
        let places = [x + 2, x - 3, x + 6, x - 7];
        for &column in &places[..archers as usize] {
            let id = self.sim.spawn_squad(0, Troop::Archer, at(column, y));
            assert_eq!(send(&mut self.sim, 0, id, (column, self.front)), Reason::Ok);
            siege::stones(&mut self.sim, 0, id, true);
        }
        let below = others.iter().enumerate();
        let sim = &mut self.sim;
        below
            .map(|(turn, &kind)| sim.spawn_squad(0, kind, at(x - 5 + 4 * turn as i32, y)))
            .collect()
    }

    fn army(&mut self, kinds: &[Troop], seed: u32) -> Vec<(i32, Troop)> {
        let shift = (seed % 5) as i32 - 2;
        let squads = kinds.iter().enumerate().map(|(turn, &kind)| {
            let turn = turn as i32;
            let (column, row) = (turn % 5 * 3 - 6, turn / 5 * 3);
            let y = self.front + self.side * (22 + row);
            let id = self
                .sim
                .spawn_squad(1, kind, at(self.middle.0 + shift + column, y));
            (id, kind)
        });
        squads.collect()
    }

    /// Archers shoot at whoever is near, everybody else wants the castle.
    fn storm(&mut self, army: &[(i32, Troop)], busy: &[i32]) {
        let sim = &mut self.sim;
        let goal = sim.castle(0).map(|castle| castle.id);
        for &(id, kind) in army {
            let Some(squad) = sim.squad(id).filter(|squad| !squad.flees) else {
                continue;
            };
            if busy.contains(&id) || !matches!(squad.order, Order::Idle) {
                continue;
            }
            let (anchor, row) = (squad.anchor, self.front + self.side * BOWSHOT);
            let is_far = (anchor.tile().1 - self.front) * self.side > BOWSHOT + 1;
            if kind == Troop::Archer && is_far {
                // No way leads to men behind two walls, but the arrows do.
                send(sim, 1, id, (anchor.tile().0, row));
            } else if kind == Troop::Archer
                && let Some(foe) = nearest(sim, 0, anchor)
            {
                order(sim, 1, command::ATTACK_SQUAD, [id, foe, 0]);
            } else if let Some(goal) = goal {
                order(sim, 1, command::ATTACK_BUILDING, [id, goal, 0]);
            }
        }
    }

    /// Whoever waits behind the wall falls upon intruders.
    fn defend(&mut self, guards: &[i32]) {
        let sim = &mut self.sim;
        let home = at(self.middle.0, self.middle.1);
        let intruder = nearest(sim, 1, home).filter(|&foe| {
            let squad = sim.squad(foe).expect("squad");
            squad.anchor.within(home, (RADIUS - 1) * UNIT)
        });
        for &id in guards {
            let is_idle = siege::is_idle(sim, id);
            if let Some(foe) = intruder.filter(|_| is_idle) {
                order(sim, 0, command::ATTACK_SQUAD, [id, foe, 0]);
            }
        }
    }

    /// Who is beaten, if anybody: the side with the castle or the other one.
    fn loser(&self) -> Option<usize> {
        if self.sim.winner == Some(1) || (left(&self.sim, 0) == 0 && left(&self.sim, 1) >= REMNANT)
        {
            Some(0)
        } else {
            (left(&self.sim, 1) < REMNANT).then_some(1)
        }
    }
}

/// So many squads: archers, spears and swords in turn.
fn host(size: u32) -> Vec<Troop> {
    let kinds = [
        Troop::Spearman,
        Troop::Archer,
        Troop::FootKnight,
        Troop::Archer,
    ];
    kinds.into_iter().cycle().take(size as usize).collect()
}

const WALLS: [Advance; 4] = [
    Advance::MasonsLodge,
    Advance::Portcullis,
    Advance::Moat,
    Advance::Hoardings,
];

/// F3b: an army without gear runs against a wall, before which stands a low one or none.
fn outwall(seed: u32, size: u32, has: bool) -> End {
    let mut place = castle(seed);
    learn(&mut place.sim, 0, &WALLS[..2], Advance::Outwall, has);
    if has {
        let reach = RADIUS + 2;
        walls::ring(&mut place.sim, 0, place.middle, reach, WallPart::Outwall);
    }
    let guards = place.man(2, &[Troop::Spearman]);
    run(&mut place.sim, 15 * SECOND);
    let army = place.army(&host(size), seed);
    siege_ends(place, &guards, |place, _| place.storm(&army, &[]))
}

/// Runs until one side is beaten. Success is a castle that holds.
fn siege_ends(mut place: Castle, guards: &[i32], mut lead: impl FnMut(&mut Castle, i32)) -> End {
    let start = place.sim.tick;
    while place.loser().is_none() && place.sim.tick - start < LIMIT {
        let since = place.sim.tick - start;
        lead(&mut place, since);
        place.defend(guards);
        run(&mut place.sim, SECOND);
        place.sim.events.clear();
    }
    End {
        success: place.loser() != Some(0),
        ticks: place.sim.tick - start,
    }
}

/// F4: a ram under a roof and men with shields, against a front with hoardings or without.
fn hoardings(seed: u32, size: u32, has: bool) -> End {
    let mut place = castle(seed);
    learn(&mut place.sim, 0, &WALLS[..3], Advance::Hoardings, has);
    let goal = piece_at(&place.sim, (place.middle.0, place.front));
    if has {
        // Nine pieces above the place where the ram will stand.
        let row = place.front * place.sim.map.size;
        let near = (row + place.middle.0 - 4)..=(row + place.middle.0 + 4);
        for piece in &mut place.sim.walls.pieces {
            piece.line = if near.contains(&(piece.tile as i32)) {
                goal
            } else {
                0
            };
        }
        let done = order(&mut place.sim, 0, command::BUILD_HOARDING, [goal, 0, 0]);
        assert_eq!(done, Reason::Ok);
        run(&mut place.sim, 9 * 8 * SECOND);
    }
    let guards = place.man(2, &[Troop::Spearman]);
    run(&mut place.sim, 15 * SECOND);
    let mut kinds = vec![Troop::Sapper];
    kinds.extend(host(size));
    let army = place.army(&kinds, seed);
    let crew = army[0].0;
    run(&mut place.sim, 10);
    let anchor = place.sim.squad(crew).expect("sappers").anchor;
    let ram = place.sim.put_gear(1, GearKind::Ram, anchor, crew, goal);
    siege::use_gear(&mut place.sim, 1, ram, goal);
    // A second squad carries a roof to the foot of the wall, for whoever swings the ram.
    let bearers = place.sim.spawn_squad(1, Troop::ShieldBearer, anchor);
    place.sim.put_gear(1, GearKind::Shelter, anchor, bearers, 0);
    let foot = (place.middle.0 + 1, place.front + place.side);
    send(&mut place.sim, 1, bearers, foot);
    let busy: Vec<i32> = army.iter().map(|squad| squad.0).collect();
    siege_ends(place, &guards, |place, since| {
        let is_open = !place.sim.walls.rubble.is_empty();
        let has_ram = siege::gear(&place.sim, ram).is_some();
        if is_open || !has_ram || since > 3 * MINUTE {
            place.storm(&army, &[]);
        } else {
            // Only the archers shoot until there is a breach.
            place.storm(&army, &busy[1..]);
            if siege::is_idle(&place.sim, crew) {
                siege::use_gear(&mut place.sim, 1, ram, goal);
            }
        }
    })
}

/// F5a, first scene: an army before an open castle, relief comes after some minutes. The squad at home
/// waits for it in the keep, or before the gate.
fn keep(seed: u32, size: u32, has: bool) -> End {
    let mut place = castle(seed);
    place.sim.walls.pieces.clear();
    common::refresh(&mut place.sim);
    learn(&mut place.sim, 0, &WALLS, Advance::Keep, has);
    let (x, y) = place.middle;
    let home = place.sim.spawn_squad(0, Troop::Spearman, at(x, y + 5));
    if has {
        let done = order(&mut place.sim, 0, command::GARRISON, [home, 1, 0]);
        assert_eq!(done, Reason::Ok);
    }
    let army = place.army(&host(size), seed);
    let arrives = 40 * SECOND + (seed % 4) as i32 * 10 * SECOND;
    let start = place.sim.tick;
    let mut relief = Vec::new();
    while place.sim.winner.is_none()
        && place.sim.tick - start < LIMIT
        && left(&place.sim, 1) >= REMNANT
    {
        let since = place.sim.tick - start;
        if since >= arrives && relief.is_empty() {
            let kinds = [
                Troop::FootKnight,
                Troop::FootKnight,
                Troop::Spearman,
                Troop::Archer,
            ];
            relief = kinds
                .iter()
                .enumerate()
                .map(|(turn, &kind)| {
                    let place_of = at(x - 24, y - 4 + 3 * turn as i32);
                    place.sim.spawn_squad(0, kind, place_of)
                })
                .collect();
        }
        place.storm(&army, &[]);
        for &id in relief.iter().chain([&home]) {
            let here = place.sim.squad(id).map(|squad| squad.anchor);
            if let Some(foe) = here.and_then(|here| nearest(&place.sim, 1, here))
                && siege::is_idle(&place.sim, id)
            {
                order(&mut place.sim, 0, command::ATTACK_SQUAD, [id, foe, 0]);
            }
        }
        run(&mut place.sim, SECOND);
        place.sim.events.clear();
    }
    End {
        success: place.sim.winner != Some(1),
        ticks: place.sim.tick - start,
    }
}

/// F5a, second scene: both castles decay. The own one has lost up to a third more than the other,
/// its last squad stands in the keep or before it.
fn decay(seed: u32, size: u32, has: bool) -> End {
    let mut sim = grass(3);
    siege::shuffle(&mut sim, seed);
    learn(&mut sim, 0, &WALLS, Advance::Keep, has);
    let (x, y) = sim.castle(0).expect("castle").center().tile();
    let home = sim.spawn_squad(0, Troop::Spearman, at(x, y + 5));
    if has {
        let done = order(&mut sim, 0, command::GARRISON, [home, 1, 0]);
        assert_eq!(done, Reason::Ok);
    }
    for castle in sim.buildings.iter_mut().filter(|b| b.hp > 1000) {
        let missing = if castle.owner == 0 {
            size as i32 * 150 + seed as i32 * 10
        } else {
            0
        };
        castle.hp = 2000 - missing;
    }
    sim.tick = DECAY_FROM;
    while sim.winner.is_none() && sim.tick < DECAY_FROM + LIMIT {
        sim.tick();
        sim.events.clear();
    }
    End {
        success: sim.winner == Some(0),
        ticks: sim.tick - DECAY_FROM,
    }
}

/// F5b: archers far from home meet spears and swords, on an outwork they built or on open ground.
fn outwork(seed: u32, size: u32, has: bool) -> End {
    let mut sim = grass(3);
    sim.map.markets.clear();
    siege::shuffle(&mut sim, seed);
    learn(&mut sim, 0, &WALLS, Advance::Outwork, has);
    sim.players[0].goods = [500; 5];
    let [own, foe] = [0, 1].map(|player| sim.castle(player).expect("castle").center());
    let (x, y) = own.towards(foe, own.dist(foe) / 2).tile();
    let archers = sim.spawn_squad(0, Troop::Archer, at(x, y));
    let tile = (x - 1, y + 2);
    if has {
        let operands = [archers, pack_tile(tile), 0];
        assert_eq!(
            order(&mut sim, 0, command::BUILD_OUTWORK, operands),
            Reason::Ok
        );
        run(&mut sim, 25 * SECOND);
        assert_eq!(send(&mut sim, 0, archers, tile), Reason::Ok);
        run(&mut sim, 20 * SECOND);
    }
    let start = sim.tick;
    let kinds = host(size);
    let count = size as usize;
    let foes: Vec<i32> = kinds[..count]
        .iter()
        .enumerate()
        .map(|(turn, &kind)| {
            let column = x + 4 * turn as i32 - 4 + (seed % 5) as i32;
            sim.spawn_squad(1, kind, at(column, y + 16))
        })
        .collect();
    while sim.tick - start < 6 * MINUTE && left(&sim, 0) > 0 && left(&sim, 1) > 0 {
        for &id in &foes {
            if siege::is_idle(&sim, id) {
                let wall = sim.walls.pieces.first().map(|piece| piece.id);
                let is_archer = sim
                    .squad(id)
                    .is_some_and(|squad| squad.kind == Troop::Archer);
                match wall.filter(|_| !is_archer) {
                    Some(wall) => order(&mut sim, 1, command::ATTACK_WALL, [id, wall, 0]),
                    None => order(&mut sim, 1, command::ATTACK_SQUAD, [id, archers, 0]),
                };
            }
        }
        run(&mut sim, SECOND);
        sim.events.clear();
    }
    End {
        success: siege::men(&sim, archers) >= 5,
        ticks: sim.tick - start,
    }
}

const MARCHES: [Advance; 4] = [
    Advance::Smithcraft,
    Advance::MarchOrder,
    Advance::SpearWall,
    Advance::FieldCamp,
];

fn is_near(sim: &Sim, id: i32, (x, y): Tile) -> bool {
    sim.squad(id)
        .is_some_and(|squad| squad.anchor.within(at(x, y), 2 * UNIT))
}

/// K5a: sappers build a ram within reach of so many squads of archers on the wall, three squads
/// stand by them. Success is a ram that gets done.
fn armourer(seed: u32, size: u32, has: bool) -> End {
    let mut place = castle(seed);
    learn(&mut place.sim, 1, &MARCHES, Advance::MasterArmourer, has);
    place.man(size as i32, &[]);
    run(&mut place.sim, 15 * SECOND);
    let kinds = [
        Troop::Sapper,
        Troop::Spearman,
        Troop::ShieldBearer,
        Troop::Spearman,
    ];
    let army = place.army(&kinds, seed);
    let crew = army[0].0;
    let goal = piece_at(&place.sim, (place.middle.0, place.front));
    let far = 7 + (seed % 4) as i32;
    let site = (place.middle.0, place.front + place.side * far);
    for &(id, _) in &army {
        send(&mut place.sim, 1, id, site);
    }
    let start = place.sim.tick;
    let mut ram = 0;
    let is_done = |sim: &Sim, ram| siege::gear(sim, ram).is_some_and(|gear| gear.site == 0);
    while !is_done(&place.sim, ram) && place.sim.tick - start < 5 * MINUTE {
        let sim = &mut place.sim;
        if ram == 0 && is_near(sim, crew, site) {
            let built = siege::build(sim, 1, crew, GearKind::Ram, site, goal);
            assert_eq!(built, Reason::Ok);
            ram = sim.walls.craft.gear.last().expect("a ram").id;
        }
        if sim.squad(crew).is_none_or(|squad| squad.flees) {
            break;
        }
        run(sim, SECOND);
        sim.events.clear();
    }
    End {
        success: is_done(&place.sim, ram),
        ticks: place.sim.tick - start,
    }
}

/// More succeeds with the advance than without it, and somewhere on the way the army gets too
/// strong for it.
fn assert_helps(name: &str, curve: &[[usize; 2]]) {
    let sum = |has: usize| curve.iter().map(|one| one[has]).sum::<usize>();
    let (without, with) = (sum(0), sum(1));
    assert!(with >= without + 8, "{name}: {without} -> {with}");
    assert!(with < TIMES as usize * curve.len(), "{name} is sure");
}

#[test]
fn an_outwall_holds_up_a_storm() {
    assert_helps("outwall", &compare("outwall", 2..=12, outwall));
}

#[test]
fn hoardings_help_against_a_ram() {
    assert_helps("hoardings", &compare("hoardings", 2..=12, hoardings));
}

#[test]
fn a_keep_outlasts_a_castle_that_decays() {
    assert_helps("decay", &compare("decay", 0..=7, decay));
}

/// In the keep twelve men are worth as much harm as they have blood, before it they strike back.
/// `cargo test --release --test research_scenes -- --ignored --nocapture`
#[test]
#[ignore = "only a report: the keep does not help here"]
fn keep_report() {
    compare("keep", 1..=6, keep);
}

#[test]
fn an_outwork_makes_archers_hold_out() {
    assert_helps("outwork", &compare("outwork", 1..=8, outwork));
}

#[test]
fn an_armourer_gets_a_ram_done_under_arrows() {
    assert_helps("armourer", &compare("armourer", 1..=4, armourer));
}

/// K3b: riders go for two squads of archers, before whom two squads of spearmen hold
/// their place. Success is riders who are beaten before the archers are.
fn spear_wall(seed: u32, size: u32, has: bool, formation: Formation) -> End {
    const SPEARS_BEFORE: i32 = 6;
    const RIDERS_BEFORE: i32 = 22;
    let mut sim = grass(3);
    sim.map.markets.clear();
    siege::shuffle(&mut sim, seed);
    let way = [Advance::Smithcraft, Advance::MarchOrder];
    learn(&mut sim, 0, &way, Advance::SpearWall, has);
    let (x, y) = (sim.map.size / 2, sim.map.size / 2);
    let shift = (seed % 5) as i32 - 2;
    let archers = [-3, 3].map(|dx| sim.spawn_squad(0, Troop::Archer, at(x + dx, y)));
    for dx in [-3, 3] {
        let id = sim.spawn_squad(0, Troop::Spearman, at(x + dx, y + SPEARS_BEFORE));
        order(&mut sim, 0, command::HOLD, [id, 1, 0]);
        // They look where the riders come from.
        let men = sim.squads.iter_mut().find(|squad| squad.id == id);
        men.expect("spearmen").facing = 0;
    }
    let riders: Vec<i32> = (0..size as i32)
        .map(|turn| {
            let place = at(x + shift + 5 * turn - 3, y + RIDERS_BEFORE);
            sim.spawn_squad(1, Troop::MountedKnight, place)
        })
        .collect();
    let start = sim.tick;
    let men = |sim: &Sim, ids: &[i32]| {
        let all = sim.soldiers.iter();
        all.filter(|man| ids.contains(&man.squad)).count()
    };
    for &id in &riders {
        order(&mut sim, 1, command::SET_FORMATION, [id, formation.id(), 0]);
    }
    while men(&sim, &riders) > 2 && men(&sim, &archers) > REMNANT && sim.tick < start + LIMIT {
        for (turn, &id) in riders.iter().enumerate() {
            let is_free = sim.squad(id).is_some_and(|s| s.order == Order::Idle);
            let goals = [archers[turn % 2], archers[(turn + 1) % 2]];
            let goal = goals.into_iter().find(|&goal| sim.squad(goal).is_some());
            if let Some(goal) = goal.filter(|_| is_free) {
                order(&mut sim, 1, command::ATTACK_SQUAD, [id, goal, 0]);
            }
        }
        run(&mut sim, SECOND);
    }
    End {
        success: men(&sim, &archers) > REMNANT,
        ticks: sim.tick - start,
    }
}

#[test]
#[ignore = "only a report"]
fn spear_wall_report() {
    compare("K3b wedge", 1..=6, |seed, size, has| {
        spear_wall(seed, size, has, Formation::Wedge)
    });
    compare("K3b line", 1..=6, |seed, size, has| {
        spear_wall(seed, size, has, Formation::Line)
    });
}
