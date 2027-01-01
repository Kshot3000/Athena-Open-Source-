// WEATHER-REAL-1: weather questions as they are really put, and the few words that follow an answer.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { degrees, inDegrees, plainRain, usesFahrenheit, weatherWords } from "../ui/now-feeds.mjs";
import { parseNowRequest, weatherLast, weatherStays } from "../ui/now-ask.mjs";
import { weatherAnswer } from "../ui/weather-words.mjs";
import { followWeather } from "../ui/weather-ask.mjs";

// A Wednesday at noon: late in the evening "after work" means tomorrow, and the test failed from ten o'clock on.
mock.timers.enable({ apis: ["Date"], now: new Date(2027, 0, 6, 12).getTime() });

// What one conversation asks for, sentence by sentence; "-" is for her model.
const talk = (...lines) => { let last = null; return lines.map(said => { const got = weatherStays(said, parseNowRequest(said) ?? followWeather(said, last), last); last = got?.kind === "weather" ? got : null; if (!got) return "-"; const { kind, place, ...rest } = got; return [place || "home", ...Object.entries(rest).map(([key, value]) => `${key}:${value}`)].join(" "); }); };

test("the day and the town may stand in the sentence before the question", () => {
  const first = said => talk(said)[0];
  assert.equal(first("I'm having a bbq Saturday afternoon, will it be dry"), "home when:saturday about:days want:dry yes:true part:afternoon");
  assert.equal(first("we're flying to Phoenix on Friday what's the weather going to be"), "Phoenix when:friday");
  assert.equal(first("we're driving to Denver tomorrow, is it going to snow"), "Denver when:tomorrow about:rain fall:snow");
  assert.equal(first("will it rain Sunday, I have a soccer game at 3"), "home when:sunday about:rain fall:rain hour:15");
  assert.equal(first("the kids have school tomorrow, do they need a jacket"), "home when:tomorrow about:clothes item:jacket");
  assert.equal(first("going to the lake this weekend how hot will it be"), "home when:weekend about:high", "a lake is no town");
});
test("the same question in other words", () => {
  for (const [said, want] of [["will it be nice enough to eat outside tomorrow", "home when:tomorrow about:nice"], ["is it a good beach day tomorrow", "home when:tomorrow about:nice"], ["what's it feel like outside", "home when:now about:feels"],
    ["do my kids need coats for school tomorrow", "home when:tomorrow about:clothes item:jacket"], ["should I bring the dog in tonight", "home when:now about:freeze part:night"], ["will the roads be icy tomorrow morning", "home when:tomorrow about:freeze part:morning"],
    ["will it rain in the next hour", "home when:now about:rain fall:rain part:hour"], ["weather tomorrow morning in celsius", "home when:tomorrow part:morning degrees:c"], ["can I leave the windows open tonight", "home when:now part:night"]]) assert.equal(talk(said)[0], want, said);
  assert.equal(parseNowRequest("will it be dark by 6")?.sun, "dark"); assert.equal(parseNowRequest("how long until sunset")?.sun, "set");
  assert.deepEqual(talk("will it be windy saturday", "what about in the evening", "what about tonight").slice(1), ["home when:saturday about:wind part:evening", "home when:now about:wind part:night"], "the evening of that day");
});
test("a few words right after an answer are about that answer", () => {
  assert.deepEqual(talk("will it rain this weekend", "how about sunday", "what time", "what's the high"), ["home when:weekend about:rain fall:rain", "home when:sunday about:rain fall:rain", "home when:sunday about:start fall:rain", "home when:sunday about:high"]);
  assert.deepEqual(talk("we're driving to Denver tomorrow, is it going to snow", "how much").slice(1), ["Denver when:tomorrow about:amount fall:snow"]);
  assert.deepEqual(talk("is saturday afternoon dry", "will it be dry saturday", "what about sunday instead", "which day is better").slice(1), ["home when:saturday about:days want:dry yes:true", "home when:sunday about:days want:dry yes:true", "home when:week about:between days:saturday,sunday"]);
  assert.deepEqual(talk("what's the weather in Phoenix", "is it hotter than here"), ["Phoenix when:now", "home other:Phoenix when:now want:warm"]);
  assert.deepEqual(talk("weather in Boston tomorrow", "do I need a jacket", "in celsius").slice(1), ["Boston when:tomorrow about:clothes item:jacket", "Boston when:tomorrow about:clothes item:jacket degrees:c"]);
  assert.deepEqual(talk("what's the weather like", "can I go for a run", "when's the best time to go outside", "what about after work").slice(1), ["home when:now about:nice", "home when:now about:best", "home when:now about:best part:evening"]);
  assert.deepEqual(talk("weather for the week", "which day is the warmest", "and the coldest").slice(1), ["home when:week about:pick want:warm", "home when:week about:pick want:cold"]);
  assert.equal(weatherLast(["will it rain this weekend", "how about sunday", "what time"])?.about, "start", "read again from the messages alone");
});
test("a question that says everything itself, or asks how it is, is about now", () => {
  assert.equal(talk("weather in Denver on Friday", "how windy is it in Boston")[1], "Boston when:now about:wind"); assert.equal(talk("will it rain in Denver Saturday", "how windy is it")[1], "Denver when:now about:wind");
});
test("the same words about something else stay with her model", () => {
  for (const said of ["will it get better", "I have a cold will it get better", "my soup was in the fridge this morning, will it be cold", "my phone got wet today, will it dry", "I painted the fence this morning, will it be dry by 5", "what time", "how much", "which day is better", "do I need boots for this job", "what's the best time to go for a walk", "can I open the window in this program", "weather for my trip", "should I wear a hat", "do I need to bring the dog in"]) assert.equal(talk(said)[0], "-", said);
  assert.deepEqual(talk("will it rain tomorrow", "tell me a joke", "what time").slice(1), ["-", "-"], "another sentence in between ends it");
});

const day = 86_400_000, start = Date.UTC(2027, 5, 1), hours = (temp, rain, code) => Array.from({ length: 168 }, (_, i) => ({ time: start + i * 3_600_000, temp: temp(i % 24), rain: rain(i), code: code(i), wind: 10, humidity: 50 }));
const sky = (high, low, { rain = () => 10, code = () => 2, dayCode = 2 } = {}) => { const ahead = hours(h => low + (high - low) * Math.max(0, Math.sin((h - 6) / 14 * Math.PI)), rain, code); return { offset: 0, temp: high, feels: high, code: 2, wind: 10, humidity: 50, day: 1, hours: ahead.slice(0, 24), ahead, days: Array.from({ length: 7 }, (_, i) => ({ time: start + i * day, high, low, code: dayCode, rain: 10, wet: 0, snow: 0, wind: 10, gusts: 10, uv: 5, sunrise: start / 1000 + i * 86400 + 21000, sunset: start / 1000 + i * 86400 + 72000 })) }; };
const home = { name: "Dallas", region: "Texas", country: "United States", code: "US" };
test("a jacket gets a yes or a no", () => {
  const ask = (w, more = {}) => weatherAnswer(home, w, { kind: "weather", place: "", when: "tomorrow", about: "clothes", item: "jacket", ...more });
  assert.match(ask(sky(4, -2)), /^Yes, a warm one\. In Dallas, Texas tomorrow it is between/); assert.match(ask(sky(14, 9)), /^Yes, take one\./);
  assert.match(ask(sky(31, 24)), /^No, you can go without\./); assert.match(ask(sky(34, 11)), /^(?:Yes, take one|Not by day, but take one for the evening)\./);
  assert.match(ask(sky(31, 24), { part: "evening" }), /^No, you can go without\. In Dallas, Texas tomorrow evening/);
});
test("in warm weather it is rain, not rain or snow", () => {
  assert.match(weatherWords(home, sky(30, 20)), /10% chance of rain\./); assert.doesNotMatch(weatherWords(home, sky(30, 20)), /snow/);
  assert.match(weatherWords(home, sky(2, -6, { dayCode: 73 })), /10% chance of rain or snow/); assert.equal(plainRain("", sky(30, 20)), "");
});
test("Celsius when it was asked for", () => {
  const there = { ...home, degrees: "c" }; assert.equal(usesFahrenheit(there), false); assert.equal(degrees(20, usesFahrenheit(there)), "20°"); assert.match(inDegrees("It's 20° now", there), /20°C/);
  assert.match(weatherWords(there, sky(30, 20)), /30°C/);
});
test("more of what people say", () => {
  const first = said => talk(said)[0];
  assert.equal(first("should we go to the beach saturday or sunday"), "home when:week about:between days:saturday,sunday");
  assert.equal(first("do I need to shovel tomorrow"), "home when:tomorrow about:rain fall:snow"); assert.equal(first("should I cancel the picnic tomorrow"), "home when:tomorrow about:nice"); assert.equal(first("will it thunder tonight my dog gets scared"), "home when:now about:rain fall:storm part:night");
  assert.deepEqual(talk("how cold is it going to get tonight", "below freezing", "should I leave the faucet dripping").slice(1), ["home when:now about:freeze part:night", "home when:now about:freeze part:night"]);
  assert.deepEqual(talk("what's the weather in Paris", "in celsius please", "and london", "which one is warmer").slice(1), ["Paris when:now degrees:c", "london when:now degrees:c", "Paris other:london when:now want:warm degrees:c"]);
  assert.deepEqual(talk("when is the next time it will rain", "how much will we get"), ["home when:now about:start fall:rain", "home when:week about:amount fall:rain"]);
});
