/** A small pretend home, as src-tauri/src/home.rs would send it. */
export const homeThings = () => [
  ["light.sofa", "Sofa lamp", "Living room", { dims: true, state: "on", level: 50 }], ["light.lr", "Living room ceiling", "Living room", { dims: true }], ["light.bed", "Bedroom light", "Bedroom", {}],
  ["lock.front", "Front door", "Hall", { state: "locked" }], ["cover.garage", "Garage door", "", { class: "garage", state: "closed" }], ["cover.lr", "Living room blinds", "Living room", { state: "open" }],
  ["climate.main", "Main thermostat", "Hall", { state: "heat", now: 68, target: 70, unit: "°F", modes: ["off", "heat"] }], ["sensor.bed", "Bedroom temperature", "Bedroom", { class: "temperature", state: "66", unit: "°F" }],
  ["scene.movie", "Movie time", "", { state: "2026-12-20T20:00:00" }], ["script.x", "Leave the house", "", {}], ["switch.fridge", "Fridge plug", "Kitchen", { state: "on" }], ["switch.fan", "Heater plug", "Kitchen", {}],
  ["media_player.tv", "Living room TV", "Living room", {}], ["binary_sensor.w", "Kitchen window", "Kitchen", { class: "window", state: "on" }], ["fan.bed", "Bedroom fan", "Bedroom", { state: "unavailable" }],
  ["vacuum.dusty", "Dusty", "", { state: "docked" }], ["alarm_control_panel.home", "House alarm", "Hall", { state: "disarmed" }],
].map(([id, name, room, more]) => ({ id, name, room, kind: id.split(".")[0], state: "off", class: "", unit: "", dims: false, ...more }));
