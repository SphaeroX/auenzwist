//! Every device has an answer that works, and none of them is worthless without it. Each scene
//! is played ten times with other numbers. Which side holds comes from the plan of the siege.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Kind, Order, Reason, Troop, command};
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use siege::{GOAL, bees, center, front, gear, guard, men, pitch, shuffle, stones, use_gear};
use walls::{order, run, squad};

const TIMES: u32 = 10;

#[derive(Clone, Copy, Default)]
struct Answer {
    /// Archers stand above instead of spearmen.
    arrows: bool,
    stones: bool,
    pitch: bool,
    bees: bool,
    sally: Option<Troop>,
    /// The attackers have a roof.
    roof: bool,
    /// The attackers put out what burns.
    douses: bool,
    /// The attackers burn the ground beside their gear, so that no pitch of others would.
    decoy: bool,
}

/// What is left of a gate after five minutes against a device, and when it fell.
struct End {
    held: bool,
    ticks: i32,
}

fn against(kind: GearKind, answer: Answer, seed: u32) -> End {
    let (mut sim, gate) = front(WallPart::Gate);
    let above = if answer.arrows {
        Troop::Archer
    } else {
        Troop::Spearman
    };
    let up = guard(&mut sim, above, GOAL);
    let out = answer.sally.map(|kind| squad(&mut sim, 0, kind, (55, 66)));
    if answer.stones {
        assert_eq!(stones(&mut sim, 0, up, true), Reason::Ok);
    }
    run(&mut sim, 20);
    shuffle(&mut sim, seed);
    let (crew, device) = siege::bring(&mut sim, kind, Troop::Sapper, (64, 74), gate);
    if answer.roof {
        let place = sim.squad(crew).expect("a crew").anchor;
        sim.put_gear(1, GearKind::Shelter, place, crew, 0);
    }
    let since = sim.tick;
    while sim.piece(gate).is_some() && sim.tick < since + 3000 {
        run(&mut sim, 10);
        let Some(at) = gear(&sim, device).map(|gear| gear.pos.tile()) else {
            break;
        };
        if answer.decoy {
            for south in [7, 3] {
                pitch(&mut sim, 1, crew, (GOAL.0 + 2, GOAL.1 + south));
            }
            bees(&mut sim, 1, crew, (GOAL.0 + 3, GOAL.1 + 1));
        }
        if answer.pitch {
            pitch(&mut sim, 0, up, at);
        }
        if answer.douses && gear(&sim, device).is_some_and(|gear| gear.burn > 0) {
            siege::douse(&mut sim, 1, crew, at);
        }
        if answer.bees {
            bees(&mut sim, 0, up, at);
        }
        if let Some(out) = out
            && sim
                .squad(out)
                .is_some_and(|squad| squad.order != Order::Attack)
        {
            order(&mut sim, 0, command::ATTACK_SQUAD, [out, crew, 0]);
        }
    }
    End {
        held: sim.piece(gate).is_some(),
        ticks: sim.tick - since,
    }
}

/// How often of ten the gate holds.
fn held(kind: GearKind, answer: Answer) -> usize {
    let ends = std::thread::scope(|scope| {
        let games: Vec<_> = (0..TIMES)
            .map(|seed| scope.spawn(move || against(kind, answer, seed)))
            .collect();
        let games = games.into_iter().map(|game| game.join().expect("a siege"));
        games.collect::<Vec<End>>()
    });
    let held = ends.iter().filter(|end| end.held).count();
    let times: Vec<i32> = ends.iter().map(|end| end.ticks / 10).collect();
    println!("{kind:?}: held {held} of {TIMES}, after {times:?} s");
    held
}

#[test]
fn a_ram_breaks_an_undefended_gate_within_a_minute() {
    let end = against(GearKind::Ram, Answer::default(), 0);
    assert!(!end.held);
    // 8 blows of 200 of 1600, one in three seconds, and the way there.
    assert!((250..=600).contains(&end.ticks), "{}", end.ticks);
}

#[test]
fn stones_with_pitch_stop_a_ram_even_if_its_crew_douses_it() {
    let ram = |answer| held(GearKind::Ram, answer);
    let stones = Answer {
        stones: true,
        ..Answer::default()
    };
    assert!(ram(stones) <= 2, "stones alone");
    let bees = Answer {
        bees: true,
        ..Answer::default()
    };
    assert!(ram(bees) <= 2, "bees alone");
    let pitch = Answer {
        pitch: true,
        ..Answer::default()
    };
    assert!(ram(pitch) >= 9, "pitch, and nobody douses");
    let doused = Answer {
        douses: true,
        ..pitch
    };
    assert!(ram(doused) <= 2, "pitch, and the crew douses");
    let both = Answer {
        stones: true,
        ..doused
    };
    assert!(ram(both) >= 9, "stones and pitch, and the crew douses");
    let decoy = Answer {
        decoy: true,
        ..both
    };
    assert!(ram(decoy) >= 9, "a fire of their own keeps no pitch off");
}

#[test]
fn a_sally_stops_a_ram() {
    for kind in [Troop::Spearman, Troop::MountedKnight] {
        let sally = Some(kind);
        let answer = Answer {
            sally,
            ..Answer::default()
        };
        assert!(held(GearKind::Ram, answer) >= 9, "{kind:?}");
    }
}

#[test]
fn a_shelter_keeps_arrows_off_until_it_burns() {
    let arrows = Answer {
        arrows: true,
        ..Answer::default()
    };
    let roof = Answer {
        roof: true,
        ..arrows
    };
    let fire = Answer {
        pitch: true,
        stones: true,
        ..roof
    };
    assert!(held(GearKind::Ram, arrows) >= 8, "arrows");
    assert!(held(GearKind::Ram, roof) <= 2, "with a roof");
    assert!(held(GearKind::Ram, fire) >= 8, "the roof burns");
}

#[test]
fn a_sling_is_beaten_by_riders_and_not_from_the_wall() {
    let above = Answer {
        arrows: true,
        stones: true,
        pitch: true,
        bees: true,
        ..Answer::default()
    };
    assert!(held(GearKind::Sling, above) <= 2, "from the wall");
    let riders = Answer {
        sally: Some(Troop::MountedKnight),
        ..Answer::default()
    };
    assert!(held(GearKind::Sling, riders) >= 9, "riders");
}

/// Men of the enemy who get over a wall within a minute.
fn climbed(guarded: bool, seed: u32) -> usize {
    let (mut sim, piece) = front(WallPart::Wall);
    if guarded {
        guard(&mut sim, Troop::Spearman, GOAL);
    }
    shuffle(&mut sim, seed);
    let house = sim.add_building(0, Kind::House, 64, 54, 0, true);
    let foes = [60, 64, 68].map(|x| squad(&mut sim, 1, Troop::Spearman, (x, 73)));
    run(&mut sim, 10);
    let place = sim.squad(foes[1]).expect("a squad").anchor;
    let ladder = sim.put_gear(1, GearKind::Ladder, place, foes[1], piece);
    assert_eq!(use_gear(&mut sim, 1, ladder, piece), Reason::Ok);
    let mut seen: Vec<i32> = Vec::new();
    for step in 0..700 {
        if step == 120 {
            for foe in foes {
                order(&mut sim, 1, command::ATTACK_BUILDING, [foe, house, 0]);
            }
        }
        sim.tick();
        let men = sim.soldiers.iter().filter(|man| man.owner == 1);
        for man in men.filter(|man| sim.walls.up.contains(&man.id)) {
            if !seen.contains(&man.id) {
                seen.push(man.id);
            }
        }
    }
    seen.len()
}

#[test]
fn men_on_the_wall_push_ladders_over() {
    let open: usize = (0..3).map(|seed| climbed(false, seed)).sum();
    let guarded: usize = (0..3).map(|seed| climbed(true, seed)).sum();
    println!("climbed: {open} without, {guarded} against a squad");
    assert!(open >= 3 * 30, "{open}");
    assert!(guarded <= 3 * 14, "{guarded}");
}

/// Hit points of a squad before a wall with archers, with and without bees among those.
#[test]
fn bees_silence_archers_on_the_wall() {
    let left = |throws: bool| {
        let (mut sim, _) = front(WallPart::Wall);
        guard(&mut sim, Troop::Archer, GOAL);
        let foe = squad(&mut sim, 1, Troop::Spearman, (64, 69));
        order(&mut sim, 1, command::HOLD, [foe, 1, 0]);
        if throws {
            assert_eq!(bees(&mut sim, 1, foe, GOAL), Reason::Ok);
        }
        run(&mut sim, 120);
        let men = sim.soldiers.iter().filter(|man| man.owner == 1);
        men.map(|man| man.hp).sum::<i32>()
    };
    let (with, without) = (left(true), left(false));
    println!("left {with} with bees, {without} without");
    assert!(with >= 700, "{with}");
    assert!(without <= 400, "{without}");
}

/// Stones hit gear first, and a roof before what stands under it.
#[test]
fn stones_fall_on_the_roof_first_then_on_the_ram_then_on_men() {
    let (mut sim, gate) = front(WallPart::Gate);
    let up = guard(&mut sim, Troop::Spearman, GOAL);
    // Every manned piece throws its own load, so only the middle one is.
    let middle = |man: &auenzwist_sim::Soldier| man.pos.tile() == GOAL;
    sim.soldiers.retain(middle);
    let left: Vec<i32> = sim.soldiers.iter().map(|man| man.id).collect();
    assert!(left.len() >= 3, "{left:?}");
    sim.walls.up.retain(|id| left.contains(id));
    let crew = squad(&mut sim, 1, Troop::Sapper, (64, 80));
    let ram = sim.put_gear(1, GearKind::Ram, center((64, 65)), 0, gate);
    let roof = sim.put_gear(1, GearKind::Shelter, center((64, 65)), 0, 0);
    run(&mut sim, 120);
    let hp = |sim: &Sim, id| gear(sim, id).map(|gear| gear.hp);
    assert_eq!([hp(&sim, ram), hp(&sim, roof)], [Some(600), Some(400)]);
    assert_eq!(stones(&mut sim, 0, up, true), Reason::Ok);
    run(&mut sim, 180);
    assert_eq!([hp(&sim, ram), hp(&sim, roof)], [Some(600), Some(280)]);
    assert_eq!(stones(&mut sim, 0, up, false), Reason::Ok);
    run(&mut sim, 60);
    assert_eq!(hp(&sim, roof), Some(280));
    assert_eq!(
        men(&sim, crew),
        sim.squad(crew).expect("sappers").kind.data().figures as usize
    );
}

/// Hit points two loads of stones take from knights who are held below so many men above.
fn hurt_below(count: usize) -> i32 {
    let (mut sim, _) = front(WallPart::Wall);
    let up = guard(&mut sim, Troop::Spearman, GOAL);
    sim.soldiers.retain(|man| man.pos.tile() == GOAL);
    let left: Vec<i32> = sim.soldiers.iter().map(|man| man.id).collect();
    assert!(left.len() >= 3, "{left:?}");
    sim.walls.up.retain(|id| left.contains(id));
    assert_eq!(stones(&mut sim, 0, up, true), Reason::Ok);
    siege::keep_men(&mut sim, up, count);
    let foe = squad(&mut sim, 1, Troop::FootKnight, (64, 80));
    order(&mut sim, 1, command::HOLD, [foe, 1, 0]);
    let hp = |sim: &Sim| -> i32 {
        let men = sim.soldiers.iter().filter(|man| man.squad == foe);
        men.map(|man| man.hp).sum()
    };
    let before = hp(&sim);
    for _ in 0..130 {
        // Nobody steps out of the way.
        for man in sim.soldiers.iter_mut().filter(|man| man.squad == foe) {
            man.pos = center((64, 65));
        }
        sim.tick();
    }
    before - hp(&sim)
}

#[test]
fn stones_need_three_men_on_one_piece() {
    let (mut sim, _) = front(WallPart::Wall);
    let up = guard(&mut sim, Troop::Spearman, GOAL);
    let below = squad(&mut sim, 0, Troop::Spearman, (64, 58));
    assert_eq!(stones(&mut sim, 0, below, true), Reason::TooFewOnPiece);
    assert_eq!(stones(&mut sim, 0, up, true), Reason::Ok);
    siege::keep_men(&mut sim, up, 2);
    assert_eq!(stones(&mut sim, 0, up, true), Reason::TooFewOnPiece);
    let hurt = [1, 2, 3].map(hurt_below);
    println!("one, two and three men above: {hurt:?}");
    assert!(hurt[2] >= 120, "{hurt:?}");
    // Two men have nothing but their spears.
    assert!(hurt[1] <= hurt[2] / 3, "{hurt:?}");
}

/// Hit points ten archers take from spearmen on a wall in half a minute.
fn shot_on_the_wall(is_covered: bool, seed: u32) -> i32 {
    let (mut sim, _) = front(WallPart::Wall);
    let up = guard(&mut sim, Troop::Spearman, GOAL);
    if is_covered {
        let place = sim.squad(up).expect("a squad").anchor;
        sim.put_gear(0, GearKind::Shelter, place, up, 0);
    }
    shuffle(&mut sim, seed);
    let foe = squad(&mut sim, 1, Troop::Archer, (64, 71));
    order(&mut sim, 1, command::ATTACK_SQUAD, [foe, up, 0]);
    let before: i32 = sim.soldiers.iter().map(|man| man.hp).sum();
    run(&mut sim, 200);
    before - sim.soldiers.iter().map(|man| man.hp).sum::<i32>()
}

/// A roof keeps most arrows off above too, but not as well as on the ground.
#[test]
fn a_quarter_of_the_arrows_gets_through_a_roof_on_a_wall() {
    let sum = |is_covered| (0..8).map(|seed| shot_on_the_wall(is_covered, seed)).sum();
    let (open, covered): (i32, i32) = (sum(false), sum(true));
    println!("{open} in the open, {covered} under a roof");
    let percent = covered * 100 / open;
    assert!((28..=45).contains(&percent), "{percent} %");
}

/// A small gate lets only its own men out, whatever anybody orders.
#[test]
fn a_postern_is_for_its_owner_only() {
    let (mut sim, piece) = front(WallPart::Wall);
    let own = squad(&mut sim, 0, Troop::Spearman, (64, 58));
    let foe = squad(&mut sim, 1, Troop::Spearman, (64, 90));
    let before = sim.players[0].goods;
    let tile = auenzwist_sim::pack_tile(GOAL);
    let answer = order(&mut sim, 0, command::BUILD_POSTERN, [tile, 0, 0]);
    assert_eq!(answer, Reason::Ok);
    let mut paid = before;
    paid[0] -= 10;
    paid[1] -= 20;
    assert_eq!(sim.players[0].goods, paid);
    run(&mut sim, 101);
    assert_eq!(sim.piece(piece).expect("it stands").part, WallPart::Gate);
    for mode in 0..3 {
        let answer = order(&mut sim, 0, command::SET_GATE, [piece, mode, 0]);
        assert_eq!(answer, Reason::UnknownTarget);
    }
    let on = walls::tile(&sim, GOAL);
    assert!(sim.view(0)[on] > 0 && sim.view(1)[on] == 0);
    assert_eq!(walls::send(&mut sim, 0, own, (64, 72)), Reason::Ok);
    run(&mut sim, 250);
    assert!(
        sim.soldiers
            .iter()
            .filter(|man| man.owner == 0)
            .all(|man| man.pos.tile().1 > 64)
    );
    assert_eq!(men(&sim, foe), 12);
}

/// Each side waits for its own fires and swarms only. Otherwise a jar of pitch behind the own
/// ram, or a basket behind the wall, would keep the other side from its answer.
#[test]
fn a_throw_of_the_enemy_beside_a_place_does_not_close_it() {
    let (mut sim, _) = front(WallPart::Wall);
    let up = guard(&mut sim, Troop::Spearman, GOAL);
    let foe = squad(&mut sim, 1, Troop::Spearman, (64, 71));
    run(&mut sim, 5);
    assert_eq!(pitch(&mut sim, 1, foe, (64, 68)), Reason::Ok);
    assert_eq!(pitch(&mut sim, 1, foe, (66, 68)), Reason::BurnedJustNow);
    assert_eq!(pitch(&mut sim, 0, up, (64, 66)), Reason::Ok);
    assert_eq!(pitch(&mut sim, 0, up, (66, 66)), Reason::BurnedJustNow);
    assert_eq!(bees(&mut sim, 0, up, (66, 64)), Reason::Ok);
    assert_eq!(bees(&mut sim, 0, up, (64, 64)), Reason::BeesStillHere);
    assert_eq!(bees(&mut sim, 1, foe, (64, 66)), Reason::Ok);
    assert_eq!(bees(&mut sim, 1, foe, (66, 66)), Reason::BeesStillHere);
}
