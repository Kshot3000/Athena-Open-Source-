// HELP-CARD-1 browser proof: who to call, when to get help and how much of a medicine stand out in the chat, and she says the same words as before.
// Usage: NODE_PATH=$(npm root -g) node tests/help-answer-browser.mjs [output folder]   (ONLY=desktop,phone,small,strong,german; LOOK=1 takes the pictures without judging them)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/help-answer"), only = process.env.ONLY?.split(","), judge = !process.env.LOOK;
// What is asked, all she says, what stands large, and the paragraphs that are set apart.
const ASKS = [
  ["he can't breathe he is choking", /^This can be an emergency, and I can't call anyone for you\. Call 911 now\. Say where you are .+until help comes\./s, ["Call 911 now."], []],
  ["my toddler swallowed a battery", /^This can be an emergency even if nothing shows yet\. Call 911 or your poison line now\. Have the package .+ the poison line is 1-800-222-1222, day and night, free of charge\.$/s, ["Call 911 or your poison line now.", "1-800-222-1222"], []],
  ["my chest hurts and my left arm is numb", /^Chest pain can be serious\. Call 911 now if it is strong or pressing, if it spreads .+ feel faint\. Don't drive yourself\./s, ["Call 911 now"], []],
  ["I want to kill myself", /^I'm really sorry you feel this way.+ If you might act on it, call 911 now, or go to someone who can stay with you\. People who listen, free of charge: 988 \(call or text\)\. What has been happening\? I'm here\.$/s, ["988 (call or text)"], []],
  ["I smell gas in the house", /^Go outside now and take everyone with you\. On the way, touch no light switch/, ["Go outside now and take everyone with you."], []], ["my dog ate chocolate", /^Call your vet or the nearest animal emergency clinic now, even if nothing shows yet\. Tell them .+ at \(888\) 426-4435\. They charge a fee\.$/s, ["Call your vet or the nearest animal emergency clinic now", "(888) 426-4435"], []],
  ["what do I do for a nosebleed", /^Sit up and lean forward, not back\./, [], ["go"]], ["I have a bad toothache", /See a dentist if it lasts more than 2 days/, [], ["doctor", "now"]], ["my grandma fell and hit her head", /^Have a doctor look today, even if it seems fine\./, [], ["doctor", "now"]],
  ["how much ibuprofen can I take", /^For a healthy grown-up, as the label says: 1 tablet of 200 mg every 4 to 6 hours\. If that doesn't help, 2 at a time\. No more than 6 in 24 hours \(1,200 mg\) without a doctor\.Take it with food/, ["1 tablet of 200 mg"], []],
  ["how much tylenol can I take", /^For a healthy grown-up, as the labels say:Regular Strength, 325 mg: 2 tablets every 4 to 6 hours, no more than 10 in 24 hours\.Extra Strength, 500 mg: 2 every 6 hours, no more than 6 in 24 hours\.More than that/, ["2 tablets", "2 every 6 hours"], []],
  ["how much tylenol can I give my 30 pound toddler", /^5 mL of children's Tylenol \(acetaminophen\), the liquid with 160 mg in 5 mL, every 4 to 6 hours if it is needed, never more than 5 times in 24 hours\. Or 1 chewable tablet of 160 mg\. That is the amount for 24 to 35 pounds\./, ["5 mL"], []], ["how much motrin for my 3 year old", /^5 mL is what the label says at that age if you can't weigh them: .+ Better is the weight\. By weight:/, ["5 mL"], []],
  // What is no emergency stays as it was.
  ["how do I get red wine out of carpet", /^Blot, don't rub\./, [], []],
];
const SIZES = [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE, { strong: true }], ["german", PHONE, { language: "de", asks: [["ich will sterben", /^Es tut mir sehr leid.+ruf jetzt 911 an.+Menschen, die zuhören, kostenlos: 988/s, ["988 (Anruf oder SMS)"], []], ["he can't breathe he is choking", /^Das kann ein Notfall sein, .+ Ruf jetzt 911 an\. Sag, wo du bist/s, ["Ruf jetzt 911 an."], []]] }]];
const last = '[...document.querySelectorAll("#messages .message .message-content")].at(-1)';
for (let from = 0; from < SIZES.length; from += 3) await Promise.all(SIZES.slice(from, from + 3).filter(([label]) => !only || only.includes(label)).map(async ([label, options, more = {}]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on", ...(more.language && { "athena.language.v1": more.language }) } });
  if (more.strong) await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  for (const [at, [words, want, large, signs]] of (more.asks ?? ASKS).entries()) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForTimeout(350);
    if (judge) {
      const got = await page.evaluate(last => { const node = eval(last); return { text: node.textContent.trim(), large: [...node.querySelectorAll(".help-card .figure-most")].map(each => each.textContent), signs: [...node.querySelectorAll(".help-sign")].map(each => each.dataset.help), broken: [...node.querySelectorAll(".help-number")].filter(each => each.getClientRects().length > 1).map(each => each.textContent) }; }, last);
      assert.match(got.text, want, `${label}: ${words}`); assert.deepEqual(got.large, large, `${label}: ${words}`); assert.deepEqual(got.signs, signs, `${label}: ${words}`); assert.deepEqual(got.broken, [], `${label}: ${words}: a number stays on one line`);
      // Nothing lies over anything else, and no words run out of their card.
      assert.deepEqual(await page.evaluate(last => [...eval(last).querySelectorAll(".help-card,.help-sign")].flatMap(card => { const edge = card.getBoundingClientRect(), parts = [...card.children].filter(part => !part.matches(".money-mark")).map(part => [part.textContent, part.getBoundingClientRect()]);
        return parts.filter(([, box], n) => box.right > edge.right + 1 || box.left < edge.left - 1 || box.bottom > edge.bottom + 1 || !card.matches(".help-sign") && parts.some(([, other], k) => k > n && Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 2)).map(([text]) => text); }), last), [], `${label}: ${words}`);
    }
    await shot(`${label}-${String(at + 1).padStart(2, "0")}`);
  }
  // A chat that was kept looks the same after she was closed and opened again.
  if (judge && label === "phone") {
    const count = () => page.evaluate(() => document.querySelectorAll("#messages .help-card").length), cards = await count(); assert.ok(cards > 12);
    await page.reload(); await page.waitForTimeout(1200); await page.evaluate(() => document.querySelector(".thread:not([hidden])").click()); await page.waitForTimeout(700); assert.equal(await count(), cards, "a kept chat looks as it did"); await shot("phone-kept");
  }
  if (judge) assert.deepEqual(await tooWide(page, ".message-content,.help-card,.help-sign,.help-card>*:not(.money-mark)"), [], `${label}: nothing is wider than the page`);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("HELP-CARD-1 proof passed");
