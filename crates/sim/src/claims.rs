//! How the computer goes for market rights: it steps in when the other side holds all three, and
//! on the higher levels it wants them itself. It only sends squads to markets, or against the
//! fences around them, the rule does the rest: `docs/research/Task_17-full-match.md`, section 3.

use crate::data::{Order, Reason, command};
use crate::math::Point;
use crate::opponent::{Opponent, is_fit, is_remnant};
use crate::rights::NEAR;
use crate::sim::Sim;
use crate::store::{Damaged, Reader, Stored};

/// So many squads stop somebody who holds all three.
const MOST_AGAINST_ALL: usize = 2;
/// So many squads that are ready stay at home when it wants rights itself. With three the duels on
/// "mittel" took four minutes longer, `docs/demo.md`.
const KEPT_AT_HOME: usize = 4;
const MARKETS: usize = 3;

/// A squad that is to win or to keep the right of a market.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Post {
    squad: i32,
    /// In the order of `Map::markets`.
    market: usize,
}

/// Squads that went to markets. As long as there are none they take up no words, so that a match
/// without houses keeps its checksums. Else their number is written below zero: what follows in
/// `Opponent` never begins like that.
#[derive(Clone, Debug, Default)]
pub(crate) struct Posts(Vec<Post>);

impl Stored for Posts {
    fn write(&self, out: &mut Vec<i32>) {
        if self.0.is_empty() {
            return;
        }
        out.push(-(self.0.len() as i32));
        for post in &self.0 {
            post.squad.write(out);
            post.market.write(out);
        }
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        if input.next().is_none_or(|word| word >= 0) {
            return Ok(Self::default());
        }
        let count = input.word()?.unsigned_abs();
        let mut posts = Vec::new();
        for _ in 0..count {
            let (squad, market) = Stored::read(input)?;
            posts.push(Post { squad, market });
        }
        Ok(Self(posts))
    }
}

impl Posts {
    pub(crate) fn has(&self, squad: i32) -> bool {
        self.squads().any(|id| id == squad)
    }

    pub(crate) fn squads(&self) -> impl Iterator<Item = i32> {
        self.0.iter().map(|post| post.squad)
    }

    /// Whether every squad has one market that exists. Squads may be gone already.
    pub(crate) fn is_sound(&self) -> bool {
        let is_first = |at: usize| self.0[..at].iter().all(|p| p.squad != self.0[at].squad);
        (0..self.0.len()).all(|at| self.0[at].market < MARKETS && is_first(at))
    }
}

impl Opponent {
    /// Sends one squad at most in each step of thought, because a way takes time to work out.
    pub(crate) fn claim_markets(&mut self, sim: &mut Sim) {
        if !sim.are_rights_open() {
            self.posts = Posts::default();
            return;
        }
        let me = self.player();
        let is_against_all = sim.rights.holder() == Some(1 - me);
        let wants_rights = self.data(sim).claims_markets;
        self.tend_posts(sim, is_against_all, wants_rights);
        let mut ready = self.ready_squads(sim);
        ready.retain(|&id| is_fit(sim, id));
        if is_against_all {
            if self.posts.0.len() >= MOST_AGAINST_ALL || ready.is_empty() {
                return;
            }
            let markets = [0, 1, 2];
            if self.send_to_nearest(sim, &ready, &markets, Self::march) {
                return;
            }
            // Else walls around all markets would be a sure victory.
            if self.posts.0.is_empty() {
                self.hurry_feud(sim);
            }
            self.send_to_nearest(sim, &ready, &markets, Self::break_in);
        } else if wants_rights && ready.len() > KEPT_AT_HOME && sim.intruders(me).is_empty() {
            let mut markets: Vec<usize> = (0..MARKETS).collect();
            markets.retain(|&market| {
                let is_taken_care_of = self.posts.0.iter().any(|post| post.market == market);
                !is_taken_care_of && !is_safe(sim, me, market)
            });
            self.send_to_nearest(sim, &ready, &markets, Self::march);
        }
    }

    /// Whoever has done his work or cannot go on is free again, whoever was held up goes on.
    fn tend_posts(&mut self, sim: &mut Sim, is_against_all: bool, wants_rights: bool) {
        let me = self.player();
        let is_needed = is_against_all || wants_rights;
        let mut posts = std::mem::take(&mut self.posts.0);
        posts.retain(|&Post { squad, market }| {
            let is_able = sim.squad(squad).is_some_and(|squad| {
                squad.owner == me && !squad.flees && squad.order != Order::Retreat
            });
            is_needed
                && is_able
                && !is_remnant(sim, squad)
                && !self.campaign().contains(&squad)
                && !is_safe(sim, me, market)
        });
        posts.retain(|&Post { squad, market }| {
            let place = place_of(sim, market);
            let is_held_up = sim.squad(squad).is_some_and(|squad| {
                squad.order == Order::Idle
                    && squad.foe.is_none()
                    && !squad.anchor.within(place, NEAR)
            });
            !is_held_up
                || self.march(sim, squad, market)
                || (is_against_all && !is_any_open(sim, squad) && self.break_in(sim, squad, market))
        });
        self.posts.0 = posts;
    }

    /// The shortest way as the crow flies counts. Whoever cannot get there tries the next one.
    fn send_to_nearest(
        &mut self,
        sim: &mut Sim,
        squads: &[i32],
        markets: &[usize],
        send: impl Fn(&Self, &mut Sim, i32, usize) -> bool,
    ) -> bool {
        let mut ways: Vec<(i64, usize, i32)> = Vec::new();
        for squad in squads.iter().filter_map(|&id| sim.squad(id)) {
            let way = |&market: &usize| {
                let way = squad.anchor.dist2(place_of(sim, market));
                (way, market, squad.id)
            };
            ways.extend(markets.iter().map(way));
        }
        ways.sort_unstable();
        let next = ways
            .into_iter()
            .find(|&(_, market, squad)| send(self, sim, squad, market));
        self.posts
            .0
            .extend(next.map(|(_, market, squad)| Post { squad, market }));
        next.is_some()
    }

    /// `MOVE` alone would also lead to a place before a fence, where nobody wins a right.
    fn march(&self, sim: &mut Sim, squad: i32, market: usize) -> bool {
        let place = place_of(sim, market);
        has_way(sim, squad, place)
            && self.order(sim, command::MOVE, squad, place.x, place.y) == Reason::Ok
    }

    /// Against the fence that shuts a market off.
    fn break_in(&self, sim: &mut Sim, squad: i32, market: usize) -> bool {
        let place = place_of(sim, market);
        self.break_way(sim, squad, place)
    }
}

/// Whether a squad gets so near to a market that it counts there.
fn has_way(sim: &Sim, squad: i32, place: Point) -> bool {
    let target = sim
        .squad_index(squad)
        .and_then(|at| sim.free_target(at, place));
    target.is_some_and(|target| target.within(place, NEAR))
}

fn is_any_open(sim: &Sim, squad: i32) -> bool {
    (0..MARKETS).any(|market| has_way(sim, squad, place_of(sim, market)))
}

fn place_of(sim: &Sim, market: usize) -> Point {
    let (x, y) = sim.map.markets[market];
    Point::tile_center(x, y)
}

/// Whether a player holds this right and nobody is about to take it.
fn is_safe(sim: &Sim, player: usize, market: usize) -> bool {
    let right = &sim.rights.rights[market];
    right.owner == Some(player) && right.claimant.is_none()
}
