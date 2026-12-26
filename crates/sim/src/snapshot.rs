//! Writes the state as integers. Layout: `src/sim/protocol.ts`.

use crate::construction::per_mille;
use crate::data::{
    ARRIVAL_MOOD, Activity, Dish, FEAST_MEMORY, FEAST_PAUSE, FIRST_KINDS, FOOD, Kind,
    LEAVING_GRACE, LEAVING_MOOD, PROTOCOL_VERSION, Troop, WELL_REACH,
};
use crate::economy::Home;
use crate::folk;
use crate::map::Map;
use crate::sim::{Building, Sim, Task};

impl Sim {
    /// Clears the events.
    pub fn snapshot(&mut self) -> &[i32] {
        let outputs: Vec<i32> = (0..self.buildings.len())
            .map(|at| self.output(self.buildings[at].id))
            .collect();
        let mut out = std::mem::take(&mut self.output);
        out.clear();
        let feud = self.opponent.as_ref().and_then(|opponent| opponent.feud);
        out.extend([
            PROTOCOL_VERSION,
            self.tick,
            self.winner.map_or(-1, |winner| winner as i32),
            self.players.len() as i32,
            self.buildings.len() as i32,
            self.squads.len() as i32,
            (self.soldiers.len() + self.workers.len()) as i32,
            self.projectiles.len() as i32,
            self.events.len() as i32,
            feud.unwrap_or(-1),
        ]);
        self.write_players(&mut out);
        self.write_buildings(&mut out, &outputs);
        self.write_squads(&mut out);
        self.write_figures(&mut out);
        for arrow in &self.projectiles {
            out.extend([
                arrow.id,
                arrow.from.x,
                arrow.from.y,
                arrow.to.x,
                arrow.to.y,
                per_mille(arrow.flown, arrow.duration),
            ]);
        }
        for event in self.events.drain(..) {
            out.extend([
                event.kind.id(),
                event.owner as i32,
                event.at.x,
                event.at.y,
                event.value,
            ]);
        }
        for squad in &self.squads {
            if let Some(refill) = &squad.refill {
                out.extend([squad.id, refill.progress(squad.kind), refill.waits_for.id()]);
            }
        }
        self.output = out;
        &self.output
    }

    fn write_players(&self, out: &mut Vec<i32>) {
        for (at, player) in self.players.iter().enumerate() {
            let soldiers = self.soldiers.iter().filter(|s| s.owner == at).count() as i32;
            out.extend(player.goods);
            out.extend([
                player.residents,
                self.housing(at),
                self.recruits(at).max(0),
                player.mood,
                player.mood_flags,
                soldiers,
                self.storage_limit(at),
                player.fallen,
                player.coins_earned,
                self.food_use(at),
            ]);
        }
    }

    fn write_buildings(&self, out: &mut Vec<i32>, outputs: &[i32]) {
        for (building, output) in self.buildings.iter().zip(outputs) {
            let training = building.queue.first();
            out.extend([
                building.id,
                building.kind.id(),
                building.owner as i32,
                building.x,
                building.y,
                building.rotation,
                building.hp.max(0),
                building.kind.data().hp,
                per_mille(building.built, building.work_needed()),
                self.workers_of(building.id).count() as i32,
                building.max_workers(),
                i32::from(building.priority),
                building.stall.id(),
                training.map_or(-1, |troop| troop.id()),
                training.map_or(0, |troop| {
                    per_mille(building.training_ticks, troop.data().train_ticks)
                }),
                building.queue.len() as i32,
                *output,
            ]);
        }
    }

    fn write_squads(&self, out: &mut Vec<i32>) {
        for (at, squad) in self.squads.iter().enumerate() {
            let data = squad.kind.data();
            let center = self.squad_center(at);
            let members = self.members(squad.id);
            let figures = members.len() as i32;
            let strength: i32 = members.map(|soldier| self.soldiers[soldier].hp).sum();
            out.extend([
                squad.id,
                squad.owner as i32,
                squad.kind.id(),
                center.x,
                center.y,
                figures,
                data.figures,
                per_mille(strength, data.figures * data.hp),
                squad.morale,
                squad.order.id(),
                squad.target.x,
                squad.target.y,
                squad.formation.id(),
            ]);
        }
    }

    fn write_figures(&self, out: &mut Vec<i32>) {
        for soldier in &self.soldiers {
            out.extend([
                soldier.id,
                soldier.owner as i32,
                soldier.kind.id(),
                soldier.pos.x,
                soldier.pos.y,
                soldier.heading,
                soldier.activity.id(),
                -1,
                soldier.squad,
            ]);
        }
        for worker in &self.workers {
            let activity = match worker.task {
                Task::Working(_) => Activity::Work,
                _ if worker.waits => Activity::Stand,
                _ => Activity::Walk,
            };
            let carries = if worker.load > 0 {
                worker.good as i32
            } else {
                -1
            };
            out.extend([
                worker.id,
                worker.owner as i32,
                -1,
                worker.pos.x,
                worker.pos.y,
                worker.heading,
                activity.id(),
                carries,
                -1,
            ]);
        }
    }

    /// The people of both players, their homes and wells. Layout: `FOLK_HEADER`.
    pub fn folk_words(&self) -> Vec<i32> {
        let homes = [0, 1].map(|player| self.homes(player));
        let wells: Vec<&Building> = [0, 1]
            .into_iter()
            .flat_map(|player| self.finished(player))
            .filter(|building| building.kind == Kind::Well)
            .collect();
        let mut out = vec![
            PROTOCOL_VERSION,
            self.players.len() as i32,
            homes.iter().map(Vec::len).sum::<usize>() as i32,
            wells.len() as i32,
        ];
        for (player, homes) in homes.iter().enumerate() {
            self.write_folk(player, homes, &mut out);
        }
        for home in homes.iter().flatten() {
            out.extend([home.building, home.residents, i32::from(home.has_water)]);
        }
        for well in wells {
            let served = self
                .finished(well.owner)
                .filter(|house| house.kind == Kind::House && well.serves(house));
            out.extend([well.id, served.count() as i32]);
        }
        out
    }

    fn write_folk(&self, player: usize, homes: &[Home], out: &mut Vec<i32>) {
        let owner = &self.players[player];
        let wanted = folk::wanted(&self.care(player));
        let food = owner.goods[FOOD];
        let left = |span: i32| {
            let since = owner.last_feast.map_or(span, |last| self.tick - last);
            (span - since).max(0)
        };
        let need = folk::feast_need(owner.residents, self.food_use(player));
        out.extend(owner.mood_parts);
        out.extend(wanted);
        out.push(folk::mood_of(&wanted));
        out.extend(owner.larder);
        out.push(food - owner.larder.iter().sum::<i32>());
        out.extend(self.dishes_on_the_table(player).map(i32::from));
        out.extend([
            self.missing_workers(player),
            homes.iter().filter(|home| !home.has_water).count() as i32,
            self.movement(player).id(),
            i32::from(!self.intruders(player).is_empty()),
            owner
                .unrest_since
                .map_or(0, |since| (since + LEAVING_GRACE - self.tick).max(0)),
            left(FEAST_MEMORY),
            left(FEAST_PAUSE),
            folk::feast_cost(owner.residents),
            (need - food).max(0),
        ]);
    }

    pub fn map_words(&self) -> Vec<i32> {
        map_words(&self.map)
    }

    pub fn places_words(&self) -> Vec<i32> {
        places_words(self.seed, &self.map)
    }
}

/// Layout: `MAP`.
pub fn map_words(map: &Map) -> Vec<i32> {
    let mut out = vec![PROTOCOL_VERSION, map.size, map.size];
    out.extend(map.terrain.iter().map(|&terrain| terrain as i32));
    out.extend(&map.heights);
    out.extend(map.castles.iter().flat_map(|&(x, y)| [x, y]));
    out
}

/// Layout: `PLACES`. Nothing for the first land, which has neither markets nor a flow.
pub fn places_words(seed: u32, map: &Map) -> Vec<i32> {
    if map.flow.is_empty() {
        return Vec::new();
    }
    let mut out = vec![
        PROTOCOL_VERSION,
        seed.cast_signed(),
        map.starts.len() as i32,
        map.markets.len() as i32,
        map.flow.len() as i32,
    ];
    let places = map.starts.iter().chain(&map.markets);
    out.extend(places.flat_map(|&(x, y)| [x, y]));
    out.extend(map.flow.iter().map(|&course| i32::from(course)));
    out
}

fn write_kind(kind: Kind, out: &mut Vec<i32>) {
    let data = kind.data();
    out.push(data.size);
    out.extend(data.cost);
    out.extend([
        data.build_ticks,
        data.workers,
        data.hp,
        data.housing,
        data.storage,
        data.trade.map_or(-1, |trade| trade.good as i32),
        kind.per_minute(),
    ]);
}

/// Layout: `FOLK_DEFINITIONS`.
pub fn folk_definition_words() -> Vec<i32> {
    let mut out = vec![
        PROTOCOL_VERSION,
        FIRST_KINDS as i32,
        (Kind::ALL.len() - FIRST_KINDS) as i32,
        folk::BASE,
        LEAVING_MOOD,
        ARRIVAL_MOOD,
        WELL_REACH,
    ];
    for &kind in &Kind::ALL[FIRST_KINDS..] {
        write_kind(kind, &mut out);
    }
    let dishes = Kind::ALL.iter().map(|kind| kind.data().dish);
    out.extend(dishes.map(|dish| dish.map_or(-1, Dish::id)));
    out
}

pub fn definition_words() -> Vec<i32> {
    let mut out = vec![
        PROTOCOL_VERSION,
        FIRST_KINDS as i32,
        Troop::ALL.len() as i32,
    ];
    for &kind in &Kind::ALL[..FIRST_KINDS] {
        write_kind(kind, &mut out);
    }
    for troop in Troop::ALL {
        let data = troop.data();
        out.extend(data.cost);
        out.extend([
            data.train_ticks,
            data.figures,
            data.hp,
            data.range,
            data.speed,
        ]);
    }
    out
}
