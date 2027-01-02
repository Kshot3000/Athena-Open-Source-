import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { linkTalk } from "../ui/link-talk.mjs";

const FULL = { mail: "a@b.example", calendars: ["Work", "Home"], home: true, links: ["Notion"], devices: ["Phone"], addons: ["Kind no"] }, LIST = [{ name: "Focus timer", about: "Rounds with breaks." }, { name: "Kind no", about: "Says no kindly." }];
const say = (said, now) => { const got = linkTalk(said, now); return typeof got === "string" ? got : got?.say ?? null; };

test("what can be linked, and what is linked now", () => {
  for (const said of ["what can i connect", "What can I link?", "what else can i link", "so what apps can you connect to"]) assert.match(say(said), /\*\*email\*\*.*\*\*calendar\*\*.*\*\*smart home\*\*/s, said);
  assert.match(say("whats connected"), /^Nothing is linked yet/); assert.match(say("what are you connected to", FULL), /^Linked now: your email, a@b\.example, the calendars Work and Home, your smart home, Notion and notes and lists with Phone\./);
  assert.match(say("is my email connected"), /^No, not yet/); assert.match(say("is my email connected", FULL), /^Yes, a@b\.example is linked/); assert.match(say("is it connected now", { area: "devices" }), /^No, not yet/); assert.equal(say("is it connected now"), null);
});

test("the steps are the ones of the service that was named, now or a moment ago", () => {
  assert.match(say("connect gmail"), /apppasswords/); assert.equal(linkTalk("connect gmail").service, "gmail"); assert.match(say("where do i get an app password", { area: "mail", asks: ["connect gmail"] }), /apppasswords/);
  assert.match(say("how do i set it up", { area: "mail" }), /^Pick your mail service/); assert.match(say("i have yahoo", { area: "mail" }), /Security page/);
  assert.match(say("connect my outlook email"), /can't be linked yet/); assert.match(say("why not", { area: "mail", asks: ["connect my outlook email"] }), /^Microsoft lets in only/);
  const google = linkTalk("link my google calendar"); assert.equal(google.open, "calendar"); assert.equal(google.service, "google"); assert.match(google.say, /Secret address in iCal format/); assert.equal(linkTalk("connect my calendar to outlook").service, "outlook");
  assert.match(say("how do i get the token", { area: "home" }), /Long-lived access tokens/); assert.match(say("how do i do it", { area: "devices" }), /Show a code/);
});

test("the steps in the chat are the ones on the pages", () => {
  const page = name => readFileSync(new URL(`../ui/${name}.mjs`, import.meta.url), "utf8"), mail = page("mail-view"), calendar = page("calendar-view"), home = page("home-view");
  for (const words of ["myaccount.google.com/apppasswords", "account.apple.com", "App-Specific Passwords", "2-Step Verification", "Privacy & Security"]) assert.ok(mail.includes(words), words);
  for (const words of ["Integrate calendar", "Secret address in iCal format", "Publish a calendar", "Can view all details", "ICS link"]) assert.ok(calendar.includes(words), words);
  for (const words of ["Long-lived access tokens", "Create token", "Security"]) assert.ok(home.includes(words), words);
  for (const [source, word] of [[mail, "Yes, unlink"], [calendar, "Yes, unlink"], [home, "Unlink"]]) assert.ok(source.includes(word), word);
});

test("is it safe, do I need a password, it does not work", () => {
  for (const area of ["mail", "calendar", "home", "links", "devices", "addons"]) { assert.ok(say("is it safe", { area })?.length > 60, area); assert.ok(say("where is it saved", { area })?.length > 60, area); }
  assert.match(say("do i need a password", { area: "mail" }), /^An app password/); assert.match(say("my normal password doesnt work", { area: "mail" }), /app password/); assert.match(say("it says wrong password", { area: "mail", asks: ["connect gmail"] }), /2-Step/); assert.match(say("it doesnt work", { area: "devices" }), /same Wi-Fi/);
});

test("nothing is linked or unlinked from a sentence: she opens the page and names the button", () => {
  for (const area of ["mail", "calendar", "home", "links", "devices"]) { const on = linkTalk("disconnect it", { ...FULL, area }), off = linkTalk("disconnect it", { area }); assert.match(on.say, /Press /, area); assert.ok(on.open, area); assert.match(off.say, /^Nothing is linked there/, area); assert.ok(!off.open, area); }
  assert.equal(linkTalk("take it off my list", { area: "calendar" }), null);
});

test("what cannot be linked, and what she can do instead", () => {
  assert.match(say("connect my bank account"), /nowhere but at your bank/); assert.match(say("link my instagram"), /copy it over/); assert.match(say("can you connect to my apple watch"), /I keep count/); assert.match(say("do you work with alexa"), /Home Assistant/); assert.match(say("and my bank", { area: "links" }), /bank password/); assert.equal(say("and my bank"), null);
  assert.match(say("can i connect notion"), /^Yes\. Press Notion/); assert.match(say("can i use google drive"), /MCP/); assert.equal(say("the car", { area: "mail" }), null);
});

test("add-ons: which there are, free, one of one's own", () => {
  const all = say("what add ons are there", { offered: LIST, addons: ["Kind no"] }); assert.match(all, /^You have Kind no\./); assert.match(all, /\*\*Focus timer\*\*: Rounds with breaks$/m); assert.doesNotMatch(all, /\*\*Kind no/);
  assert.equal(say("is it free", { area: "addons" }), "Yes, add-ons are free."); assert.equal(say("make one that counts my coffees", { area: "addons" }), "make me an app that counts my coffees"); assert.equal(say("make one that counts my coffees"), null);
});

test("after going offline, back on", () => { assert.equal(say("ok turn it back on", { area: "offline" }), "go online"); assert.equal(say("turn it back on", { area: "home" }), null); });

test("everyday sentences stay with their own tools", () => {
  for (const said of ["add milk to my list", "read my calendar", "what do i add now", "delete it", "is it safe", "turn it off", "how", "what about tomorrow", "i have a dog", "connect the dots", "what is an island", "link the two paragraphs", "add a walk tomorrow at 9", "help me", "what else"]) assert.equal(linkTalk(said), null, said);
  for (const said of ["turn off the lights", "any eggs left", "what time is it", "add lunch with sam friday at noon", "how many days until friday", "what about tomorrow", "anything from the bakery section"]) for (const area of ["mail", "calendar", "home", "links", "devices", "addons", "offline"]) assert.equal(linkTalk(said, { ...FULL, area }), null, `${area}: ${said}`);
});
