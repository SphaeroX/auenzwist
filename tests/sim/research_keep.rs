//! The keep: a castle falls only with the last man of its garrison.
//! `docs/research/Task_18-research.md`, section 5.2, F5a.

#[path = "common/field_with_research.rs"]
mod common;
#[path = "common/stronghold.rs"]
mod stronghold;

use auenzwist_sim::Sim;
use auenzwist_sim::data::{
    DECAY_FROM, EventKind, Formation, MINUTE, Movement, Reason, Troop, command,
};
use auenzwist_sim::math::UNIT;
use auenzwist_sim::research::Advance;
use common::{at, grant, grass, men, problem, run};
use stronghold::{drawn, forged};

const ART: [Advance; 5] = [
    Advance::MasonsLodge,
    Advance::Portcullis,
    Advance::Moat,
    Advance::Hoardings,
    Advance::Keep,
];

fn order(sim: &mut Sim, player: i32, squad: i32, goes_in: i32) -> Reason {
    let planned = sim.plan_siege(player, command::GARRISON, [squad, goes_in, 0, 0]);
    let done = sim.command(player, command::GARRISON, squad, goes_in, 0, 0);
    assert_eq!(done, planned, "the preview tells the truth");
    done
}

/// Who is free to work, as the display shows it.
fn free_people(sim: &mut Sim) -> i32 {
    sim.snapshot()[10 + 7]
}

/// A squad right before the gate of its castle.
fn guard(sim: &mut Sim, player: usize, kind: Troop) -> i32 {
    let (x, y) = sim.map.castles[player];
    sim.spawn_squad(player, kind, at(x + 3, y + 8))
}

fn field() -> Sim {
    let mut sim = grass(3);
    for player in 0..2 {
        grant(&mut sim, player, &ART);
        sim.players[player].goods = [500; 5];
    }
    sim
}

fn garrisoned(kind: Troop) -> (Sim, i32) {
    let mut sim = field();
    let id = guard(&mut sim, 0, kind);
    assert_eq!(order(&mut sim, 0, id, 1), Reason::Ok);
    (sim, id)
}

fn castle_hp(sim: &Sim, player: usize) -> Option<i32> {
    sim.castle(player).map(|castle| castle.hp)
}

fn set_castle(sim: &mut Sim, player: usize, hp: i32) {
    let id = sim.castle(player).expect("castle").id;
    let castle = sim.buildings.iter_mut().find(|b| b.id == id);
    castle.expect("castle").hp = hp;
}

/// Men and their hit points in the keep of a player.
fn inside(sim: &Sim, player: usize) -> Option<(usize, i32)> {
    let bastions = &sim.research.as_ref().expect("research").bastions;
    let mut all = bastions.garrisons.iter();
    let garrison = all.find(|one| one.owner == player)?;
    Some((
        garrison.men.len(),
        garrison.men.iter().map(|man| man.hp).sum(),
    ))
}

#[test]
fn a_squad_moves_in_and_comes_out_as_it_was() {
    let mut sim = field();
    let id = guard(&mut sim, 0, Troop::Spearman);
    sim.command(
        0,
        command::SET_FORMATION,
        id,
        Formation::ShieldWall.id(),
        0,
        0,
    );
    sim.squads[0].morale = 63;
    sim.soldiers[2].hp = 17;
    let before: Vec<(i32, i32)> = men(&sim, id).map(|man| (man.id, man.hp)).collect();
    assert_eq!(order(&mut sim, 0, id, 1), Reason::Ok);
    assert!(sim.squads.is_empty() && sim.soldiers.is_empty());
    assert_eq!(inside(&sim, 0), Some((12, 11 * 60 + 17)));
    // Nobody recovers in there.
    run(&mut sim, 200);
    assert_eq!(inside(&sim, 0), Some((12, 11 * 60 + 17)));
    assert_eq!(problem(&sim), None);

    let other = guard(&mut sim, 0, Troop::Archer);
    assert!(other > id);
    assert_eq!(order(&mut sim, 0, id, 0), Reason::Ok);
    let after: Vec<(i32, i32)> = men(&sim, id).map(|man| (man.id, man.hp)).collect();
    assert_eq!(after, before);
    let squad = sim.squad(id).expect("the same squad");
    assert_eq!((squad.morale, squad.formation), (63, Formation::ShieldWall));
    assert_eq!(inside(&sim, 0), None);
    assert_eq!(problem(&sim), None);
    // It obeys as before.
    let (x, y) = sim.map.castles[0];
    let to = at(x + 3, y + 16);
    sim.command(0, command::MOVE, id, to.x, to.y, 0);
    run(&mut sim, 200);
    assert!(sim.squad(id).expect("squad").anchor.within(to, UNIT));
}

#[test]
fn it_is_refused_for_good_reasons() {
    let mut sim = field();
    let riders = guard(&mut sim, 0, Troop::MountedKnight);
    assert_eq!(order(&mut sim, 0, riders, 1), Reason::UnknownTarget);
    let (x, y) = sim.map.castles[0];
    let far = sim.spawn_squad(0, Troop::Spearman, at(x + 3, y + 18));
    assert_eq!(order(&mut sim, 0, far, 1), Reason::NotNearCastle);
    let mut sim = field();
    let few = guard(&mut sim, 0, Troop::Spearman);
    sim.soldiers.truncate(3);
    assert_eq!(order(&mut sim, 0, few, 1), Reason::TooFewMen);
    assert_eq!(order(&mut sim, 1, few, 1), Reason::NotYours);
    assert_eq!(order(&mut sim, 0, few, 2), Reason::UnknownTarget);
    let (mut sim, id) = garrisoned(Troop::Spearman);
    let second = guard(&mut sim, 0, Troop::Spearman);
    assert_eq!(order(&mut sim, 0, second, 1), Reason::OnlyOne);
    assert_eq!(order(&mut sim, 0, second, 0), Reason::UnknownTarget);
    set_castle(&mut sim, 0, 0);
    assert_eq!(order(&mut sim, 0, id, 0), Reason::NotReady);

    sim.research.as_mut().expect("research").houses[1].known = 0;
    let theirs = guard(&mut sim, 1, Troop::Spearman);
    assert_eq!(order(&mut sim, 1, theirs, 1), Reason::NotResearched);
    let mut plain = Sim::without_opponent(7);
    let id = guard(&mut plain, 0, Troop::Spearman);
    assert_eq!(order(&mut plain, 0, id, 1), Reason::UnknownTarget);
}

/// The oracle: whoever is in there does not work on the side.
#[test]
fn as_many_people_are_free_before_and_after() {
    let mut sim = field();
    let id = guard(&mut sim, 0, Troop::Spearman);
    sim.players[0].residents = 40;
    let free = free_people(&mut sim);
    order(&mut sim, 0, id, 1);
    assert_eq!(free_people(&mut sim), free);
    order(&mut sim, 0, id, 0);
    assert_eq!(free_people(&mut sim), free);
}

/// The oracle: twelve spearmen are good for exactly 720 points.
#[test]
fn twelve_spearmen_hold_exactly_as_long_as_they_have_blood() {
    for (harm, stands) in [(719, true), (720, false)] {
        let (mut sim, _) = garrisoned(Troop::Spearman);
        set_castle(&mut sim, 0, 100);
        let castle = sim.castle(0).expect("castle").id;
        let (residents, fallen) = (sim.players[0].residents, sim.players[0].fallen);
        sim.hurt_castle(0, 100);
        run(&mut sim, 1);
        assert_eq!(
            (castle_hp(&sim, 0), inside(&sim, 0)),
            (Some(0), Some((12, 720)))
        );
        let told = |sim: &Sim| {
            let news = sim.events.iter();
            news.filter(|event| event.kind == EventKind::KeepHolds && event.owner == 0)
                .count()
        };
        assert_eq!(told(&sim), 1);
        // In blows that do not fit the men.
        for _ in 0..harm / 50 {
            sim.hurt_castle(0, 50);
        }
        sim.hurt_castle(0, harm % 50);
        run(&mut sim, 1);
        assert_eq!(sim.winner, (!stands).then_some(1));
        let dead = if stands { 11 } else { 12 };
        assert_eq!(sim.players[0].fallen, fallen + dead);
        assert_eq!(sim.players[0].residents, residents - dead);
        assert_eq!(sim.buildings.iter().any(|b| b.id == castle), stands);
        if stands {
            assert_eq!(inside(&sim, 0), Some((1, 1)));
            assert_eq!(problem(&sim), None);
        }
    }
}

/// The oracle: nobody has to be told to go on.
#[test]
fn an_attack_goes_on_after_the_walls_are_down() {
    let (mut sim, _) = garrisoned(Troop::Archer);
    let (x, y) = sim.map.castles[0];
    set_castle(&mut sim, 0, 60);
    let foe = sim.spawn_squad(1, Troop::Spearman, at(x + 3, y + 12));
    let castle = sim.castle(0).expect("castle").id;
    let done = sim.command(1, command::ATTACK_BUILDING, foe, castle, 0, 0);
    assert_eq!(done, Reason::Ok);
    let mut reached = None;
    for _ in 0..3000 {
        for man in &mut sim.soldiers {
            man.hp = man.kind.data().hp;
        }
        sim.tick();
        if castle_hp(&sim, 0) == Some(0) {
            reached.get_or_insert(sim.tick);
        }
        if sim.winner.is_some() {
            break;
        }
    }
    let reached = reached.expect("the walls fell first");
    assert_eq!(sim.winner, Some(1));
    assert!(sim.tick > reached + 20, "the garrison held for a while");
}

#[test]
fn a_ruin_shoots_and_stores_but_nobody_moves_to_it() {
    let (mut sim, id) = garrisoned(Troop::Spearman);
    set_castle(&mut sim, 0, 0);
    sim.players[0].goods[0] = 30;
    assert_ne!(sim.movement(0), Movement::Arriving);
    let (x, y) = sim.map.castles[0];
    let foe = sim.spawn_squad(1, Troop::Spearman, at(x + 3, y + 13));
    common::hold(&mut sim, 1, foe);
    run(&mut sim, 100);
    assert!(common::life(&sim, foe, Troop::Spearman) < 100, "it shoots");
    assert!(sim.winner.is_none());
    sim.soldiers.clear();
    sim.squads.clear();
    // Sappers put a roof over their heads again, then they may leave.
    let crew = guard(&mut sim, 0, Troop::Sapper);
    let castle = sim.castle(0).expect("castle").id;
    let done = sim.command(0, command::ATTACK_BUILDING, crew, castle, 0, 0);
    assert_eq!(done, Reason::Ok);
    run(&mut sim, 150);
    assert!(castle_hp(&sim, 0) > Some(0));
    assert_eq!(order(&mut sim, 0, id, 0), Reason::Ok);
}

#[test]
fn whoever_has_a_garrison_wins_when_both_castles_fall() {
    for holder in 0..2 {
        let mut sim = field();
        let id = guard(&mut sim, holder, Troop::Spearman);
        assert_eq!(order(&mut sim, holder as i32, id, 1), Reason::Ok);
        for player in 0..2 {
            set_castle(&mut sim, player, 10);
            sim.hurt_castle(player, 10);
        }
        run(&mut sim, 1);
        assert_eq!(sim.winner, Some(holder));
    }
}

/// Every match ends: the decay goes on with the men, and that takes five minutes at most.
#[test]
fn decay_wears_down_the_strongest_garrison_as_well() {
    let mut ends = Vec::new();
    for has_garrison in [false, true] {
        let mut sim = field();
        if has_garrison {
            for player in 0..2 {
                let id = guard(&mut sim, player, Troop::ShieldBearer);
                assert_eq!(order(&mut sim, player as i32, id, 1), Reason::Ok);
            }
        }
        sim.tick = DECAY_FROM - 10;
        while sim.winner.is_none() {
            assert!(sim.tick < DECAY_FROM + 30 * MINUTE, "it never ends");
            for player in 0..2 {
                sim.players[player].goods = [500; 5];
            }
            sim.tick();
        }
        ends.push(sim.tick);
    }
    let later = ends[1] - ends[0];
    assert!(later > 0 && later <= 5 * MINUTE, "{later}");
}

/// Troops with the most hit points are no stronger than the plan says.
#[test]
fn no_garrison_has_more_than_a_thousand_and_forty_points() {
    let on_foot = Troop::ALL
        .iter()
        .filter(|kind| **kind != Troop::MountedKnight);
    let strongest = on_foot.map(|kind| kind.data().hp * kind.data().figures);
    assert_eq!(strongest.max(), Some(1040));
}

#[test]
fn mercenaries_stay_mercenaries_and_arms_stay_arms() {
    let mut sim = field();
    grant(
        &mut sim,
        0,
        &[
            Advance::MarketOrder,
            Advance::Staple,
            Advance::EscortRight,
            Advance::Exchange,
            Advance::HiredTroops,
        ],
    );
    let id = guard(&mut sim, 0, Troop::Spearman);
    let hired: Vec<i32> = men(&sim, id).map(|man| man.id).collect();
    sim.research.as_mut().expect("research").commerce.hired = hired.clone();
    sim.trade.armed = hired.clone();
    let free = free_people(&mut sim);
    order(&mut sim, 0, id, 1);
    run(&mut sim, MINUTE);
    assert_eq!(
        sim.research.as_ref().expect("research").commerce.hired,
        hired
    );
    assert_eq!(sim.trade.armed, hired);
    assert_eq!(problem(&sim), None);
    let residents = sim.players[0].residents;
    assert!(free_people(&mut sim) >= free);
    set_castle(&mut sim, 0, 1);
    sim.hurt_castle(0, 1 + 60);
    run(&mut sim, 1);
    assert_eq!(
        sim.players[0].residents, residents,
        "his people lost nobody"
    );
    assert_eq!(
        sim.research.as_ref().expect("research").commerce.hired,
        hired[1..]
    );
}

#[test]
fn it_is_saved_while_it_holds_out_and_forged_ones_are_refused() {
    let (mut sim, _) = drawn(&ART);
    let id = guard(&mut sim, 0, Troop::Spearman);
    assert_eq!(order(&mut sim, 0, id, 1), Reason::Ok);
    set_castle(&mut sim, 0, 20);
    sim.hurt_castle(0, 100);
    run(&mut sim, 5);
    let save = sim.save();
    let mut loaded = Sim::load(&save).expect("sound");
    for _ in 0..20 {
        for sim in [&mut sim, &mut loaded] {
            sim.hurt_castle(0, 30);
            run(sim, 10);
        }
        assert_eq!(loaded.save(), sim.save());
    }
    assert_eq!(inside(&sim, 0), Some((1, 40)));
    // Mark, no hoardings, no outworks, one garrison: owner, squad, kind, formation, morale,
    // count, and each man with number and hit points.
    type Change<'a> = &'a dyn Fn(&mut [i32]);
    let changes: [Change; 8] = [
        &|one| one[0] = 1,
        &|one| one[1] = 999_999,
        &|one| one[2] = Troop::MountedKnight.id(),
        &|one| one[4] = 101,
        &|one| one[6] = one[8],
        &|one| one[6] = 999_999,
        &|one| one[7] = 0,
        &|one| one[7] = 61,
    ];
    for (at, change) in changes.into_iter().enumerate() {
        let bad = forged(&save, 2, |words| {
            let start = words.windows(4).position(|w| w == [-7, 0, 0, 1]);
            change(&mut words[start.expect("the block") + 4..]);
        });
        assert!(Sim::load(&bad).is_err(), "change {at}");
    }
}
