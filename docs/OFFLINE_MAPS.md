# Offline maps

Say "download a map of Chicago", or open **Maps** from the menu or its orb. Pick how
much around it to keep. Athena shows the exact size first and downloads only when you
press the button or answer "yes, download it". After that it works with no internet.

- The world is a globe at night, with its towns as lights. Your areas go all the way
  down to streets, shops and buildings in 3D.
- "Find coffee near Millennium Park", "where is the nearest pharmacy?" and the search
  box look through the saved places. Results are numbered on the map with their distance
  in a straight line.
- **Near me**: "restaurants near me", "nearest pharmacy", "best pizza near me", "is there
  a Starbucks nearby", "how do I get to the airport". She names the closest with its
  distance, then the next two. "How do I get there" is the way to the one she named.
  With no map of your town yet, she shows its size, and once you press Download she goes
  on with the question by herself. The five other languages know the plain wordings.
  The same without the words "near me": "find me a gas station", "where can I eat".
- **A town by name**: "restaurants in Chicago" and "show me a map of Chicago" use the map of
  Chicago when it is on this device. Without it, places are searched on the web and a map is
  the globe of World.
- **What you say next** (MAP-REAL-1, English): after an answer, "the second one", "what else is
  there", "how long is the walk to Walgreens", "what's the address", "and coffee near there",
  "only within a mile". After directions, "by car", "what are the directions", "next", "the way
  back", "from Union Station instead", "when would I get there if I leave at 5". Asked "is it
  open", she says what the map lacks and offers a web search, which waits for your yes.
  Her own questions ("Which town are you in?", "Where do you start?") can be answered in the chat.
- **"I'm at 120 Main Street"** marks your spot by saying it, like the **I'm here** button.
  "Forget where I am" takes it away, and "where am I" says what she counts from.
- Plain first sentences work too: "where can I get my car washed", "which pharmacy is closest",
  "restaurants within a mile", "how do I get to Navy Pier", "which maps do I have". The reader is
  `ui/map-real.mjs`, what it does is `ui/map-does.mjs`.
- **How far**: "how far is Denver", "how long does it take to drive to Dallas", "how do I get
  to Miami". Measured on the device from the spot or town "near me" counts from
  (`ui/how-far.mjs`), about 1,450 larger cities. The road is an estimate and is called one.
  With no town known she says so and guesses nothing.
  Then "and to Detroit?", "how long by plane", "what time would I get there if I
  leave at 3", "there and back" (FAR-NEXT-1, `farNext` in `ui/how-far.mjs`).
- **I'm here** on a place's card marks the spot that "near me" and directions start from.
  Press it again to forget it. Until then she counts from the middle of your town (the one
  kept for the weather, or the one you type) and says so.
- Dishes work as well: pizza, sushi, tacos, Thai, Indian, barbecue and about thirty more,
  by what the map says they cook or by the name of the place.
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
  device. The style is Protomaps' own with Athena's colors (`ui/map-source.mjs`): a deep blue night with golden roads; its height sorts each house into night glass, slate or warm stone (`MAP-GLOW-2`), water shines softly along its shore, and on a PC there are three kinds of lit windows (`MAP-GLOW-1`, left out where the app saves graphics).

## Privacy

Only two things go online: the name of a town when you look it up (to Open-Meteo), and
the request for the bytes of the area (to the public file's server). Both are listed in
Privacy, and "stay offline" stops them. Searching and moving around stay on the device,
and so does the spot marked with **I'm here** (listed in Privacy under places you typed).

## Limits

- She cannot sense where you are: "near me" counts from the spot you marked or the middle
  of your town, and directions need a start that you mark, type or tap.
- The map knows no opening hours, ratings or prices, and she says so when asked for them.
  Asked for a hospital, she first says to call the emergency number in an emergency.
- Directions know no traffic, no closed roads and no turn bans, and times are estimates.
  The map's squares carry none of that. Go by the signs.
- A way must lie inside the saved areas. If part of it would leave them, she says so.
- No buses or trains, and nothing is looked up along a way, only around a place.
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
a real area), `tests/map.test.mjs`, `tests/map-real.test.mjs` for what is said, and `tests/map-browser.mjs`
and `tests/map-real-browser.mjs` for the drawn view and a whole talk.
