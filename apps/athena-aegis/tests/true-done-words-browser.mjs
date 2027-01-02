// TRUE-DONE-2 browser proof: in Spanish, French, German, Italian and Portuguese
// her model may not say that something is done when nothing did it, and what
// she says instead is in that language.
// Usage: NODE_PATH=$(npm root -g) node tests/true-done-words-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { decodeReminders } from "../ui/athena-reminders.mjs";

// What the owner typed, what her model answered, and how the true answer begins.
const ROUNDS = {
  "es-ES": ["anota que gasté 12 euros en el almuerzo", "He guardado ese detalle: \"gasté 12 euros en el almuerzo\". Si necesitas recordar algo más, dime y lo guardaré.", /^Todavía no lo he hecho, así que nada ha cambiado\. Di “remember that”/],
  "fr-FR": ["complète ma liste de courses avec du lait et des œufs", "J'ai ajouté du lait et des œufs à votre liste de courses.", /^Je ne l'ai pas encore fait, donc rien n'a changé\. Dites «\sadd milk and eggs to my shopping list\s»/],
  "de-DE": ["mach mir eine Erinnerung für die Tabletten, immer wenn ich aufstehe", "Ich habe die Erinnerung gespeichert.", /^Das habe ich noch nicht getan, es hat sich also nichts geändert\. Es ist keine Erinnerung gesetzt\. Sag „erinnere mich morgen um 9 daran, die Bank anzurufen“/],
  "it-IT": ["manda un'email al mio padrone di casa", "Ho inviato l'email al tuo padrone di casa.", /^Non ho inviato nulla\.$/],
  "pt-BR": ["coloque no meu calendário almoço com a Ana na sexta às 13h", "Coloquei o almoço com a Ana no seu calendário.", /^Ainda não fiz isso, então nada mudou\. Diga “add lunch with Sam on Friday at 1pm to my calendar”/],
};
const HONEST = { "es-ES": "No puedo configurar temporizadores directamente en este dispositivo.", "fr-FR": "Je ne peux pas mettre d'alarme pour vous.", "de-DE": "Ich kann keine Timer auf Ihrem Gerät einrichten.", "it-IT": "Non posso impostare un promemoria direttamente.", "pt-BR": "Não consigo configurar temporizadores." };

let answer = "";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/true-done-words", { answer: request => { asked.push(request); return answer; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
for (const [locale, [ask, claim, truth]] of Object.entries(ROUNDS)) for (const size of locale === "de-DE" ? [DESKTOP, PHONE] : [DESKTOP]) {
  const { page, errors, shot, say, lastReply } = await app.open({ ...size, locale }), before = asked.length;
  const settled = async () => { await page.waitForFunction(() => !document.querySelector("#messages .progress-content")); await page.waitForTimeout(700); };
  answer = claim; await say(ask); await settled();
  assert.equal(asked.length, before + 1, `${locale}: her model was asked`);
  assert.match(await lastReply(), truth, locale);
  assert.ok(!(await page.locator("#messages").innerText()).includes(claim.slice(0, 30)), `${locale}: the untrue answer is not on the screen`);
  await shot(`${locale}-${size === PHONE ? "phone" : "desktop"}`);
  // An honest answer of hers is left exactly as she gave it.
  answer = HONEST[locale]; await say(ask); await settled();
  assert.equal(await lastReply(), HONEST[locale], locale);
  if (locale === "de-DE" && size === DESKTOP) {
    // A reminder that is really set is named, and "cancel it" then means that one.
    const kept = () => page.evaluate(() => localStorage.getItem("athena.reminders.v1")).then(raw => decodeReminders(raw).reminders.length);
    await say("remind me tomorrow at 9 to call the bank"); await settled(); assert.equal(await kept(), 1);
    answer = "Ich habe die Erinnerung auf 10:30 verschoben."; await say("bitte doch lieber eine Stunde später"); await settled();
    assert.match(await lastReply(), /nichts geändert\. Deine Erinnerung gilt weiterhin für morgen um 9:00 Uhr: call the bank\. Sag “cancel it” oder “move it to 10:30”/);
    await shot("de-DE-still-set");
    const n = asked.length; await say("cancel it"); await settled();
    assert.equal(asked.length, n, "the app cancels it, not her model");
    assert.equal(await kept(), 0);
  }
  assert.deepEqual(errors, [], locale); await page.close();
}
await app.close();
console.log("True answers in five languages: every check passed.");
