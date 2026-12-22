import test from "node:test";
import assert from "node:assert/strict";
import { parseScreenRequest, screenFile } from "../ui/screen-source.mjs";

test("asking about the screen in plain words is understood", () => {
  for (const words of ["What's on my screen?", "what is on my screen right now", "Look at my screen", "Athena, can you take a look at my screen and tell me what this error means?",
    "please look at my screen", "Can you see my screen?", "read my screen", "summarize what's on my screen", "explain the chart on my screen", "help me with what's on my screen",
    "Help me fix this error on my screen", "what does this error on my screen mean?", "What am I looking at?", "Look at what I'm doing", "how do I turn this into a chart on my screen?",
    "tell me what is wrong on my screen", "translate the text on my screen", "/screen what is this", "Look at my screen. What should I click?"])
    assert.equal(parseScreenRequest(words)?.window, false, words);
  for (const words of ["look at this window", "What's in this window?", "read the window", "summarize this window", "/window"])
    assert.equal(parseScreenRequest(words)?.window, true, words);
  assert.equal(parseScreenRequest("/screen What is this?").question, "What is this?");
  assert.equal(parseScreenRequest("/window").question, "What is on my screen?");
  assert.equal(parseScreenRequest(" Look at my screen. Which one? ").question, "Look at my screen. Which one?");
});

test("the screen as a thing is an ordinary question", () => {
  for (const words of ["", "How do I clean my screen?", "my screen is cracked", "share my screen with Sam", "how much screen time is healthy", "record my screen",
    "what is a good screen resolution", "why is my screen flickering", "what's the best monitor for work", "look at my notes", "open the window", "what's in the news", "is the window open",
    "how do I split my screen", "write a story about a window", "what is on TV tonight", "check my screen every 5 minutes", "what's on my calendar", "look at the sky", "see you later"])
    assert.equal(parseScreenRequest(words), null, words);
});

test("the picture is a bitmap, named for the owner", () => {
  const file = screenFile({ title: "Budget.xlsx", shows: "window", image: btoa("BM12345") });
  assert.deepEqual([file.name, file.type, file.size], ["Window: Budget.xlsx", "image/bmp", 7]);
  assert.equal(screenFile({ title: "Budget.xlsx", shows: "screen", image: btoa("BM") }).name, "Your screen");
  assert.throws(() => screenFile({ image: "" }), /did not arrive/);
  assert.throws(() => screenFile(null), /did not arrive/);
});
