//! MAP-2: the streets and paths of a saved map as a net one can walk through.
//!
//! The map holds drawings, not a net: a street is a line in every square it
//! crosses, cut a little beyond the square's edge, and the point where two
//! streets meet may be missing from both. So the lines are cut at the edge,
//! joined where they touch or cross on the same level, and joined again from
//! square to square. Squares are read when a way first reaches them.

use crate::maps::{number, Field, Saved, Wire};
use std::collections::HashMap;

/// Map squares are read at this zoom, 4096 steps wide.
pub const DEEP: u8 = 15;
pub const SIDE: i32 = 4096;
/// Lines that miss each other by no more than this are meant to touch.
const TOUCH: f64 = 2.0;
/// An end that touches nothing may be meant for a line this near, about a metre.
const LOOSE: f64 = 6.0;
/// The same line, cut in two squares, may differ by this much at the edge.
const SEAM: i32 = 4;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Class { Motorway, Trunk, Primary, Secondary, Tertiary, Street, Living, Service, Track, Path, Foot, Sidewalk, Cycle, Steps, Square }

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct Way { pub class: Class, pub link: bool, pub yard: bool, pub shut: bool, pub one: bool, pub level: i8, pub name: u32 }

/// A tag's value; only words and numbers matter here.
#[derive(Clone, Copy, Debug)]
pub(crate) enum Value<'a> { Text(&'a str), Yes, Other }
pub(crate) struct Layer<'a> { keys: Vec<&'a str>, values: Vec<Value<'a>>, features: Vec<&'a [u8]>, extent: i64 }
pub(crate) type Line = Vec<(i32, i32)>;

/// One drawing layer of a square, or None when it has none by that name.
pub(crate) fn layer<'a>(raw: &'a [u8], title: &str) -> Option<Layer<'a>> {
    for (n, field) in Wire::new(raw) {
        let (3, Field::Bytes(body)) = (n, field) else { continue };
        if !Wire::new(body).any(|(n, f)| matches!((n, f), (1, Field::Bytes(b)) if b == title.as_bytes())) { continue; }
        let mut out = Layer { keys: vec![], values: vec![], features: vec![], extent: 4096 };
        for (n, field) in Wire::new(body) {
            match (n, field) {
                (2, Field::Bytes(b)) => out.features.push(b),
                (3, Field::Bytes(b)) => out.keys.push(std::str::from_utf8(b).unwrap_or("")),
                (4, Field::Bytes(b)) => out.values.push(Wire::new(b).find_map(|(n, f)| match (n, f) { (1, Field::Bytes(s)) => std::str::from_utf8(s).ok().map(Value::Text), (7, Field::Number(1)) => Some(Value::Yes), _ => None }).unwrap_or(Value::Other)),
                (5, Field::Number(n)) => out.extent = n.clamp(1, 1 << 16) as i64,
                _ => {}
            }
        }
        return Some(out);
    }
    None
}
impl<'a> Layer<'a> {
    /// Every feature's tags, and its lines in steps of a square 4096 wide.
    pub(crate) fn each(&self, mut take: impl FnMut(&dyn Fn(&str) -> Option<Value<'a>>, &dyn Fn() -> Vec<Line>)) {
        for feature in &self.features {
            let (mut tags, mut shape) = (&[][..], &[][..]);
            for (n, field) in Wire::new(feature) { match (n, field) { (2, Field::Bytes(b)) => tags = b, (4, Field::Bytes(b)) => shape = b, _ => {} } }
            let mut pairs = vec![];
            let mut i = 0;
            while let (Some(k), Some(v)) = (number(tags, &mut i), number(tags, &mut i)) { if let (Some(k), Some(v)) = (self.keys.get(k as usize), self.values.get(v as usize)) { pairs.push((*k, *v)); } }
            take(&|key| pairs.iter().find(|(k, _)| *k == key).map(|(_, v)| *v), &|| self.lines(shape));
        }
    }
    fn lines(&self, shape: &[u8]) -> Vec<Line> {
        let (mut i, mut x, mut y, mut out) = (0, 0i64, 0i64, Vec::<Line>::new());
        while let Some(command) = number(shape, &mut i) {
            if command & 7 == 7 { continue; }
            for _ in 0..(command >> 3).min(50_000) {
                let (Some(dx), Some(dy)) = (number(shape, &mut i), number(shape, &mut i)) else { return out };
                x += (dx >> 1) as i64 ^ -((dx & 1) as i64);
                y += (dy >> 1) as i64 ^ -((dy & 1) as i64);
                if command & 7 == 1 { out.push(vec![]); }
                let at = ((x * i64::from(SIDE) / self.extent).clamp(-60_000, 60_000) as i32, (y * i64::from(SIDE) / self.extent).clamp(-60_000, 60_000) as i32);
                if let Some(line) = out.last_mut() { if line.last() != Some(&at) { line.push(at); } }
            }
        }
        out
    }
}

fn class_of(kind: &str, detail: &str) -> Option<Class> {
    Some(match detail.strip_suffix("_link").unwrap_or(detail) {
        "motorway" => Class::Motorway, "trunk" => Class::Trunk, "primary" => Class::Primary, "secondary" => Class::Secondary, "tertiary" => Class::Tertiary,
        "residential" | "unclassified" | "road" => Class::Street, "living_street" => Class::Living, "service" | "driveway" | "parking_aisle" => Class::Service, "track" => Class::Track,
        "steps" => Class::Steps, "pedestrian" => Class::Square, "cycleway" => Class::Cycle, "sidewalk" | "crossing" => Class::Sidewalk, "footway" | "corridor" | "alley" | "platform" | "pier" => Class::Foot,
        "raceway" | "construction" | "proposed" | "runway" | "taxiway" | "via_ferrata" => return None,
        _ => match kind { "highway" => Class::Motorway, "major_road" => Class::Secondary, "minor_road" => Class::Street, "path" => Class::Path, _ => return None },
    })
}

#[derive(Clone, Copy, Debug)]
pub struct Edge { pub to: u32, pub way: u32, pub meters: f32, pub along: bool, next: u32 }
const END: u32 = u32::MAX;
/// A way made of nothing: two halves of one point at a square's edge.
pub const SEAM_WAY: u32 = 0;
/// From a place to the nearest street and back.
pub const DOOR_WAY: u32 = 1;

#[derive(Default)]
struct Square { border: [Vec<(i32, i8, u32)>; 4], pieces: Vec<(u32, u32, u32, f32)> }

/// The net, as far as it has been read.
pub struct Net<'a> {
    maps: Vec<&'a Saved>,
    pub points: Vec<(i32, i32)>,
    first: Vec<u32>,
    edges: Vec<Edge>,
    ways: Vec<Way>,
    way_ids: HashMap<Way, u32>,
    pub names: Vec<String>,
    name_ids: HashMap<String, u32>,
    ids: HashMap<(i32, i32, i8), u32>,
    squares: HashMap<(i32, i32), Square>,
    /// The search came to the edge of the maps here.
    pub outside: bool,
}

/// Where a point on Earth is on the whole map, in steps.
pub fn place(lat: f64, lon: f64) -> (f64, f64) {
    let all = f64::from(1u32 << DEEP) * f64::from(SIDE);
    ((lon + 180.0) / 360.0 * all, (1.0 - lat.to_radians().tan().asinh() / std::f64::consts::PI) / 2.0 * all)
}
pub fn on_earth((x, y): (f64, f64)) -> (f64, f64) {
    let all = f64::from(1u32 << DEEP) * f64::from(SIDE);
    ((std::f64::consts::PI * (1.0 - 2.0 * y / all)).sinh().atan().to_degrees(), x / all * 360.0 - 180.0)
}
/// Metres in one step, which shrinks away from the equator.
pub fn step_meters(y: f64) -> f64 { 40_075_016.686 * on_earth((0.0, y)).0.to_radians().cos() / (f64::from(1u32 << DEEP) * f64::from(SIDE)) }

/// The part of a line inside the square, as pieces.
fn cut(line: &[(i32, i32)]) -> Vec<Vec<(i32, i32)>> {
    let most = f64::from(SIDE);
    let mut out: Vec<Vec<(i32, i32)>> = vec![];
    let mut open = false;
    for pair in line.windows(2) {
        let (a, b) = ((f64::from(pair[0].0), f64::from(pair[0].1)), (f64::from(pair[1].0), f64::from(pair[1].1)));
        let (dx, dy, mut from, mut to, mut gone) = (b.0 - a.0, b.1 - a.1, 0.0f64, 1.0f64, false);
        for (p, q) in [(-dx, a.0), (dx, most - a.0), (-dy, a.1), (dy, most - a.1)] {
            if p == 0.0 { gone |= q < 0.0; } else { let t = q / p; if p < 0.0 { from = from.max(t); } else { to = to.min(t); } }
        }
        if gone || from > to { open = false; continue; }
        let at = |t: f64| ((a.0 + dx * t).round() as i32, (a.1 + dy * t).round() as i32);
        let (head, tail) = (if from == 0.0 { pair[0] } else { at(from) }, if to == 1.0 { pair[1] } else { at(to) });
        if !open || from > 0.0 { out.push(vec![head]); }
        let piece = out.last_mut().unwrap();
        if piece.last() != Some(&tail) { piece.push(tail); }
        open = to == 1.0;
    }
    out.retain(|p| p.len() > 1);
    out
}

struct Piece { way: u32, level: i8, class: Class, points: Vec<(i32, i32)>, cuts: Vec<(usize, f64, (i32, i32, i8))> }
const CELL: i32 = 128;
fn cells(a: (i32, i32), b: (i32, i32)) -> impl Iterator<Item = (i32, i32)> {
    let (x0, x1, y0, y1) = (((a.0.min(b.0) - 6) / CELL).max(0), (a.0.max(b.0) + 6) / CELL, ((a.1.min(b.1) - 6) / CELL).max(0), (a.1.max(b.1) + 6) / CELL);
    (x0..=x1).flat_map(move |x| (y0..=y1).map(move |y| (x, y)))
}
/// How far a point is from a line between two points, and where along it.
pub fn beside(p: (f64, f64), a: (f64, f64), b: (f64, f64)) -> (f64, f64) {
    let (dx, dy) = (b.0 - a.0, b.1 - a.1);
    let long = dx * dx + dy * dy;
    let t = if long == 0.0 { 0.0 } else { (((p.0 - a.0) * dx + (p.1 - a.1) * dy) / long).clamp(0.0, 1.0) };
    ((a.0 + dx * t - p.0).hypot(a.1 + dy * t - p.1), t)
}
const fn real(p: (i32, i32)) -> (f64, f64) { (p.0 as f64, p.1 as f64) }

impl<'a> Net<'a> {
    pub fn new(maps: Vec<&'a Saved>) -> Self {
        let none = |level| Way { class: Class::Foot, link: false, yard: false, shut: false, one: false, level, name: 0 };
        Self { maps, points: vec![], first: vec![], edges: vec![], ways: vec![none(100), none(101)], way_ids: HashMap::new(), names: vec![String::new()], name_ids: HashMap::from([(String::new(), 0)]), ids: HashMap::new(), squares: HashMap::new(), outside: false }
    }
    pub fn way(&self, id: u32) -> Way { self.ways[id as usize] }
    pub fn read(&self) -> usize { self.squares.len() }
    pub fn edges(&self, point: u32) -> impl Iterator<Item = (u32, Edge)> + '_ {
        let mut at = self.first[point as usize];
        std::iter::from_fn(move || { if at == END { return None; } let (id, edge) = (at, self.edges[at as usize]); at = edge.next; Some((id, edge)) })
    }
    pub fn edge(&self, id: u32) -> Edge { self.edges[id as usize] }
    pub fn point(&mut self, x: i32, y: i32) -> u32 { self.points.push((x, y)); self.first.push(END); self.points.len() as u32 - 1 }
    fn shared(&mut self, key: (i32, i32, i8)) -> u32 { if let Some(&id) = self.ids.get(&key) { return id; } let id = self.point(key.0, key.1); self.ids.insert(key, id); id }
    pub fn join(&mut self, from: u32, to: u32, way: u32, meters: f32, along: bool) { let next = self.first[from as usize]; self.edges.push(Edge { to, way, meters, along, next }); self.first[from as usize] = self.edges.len() as u32 - 1; }

    /// Read every square that holds this point; at an edge there are two.
    pub fn reach(&mut self, point: u32) {
        let (x, y) = self.points[point as usize];
        let (sx, sy) = (x.div_euclid(SIDE), y.div_euclid(SIDE));
        self.square(sx, sy);
        if x.rem_euclid(SIDE) == 0 { self.square(sx - 1, sy); }
        if y.rem_euclid(SIDE) == 0 { self.square(sx, sy - 1); }
    }
    pub fn square(&mut self, sx: i32, sy: i32) {
        if self.squares.contains_key(&(sx, sy)) { return; }
        self.squares.insert((sx, sy), Square::default());
        let raw = if sx < 0 || sy < 0 { None } else { self.maps.iter().find_map(|m| m.tile(DEEP, sx as u32, sy as u32)) };
        match raw { Some(raw) => { let pieces = self.pieces(&raw); self.weave(sx, sy, pieces); } None => self.outside = true }
    }

    fn pieces(&mut self, raw: &[u8]) -> Vec<Piece> {
        let mut out = vec![];
        let Some(roads) = layer(raw, "roads") else { return out };
        roads.each(|tag, lines| {
            let text = |key: &str| match tag(key) { Some(Value::Text(t)) => t, _ => "" };
            let Some(class) = class_of(text("kind"), text("kind_detail")) else { return };
            let yes = |key: &str| matches!(tag(key), Some(Value::Yes)) || text(key) == "yes";
            let name = [text("name:en"), text("name"), text("ref")].into_iter().find(|n| !n.is_empty() && n.len() < 160).unwrap_or("");
            let name = match self.name_ids.get(name) { Some(&id) => id, None => { let id = self.names.len() as u32; self.names.push(name.into()); self.name_ids.insert(name.into(), id); id } };
            let back = text("oneway") == "-1";
            let level = if yes("is_bridge") { 1 } else if yes("is_tunnel") { -1 } else { 0 };
            let way = Way { class, link: text("kind_detail").ends_with("_link") || yes("is_link"), yard: matches!(text("service"), "driveway" | "parking_aisle" | "drive-through"), shut: matches!(text("access"), "no" | "private"), one: back || text("oneway") == "yes" || class == Class::Motorway, level, name };
            let id = *self.way_ids.entry(way).or_insert_with(|| { self.ways.push(way); self.ways.len() as u32 - 1 });
            for mut line in lines() {
                if back { line.reverse(); }
                for points in cut(&line) { out.push(Piece { way: id, level, class, points, cuts: vec![] }); }
            }
        });
        out
    }

    /// Join the pieces of one square where they meet, and the square to its neighbours.
    fn weave(&mut self, sx: i32, sy: i32, mut pieces: Vec<Piece>) {
        let edge = |p: (i32, i32)| p.0 <= 0 || p.1 <= 0 || p.0 >= SIDE || p.1 >= SIDE;
        let mut grid: HashMap<(i32, i32), Vec<(u32, u32)>> = HashMap::new();
        for (i, piece) in pieces.iter().enumerate() { for (j, pair) in piece.points.windows(2).enumerate() { for cell in cells(pair[0], pair[1]) { grid.entry(cell).or_default().push((i as u32, j as u32)); } } }
        // The point's own key: the end of a bridge or tunnel lies on the ground.
        let key = |piece: &Piece, at: usize| { let p = piece.points[at]; let end = at == 0 || at + 1 == piece.points.len(); (p.0, p.1, if end && !edge(p) { 0 } else { piece.level }) };
        let mut cuts: Vec<(usize, usize, f64, (i32, i32, i8))> = vec![];
        for (i, piece) in pieces.iter().enumerate() {
            for (at, &p) in piece.points.iter().enumerate() {
                let end = (at == 0 || at + 1 == piece.points.len()) && !edge(p);
                let (mut met, mut close) = (!end, None::<(usize, usize, f64, f64)>);
                for &(k, j) in grid.get(&(p.0 / CELL, p.1 / CELL)).into_iter().flatten() {
                    let (k, j) = (k as usize, j as usize);
                    let other = &pieces[k];
                    if k == i && (j == at || j + 1 == at) || !end && other.level != piece.level { continue; }
                    let (a, b) = (other.points[j], other.points[j + 1]);
                    let (away, t) = beside(real(p), real(a), real(b));
                    if p == a || p == b { met |= k != i; continue; }
                    if away <= if end { TOUCH } else { 1.0 } { met = true; cuts.push((k, j, t, key(piece, at))); }
                    else if k != i && away <= LOOSE && close.is_none_or(|c| away < c.3) { close = Some((k, j, t, away)); }
                }
                if let (false, Some((k, j, t, _))) = (met, close) { cuts.push((k, j, t, key(piece, at))); }
            }
        }
        for list in grid.values() {
            for (n, &(i, j)) in list.iter().enumerate() {
                for &(k, l) in &list[n + 1..] {
                    let (one, two) = (&pieces[i as usize], &pieces[k as usize]);
                    if i == k || one.level != 0 || two.level != 0 || one.class == Class::Motorway || two.class == Class::Motorway { continue; }
                    let (a, b, c, d) = (real(one.points[j as usize]), real(one.points[j as usize + 1]), real(two.points[l as usize]), real(two.points[l as usize + 1]));
                    let (r, s) = ((b.0 - a.0, b.1 - a.1), (d.0 - c.0, d.1 - c.1));
                    let turn = r.0 * s.1 - r.1 * s.0;
                    if turn == 0.0 { continue; }
                    let (t, u) = (((c.0 - a.0) * s.1 - (c.1 - a.1) * s.0) / turn, ((c.0 - a.0) * r.1 - (c.1 - a.1) * r.0) / turn);
                    if t <= 0.0 || t >= 1.0 || u <= 0.0 || u >= 1.0 { continue; }
                    let at = ((a.0 + r.0 * t).round() as i32, (a.1 + r.1 * t).round() as i32, 0);
                    cuts.push((i as usize, j as usize, t, at));
                    cuts.push((k as usize, l as usize, u, at));
                }
            }
        }
        for (k, j, t, at) in cuts { pieces[k].cuts.push((j, t, at)); }
        let (ox, oy) = (sx * SIDE, sy * SIDE);
        let scale = step_meters(f64::from(oy + SIDE / 2)) as f32;
        let mut square = Square::default();
        for mut piece in pieces {
            piece.cuts.sort_by(|a, b| a.0.cmp(&b.0).then(a.1.total_cmp(&b.1)));
            let mut path: Vec<u32> = vec![];
            let mut next = 0;
            for at in 0..piece.points.len() {
                let own = key(&piece, at);
                let id = self.shared((own.0 + ox, own.1 + oy, own.2));
                if edge(piece.points[at]) {
                    let p = piece.points[at];
                    for (side, on, along) in [(0, p.0 <= 0, p.1), (1, p.0 >= SIDE, p.1), (2, p.1 <= 0, p.0), (3, p.1 >= SIDE, p.0)] { if on { square.border[side].push((along, piece.level, id)); } }
                }
                if path.last() != Some(&id) { path.push(id); }
                while next < piece.cuts.len() && piece.cuts[next].0 == at { let (x, y, level) = piece.cuts[next].2; let id = self.shared((x + ox, y + oy, level)); if path.last() != Some(&id) { path.push(id); } next += 1; }
            }
            let one = self.ways[piece.way as usize].one;
            for pair in path.windows(2) {
                let (a, b) = (self.points[pair[0] as usize], self.points[pair[1] as usize]);
                let meters = f64::from(a.0 - b.0).hypot(f64::from(a.1 - b.1)) as f32 * scale;
                self.join(pair[0], pair[1], piece.way, meters, true);
                self.join(pair[1], pair[0], piece.way, meters, !one);
                square.pieces.push((pair[0], pair[1], piece.way, meters));
            }
        }
        for (side, dx, dy, theirs) in [(0usize, -1, 0, 1usize), (1, 1, 0, 0), (2, 0, -1, 3), (3, 0, 1, 2)] {
            let Some(other) = self.squares.get(&(sx + dx, sy + dy)) else { continue };
            let pairs: Vec<(u32, u32)> = square.border[side].iter().filter_map(|&(at, level, id)| other.border[theirs].iter().filter(|o| o.1 == level && (o.0 - at).abs() <= SEAM).min_by_key(|o| (o.0 - at).abs()).map(|o| (id, o.2))).filter(|(a, b)| a != b).collect();
            for (a, b) in pairs { self.join(a, b, SEAM_WAY, 0.0, true); self.join(b, a, SEAM_WAY, 0.0, true); }
        }
        self.squares.insert((sx, sy), square);
    }

    /// The streets around a place that `fits`, nearest first: both ends, the
    /// way, how far away in metres, and how far along.
    pub fn around(&mut self, at: (f64, f64), most: f64, fits: impl Fn(Way) -> bool) -> Vec<(u32, u32, u32, f64, f64)> {
        let scale = step_meters(at.1);
        let wide = most / scale;
        let mut found = vec![];
        for sx in ((at.0 - wide) / f64::from(SIDE)).floor() as i32..=((at.0 + wide) / f64::from(SIDE)).floor() as i32 {
            for sy in ((at.1 - wide) / f64::from(SIDE)).floor() as i32..=((at.1 + wide) / f64::from(SIDE)).floor() as i32 {
                self.square(sx, sy);
                for &(a, b, way, _) in &self.squares[&(sx, sy)].pieces {
                    if !fits(self.ways[way as usize]) { continue; }
                    let (away, t) = beside(at, real(self.points[a as usize]), real(self.points[b as usize]));
                    if away < wide { found.push((a, b, way, away * scale, t)); }
                }
            }
        }
        found.sort_by(|a, b| a.3.total_cmp(&b.3));
        found
    }
}
