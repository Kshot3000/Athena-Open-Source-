// REMIND-OFFER-1: a reminder offered after "I need to water the plants every Sunday", and repeating times in the owner's language.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { remindOffer, takesOffer } from "../ui/remind-offer.mjs";
import { whenShort } from "../ui/routine-words.mjs";
import { parseRoutineCommand } from "../ui/routines.mjs";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { makeTranslator } from "../ui/language.mjs";

const NOW = new Date(2026, 11, 23, 11, 30); // a Wednesday

test("something to do with a day or a time in it gets an offer", () => {
  for (const [said, order] of Object.entries({
    "I need to water the plants every Sunday.": "remind me to water the plants every Sunday", "I have to take my pills every day at 8": "remind me to take my pills every day at 8", "i should call my mom every week": "remind me to call my mom every week",
    "I’ve got to pick up Mia at 3:30": "remind me to pick up Mia at 3:30", "ugh, I really need to call the bank tomorrow at 3": "remind me to call the bank tomorrow at 3", "Tomorrow I have to return the library books": "remind me to return the library books tomorrow",
    "I need to leave by 4": "remind me to leave by 4", "my rent is due on the 1st of every month": "remind me on the 1st of every month about my rent", "My car payment is due Friday": "remind me Friday about my car payment",
  })) assert.equal(remindOffer(said, NOW), order, said);
});

test("a talk, a plain fact and a hard day get none", () => {
  for (const said of ["I need to talk", "I need to call the bank", "I have to work every Saturday", "I have to go to work tomorrow", "I need to pee every hour", "I need to sleep by 10", "I need help every day", "I need to be better every day", "should I call the bank tomorrow?", "I need to call the bank tomorrow but I'm scared",
    "I need to go to a funeral on friday", "I have to put my dog down tomorrow", "I have to say goodbye tomorrow", "my baby is due on friday", "I should have called her yesterday", "you need to call me tomorrow", "I need to know what day it is friday", "I need to lose 10 pounds by june", "I water the plants every sunday", "remind me to water the plants every sunday", ""]) assert.equal(remindOffer(said, NOW), null, said);
  for (const said of ["remind me", "Yes, please remind me", "ok remind me about that", "could you remind me?"]) assert.equal(takesOffer(said), true, said);
  for (const said of ["remind me later", "remind me to call", "yes", "reminds me of home"]) assert.equal(takesOffer(said), false, said);
  // Only under her model's answer to that very sentence.
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"); assert.match(app, /m===thread\.messages\.at\(-1\)&&m\.role==="assistant"&&m\.mode==="athena"&&!m\.source&&asked\?\.role==="user"/);
});

test("“finish the report by Friday” keeps its Friday", () => {
  const got = parseReminderCommand("remind me to finish the report by friday", NOW); assert.equal(got.text, "finish the report by friday"); assert.equal(new Date(got.due).getDate(), 25);
});

test("the times of a repeating reminder are in the owner's language", async () => {
  const locale = { de: "de", es: "es", fr: "fr", it: "it", pt: "pt-BR" }, said = {};
  for (const code of Object.keys(locale)) { const words = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); said[code] = order => whenShort({ ...parseRoutineCommand(`remind me ${order} to stretch`, NOW), made: NOW.toISOString() }, text => { const got = words(text); assert.ok(got, `${code}: ${text}`); return got; }, code, locale[code]); }
  assert.equal(said.de("every monday and thursday at 6pm"), "Jede Woche: Montag und Donnerstag, 18:00"); assert.equal(said.de("on the 1st and 15th of every month at 10"), "Jeden Monat: am 1. und am 15., 10:00"); assert.equal(said.fr("on the first friday of every month at 6pm"), "Tous les mois: 1er vendredi, 18:00");
  assert.equal(said.it("on the last sunday of every month at 10"), "Ogni mese: ultima domenica, 10:00"); assert.equal(said.pt("on the first friday of every month at 6pm"), "Todo mês: 1ª sexta-feira, 18:00"); assert.equal(said.es("every other thursday at 6pm"), "Cada 2 semanas: jueves, 18:00");
  // Whatever repeats has its words in each of the five.
  for (const code of Object.keys(locale)) for (const order of ["every day at 8", "every weekday at 7:30", "every day except sunday at 9", "on the last day of every month", "every 3 months on the 5th", "every year on march 3", "every 2 years on march 3", "every 3 days at 9", "every 2 hours from 9 to 5", "every hour", "every 30 minutes until 5", "every day at 8 until january 11"]) assert.doesNotMatch(said[code](order), /undefined|\{\}|\bevery\b|\bday\b/i, `${code} ${order}`);
});
