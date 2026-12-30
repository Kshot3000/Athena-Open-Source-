# The time in other places

Ask in the chat, by voice or by typing, on the PC or the phone. The app answers from the device's own time zone data, offline, summer time included (`ui/there-now.mjs`, `ui/time-places.mjs`, `ui/place-zones.mjs`). Her model is told only the date, never the hour anywhere, so before this it could only guess.

- **The time there:** "what time is it in Florida", "what time is it for my sister in Berlin", "what time is it in Austin, Texas", "world clock". Countries, states, provinces and a few hundred cities are known.
- **To call:** "is it too late to call London", "can I call my friend in Tokyo now". When it is no hour to call, the good hours for both sides follow. "Is it too late to call Jordan" is about a person and goes to her model.
- **The day:** "what day is it in Australia", "is it tomorrow in Tokyo", "is it new year in Sydney yet", "when is new year in Sydney"
- **Day or night:** "is it night in Japan", "are people awake in India", "when is it morning in Sydney". For "is it dark in Paris" the clock is enough only at midday and at night. In between she says that it depends on the season.
- **Some hours on or back:** "what time will it be in London in 3 hours"
- **An hour of one place on the clock of another:** "the game is at 7pm eastern, what time is that for me", "when is it 9am in London", "3pm EST in my time"
- **Zones and summer time:** "what time zone is Denver in", "does Arizona have daylight saving time"
- **Then:** "and in Tokyo?", "what about Paris", "what time is it there?", "is it too late to call him?"
- **Military time:** "what's 1700 in regular time", "military time for 5pm"

**More than one time.** For Australia, Canada, the United States and Russia every zone is told with a city. "Georgia" is told for the state and the country. Where nearly all of a place has one time, such as Texas, Florida or Spain, that one is told and the other part is named.

**Not covered.** Turning an hour into the time of a country with several zones ("3pm here in Australia") and towns no list knows go to her model. English only.
