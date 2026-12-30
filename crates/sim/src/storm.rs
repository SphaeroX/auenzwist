//! How the army of the computer breaks a wall. The judgement is
//! in `assault.rs`; here it meets the land and becomes orders.

use crate::assault::{Host, Spot, archer_fire, breach_ticks, first_choice, prefers_ram, ram_ticks};
use crate::data::{MINUTE, Order, Reason, Troop, command};
use crate::field::FieldKey;
use crate::lines::pack_tile;
use crate::math::{Point, UNIT};
use crate::opponent::{Opponent, host};
use crate::path::{NEIGHBOURS, STEP, walkable_line};
use crate::siege::{CREW_MIN, GearKind};
use crate::sight::SeenWall;
use crate::sim::{Foe, Sim, Squad};

/// Nobody waits longer for a ram.
const LONGEST_WAIT: i32 = 2 * MINUTE;
/// So near to its piece a ram is at work.
const AT_WALL: i32 = 2 * UNIT;
/// Whoever comes so near to a squad at the wall is met.
const SALLY: i32 = 4 * UNIT;

impl Opponent {
    /// Sends a squad against a building, or against the wall that shuts it off.
    pub(crate) fn storm(&self, sim: &mut Sim, id: i32, target: i32) {
        let ram = self.ram_on_its_way(sim);
        if ram.as_ref().is_some_and(|(crew, _)| *crew == id) {
            return;
        }
        let spot = self.breach(sim, id, target);
        if let Some(spot) = spot {
            let is_coming = ram.is_some_and(|(_, is_there)| !is_there);
            if is_coming || self.sends_ram(sim, &spot) {
                return;
            }
            if self.order_breach(sim, id, spot.id) {
                return;
            }
        }
        self.order(sim, command::ATTACK_BUILDING, id, target, 0);
    }

    /// Where a squad breaks through on its way to a building: with the others if they are at it
    /// already. `None` if there is a way, or if the nearest breach has to do.
    fn breach(&self, sim: &mut Sim, id: i32, target: i32) -> Option<Spot> {
        if !self.data(sim).seeks_weak_spot || sim.hostile_walls(self.player()).next().is_none() {
            return None;
        }
        let at = sim.squad_index(id)?;
        if sim.has_way_to(at, Foe::Building(target)) {
            return None;
        }
        let begun = self.begun(sim);
        let spots = self.spots(sim, id, target);
        let common = spots.iter().find(|spot| Some(spot.id) == begun);
        common
            .or_else(|| first_choice(&self.army(sim), &spots, None))
            .copied()
    }

    /// The piece that others of the campaign are at.
    fn begun(&self, sim: &Sim) -> Option<i32> {
        let squads = self.campaign().iter().filter_map(|&id| sim.squad(id));
        let mut goals = squads.filter_map(|squad| match squad.goal {
            Some(Foe::Wall(piece)) if squad.order == Order::Attack => Some(piece),
            _ => sim.own_ram(squad.id).map(|ram| ram.goal),
        });
        goals.find(|&piece| self.sees_piece(sim, piece).is_some())
    }

    fn sees_piece(&self, sim: &Sim, id: i32) -> Option<SeenWall> {
        sim.hostile_walls(self.player()).find(|wall| wall.id == id)
    }

    fn army(&self, sim: &Sim) -> Host {
        host(sim, |squad| self.campaign().contains(&squad.id))
    }

    /// Pieces between a squad and a building with one side that it gets to and one that leads on.
    fn spots(&self, sim: &mut Sim, id: i32, target: i32) -> Vec<Spot> {
        let me = self.player();
        let walk = sim.walk();
        let Some(from) = sim.squad(id).and_then(|squad| walk.tile_of(squad.anchor)) else {
            return Vec::new();
        };
        let ground = sim.ground();
        let place = |tile: usize| ground.place(0, tile);
        let (here, there) = (ground.isles_from(place(from)), sim.lands_around(target));
        let sides: Vec<(SeenWall, Vec<usize>)> = sim
            .hostile_walls(me)
            .filter_map(|wall| {
                let (x, y) = walk.place_of(wall.tile);
                let near: Vec<usize> = NEIGHBOURS[..4]
                    .iter()
                    .filter_map(|(dx, dy)| walk.index(x + dx, y + dy))
                    .filter(|&tile| walk[tile] > 0 && !walk.is_crown_at(walk.center(tile)))
                    .collect();
                let leads_on = near
                    .iter()
                    .any(|&tile| there.contains(&ground.isle(place(tile))));
                let mut before = near;
                before.retain(|&tile| here.contains(&ground.isle(place(tile))));
                (leads_on && !before.is_empty()).then_some((wall, before))
            })
            .collect();
        let field = sim.field(FieldKey::Tile(from));
        sides
            .into_iter()
            .filter_map(|(wall, before)| {
                let ways = before.into_iter().map(|tile| (sim.way(&field, tile), tile));
                let (way, tile) = ways.min()?;
                Some(Spot {
                    id: wall.id,
                    part: wall.part,
                    stage: wall.stage,
                    fire: self.fire_at(sim, sim.walk().center(tile)),
                    way: (way / STEP).cast_signed(),
                })
            })
            .collect()
    }

    /// Harm by arrows to whoever stands at a place. Archers on the ground are not bound to any,
    /// they come to wherever the army breaks through.
    fn fire_at(&self, sim: &Sim, place: Point) -> i64 {
        let archers = sim.squads.iter().enumerate().filter(|(at, squad)| {
            let shoots = squad.owner != self.player() && squad.kind.data().shoots;
            shoots && sim.is_on_top(*at) && squad.anchor.within(place, sim.range_of(*at))
        });
        let men: usize = archers.map(|(_, squad)| sim.members(squad.id).len()).sum();
        men as i64 * archer_fire() + sim.fire_from_buildings(self.player(), place)
    }

    /// Sends a squad against the wall that shuts a place off.
    pub(crate) fn break_way(&self, sim: &mut Sim, id: i32, place: Point) -> bool {
        let at = sim.squad_index(id);
        let piece = at.and_then(|at| sim.breach_towards(at, place));
        piece.is_some_and(|piece| self.order_breach(sim, id, piece))
    }

    /// Archers shoot at whoever stands above the place, the others strike.
    fn order_breach(&self, sim: &mut Sim, id: i32, piece: i32) -> bool {
        let shoots = |squad: &Squad| squad.kind.data().shoots;
        if sim.squad(id).is_some_and(shoots)
            && let Some(foe) = self.guard_above(sim, piece)
            && self.order(sim, command::ATTACK_SQUAD, id, foe, 0) == Reason::Ok
        {
            return true;
        }
        self.order(sim, command::ATTACK_WALL, id, piece, 0) == Reason::Ok
    }

    /// The hostile squad on a crown that is nearest to a piece, in reach of archers there.
    fn guard_above(&self, sim: &Sim, piece: i32) -> Option<i32> {
        let place = sim.walk().center(self.sees_piece(sim, piece)?.tile);
        let reach = Troop::Archer.data().range;
        let above = sim.squads.iter().enumerate().filter(|(at, squad)| {
            squad.owner != self.player() && squad.anchor.within(place, reach) && sim.is_on_top(*at)
        });
        above
            .min_by_key(|(_, squad)| (squad.anchor.dist2(place), squad.id))
            .map(|(_, squad)| squad.id)
    }

    /// Looks after everybody at a wall: meets whoever falls upon them, and thinks again now and
    /// then whether another place is much better by now.
    pub(crate) fn tend_breach(&self, sim: &mut Sim) {
        if sim.hostile_walls(self.player()).next().is_none() {
            return;
        }
        let is_at_wall = |id: &i32| {
            sim.squad(*id).is_some_and(|squad| {
                squad.order == Order::Attack && matches!(squad.goal, Some(Foe::Wall(_)))
            })
        };
        let at_wall: Vec<i32> = self.campaign().iter().copied().filter(is_at_wall).collect();
        let at_fence: Vec<i32> = self.posts.squads().filter(is_at_wall).collect();
        for &id in at_wall.iter().chain(&at_fence) {
            if let Some(foe) = self.sally_at(sim, id) {
                self.order(sim, command::ATTACK_SQUAD, id, foe, 0);
            }
        }
        let every = self.data(sim).thinks_again;
        if every == 0 || sim.tick % every != 0 {
            return;
        }
        let (Some(&first), Some(begun)) = (at_wall.first(), self.begun(sim)) else {
            return;
        };
        let Some(target) = sim
            .squad(first)
            .map(|squad| squad.anchor)
            .and_then(|anchor| self.next_target(sim, anchor))
        else {
            return;
        };
        let spots = self.spots(sim, first, target);
        let best = first_choice(&self.army(sim), &spots, Some(begun)).map(|spot| spot.id);
        let Some(best) = best.filter(|&best| best != begun) else {
            return;
        };
        for id in at_wall {
            let goal = sim.squad(id).and_then(|squad| squad.goal);
            if goal == Some(Foe::Wall(begun)) {
                self.order_breach(sim, id, best);
            }
        }
    }

    /// A hostile squad beside one that works at a wall, or in reach of its bows.
    fn sally_at(&self, sim: &Sim, id: i32) -> Option<i32> {
        let mine = sim.squad_index(id)?;
        let squad = sim.squad(id)?;
        let (anchor, shoots) = (squad.anchor, squad.kind.data().shoots);
        let reach = if shoots { sim.range_of(mine) } else { SALLY };
        let gets_to = |place: Point| shoots || walkable_line(sim.walk(), anchor, place);
        let hostile = sim.squads.iter().enumerate();
        hostile
            .filter(|(at, squad)| squad.owner != self.player() && (shoots || !sim.is_on_top(*at)))
            .map(|(at, squad)| (sim.nearest_member(at, anchor), squad.id))
            .filter(|&(place, _)| anchor.within(place, reach) && gets_to(place))
            .min_by_key(|(place, id)| (place.dist2(anchor), *id))
            .map(|(_, id)| id)
    }

    // ---- The ram ----

    /// The crew of a ram that is being built, brought or used, and whether it is at its wall.
    fn ram_on_its_way(&self, sim: &Sim) -> Option<(i32, bool)> {
        self.campaign().iter().find_map(|&id| {
            let squad = sim.squad(id)?;
            let ram = sim.own_ram(id)?;
            let goal = sim.walk().center(self.sees_piece(sim, ram.goal)?.tile);
            let is_manned = sim.members(id).len() as i32 >= CREW_MIN;
            let is_late = sim.tick - squad.ordered > LONGEST_WAIT;
            (is_manned && !is_late).then(|| (id, ram.pos.within(goal, AT_WALL)))
        })
    }

    /// Lets the sappers build a ram if there are some and he likes that better than swords.
    fn sends_ram(&self, sim: &mut Sim, spot: &Spot) -> bool {
        let (Some(_), true) = (self.ram, spot.part.data().has_crown) else {
            return false;
        };
        if self.begun(sim).is_some() {
            return false;
        }
        // The sappers either build or strike, so the others are the choice against them.
        let others = host(sim, |squad| {
            self.campaign().contains(&squad.id) && squad.kind != Troop::Sapper
        });
        let by_hand = breach_ticks(&others, spot.part, spot.stage);
        let by_ram = ram_ticks(spot.part, spot.stage, spot.way);
        if !prefers_ram(self.ram, by_hand, by_ram) {
            return false;
        }
        let campaign = self.campaign().iter().filter_map(|&id| sim.squad(id));
        let sappers = campaign
            .filter(|squad| squad.kind == Troop::Sapper && squad.order != Order::Attack)
            .map(|squad| (squad.id, squad.anchor))
            .next();
        sappers.is_some_and(|(id, anchor)| {
            let site = [GearKind::Ram.id(), pack_tile(anchor.tile()), spot.id];
            self.order_at(sim, command::BUILD_GEAR, id, site) == Reason::Ok
        })
    }

    /// Whoever likes rams keeps one squad of sappers once the other side has a stone wall.
    pub(crate) fn wants_sappers(&self, sim: &Sim) -> bool {
        let me = self.player();
        let is_mine = |squad: &Squad| squad.owner == me && squad.kind == Troop::Sapper;
        self.ram.is_some()
            && sim.hostile_walls(me).any(|wall| wall.part.data().has_crown)
            && !sim.squads.iter().any(is_mine)
            && !sim
                .own_buildings(me)
                .any(|building| building.queue.contains(&Troop::Sapper))
    }
}
