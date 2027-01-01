// SAY-ABROAD-1: the everyday tools asked, answered and asked on in five more languages.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { answerAbroad } from "../ui/answer-abroad.mjs";
import { parseChangeAsk } from "../ui/calendar-change.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { reminderInTongue } from "../ui/reminder-tongues.mjs";
import { goesOn, inEnglish } from "../ui/say-abroad.mjs";

const CODES = ["es", "fr", "de", "it", "pt"], now = new Date(2026, 11, 31, 10, 5);

test("everyday sentences in five languages are read as the English ask", () => {
  let want = "", asked = 0;
  for (const line of readFileSync(new URL("everyday/abroad.txt", import.meta.url), "utf8").split("\n")) {
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("=")) { want = line.slice(1).trim(); continue; }
    const shape = new RegExp(`^${want.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\b[ABCXY]\b/g, "[^,]+")}$`);
    assert.match(inEnglish(line.slice(3), line.slice(0, 2)), shape, line); asked++;
  }
  assert.ok(asked > 200);
});

test("the next sentence goes on with the same tool", () => {
  for (const [code, said, source, english] of [
    ["de", "und Zucker", "list", "and Zucker"], ["es", "y azúcar", "list", "and azúcar"], ["fr", "et du sucre", "list", "and sucre"], ["it", "togli il caffè", "list", "take caffè off the list"], ["pt", "tira o café", "list", "take café off the list"],
    ["de", "und 20 Prozent?", "exact", "and 20%"], ["es", "¿y el 20 %?", "exact", "and 20%"], ["de", "und 20 Meilen?", "exact", "and 20 miles"], ["it", "e a Roma?", "exact", "and in Rome"], ["fr", "et vendredi ?", "calendar", "and friday"],
    ["de", "lieber um 18 Uhr", "reminder", "make it 18:00"], ["it", "spostalo alle 11", "calendar", "make it 11:00"], ["pt", "melhor às 18h", "reminder", "make it 18:00"], ["fr", "annule la routine", "routine", "cancel the routine"], ["es", "borra la cita", "calendar", "cancel it"],
    ["es", "deshazlo", "track", "undo"], ["fr", "annule", "list", "undo"], ["de", "rückgängig", "track", "undo"], ["de", "und Mama anrufen", "todo", "add Mama anrufen to my to-do list"], ["it", "togli chiamare Anna", "todo", "take chiamare Anna off my to-do list"], ["es", "¿y qué hora es?", undefined, "what time is it"], ["it", "annulla", "list", "undo"], ["pt", "desfaz", "list", "undo"],
  ]) assert.equal(goesOn(said, code, source), english, `${code} ${said}`);
  // Thanks, a question back and a chat with her model stay what they are.
  for (const [code, said, source] of [["de", "danke", "list"], ["de", "und warum?", "list"], ["es", "gracias", "list"], ["fr", "et toi ?", ""], ["de", "und Zucker", undefined], ["pt", "obrigado", "calendar"]]) assert.equal(goesOn(said, code, source), "", said);
});

test("her answers are whole sentences there, with days, clocks and sums written the local way", () => {
  for (const [english, es, fr, de, it, pt] of [
    ["15% of 80 is 12.", "El 15% de 80 es 12.", "15 % de 80 font 12.", "15 % von 80 sind 12.", "Il 15% di 80 fa 12.", "15% de 80 é 12."],
    ["It is 1:06 AM on Friday in Tokyo.", "En Tokio es la 1:06 del viernes.", "Il est 1 h 06 à Tokyo, vendredi.", "In Tokio ist es 1:06 Uhr, Freitag.", "A Tokyo è l’1:06 di venerdì.", "Em Tóquio é 1:06, sexta-feira."],
    ["I put Milch, Brot, and Eier on your shopping list.", "He añadido Milch, Brot y Eier a tu lista de la compra.", "J’ai ajouté à votre liste de courses : Milch, Brot et Eier.", "Ich habe Milch, Brot und Eier auf deine Einkaufsliste gesetzt.", "Ho aggiunto Milch, Brot e Eier alla tua lista della spesa.", "Adicionei Milch, Brot e Eier à sua lista de compras."],
    ["Tomorrow in Rome, Italy: cloudy, high 13°, low -1°, 5% chance of rain or snow.", "Mañana en Roma, Italia: nublado, máxima 13°, mínima -1°, 5 % de probabilidad de lluvia o nieve.", "Demain à Rome, Italie : nuageux, max. 13°, min. -1°, 5 % de risque de pluie ou de neige.", "Morgen in Rom, Italien: bewölkt, Höchstwert 13°, Tiefstwert -1°, 5 % Wahrscheinlichkeit für Regen oder Schnee.", "Domani a Roma, Italia: nuvoloso, massima 13°, minima -1°, 5% di probabilità di pioggia o neve.", "Amanhã em Roma, Itália: nublado, máxima 13°, mínima -1°, 5% de chance de chuva ou neve."],
    ["It is on your calendar: Zahnarzt, tomorrow from 10 am to 11 am.", "Está en tu calendario: Zahnarzt, mañana de 10:00 a 11:00.", "C’est dans votre agenda : Zahnarzt, demain de 10 h à 11 h.", "Steht in deinem Kalender: Zahnarzt, morgen von 10:00 bis 11:00 Uhr.", "È nel tuo calendario: Zahnarzt, domani dalle 10:00 alle 11:00.", "Está no seu calendário: Zahnarzt, amanhã das 10:00 às 11:00."],
  ]) for (const [i, want] of [es, fr, de, it, pt].entries()) assert.equal(answerAbroad(english, CODES[i]).replaceAll("\u00a0", " "), want);
  // The owner's own words are not hers to turn, and a sentence nobody wrote a form for is left to the packs.
  assert.equal(answerAbroad("Your shopping list has 2 things:\n\n- 2 pounds of ground beef\n- Salt", "de", text => text === "Salt" ? "Salz" : null), "Deine Einkaufsliste hat 2 Einträge:\n\n- 2 pounds of ground beef\n- Salt");
  assert.equal(answerAbroad("The moon is made of rock.", "de"), null);
  assert.equal(answerAbroad("It is **10:06 AM**.", "de"), "Es ist **10:06 Uhr**.");
});

test("every gap of a form is filled, and no form is left half English", () => {
  const source = readFileSync(new URL("../ui/answer-abroad.mjs", import.meta.url), "utf8"), rules = source.slice(source.indexOf("const RULES = ["), source.indexOf("SLOT.o ="));
  const found = [...rules.matchAll(/\["((?:[^"\\]|\\.)+)", "((?:[^"\\]|\\.)+)"\]/g)]; assert.ok(found.length > 70);
  for (const [, english, texts] of found) {
    const gaps = (english.match(/\{\w\}/g) ?? []).length, five = texts.split("|"); assert.equal(five.length, 5, english);
    for (const text of five) { const used = new Set([...text.matchAll(/\{(\d)[+^]?\}/g)].map(m => Number(m[1]))); for (const n of used) assert.ok(n <= gaps, `${english}: ${text}`); if (!/^Nothing is written/.test(english)) assert.equal(used.size, gaps, `${english}: ${text}`); }
  }
});

test("what she says she can do is really read in that language", () => {
  for (const code of CODES) {
    const text = answerAbroad("Quite a lot, and it stays on this device…", code), said = [...text.matchAll(/[“„«]\s?(.+?)\s?[”“»](?=$|,|\n)/gm)].map(m => m[1]); assert.ok(said.length >= 8, code);
    // The first is for her model and the last opens a page by its name (language.mjs).
    for (const ask of said.slice(1, -1)) assert.ok(inEnglish(ask, code) || reminderInTongue(ask, now, code), `${code}: ${ask}`);
  }
});

test("found on the way in English", () => {
  const events = [{ id: "a", title: "Dentist", source: "own", start: new Date(2027, 0, 10, 10), end: new Date(2027, 0, 10, 11) }];
  assert.equal(parseChangeAsk("put dentist on friday at 10 on the calendar", now, events), null);
  assert.equal(parseChangeAsk("put the dentist on friday at 10", now, events)?.do, "move");
  assert.equal(parseQuickRequest("how many centimeters are in 5 feet", now, "", []).answer, "5 feet is 152.4 centimeters.");
  assert.match(parseQuickRequest("what are 10 miles in kilometers", now, "", [])?.answer ?? "", /^10 miles is about 16\.09 kilometers/);
});
