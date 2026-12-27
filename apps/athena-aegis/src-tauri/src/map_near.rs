//! MAP-2: what is around a place on the saved maps: the nearest of a kind,
//! with or without a name, a house by its number, and the address of a spot.
//! Read from the map's own squares, so it works with areas saved before.

use crate::map_roads::{beside, layer, on_earth, place, step_meters, Value, DEEP, SIDE};
use crate::maps::{plain, Name, Saved};
use std::collections::{HashSet, VecDeque};

/// What people call a kind of place, in six languages, and the map's own words.
const KINDS: &[(&str, &[&str])] = &[
    ("coffee cafe coffee_shop coffeehouse kaffee kaffeehaus cafeteria caffe", &["cafe", "coffee_shop", "coffee"]),
    ("food eat lunch dinner essen comida cibo manger", &["restaurant", "fast_food", "food_court"]),
    ("restaurant restaurante ristorante gaststatte", &["restaurant"]),
    ("fast_food imbiss", &["fast_food"]),
    ("pharmacy drugstore chemist apotheke farmacia pharmacie", &["pharmacy"]),
    ("hospital emergency_room krankenhaus hopital ospedale", &["hospital"]),
    ("doctor clinic arzt medecin medico", &["doctors", "clinic"]),
    ("dentist zahnarzt dentiste dentista", &["dentist"]),
    ("vet veterinarian tierarzt veterinaire veterinario", &["veterinary"]),
    ("school schule escuela ecole scuola escola", &["school"]),
    ("kindergarten kita daycare", &["kindergarten", "childcare"]),
    ("university college universitat universidad universite universita universidade", &["university", "college"]),
    ("library bibliothek bucherei biblioteca bibliotheque", &["library"]),
    ("museum museo musee museu", &["museum"]),
    ("sight attraction landmark sehenswurdigkeit monumento", &["attraction", "monument", "castle", "museum", "viewpoint"]),
    ("viewpoint lookout aussichtspunkt mirador belvedere miradouro", &["viewpoint"]),
    ("park parque parc parco", &["park", "garden"]),
    ("playground spielplatz aire_de_jeux parco_giochi", &["playground"]),
    ("hotel", &["hotel", "hostel", "guest_house", "motel"]),
    ("gas_station fuel petrol_station gas tankstelle gasolinera station_service benzinaio posto", &["fuel"]),
    ("charging_station charger ev_charger ladestation ladesaule borne_de_recharge colonnina carregador", &["charging_station"]),
    ("parking car_park parking_lot parking_garage parkplatz parkhaus aparcamiento parcheggio estacionamento", &["parking", "parking_entrance"]),
    ("supermarket supermarkt supermercado supermarche supermercato", &["supermarket"]),
    ("grocery grocery_store groceries lebensmittel", &["supermarket", "grocery", "convenience", "greengrocer"]),
    ("convenience_store corner_shop kiosk spati", &["convenience", "kiosk"]),
    ("bakery backerei panaderia boulangerie panificio padaria", &["bakery", "pastry"]),
    ("ice_cream eisdiele heladeria glacier gelateria sorveteria", &["ice_cream"]),
    ("bank", &["bank"]),
    ("atm cash_machine geldautomat cajero distributeur bancomat multibanco", &["atm", "bank"]),
    ("post_office post correos poste correios", &["post_office"]),
    ("mailbox post_box letter_box briefkasten", &["post_box"]),
    ("toilet restroom bathroom wc toilette bano banheiro", &["toilets"]),
    ("drinking_water water_fountain trinkwasser fuente fontanella bebedouro", &["drinking_water"]),
    ("bench bank_to_sit sitzbank", &["bench"]),
    ("airport flughafen aeropuerto aeroport aeroporto", &["aerodrome", "airport"]),
    ("station train_station subway_station metro_station subway metro train bahnhof estacion gare stazione estacao", &["station", "train_station", "subway_station", "subway_entrance", "halt"]),
    ("bus_stop bus bushaltestelle haltestelle parada arret_de_bus fermata", &["bus_stop", "bus_station"]),
    ("tram_stop tram streetcar strassenbahn tranvia", &["tram_stop"]),
    ("bike_rental bicycle_rental bike_share fahrradverleih", &["bicycle_rental"]),
    ("taxi", &["taxi"]),
    ("beach strand playa plage spiaggia praia", &["beach"]),
    ("swimming_pool pool schwimmbad piscina piscine", &["swimming_pool", "water_park"]),
    ("gym fitness fitnessstudio gimnasio palestra academia", &["fitness_centre", "sports_centre"]),
    ("bar pub kneipe", &["bar", "pub", "biergarten"]),
    ("cinema movie_theater movies kino cine", &["cinema"]),
    ("theater theatre teatro", &["theatre"]),
    ("hairdresser barber hair_salon friseur peluqueria coiffeur parrucchiere cabeleireiro", &["hairdresser"]),
    ("laundry laundromat waschsalon lavanderia laverie", &["laundry"]),
    ("bookstore bookshop buchladen buchhandlung libreria librairie livraria", &["books"]),
    ("hardware_store baumarkt ferreteria quincaillerie ferramenta", &["hardware", "doityourself"]),
    ("police police_station polizei policia polizia", &["police"]),
    ("church place_of_worship mosque synagogue temple kirche iglesia eglise chiesa igreja", &["place_of_worship"]),
    ("zoo", &["zoo"]),
    ("urgent_care walk_in_clinic", &["clinic", "hospital"]),
    ("car_repair auto_repair mechanic auto_shop autowerkstatt taller garagiste officina oficina", &["car_repair"]),
    ("car_wash autowasche", &["car_wash"]),
    ("car_rental rental_car", &["car_rental"]),
    ("bicycle_shop bike_shop bike_repair fahrradladen", &["bicycle"]),
    ("pet_store pet_shop pet_supplies", &["pet"]),
    ("florist flower_shop flowers blumenladen", &["florist"]),
    ("butcher metzgerei carniceria boucherie macelleria acougue", &["butcher"]),
    ("liquor_store wine_shop", &["alcohol", "wine"]),
    ("mall shopping_mall shopping_center einkaufszentrum centro_comercial centre_commercial", &["mall"]),
    ("department_store", &["department_store"]),
    ("clothing_store clothes_shop clothes", &["clothes"]),
    ("shoe_store shoe_shop shoes", &["shoes"]),
    ("electronics_store electronics", &["electronics", "computer"]),
    ("phone_store cell_phone_store", &["mobile_phone"]),
    ("toy_store toy_shop", &["toys"]),
    ("nail_salon beauty_salon", &["beauty"]),
    ("optician eye_doctor optometrist optiker", &["optician"]),
    ("bowling_alley bowling", &["bowling_alley"]),
    ("dog_park", &["dog_park"]),
    ("golf_course golf", &["golf_course"]),
    ("stadium stadion estadio stade stadio", &["stadium"]),
    ("pizza pizzeria", &["~pizza", "~pizzeria"]),
    ("burger hamburger", &["~burger"]),
    ("sushi", &["~sushi"]),
    ("ramen", &["~ramen"]),
    ("taco burrito", &["~tacos", "~taco", "~burrito", "~mexican", "~tex-mex", "~taqueria"]),
    ("mexican taqueria", &["~mexican", "~tacos", "~tex-mex", "~taqueria"]),
    ("chinese", &["~chinese", "~sichuanese", "~cantonese", "~dim_sum"]),
    ("japanese", &["~japanese", "~sushi", "~ramen"]),
    ("italian", &["~italian", "~pasta", "~trattoria"]),
    ("pasta", &["~pasta", "~italian"]),
    ("thai", &["~thai"]),
    ("indian curry", &["~indian", "~curry"]),
    ("vietnamese pho", &["~vietnamese", "~pho"]),
    ("korean korean_bbq", &["~korean"]),
    ("greek gyros", &["~greek", "~gyros"]),
    ("french", &["~french"]),
    ("spanish tapas", &["~spanish", "~tapas"]),
    ("mediterranean", &["~mediterranean", "~greek"]),
    ("middle_eastern lebanese falafel", &["~middle_eastern", "~arab", "~lebanese", "~falafel"]),
    ("kebab doner turkish", &["~kebab", "~turkish", "~doner"]),
    ("asian", &["~asian", "~chinese", "~japanese", "~thai", "~vietnamese", "~korean"]),
    ("seafood fish", &["~seafood", "~fish", "~fish_and_chips"]),
    ("steak steakhouse steak_house", &["~steak_house", "~steak", "~steakhouse"]),
    ("barbecue bbq barbeque", &["~barbecue", "~bbq"]),
    ("chicken fried_chicken wing", &["~chicken", "~wings"]),
    ("sandwich sub", &["~sandwich", "deli"]),
    ("breakfast brunch pancake", &["~breakfast", "~brunch", "~pancake", "~diner"]),
    ("diner", &["~diner"]),
    ("donut doughnut", &["~donut", "~donuts"]),
    ("bagel", &["~bagel"]),
    ("salad", &["~salad"]),
    ("bubble_tea boba", &["~bubble_tea"]),
];
/// Where a dish is served. The map keeps what they cook as the finer kind,
/// several of them with a semicolon between.
const TABLES: &[&str] = &["restaurant", "fast_food", "cafe", "food_court", "bar", "pub", "biergarten", "deli", "bakery", "ice_cream"];

/// The map's words for a kind of place, when the words name one.
pub fn kinds(asked: &str) -> &'static [&'static str] {
    let one = |word: &str| KINDS.iter().find(|(names, _)| names.split(' ').any(|n| n.len() == word.len() && n.bytes().zip(word.bytes()).all(|(a, b)| a == b || a == b'_' && b == b' '))).map(|(_, kinds)| *kinds);
    let cut = |end: &str, more: &str| asked.strip_suffix(end).map(|s| format!("{s}{more}"));
    one(asked).or_else(|| cut("ies", "y").and_then(|s| one(&s))).or_else(|| cut("s", "").and_then(|s| one(&s))).or_else(|| cut("es", "").and_then(|s| one(&s))).or_else(|| cut("n", "").and_then(|s| one(&s))).or_else(|| cut("en", "").and_then(|s| one(&s)))
        // "Pizza places", "a Mexican restaurant", "Thai food": the last word adds nothing.
        .or_else(|| asked.rsplit_once(' ').filter(|(_, last)| ["place", "places", "restaurant", "restaurants", "food", "joint", "joints", "shop", "shops", "store", "stores", "spot", "spots", "bar", "bars"].contains(last)).map(|(first, _)| kinds(first)).filter(|k| !k.is_empty()))
        .unwrap_or(&[])
}
/// Whether a place serves one of the dishes asked for ("~pizza"): the map says
/// so, or its own name does.
fn serves(kinds: &[&str], kind: &str, detail: &str, name: &str) -> bool {
    if !TABLES.contains(&kind) { return false; }
    let name = plain(name);
    kinds.iter().filter_map(|k| k.strip_prefix('~')).any(|dish| detail.split(';').any(|d| d.trim().eq_ignore_ascii_case(dish)) || name.split(' ').any(|w| w.strip_suffix('s').unwrap_or(w) == dish))
}

type Spot = (f64, f64);
fn text<'a>(tag: &dyn Fn(&str) -> Option<Value<'a>>, key: &str) -> &'a str { match tag(key) { Some(Value::Text(t)) => t, _ => "" } }
fn tile(maps: &[&Saved], x: i32, y: i32) -> Option<Vec<u8>> { if x < 0 || y < 0 { return None; } maps.iter().find_map(|m| m.tile(DEEP, x as u32, y as u32)) }
const fn within(p: (i32, i32)) -> bool { p.0 >= 0 && p.1 >= 0 && p.0 < SIDE && p.1 < SIDE }
fn global(x: i32, y: i32, p: (i32, i32)) -> Spot { (f64::from(x) * f64::from(SIDE) + f64::from(p.0), f64::from(y) * f64::from(SIDE) + f64::from(p.1)) }
fn named(name: String, kind: &str, at: Spot, rank: u8) -> Name { let (lat, lon) = on_earth(at); Name { name, kind: kind.into(), lat: (lat * 1e6).round() / 1e6, lon: (lon * 1e6).round() / 1e6, rank } }

/// The nearest places of these kinds, ring by ring around a point.
pub fn nearest(maps: &[&Saved], kinds: &[&str], near: (f64, f64), most: usize) -> Vec<Name> {
    let from = place(near.0, near.1);
    let side = f64::from(SIDE);
    let (cx, cy) = ((from.0 / side) as i32, (from.1 / side) as i32);
    let mut found: Vec<(f64, Name)> = vec![];
    for ring in 0i32..=14 {
        // Everything in the squares read so far is nearer than their edge.
        let sure = if ring == 0 { 0.0 } else { (from.0 - f64::from(cx - ring + 1) * side).min(f64::from(cx + ring) * side - from.0).min(from.1 - f64::from(cy - ring + 1) * side).min(f64::from(cy + ring) * side - from.1) };
        if found.iter().filter(|f| f.0 <= sure).count() >= most { break; }
        for x in cx - ring..=cx + ring {
            for y in cy - ring..=cy + ring {
                if (x - cx).abs().max((y - cy).abs()) != ring { continue; }
                let Some(raw) = tile(maps, x, y) else { continue };
                let Some(pois) = layer(&raw, "pois") else { continue };
                pois.each(|tag, lines| {
                    let (kind, detail) = (text(tag, "kind"), text(tag, "kind_detail"));
                    let Some(&p) = lines().first().and_then(|l| l.first()).filter(|p| within(**p)) else { return };
                    let at = global(x, y, p);
                    let name = [text(tag, "name:en"), text(tag, "name")].into_iter().find(|n| !n.is_empty() && n.len() < 160).unwrap_or("");
                    let Some(own) = [detail, kind].into_iter().find(|k| kinds.contains(k)).or_else(|| serves(kinds, kind, detail, name).then_some(kind)) else { return };
                    found.push(((at.0 - from.0).hypot(at.1 - from.1), named(name.into(), own, at, 1)));
                });
            }
        }
    }
    found.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut out: Vec<Name> = vec![];
    for (_, n) in found {
        if out.len() >= most { break; }
        // The same place drawn twice, or five benches in a row.
        let close = if n.name.is_empty() { 0.0004 } else { 0.0012 };
        if !out.iter().any(|o| o.name == n.name && o.kind == n.kind && (o.lat - n.lat).abs() < close && (o.lon - n.lon).abs() < close) { out.push(n); }
    }
    out
}

/// "123", "37a" or "107-109" as asked, against a number on the map.
fn same_number(asked: &str, own: &str) -> bool {
    let digits = |t: &str| t.chars().take_while(char::is_ascii_digit).collect::<String>().parse::<u32>().ok();
    let own = own.to_lowercase().replace(' ', "");
    if own == asked || own.split([';', '/', ',']).any(|p| p == asked) { return true; }
    let (Some((a, b)), Ok(n)) = (own.split_once('-'), asked.parse::<u32>()) else { return false };
    matches!((digits(a), digits(b)), (Some(a), Some(b)) if a <= n && n <= b && b - a < 60 && (n - a) % 2 == 0)
}
/// "12 Main Street" or "Hauptstraße 12": the number, the street, and whether the number came first.
fn split(asked: &str) -> Option<(String, String, bool)> {
    let words: Vec<&str> = asked.split(' ').collect();
    let number = |w: &str| w.len() < 7 && w.starts_with(|c: char| c.is_ascii_digit()) && w.chars().filter(|c| c.is_alphabetic()).count() < 2;
    if words.len() < 2 { return None; }
    if number(words[0]) { return Some((words[0].into(), words[1..].join(" "), true)); }
    number(words[words.len() - 1]).then(|| (words[words.len() - 1].into(), words[..words.len() - 1].join(" "), false))
}
fn address(number: &str, street: &str, first: bool) -> String { if first { format!("{number} {street}") } else { format!("{street} {number}") } }

/// Every named line of a square's streets.
fn streets(raw: &[u8], x: i32, y: i32, roads_only: bool) -> Vec<(String, Vec<Spot>)> {
    let mut out = vec![];
    if let Some(roads) = layer(raw, "roads") { roads.each(|tag, lines| {
        let name = [text(tag, "name:en"), text(tag, "name")].into_iter().find(|n| !n.is_empty()).unwrap_or("");
        let (kind, detail) = (text(tag, "kind"), text(tag, "kind_detail"));
        if name.is_empty() || matches!(kind, "rail" | "ferry") || roads_only && (kind == "path" && detail != "pedestrian" || kind == "highway" || detail == "service" || matches!(tag("is_tunnel"), Some(Value::Yes))) { return; }
        for line in lines() { out.push((name.to_string(), line.iter().map(|p| global(x, y, *p)).collect())); }
    }); }
    out
}
fn houses(raw: &[u8], x: i32, y: i32) -> Vec<(String, Spot)> {
    let mut out = vec![];
    if let Some(all) = layer(raw, "buildings") { all.each(|tag, lines| {
        let number = text(tag, "addr_housenumber");
        if text(tag, "kind") != "address" || number.is_empty() || number.len() > 16 { return; }
        if let Some(&p) = lines().first().and_then(|l| l.first()).filter(|p| within(**p)) { out.push((number.into(), global(x, y, p))); }
    }); }
    out
}
fn away(p: Spot, line: &[Spot]) -> f64 { line.windows(2).map(|w| beside(p, w[0], w[1]).0).fold(f64::INFINITY, f64::min) }

/// A house by its number and street. The number itself, or, when the map does
/// not know it, the nearest one on that street ("address_near").
pub fn house(maps: &[&Saved], asked: &str, near: (f64, f64)) -> Vec<Name> {
    let Some((number, street, first)) = split(asked) else { return vec![] };
    let from = place(near.0, near.1);
    // "Wacker Drive" before "Lower Wacker Service Drive".
    let mut marks: Vec<(usize, f64, &Name)> = maps.iter().flat_map(|m| m.named()).filter(|(_, n)| n.rank == 2).filter_map(|(plain, n)| {
        if !street.split(' ').all(|w| plain.split(' ').any(|p| p.starts_with(w))) { return None; }
        let fit = plain.split(' ').count().saturating_sub(street.split(' ').count());
        let at = place(n.lat, n.lon);
        Some((fit, (at.0 - from.0).hypot(at.1 - from.1), n))
    }).collect();
    marks.sort_by(|a, b| a.0.cmp(&b.0).then(a.1.total_cmp(&b.1)));
    let mut about: Option<(u32, Name)> = None;
    let mut out: Vec<Name> = vec![];
    let value = |t: &str| t.chars().take_while(char::is_ascii_digit).collect::<String>().parse::<u32>().unwrap_or(0);
    for (_, _, mark) in marks.into_iter().take(12) {
        // Follow the street from square to square.
        let at = place(mark.lat, mark.lon);
        let first_square = ((at.0 / f64::from(SIDE)) as i32, (at.1 / f64::from(SIDE)) as i32);
        let (mut open, mut seen) = (VecDeque::from([first_square]), HashSet::from([first_square]));
        let scale = step_meters(at.1);
        let mut best: Option<(f64, Name)> = None;
        while let Some((x, y)) = open.pop_front() {
            if seen.len() > 160 { break; }
            let Some(raw) = tile(maps, x, y) else { continue };
            let lines = streets(&raw, x, y, false);
            let own: Vec<&Vec<Spot>> = lines.iter().filter(|l| l.0 == mark.name).map(|l| &l.1).collect();
            if own.is_empty() { continue; }
            let (left, top) = global(x, y, (0, 0));
            for (dx, dy, touches) in [(-1, 0, own.iter().any(|l| l.iter().any(|p| p.0 <= left))), (1, 0, own.iter().any(|l| l.iter().any(|p| p.0 >= left + f64::from(SIDE)))), (0, -1, own.iter().any(|l| l.iter().any(|p| p.1 <= top))), (0, 1, own.iter().any(|l| l.iter().any(|p| p.1 >= top + f64::from(SIDE))))] {
                if touches && seen.insert((x + dx, y + dy)) { open.push_back((x + dx, y + dy)); }
            }
            for (own_number, p) in houses(&raw, x, y) {
                let exact = same_number(&number, &own_number);
                let gap = value(&own_number).abs_diff(value(&number));
                if !exact && (gap > 40 || gap % 2 == 1) { continue; }
                let to_street = own.iter().map(|l| away(p, l)).fold(f64::INFINITY, f64::min) * scale;
                if to_street > 90.0 { continue; }
                // A house round the corner stands nearer to another street.
                let other = lines.iter().filter(|l| l.0 != mark.name).map(|l| away(p, &l.1)).fold(f64::INFINITY, f64::min) * scale;
                let score = to_street + if other < to_street * 0.8 { 60.0 } else { 0.0 };
                let name = || named(address(&own_number, &mark.name, first), if exact { "address" } else { "address_near" }, p, 2);
                if exact { if best.as_ref().is_none_or(|b| score < b.0) { best = Some((score, name())); } }
                else if other > to_street && about.as_ref().is_none_or(|a| gap < a.0) { about = Some((gap, name())); }
            }
        }
        if let Some((_, name)) = best { if !out.iter().any(|o| o.name == name.name && (o.lat - name.lat).abs() < 0.0005 && (o.lon - name.lon).abs() < 0.0005) { out.push(name); } }
        if out.len() >= 5 { break; }
    }
    if out.is_empty() { out.extend(about.map(|a| a.1)); }
    out
}

/// The address of a spot, or the street beside it, or nothing.
pub fn here(maps: &[&Saved], lat: f64, lon: f64) -> Option<Name> {
    let at = place(lat, lon);
    let scale = step_meters(at.1);
    let side = f64::from(SIDE);
    let (mut lines, mut numbers) = (vec![], vec![]);
    let wide = 90.0 / scale;
    for x in ((at.0 - wide) / side) as i32..=((at.0 + wide) / side) as i32 {
        for y in ((at.1 - wide) / side) as i32..=((at.1 + wide) / side) as i32 {
            let Some(raw) = tile(maps, x, y) else { continue };
            lines.extend(streets(&raw, x, y, true));
            numbers.extend(houses(&raw, x, y));
        }
    }
    let close = |p: Spot, but: &str| lines.iter().filter(|l| l.0 != but).map(|l| (away(p, &l.1) * scale, &l.0)).min_by(|a, b| a.0.total_cmp(&b.0));
    let house = numbers.iter().map(|(n, p)| ((p.0 - at.0).hypot(p.1 - at.1) * scale, n, *p)).min_by(|a, b| a.0.total_cmp(&b.0)).filter(|h| h.0 < 30.0);
    // At a corner the map does not say which street a number belongs to.
    if let Some((_, number, p)) = house { if let Some((far, street)) = close(p, "") { if far < 60.0 && close(p, street).is_none_or(|o| o.0 > far * 1.6 + 6.0) { return Some(named(address(number, street, first_in(street)), "address", at, 2)); } } }
    close(at, "").filter(|c| c.0 < 90.0).map(|(_, street)| named(street.clone(), "minor_road", at, 2))
}
/// English and French put the number before the street, most others after it.
fn first_in(street: &str) -> bool {
    let words = plain(street);
    let (head, tail) = (words.split(' ').next().unwrap_or(""), words.rsplit(' ').next().unwrap_or(""));
    matches!(tail, "street" | "avenue" | "road" | "drive" | "lane" | "boulevard" | "court" | "place" | "parkway" | "way" | "terrace" | "highway" | "square" | "circle" | "broadway" | "close" | "crescent" | "row" | "north" | "south" | "east" | "west")
        || matches!(head, "rue" | "avenue" | "boulevard" | "place" | "quai" | "impasse" | "allee" | "chemin")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::maps::find;
    use crate::maps::testing::{layer, middle, saved, Folder};

    #[test]
    fn kinds_of_place_are_known_in_several_languages() {
        for (asked, kind) in [("pharmacies", "pharmacy"), ("apotheke", "pharmacy"), ("gas station", "fuel"), ("toilets", "toilets"), ("restroom", "toilets"), ("atm", "atm"), ("supermercado", "supermarket"), ("coffee", "cafe"), ("parking", "parking"), ("bus stop", "bus_stop")] { assert!(kinds(asked).contains(&kind), "{asked}"); }
        for asked in ["main street", "pharmacy road", "", "gas"] { assert!(asked == "gas" || kinds(asked).is_empty(), "{asked}"); }
        for (asked, kind) in [("pizza", "~pizza"), ("pizza places", "~pizza"), ("mexican restaurants", "~mexican"), ("thai food", "~thai"), ("urgent care", "clinic"), ("mechanic", "car_repair"), ("coffee places", "cafe"), ("steakhouses", "~steak")] { assert!(kinds(asked).contains(&kind), "{asked}"); }
        for asked in ["market place", "body shop", "place", "restaurant row"] { assert!(kinds(asked).is_empty(), "{asked}"); }
    }

    #[test]
    fn a_dish_is_found_by_what_they_cook_or_by_the_name() {
        let (folder, at) = (Folder::new(), middle());
        let spot = |kind, detail, name| vec![("kind", kind), ("kind_detail", detail), ("name", name)];
        let (far, mixed, by_name, thai, shop) = (spot("fast_food", "pizza", "Far Slice"), spot("restaurant", "italian;pizza", "Da Marco"), spot("restaurant", "", "Lou's Pizzeria"), spot("restaurant", "thai", "Sawasdee"), spot("gift", "", "Pizza Poster Store"));
        let square = layer("pois", &[(&far, &[(4000, 2000)]), (&mixed, &[(1200, 2000)]), (&by_name, &[(2000, 2000)]), (&thai, &[(900, 2000)]), (&shop, &[(850, 2000)])]);
        let map = saved(&folder.0, &[(at, square)]);
        let near = on_earth((f64::from(at.0) * 4096.0 + 800.0, f64::from(at.1) * 4096.0 + 2000.0));
        let names = |words: &str| find(&[&map], words, near, 5).into_iter().map(|n| (n.name, n.kind)).collect::<Vec<_>>();
        assert_eq!(names("pizza"), [("Da Marco", "restaurant"), ("Lou's Pizzeria", "restaurant"), ("Far Slice", "fast_food")].map(|(a, b)| (a.to_string(), b.to_string())));
        assert_eq!(names("Thai food")[0].0, "Sawasdee");
    }

    #[test]
    fn places_houses_and_addresses_are_found_in_the_squares() {
        let (folder, at) = (Folder::new(), middle());
        let road = |name| vec![("kind", "minor_road"), ("kind_detail", "residential"), ("name", name)];
        let (main, oak) = (road("Main Street"), road("Oak Avenue"));
        let house = |n| vec![("kind", "address"), ("addr_housenumber", n)];
        let (h12, h16, h7) = (house("12"), house("16"), house("7"));
        let mut west = layer("roads", &[(&main, &[(500, 2000), (4126, 2000)])]);
        west.extend(layer("buildings", &[(&h12, &[(1500, 1950)]), (&h16, &[(1900, 1950)]), (&h7, &[(1700, 2050)])]));
        west.extend(layer("pois", &[(&[("kind", "pharmacy"), ("name", "Corner Pharmacy")], &[(3000, 1900)]), (&[("kind", "toilets")], &[(700, 2100)]), (&[("kind", "toilets")], &[(703, 2101)])]));
        let mut east = layer("roads", &[(&main, &[(-30, 2000), (2000, 2000)]), (&oak, &[(2000, 400), (2000, 3500)])]);
        east.extend(layer("buildings", &[(&h12, &[(2060, 3000)]), (&[("kind", "building")], &[(10, 10), (20, 10), (20, 20)])]));
        east.extend(layer("pois", &[(&[("kind", "pharmacy"), ("name", "Far Pharmacy")], &[(3900, 3900)])]));
        let map = saved(&folder.0, &[(at, west), ((at.0 + 1, at.1), east)]);
        let here_is = |x: i32, y: i32| on_earth((f64::from(at.0) * 4096.0 + f64::from(x), f64::from(at.1) * 4096.0 + f64::from(y)));
        let names = |words: &str, x: i32, y: i32| find(&[&map], words, here_is(x, y), 5).into_iter().map(|n| (n.name, n.kind)).collect::<Vec<_>>();
        let text = |rows: &[(&str, &str)]| rows.iter().map(|(a, b)| (a.to_string(), b.to_string())).collect::<Vec<_>>();
        // The nearest of a kind first, from whichever square, and one of two drawn on the same spot.
        assert_eq!(names("pharmacy", 600, 2000), text(&[("Corner Pharmacy", "pharmacy"), ("Far Pharmacy", "pharmacy")]));
        assert_eq!(names("Apotheken", 4096 + 3800, 3800), text(&[("Far Pharmacy", "pharmacy"), ("Corner Pharmacy", "pharmacy")]));
        assert_eq!(names("restrooms", 600, 2000), text(&[("", "toilets")]));
        // A house by its number, with the number first or last, in either square.
        assert_eq!(names("12 Main Street", 600, 2000), text(&[("12 Main Street", "address")]));
        assert_eq!(names("oak ave 12", 600, 2000), text(&[("Oak Avenue 12", "address")]));
        let twelve = &find(&[&map], "12 main st", here_is(600, 2000), 5)[0];
        let (lat, lon) = here_is(1500, 1950);
        assert!((twelve.lat - lat).abs() < 1e-5 && (twelve.lon - lon).abs() < 1e-5);
        // A number the map does not know: the nearest on the same side of that street, said as such.
        assert_eq!(names("14 Main Street", 600, 2000)[0], ("12 Main Street".to_string(), "address_near".to_string()));
        assert!(names("12 Elm Street", 600, 2000).is_empty());
        // What is at a spot: a house, a street, or nothing.
        let at_spot = |x, y| { let (lat, lon) = here_is(x, y); here(&[&map], lat, lon).map(|n| (n.name, n.kind)) };
        assert_eq!(at_spot(1505, 1940), Some(("12 Main Street".into(), "address".into())));
        assert_eq!(at_spot(2600, 2030), Some(("Main Street".into(), "minor_road".into())));
        assert_eq!(at_spot(2600, -3000), None);
    }
}
