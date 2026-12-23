# Offline maps

Say "download a map of Chicago", or open **Maps** from the menu or its orb. Pick how
much around it to keep. Athena shows the exact size first and downloads only when you
press the button. After that it works with no internet.

- The world is a globe at night, with its towns as lights. Your areas go all the way
  down to streets, shops and buildings in 3D.
- "Find coffee near Millennium Park", "where is the nearest pharmacy?" and the search
  box look through the saved places. Results are numbered on the map with their distance
  in a straight line.
- Tap a place to see what it is and its address, or to ask Athena about it. Tap any
  street to get the address of that spot.
- **Directions**: "directions from Navy Pier to Wrigley Field", or the Directions button.
  She works out the way on foot, by bike and by car on the device, draws it in gold and
  lists every turn with its distance. Tap a turn to see it on the map. **Read aloud**
  says the whole way. A walk along a pavement with no name is told by the street beside it.
- House numbers: "233 S Wacker Dr" or "Hauptstraße 120". If the map does not know the
  number, she shows the nearest one on that street and says so.
- Food, Coffee, Groceries, Pharmacy, ATM, Toilets, Parking and Sights find what is around
  the middle of the map with one tap.
- **10 minutes on foot** on a place's card lights every street you reach in that time,
  warm near the place and cooler farther out.
- **Remove** in the list deletes an area. The world map goes with the last one.

## How it works

- Protomaps publishes the whole world from OpenStreetMap as one public file (134 GB,
  PMTiles). Its directory says where each square is, so `src-tauri/src/maps.rs` asks for
  only the bytes of the chosen area. Pictures of the map never come from a server.
- Examples: Chicago with 15 km around it was 37 MB, and the simple world map that comes
  with the first area is 15 MB.
- At the end of the download the names in the squares are read into a list, and
  everything is written as one file per area in Athena's data folder.
- Directions need no extra download. `src-tauri/src/map_roads.rs` reads the streets out
  of the same squares the map is drawn from and joins them where they meet, a square at
  a time as the search gets there. `map_route.rs` finds the way (A*) and turns it into
  steps. `map_near.rs` finds the nearest of a kind, house numbers and the address of a
  spot. So areas saved before this work as well.
- Speeds are plain guesses per kind of street: 4.8 km/h on foot, about 16 km/h by bike,
  and by car from 24 km/h on small streets to 96 km/h on a motorway. A walker may go
  against a one-way street, a car may not.
- MapLibre draws it. The squares, the letters and the icons all come from the app or the
  device. The style is Protomaps' own with Athena's colors (`ui/map-source.mjs`).

## Privacy

Only two things go online: the name of a town when you look it up (to Open-Meteo), and
the request for the bytes of the area (to the public file's server). Both are listed in
Privacy, and "stay offline" stops them. Searching and moving around stay on the device.

## Limits

- She does not know where you are: "nearest" counts from the middle of the map, or from
  the place you name, and directions need a start that you type or tap.
- Directions know no traffic, no closed roads and no turn bans, and times are estimates.
  The map's squares carry none of that. Go by the signs.
- A way must lie inside the saved areas. If part of it would leave them, she says so.
- No buses or trains.
- About a hundred kinds of place ("Cafe", "Pharmacy") are named in her five other
  languages. A rarer kind keeps the map's own English word.
- The map is as new as Protomaps' file. Download the area again for a newer one.
- One area is at most 600 MB. It needs WebGL 2.
- Letters for Latin, Greek, Cyrillic and Vietnamese come with the app. Other scripts use
  the device's own fonts. English names are preferred.
- It is closed in a child's profile.

## Checks

`cargo test --lib map`, `cargo test --lib real_area -- --ignored` (goes online),
`ATHENA_MAPS=<folder of saved areas> cargo test --lib real_ways -- --ignored` (ways across
a real area), `tests/map.test.mjs`, and `tests/map-browser.mjs` for the drawn view.
