//! Whatever is thrown, raised, pushed over or ordered: nobody stands in a wall, nobody is
//! locked in for good, and a match goes on.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Order, Reason, Troop, command};
use auenzwist_sim::path::can_stand;
use auenzwist_sim::rng::Rng;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use siege::{GOAL, front, men, men_up, use_gear};
use walls::{level, order, piece_at, ring, run, send, squad};

/// Nobody is within a wall. Ground on fire is closed, yet men may still be on their way out.
fn assert_all_stand(sim: &Sim, what: &str) {
    for man in &sim.soldiers {
        let tile = walls::tile(sim, man.pos.tile());
        let burns = sim.view(0)[tile] == 0
            && sim.view(1)[tile] == 0
            && !sim
                .walls
                .pieces
                .iter()
                .any(|piece| piece.tile as usize == tile);
        assert!(
            burns || can_stand(sim.view(man.owner), man.pos),
            "{what}: {man:?}"
        );
        if sim.walls.up.contains(&man.id) {
            let crown = sim.view(man.owner).crowns()[tile];
            assert!(crown >= 16, "{what}: nothing under {man:?}");
        }
    }
}

/// Everybody who can still be told to leaves for a place on open ground, and arrives.
fn assert_all_get_away(sim: &mut Sim, owner: usize, to: walls::Tile, what: &str) {
    let ids: Vec<i32> = sim
        .squads
        .iter()
        .filter(|squad| squad.owner == owner && !squad.flees)
        .map(|squad| squad.id)
        .collect();
    for &id in &ids {
        assert_eq!(send(sim, owner, id, to), Reason::Ok, "{what}");
    }
    run(sim, 1800);
    for man in sim.soldiers.iter().filter(|man| ids.contains(&man.squad)) {
        let there = siege::center(to);
        assert!(man.pos.within(there, 9 * 1024), "{what}: {man:?}");
    }
}

/// A ladder with men on it and above, and what happens to it.
fn interrupted(what: &str, change: impl Fn(&mut Sim, i32, i32, i32)) {
    // At every fifth step between the first man and the last one.
    for wait in (0..160).step_by(5) {
        let (mut sim, piece) = front(WallPart::Wall);
        let (crew, ladder) =
            siege::bring(&mut sim, GearKind::Ladder, Troop::Spearman, (64, 71), piece);
        for _ in 0..600 {
            if men_up(&sim, 1, crew) == 0 {
                sim.tick();
            }
        }
        assert!(men_up(&sim, 1, crew) > 0);
        run(&mut sim, wait);
        change(&mut sim, crew, ladder, piece);
        for _ in 0..60 {
            sim.tick();
            assert_all_stand(&sim, what);
        }
        assert!(siege::gear(&sim, ladder).is_none(), "{what}, {wait}");
        if sim.squad(crew).is_some_and(|squad| squad.owner == 1) {
            assert_all_get_away(&mut sim, 1, (64, 90), &format!("{what}, {wait}"));
        }
    }
}

#[test]
fn nobody_hangs_on_a_ladder_that_is_pushed_over() {
    interrupted("pushed", |sim, _, ladder, _| {
        sim.push_ladder(ladder, 10_000);
    });
}

#[test]
fn nobody_hangs_when_the_wall_falls_under_the_ladder() {
    interrupted("wall", |sim, _, _, piece| sim.hurt_wall(piece, 10_000));
}

#[test]
fn nobody_hangs_when_the_ladder_burns() {
    interrupted("burnt", |sim, _, ladder, _| {
        let at = siege::gear(sim, ladder).expect("a ladder").pos;
        sim.light(at);
    });
}

#[test]
fn nobody_hangs_when_the_squad_flees() {
    interrupted("fled", |sim, crew, ladder, _| {
        let squad = sim.squads.iter_mut().find(|squad| squad.id == crew);
        squad.expect("a crew").morale = 0;
        run(sim, 30);
        sim.push_ladder(ladder, 10_000);
    });
}

#[test]
fn nobody_stays_when_the_squad_is_dismissed() {
    for wait in (0..200).step_by(10) {
        let (mut sim, piece) = front(WallPart::Wall);
        let (crew, _) = siege::bring(&mut sim, GearKind::Ladder, Troop::Spearman, (64, 71), piece);
        run(&mut sim, wait);
        order(&mut sim, 1, command::DISMISS, [crew, 0, 0]);
        run(&mut sim, 700);
        let is_left = sim.squad(crew).is_some();
        let up = sim.soldiers.iter().filter(|man| man.owner == 1);
        // Either the order was refused, or nobody of them is anywhere.
        assert!(
            is_left || up.count() == 0 && sim.walls.up.is_empty(),
            "{wait}"
        );
        assert!(
            is_left || sim.walls.craft.gear.is_empty(),
            "{wait}: decayed"
        );
    }
}

/// Every kind of gear vanishes on its way with its crew around it.
#[test]
fn a_crew_goes_on_without_its_gear() {
    for &kind in GearKind::ALL {
        for wait in (0..200).step_by(20) {
            let (mut sim, gate) = front(WallPart::Gate);
            let goal = if kind == GearKind::Ladder {
                piece_at(&sim, (66, 64))
            } else {
                gate
            };
            let crew = squad(&mut sim, 1, Troop::Sapper, (64, 72));
            run(&mut sim, 10);
            let place = sim.squad(crew).expect("a crew").anchor;
            let device = sim.put_gear(1, kind, place, crew, goal);
            use_gear(&mut sim, 1, device, goal);
            run(&mut sim, wait);
            sim.hurt_gear(device, 10_000);
            run(&mut sim, 30);
            assert!(siege::gear(&sim, device).is_none());
            assert_all_stand(&sim, "lost");
            assert_all_get_away(&mut sim, 1, (64, 90), &format!("{kind:?}, {wait}"));
        }
    }
}

/// Switching between orders in every step gives nobody an advantage: work is never done twice.
#[test]
fn fast_switching_builds_and_strikes_no_faster() {
    let ticks = |switches: bool| {
        let (mut sim, gate) = front(WallPart::Gate);
        let (crew, ram) = siege::bring(&mut sim, GearKind::Ram, Troop::Sapper, (64, 72), gate);
        // Whoever changes his mind all the time may well never get anywhere.
        while sim.piece(gate).is_some() && sim.tick < 3000 {
            sim.tick();
            if switches {
                siege::take_gear(&mut sim, 1, crew, 0);
                siege::take_gear(&mut sim, 1, crew, ram);
                use_gear(&mut sim, 1, ram, gate);
            }
        }
        sim.tick
    };
    assert!(ticks(true) >= ticks(false));
}

/// A ring attacked from all sides with random orders of every kind.
fn random_siege(size: i32, seed: u64) {
    let mut sim = level(size);
    let mut rng = Rng::new(seed);
    let (x, y) = (size / 2, size / 2);
    ring(&mut sim, 0, (x, y), 8, WallPart::Wall);
    for (dx, dy, part) in [
        (0, 8, WallPart::Gate),
        (0, -8, WallPart::Gate),
        (8, 8, WallPart::Tower),
    ] {
        sim.put_piece(0, x + dx, y + dy, part);
    }
    for turn in 0..8 {
        let kind = Troop::EVERY[turn as usize % 6];
        squad(
            &mut sim,
            0,
            kind,
            (x - 4 + turn % 3 * 4, y - 3 + turn / 3 * 4),
        );
        squad(&mut sim, 1, kind, (x - 14 + turn * 4, y + 17));
        squad(&mut sim, 1, Troop::Sapper, (x - 14 + turn * 4, y + 21));
    }
    let all = [0, 1].map(|owner| {
        let alive = sim.soldiers.iter().filter(|man| man.owner == owner);
        alive.count() as i32
    });
    let mut raised = 0;
    for step in 0..2500 {
        if step % 5 == 0 && !sim.squads.is_empty() {
            let any = |count: usize, rng: &mut Rng| rng.range(0, count.max(1) as i32 - 1) as usize;
            let own = &sim.squads[any(sim.squads.len(), &mut rng)];
            let (id, owner, (ax, ay)) = (own.id, own.owner, own.anchor.tile());
            let piece = sim.walls.pieces.get(any(sim.walls.pieces.len(), &mut rng));
            let (piece, tile) = piece.map_or((0, 0), |piece| (piece.id, piece.tile as i32));
            let wall = (tile % size, tile / size);
            let device = &sim.walls.craft.gear;
            let device = device
                .get(any(device.len(), &mut rng))
                .map_or(0, |gear| gear.id);
            let near = (ax + rng.range(-4, 4), ay + rng.range(-4, 4));
            match rng.range(0, 13) {
                0 => drop(send(&mut sim, owner, id, near)),
                1 => drop(send(&mut sim, owner, id, wall)),
                2 => drop(order(&mut sim, owner, command::ATTACK_WALL, [id, piece, 0])),
                3 => drop(order(
                    &mut sim,
                    owner,
                    command::ATTACK_GEAR,
                    [id, device, 0],
                )),
                4 => drop(use_gear(&mut sim, owner, device, piece)),
                5 => drop(siege::take_gear(&mut sim, owner, id, device)),
                6 | 7 => {
                    // Finished at once, so that much happens.
                    let kind = GearKind::ALL[rng.range(0, 3) as usize];
                    let at = sim.squad(id).expect("a squad").anchor;
                    if sim.walls.craft.gear.len() < 12 {
                        let new = sim.put_gear(owner, kind, at, id, piece);
                        use_gear(&mut sim, owner, new, piece);
                    }
                }
                8 => drop(siege::pitch(&mut sim, owner, id, near)),
                9 => drop(siege::bees(&mut sim, owner, id, near)),
                10 => drop(siege::douse(&mut sim, owner, id, near)),
                11 => drop(siege::stones(&mut sim, owner, id, step % 2 == 0)),
                12 => sim.hurt_wall(piece, 600),
                _ => {
                    let foes: Vec<i32> = sim
                        .squads
                        .iter()
                        .filter(|squad| squad.owner != owner)
                        .map(|squad| squad.id)
                        .collect();
                    let foe = foes.get(any(foes.len(), &mut rng)).copied().unwrap_or(0);
                    order(&mut sim, owner, command::ATTACK_SQUAD, [id, foe, 0]);
                }
            }
        }
        sim.tick();
        let craft = &sim.walls.craft;
        raised += craft.gear.iter().filter(|gear| gear.is_standing()).count();
        assert_all_stand(&sim, &format!("{size}, {seed}, step {step}"));
        let now = [0, 1].map(|owner| {
            let alive = sim.soldiers.iter().filter(|man| man.owner == owner);
            alive.count() as i32 + sim.players[owner].fallen
        });
        assert_eq!(now, all, "{size}, {seed}, step {step}");
        if sim.winner.is_some() {
            return;
        }
    }
    println!("{size}, {seed}: ladders stood for {raised} steps");
    // The attackers alone, with the ladders gone: whoever is up there finds a way down.
    let gates: Vec<i32> = sim
        .walls
        .pieces
        .iter()
        .filter(|piece| piece.part.is_gate())
        .map(|piece| piece.id)
        .collect();
    for id in gates {
        sim.hurt_wall(id, 100_000);
    }
    let gap = piece_at_or(&sim, (x + 4, y + 8));
    sim.hurt_wall(gap, 100_000);
    sim.soldiers.retain(|man| man.owner == 1);
    sim.squads.retain(|squad| squad.owner == 1);
    let left: Vec<i32> = sim.soldiers.iter().map(|man| man.id).collect();
    sim.walls.up.retain(|id| left.contains(id));
    sim.walls.craft.gear.retain(|gear| gear.is_standing());
    run(&mut sim, 200);
    assert_all_get_away(&mut sim, 1, (x, y + 26), &format!("{size}, {seed}"));
}

fn piece_at_or(sim: &Sim, at: walls::Tile) -> i32 {
    if walls::has_piece(sim, at) {
        piece_at(sim, at)
    } else {
        0
    }
}

#[test]
fn nobody_is_lost_or_locked_in_whatever_is_ordered() {
    std::thread::scope(|scope| {
        for size in [96, 128, 256] {
            for seed in 1..=8 {
                scope.spawn(move || random_siege(size, seed));
            }
        }
    });
}

/// Men on a foreign crown without a ladder: they go down the stairs and fight on.
#[test]
fn whoever_is_cut_off_above_still_obeys() {
    let (mut sim, piece) = front(WallPart::Wall);
    let (crew, ladder) = siege::bring(&mut sim, GearKind::Ladder, Troop::Spearman, (64, 71), piece);
    run(&mut sim, 500);
    assert_eq!(men_up(&sim, 1, crew), 12);
    sim.push_ladder(ladder, 10_000);
    run(&mut sim, 5);
    assert_eq!(men_up(&sim, 1, crew), 12);
    assert_eq!(send(&mut sim, 1, crew, (64, 58)), Reason::Ok);
    run(&mut sim, 400);
    assert_eq!(men_up(&sim, 1, crew), 0);
    assert_eq!(men(&sim, crew), 12);
    let squad = sim.squad(crew).expect("a crew");
    assert_eq!((squad.order, squad.anchor.tile()), (Order::Idle, (64, 58)));
    assert!(GOAL.1 > 58);
}
