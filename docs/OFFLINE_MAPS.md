# Offline maps

Say "download a map of Chicago", or open **Maps** from the menu or its orb. Pick how
much around it to keep. Athena shows the exact size first and downloads only when you
press the button. After that it works with no internet.

- The world is a globe at night, with its towns as lights. Your areas go all the way
  down to streets, shops and buildings in 3D.
- "Find coffee near Millennium Park", "where is the nearest pharmacy?" and the search
  box look through the saved places. Results are numbered on the map with their distance
  in a straight line.
- Tap a place to see what it is, or to ask Athena about it.
- **Remove** in the list deletes an area. The world map goes with the last one.

## How it works

- Protomaps publishes the whole world from OpenStreetMap as one public file (134 GB,
  PMTiles). Its directory says where each square is, so `src-tauri/src/maps.rs` asks for
  only the bytes of the chosen area. Pictures of the map never come from a server.
- Examples: Chicago with 15 km around it was 37 MB, and the simple world map that comes
  with the first area is 15 MB.
- At the end of the download the names in the squares are read into a list, and
  everything is written as one file per area in Athena's data folder.
- MapLibre draws it. The squares, the letters and the icons all come from the app or the
  device. The style is Protomaps' own with Athena's colors (`ui/map-source.mjs`).

## Privacy

Only two things go online: the name of a town when you look it up (to Open-Meteo), and
the request for the bytes of the area (to the public file's server). Both are listed in
Privacy, and "stay offline" stops them. Searching and moving around stay on the device.

## Limits

- No directions and no live traffic, and she does not know where you are: "nearest"
  counts from the middle of the map, or from the place you name.
- The map is as new as Protomaps' file. Download the area again for a newer one.
- One area is at most 600 MB. It needs WebGL 2.
- Letters for Latin, Greek, Cyrillic and Vietnamese come with the app. Other scripts use
  the device's own fonts. English names are preferred.
- It is closed in a child's profile.

## Checks

`cargo test --lib maps`, `cargo test --lib real_area -- --ignored` (goes online),
`tests/map.test.mjs`, and `tests/map-browser.mjs` for the drawn view.
