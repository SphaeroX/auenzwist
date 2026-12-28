//! Ladders join ground and hostile crown for a while.
#[path = "common/siege.rs"]
mod siege;
#[path = "common/walls.rs"]
mod walls;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{Kind, Reason, Troop, command};
use auenzwist_sim::math::Point;
use auenzwist_sim::path::FAR;
use auenzwist_sim::siege::GearKind;
use auenzwist_sim::walls::WallPart;
use siege::{GOAL, front, gear, guard, keep_men, men, men_up};
use walls::{assert_nobody_in_walls, order, run, send, squad, way};

const FOOT: walls::Tile = (64, 65);

/// Whether men of side 1 get from the ground before the wall onto it.
fn leads_up(sim: &Sim) -> bool {
    sim.view(1)[walls::tile(sim, GOAL)] > 0 && way(sim, 1, FOOT, GOAL) != FAR
}

/// A ladder against the middle of the wall, raised without a crew.
fn lean(sim: &mut Sim, piece: i32) -> i32 {
    let id = sim.put_gear(1, GearKind::Ladder, siege::center(FOOT), 0, piece);
    assert!(sim.raise_ladder(id));
    id
}

#[test]
fn an_empty_ladder_falls_after_the_planned_time() {
    for (count, ticks) in [(1, 240), (2, 120), (3, 80), (4, 60)] {
        let (mut sim, piece) = front(WallPart::Wall);
        let up = guard(&mut sim, Troop::Spearman, GOAL);
        let id = lean(&mut sim, piece);
        // So many stay on the piece, the others leave the wall.
        let tile = Point::tile_center(GOAL.0, GOAL.1).tile();
        let mut left = count;
        let gone: Vec<i32> = sim
            .soldiers
            .iter()
            .filter(|man| man.squad == up)
            .filter(|man| {
                let stays = man.pos.tile() == tile && left > 0;
                left -= i32::from(stays);
                !stays
            })
            .map(|man| man.id)
            .collect();
        sim.soldiers.retain(|man| !gone.contains(&man.id));
        sim.walls.up.retain(|man| !gone.contains(man));
        order(&mut sim, 0, command::HOLD, [up, 1, 0]);
        // A man near the foot keeps it from being given up.
        let near = squad(&mut sim, 1, Troop::Sapper, (64, 68));
        keep_men(&mut sim, near, 1);
        order(&mut sim, 1, command::HOLD, [near, 1, 0]);
        let since = sim.tick;
        while gear(&sim, id).is_some() && sim.tick - since < 400 {
            assert!(leads_up(&sim), "it still leads up");
            sim.tick();
        }
        assert_eq!(sim.tick - since, ticks, "{count} men push");
        assert!(!leads_up(&sim), "closed in the same step");
    }
}

#[test]
fn only_its_own_side_climbs_a_ladder_and_only_there() {
    let (mut sim, piece) = front(WallPart::Wall);
    assert!(!leads_up(&sim));
    lean(&mut sim, piece);
    assert!(leads_up(&sim));
    let beside = (GOAL.0 + 1, GOAL.1);
    // Up there it goes on along the crown, but not straight up from elsewhere.
    let from_beside = way(&sim, 1, (beside.0, beside.1 + 1), beside);
    assert!(from_beside > 20, "{from_beside}");
    let guard = way(&sim, 0, FOOT, GOAL);
    let without = {
        let (sim, _) = front(WallPart::Wall);
        way(&sim, 0, FOOT, GOAL)
    };
    assert_eq!(guard, without, "nothing changes for the owner of the wall");
}

#[test]
fn the_crew_brings_and_raises_it_and_climbs_one_by_one() {
    let (mut sim, piece) = front(WallPart::Wall);
    let (crew, id) = siege::bring(&mut sim, GearKind::Ladder, Troop::Spearman, (64, 71), piece);
    let mut ups = Vec::new();
    let mut raised = None;
    for _ in 0..500 {
        sim.tick();
        assert_nobody_in_walls(&sim);
        if gear(&sim, id).is_some_and(auenzwist_sim::siege::Gear::is_standing) {
            raised.get_or_insert(sim.tick);
        }
        let now = men_up(&sim, 1, crew);
        while ups.len() < now {
            ups.push(sim.tick);
        }
    }
    assert!(raised.is_some());
    assert_eq!(ups.len(), 12, "all climb");
    for pair in ups.windows(2) {
        assert!(pair[1] - pair[0] >= 10, "one man a second: {ups:?}");
    }
}

#[test]
fn men_above_stay_when_it_falls_and_climbers_are_hurt() {
    let (mut sim, piece) = front(WallPart::Wall);
    let (crew, id) = siege::bring(&mut sim, GearKind::Ladder, Troop::Spearman, (64, 71), piece);
    for _ in 0..1000 {
        if men_up(&sim, 1, crew) < 7 {
            sim.tick();
        }
    }
    let climbers: Vec<i32> = {
        let ladder = gear(&sim, id).expect("a ladder");
        let recent = ladder.climbers.iter();
        recent
            .filter(|climber| sim.tick + 1 - climber.1 < 40)
            .map(|climber| climber.0)
            .collect()
    };
    assert!((3..=4).contains(&climbers.len()), "{climbers:?}");
    let was_up = sim.walls.up.clone();
    sim.push_ladder(id, 10_000);
    sim.tick();
    assert!(gear(&sim, id).is_none());
    for man in was_up {
        let is_up = sim.walls.up.contains(&man);
        assert_eq!(is_up, !climbers.contains(&man), "{man}");
        let hp = sim.soldiers.iter().find(|other| other.id == man);
        let hp = hp.expect("nobody dies of it").hp;
        assert_eq!(hp, if climbers.contains(&man) { 30 } else { 60 });
    }
    // They find the stairs of the wall and get to the ground behind it.
    assert_ne!(way(&sim, 1, GOAL, (64, 60)), FAR);
    run(&mut sim, 100);
    assert_nobody_in_walls(&sim);
    assert_eq!(men(&sim, crew), 12);
}

#[test]
fn a_ladder_leads_an_army_over_the_wall() {
    let (mut sim, piece) = front(WallPart::Wall);
    // A closed yard, so that there is no way around.
    walls::ring(&mut sim, 0, (64, 56), 8, WallPart::Wall);
    let piece = sim
        .walls
        .pieces
        .iter()
        .find(|other| other.id == piece)
        .map_or_else(|| walls::piece_at(&sim, GOAL), |piece| piece.id);
    let house = sim.add_building(0, Kind::House, 64, 56, 0, true);
    lean(&mut sim, piece);
    let spears = squad(&mut sim, 1, Troop::Spearman, (64, 70));
    let answer = order(&mut sim, 1, command::ATTACK_BUILDING, [spears, house, 0]);
    assert_eq!(answer, Reason::Ok);
    run(&mut sim, 900);
    assert!(sim.building(house).is_none_or(|house| house.hp < 200));
    assert!(sim.walls.rubble.is_empty(), "no wall was broken");
}

#[test]
fn a_squad_can_be_sent_up_a_ladder() {
    let (mut sim, piece) = front(WallPart::Wall);
    let spears = squad(&mut sim, 1, Troop::Spearman, (64, 70));
    lean(&mut sim, piece);
    assert_eq!(send(&mut sim, 1, spears, (66, 64)), Reason::Ok);
    run(&mut sim, 500);
    assert_eq!(men_up(&sim, 1, spears), 12);
}
