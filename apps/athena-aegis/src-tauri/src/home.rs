//! HOME-1: the owner's smart home, through their own Home Assistant.
//!
//! Its address and token stay in this file's settings; the renderer gets
//! names and states only. What can be done is a short fixed list, so nothing
//! on a page can call another service. Which of these need a yes is decided
//! in ui/home.mjs.

use crate::mcp::{at_home, body, client, keep_private, only_main, send, web_address};
use reqwest::{Method, Url};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::{collections::HashMap, path::PathBuf, time::Duration};
use tauri::{AppHandle, Manager};

const MAX_REPLY: usize = 12 * 1024 * 1024;
const MAX_THINGS: usize = 600;
const KINDS: &[&str] = &["light", "switch", "input_boolean", "fan", "cover", "lock", "climate", "media_player", "scene", "script", "vacuum", "sensor", "binary_sensor", "alarm_control_panel", "person"];
/// Sensors a person asks about. A home can have hundreds of technical ones.
const SENSORS: &[&str] = &["temperature", "humidity", "power", "energy", "illuminance", "carbon_dioxide", "carbon_monoxide", "pm25", "aqi", "door", "window", "garage_door", "opening", "lock", "motion", "occupancy", "presence", "smoke", "gas", "moisture", "problem", "safety"];
/// Each room with the things in it. Home Assistant works this out itself.
const ROOMS: &str = "{% set all = namespace(rooms={}) %}{% for id in areas() %}{% set all.rooms = dict(all.rooms, **{area_name(id): area_entities(id)}) %}{% endfor %}{{ all.rooms | to_json }}";

#[derive(Serialize, Deserialize)]
struct Link { address: String, token: String }
fn file(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_config_dir().map(|dir| dir.join("home.json")).map_err(|_| "App settings folder unavailable".into())
}
fn linked(app: &AppHandle) -> Result<Link, String> {
    std::fs::read_to_string(file(app)?).ok().and_then(|text| serde_json::from_str(&text).ok()).ok_or_else(|| "NOT_LINKED".into())
}
/// The start page of a Home Assistant, from whatever part of it was pasted.
fn start_page(typed: &str) -> Result<Url, String> {
    let typed = typed.trim();
    let mut url = web_address(&if typed.contains("://") { typed.to_owned() } else { format!("http://{typed}") })?;
    // Without a port, an address at home means Home Assistant's usual one.
    if url.port().is_none() && url.scheme() == "http" && !typed.trim_start_matches("http://").contains(":80") { url.set_port(Some(8123)).map_err(|_| "That address can't be used.".to_string())?; }
    url.set_path("/"); url.set_query(None); url.set_fragment(None);
    Ok(url)
}

async fn ask(link: &Link, method: Method, path: &str, json: Option<Value>) -> Result<Vec<u8>, String> {
    let url = Url::parse(&link.address).and_then(|url| url.join(path)).map_err(|_| "The saved address can't be used.".to_string())?;
    let mut request = client()?.request(method, url).bearer_auth(&link.token).timeout(Duration::from_secs(12));
    if let Some(json) = json { request = request.json(&json); }
    let answer = send(request).await?;
    match answer.status().as_u16() {
        200 | 201 => body(answer, MAX_REPLY).await,
        401 | 403 => Err("Home Assistant did not accept the token. Make a new one there and link it again.".into()),
        404 => Err("There is no Home Assistant at that address, or it does not know that.".into()),
        code => Err(format!("Home Assistant answered with a problem ({code}).")),
    }
}

#[derive(Serialize)]
pub struct Status { linked: bool, address: String, at_home: bool }
fn status(link: Option<&Link>) -> Status {
    let home = link.and_then(|link| Url::parse(&link.address).ok()).is_some_and(|url| at_home(&url));
    Status { linked: link.is_some(), address: link.map(|link| link.address.clone()).unwrap_or_default(), at_home: home }
}
#[tauri::command]
pub fn home_status(app: AppHandle) -> Status { status(linked(&app).ok().as_ref()) }
/// Kept only once Home Assistant has accepted the token.
#[tauri::command]
pub async fn home_link(app: AppHandle, window: tauri::WebviewWindow, address: String, token: String) -> Result<Status, String> {
    only_main(&window)?;
    let token = token.trim().to_owned();
    if token.len() < 20 || token.len() > 2_000 || !token.chars().all(|c| c.is_ascii_graphic()) { return Err("That is not a whole token. Copy it again from Home Assistant.".into()); }
    let link = Link { address: start_page(&address)?.into(), token };
    let hello: Value = serde_json::from_slice(&ask(&link, Method::GET, "api/", None).await?).unwrap_or_default();
    if hello["message"].as_str().is_none_or(|said| !said.contains("API running")) { return Err("Something else than Home Assistant answered at that address.".into()); }
    keep_private(&file(&app)?, &serde_json::to_vec(&link).map_err(|_| "That could not be saved on this device.".to_string())?)?;
    Ok(status(Some(&link)))
}
#[tauri::command]
pub fn home_unlink(app: AppHandle, window: tauri::WebviewWindow) -> Result<(), String> {
    only_main(&window)?;
    match std::fs::remove_file(file(&app)?) { Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err("The link could not be removed.".into()), _ => Ok(()) }
}

#[derive(Serialize, Debug, PartialEq, Default)]
pub struct Thing {
    id: String, name: String, kind: String, state: String, room: String, class: String, unit: String,
    /// Brightness, openness, volume or fan speed, 0 to 100.
    #[serde(skip_serializing_if = "Option::is_none")] level: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")] now: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")] target: Option<f64>,
    #[serde(skip_serializing_if = "Vec::is_empty")] modes: Vec<String>,
    dims: bool,
}
fn clip(text: &str, most: usize) -> String { text.chars().filter(|c| !c.is_control()).take(most).collect() }
fn things(states: &Value, rooms: &Value) -> Vec<Thing> {
    let mut room_of = HashMap::new();
    for (room, ids) in rooms.as_object().into_iter().flatten() { for id in ids.as_array().into_iter().flatten().filter_map(Value::as_str) { room_of.insert(id, room.as_str()); } }
    states.as_array().into_iter().flatten().filter_map(|each| {
        let (id, about) = (each["entity_id"].as_str()?, &each["attributes"]);
        let kind = id.split('.').next().filter(|kind| KINDS.contains(kind))?;
        let class = about["device_class"].as_str().unwrap_or("");
        if ["sensor", "binary_sensor"].contains(&kind) && !SENSORS.contains(&class) { return None; }
        let level = match kind {
            "light" => about["brightness"].as_f64().map(|value| value / 2.55),
            "cover" => about["current_position"].as_f64(),
            "fan" => about["percentage"].as_f64(),
            "media_player" => about["volume_level"].as_f64().map(|value| value * 100.0),
            _ => None,
        };
        Some(Thing {
            id: id.to_owned(), kind: kind.to_owned(), class: class.to_owned(), state: clip(each["state"].as_str()?, 80),
            name: clip(about["friendly_name"].as_str().unwrap_or(id), 80), room: clip(room_of.get(id).copied().unwrap_or(""), 60),
            unit: clip(about["unit_of_measurement"].as_str().or(about["temperature_unit"].as_str()).unwrap_or(""), 12),
            level: level.map(|value| value.round() as i64), now: about["current_temperature"].as_f64(), target: about["temperature"].as_f64(),
            modes: about["hvac_modes"].as_array().into_iter().flatten().filter_map(Value::as_str).map(|mode| clip(mode, 20)).take(10).collect(),
            dims: match kind { "light" => about["supported_color_modes"].as_array().is_some_and(|modes| modes.iter().any(|mode| mode != "onoff")), "cover" => about["current_position"].is_number(), "fan" => about["percentage"].is_number(), "media_player" => about["volume_level"].is_number(), _ => false },
        })
    }).take(MAX_THINGS).collect()
}
#[tauri::command]
pub async fn home_things(app: AppHandle) -> Result<Vec<Thing>, String> {
    let link = linked(&app)?;
    let (states, rooms, about) = tokio::join!(ask(&link, Method::GET, "api/states", None), ask(&link, Method::POST, "api/template", Some(json!({ "template": ROOMS }))), ask(&link, Method::GET, "api/config", None));
    let states: Value = serde_json::from_slice(&states?).map_err(|_| "Home Assistant sent something unreadable.".to_string())?;
    // A token without the right to ask for rooms still works, by name.
    let read = |answer: Result<Vec<u8>, String>| answer.ok().and_then(|text| serde_json::from_slice::<Value>(&text).ok()).unwrap_or_default();
    let mut all = things(&states, &read(rooms));
    // A thermostat does not say which degrees it means; the home does.
    if let Some(unit) = read(about)["unit_system"]["temperature"].as_str() { for each in all.iter_mut().filter(|each| each.kind == "climate") { each.unit = clip(unit, 4); } }
    Ok(all)
}

/// The service behind one action, or None when it is not on the list.
fn service(kind: &str, action: &str, value: Option<&Value>) -> Option<(&'static str, Map<String, Value>)> {
    let number = |low: f64, high: f64| value.and_then(Value::as_f64).filter(|n| (low..=high).contains(n));
    let with = |key: &str, value: Value| Map::from_iter([(key.to_owned(), value)]);
    let bare = Map::new;
    Some(match (kind, action) {
        ("light" | "switch" | "input_boolean" | "fan" | "media_player", "on") => ("turn_on", bare()),
        ("light" | "switch" | "input_boolean" | "fan" | "media_player" | "climate", "off") => ("turn_off", bare()),
        ("light", "level") => ("turn_on", with("brightness_pct", json!(number(1.0, 100.0)?))),
        ("light", "color") => ("turn_on", with("color_name", json!(value.and_then(Value::as_str).filter(|name| name.len() <= 20 && name.chars().all(|c| c.is_ascii_lowercase()))?))),
        ("fan", "level") => ("set_percentage", with("percentage", json!(number(0.0, 100.0)?.round() as i64))),
        ("cover", "open") => ("open_cover", bare()), ("cover", "close") => ("close_cover", bare()), ("cover", "stop") => ("stop_cover", bare()),
        ("cover", "level") => ("set_cover_position", with("position", json!(number(0.0, 100.0)?.round() as i64))),
        ("lock", "lock") => ("lock", bare()), ("lock", "unlock") => ("unlock", bare()),
        ("climate", "target") => ("set_temperature", with("temperature", json!(number(5.0, 95.0)?))),
        ("climate", "mode") => ("set_hvac_mode", with("hvac_mode", json!(value.and_then(Value::as_str).filter(|mode| ["off", "heat", "cool", "heat_cool", "auto", "dry", "fan_only"].contains(mode))?))),
        ("media_player", "play") => ("media_play", bare()), ("media_player", "pause") => ("media_pause", bare()), ("media_player", "next") => ("media_next_track", bare()),
        ("media_player", "level") => ("volume_set", with("volume_level", json!(number(0.0, 100.0)? / 100.0))),
        ("scene" | "script", "run") => ("turn_on", bare()),
        ("vacuum", "on") => ("start", bare()), ("vacuum", "off") => ("return_to_base", bare()),
        ("alarm_control_panel", "arm") => ("alarm_arm_away", bare()),
        _ => return None,
    })
}
#[tauri::command]
pub async fn home_do(app: AppHandle, window: tauri::WebviewWindow, ids: Vec<String>, action: String, value: Option<Value>) -> Result<(), String> {
    only_main(&window)?;
    let known = |id: &String| id.len() <= 200 && id.split_once('.').is_some_and(|(kind, name)| KINDS.contains(&kind) && !name.is_empty() && name.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_'));
    if ids.is_empty() || ids.len() > 100 || !ids.iter().all(known) { return Err("Athena can't do that with these.".into()); }
    let link = linked(&app)?;
    let mut kinds: HashMap<&str, Vec<&String>> = HashMap::new();
    for id in &ids { kinds.entry(id.split('.').next().unwrap_or("")).or_default().push(id); }
    let mut calls = Vec::new();
    for (kind, ids) in kinds {
        let (name, mut fields) = service(kind, &action, value.as_ref()).ok_or("Athena can't do that with this.")?;
        fields.insert("entity_id".into(), json!(ids));
        calls.push((format!("api/services/{kind}/{name}"), Value::Object(fields)));
    }
    for (path, fields) in calls { ask(&link, Method::POST, &path, Some(fields)).await?; }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_start_page_and_keeps_tokens_off_the_open_internet() {
        for (typed, page) in [("homeassistant.local", "http://homeassistant.local:8123/"), ("192.168.1.5:8123/lovelace/0", "http://192.168.1.5:8123/"), ("https://my.example.org/profile?x=1", "https://my.example.org/"), ("http://10.0.0.2", "http://10.0.0.2:8123/")] {
            assert_eq!(start_page(typed).unwrap().as_str(), page, "{typed}");
        }
        for typed in ["http://my.example.org", "8.8.8.8", "ftp://homeassistant.local", "http://me:pw@homeassistant.local", ""] { assert!(start_page(typed).is_err(), "{typed}"); }
    }

    #[test]
    fn keeps_what_a_person_asks_about() {
        let states = json!([
            { "entity_id": "light.sofa", "state": "on", "attributes": { "friendly_name": "Sofa lamp", "brightness": 128, "supported_color_modes": ["brightness"] } },
            { "entity_id": "sensor.uptime", "state": "5", "attributes": { "friendly_name": "Uptime" } },
            { "entity_id": "sensor.hall", "state": "70.1", "attributes": { "friendly_name": "Hall", "device_class": "temperature", "unit_of_measurement": "°F" } },
            { "entity_id": "climate.main", "state": "heat", "attributes": { "current_temperature": 68, "temperature": 70.5, "hvac_modes": ["off", "heat"] } },
            { "entity_id": "automation.x", "state": "on", "attributes": {} }, { "state": "on" }
        ]);
        let all = things(&states, &json!({ "Living room": ["light.sofa"] }));
        assert_eq!(all.iter().map(|each| each.id.as_str()).collect::<Vec<_>>(), ["light.sofa", "sensor.hall", "climate.main"]);
        assert_eq!((all[0].room.as_str(), all[0].level, all[0].dims), ("Living room", Some(50), true));
        assert_eq!((all[2].now, all[2].target, all[2].name.as_str()), (Some(68.0), Some(70.5), "climate.main"));
        assert!(things(&json!("no"), &json!(null)).is_empty());
    }

    /// Against a real Home Assistant with its demo devices:
    /// ATHENA_LIVE_HOME="address token" cargo test --lib live_home -- --ignored
    #[tokio::test]
    #[ignore]
    async fn live_home() {
        let given = std::env::var("ATHENA_LIVE_HOME").unwrap();
        let (address, token) = given.split_once(' ').unwrap();
        let link = Link { address: start_page(address).unwrap().into(), token: token.into() };
        let read = || async {
            let rooms = ask(&link, Method::POST, "api/template", Some(json!({ "template": ROOMS }))).await.unwrap();
            things(&serde_json::from_slice(&ask(&link, Method::GET, "api/states", None).await.unwrap()).unwrap(), &serde_json::from_slice(&rooms).unwrap())
        };
        let all = read().await;
        for kind in ["light", "switch", "lock", "cover", "climate", "media_player", "fan"] { assert!(all.iter().any(|each| each.kind == kind), "{kind}"); }
        let find = |all: &[Thing], id: &str| all.iter().position(|each| each.id == id).unwrap();
        for (id, action, value) in [("light.bed_light", "level", Some(json!(40))), ("light.bed_light", "color", Some(json!("blue"))), ("light.bed_light", "off", None), ("lock.front_door", "unlock", None), ("lock.front_door", "lock", None), ("climate.heatpump", "target", Some(json!(70))), ("cover.kitchen_window", "open", None), ("fan.living_room_fan", "level", Some(json!(66))), ("media_player.living_room", "pause", None), ("media_player.living_room", "level", Some(json!(30))), ("switch.decorative_lights", "off", None)] {
            let kind = id.split('.').next().unwrap();
            let (name, mut fields) = service(kind, action, value.as_ref()).unwrap();
            fields.insert("entity_id".into(), json!([id]));
            ask(&link, Method::POST, &format!("api/services/{kind}/{name}"), Some(Value::Object(fields))).await.unwrap_or_else(|error| panic!("{id} {action}: {error}"));
            tokio::time::sleep(Duration::from_millis(2500)).await;
            let now = read().await; println!("{action}: {:?}", now[find(&now, id)]);
        }
        assert!(ask(&Link { address: link.address.clone(), token: "x".repeat(30) }, Method::GET, "api/", None).await.unwrap_err().contains("did not accept the token"));
    }

    #[test]
    fn only_the_listed_actions_exist() {
        assert_eq!(service("light", "level", Some(&json!(40))).unwrap().1["brightness_pct"], 40.0);
        assert_eq!(service("lock", "unlock", None).unwrap().0, "unlock");
        for (kind, action, value) in [("light", "level", Some(json!(400))), ("light", "color", Some(json!("x\"}"))), ("climate", "target", Some(json!(900))), ("climate", "mode", Some(json!("boil"))), ("alarm_control_panel", "disarm", None), ("homeassistant", "restart", None), ("lock", "open", None), ("switch", "level", Some(json!(5)))] {
            assert!(service(kind, action, value.as_ref()).is_none(), "{kind} {action}");
        }
    }
}
