//! MAP-2: the way from here to there on the saved maps, on foot, by bike or
//! by car, and how far one gets in so many minutes. Nothing goes online.
//!
//! The map knows one-way streets, steps, bridges and closed drives. It does
//! not know speed limits, traffic, building sites or forbidden turns, so a
//! time is an estimate and a driver has to look at the signs.

use crate::map_roads::{on_earth, place, step_meters, Class, Net, Way, DOOR_WAY, SEAM_WAY};
use crate::maps::Saved;
use serde::{Deserialize, Serialize};
use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashSet};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Mode { Walk, Bike, Drive }

/// Seconds for a metre, and how much longer it feels: a quiet street is worth
/// a small detour. None where this mode may not go.
fn pace(mode: Mode, way: Way) -> Option<(f32, f32)> {
    use Class::*;
    let kmh = |speed: f32| 3.6 / speed;
    let (time, feel) = match mode {
        Mode::Walk => match way.class {
            Motorway => return None, Steps => (1.5, 1.0), Trunk => (kmh(4.8), 5.0), Primary => (kmh(4.8), 1.25), Secondary => (kmh(4.8), 1.1), Tertiary => (kmh(4.8), 1.05),
            Street => (kmh(4.8), 1.0), Living => (kmh(4.8), 0.95), Square => (kmh(4.8), 0.92), Foot | Path => (kmh(4.8), 0.97), Cycle => (kmh(4.8), 1.05), Track => (kmh(4.6), 1.1), Sidewalk => (kmh(4.8), 1.12), Service => (kmh(4.8), 1.2),
        },
        Mode::Bike => match way.class {
            Motorway => return None, Steps => (3.0, 3.0), Trunk => (kmh(17.0), 5.0), Primary => (kmh(17.0), 1.7), Secondary => (kmh(17.0), 1.3), Tertiary => (kmh(16.5), 1.1),
            Street => (kmh(15.5), 1.0), Living => (kmh(13.0), 0.95), Cycle => (kmh(17.0), 0.8), Track => (kmh(12.0), 1.1), Path => (kmh(11.0), 1.15), Service => (kmh(12.0), 1.1),
            // Pushing it.
            Square | Foot => (kmh(6.0), 1.0), Sidewalk => (kmh(5.0), 1.2),
        },
        Mode::Drive => match way.class {
            Motorway => (kmh(if way.link { 50.0 } else { 96.0 }), 1.0), Trunk => (kmh(if way.link { 42.0 } else { 62.0 }), 1.0), Primary => (kmh(38.0), 1.0), Secondary => (kmh(34.0), 1.0), Tertiary => (kmh(31.0), 1.03),
            Street => (kmh(24.0), 1.1), Living => (kmh(12.0), 1.3), Service => (kmh(13.0), 1.4), Track => (kmh(12.0), 2.5), _ => return None,
        },
    };
    Some((time, feel * if way.shut { 6.0 } else if way.yard { 1.6 } else { 1.0 }))
}
/// May this street be taken in this direction?
fn allowed(mode: Mode, along: bool) -> bool { along || mode == Mode::Walk }
/// From a door to the street one walks, whatever comes after.
const DOOR: f32 = 0.9;
/// How far the nearest street may be, in metres.
const NEAR: f64 = 700.0;
/// Squares read for one way before she gives up; each is about a kilometre wide.
const MOST: usize = 4000;

#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Step { pub turn: &'static str, pub name: String, pub on: &'static str, pub meters: f64, pub at: usize, #[serde(skip_serializing_if = "String::is_empty")] pub along: String }
#[derive(Clone, Debug, Serialize)]
pub struct Route { pub mode: Mode, pub meters: f64, pub seconds: f64, pub line: Vec<(f64, f64)>, pub steps: Vec<Step> }

#[derive(PartialEq)]
struct Cost(f32);
impl Eq for Cost {}
impl PartialOrd for Cost { fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> { Some(self.cmp(other)) } }
impl Ord for Cost { fn cmp(&self, other: &Self) -> std::cmp::Ordering { self.0.total_cmp(&other.0) } }

/// Tie a place to the streets around it. More than one, because the nearest
/// may be a yard that leads nowhere.
fn door(net: &mut Net, at: (f64, f64), mode: Mode, leaving: bool) -> Option<(u32, Vec<Tie>)> {
    let point = net.point(at.0.round() as i32, at.1.round() as i32);
    let mut ties = vec![];
    // A courtyard whose gate the map does not know is no place to start from:
    // there the streets outside it count as well.
    let mut inside = HashSet::new();
    for _ in 0..3 {
        let more = tie(net, point, at, mode, leaving, &inside);
        if more.is_empty() { break; }
        ties.extend(more);
        match yard(net, point, mode) { Some(all) => inside = all, None => break }
    }
    (!ties.is_empty()).then_some((point, ties))
}
/// Where a place was tied to a street, that street's two ends, and how far along.
type Tie = (u32, u32, u32, f64);

/// Everything one can get to from here, if that is only a handful of paths.
fn yard(net: &mut Net, from: u32, mode: Mode) -> Option<HashSet<u32>> {
    let (mut seen, mut open) = (HashSet::from([from]), vec![from]);
    while let Some(at) = open.pop() {
        net.reach(at);
        let ways: Vec<u32> = net.edges(at).filter(|(_, e)| e.way <= DOOR_WAY || pace(mode, net.way(e.way)).is_some()).map(|(_, e)| e.to).collect();
        for to in ways { if seen.insert(to) { open.push(to); } }
        if seen.len() > 1500 { return None; }
    }
    Some(seen)
}
fn tie(net: &mut Net, point: u32, at: (f64, f64), mode: Mode, leaving: bool, inside: &HashSet<u32>) -> Vec<Tie> {
    // Nobody starts in a tunnel, on a motorway or on its ramp.
    let mut near = net.around(at, NEAR, |way| pace(mode, way).is_some() && way.level >= 0 && !way.link && way.class != Class::Motorway);
    near.retain(|n| !inside.contains(&n.0));
    let closest = near.first().map_or(0.0, |n| n.3);
    let mut ties = vec![];
    for (a, b, way, away, t) in near.into_iter().take_while(|n| n.3 <= closest * 1.7 + 30.0).take(14) {
        let (p, q) = (net.points[a as usize], net.points[b as usize]);
        let spot = (f64::from(p.0) + f64::from(q.0 - p.0) * t, f64::from(p.1) + f64::from(q.1 - p.1) * t);
        let long = f64::from(p.0 - q.0).hypot(f64::from(p.1 - q.1)) * step_meters(at.1);
        let mid = net.point(spot.0.round() as i32, spot.1.round() as i32);
        let one = net.way(way).one;
        let (to_a, to_b) = ((long * t) as f32, (long * (1.0 - t)) as f32);
        if leaving { net.join(point, mid, DOOR_WAY, away as f32, true); net.join(mid, b, way, to_b, true); net.join(mid, a, way, to_a, !one); }
        else { net.join(mid, point, DOOR_WAY, away as f32, true); net.join(a, mid, way, to_a, true); net.join(b, mid, way, to_b, !one); }
        ties.push((mid, a, b, t));
    }
    ties
}

/// The best way, or why there is none, in words for the owner.
pub fn route(maps: Vec<&Saved>, from: (f64, f64), to: (f64, f64), mode: Mode) -> Result<Route, String> {
    let (start, end) = (place(from.0, from.1), place(to.0, to.1));
    let mut net = Net::new(maps);
    let (from, out) = door(&mut net, start, mode, true).ok_or("There is no street near the start on the maps here.")?;
    let (to, back) = door(&mut net, end, mode, false).ok_or("There is no street near the destination on the maps here.")?;
    // Both on the same stretch of street.
    for &(mid, a, b, t) in &out { for &(other, c, d, u) in &back { if (a, b) == (c, d) {
        let way = net.edges(mid).map(|(_, e)| e.way).find(|w| *w != DOOR_WAY).unwrap_or(SEAM_WAY);
        let (p, q) = (net.points[mid as usize], net.points[other as usize]);
        let meters = (f64::from(p.0 - q.0).hypot(f64::from(p.1 - q.1)) * step_meters(start.1)) as f32;
        let one = net.way(way).one;
        net.join(mid, other, way, meters, u >= t || !one);
    } } }
    let scale = step_meters((start.1 + end.1) / 2.0);
    let ahead = scale as f32 * match mode { Mode::Walk => 0.69, Mode::Bike => 0.17, Mode::Drive => 0.04 };
    let far = |p: (i32, i32), q: (f64, f64)| (f64::from(p.0) - q.0).hypot(f64::from(p.1) - q.1);
    // On a long drive the small streets matter only at both ends.
    let mut long = mode == Mode::Drive && far(net.points[from as usize], end) * scale > 9_000.0;
    let ends = 3_500.0 / scale;
    let came = loop {
        let (mut cost, mut came) = (vec![f32::INFINITY; net.points.len()], vec![(u32::MAX, u32::MAX); net.points.len()]);
        let mut open = BinaryHeap::from([Reverse((Cost(0.0), from))]);
        let mut done = vec![false; net.points.len()];
        cost[from as usize] = 0.0;
        while let Some(Reverse((_, at))) = open.pop() {
            if at == to { break; }
            if std::mem::replace(&mut done[at as usize], true) { continue; }
            net.reach(at);
            if net.read() > MOST { return Err("That is too far for the maps on this device.".into()); }
            cost.resize(net.points.len(), f32::INFINITY);
            came.resize(net.points.len(), (u32::MAX, u32::MAX));
            done.resize(net.points.len(), false);
            let here = net.points[at as usize];
            let middle = long && far(here, start) > ends && far(here, end) > ends;
            for (id, edge) in net.edges(at).collect::<Vec<_>>() {
                let more = match edge.way {
                    SEAM_WAY => 0.0,
                    DOOR_WAY => edge.meters * DOOR * 3.0,
                    way => {
                        let way = net.way(way);
                        if !allowed(mode, edge.along) || middle && matches!(way.class, Class::Street | Class::Living | Class::Service | Class::Track) { continue; }
                        let Some((time, feel)) = pace(mode, way) else { continue };
                        edge.meters * time * feel
                    }
                };
                let total = cost[at as usize] + more;
                if total < cost[edge.to as usize] {
                    cost[edge.to as usize] = total;
                    came[edge.to as usize] = (at, id);
                    open.push(Reverse((Cost(total + far(net.points[edge.to as usize], end) as f32 * ahead), edge.to)));
                }
            }
        }
        if cost[to as usize].is_finite() { break came; }
        // The small streets in between may be needed after all.
        if !std::mem::replace(&mut long, false) { return Err(if net.outside { "I found no way between these two. Part of it may lie outside the maps on this device." } else { "I found no way between these two on the maps here." }.into()); }
    };
    let mut path = vec![];
    let mut at = to;
    while at != from { let (before, id) = came[at as usize]; path.push((before, at, id)); at = before; }
    path.reverse();
    Ok(tell(&mut net, &path, mode, scale))
}

/// A stretch under one name.
struct Leg { name: u32, on: &'static str, meters: f64, from: usize, to: usize, along: u32 }

fn kind_of(way: Way) -> &'static str {
    if way.link { return "ramp"; }
    match way.class { Class::Steps => "steps", Class::Cycle => "cycle", Class::Path | Class::Foot | Class::Sidewalk | Class::Track => "path", Class::Square => "square", Class::Service => "service", _ => "street" }
}

/// Turn a chain of edges into a line, its length and time, and what to do where.
fn tell(net: &mut Net, path: &[(u32, u32, u32)], mode: Mode, scale: f64) -> Route {
    let (mut line, mut legs, mut meters, mut seconds) = (vec![], Vec::<Leg>::new(), 0.0f64, 0.0f64);
    for &(a, b, id) in path {
        let edge = net.edge(id);
        if edge.way == DOOR_WAY || edge.way == SEAM_WAY { if edge.way == DOOR_WAY { seconds += f64::from(edge.meters * DOOR); } continue; }
        let way = net.way(edge.way);
        if line.is_empty() { line.push(net.points[a as usize]); }
        let from = line.len() - 1;
        line.push(net.points[b as usize]);
        let long = f64::from(edge.meters);
        meters += long;
        seconds += long * f64::from(pace(mode, way).map_or(1.0, |p| p.0));
        let on = kind_of(way);
        match legs.last_mut() {
            Some(leg) if leg.name == way.name && (way.name != 0 || leg.on == on) => { leg.meters += long; leg.to = line.len() - 1; }
            _ => legs.push(Leg { name: way.name, on, meters: long, from, to: line.len() - 1, along: 0 }),
        }
    }
    // Crossings and other scraps without a name belong to what came before,
    // and a name that is only interrupted goes on.
    let mut kept: Vec<Leg> = vec![];
    for leg in legs {
        let scrap = leg.name == 0 && leg.meters < if leg.on == "steps" { 12.0 } else { 35.0 } || leg.meters < 6.0;
        match kept.last_mut() {
            Some(last) if scrap || last.name == leg.name && (leg.name != 0 || last.on == leg.on) => { last.meters += leg.meters; last.to = leg.to; }
            Some(last) if last.name == 0 && last.on != "steps" && last.meters < 35.0 && last.from == 0 => { last.name = leg.name; last.on = leg.on; last.meters += leg.meters; last.to = leg.to; }
            _ => kept.push(leg),
        }
    }
    // Where a line points, looking `reach` metres back or ahead.
    let heading = |at: usize, forward: bool| {
        let from = line[at];
        let mut to = from;
        for i in 1.. { let next = if forward { at + i } else { at.wrapping_sub(i) }; if next >= line.len() { break; } to = line[next]; if f64::from(to.0 - from.0).hypot(f64::from(to.1 - from.1)) * scale > 14.0 { break; } }
        let (dx, dy) = if forward { (to.0 - from.0, to.1 - from.1) } else { (from.0 - to.0, from.1 - to.1) };
        f64::from(dx).atan2(f64::from(-dy)).to_degrees().rem_euclid(360.0)
    };
    let bend = |at: usize| (heading(at, true) - heading(at, false) + 540.0).rem_euclid(360.0) - 180.0;
    // A pavement has no name to go by. So a walk along pavements is told turn
    // by turn, and each stretch by the street it runs beside.
    let far = |a: usize, b: usize| (a..b).map(|i| f64::from(line[i + 1].0 - line[i].0).hypot(f64::from(line[i + 1].1 - line[i].1)) * scale).sum::<f64>();
    let mut turned: Vec<Leg> = vec![];
    for leg in kept {
        if leg.name != 0 || leg.on == "steps" { turned.push(leg); continue; }
        let (mut from, mut left) = (leg.from, leg.meters);
        for at in leg.from + 1..leg.to {
            if bend(at).abs() < 50.0 || far(from, at) < 30.0 || far(at, leg.to) < 30.0 { continue; }
            let meters = far(from, at).min(left);
            turned.push(Leg { meters, from, to: at, ..leg });
            (from, left) = (at, left - meters);
        }
        turned.push(Leg { meters: left, from, ..leg });
    }
    for leg in &mut turned {
        if leg.name != 0 || leg.meters < 40.0 || !matches!(leg.on, "path" | "cycle") { continue; }
        let (a, b) = (line[leg.from], line[leg.to]);
        let lean = |dx: f64, dy: f64| dy.atan2(dx).to_degrees().rem_euclid(180.0);
        let (mine, half) = (lean(f64::from(b.0 - a.0), f64::from(b.1 - a.1)), far(leg.from, leg.to) / 2.0);
        let middle = (leg.from..leg.to).find(|&i| far(leg.from, i + 1) >= half).map_or(a, |i| { let (p, q) = (line[i], line[i + 1]); ((p.0 + q.0) / 2, (p.1 + q.1) / 2) });
        let near = net.around((f64::from(middle.0), f64::from(middle.1)), 28.0, |way| way.name != 0 && !way.link && matches!(way.class, Class::Trunk | Class::Primary | Class::Secondary | Class::Tertiary | Class::Street | Class::Living));
        let beside = near.into_iter().find(|&(p, q, ..)| { let (p, q) = (net.points[p as usize], net.points[q as usize]); let apart = (lean(f64::from(q.0 - p.0), f64::from(q.1 - p.1)) - mine).abs(); apart.min(180.0 - apart) < 25.0 });
        if let Some((_, _, way, ..)) = beside { leg.along = net.way(way).name; }
    }
    // A few metres straight on under another name are not worth a line.
    let mut legs: Vec<Leg> = vec![];
    for leg in turned {
        match legs.last_mut() {
            Some(last) if leg.meters < 25.0 && bend(leg.from).abs() < 22.0 || last.name == leg.name && leg.name != 0 => { last.meters += leg.meters; last.to = leg.to; if last.along == 0 { last.along = leg.along; } }
            _ => legs.push(leg),
        }
    }
    let mut steps: Vec<Step> = vec![];
    for leg in &legs {
        let turn = if steps.is_empty() { ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][((heading(0, true) + 22.5) / 45.0) as usize % 8] } else {
            match bend(leg.from) { a if a.abs() < 22.0 => "straight", a if a.abs() > 165.0 => "back", a if a > 115.0 => "sharp right", a if a < -115.0 => "sharp left", a if a > 55.0 => "right", a if a < -55.0 => "left", a if a > 0.0 => "slight right", _ => "slight left" }
        };
        steps.push(Step { turn, name: net.names[leg.name as usize].clone(), on: leg.on, meters: leg.meters.round(), at: leg.from, along: if leg.along == 0 { String::new() } else { net.names[leg.along as usize].clone() } });
    }
    let line = line.into_iter().map(|p| { let (lat, lon) = on_earth((f64::from(p.0), f64::from(p.1))); ((lon * 1e6).round() / 1e6, (lat * 1e6).round() / 1e6) }).collect();
    Route { mode, meters: meters.round(), seconds: seconds.round(), line, steps }
}

/// The streets one gets to within some minutes, in five shares of the time.
/// Each stretch is two points: longitude and latitude, twice.
pub fn reach(maps: Vec<&Saved>, from: (f64, f64), mode: Mode, minutes: f64) -> Result<Vec<Vec<[f64; 4]>>, String> {
    let start = place(from.0, from.1);
    let mut net = Net::new(maps);
    let (point, _) = door(&mut net, start, mode, true).ok_or("There is no street near this place on the maps here.")?;
    let most = (minutes.clamp(1.0, 60.0) * 60.0) as f32;
    let (mut time, mut done) = (vec![f32::INFINITY; net.points.len()], vec![false; net.points.len()]);
    let mut open = BinaryHeap::from([Reverse((Cost(0.0), point))]);
    let mut bands: Vec<Vec<[f64; 4]>> = vec![vec![]; 5];
    let mut drawn = HashSet::new();
    time[point as usize] = 0.0;
    while let Some(Reverse((Cost(now), at))) = open.pop() {
        if std::mem::replace(&mut done[at as usize], true) { continue; }
        net.reach(at);
        if net.read() > MOST { break; }
        time.resize(net.points.len(), f32::INFINITY); done.resize(net.points.len(), false);
        for (_, edge) in net.edges(at).collect::<Vec<_>>() {
            let more = match edge.way {
                SEAM_WAY => 0.0,
                DOOR_WAY => edge.meters * DOOR,
                way => { let way = net.way(way); if !allowed(mode, edge.along) || way.shut || way.yard { continue; } let Some((pace, _)) = pace(mode, way) else { continue }; edge.meters * pace }
            };
            let then = now + more;
            if edge.way > DOOR_WAY && drawn.insert((at.min(edge.to), at.max(edge.to))) {
                // The last stretch is walked only as far as the time goes.
                let share = if then <= most { 1.0 } else { f64::from((most - now) / more) };
                let (p, q) = (net.points[at as usize], net.points[edge.to as usize]);
                let (a, b) = (on_earth((f64::from(p.0), f64::from(p.1))), on_earth((f64::from(p.0) + f64::from(q.0 - p.0) * share, f64::from(p.1) + f64::from(q.1 - p.1) * share)));
                let round = |v: f64| (v * 1e5).round() / 1e5;
                bands[((now / most * 5.0) as usize).min(4)].push([round(a.1), round(a.0), round(b.1), round(b.0)]);
            }
            if then < most && then < time[edge.to as usize] { time[edge.to as usize] = then; open.push(Reverse((Cost(then), edge.to))); }
        }
    }
    if bands[0].is_empty() { return Err("There is no street near this place on the maps here.".into()); }
    Ok(bands)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::maps::testing::{layer, middle, saved, Folder};
    type Thing<'a> = (&'a [(&'a str, &'a str)], &'a [(i32, i32)]);

    const STREET: [(&str, &str); 2] = [("kind", "minor_road"), ("kind_detail", "residential")];
    fn named<'a>(name: &'a str, more: &[(&'a str, &'a str)]) -> Vec<(&'a str, &'a str)> { let mut tags = STREET.to_vec(); tags.push(("name", name)); tags.extend(more); tags }
    /// Where a step of a square is on Earth.
    fn spot((x, y): (u32, u32), px: i32, py: i32) -> (f64, f64) { on_earth((f64::from(x) * 4096.0 + f64::from(px), f64::from(y) * 4096.0 + f64::from(py))) }
    fn meter((_, y): (u32, u32)) -> f64 { step_meters(f64::from(y) * 4096.0 + 2048.0) }

    #[test]
    fn a_way_crosses_squares_and_is_told_in_steps() {
        let (folder, at) = (Folder::new(), middle());
        // The map draws a street a little beyond a square's edge, in both squares.
        let (main, oak) = (named("Main Street", &[]), named("Oak Avenue", &[]));
        let west = layer("roads", &[(&main, &[(500, 2000), (4126, 2000)])]);
        let east = layer("roads", &[(&main, &[(-30, 2001), (2000, 2001)]), (&oak, &[(2000, 400), (2000, 3500)])]);
        let map = saved(&folder.0, &[(at, west), ((at.0 + 1, at.1), east)]);
        let way = route(vec![&map], spot(at, 600, 2010), spot((at.0 + 1, at.1), 2012, 3400), Mode::Walk).unwrap();
        let steps: Vec<_> = way.steps.iter().map(|s| (s.turn, s.name.as_str(), s.on)).collect();
        assert_eq!(steps, [("east", "Main Street", "street"), ("right", "Oak Avenue", "street")]);
        let long = (4096.0 - 600.0 + 2000.0 + 1400.0) * meter(at);
        assert!((way.meters - long).abs() < long * 0.02, "{} against {long}", way.meters);
        // 4.8 km/h on foot.
        assert!((way.seconds - long / 4.8 * 3.6).abs() < 30.0, "{}", way.seconds);
        assert_eq!(way.steps[1].at, way.line.iter().position(|p| (p.0 - spot((at.0 + 1, at.1), 2000, 2001).1).abs() < 1e-5).unwrap());
        // The other way round one turns left, and a bike is faster.
        let back = route(vec![&map], spot((at.0 + 1, at.1), 2012, 3400), spot(at, 600, 2010), Mode::Bike).unwrap();
        assert_eq!(back.steps.iter().map(|s| s.turn).collect::<Vec<_>>(), ["north", "left"]);
        assert!(back.seconds < way.seconds / 2.5 && (back.meters - way.meters).abs() < 3.0);
        // Nothing is near a start far out in the fields.
        assert_eq!(route(vec![&map], spot(at, 600, -9000), spot(at, 600, 2010), Mode::Walk).unwrap_err(), "There is no street near the start on the maps here.");
    }

    #[test]
    fn a_walk_along_pavements_is_told_turn_by_turn_and_by_the_street_beside() {
        let (folder, at) = (Folder::new(), middle());
        // A pavement with no name runs beside one road, then round the corner beside another.
        // On a big road a walker keeps to the pavement.
        let big = |name| vec![("kind", "major_road"), ("kind_detail", "primary"), ("name", name)];
        let (main, oak, pavement) = (big("Main Street"), big("Oak Avenue"), [("kind", "path"), ("kind_detail", "sidewalk")]);
        let roads: [Thing; 3] = [(&main, &[(500, 2000), (3000, 2000)]), (&oak, &[(3000, 2000), (3000, 3800)]), (&pavement, &[(500, 2040), (2960, 2040), (2960, 3800)])];
        let map = saved(&folder.0, &[(at, layer("roads", &roads))]);
        let way = route(vec![&map], spot(at, 600, 2044), spot(at, 2956, 3700), Mode::Walk).unwrap();
        let steps: Vec<_> = way.steps.iter().map(|s| (s.turn, s.name.as_str(), s.on, s.along.as_str())).collect();
        assert_eq!(steps, [("east", "", "path", "Main Street"), ("right", "", "path", "Oak Avenue")]);
        assert!((way.steps[0].meters + way.steps[1].meters - way.meters).abs() < 2.0, "{:?} against {}", way.steps, way.meters);
        // A street with a name needs no other street to go by.
        let street = route(vec![&map], spot(at, 600, 1990), spot(at, 2900, 1990), Mode::Drive).unwrap();
        assert!(street.steps.iter().all(|s| s.along.is_empty()));
    }

    #[test]
    fn a_car_keeps_to_one_way_streets_and_a_walker_does_not() {
        let (folder, at) = (Folder::new(), middle());
        let (one, round) = (named("One Way", &[("oneway", "yes")]), named("Loop Road", &[]));
        let map = saved(&folder.0, &[(at, layer("roads", &[(&one, &[(1000, 1000), (3000, 1000)]), (&round, &[(1000, 1000), (1000, 2000), (3000, 2000), (3000, 1000)])]))]);
        let (east, west) = (spot(at, 2700, 996), spot(at, 1300, 996));
        let (walk, drive, with) = (route(vec![&map], east, west, Mode::Walk).unwrap(), route(vec![&map], east, west, Mode::Drive).unwrap(), route(vec![&map], west, east, Mode::Drive).unwrap());
        assert!((walk.meters - 1400.0 * meter(at)).abs() < 4.0, "{}", walk.meters);
        assert!((with.meters - walk.meters).abs() < 4.0 && with.steps.len() == 1);
        assert!(drive.meters > walk.meters * 2.5 && drive.steps.iter().any(|s| s.name == "Loop Road"), "{:?}", drive.steps);
    }

    #[test]
    fn a_bridge_does_not_meet_the_street_beneath_it() {
        let (folder, at) = (Folder::new(), middle());
        let (bridge, low, ramp) = (named("High Bridge", &[("is_bridge", "yes")]), named("Low Road", &[]), named("Ramp Road", &[]));
        let roads = layer("roads", &[(&bridge, &[(1000, 2000), (3000, 2000)]), (&low, &[(2000, 1000), (2000, 3000)]), (&ramp, &[(3000, 2000), (3000, 3000), (2000, 3000)])]);
        let map = saved(&folder.0, &[(at, roads)]);
        let way = route(vec![&map], spot(at, 1010, 1996), spot(at, 1996, 1010), Mode::Walk).unwrap();
        assert!(way.meters > 5800.0 * meter(at), "{}", way.meters);
        assert_eq!(way.steps.iter().map(|s| s.name.as_str()).collect::<Vec<_>>(), ["High Bridge", "Ramp Road", "Low Road"]);
        // Two streets on the ground that cross without a shared point do meet.
        let (a, b) = (named("First Street", &[]), named("Second Street", &[]));
        drop(map);
        let map = saved(&folder.0, &[(at, layer("roads", &[(&a, &[(1000, 2000), (3000, 2000)]), (&b, &[(2000, 1000), (2000, 3000)])]))]);
        let way = route(vec![&map], spot(at, 1010, 1996), spot(at, 1996, 1010), Mode::Walk).unwrap();
        assert!((way.meters - 1980.0 * meter(at)).abs() < 6.0, "{}", way.meters);
    }

    #[test]
    fn minutes_on_foot_reach_just_so_far() {
        let (folder, at) = (Folder::new(), middle());
        let long = named("Long Street", &[]);
        let map = saved(&folder.0, &[(at, layer("roads", &[(&long, &[(200, 2000), (3900, 2000)])]))]);
        let from = spot(at, 200, 2000);
        let bands = reach(vec![&map], from, Mode::Walk, 5.0).unwrap();
        assert_eq!(bands.len(), 5);
        // 4.8 km/h for five minutes is 400 m.
        let far = bands.iter().flatten().map(|l| (l[2] - from.1) * from.0.to_radians().cos() * 111_320.0).fold(0.0, f64::max);
        assert!((far - 400.0).abs() < 8.0, "{far}");
        assert!(reach(vec![&map], spot(at, 200, -9000), Mode::Walk, 5.0).is_err());
    }

    /// Real saved areas, when they are on this machine: ATHENA_MAPS=<folder> cargo test real_ways -- --ignored
    #[test]
    #[ignore = "needs saved maps"]
    fn real_ways() {
        let folder = std::env::var("ATHENA_MAPS").expect("ATHENA_MAPS");
        let maps: Vec<Saved> = std::fs::read_dir(folder).unwrap().flatten().filter_map(|e| Saved::open(&e.path()).ok()).filter(|m| m.area.id != "world").collect();
        for map in &maps {
            let (lat, lon) = (map.area.lat, map.area.lon);
            for mode in [Mode::Walk, Mode::Bike, Mode::Drive] {
                let way = route(vec![map], (lat - 0.012, lon - 0.012), (lat + 0.012, lon + 0.012), mode).unwrap_or_else(|e| panic!("{} {mode:?}: {e}", map.area.name));
                assert!(way.meters > 2_500.0 && way.meters < 12_000.0 && way.steps.len() > 2, "{} {mode:?} {}", map.area.name, way.meters);
            }
        }
    }
}
