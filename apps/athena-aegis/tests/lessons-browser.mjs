// TEACHER-1 browser proof. Usage: node tests/lessons-browser.mjs [output folder]
// Drives the real page from the Ask bar: a lesson is written, answered,
// remembered and reviewed the next day. The model's words are scripted here;
// with ATHENA_LLM set (see view-harness.mjs) they are the real model's.
import { openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, llm, tooWide } from "./view-harness.mjs";

const STEPS = [
  ["Gravity pulls on everything", "Everything with mass pulls on everything else. You feel it as weight: the whole Earth is pulling you down.\n\nThe more matter is packed into a place, the harder it pulls. Get closer to it, and the pull grows stronger still.\n\nExample: on the Moon you would weigh about a sixth of what you weigh here, because the Moon has far less matter.",
    "What makes gravity stronger in one place than another?", ["More matter packed closer together", "Warmer air above the ground", "A faster spinning compass"], "More matter, packed closer, pulls harder."],
  ["When a big star runs out", "A star shines by squeezing light atoms together in its core. That heat pushes outward and holds the star up against its own weight.\n\nWhen the fuel is gone, the push stops. In the largest stars nothing is left to hold the weight, and the core falls in on itself.\n\nExample: think of a tent when someone pulls out the poles.",
    "Why does the core of a very large star fall in?", ["Its fuel is gone, so nothing holds it up", "Another star pushes it from outside", "It gets too cold to shine at night"], "The heat from its fuel was holding it up."],
  ["The point of no return", "Around the fallen core there is a boundary called the event horizon. It is not a surface you could touch, only a distance.\n\nInside it, the pull is so strong that every path leads inward. Even light, the fastest thing there is, cannot get back out.\n\nExample: a canoe drifting toward a waterfall reaches a place where no paddling is fast enough.",
    "What is the event horizon?", ["The distance inside which nothing can get out", "The bright glow of the dying star", "The hard outer shell of the hole"], "It is a boundary, not a surface."],
  ["How we see something dark", "A black hole gives off no light, so astronomers look at what is around it. Gas falling in rubs together, heats up and shines.\n\nStars nearby also give it away, because they circle something that cannot be seen.\n\nExample: you can tell the wind is blowing by watching the trees.",
    "How do astronomers find a black hole?", ["By watching the gas and stars around it", "By shining a light into it", "By listening for its echo"], "Its pull shows in the things near it."],
];
let hold = null;
async function answer(prompt) {
  if (hold) await hold;
  await new Promise(done => setTimeout(done, 40));
  if (/^Plan a short lesson/.test(prompt)) return `Title: Black Holes\n${STEPS.map((s, i) => `${i + 1}. ${s[0]} | the idea`).join("\n")}`;
  if (/^Here is one step/.test(prompt)) { const s = STEPS.find(s => prompt.includes(s[1].slice(0, 40))); return `Question: ${s[2]}\nA) ${s[3][1]}\nB) ${s[3][0]}\nC) ${s[3][2]}\nAnswer: B\nWhy: ${s[4]}`; }
  if (/^Read this,/.test(prompt)) { const s = STEPS.find(s => prompt.includes(s[2])); return prompt.split("\n").find(line => /^[ABC]\)/.test(line) && line.includes(s[3][0]))[0]; }
  if (/The learner asks/.test(prompt)) return "No. If the Sun became a black hole of the same mass, Earth would keep circling it just as it does now. It would only be dark and very cold.";
  if (/did not follow/.test(prompt)) return "Picture a stretched bed sheet with a bowling ball in the middle. A marble rolls toward the dip, and it rolls faster the closer it gets.";
  return STEPS[Number(/Teach step (\d+)/.exec(prompt)[1]) - 1][1];
}
const app = await launch(process.argv[2] ?? "lessons-captures", { answer });
/** LESSON-LOOK-1: the lesson's name, its stars and their names keep off each other, and nothing runs past the edge. */
async function clear(page, label) {
  const { clash, past } = await page.evaluate(() => {
    const box = node => { const range = document.createRange(); range.selectNodeContents(node); return range.getBoundingClientRect(); };
    const all = [["name", box(document.querySelector(".lessons-head h3"))], ["words", document.querySelector(".lessons-body").getBoundingClientRect()]];
    for (const [i, star] of [...document.querySelectorAll(".lessons-star")].entries()) {
      const { left, right, top, bottom } = star.getBoundingClientRect(), x = (left + right) / 2, y = (top + bottom) / 2, reach = parseFloat(getComputedStyle(star.querySelector("i"), "::before").width) / 2, name = star.querySelector("span");
      all.push([`star ${i}`, { left: x - reach, right: x + reach, top: y - reach, bottom: y + reach }]);
      if (name.checkVisibility()) all.push([`star name ${i}`, name.getBoundingClientRect()]);
    }
    const meet = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    return { clash: all.flatMap(([one, a], i) => all.slice(i + 1).filter(([, b]) => meet(a, b)).map(([two]) => `${one} and ${two}`)), past: all.filter(([, a]) => a.left < 0 || a.right > innerWidth).map(([one]) => one) };
  });
  assert.deepEqual(clash, [], `${label}: on top of each other`); assert.deepEqual(past, [], `${label}: past the edge`);
}
const option = (page, words) => page.locator(".lessons-options button", { hasText: words });

for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  const { page, errors, shot, say, lastReply, context } = await app.open(options);
  await openAbility(page, "nav-lessons"); await page.waitForSelector("#lessons[open]"); await page.waitForTimeout(2500); await shot(`${label}-welcome`);
  await page.click("[data-lessons=close]"); await page.waitForTimeout(800);
  let release; if (!llm) hold = new Promise(go => { release = go; });
  await say("Teach me about black holes in four steps"); await page.waitForSelector("#lessons[open]");
  assert.match(await page.textContent(".lessons-page"), /Planning your lesson|Waiting/);
  release?.(); hold = null;
  await page.waitForSelector(".lessons-question"); await page.waitForTimeout(900);
  assert.equal(await page.locator(".lessons-star").count(), 4); await clear(page, label); await shot(`${label}-step`);
  if (llm) { await page.waitForFunction(() => [...document.querySelectorAll(".lessons-star")].every(s => s.dataset.state === "ready")); console.log(await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("athena.lessons.v1")), null, 1))); await context.close(); continue; }
  // Ask about the step, and have it explained again. Typing survives a redraw.
  await page.fill("[data-keep=ask]", "Will the Sun become one?"); await page.press("[data-keep=ask]", "Enter"); await page.waitForSelector("text=would keep circling it");
  await page.fill("[data-keep=ask]", "half a question"); await page.click("text=Explain it another way"); await page.waitForSelector("text=bowling ball"); assert.equal(await page.inputValue("[data-keep=ask]"), "half a question"); await shot(`${label}-asked`);
  // VIEW-NEXT-1: the same, said in the chat.
  await page.click("[data-lessons=close]"); await say("I don't understand"); assert.match(await lastReply(), /^I'm explaining it another way/); await page.waitForSelector("#lessons[open]"); await page.waitForFunction(() => document.querySelectorAll("#lessons .lessons-extra").length === 3 && [...document.querySelectorAll("#lessons .lessons-extra")].filter(node => /bowling ball/.test(node.textContent)).length === 2);
  // A wrong answer shows the right one and comes back tomorrow; trying again is only practice.
  await option(page, STEPS[0][3][1]).click(); assert.match(await page.textContent(".lessons-verdict"), /Not this time\..*comes back tomorrow/); await page.waitForTimeout(400); await shot(`${label}-wrong`);
  await page.click("text=Try again"); await option(page, STEPS[0][3][0]).click(); assert.match(await page.textContent(".lessons-verdict"), /That is right/);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("athena.lessons.v1")).lessons[0].steps[0].last), "wrong");
  await page.click("text=Next step"); assert.equal(await page.inputValue("[data-keep=ask]"), "", "a half-typed question stays with its own step");
  for (const i of [1, 2, 3]) {
    await page.waitForSelector(`.lessons-page h3:text-is("${STEPS[i][0]}")`); await option(page, STEPS[i][3][0]).click(); await page.waitForTimeout(100);
    if (i === 2) await shot(`${label}-right`);
    await page.click(".lessons-verdict .lessons-gold");
  }
  assert.match(await page.textContent(".lessons-done"), /You finished Black Holes3 of 4 questions right.*tomorrow/); await shot(`${label}-finished`);
  assert.deepEqual(await page.locator(".lessons-star").evaluateAll(stars => stars.map(s => s.dataset.state)), ["seen", "gold", "gold", "gold"]);
  assert.deepEqual(await tooWide(page, "#lessons, #lessons .lessons-body, #lessons .pulse-bar, .lessons-options button"), []);
  await clear(page, label);
  if (label === "phone") { // WORDS-FIRST-1: the title and the stars leave the screen to the lesson.
    await page.click(".lessons-star >> nth=0"); const from = await page.evaluate(() => document.querySelector(".lessons-body").getBoundingClientRect().top); assert.ok(from < 190, `the words begin at ${from}`);
    assert.ok(await page.evaluate(() => document.querySelector(".lessons-star").getBoundingClientRect().height) >= 44);
  }
  { // The frame's card for every button must not cover a star, nor its color be lost: a star answered right is gold.
    const stars = await page.evaluate(() => [...document.querySelectorAll(".lessons-star")].map(star => [star.dataset.state, getComputedStyle(star).backgroundColor, getComputedStyle(star).getPropertyValue("--star").trim()]));
    assert.ok(stars.some(([state]) => state === "gold")); for (const [state, card, color] of stars) { assert.equal(card, "rgba(0, 0, 0, 0)"); if (state === "gold") assert.equal(color, "#f7cf7a"); }
  }
  await page.click("[data-lessons=close]"); await page.waitForTimeout(800);
  await say("what should I review?"); assert.match(await lastReply(), /Nothing to review today\. The next question comes back tomorrow/); await page.click("[data-lessons=close]");
  // The next day, in a new window: she brings the questions back herself.
  await page.clock.install({ time: new Date(Date.now() + 86_400_000) }); await page.reload(); await page.clock.runFor(2000);
  assert.match(await page.textContent("#athena-follow-ups"), /4 questions from your lessons/); await shot(`${label}-next-day`);
  await say("quiz me on my lessons"); await page.waitForSelector("#lessons[open]"); await page.clock.runFor(1500); assert.match(await page.textContent(".lessons-where"), /Review, 1 of 4/); await shot(`${label}-review`);
  for (let i = 0; i < 4; i++) {
    const asked = await page.textContent(".lessons-question h4"); await option(page, STEPS.find(s => s[2] === asked)[3][0]).click(); await page.click(".lessons-verdict .lessons-gold");
  }
  assert.match(await page.textContent(".lessons-done"), /You got 4 of 4 right.*tomorrow/);
  await page.click("text=Back to my lessons"); await page.click("[data-lessons=close]"); await page.clock.runFor(1500);
  assert.equal(await page.textContent("#lessons-due"), "");
  await say("continue my lesson on black holes"); assert.match(await lastReply(), /You finished “Black Holes”/);
  await page.click(".lessons-body .lessons-remove"); await page.click("text=Delete for good?"); assert.equal(await page.evaluate(() => localStorage.getItem("athena.lessons.v1")), null);
  assert.deepEqual(errors, []); await context.close();
}
// The longest lesson, nine steps, on a small phone and in a small window: its stars still fit, on the way and when it is finished.
const nine = JSON.stringify({ v: 1, lessons: [{ id: "nine", brief: "the history of the Roman Empire", title: "The Roman Empire from beginning to end", made: new Date().toISOString(),
  steps: Array.from({ length: 9 }, (_, i) => ({ heading: `Extraordinary developments, part ${i + 1}`, covers: "one idea", text: ["Rome began as a small town on a river."], state: "done", seen: i !== 4 })) }] });
await Promise.all([["narrow", { ...PHONE, viewport: { width: 360, height: 740 } }], ["window", { viewport: { width: 1100, height: 700 } }], ["wide", DESKTOP]].map(async ([label, options]) => {
  const { page, errors, shot, context } = await app.open(options, { storage: { "athena.lessons.v1": nine } });
  await openAbility(page, "nav-lessons"); await page.waitForSelector("#lessons[open]"); await page.waitForTimeout(900);
  if (label === "narrow") await page.click("[data-lessons=browse]");
  await page.click(".lessons .pulse-story"); await page.waitForSelector(".lessons-star >> nth=8"); await clear(page, `${label}, nine steps`); await shot(`${label}-nine`);
  await page.click(".lessons-page .lessons-gold"); await page.waitForSelector(".lessons-done"); await clear(page, `${label}, nine finished`); await shot(`${label}-nine-finished`);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close();
console.log(`Lessons: every check passed. The captures are in ${app.out}`);
