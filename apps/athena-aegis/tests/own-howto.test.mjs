// OWN-HOWTO-1: questions about using her own app get the real steps.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseOwnHowTo, parseTalkAsk, parseToolAsk } from "../ui/own-howto.mjs";
import { screenBlind } from "../ui/screen-source.mjs";
import { parseHowTo } from "../ui/pc-howto.mjs";

const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const own = readFileSync(new URL("../ui/own-howto.mjs", import.meta.url), "utf8");
const id = (text, how) => parseOwnHowTo(text, how)?.id ?? null;

test("how her own things are done, in the words people use", () => {
  for (const [said, topic] of [["how do i attach a photo", "photo"], ["how do i put a password on athena", "pin"], ["how do i lock the app", "pin"], ["how can i lock my chats", "pin"], ["how do i report a problem", "report"], ["how do i report a bug", "report"], ["how do i send feedback", "report"], ["how do i send you a photo", "photo"], ["How do I show you a picture?", "photo"], ["where do i attach a pdf", "document"], ["how do i upload a file", "document"],
    ["how do i print an answer", "print"], ["How can I print this?", "print"], ["how do i print it out", "print"], ["how do i save this as a pdf", "save"], ["is there a way to save your answer as a word file", "save"], ["how to email your answer", "save"],
    ["how do i copy your answer", "copy"], ["how do i get a shorter answer", "again"], ["how do i edit my question", "edit"], ["how do i stop you", "stop"], ["how do i interrupt you while you talk", "stop"],
    ["how do i delete a chat", "chat-delete"], ["how do i delete all my chats", "chat-delete"], ["Hey Athena, how do I rename this chat?", "chat-rename"], ["how do i keep a chat at the top", "chat-pin"], ["how do i save this chat as a pdf", "chat-save"],
    ["how do i find an old chat", "chat-find"], ["how do i search my chats", "chat-find"], ["how do i keep my chats", "chat-keep"], ["how do i start a new chat", "chat-new"], ["how do i get back to the chat", "back"], ["How do I get back?", "back"],
    ["how do i talk to you", "talk"], ["what do i press to talk to you", "talk"], ["how do i use the microphone", "talk"], ["how do i wake you up by name", "name"], ["how do i turn off your voice", "voice-off"], ["how do i make you talk", "voice-on"], ["how do i make you speak slower", "speed"],
    ["how do i set a reminder", "reminder"], ["how do i set a timer", "timer"], ["how do i make a shopping list", "list"], ["how do i add something to my calendar", "calendar"], ["how do i connect my calendar", "calendar-link"], ["how do i check my email here", "mail"],
    ["how do i make you remember something", "remember"], ["how do i make you forget something", "forget"], ["how do i change your language", "language"], ["how do i make the text bigger here", "text-size"], ["how do i change your brain", "brain"], ["how do i switch to a bigger brain", "brain"],
    ["how do i make you think longer", "think"], ["how do i update athena", "update"], ["how do i back up athena", "backup"], ["how do i move you to a new computer", "moving"], ["how do i set up a kids profile", "profile"], ["how do i share you with my kids", "profile"],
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

test("FIRST-WORDS-2: what is typed in the first minutes means her, and only then", () => {
  for (const [id, ...asked] of [["about", "What is this?", "whats this", "what is this app for", "what does this do"], ["begin", "how do i start", "what should i do first?", "what now", "now what", "i dont get it", "I don't understand", "how do I use this", "teach me how to use this", "give me an example"],
    ["virus", "is this a virus?", "are you malware"], ["fetched", "what are you downloading", "why do you need to download so much", "why is the download so big"], ["language-two", "how do i change the language", "can I change the language?"], ["reset", "can i delete everything"], ["works", "test", "testing 123"]])
    for (const said of asked) { assert.equal(parseOwnHowTo(said, { fresh: true })?.id, id, said); assert.ok(parseOwnHowTo(said, { fresh: true, phone: true }).answer, said); if (!/malware/.test(said)) assert.equal(parseOwnHowTo(said), null, said); }
  for (const said of ["what is this song", "what is this word in german", "what should i do about my knee", "i don't understand my wife", "give me an example of irony", "how do i start a fire", "can i delete everything on my phone", "test me on capitals", "change the language of this letter", "is this a virus or a bacteria"]) assert.equal(parseOwnHowTo(said, { fresh: true }), null, said);
  assert.equal(parseOwnHowTo("can i change your voice").id, "which-voice");
  assert.doesNotMatch(parseOwnHowTo("can i change the language", { fresh: true, phone: true }).answer, /Windows/);
  // While she has no brain at all every such word is about her, and with none on its way the set-up window is the first step.
  assert.match(app, /fresh:!current\(\)\?\.messages\.length\|\|!!firstRun\?\.needed\(\)/); assert.match(app, /howAsk\?\.id==="begin"&&firstRun\?\.needed\(\)&&!firstRun\.arriving\(\)\?\.running\?null/);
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
  assert.match(app, /name-song"&&music\.player\.song\|\|/);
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

test("NEWCOMER-1: what people ask before they trust a new app gets what is true, never her model's guess", () => {
  for (const [said, topic] of [["do you collect data", "private"], ["do you sell my data", "private"], ["are you safe to use", "private"], ["can I trust you with my files?", "private"], ["do you need the cloud", "private"], ["how big is the download", "room"], ["how much space do you need", "room"],
    ["what are the system requirements", "needs"], ["can you run on an old laptop", "needs-pc"], ["do you need a graphics card", "needs-pc"], ["do you work on iphone", "not-there"], ["is there a mac version", "not-there"], ["can I use you on my iPad?", "not-there"], ["can i use you on two computers", "devices-two"],
    ["how do I use you on two computers", "devices-two"], ["where do you store my data", "stored"], ["how long do you keep chats", "chats-kept"], ["how old are you", "born"], ["can I change your name?", "name-hers"], ["can you wear something else", "look"], ["are you better than chatgpt", "versus"], ["are you like siri", "versus"],
    ["can you control my computer", "control"], ["can you make phone calls", "calls"], ["can you send texts", "calls"], ["can you order food", "shops"], ["can you book a flight for me", "shops"], ["can I use my own model", "own-brain"], ["when is the next update", "update-when"], ["will you tell me when there is an update", "update-when"],
    ["how do I add a widget", "widget"], ["how do I minimize you", "minimize"], ["how do I make the window bigger", "window-size"], ["how do I delete one message", "message-delete"], ["can I edit my question", "edit"], ["how do I get more voices", "voices-more"], ["why is the screen so dark", "colors"], ["do you have a light mode", "colors"], ["can you open websites", "sites"], ["how do I turn you off completely", "quit"]])
    assert.equal(id(said), topic, said);
  for (const [said, topic] of [["what's new", "news-you"], ["whats new", "news-you"], ["what has changed", "news-you"], ["is it safe to use", "private"], ["do I need a graphics card", "needs-pc"], ["what is a skill", "skill"], ["what is an add-on", "add-on"], ["how do I take a photo", "photo-take"]]) { assert.equal(parseOwnHowTo(said, { fresh: true })?.id, topic, said); assert.equal(id(said), null, `${said}: later it is about what was talked of`); }
  // The world's own questions stay with her.
  for (const said of ["how old are you supposed to be to drive", "how do I take a photo of the moon", "is it safe to eat raw eggs", "can you book a table in Excel", "what's new york like", "can you call 911", "why is the sky dark at night", "how much space does a couch need", "can you order these numbers", "what are the requirements for a passport", "is a graphics card worth it", "can you control diabetes with food", "how big is the sun"]) assert.equal(parseOwnHowTo(said, { fresh: true }), null, said);
});

test("NEWCOMER-1 on a phone: nothing of a window, a taskbar or a mouse", () => {
  for (const ask of ["how do I add a widget", "how do I minimize you", "how do I make the window bigger", "can I put you on my home screen", "can you control my phone", "can you order food", "can I use my own model", "how much space do you need", "how do I delete one message", "can you open websites", "how do I turn you off"])
    assert.doesNotMatch(parseOwnHowTo(ask, { phone: true, fresh: true })?.answer ?? "nothing: window", /window|taskbar|mouse|desktop|this PC|top right|right click|GGUF/i, ask);
});

test("the numbers she gives about herself are those of the README and of what is downloaded", () => {
  const readme = readFileSync(new URL("../../../README.md", import.meta.url), "utf8"), packs = JSON.parse(readFileSync(new URL("../src-tauri/packs.json", import.meta.url), "utf8")).packs;
  const pc = parseOwnHowTo("what are the system requirements").answer, phone = parseOwnHowTo("what are the system requirements", { phone: true }).answer, room = parseOwnHowTo("how big is the download").answer;
  const [onPc, onPhone] = ["**Windows:**", "**Android:**"].map(from => readme.slice(readme.indexOf(from)).split("\n")[0]);
  for (const part of ["Windows 10 or 11, 64-bit", "8 GB of memory or more", "about 6 GB of free space", "6 GB of its own memory"]) { assert.ok(onPc.includes(part), part); assert.ok(pc.includes(part), part); }
  for (const part of ["64-bit ARM processor", "8 GB of memory or more is best", "less than 5 GB"]) { assert.ok(onPhone.includes(part), part); assert.ok(phone.includes(part), part); }
  const first = packs.filter(pack => pack.starter).flatMap(pack => pack.files).reduce((sum, file) => sum + file.bytes, 0) / 1e9; assert.equal(Math.round(first), 4); assert.match(room, /about 4 GB/);
});

test("when she can't look at the screen she says so in the chat, with what works instead", () => {
  assert.match(screenBlind({ pc: false, ready: true, vision: true }).answer, /screenshot/); assert.match(screenBlind({ pc: true, ready: true, vision: false }).answer, /Seeing photos/);
  for (const can of [{ pc: true, ready: true, vision: true }, { pc: true, ready: false, vision: false }, { pc: true, ready: true, vision: false, off: true }]) assert.equal(screenBlind(can), null);
});

test("NOT-WORKING-1: what people say when something goes wrong gets the first thing to try", () => {
  for (const [said, topic] of [["why is this so slow", "slow-you"],
    ["you're taking forever", "slow-you"],
    ["why did you stop talking", "fell-quiet"],
    ["you stopped in the middle of your answer", "cut-off"],
    ["my chat disappeared", "chats"],
    ["where did my chats go", "place"],
    ["I lost my chat from yesterday", "chats"],
    ["I can't find my reminder", "place"],
    ["my reminder didn't go off", "reminder-missed"],
    ["the notification didn't come", "reminder-missed"],
    ["why didn't you remind me", "reminder-missed"],
    ["the download is stuck", "download-stuck"],
    ["the download stopped", "download-stuck"],
    ["can I close the app while it downloads", "download-close"],
    ["can I use my phone while it downloads", "download-close"],
    ["it says offline", "says-offline"],
    ["why do you say you are offline", "says-offline"],
    ["why does Athena use so much memory", "memory-use"],
    ["you're using a lot of battery", "power"],
    ["my phone gets hot when I use you", "power"],
    ["it's too bright", "bright"],
    ["can you make the screen darker", "bright"],
    ["my microphone doesn't work", "not-hearing"],
    ["you don't hear me", "not-hearing"],
    ["you can't hear me", "not-hearing"],
    ["the mic isn't working", "not-hearing"],
    ["why can't you hear me", "not-hearing"],
    ["you heard me wrong", "misheard"],
    ["the wake word doesn't work", "wake-not"],
    ["you don't react when I say your name", "wake-not"],
    ["is the microphone on", "listening-now"],
    ["how do I delete a model", "brain-delete"],
    ["you take up too much space", "space"],
    ["where did my picture go", "files"],
    ["where are my files saved", "files"],
    ["can I move Athena to another drive", "drive"],
    ["how do I get my chats to my new phone", "moving"],
    ["I'm getting a new computer, how do I take you with me", "moving"],
    ["how do I switch back to the small brain", "brain-back"],
    ["how do I log out", "log-out"],
    ["the app crashed", "crashed"],
    ["Athena keeps crashing", "crashed"],
    ["the screen is black", "crashed"],
    ["it froze", "crashed"],
    ["the sound doesn't work", "not-talking"],
    ["your voice sounds weird", "which-voice"],
    ["how do I turn off web search", "no-web"],
    ["don't look things up online", "no-web"],
    ["how do I change my name", "my-name"],
    ["you got my name wrong", "my-name"],
    ["how do I send this to a friend", "share-answer"],
    ["how do I share a chat", "share-chat"],
    ["how do I go back", "back"],
    ["how do I close this", "back"],
    ["how do I make this full screen", "window-size"],
    ["how do I get rid of the sidebar", "rail"],
    ["where is the keyboard shortcut list", "keys"],
    ["what are the keyboard shortcuts", "keys"],
    ["is there an undo", "undo"],
    ["I deleted a chat by accident", "chat-back"],
    ["can I get a deleted chat back", "chat-back"], ["I deleted a note by accident", "thing-back"], ["can I get a deleted reminder back", "thing-back"],
    ["can my kids use this", "profile"],
    ["is this safe for my kids", "profile"],
    ["can my wife have her own account", "profile"],
    ["how do I add another person", "profile"],
    ["how do I send feedback", "report"],
    ["who do I contact for help", "report"],
    ["you made a mistake, where can I report that", "report"]])
    assert.equal(id(said, { fresh: true }), topic, said);
  // Something else that is broken, and somebody else's app, stay with her.
  for (const said of ["my car keeps crashing into snow", "the screen on my tv is black", "the download of my game is stuck on steam", "you got that wrong", "you understand me", "I can't find my keys", "how do I log out of facebook", "my microphone is broken, which one should I buy", "is honey safe for my kids", "my dishwasher stopped in the middle", "there is no sound on my tv", "why is my laptop so loud", "is there an undo in word", "how do I share a chat on whatsapp", "the zipper is stuck", "how do I free up space on my iphone", "my chat with my sister didn't go well"])
    assert.equal(id(said, { fresh: true }), null, said);
  // "It froze" is about her only at the start of a chat.
  for (const said of ["it froze", "the screen is black", "it's too bright", "the sound doesn't work"]) assert.equal(id(said, { fresh: false }), null, said);
});

test("NOT-WORKING-1 names only what stands on her pages, and on a phone nothing of Windows", () => {
  const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8") + readFileSync(new URL("../ui/packs.mjs", import.meta.url), "utf8") + readFileSync(new URL("../ui/app.js", import.meta.url), "utf8") + readFileSync(new URL("../ui/tool-library.mjs", import.meta.url), "utf8");
  for (const ask of ["my reminder didn't go off", "the download is stuck", "how do I delete a model", "how do I get my chats to my new phone", "the app crashed", "how do I turn off web search", "my chat disappeared", "how do I log out", "can I get a deleted chat back", "why do you say you are offline", "how do I switch back to the small brain"]) {
    const answer = parseOwnHowTo(ask).answer;
    for (const [, name] of answer.matchAll(/\*\*([^*☰…]+)\*\*/g)) if (!["Notifications", "Display"].includes(name)) assert.ok(page.includes(name), `${ask}: ${name}`);
    assert.doesNotMatch(parseOwnHowTo(ask, { phone: true }).answer, /window|mouse|desktop|this PC|on the left|light graphics/i, ask);
  }
});
