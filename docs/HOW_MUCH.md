# How much to buy

Ask in the chat, on the PC or the phone. The app works it out itself, offline, in feet or meters (`ui/how-much.mjs`).

- "How many tiles for a 12 by 10 floor with 12 inch tiles", "how much carpet for a 15 by 12 room", laminate, hardwood, vinyl, pavers, sod
- "How much paint for a 12 by 14 room", wallpaper, drywall, bricks, baseboards
- "How much concrete for a 10 by 10 slab 4 inches thick", mulch, soil, sand, gravel, grass seed
- "How much fence for a yard 100 by 50", "how many gallons is a pool 15 by 30 and 5 feet deep", "how many square feet is a 12 by 14 room"

When the size is missing she asks for it. A short message goes on from there: "12 by 14", "2 inches deep", "a box covers 15 square feet", "50 lb bags", "one coat", "and wallpaper?".

Anything she assumed (8 foot walls, a 4 inch slab, 3 inches of mulch) is in the answer. Where the figures come from is written at the top of the file. Like the other sums, a message with a word or a figure that has no place in the sum goes to her model instead. English only, and she does not know prices.
