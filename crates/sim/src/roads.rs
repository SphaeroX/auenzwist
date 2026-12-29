//! Ways that the computer lays for its carriers from the wood that is left over: always the
//! longest walk between a workplace and its store, one straight piece at a time.

use crate::data::{Kind, LONGEST_LINE, LineKind, SECOND, Spot, WOOD, command};
use crate::field::FieldKey;
use crate::fortify::SPARE_WOOD;
use crate::lines::{pack_tile, straight};
use crate::opponent::Opponent;
use crate::sim::Sim;

type Tile = (i32, i32);

/// It thinks of its ways this often, in between the times for its ring.
const PAUSE: i32 = 20 * SECOND;

impl Sim {
    /// From the store to where the people of a building work, as far as a way can lead.
    fn carriers_way(&mut self, building: i32, player: usize) -> Vec<Tile> {
        let Some(place) = self.place_of_work(building, 0) else {
            return Vec::new();
        };
        let storages = self.field(FieldKey::Storages(player));
        let route = self.route(&storages, place);
        let tiles = route.into_iter().rev();
        let tiles = tiles.map(|tile| self.walk().place_of(tile as usize));
        let is_fit = |&(x, y): &Tile| self.look_at(player, LineKind::Way, x, y).is_ok();
        tiles
            .skip_while(|tile| !is_fit(tile))
            .take_while(is_fit)
            .collect()
    }

    fn is_bare(&self, player: usize, (x, y): Tile) -> bool {
        self.look_at(player, LineKind::Way, x, y) == Ok(Spot::New)
    }
}

impl Opponent {
    /// Lays the next piece unless the wood is needed for `saving_for`.
    pub(crate) fn pave(&self, sim: &mut Sim, saving_for: Option<Kind>) {
        let me = self.player();
        if sim.tick % PAUSE != PAUSE / 2 || self.count(sim, Kind::Barracks) < 1 {
            return;
        }
        let kept = SPARE_WOOD + saving_for.map_or(0, |kind| kind.data().cost[WOOD]);
        let most = (sim.players[me].goods[WOOD] - kept).min(LONGEST_LINE);
        if most < 1 {
            return;
        }
        let places = sim.own_buildings(me).filter(|building| {
            let data = building.kind.data();
            building.is_finished() && data.workers > 0 && data.trade.is_some()
        });
        let places: Vec<i32> = places.map(|building| building.id).collect();
        let ways = places.into_iter().map(|id| {
            let way = sim.carriers_way(id, me);
            let bare = way.iter().filter(|tile| sim.is_bare(me, **tile)).count();
            (bare, id, way)
        });
        let Some((_, _, way)) = ways.max_by_key(|&(bare, id, _)| (bare, -id)) else {
            return;
        };
        let bare = way.iter().skip_while(|tile| !sim.is_bare(me, **tile));
        let bare = bare.take_while(|tile| sim.is_bare(me, **tile));
        let piece: Vec<Tile> = bare.take(most as usize).copied().collect();
        let is_straight = |end: &usize| straight(piece[0], piece[*end]) == piece[..=*end];
        let Some(end) = (0..piece.len()).rev().find(is_straight) else {
            return;
        };
        let [from, to] = [piece[0], piece[end]].map(pack_tile);
        self.order(sim, command::BUILD_LINE, LineKind::Way.id(), from, to);
    }
}
