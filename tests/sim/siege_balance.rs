//! 210 sieges of a walled castle at equal cost: five ways to attack against three ways to
//! defend, fourteen numbers each. Everything is done by orders only, as a player would.
//! `cargo test --release --test siege_balance -- --nocapture` prints every pair;
//! `SIEGE_FROM=100` takes other numbers.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use Troop::{Archer, MountedKnight, Sapper, Spearman};
use auenzwist_sim::Sim;
use auenzwist_sim::data::{Order, Reason, Troop, command};
use auenzwist_sim::math::{Point, UNIT};
use auenzwist_sim::siege::{Gear, GearKind};
use auenzwist_sim::walls::WallPart;
use siege::{center, gear, use_gear};
use walls::{level, order, piece_at, ring, run, send, squad};

/// What a squad, a device and a throw are worth in coins at the market, in the order of `Troop`
/// and `GearKind`.
const SQUADS: [i32; 6] = [59, 68, 190, 67, 77, 203];
const GEAR: [i32; 4] = [8, 72, 64, 24];
const PITCH: i32 = 8;
const BEES: i32 = 12;
/// Walls, two gates and what they save the defender in men.
const WALLS: i32 = 518;
const DEFENDERS: i32 = 930;
/// Shelters for archers on the wall, built in time, and for those before it.
const ROOFS: usize = 3;
/// A siege that lasts longer has failed.
const LIMIT: i32 = 15 * 600;
/// With fewer men an army of two hundred goes home.
const REMNANT: usize = 20;
const TIMES: u32 = 14;
/// Squads of spears that watch over whoever builds.
const GUARDS: usize = 4;
const RADIUS: i32 = 8;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Attack {
    Plain,
    Ladders,
    Ram,
    Sling,
    Mixed,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Defence {
    Archers,
    Sally,
    Mixed,
}

const ATTACKS: [Attack; 5] = [
    Attack::Plain,
    Attack::Ladders,
    Attack::Ram,
    Attack::Sling,
    Attack::Mixed,
];
const DEFENCES: [Defence; 3] = [Defence::Archers, Defence::Sally, Defence::Mixed];

struct End {
    won: bool,
    ticks: i32,
}

/// The first troops, then the others in turn as long as the coins last.
fn hire(budget: i32, first: &[Troop], others: &[Troop]) -> Vec<Troop> {
    let price = |kind: Troop| SQUADS[kind.id() as usize];
    let mut left = budget - first.iter().map(|&kind| price(kind)).sum::<i32>();
    let mut hired = first.to_vec();
    for &kind in others.iter().cycle().take(40) {
        if price(kind) <= left {
            left -= price(kind);
            hired.push(kind);
        }
    }
    hired
}

fn is_ready(sim: &Sim, id: i32) -> bool {
    sim.squad(id)
        .is_some_and(|squad| !squad.flees && squad.order != Order::Retreat)
}

fn is_idle(sim: &Sim, id: i32) -> bool {
    is_ready(sim, id) && siege::is_idle(sim, id)
}

fn nearest(sim: &Sim, owner: usize, from: Point) -> Option<i32> {
    let foes = sim.squads.iter().filter(|squad| squad.owner == owner);
    foes.min_by_key(|squad| (squad.anchor.dist2(from), squad.id))
        .map(|squad| squad.id)
}

struct Defenders {
    up: Vec<i32>,
    below: Vec<i32>,
    riders: Vec<i32>,
    /// Serves a sling of the castle.
    crew: Option<i32>,
    pitch: i32,
    bees: i32,
}

struct Device {
    kind: GearKind,
    builder: i32,
    crew: i32,
    at: walls::Tile,
    goal: i32,
    /// 0 before it was begun, -1 when nobody is left to build it.
    id: i32,
}

struct Attackers {
    squads: Vec<(i32, Troop)>,
    devices: Vec<Device>,
    bees: i32,
    storms: bool,
    /// When the archers began. The others follow later.
    arrows_since: i32,
}

/// A castle in a ring with two gates. The attackers come from the middle of the land.
struct Place {
    middle: walls::Tile,
    side: i32,
    front: i32,
}

fn garrison(sim: &mut Sim, place: &Place, way: Defence, worth: i32) -> Defenders {
    let (x, _) = place.middle;
    let mut coins = worth - ROOFS as i32 * GEAR[GearKind::Shelter.id() as usize];
    if way == Defence::Mixed {
        coins -= GEAR[GearKind::Sling.id() as usize];
    }
    let kinds = match way {
        Defence::Archers => hire(coins, &[Archer, Archer, Spearman], &[Archer, Spearman]),
        Defence::Sally => hire(coins, &[Archer, Archer, MountedKnight], &[Archer, Spearman]),
        Defence::Mixed => hire(
            coins,
            &[Archer, Archer, Spearman, Sapper],
            &[Archer, Archer, Spearman],
        ),
    };
    let mut own = Defenders {
        up: Vec::new(),
        below: Vec::new(),
        riders: Vec::new(),
        crew: None,
        pitch: 5 * i32::from(way == Defence::Mixed),
        bees: 2 * i32::from(way == Defence::Mixed),
    };
    let row = place.middle.1 + place.side * 6;
    for (at, &kind) in kinds.iter().enumerate() {
        let id = squad(sim, 0, kind, (x - 6 + at as i32 % 5 * 3, row));
        if kind == MountedKnight {
            own.riders.push(id);
        } else if kind == Sapper {
            own.crew = Some(id);
        } else if kind == Archer || own.up.len() < 3 {
            own.up.push(id);
        } else {
            own.below.push(id);
        }
    }
    for (at, &id) in own.up.iter().enumerate() {
        let step = at as i32 / 2 * 3;
        let to = if at % 2 == 0 {
            x + 2 + step
        } else {
            x - 3 - step
        };
        send(sim, 0, id, (to.clamp(x - 7, x + 7), place.front));
    }
    for (at, &id) in own.below.iter().enumerate() {
        send(sim, 0, id, (x - 4 + 3 * at as i32, row));
    }
    if let Some(crew) = own.crew {
        send(sim, 0, crew, (x + 1, row));
    }
    own
}

fn army(sim: &mut Sim, place: &Place, way: Attack, budget: i32, shift: i32) -> Attackers {
    use GearKind::{Ladder, Ram, Shelter, Sling};
    let (kinds, first, others, bees): (Vec<GearKind>, &[Troop], &[Troop], i32) = match way {
        Attack::Plain => (vec![], &[Archer, Archer], &[Spearman, Archer], 0),
        Attack::Ladders => (
            vec![Ladder; 4],
            &[Sapper, Sapper, Archer, Archer],
            &[Spearman, Spearman, Archer],
            0,
        ),
        Attack::Ram => (
            vec![Ram, Shelter],
            &[Sapper, Sapper, Archer, Archer],
            &[Spearman, Archer],
            2,
        ),
        Attack::Sling => (
            vec![Sling; 2],
            &[Sapper, Sapper, Archer, Archer],
            &[Spearman, Archer],
            0,
        ),
        Attack::Mixed => (
            vec![Sling, Ram, Ladder, Ladder],
            &[Sapper, Sapper, Sapper, Archer, Archer],
            &[Spearman, Archer],
            2,
        ),
    };
    // Whoever builds at all also builds roofs for the archers.
    let first_roof = kinds.len();
    let mut kinds = kinds;
    if way != Attack::Plain {
        kinds.extend([Shelter; ROOFS]);
    }
    let gear: i32 = kinds.iter().map(|kind| GEAR[kind.id() as usize]).sum();
    let (x, side) = (place.middle.0 + shift, place.side);
    let squads: Vec<(i32, Troop)> = hire(budget - gear - bees * BEES, first, others)
        .into_iter()
        .enumerate()
        .map(|(at, kind)| {
            let at = at as i32;
            let start = (x - 8 + at % 6 * 3, place.front + side * (30 + at / 6 * 3));
            (squad(sim, 1, kind, start), kind)
        })
        .collect();
    let all = |wanted: Troop| -> Vec<i32> {
        let squads = squads.iter().filter(|squad| squad.1 == wanted);
        squads.map(|squad| squad.0).collect()
    };
    let (sappers, foot, bows) = (all(Sapper), all(Spearman), all(Archer));
    let devices = kinds
        .iter()
        .enumerate()
        .map(|(at, &kind)| {
            // Whoever serves a sling or a ram builds nothing after it.
            let builder = match way {
                Attack::Mixed => sappers[if at < 3 { at } else { 2 }],
                _ => sappers[at % sappers.len()],
            };
            let to_west = x + [4, -4, 6, -6][at % 4];
            let step = at as i32;
            // Where it is built, how far from the wall, and what it is for.
            let (column, far, goal) = match kind {
                Sling => (place.middle.0 + 3 * (2 * step - 1), 11, x + 4),
                Ladder => (to_west, 14, to_west),
                Shelter if at >= first_roof => {
                    (x - 9 + 3 * (at - first_roof) as i32, 17, place.middle.0)
                }
                Ram | Shelter => (place.middle.0 + 3 * step, 13, place.middle.0),
            };
            Device {
                kind,
                builder,
                crew: match kind {
                    Ladder => foot[at % foot.len()],
                    Shelter if at < first_roof => sappers[0],
                    Shelter => bows[(at - first_roof) % bows.len()],
                    Ram | Sling => builder,
                },
                at: (column, place.front + side * far),
                goal: piece_at(sim, (goal, place.front)),
                id: 0,
            }
        })
        .collect();
    // Spears watch over whoever builds, because riders may come out.
    if !kinds.is_empty() {
        let guards = foot.iter().take(GUARDS).enumerate();
        for (at, &id) in guards {
            let to = (x - 8 + at as i32 * 5, place.front + side * 15);
            send(sim, 1, id, to);
        }
    }
    Attackers {
        squads,
        devices,
        bees,
        storms: false,
        arrows_since: 0,
    }
}

impl Attackers {
    fn give_orders(&mut self, sim: &mut Sim, since: i32) {
        /// Then they storm with what they have.
        const PATIENCE: i32 = 2400;
        /// So long arrows thin out the wall before anybody runs against it.
        const ARROWS: i32 = 600;
        let is_open = !sim.walls.rubble.is_empty();
        let mut is_waiting = false;
        for device in &mut self.devices {
            is_waiting |= device.prepare(sim, is_open);
        }
        if !self.storms && (!is_waiting || is_open || since > PATIENCE) {
            self.storms = true;
            self.arrows_since = since;
        }
        let may_run = is_open || self.devices.is_empty() || since - self.arrows_since >= ARROWS;
        // Whatever burns is put out by its crew.
        for burning in sim.walls.craft.gear.clone() {
            if burning.owner == 1 && burning.burn > 0 && burning.squad != 0 {
                siege::douse(sim, 1, burning.squad, burning.pos.tile());
            }
        }
        if !self.storms {
            return;
        }
        self.lead_devices(sim, is_open, may_run);
        self.lead_squads(sim, may_run);
        if self.bees > 0 && since % 150 == 0 {
            let archer = sim
                .soldiers
                .iter()
                .find(|man| man.owner == 0 && man.kind == Archer && sim.walls.up.contains(&man.id));
            if let Some(at) = archer.map(|man| man.pos.tile())
                && self
                    .squads
                    .iter()
                    .any(|squad| siege::bees(sim, 1, squad.0, at) == Reason::Ok)
            {
                self.bees -= 1;
            }
        }
    }

    fn lead_devices(&mut self, sim: &mut Sim, is_open: bool, may_run: bool) {
        for at in 0..self.devices.len() {
            // Each device has a crew of its own.
            let crews: Vec<i32> = self
                .devices
                .iter()
                .filter(|other| gear(sim, other.id).is_some_and(|gear| !gear.is_standing()))
                .map(|other| other.crew)
                .collect();
            let device = &mut self.devices[at];
            let Some(now) = gear(sim, device.id).cloned() else {
                continue;
            };
            if now.site > 0 || now.is_standing() {
                continue;
            }
            if now.kind == GearKind::Shelter {
                if now.squad != device.crew && is_ready(sim, device.crew) {
                    siege::take_gear(sim, 1, device.crew, device.id);
                }
                continue;
            }
            if !may_run && now.kind != GearKind::Sling {
                continue;
            }
            if is_open {
                // The way is free, everybody is needed.
                if now.squad != 0 {
                    siege::take_gear(sim, 1, now.squad, 0);
                }
                continue;
            }
            if !is_ready(sim, device.crew) {
                let others = self.squads.iter().filter(|squad| squad.1 == Spearman);
                let next = others
                    .map(|squad| squad.0)
                    .find(|&id| is_ready(sim, id) && !crews.contains(&id));
                let Some(next) = next else {
                    continue;
                };
                device.crew = next;
            }
            if now.squad != device.crew {
                siege::take_gear(sim, 1, device.crew, device.id);
            } else if siege::is_idle(sim, device.crew)
                && device.kind != GearKind::Sling
                && sim.piece(device.goal).is_some()
            {
                use_gear(sim, 1, device.id, device.goal);
            }
        }
    }

    fn lead_squads(&self, sim: &mut Sim, may_run: bool) {
        let castle = sim.castle(0).map(|castle| castle.id);
        for &(id, kind) in &self.squads {
            let is_crew = sim.walls.craft.gear.iter().any(|gear| {
                gear.squad == id && gear.kind != GearKind::Shelter && !gear.is_standing()
            });
            let Some(at) = sim.squad(id).filter(|_| is_ready(sim, id) && !is_crew) else {
                continue;
            };
            if at.order == Order::Attack || (kind != Archer && !may_run) {
                continue;
            }
            let anchor = at.anchor;
            let mut gear = sim.walls.craft.gear.iter();
            // First under the roof, then with it to the wall.
            if gear.any(|gear| gear.squad == id && !gear.pos.within(anchor, 2 * UNIT)) {
                continue;
            }
            if kind == Archer
                && let Some(foe) = nearest(sim, 0, anchor)
            {
                order(sim, 1, command::ATTACK_SQUAD, [id, foe, 0]);
            } else if let Some(castle) = castle {
                order(sim, 1, command::ATTACK_BUILDING, [id, castle, 0]);
            }
        }
    }
}

impl Device {
    /// Whether the others should still wait for it.
    fn prepare(&mut self, sim: &mut Sim, is_open: bool) -> bool {
        if self.id == 0 {
            let Some(builder) = sim
                .squad(self.builder)
                .filter(|_| is_ready(sim, self.builder))
            else {
                self.id = -1;
                return false;
            };
            let is_building = sim
                .walls
                .craft
                .gear
                .iter()
                .any(|gear| gear.squad == self.builder && gear.site > 0);
            if is_building {
                return true;
            }
            if !builder.anchor.within(center(self.at), 2 * UNIT) {
                if builder.order != Order::Move {
                    // The finished device before it stays where it is.
                    siege::take_gear(sim, 1, self.builder, 0);
                    send(sim, 1, self.builder, self.at);
                }
                return true;
            }
            let goal = if self.kind == GearKind::Shelter {
                0
            } else {
                self.goal
            };
            let next = sim.walls.craft.gear.last().map_or(0, |gear| gear.id);
            // Without a goal it does not leave before the others.
            let at = if self.kind == GearKind::Sling {
                goal
            } else {
                0
            };
            let answer = siege::build(sim, 1, self.builder, self.kind, self.at, at);
            if answer == Reason::Ok {
                let new = sim.walls.craft.gear.last().map_or(0, |gear| gear.id);
                self.id = if new > next { new } else { -1 };
            } else {
                self.at.0 += 1;
            }
            return true;
        }
        let site = gear(sim, self.id);
        site.is_some_and(|site| {
            // A sling opens the wall before anybody storms.
            site.site > 0 || (site.kind == GearKind::Sling && !is_open)
        })
    }
}

impl Defenders {
    fn give_orders(&mut self, sim: &mut Sim, place: &Place, since: i32, storms: bool) {
        let is_open = !sim.walls.rubble.is_empty();
        let hostile: Vec<Gear> = sim
            .walls
            .craft
            .gear
            .iter()
            .filter(|gear| gear.owner == 1)
            .cloned()
            .collect();
        for &id in self.up.iter().chain(&self.below) {
            if sim.walls.craft.droppers.binary_search(&id).is_err() {
                siege::stones(sim, 0, id, true);
            }
        }
        let near = hostile
            .iter()
            .filter(|gear| gear.site == 0 && gear.burn == 0 && gear.kind != GearKind::Ladder);
        if let Some(at) = near.map(|gear| gear.pos.tile()).next()
            && self.pitch > 0
        {
            let thrown = self
                .up
                .iter()
                .any(|&id| siege::pitch(sim, 0, id, at) == Reason::Ok);
            self.pitch -= i32::from(thrown);
        }
        if let Some(at) = hostile.first().map(|gear| gear.pos.tile())
            && self.bees > 0
            && since % 150 == 0
        {
            let thrown = self
                .up
                .iter()
                .any(|&id| siege::bees(sim, 0, id, at) == Reason::Ok);
            self.bees -= i32::from(thrown);
        }
        let ladder = hostile.iter().find(|gear| gear.is_standing());
        let ladder = ladder.and_then(|gear| sim.piece(gear.goal));
        let threatened = ladder.map(|piece| {
            let size = sim.map.size;
            (piece.tile as i32 % size, piece.tile as i32 / size)
        });
        let manned = self
            .up
            .iter()
            .filter(|&&id| sim.squad(id).is_some())
            .count();
        let to = threatened.or_else(|| {
            let is_thin = !is_open && storms && manned < 4;
            is_thin.then_some((place.middle.0 + 1, place.front))
        });
        if let Some(to) = to {
            let next = self.below.iter().copied().find(|&id| {
                let is_there = |target: Point| target.within(center(to), 2 * UNIT);
                is_idle(sim, id) && sim.squad(id).is_some_and(|squad| !is_there(squad.target))
            });
            if let Some(next) = next {
                send(sim, 0, next, to);
            }
        }
        if is_open {
            for &id in &self.below {
                let intruder = nearest(sim, 1, center(place.middle)).filter(|&foe| {
                    let foe = sim.squad(foe).expect("a squad").anchor;
                    foe.within(center(place.middle), 9 * UNIT)
                });
                if is_idle(sim, id)
                    && let Some(foe) = intruder
                {
                    order(sim, 0, command::ATTACK_SQUAD, [id, foe, 0]);
                }
            }
        }
        self.sally(sim, &hostile, center(place.middle));
        if since % 50 == 0
            && let Some(crew) = self.crew
        {
            let own = sim.walls.craft.gear.iter().find(|gear| gear.squad == crew);
            if let Some(own) = own.map(|gear| gear.id) {
                for sling in hostile.iter().filter(|gear| gear.kind == GearKind::Sling) {
                    if use_gear(sim, 0, own, sling.id) == Reason::Ok {
                        break;
                    }
                }
            }
        }
    }

    /// Out through a gate to gear or archers without spears beside them, and home again.
    fn sally(&self, sim: &mut Sim, hostile: &[Gear], home: Point) {
        for &id in &self.riders {
            let Some(at) = sim.squad(id).filter(|_| is_ready(sim, id)) else {
                continue;
            };
            if at.order == Order::Attack {
                continue;
            }
            // Half of them are kept for whoever gets in.
            let is_strong = siege::men(sim, id) > 3;
            let gear = hostile
                .iter()
                .filter(|gear| gear.kind != GearKind::Ladder && !is_guarded(sim, gear.pos))
                .min_by_key(|gear| (gear.pos.dist2(home), gear.id));
            if !is_strong {
            } else if let Some(gear) = gear {
                order(sim, 0, command::ATTACK_GEAR, [id, gear.id, 0]);
                continue;
            } else if let Some(foe) = archers(sim, home) {
                order(sim, 0, command::ATTACK_SQUAD, [id, foe, 0]);
                continue;
            }
            if !at.anchor.within(home, RADIUS * UNIT) {
                order(sim, 0, command::RETREAT, [id, 0, 0]);
            }
        }
    }
}

fn is_guarded(sim: &Sim, place: Point) -> bool {
    let mut foes = sim.squads.iter().filter(|squad| squad.owner == 1);
    foes.any(|squad| squad.kind == Spearman && squad.anchor.within(place, 6 * UNIT))
}

/// Archers of the enemy who shoot at the wall.
fn archers(sim: &Sim, home: Point) -> Option<i32> {
    let near = sim.squads.iter().filter(|squad| {
        squad.owner == 1
            && squad.kind == Archer
            && squad.anchor.within(home, 2 * RADIUS * UNIT)
            && !is_guarded(sim, squad.anchor)
    });
    near.min_by_key(|squad| (squad.anchor.dist2(home), squad.id))
        .map(|squad| squad.id)
}

fn left(sim: &Sim, owner: usize) -> usize {
    sim.soldiers.iter().filter(|man| man.owner == owner).count()
}

fn play(seed: u32, attack: Attack, defence: Defence) -> End {
    let mut sim = level(128);
    siege::shuffle(&mut sim, seed);
    let middle = sim.castle(0).expect("a castle").center().tile();
    let side = if middle.1 < 64 { 1 } else { -1 };
    let place = Place {
        middle,
        side,
        front: middle.1 + side * RADIUS,
    };
    ring(&mut sim, 0, middle, RADIUS, WallPart::Wall);
    for row in [place.front, middle.1 - side * RADIUS] {
        sim.put_piece(0, middle.0, row, WallPart::Gate);
    }
    // Small and large castles.
    let worth = DEFENDERS * (85 + (seed * 7 % 11) as i32 * 3) / 100;
    let mut own = garrison(&mut sim, &place, defence, worth);
    let budget = worth + WALLS + own.pitch * PITCH + own.bees * BEES;
    let shift = (seed % 5) as i32 - 2;
    let mut foes = army(&mut sim, &place, attack, budget, shift);
    run(&mut sim, 80);
    for &id in own.up.iter().take(ROOFS) {
        let at = sim.squad(id).expect("a squad").anchor;
        sim.put_gear(0, GearKind::Shelter, at, id, 0);
    }
    if let Some(crew) = own.crew {
        let at = sim.squad(crew).expect("a squad").anchor;
        sim.put_gear(0, GearKind::Sling, at, crew, 0);
    }
    let start = sim.tick;
    while sim.winner.is_none() && sim.tick - start < LIMIT {
        run(&mut sim, 10);
        let since = sim.tick - start;
        if left(&sim, 0) == 0 || left(&sim, 1) < REMNANT {
            break;
        }
        foes.give_orders(&mut sim, since);
        own.give_orders(&mut sim, &place, since, foes.storms);
    }
    End {
        // A castle without a man to hold it is lost, if there is an army to take it.
        won: sim.winner == Some(1) || (left(&sim, 0) == 0 && left(&sim, 1) >= REMNANT),
        ticks: sim.tick - start,
    }
}

fn play_all(attack: Attack, defence: Defence) -> Vec<End> {
    let from = std::env::var("SIEGE_FROM").ok();
    let from: u32 = from.and_then(|from| from.parse().ok()).unwrap_or(0);
    std::thread::scope(|scope| {
        let games: Vec<_> = (from..from + TIMES)
            .map(|seed| scope.spawn(move || play(seed, attack, defence)))
            .collect();
        let games = games.into_iter().map(|game| game.join().expect("a siege"));
        games.collect()
    })
}

/// No side wins more than 65 of a hundred, no way to attack or defend is hopeless or sure,
/// every siege ends, and the usual one takes about five minutes.
#[test]
fn sieges_at_equal_cost_are_even() {
    let mut won = [[0; 3]; 5];
    let mut times = Vec::new();
    let mut unfinished = 0;
    for (row, attack) in ATTACKS.into_iter().enumerate() {
        for (column, defence) in DEFENCES.into_iter().enumerate() {
            let ends = play_all(attack, defence);
            won[row][column] = ends.iter().filter(|end| end.won).count();
            unfinished += ends.iter().filter(|end| end.ticks >= LIMIT).count();
            let mut seconds: Vec<i32> = ends.iter().map(|end| end.ticks / 10).collect();
            seconds.sort_unstable();
            println!(
                "{attack:?} against {defence:?}: {} of {TIMES} taken, {} to {} s, median {}",
                won[row][column],
                seconds[0],
                seconds[seconds.len() - 1],
                seconds[seconds.len() / 2],
            );
            times.extend(seconds);
        }
    }
    times.sort_unstable();
    let count = times.len();
    let mut shares = Vec::new();
    let taken: usize = won.iter().flatten().sum();
    for (row, attack) in ATTACKS.iter().enumerate() {
        let sum: usize = won[row].iter().sum();
        let percent = sum * 100 / (3 * TIMES as usize);
        println!("{attack:?}: {percent} %");
        shares.push((format!("{attack:?}"), percent, 20..=75));
    }
    for (column, defence) in DEFENCES.iter().enumerate() {
        let sum: usize = won.iter().map(|row| row[column]).sum();
        let percent = sum * 100 / (5 * TIMES as usize);
        println!("against {defence:?}: {percent} %");
        shares.push((format!("against {defence:?}"), percent, 30..=70));
    }
    let percent = taken * 100 / count;
    let median = times[count / 2];
    println!("{taken} of {count} taken, {percent} %, median {median} s");
    let long = times.iter().filter(|time| (300..=480).contains(*time));
    println!(
        "{} % last 300 to 480 s, {unfinished} never end",
        long.count() * 100 / count
    );
    assert!(count >= 200);
    assert_eq!(unfinished, 0, "sieges without an end");
    assert!((35..=65).contains(&percent), "{percent} %");
    assert!((240..=480).contains(&median), "{median} s");
    for (name, percent, bounds) in shares {
        assert!(bounds.contains(&percent), "{name}: {percent} %");
    }
}

/// A few of them in every run: a siege ends and comes out the same again.
#[test]
fn a_siege_comes_out_the_same_again() {
    for attack in ATTACKS {
        let [one, two] = [0, 1].map(|_| play(3, attack, Defence::Mixed));
        assert_eq!((one.won, one.ticks), (two.won, two.ticks), "{attack:?}");
    }
}
