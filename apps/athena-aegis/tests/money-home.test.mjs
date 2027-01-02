// MONEY-HOME-1: a sum nobody named a currency for is in the money of the owner's country.
import assert from "node:assert/strict";
import test from "node:test";
import { home, liveIn, plainHome } from "../ui/money-abroad.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { answerTrack, createTrack, parseTrackRequest } from "../ui/track.mjs";
import { priceText } from "../ui/bills-source.mjs";

const NOW = new Date(2027, 0, 5, 12), live = (zone, run) => { liveIn(zone); try { run(); } finally { home.sign = "$"; home.code = ""; } };
const sum = text => parseQuickRequest(text, NOW, "", [], [])?.answer.replaceAll("**", "");
const log = (...said) => { const kept = new Map(), book = createTrack({ storage: () => ({ getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }), now: () => NOW.getTime() }); let reply; for (const text of said) reply = answerTrack(parseTrackRequest(text, NOW, { book }), book, { now: NOW }).reply; return { reply, units: JSON.parse(kept.get("athena.track.v1")).items.map(item => item.unit), again: createTrack({ storage: () => ({ getItem: key => kept.get(key) }) }).of("money").length }; };

test("a tip, a share and an hour of work are in the owner's own money", () => {
  assert.match(sum("15 percent tip on 64"), /\$64\.00 is \$9\.60/);
  live("Europe/London", () => {
    assert.match(sum("15 percent tip on 64"), /£64\.00 is £9\.60/); assert.match(sum("split 126 between 4 people"), /pays £31\.50/);
    assert.match(sum("which is cheaper, 12 eggs for 3.50 or 18 for 4.80"), /£4\.80 .*26\.7p each/);
    // A currency that was named stays.
    assert.match(sum("15 percent tip on $64"), /\$64\.00/); assert.match(sum("split 126 dollars between 4 people"), /\$31\.50/);
  });
  live("Europe/Berlin", () => assert.match(sum("15 percent tip on 64"), /€64\.00 is €9\.60/));
  live("Asia/Kolkata", () => { for (const said of ["15% tip on 640", "15% tip on ₹640", "15% tip on 640 rupees", "15% tip on Rs. 640"]) assert.match(sum(said), /₹640\.00 is ₹96\.00/, said); });
  live("Europe/Oslo", () => assert.match(sum("15% tip on 640 kroner"), /kr\u00a0640\.00/));
  live("America/Toronto", () => assert.match(sum("15% tip on 64"), /(?<!CA)\$64\.00/));
});

test("what is written down as spent is too, and is still there the next day", () => {
  assert.deepEqual(log("I spent 12.50 on lunch").units, ["$"]);
  live("Europe/London", () => { const got = log("I spent 12.50 on lunch", "spent 3 twenties on gas", "15 dollars for a book"); assert.deepEqual(got.units, ["£", "£", "$"]); assert.equal(got.again, 3); });
  live("Asia/Kolkata", () => { const got = log("I spent 250 rupees on lunch", "groceries ₹850"); assert.deepEqual(got.units, ["₹", "₹"]); assert.match(got.reply, /₹850 for groceries\. That makes ₹1,100 today/); assert.equal(got.again, 2); });
});

test("a bill at home has the short sign, one from elsewhere the full one", () => {
  live("America/Toronto", () => { assert.equal(priceText(1549, "CAD"), "$15.49"); assert.equal(priceText(1549, "GBP"), "£15.49"); });
  live("Asia/Kolkata", () => assert.equal(priceText(1549, "INR"), "₹15.49")); assert.equal(priceText(1549, "CAD"), "CA$15.49");
});

test("a sentence about two currencies is left as it was said", () => live("Asia/Kolkata", () => {
  assert.equal(plainHome("how much is 500 rupees in dollars"), "how much is 500 rupees in dollars"); assert.equal(plainHome("4 rooms for 20 people"), "4 rooms for 20 people");
}));
