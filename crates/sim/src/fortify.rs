//! The palisade the computer puts around its castle, and the place where it gathers before a
//! wall of the other side. Everything goes through the same commands as for a player.

use crate::data::{CASTLE_SIZE, Kind, LineKind, Reason, SECOND, Spot, WOOD, command};
use crate::lines::pack_tile;
use crate::math::{Point, UNIT};
use crate::opponent::Opponent;
use crate::research::Advance;
use crate::sim::Sim;
use crate::walls::{Trust, WallPart};

/// Tiles between the castle and its ring, whatever fits first.
const LEAST_MARGIN: i32 = 3;
const MOST_MARGIN: i32 = 9;
/// It thinks of its ring this often, and lays so many pieces each time.
const PAUSE: i32 = 20 * SECOND;
const PIECES_AT_ONCE: usize = 5;
/// A single tile of a moat is only a puddle.
const SHORTEST_DITCH: i32 = 2;
/// Only rows like this count as room for one.
const WORTHY_DITCH: i32 = 3;
/// Each needs a search over the whole land.
const RUNS_TRIED: usize = 3;
/// Wood that has to be left for buildings and squads.
pub(crate) const SPARE_WOOD: i32 = 60;
/// Squads come first.
const LEAST_SQUADS: usize = 3;
/// So many gaps in its ring may stay open.
const MOST_GAPS: usize = 6;
/// Nobody mends a gap under the eyes of the enemy.
const DANGER: i32 = 14 * UNIT;

type Tile = (i32, i32);

/// A square around a castle without the tiles that are closed anyway.
struct Ring {
    /// From the gate on both ways around.
    tiles: Vec<Tile>,
    gate: Tile,
}

impl Sim {
    fn ring(&self, player: usize, margin: i32) -> Option<Ring> {
        let (castle_x, castle_y) = self.map.castles[player];
        let (left, top) = (castle_x - margin, castle_y - margin);
        let edge = CASTLE_SIZE - 1 + 2 * margin;
        let (right, bottom) = (left + edge, top + edge);
        let gate = (castle_x + CASTLE_SIZE / 2 - 1, bottom);
        let mut tiles = Vec::new();
        for y in top..=bottom {
            for x in left..=right {
                let is_edge = x == left || x == right || y == top || y == bottom;
                let Some(tile) = self.walks[0].index(x, y).filter(|_| is_edge) else {
                    continue;
                };
                let is_closed = self.map.terrain[tile].walk_cost() == 0;
                if self.map.terrain[tile].is_wet() {
                    return None;
                }
                if is_closed || self.is_built_on(tile) {
                    continue;
                }
                match self.look_at(player, LineKind::Palisade, x, y) {
                    Ok(Spot::New | Spot::Paved) => tiles.push((x, y)),
                    _ => return None,
                }
            }
        }
        // The gate needs a piece on both sides.
        let has_gate = (-1..=1).all(|east| tiles.contains(&(gate.0 + east, gate.1)));
        tiles.sort_by_key(|&(x, y)| ((x - gate.0).abs() + (gate.1 - y), x));
        has_gate.then_some(Ring { tiles, gate })
    }

    /// Distance of the ring that was begun.
    fn begun_ring(&self, player: usize) -> Option<i32> {
        let (left, top) = self.map.castles[player];
        let (right, bottom) = (left + CASTLE_SIZE - 1, top + CASTLE_SIZE - 1);
        let mut pieces = self.walls.pieces.iter();
        let piece = pieces.find(|p| p.owner == player && !self.is_outwork(p.line))?;
        let (x, y) = self.walks[0].place_of(piece.tile as usize);
        Some((left - x).max(x - right).max(top - y).max(y - bottom))
    }

    /// Tiles of its walls under construction. They still let people through, but not for long.
    pub(crate) fn coming_pieces(&self, player: usize) -> Vec<usize> {
        let pieces = self.walls.pieces.iter();
        pieces
            .filter(|piece| piece.owner == player && !piece.is_up && !piece.part.is_gate())
            .map(|piece| piece.tile as usize)
            .collect()
    }

    /// Whether pieces on these tiles would shut out a building of the player that has a way now,
    /// for example one between the ring and the river.
    fn shuts_out(&self, player: usize, tiles: &[Tile]) -> bool {
        let ground = self.ground_of(player);
        let place = |tile: usize| ground.place(0, tile);
        let castle = self.map.castle_tiles(self.side_of(player));
        let castle: Vec<usize> = castle.into_iter().map(place).collect();
        let index = |&(x, y): &Tile| self.walks[0].index(x, y);
        let coming = self.coming_pieces(player);
        let new = tiles.iter().filter_map(index);
        let closed: Vec<usize> = new.chain(coming).map(place).collect();
        let now = ground.reached_without(&castle, &[]);
        let then = ground.reached_without(&castle, &closed);
        self.own_buildings(player).any(|building| {
            let has_way = |reached: &[bool]| {
                let size = building.kind.data().size;
                let mut around = self.map.around(building.x, building.y, size, 1);
                around.any(|tile| index(&tile).is_some_and(|tile| reached[place(tile)]))
            };
            has_way(&now) && !has_way(&then)
        })
    }

    /// Tiles of a square around a castle where a moat can still be dug, without those between
    /// houses where it would only be a puddle.
    fn dry_course(&self, player: usize, margin: i32) -> Vec<Tile> {
        let mut dry = self.ditch_course(player, margin, &[Ok(Spot::New)]);
        let whole = self.ditch_course(player, margin, &[Ok(Spot::New), Ok(Spot::Paved)]);
        dry.retain(|&tile| is_in_row(tile, &whole, SHORTEST_DITCH));
        dry
    }

    /// Tiles for a moat before the ring that was begun, also where that still lacks its pieces.
    /// None without a ring.
    pub(crate) fn room_for_moat(&self, player: usize) -> Option<usize> {
        let margin = self.begun_ring(player)? + 1;
        let free = [Ok(Spot::New), Ok(Spot::Paved), Err(Reason::NeedsOwnWall)];
        let course = self.ditch_course(player, margin, &free);
        let in_rows = course
            .iter()
            .filter(|&&tile| is_in_row(tile, &course, WORTHY_DITCH));
        Some(in_rows.count())
    }

    /// Tiles of a square around a castle that answer so to whoever wants to dig there.
    fn ditch_course(
        &self,
        player: usize,
        margin: i32,
        answers: &[Result<Spot, Reason>],
    ) -> Vec<Tile> {
        let (castle_x, castle_y) = self.map.castles[player];
        let (left, top) = (castle_x - margin, castle_y - margin);
        let edge = CASTLE_SIZE - 1 + 2 * margin;
        let all = (top..=top + edge).flat_map(|y| (left..=left + edge).map(move |x| (x, y)));
        all.filter(|&(x, y)| x == left || x == left + edge || y == top || y == top + edge)
            .filter(|&(x, y)| {
                let is_inside = self.map.index(x, y).is_some();
                is_inside && answers.contains(&self.look_at_moat(player, x, y))
            })
            .collect()
    }

    fn has_wall(&self, (x, y): Tile) -> bool {
        let tile = self.walks[0].index(x, y);
        tile.is_some_and(|tile| self.walls.on(tile).is_some())
    }

    /// Where an army of the player gathers whose way to the hostile castle a wall closes: ten
    /// tiles before the place where it will break through, out of reach of archers up there.
    pub(crate) fn place_before_wall(&self, player: usize) -> Option<Point> {
        const BEFORE: usize = 10;
        let [home, goal] = [player, 1 - player].map(|player| self.castle(player));
        let goal = goal?.tiles_on(self.map.size).collect();
        let (x, y) = (home?.x, home?.y);
        let start = self.walks[0].index(x + CASTLE_SIZE / 2 - 1, y + CASTLE_SIZE)?;
        let (tiles, _) = self.breach_route(player, start, Trust::Open, goal)?;
        let place = tiles.get(tiles.len().saturating_sub(BEFORE))?;
        Some(self.walks[0].center(*place))
    }
}

impl Opponent {
    /// Lays the next pieces of its ring, first the gate. The ring stays open until that stands.
    pub(crate) fn fortify(&self, sim: &mut Sim) {
        let me = self.player();
        if !self.data(sim).fortifies || sim.tick % PAUSE != 0 {
            return;
        }
        let begun = sim.begun_ring(me);
        if begun.is_none() {
            let has = |kind: Kind| sim.finished(me).any(|building| building.kind == kind);
            let squads = sim.squads.iter().filter(|squad| squad.owner == me).count();
            if !has(Kind::Barracks) || !has(Kind::Tavern) || squads < LEAST_SQUADS {
                return;
            }
        }
        let ring = match begun {
            Some(margin) => sim.ring(me, margin),
            None => (LEAST_MARGIN..=MOST_MARGIN)
                .filter_map(|margin| sim.ring(me, margin))
                .find(|ring| {
                    let mut closed = ring.tiles.clone();
                    closed.retain(|&tile| tile != ring.gate);
                    !sim.shuts_out(me, &closed)
                }),
        };
        let Some(ring) = ring else {
            return;
        };
        let has_gate = {
            let (x, y) = ring.gate;
            let piece = sim.walks[0].index(x, y).and_then(|tile| sim.walls.on(tile));
            if piece.is_some_and(|piece| piece.is_up && !piece.part.is_gate()) {
                self.order(sim, command::BUILD_GATE, pack_tile(ring.gate), 0, 0);
                return;
            }
            piece.is_some_and(|piece| piece.part.is_gate())
        };
        let is_missing = |tile: Tile| ring.tiles.contains(&tile) && !sim.has_wall(tile);
        let is_calm = |&(x, y): &Tile| {
            let place = Point::tile_center(x, y);
            let mut men = sim.soldiers.iter();
            !men.any(|man| man.owner != me && man.pos.within(place, DANGER))
        };
        // Before the gate stands only the pieces beside it.
        let near_gate = |&(x, y): &Tile| y == ring.gate.1 && (x - ring.gate.0).abs() <= 1;
        let mut waiting: Vec<Tile> = ring
            .tiles
            .iter()
            .copied()
            .filter(|tile| is_missing(*tile) && (has_gate || near_gate(tile)) && is_calm(tile))
            .collect();
        // A house may have come between the ring and the river since; there the ring stays open.
        let mut run = None;
        for _ in 0..RUNS_TRIED {
            let Some(&first) = waiting.first() else {
                return;
            };
            let (from, to) = if has_gate {
                run_of(first, &is_missing)
            } else {
                let (x, y) = ring.gate;
                ((x - 1, y), (x + 1, y))
            };
            let is_in_run =
                |&(x, y): &Tile| (from.0..=to.0).contains(&x) && (from.1..=to.1).contains(&y);
            let mut closed = ring.tiles.clone();
            closed.retain(|tile| is_in_run(tile) && *tile != ring.gate);
            if !sim.shuts_out(me, &closed) {
                run = Some((from, to));
                break;
            }
            waiting.retain(|tile| !is_in_run(tile));
        }
        let Some((from, to)) = run else {
            return;
        };
        let pieces = (to.0 - from.0) + (to.1 - from.1) + 1;
        let price = pieces * WallPart::Palisade.data().cost[WOOD];
        if sim.players[me].goods[WOOD] >= price + SPARE_WOOD {
            let line = LineKind::Palisade.id();
            let ends = [pack_tile(from), pack_tile(to)];
            let answer = self.order(sim, command::BUILD_LINE, line, ends[0], ends[1]);
            debug_assert!(
                matches!(answer, Reason::Ok | Reason::MatchOver),
                "{answer:?}"
            );
        }
    }
}

impl Opponent {
    /// Digs the next stretch of a moat one tile before its ring once that stands. The way to the
    /// gate stays dry by itself.
    pub(crate) fn dig(&self, sim: &mut Sim) {
        let me = self.player();
        // Between two thoughts of the ring.
        if sim.tick % PAUSE != PAUSE / 2 || !sim.has(me, Advance::Moat) {
            return;
        }
        let Some(margin) = sim
            .begun_ring(me)
            .filter(|_| sim.own_gates(me).next().is_some())
        else {
            return;
        };
        let Some(ring) = sim.ring(me, margin) else {
            return;
        };
        let missing: Vec<Tile> = ring
            .tiles
            .into_iter()
            .filter(|&t| !sim.has_wall(t))
            .collect();
        // Where a house stands between the ring and the river it stays open for good.
        let is_done = missing.len() <= MOST_GAPS
            && sim.coming_pieces(me).is_empty()
            && missing.iter().all(|&tile| sim.shuts_out(me, &[tile]));
        if !is_done {
            return;
        }
        let mut waiting = sim.dry_course(me, margin + 1);
        waiting.sort_by_key(|&(x, y)| ((x - ring.gate.0).abs() + (ring.gate.1 - y).abs(), x));
        for _ in 0..RUNS_TRIED {
            let Some(&first) = waiting.first() else {
                return;
            };
            let (from, to) = run_of(first, &|tile| waiting.contains(&tile));
            let is_in_run =
                |&(x, y): &Tile| (from.0..=to.0).contains(&x) && (from.1..=to.1).contains(&y);
            let run: Vec<Tile> = waiting.iter().copied().filter(is_in_run).collect();
            let is_calm = run.iter().all(|&(x, y)| {
                let place = Point::tile_center(x, y);
                !sim.is_foe_near(me, place, DANGER)
            });
            if is_calm && !sim.shuts_out(me, &run) {
                let ends = [pack_tile(from), pack_tile(to)];
                let plan = sim.plan_moat(me, ends[0], ends[1]);
                if sim.players[me].goods[WOOD] >= plan.cost[WOOD] + SPARE_WOOD {
                    self.order(sim, command::BUILD_MOAT, ends[0], ends[1], 0);
                }
                return;
            }
            waiting.retain(|tile| !is_in_run(tile));
        }
    }
}

/// Whether at least so many of these tiles lie in a row through this one.
fn is_in_row(tile: Tile, tiles: &[Tile], least: i32) -> bool {
    let along = |(dx, dy): Tile| {
        let is_there = |&step: &i32| tiles.contains(&(tile.0 + step * dx, tile.1 + step * dy));
        let after = (1..least).take_while(is_there).count() as i32;
        let before = (1..least).take_while(|step| is_there(&-step)).count() as i32;
        after + before + 1 >= least
    };
    along((1, 0)) || along((0, 1))
}

/// The longest row of missing tiles through one of them, at most `PIECES_AT_ONCE`.
fn run_of(tile: Tile, is_missing: &impl Fn(Tile) -> bool) -> (Tile, Tile) {
    let along = |(dx, dy): Tile| {
        let (mut from, mut to, mut count) = (tile, tile, 1);
        while count < PIECES_AT_ONCE && is_missing((to.0 + dx, to.1 + dy)) {
            to = (to.0 + dx, to.1 + dy);
            count += 1;
        }
        while count < PIECES_AT_ONCE && is_missing((from.0 - dx, from.1 - dy)) {
            from = (from.0 - dx, from.1 - dy);
            count += 1;
        }
        (count, from, to)
    };
    let (row, column) = (along((1, 0)), along((0, 1)));
    let longer = if column.0 > row.0 { column } else { row };
    (longer.1, longer.2)
}
