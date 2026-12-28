//! Once a ladder leans, a squad told to attack men on the wall goes up and gets at them,
//! wherever they stand on it, and whether the wall has a breach or not.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Reason, Troop, command};
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use siege::{front, men, men_up};
use walls::{level, order, piece_at, ring, run, send, squad};

/// A ladder that already leans against a piece, raised by nobody.
fn lean(sim: &mut Sim, at: walls::Tile, foot: walls::Tile) {
    let piece = piece_at(sim, at);
    let id = sim.put_gear(1, GearKind::Ladder, siege::center(foot), 0, piece);
    assert!(sim.raise_ladder(id));
}

fn hit_points(sim: &Sim, squad: i32) -> i32 {
    let men = sim.soldiers.iter().filter(|man| man.squad == squad);
    men.map(|man| man.hp).sum()
}

/// Two squads against one above. What is left of that after two minutes, of a hundred, and how
/// many men got up at most.
fn attack(sim: &mut Sim, foes: &[i32], up: i32) -> (i32, usize) {
    let whole = hit_points(sim, up);
    for &foe in foes {
        let answer = order(sim, 1, command::ATTACK_SQUAD, [foe, up, 0]);
        assert_eq!(answer, Reason::Ok);
    }
    let mut most = 0;
    for _ in 0..1200 {
        sim.tick();
        let now = foes.iter().map(|&foe| men_up(sim, 1, foe)).sum();
        most = most.max(now);
    }
    (hit_points(sim, up) * 100 / whole, most)
}

/// Beside it, not above it: those would push it over.
#[test]
fn men_go_up_a_ladder_to_whoever_stands_beside_it() {
    for east in [3, 5, 9] {
        // One man a second comes up, under arrows all the while.
        for (kind, count) in [(Troop::Spearman, 4), (Troop::FootKnight, 2)] {
            let (mut sim, _) = front(WallPart::Wall);
            let up = siege::guard(&mut sim, Troop::Archer, (64 + east, 64));
            let foes = (0..count).map(|at| squad(&mut sim, 1, kind, (60 + 3 * at, 71)));
            let foes: Vec<i32> = foes.collect();
            run(&mut sim, 10);
            lean(&mut sim, (64, 64), (64, 65));
            let (left, most) = attack(&mut sim, &foes, up);
            println!("{kind:?}, {east} tiles beside it: {left} % left, {most} up");
            assert!(left <= 50, "{kind:?}, {east}: {left} % left, {most} up");
        }
    }
}

/// In a closed ring there is no other way in than the ladder, with a breach there are two.
#[test]
fn a_squad_gets_into_a_ring_over_a_ladder_or_through_a_breach() {
    for has_breach in [false, true] {
        for east in [0, 3, 6] {
            let mut sim = level(128);
            ring(&mut sim, 0, (64, 64), 7, WallPart::Wall);
            let up = squad(&mut sim, 0, Troop::Archer, (64, 66));
            assert_eq!(send(&mut sim, 0, up, (64 + east, 71)), Reason::Ok);
            run(&mut sim, 250);
            assert_eq!(men_up(&sim, 0, up), men(&sim, up));
            let foes = [62, 66].map(|x| squad(&mut sim, 1, Troop::Spearman, (x, 77)));
            let bows = squad(&mut sim, 1, Troop::Archer, (64, 80));
            run(&mut sim, 10);
            if has_breach {
                for x in 58..=60 {
                    let piece = piece_at(&sim, (x, 71));
                    sim.hurt_wall(piece, 10_000);
                }
            }
            lean(&mut sim, (64, 71), (64, 72));
            let (left, most) = attack(&mut sim, &[foes[0], foes[1], bows], up);
            println!("breach {has_breach}, {east}: {left} % left, {most} up");
            assert!(left <= 50, "breach {has_breach}, {east}: {left} %, {most}");
        }
    }
}

/// The other way round: men who hold the wall go for whoever came up a ladder.
#[test]
fn defenders_below_go_up_to_whoever_came_over_the_wall() {
    let (mut sim, piece) = front(WallPart::Wall);
    let (crew, _) = siege::bring(&mut sim, GearKind::Ladder, Troop::Spearman, (64, 71), piece);
    run(&mut sim, 400);
    assert!(men_up(&sim, 1, crew) >= 10);
    let own = [58, 70].map(|x| squad(&mut sim, 0, Troop::FootKnight, (x, 50)));
    run(&mut sim, 5);
    let whole = hit_points(&sim, crew);
    for id in own {
        let answer = order(&mut sim, 0, command::ATTACK_SQUAD, [id, crew, 0]);
        assert_eq!(answer, Reason::Ok);
    }
    run(&mut sim, 900);
    let left = hit_points(&sim, crew);
    assert!(left <= whole / 2, "{left} of {whole}");
}

/// The nearest of the men was still in the yard when the archers set out. When he is up as well,
/// there is a way to them again, only a tile further.
#[test]
fn archers_follow_men_who_leave_the_yard_for_the_wall() {
    let mut sim = level(128);
    ring(&mut sim, 0, (64, 64), 7, WallPart::Wall);
    let own = squad(&mut sim, 0, Troop::Spearman, (64, 68));
    assert_eq!(send(&mut sim, 0, own, (64, 71)), Reason::Ok);
    run(&mut sim, 200);
    siege::keep_men(&mut sim, own, 4);
    let foe = squad(&mut sim, 1, Troop::Archer, (100, 71));
    let men = sim.soldiers.iter().filter(|man| man.squad == own);
    let last = men.map(|man| man.id).next_back().expect("a man");
    let answer = order(&mut sim, 1, command::ATTACK_SQUAD, [foe, own, 0]);
    assert_eq!(answer, Reason::Ok);
    // For a while he is below, then he stands beside the others.
    for step in 0..20 {
        let man = sim.soldiers.iter_mut().find(|man| man.id == last);
        man.expect("he lives").pos = siege::center((66, 70));
        sim.walls.up.retain(|&id| id != last);
        run(&mut sim, i32::from(step < 19));
    }
    let man = sim.soldiers.iter_mut().find(|man| man.id == last);
    man.expect("he lives").pos = siege::center((66, 71));
    sim.walls.up.push(last);
    sim.walls.up.sort_unstable();
    run(&mut sim, 600);
    let anchor = sim.squad(foe).expect("archers").anchor;
    assert!(anchor.tile().0 < 84, "they stand at {:?}", anchor.tile());
}

/// Whoever says the same again does not keep his men from their work.
#[test]
fn told_again_a_crew_goes_on_raising_its_ladder() {
    let (mut sim, piece) = front(WallPart::Wall);
    let (_, ladder) = siege::bring(&mut sim, GearKind::Ladder, Troop::Spearman, (64, 71), piece);
    for _ in 0..60 {
        run(&mut sim, 10);
        if siege::gear(&sim, ladder).is_some_and(|gear| !gear.is_standing()) {
            assert_eq!(siege::use_gear(&mut sim, 1, ladder, piece), Reason::Ok);
        }
    }
    let is_up = siege::gear(&sim, ladder).is_some_and(auenzwist_sim::siege::Gear::is_standing);
    assert!(is_up, "it leans against the wall");
}
