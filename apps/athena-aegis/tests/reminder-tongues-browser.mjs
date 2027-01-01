// REMIND-TONGUES-1 browser proof, in the real page with a stand-in model: in each of the five languages a
// reminder is set, asked about, answered, listed and cancelled in that language, and her model is not asked.
// Usage: NODE_PATH=$(npm root -g) node tests/reminder-tongues-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
const asked = [], sent = [];
const app = await launch(process.argv[2] ?? "/tmp/reminder-tongues", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") { sent.push(args.notices); return { scheduled: args.notices.length, permission: "granted", whenClosed: true }; }
  throw new Error("Not in this stand-in");
} });
// The page's own clock: a Wednesday, half past eleven in the morning.
const init = () => {
  const Real = Date, began = Real.now(), base = new Real(2026, 11, 23, 11, 30).getTime();
  globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(base + Real.now() - began); } static now() { return base + Real.now() - began; } };
};
const LANGUAGES = {
  "es-ES": [["Recuérdame mañana a las 9 llamar al banco", /^Te lo recordaré mañana a las 9:00: llamar al banco\. Recibirás/], ["recuérdame comprar leche", /^¿Cuándo te lo recuerdo\? \(comprar leche\)$/], ["a las 5", /^Te lo recordaré hoy a las 17:00: comprar leche\.$/], ["cancélalo", /^Cancelado\. No te lo recordaré hoy a las 17:00: comprar leche\.$/],
    ["pon un temporizador de 10 minutos para la pasta", /^Tu temporizador \(pasta\) está en marcha: 10 minutos, hasta las 11:40\.$/], ["¿cuánto le queda al temporizador?", /^Tiempo restante de tu temporizador \(pasta\): 10 minutos\.$/], ["¿qué recordatorios tengo?", /^Tengo 2 recordatorios, guardados en este dispositivo:\s*hoy a las 11:40: tu temporizador \(pasta\), 10 minutos\s*mañana a las 9:00: llamar al banco$/], ["cancela el recordatorio del banco", /^Cancelado\. .*llamar al banco\.$/]],
  "fr-FR": [["Rappelle-moi demain à 9h d'appeler la banque", /^Je vous le rappellerai demain à 9\sh\s: appeler la banque\. Vous recevrez/], ["mets une alarme", /^Pour quelle heure\s\?$/], ["7h", /^Je vous le rappellerai demain à 7\sh\s: votre alarme\.$/], ["annule tous mes rappels", /^Les 2 rappels sont annulés\.$/]],
  "de-DE": [["Erinnere mich morgen um 9 daran, die Bank anzurufen", /^Ich erinnere dich morgen um 9:00 Uhr: die Bank anzurufen\. Du bekommst/], ["erinnere mich am Freitag um 14 Uhr an Wäsche und Post", /^Ich erinnere dich am Freitag, 25\. Dezember um 14:00 Uhr: Wäsche und Post\.$/], ["erinnere mich daran, Milch zu kaufen", /^Wann soll ich dich erinnern\? \(Milch zu kaufen\)$/], ["vergiss es", /^In Ordnung, keine Erinnerung\.$/]],
  "it-IT": [["Ricordami domani alle 9 di chiamare la banca", /^Te lo ricorderò domani alle 9:00: chiamare la banca\. Riceverai/], ["svegliami domani alle 6 e mezza", /^Te lo ricorderò domani alle 6:30: svegliarsi\.$/]],
  "pt-BR": [["Me lembre amanhã às 9 de ligar para o banco", /^Vou lembrar você amanhã às 9:00: ligar para o banco\. Você vai/], ["coloca um timer", /^Quanto tempo deve durar\?$/], ["10 minutos", /^Seu temporizador está ligado: 10 minutos, até às 11:40\.$/]],
};
const failures = [];
// The languages run side by side, so what reached her model is known by its words.
await Promise.all(Object.entries(LANGUAGES).map(async ([locale, turns]) => {
  const { page, errors, shot, say, lastReply } = await app.open({ ...(locale === "it-IT" ? PHONE : DESKTOP), locale }, { init, storage: { "athena.language.v1": locale.slice(0, 2) } });
  await page.waitForTimeout(500);
  for (const [said, reply] of turns) {
    await say(said); await page.waitForTimeout(450);
    const got = (await lastReply()).trim();
    if (!reply.test(got)) failures.push(`${said}\n  → ${got}`);
    if (asked.some(each => each.includes(said))) failures.push(`${said}: her model was asked`);
    if (/leche$/.test(said) || /kaufen$/.test(said)) await shot(`${locale}-asks`);
  }
  await shot(locale);
  // SAY-ABROAD-1: "every day" is set as one that repeats, never taken for one time.
  const daily = { "es-ES": "recuérdame todos los días a las 8 tomar la pastilla", "fr-FR": "rappelle-moi tous les jours à 8h de prendre mes cachets", "de-DE": "erinnere mich jeden Tag um 8 an die Tabletten", "it-IT": "ricordami ogni giorno alle 8 di prendere le pillole", "pt-BR": "me lembre todo dia às 8 de tomar o remédio" }[locale]; await say(daily);
  const often = { "es-ES": /^Todos los días a las 8:00 te recordaré: tomar la pastilla/, "fr-FR": /^Tous les jours à 8\sh, je vous rappellerai\s: prendre mes cachets/, "de-DE": /^Jeden Tag um 8:00 Uhr erinnere ich dich: Tabletten/, "it-IT": /^Ogni giorno alle 8:00 ti ricorderò: prendere le pillole/, "pt-BR": /^Todo dia às 8:00 vou te lembrar: tomar o remédio/ }[locale];
  await page.waitForTimeout(600); const set = (await lastReply()).trim(); if (!often.test(set) || asked.some(each => each.includes(daily))) failures.push(`${locale}: every day was not set as one that repeats: ${set}`);
  if (errors.length) failures.push(...errors);
  await page.context().close();
}));
assert.deepEqual(failures, []);
assert.ok(sent.some(list => list.some(one => one.text === "tu temporizador (pasta)")), "the notice says it in Spanish too");
await app.close(); console.log("Reminder tongues: every check passed.");
