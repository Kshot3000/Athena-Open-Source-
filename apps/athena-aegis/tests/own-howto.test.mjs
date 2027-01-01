// OWN-HOWTO-1: questions about using her own app get the real steps.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseOwnHowTo, parseTalkAsk, parseToolAsk } from "../ui/own-howto.mjs";
import { parseHowTo } from "../ui/pc-howto.mjs";

const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const own = readFileSync(new URL("../ui/own-howto.mjs", import.meta.url), "utf8");
const id = text => parseOwnHowTo(text)?.id ?? null;

test("how her own things are done, in the words people use", () => {
  for (const [said, topic] of [["how do i attach a photo", "photo"], ["how do i put a password on athena", "pin"], ["how do i lock the app", "pin"], ["how can i lock my chats", "pin"], ["how do i report a problem", "report"], ["how do i report a bug", "report"], ["how do i send feedback", "report"], ["how do i send you a photo", "photo"], ["How do I show you a picture?", "photo"], ["where do i attach a pdf", "document"], ["how do i upload a file", "document"],
    ["how do i print an answer", "print"], ["How can I print this?", "print"], ["how do i print it out", "print"], ["how do i save this as a pdf", "save"], ["is there a way to save your answer as a word file", "save"], ["how to email your answer", "save"],
    ["how do i copy your answer", "copy"], ["how do i get a shorter answer", "again"], ["how do i edit my question", "edit"], ["how do i stop you", "stop"], ["how do i interrupt you while you talk", "stop"],
    ["how do i delete a chat", "chat-delete"], ["how do i delete all my chats", "chat-delete"], ["Hey Athena, how do I rename this chat?", "chat-rename"], ["how do i keep a chat at the top", "chat-pin"], ["how do i save this chat as a pdf", "chat-save"],
    ["how do i find an old chat", "chat-find"], ["how do i search my chats", "chat-find"], ["how do i keep my chats", "chat-keep"], ["how do i start a new chat", "chat-new"], ["how do i get back to the chat", "back"], ["How do I get back?", "back"],
    ["how do i talk to you", "talk"], ["what do i press to talk to you", "talk"], ["how do i use the microphone", "talk"], ["how do i wake you up by name", "name"], ["how do i turn off your voice", "voice-off"], ["how do i make you talk", "voice-on"], ["how do i make you speak slower", "speed"],
    ["how do i set a reminder", "reminder"], ["how do i set a timer", "timer"], ["how do i make a shopping list", "list"], ["how do i add something to my calendar", "calendar"], ["how do i connect my calendar", "calendar-link"], ["how do i check my email here", "mail"],
    ["how do i make you remember something", "remember"], ["how do i make you forget something", "forget"], ["how do i change your language", "language"], ["how do i make the text bigger here", "text-size"], ["how do i change your brain", "brain"], ["how do i switch to a bigger brain", "brain"],
    ["how do i make you think longer", "think"], ["how do i update athena", "update"], ["how do i back up athena", "backup"], ["how do i move you to a new computer", "backup"], ["how do i set up a kids profile", "profile"], ["how do i share you with my kids", "profile"],
    ["how do i change what you may do", "rights"], ["how do i keep you offline", "offline"], ["how do i use you from another program", "program"], ["how do i make a routine with you", "routine"], ["how do i play music with you", "music"], ["how do i open the globe", "globe"],
    ["how do i translate something", "translate"], ["how do i uninstall you", "remove"],
    ["why can't you hear me", "not-hearing"], ["the talk button doesn't work", "not-hearing"], ["why are you not talking", "not-talking"], ["you have no sound", "not-talking"], ["what does the orb do", "orb"], ["what are the stars for", "stars"],
    ["hide athena", "hide"], ["make the orb smaller", "hide"], ["do you work offline", "online"], ["are you connected to the internet", "online"], ["keyboard shortcuts", "keys"], ["what are the shortcuts", "keys"], ["what is explore", "explore"], ["what should i ask you", "start"],
    ["where are my reminders", "place"], ["where's my shopping list", "place"], ["where did my chats go", "place"]])
    assert.equal(id(said), topic, said);
});

test("what only sounds like it is left to her, or to the answers about Windows", () => {
  for (const said of ["can i talk to you", "how do i talk to her", "talk to me", "let's talk", "how do i make this", "how do i get it", "how do i send it", "how do i copy text", "how do i copy this", "what are the stars", "what is the planet", "i'm lost",
    "how does this work", "how does it work", "you're not listening to me", "you don't listen", "remove the background", "get rid of you", "how do i make an appointment", "how do i create an account", "how do i add a user", "how do i write a note",
    "how do i send a picture to my mom", "how do i call you", "how do i start a routine", "how do i make a routine", "how do i close this window", "where is the event", "where are the files", "how do i read a pdf", "how do i get a model",
    "how do i make a list in python", "how do i save a file", "how do i play music", "how do i make slides", "how do i change the language", "how do i make the text bigger", "how do i share a document", "why can't you listen", "how do i stop it",
    "how do i find something i said to my boss", "how do i play chess", "how do i bake bread", "", null, "how do i ".padEnd(140, "x")]) { assert.equal(parseOwnHowTo(said), null, said); assert.equal(parseTalkAsk(said), null, said); }
  // Windows keeps its own: the same words without her name are about the PC.
  for (const said of ["how do i change the language", "how do i make the text bigger", "how do i take a screenshot"]) assert.ok(parseHowTo(said), said);
});

test("voice mode is started and ended by asking", () => {
  for (const said of ["start voice mode", "voice mode", "can we talk out loud", "i want to speak instead of typing", "let me use my microphone", "turn on the microphone", "Start listening."]) assert.deepEqual(parseTalkAsk(said), { on: true }, said);
  for (const said of ["stop listening", "turn off the microphone", "end voice mode", "mute my mic"]) assert.deepEqual(parseTalkAsk(said), { on: false }, said);
  for (const said of ["listen to this song", "stop listening to them", "how do i turn on the microphone", "talk about voice mode"]) assert.equal(parseTalkAsk(said), null, said);
});

test("every place an answer points at is really in the app", () => {
  const cards = [...own.matchAll(/\{ card: "([\w-]+)"/g)].map(hit => hit[1]), menus = [...own.matchAll(/(?:menu|needs): "([\w-]+)"/g)].map(hit => hit[1]);
  assert.ok(cards.length > 25);
  for (const card of [...cards, ...menus]) assert.match(page, new RegExp(`id="${card}"`), card);
  for (const [, light] of own.matchAll(/light: "([^"]+)"/g)) for (const name of light.match(/[#.][\w-]+/g)) assert.ok([page, app, readFileSync(new URL("../ui/olympus.css", import.meta.url), "utf8")].some(text => text.includes(name.slice(1))), name);
  // The words in bold are the words on the buttons.
  for (const words of ["Ask about a photo", "Ask about a document", "Save or send", "Print or save as PDF", "Try again", "Keep at the top", "Delete this chat", "Rename", "Save as Word", "Keep my chats", "Speaking speed", "Tool permissions", "Stay offline", "Check for updates", "This is a child", "Back to chat", "New chat", "Recent chats", "Listen", "Copy", "Edit", "Talk"])
    assert.ok(own.includes(`**${words}**`) && [page, app, readFileSync(new URL("../ui/answer-keep.mjs", import.meta.url), "utf8"), readFileSync(new URL("../ui/message-edit.mjs", import.meta.url), "utf8"), readFileSync(new URL("../ui/view-frame.mjs", import.meta.url), "utf8")].some(text => text.includes(words)), words);
});

test("the answers stay short and promise nothing that depends on the device without a check", () => {
  for (const [, answer] of own.matchAll(/, "((?:[^"\\]|\\.){40,})", (?:\{|null)/g)) assert.ok(answer.length < 420, answer.slice(0, 60));
  assert.match(app, /show\?\.needs&&\$\(show\.needs\)\.hidden/);
  assert.match(app, /parseAppRequest,parseTalkAsk,parseOwnHowTo,parseThisPc/, "both readers are warmed up");
});

test("a song she only hears is one she can't name", () => {
  for (const said of ["what song is this", "What's this song called?", "name that tune", "can you recognize this song"]) assert.equal(parseOwnHowTo(said)?.id, "name-song", said);
  for (const said of ["what song is number one", "name a song by Queen", "what song is this line from"]) assert.notEqual(parseOwnHowTo(said)?.id, "name-song", said);
  assert.match(app, /name-song"&&music\.player\.song\?null/);
});

// FIRST-STEPS-1: what a new owner asks in the first minutes went to her model, which has never seen her own screens.
test("the first questions about her are answered with what is really there", () => {
  for (const [said, topic] of [["how do I turn off the sounds", "sounds"], ["how do I open settings", "settings"], ["how do i close this page", "back"], ["how do i get to the home screen", "home"], ["what is the plus button for", "plus"], ["do i need an account to use you", "account"],
    ["are you free to use", "price"], ["how much do you cost", "price"], ["who sees what i type", "private"], ["you are slow", "slow-you"], ["why do you take so long to answer", "slow-you"], ["the screen keeps moving", "motion"], ["how do i stop the animations", "motion"], ["you use a lot of battery", "power"],
    ["how do i reset the app", "reset"], ["can my wife use you too", "profile"], ["how do i switch users", "profile"], ["can i use you on my computer too", "devices"], ["how do i see all my reminders", "reminder-see"], ["how do i cancel a reminder", "reminder-off"], ["do reminders work when the app is closed", "reminders-closed"],
    ["the letters are too small", "text-size"], ["i can't read this its too small", "text-size"], ["can you read my texts", "texts"], ["what does aegis do", "aegis"], ["i don't know how to use this app", "lost"], ["how do i turn off listening", "listening-off"], ["how do i install an add-on", "addon"],
    ["what did you save about me", "place"], ["where are my files", "place"], ["how do i send this to my phone", "send-answer"], ["how do i make you louder", "louder"]]) assert.equal(id(said), topic, said);
});

test("what is only clear at the start of a chat belongs to the talk later on", () => {
  for (const [said, topic] of [["is it free", "price"], ["how much does this cost", "price"], ["do i need an account", "account"], ["is this private", "private"], ["how do I get help", "help"], ["where is the menu", "menu"], ["how do i make it darker", "colors"], ["how do i change the background", "sky"], ["this is confusing", "lost"], ["can kids use this", "profile"], ["do i need internet", "online"], ["it's too small", "text-size"]]) {
    assert.equal(parseOwnHowTo(said, { fresh: true })?.id, topic, said); assert.equal(parseOwnHowTo(said), null, said);
  }
  for (const said of ["how do i get home", "are you free tomorrow", "is the museum free", "how do i stop the noise", "my phone gets hot", "how do i save battery", "how do i change my wallpaper", "how do i start from scratch", "what does the plus sign mean", "how do i change accounts", "these shoes are too small", "can my dog use this",
    "how do i install an extension", "how do i get the sound off this video", "what's new", "is it safe", "where is the help desk at the airport"]) assert.equal(parseOwnHowTo(said), null, said);
});

test("on a phone she names nothing that only a PC has", () => {
  const said = ["how do i attach a photo", "how do i print an answer", "how do i copy your answer", "how do i stop you", "how do i delete a chat", "how do i get back", "how do i find an old chat", "how do i start a new chat", "how do i make the text bigger here", "how do i open settings", "where is the menu", "where did my chats go", "where are my files",
    "how do i uninstall you", "keyboard shortcuts", "why can't you hear me", "what does the orb do", "how do i open the globe", "hide athena", "how do i save this as a pdf", "how do i ask about a sentence", "what are the stars for", "you use a lot of battery", "how do i use you from another program"];
  for (const ask of said) {
    const pc = parseOwnHowTo(ask, { fresh: true }), phone = parseOwnHowTo(ask, { phone: true, fresh: true });
    assert.ok(pc && phone, ask); assert.equal(pc.id, phone.id); assert.notEqual(pc.answer, phone.answer, ask);
    assert.doesNotMatch(phone.answer, /Ctrl|\bEsc\b|mouse|Windows Settings|on the left|Installed apps|this PC|Alt \+/, ask);
  }
});

test("every page she has is found by its name, and a word about the world is left alone", () => {
  const tools = [["nav-chess", "Chess", "**Play**", "Let's play chess"], ["nav-workshop", "Workshop", "**Create**", ""], ["nav-skills", "Skills", "Settings, under More she can do", ""], ["nav-solar", "Universe", "**World**", ""], ["nav-license", "License", "Settings", ""], ["nav-kids", "Kids' corner", "**Learn**", ""], ["nav-model", "Models", "Settings", ""], ["nav-lists", "Lists", "**My day**", ""]].map(([id, name, place, say]) => ({ id, name, place, say }));
  const ask = text => parseToolAsk(text, tools);
  for (const [said, id] of [["where is chess", "nav-chess"], ["Hey Athena, how do I open the workshop?", "nav-workshop"], ["what is the workshop", "nav-workshop"], ["what are skills", "nav-skills"], ["where is the universe page", "nav-solar"], ["where is kids corner", "nav-kids"], ["how do i get to my lists", ""], ["how do i get to the list", "nav-lists"]]) assert.equal(ask(said)?.show.card ?? "", id, said);
  assert.equal(ask("where is chess").answer, "You find **Chess** in **Play**. You can also just say “Let's play chess”.");
  for (const said of ["what is chess", "where is the universe", "where is my license", "where is the license", "what is a model", "what are models", "how do i play chess", "where is chess played", "what is a workshop", "where is Chester", "", null]) assert.equal(ask(said), null, said);
});
