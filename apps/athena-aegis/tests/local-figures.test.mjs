import test from "node:test";
import assert from "node:assert/strict";
import { dayWords, figureWords } from "../ui/due-words.mjs";
import { answerAbroad } from "../ui/answer-abroad.mjs";
import { inEnglish, plainOrder } from "../ui/say-abroad.mjs";
import { reminderInTongue } from "../ui/reminder-tongues.mjs";

test("DATES-1: a day or a clock on a page is written the way of the chosen language", () => {
  for (const [said, fr, de, es] of [
    ["5 pm", "17 h", "17:00", "17:00"], ["12 am", "0 h", "0:00", "0:00"], ["10:36 PM", "22 h 36", "22:36", "22:36"], ["noon to 1 pm", "12 h – 13 h", "12:00 – 13:00", "12:00 – 13:00"],
    ["3 to 4:30 pm", "15 h – 16 h 30", "15:00 – 16:30", "15:00 – 16:30"], ["Tomorrow, 3 pm to 4 pm", "Demain, 15 h – 16 h", "Morgen, 15:00 – 16:00", "Mañana, 15:00 – 16:00"],
    ["On Friday, January 8, all day", "Vendredi 8 janvier, toute la journée", "Freitag 8. Januar, ganztägig", "Viernes 8 de enero, todo el día"], ["on Friday", "vendredi", "Freitag", "viernes"],
    ["Jan 1, 2027", "1er janv. 2027", "1. Jan. 2027", "1 ene 2027"], ["Fri, Jan 1, 5:30 PM", "Ven. 1er janv., 17 h 30", "Fr 1. Jan., 17:30", "Vie 1 ene, 17:30"],
  ]) assert.deepEqual([dayWords(said, "fr"), dayWords(said, "de"), dayWords(said, "es")], [fr, de, es], said);
  // The star, a name, a count: no day.
  for (const said of ["Sun", "May", "May 5 people", "3 to 4", "Monday", "April Smith", "24 pm", "Call Ana at 5 pm", "5"]) assert.equal(dayWords(said, "fr"), null, said);
  assert.equal(dayWords("5 pm", "en"), null);
});

test("FIGURES-1: 12,742 is not twelve and a bit", () => {
  const plain = text => text?.replace(/[\u00a0\u202f]/g, " ") ?? null;
  for (const [said, fr, de] of [["12,742 km", "12 742 km", "12.742 km"], ["1,234,567", "1 234 567", "1.234.567"], ["4.5 GB", "4,5 GB", "4,5 GB"], ["-3.5 °C", "-3,5 °C", "-3,5 °C"], ["1,234.50", "1 234,50", "1.234,50"]]) assert.deepEqual([plain(figureWords(said, "fr")), figureWords(said, "de")], [fr, de], said);
  for (const said of ["0.1.8", "12.742", "0,125", "1999", "192.168.1.20", "1,23"]) assert.equal(figureWords(said, "de"), null, said);
});

test("SAY-WHOLE-1: an everyday answer is in the chosen language to its last word", () => {
  for (const said of [
    "I hold 1 note, kept on this device:\n- Xxx", "I hold 3 notes, kept on this device:\n- Xxx", "I hold nothing yet. Say “remember that” followed by what I should keep, and it stays on this device.",
    "Next: Xxx, tomorrow from 10 am to 11 am.", "Next: Xxx, Friday, January 15 from 10 am to 11 am.", "Next: Xxx, tomorrow, all day.", "You have one thing this week:\n- Tomorrow, 10 am to 11 am: Xxx",
    "Stopped at 0 seconds.", "Stopped at 1 minute and 5 seconds.", "You rolled 6 and 4. That is 10 in all.", "€12 this month: Xxx, today.", "€17 this month.\n\n- Today: €5 for Xxx", "Written down: €5 for Xxx. That makes €17 today.",
    "Your shopping list is empty. Say “add milk and eggs to my shopping list”.", "Your to-do list is empty. Say “add call Sam to my to-do list”.",
  ]) for (const code of ["es", "fr", "de", "it", "pt"]) {
    const answer = answerAbroad(said, code); assert.ok(answer, `${code}: ${said}`);
    assert.doesNotMatch(answer, /\b(?:I|hold|kept|next|tomorrow|today|month|week|from|to|all|day|seconds?|rolled|makes|list|empty|for|January|am|Say)\b/, `${code}: ${said}`);
  }
  assert.equal(answerAbroad("Next: Dentiste, Friday, January 1 from 10 am to 11 am.", "fr").replace(/[\u00a0\u202f]/g, " "), "Ensuite : Dentiste, vendredi 1er janvier, de 10 h à 11 h.");
});

test("What is to be kept is a note, and a German one is a plain sentence", () => {
  const now = new Date(2027, 0, 1, 15);
  assert.equal(reminderInTongue("lembre que minha chave está embaixo do vaso", now, "pt"), null);
  assert.equal(inEnglish("lembre que minha chave está embaixo do vaso", "pt"), "remember that minha chave está embaixo do vaso");
  assert.ok(reminderInTongue("lembre que amanhã às 10h tenho dentista", now, "pt")); assert.ok(reminderInTongue("me lembre de ligar", now, "pt"));
  assert.equal(inEnglish("merk dir, dass mein Schlüssel unter dem Topf liegt", "de"), "remember that mein Schlüssel liegt unter dem Topf");
  for (const [said, kept] of [["ich Kaffee mag", "ich mag Kaffee"], ["ich den Schlüssel verloren habe", "ich habe den Schlüssel verloren"], ["Anna keine Nüsse isst", "Anna isst keine Nüsse"], ["mein neues Auto rot ist", "mein neues Auto ist rot"]]) assert.equal(plainOrder(said), kept);
  // Not sure which word is whose: as it was said.
  for (const said of ["Anna Müller keine Nüsse isst", "der Laden um 9 aufmacht", "die Schule meiner Tochter um 8 beginnt", "Sam und Anna heiraten", "es regnet"]) assert.equal(plainOrder(said), said);
  assert.equal(inEnglish("würfle zwei Würfel", "de"), "roll 2 dice");
});
