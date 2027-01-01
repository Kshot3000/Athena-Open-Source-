// COURSES-1 browser proof. Usage: node tests/courses-browser.mjs [output folder]
// A subject, a course, a lesson with formulas, code and phrases, progress that
// outlasts the window, and a course the library does not have. The model's
// words are scripted.
import assert from "node:assert/strict";
import { leaveView, openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const said = [];
function answer(prompt) {
  if (/^Plan a course/.test(prompt)) return "Title: Beekeeping\n1. Choosing a place\n2. The first hive\n3. What bees do all day";
  if (/^Plan a short/.test(prompt)) return "Title: Another name\n1. Letters stand in | a\n2. Undoing a step | b\n3. Checking | c";
  if (/^Here is one/.test(prompt)) return "Question: What is $x$ in $x + 5 = 10$?\nA) $x = 15$\nB) $x = 5$\nC) $x = 2$\nAnswer: B\nWhy: Take 5 from both sides.";
  if (/^Read this/.test(prompt)) return /([ABC])\) \$x = 5\$/.exec(prompt)[1];
  if (/called "Python"/.test(prompt)) return "A **loop** goes round until a test says `False`.\n\n```python\ncount = 1\nwhile count <= 5:\n    count = count + 1\n```\n\nExample: it counts to 5.";
  return "Undoing means turning the last step around. With $x + 5 = 10$, take 5 from both sides.\n\n$$x = \\frac{10 - 5}{1}$$\n\nExample: from $x + 3 = 7$ you get $x = 4$.";
}
const native = (command, args) => {
  if (command === "athena_languages") return { ready: true, hears: [], speaks: ["es"] };
  if (command === "athena_speak_in") said.push([args.text, args.lang]);
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "courses-captures", { answer, native });
await Promise.all([["desktop", DESKTOP], ["phone", PHONE]].map(async ([label, options]) => {
  const { page, errors, shot, say, lastReply, context } = await app.open(options);
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.lessons.v1"))), close = async () => { await leaveView(page, "lessons"); await page.waitForTimeout(800); };
  const wide = async () => assert.deepEqual(await tooWide(page, "#lessons, #lessons .lessons-body, #lessons .lessons-start, #lessons .pulse-bar, #lessons button:not(.lessons-star)"), []);
  await openAbility(page, "nav-lessons"); await page.waitForSelector("#lessons[open]"); await page.waitForTimeout(1500);
  assert.equal(await page.locator(".lessons-subjects button").count(), 21); await wide(); await shot(`${label}-library`);
  // Mathematics, algebra, at the level the owner chose.
  await page.click('.lessons-subjects button:has-text("Mathematics")'); await page.click('.lessons-courses button:has-text("Algebra") >> nth=0'); await page.click("text=I know the basics"); await wide();
  assert.equal((await kept()).courses.algebra.level, "some"); await shot(`${label}-course`);
  await page.click("text=Start the course"); await page.waitForSelector(".lessons-question");
  assert.equal(await page.textContent(".lessons-head h3"), "Letters for numbers", "the name on the course page, not the model's");
  await page.waitForSelector(".lessons-words .katex"); await page.waitForSelector(".lessons-question .katex"); assert.doesNotMatch(await page.evaluate(() => document.querySelector(".lessons-words").innerText), /\$/); await wide(); await shot(`${label}-formulas`);
  for (let i = 0; i < 3; i++) { await page.waitForSelector(".lessons-question"); await page.locator(".lessons-options button", { hasText: "5" }).filter({ hasNotText: "15" }).first().click(); assert.match(await page.textContent(".lessons-verdict"), /That is right/); await page.click(".lessons-verdict .lessons-gold"); }
  assert.match(await page.textContent(".lessons-done"), /You finished Letters for numbers3 of 3 questions right/); assert.deepEqual((await kept()).courses.algebra.done, [0]);
  await page.click("text=Back to the course"); assert.match(await page.textContent(".lessons-course"), /1 of 8 lessons/);
  await page.click("text=Test me on it"); assert.match(await page.textContent(".lessons-where"), /Review, 1 of 3/);
  await close();
  // Asked for in words: a language is ready at once and can be heard.
  await say("teach me Spanish"); await page.waitForSelector(".lessons-hear"); assert.match(await lastReply(), /lesson 1 of 12 in the course “Spanish”/); await wide(); await shot(`${label}-phrases`);
  await page.click(".lessons-hear >> nth=0"); await page.waitForTimeout(200); assert.deepEqual(said.at(-1), ["Hola", "es"]);
  assert.match(await page.textContent(".lessons-question h4"), /What does “Buenos días” mean/); await close();
  await say("I want to learn to code"); await page.waitForSelector(".lessons-code pre"); assert.match(await page.textContent(".lessons-code pre"), /count = 1\nwhile/); await wide(); await shot(`${label}-code`); await close();
  // One the library does not have.
  await say("give me a course on beekeeping"); await page.waitForSelector("text=The first hive"); await wide(); await shot(`${label}-own`);
  // The next time the app opens, it is all there.
  await page.reload(); await page.waitForTimeout(1200); await openAbility(page, "nav-lessons"); await page.waitForSelector("#lessons[open]"); await page.waitForTimeout(1200);
  assert.equal(await page.locator(".lessons-going button").count(), 3); await shot(`${label}-again`);
  await page.click('.lessons-going button:has-text("Beekeeping")'); await page.click("text=Remove this course"); await page.click("text=Delete it and its lessons?"); assert.equal(Object.keys((await kept()).courses).length, 3);
  await page.click('.lessons-subjects button:has-text("Mathematics")'); await page.click('.lessons-courses button:has-text("Algebra") >> nth=0'); await page.click(".lessons-course >> text=Go on with lesson 2"); await page.waitForSelector(".lessons-question"); assert.equal(await page.textContent(".lessons-head h3"), "Solving for x");
  assert.deepEqual(errors, []); await context.close();
}));
await app.close();
console.log(`Courses: every check passed. The captures are in ${app.out}`);
