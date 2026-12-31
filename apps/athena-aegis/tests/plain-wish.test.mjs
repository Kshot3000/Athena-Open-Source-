// PLAIN-WISH-1: a wish that names no tool becomes a sentence the tool's own reader knows, and nothing else does.
import test from "node:test";
import assert from "node:assert/strict";
import { plainWish } from "../ui/plain-wish.mjs";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { parsePosterRequest } from "../ui/poster-source.mjs";
import { parseTrackRequest } from "../ui/track.mjs";
import { requests } from "./everyday/route.mjs";

const now = new Date(2026, 11, 31, 10, 5);
test("each wish, and its own reader takes it", () => {
  for (const [said, plain] of [["I need to focus for 25 minutes", "set a focus timer for 25 minutes"], ["Let me take a 20 minute nap.", "set a nap timer for 20 minutes"], ["I'm putting a pizza in for 18 minutes", "set a pizza timer for 18 minutes"], ["I just put the chicken in the oven for an hour", "set a chicken timer for an hour"], ["set a timer for a 25 minute nap", "set a nap timer for 25 minutes"]]) { assert.equal(plainWish(said), plain); assert.ok(parseReminderCommand(plain, now), plain); }
  for (const [said, plain] of [["I went for a 3 mile run", "I ran 3 miles today"], ["I just walked 2 miles", "I walked 2 miles today"], ["I went for a 30 minute walk this morning", "I walked 30 minutes this morning"]]) { assert.equal(plainWish(said), plain); assert.equal(parseTrackRequest(plain, now)?.do, "keep", plain); }
  for (const said of ["make a birthday invitation for Saturday", "make an invitation for my birthday party on Saturday", "I need baby shower invitations"]) assert.ok(parsePosterRequest(plainWish(said)), said);
  assert.equal(plainWish("count down to New Year"), "how long until New Year"); assert.equal(plainWish("countdown to my birthday, June 4"), "how long until June 4"); assert.equal(plainWish("make a to do list for today"), "make a to-do list"); assert.equal(plainWish("how much time is left?"), "how much time is left on the timer");
});
test("everything else stays as it was said", () => {
  for (const said of ["count down from 10", "countdown to launch", "I want to sleep for 8 hours", "I worked for 8 hours", "I ran 3 miles", "I need to work for 2 hours on my taxes", "make a wedding invitation", "I went for a run and hurt my knee", "I parked on level 3", "mom's birthday is May 3", "I put chicken in the fridge for 2 hours, is it safe", ""]) assert.equal(plainWish(said), "", said);
  for (const { ask } of requests) assert.equal(plainWish(ask), "", ask);
});
