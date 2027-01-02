// PROFILES-LOOK-1 browser proof, in the real page over a stand-in for the native book of people: the faces, each step
// alone, a child added in one go, the locked window; on a PC, on a phone and in German.
// Usage: NODE_PATH=$(npm root -g) node tests/profiles-look-browser.mjs [output folder], ONLY=pc, phone or phone-de for one of them, DOOR=1 for the locked window alone
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const MIA = "0123456789ab", JOE = "0123456789ac";
const PEOPLE = [{ id: "owner", name: "Kim", kind: "adult", pin: "2468" }, { id: MIA, name: "Mia", kind: "child", pin: "" }, { id: JOE, name: "Grandpa Joe", kind: "adult", pin: "1357" }];

async function look(options, name, code) {
  let book, refuse = "";
  const view = () => ({ active: book.active, locked: book.locked, people: book.people.map(p => ({ id: p.id, name: p.name, kind: p.kind, has_pin: !!p.pin, asks: p.pin && (book.locked || p.id !== book.active) ? p.name : null })) });
  const native = (command, args) => {
    if (command === "profile_list") return view();
    if (command === "profile_pin") { if (args.pin && args.pin.length < 4) throw new Error("Use at least 4 numbers or letters for the PIN."); book.people[0].pin = args.pin; return view(); }
    if (command === "profile_add") { if (refuse) throw new Error(refuse); book.people.push({ id: MIA, name: args.name, kind: args.kind, pin: "" }); return view(); }
    if (command === "profile_remove") { book.people = book.people.filter(p => p.id !== args.id); return view(); }
    if (command === "profile_switch") { const p = book.people.find(p => p.id === args.id); if (p.pin !== args.pin) throw new Error(`That is not the PIN of ${p.name}.`); book.active = p.id; book.locked = false; return view(); }
    throw new Error("Not in this stand-in");
  };
  const app = await launch(process.argv[2] ?? "/tmp/profiles-look", { native });
  const open = async start => {
    book = { active: "owner", locked: false, people: structuredClone(PEOPLE), ...start };
    const got = await app.open({ ...options, deviceScaleFactor: 2 }, { storage: { "athena.sounds.v1": "off", ...(code && { "athena.language.v1": code }) } });
    if (!book.locked) { await got.page.evaluate(() => document.querySelector("#nav-profiles").click()); await got.page.waitForSelector("#profiles[open]"); }
    await got.page.waitForTimeout(400); return got;
  };
  const part = key => `#profiles [data-profiles=${key}]`, fits = async page => assert.deepEqual(await tooWide(page, "#profiles, #profiles *:not(.sr-only)"), []);
  const steps = page => page.evaluate(() => ["manage", "mypin", "leave"].filter(key => document.querySelector(`#profiles [data-profiles=${key}]`).checkVisibility()));
  const said = async (page, en, de) => assert.equal((await page.textContent(part("status"))).trim(), code === "de" ? de : en);
  const focus = page => page.evaluate(() => { const node = document.activeElement; return node.dataset.profiles ?? (node.querySelector(".who-name strong") ?? node).textContent; });
  const end = page => page.evaluate(() => { document.getElementById("profiles").scrollTop = 9999; });

  if (!process.env.DOOR) {
  // Alone: two faces and one line. Then a child, with the PIN that takes.
  const first = await open({ people: [{ ...PEOPLE[0], name: "Me", pin: "" }] }), { page } = first;
  assert.deepEqual(await steps(page), []); assert.equal(await page.isVisible(part("leaverow")), false, "nobody to remove"); await fits(page); await first.shot(`${name}-alone`);
  await page.click(".who-person:last-child button"); assert.equal(await focus(page), "name");
  await page.keyboard.press("Enter"); await said(page, "Type a name first.", "Gib zuerst einen Namen ein.");
  await page.fill(part("name"), " me "); await page.keyboard.press("Enter"); await said(page, "There is already a profile with that name.", "Es gibt schon ein Profil mit diesem Namen.");
  await page.fill(part("name"), "Mia"); await page.check(part("child")); await fits(page); await first.shot(`${name}-child`);
  await page.fill(part("firstpin"), "2468"); await page.fill(part("firstagain"), "2469"); await page.keyboard.press("Enter");
  await said(page, "The two PINs are not the same.", "Die beiden PINs sind nicht gleich."); assert.equal(book.people[0].pin, "", "nothing is set by a slip");
  await page.fill(part("firstpin"), "12"); await page.fill(part("firstagain"), "12"); await page.keyboard.press("Enter"); await page.waitForTimeout(150);
  await said(page, "Use at least 4 numbers or letters for the PIN.", "Nimm mindestens 4 Ziffern oder Buchstaben."); assert.equal(book.people.length, 1);
  await page.fill(part("firstpin"), "2468"); await page.fill(part("firstagain"), "2468"); await page.keyboard.press("Enter"); await page.waitForSelector(".who-person:nth-child(3)"); await page.waitForTimeout(150);
  await said(page, "Mia has a profile now. Your PIN is set. Athena asks for it when she opens.", "Mia hat jetzt ein Profil. Deine PIN ist gesetzt. Athena fragt beim Öffnen danach.");
  assert.deepEqual(await steps(page), []); assert.equal(await focus(page), "Mia"); assert.equal(book.people[0].pin, "2468"); await first.shot(`${name}-added`);
  // The PIN was taken, the person was not: both are said.
  book.people[0].pin = ""; await page.evaluate(() => document.getElementById("profiles").close()); await first.context.close();
  refuse = "A child's profile needs Athena's 4B brain, and this phone runs the smaller one.";
  const half = await open({ people: [{ ...PEOPLE[0], pin: "" }] }), h = half.page;
  await h.click(".who-person:last-child button"); await h.fill(part("name"), "Mia"); await h.check(part("child")); await h.fill(part("firstpin"), "2468"); await h.fill(part("firstagain"), "2468"); await h.keyboard.press("Enter"); await h.waitForTimeout(200);
  assert.match(await h.textContent(part("status")), code === "de" ? /4B-Gehirn.*Deine PIN ist gesetzt/ : /4B brain.*Your PIN is set/); assert.equal(await h.isVisible(part("needpin")), false); refuse = "";
  await h.click(part("stop")); assert.deepEqual(await steps(h), []); assert.deepEqual([...first.errors, ...half.errors], []); await half.context.close();

  // A family: one step at a time, and nothing goes at the first press.
  const full = await open({}), p = full.page; await fits(p); await full.shot(`${name}-family`);
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector("[data-here] .who-face")).outlineStyle), "solid", "the ring says who is here");
  await p.locator("button.who-go").nth(1).click(); assert.equal(await p.locator("#profiles .who-pin").count(), 1); await fits(p); await full.shot(`${name}-ask`);
  await p.fill(".who-pin input", "0"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
  assert.equal(await p.textContent("#profiles .who-trouble"), code === "de" ? "Das ist nicht die PIN von Grandpa Joe." : "That is not the PIN of Grandpa Joe."); assert.equal(await p.inputValue(".who-pin input"), "");
  await p.click(part("pinrow")); assert.deepEqual(await steps(p), ["mypin"]); assert.equal(await p.locator("#profiles .who-pin").count(), 0, "one step at a time"); assert.equal(await focus(p), "current"); await fits(p); await end(p); await full.shot(`${name}-pin`);
  await p.click(part("leaverow")); assert.deepEqual(await steps(p), ["leave"]); await fits(p); await p.locator(".who-pick button").last().click();
  assert.equal(book.people.length, 3); assert.equal(await focus(p), code === "de" ? "Abbrechen" : "Cancel", "the keyboard stands on the safe side"); await end(p); await full.shot(`${name}-remove`);
  await p.keyboard.press("Enter"); assert.deepEqual([await steps(p), book.people.length], [[], 3]); assert.equal(await focus(p), "leaverow");
  await p.click(part("leaverow")); await p.locator(".who-pick button").last().click(); await p.click("#profiles .who-remove"); await p.waitForTimeout(150);
  assert.deepEqual(book.people.map(x => x.name), ["Kim", "Mia"]); await said(p, "Grandpa Joe's profile, notes and chats are gone.", "Profil, Notizen und Chats von Grandpa Joe sind gelöscht.");
  assert.deepEqual(full.errors, []); await full.context.close();

  // The child's own window, and the locked one.
  const child = await open({ active: MIA }); assert.equal(await child.page.locator("#profiles .who-person").count(), 3); assert.equal(await child.page.isVisible(".who-rows"), false); await child.shot(`${name}-mia`); await child.context.close();
  }
  const door = await open({ locked: true }), d = door.page; assert.deepEqual(await tooWide(d, ".who-door, .who-door *"), []); await door.shot(`${name}-door`);
  // DOOR-1: who is pressed stays alone with their PIN, in the chosen language, and there is a way back.
  const faces = () => d.evaluate(() => [...document.querySelectorAll(".who-door .who-person")].filter(node => node.checkVisibility()).length), heading = () => d.textContent(".who-door h1"), words = (en, de) => code === "de" ? de : en;
  const inside = () => d.evaluate(() => [...document.querySelectorAll(".who-door :is(h1,.who-face,.who-pin input,.who-pin button,.who-others)")].filter(node => node.checkVisibility()).every(node => { const box = node.getBoundingClientRect(); return box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth; }));
  assert.equal(await heading(), words("Who is there?", "Wer ist da?")); assert.equal(await faces(), 3); assert.equal(await d.isVisible(".who-others"), false);
  await d.locator("button.who-go").nth(2).click(); assert.equal(await faces(), 1); assert.equal(await d.evaluate(() => document.activeElement.type), "password"); assert.equal(await heading(), words("Welcome back.", "Schön, dass du wieder da bist."));
  await d.keyboard.press("Escape"); assert.equal(await faces(), 3, "Escape leads back to everyone"); assert.equal(await d.locator(".who-pin").count(), 0); assert.match(await d.evaluate(() => document.activeElement.textContent), /Grandpa Joe/);
  await d.keyboard.press("Escape"); await d.keyboard.press("Escape"); assert.ok(await d.isVisible(".who-door h1"), "the door stays"); assert.equal(book.locked, true);
  await d.locator("button.who-go").first().click(); await d.click(".who-others"); assert.equal(await faces(), 3); await d.locator("button.who-go").first().click(); await d.waitForTimeout(450);
  const stands = () => d.evaluate(() => document.querySelector(".who-others").getBoundingClientRect().top), before = await stands();
  await d.fill(".who-pin input", "1"); await d.click(".who-peek"); assert.deepEqual(await d.evaluate(() => [document.querySelector(".who-pin input").type, document.activeElement.value]), ["text", "1"]); await d.click(".who-peek"); assert.equal(await d.evaluate(() => document.querySelector(".who-pin input").type), "password");
  await d.keyboard.press("Enter"); await d.waitForTimeout(500); await door.shot(`${name}-door-pin`);
  assert.equal(await d.textContent(".who-door .who-trouble"), words("That is not the right PIN.", "Das ist nicht die richtige PIN.")); assert.equal(await stands(), before, "a wrong PIN moves nothing"); assert.ok(await inside()); assert.equal(await d.evaluate(() => document.activeElement.type), "password");
  // Above a phone's keyboard, and on its side.
  const was = d.viewportSize(); for (const size of [{ width: 390, height: 430 }, { width: 844, height: 390 }]) { await d.setViewportSize(size); await d.waitForTimeout(200); assert.ok(await inside(), `all of it at ${size.width} x ${size.height}`); } await d.setViewportSize(was);
  await d.fill(".who-pin input", "2468"); await d.keyboard.press("Enter"); await d.waitForSelector(".who-door", { state: "detached" }); assert.deepEqual(door.errors, []); await door.context.close();
  const one = await open({ locked: true, people: [PEOPLE[0]] }); assert.equal(await one.page.evaluate(() => document.activeElement.type), "password", "alone, the PIN is asked for at once"); await one.context.close();
  await app.close(); return app.out;
}
const runs = [[{ viewport: { width: 1396, height: 889 } }, "pc"], [PHONE, "phone"], [PHONE, "phone-de", "de"]].filter(([, name]) => !process.env.ONLY || process.env.ONLY === name);
const [out] = await Promise.all(runs.map(run => look(...run)));
console.log(`profiles-look: passed, pictures in ${out}`);
