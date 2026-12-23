// REMIND-TONGUES-1: reminders, timers and alarms asked for in five more languages.
import test from "node:test";
import assert from "node:assert/strict";
import { dueLabel, kindReply, listReply, parseReminderCommand, planCancel, planReminder } from "../ui/athena-reminders.mjs";
import { dueWords, reminderWords } from "../ui/due-words.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { openReminder } from "../ui/remind-ask.mjs";
import { answerInTongue, fold, reminderInTongue, undoInTongue } from "../ui/reminder-tongues.mjs";
import { completeOpen, openQuestion } from "../ui/timer-ask.mjs";

// A Wednesday, half past eleven in the morning.
const now = new Date(2026, 11, 23, 11, 30), CODES = ["es", "fr", "de", "it", "pt"];
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const packs = {};
for (const code of CODES) packs[code] = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default, words => dueWords(words, code) ?? (/^your .{1,60} timer$/i.test(words) ? packs[code](words) : null));

const SET = {
  es: [["Recuérdame mañana a las 9 llamar al banco", at(24, 9), "llamar al banco"], ["recuerdame llamar a mamá a las 5", at(23, 17), "llamar a mamá"], ["Recuérdame en 20 minutos sacar la pizza", at(23, 11, 50), "sacar la pizza"],
    ["recuérdame que tengo dentista el viernes a las 14:30", at(25, 14, 30), "tengo dentista"], ["recuérdame mañana llamar al banco a las nueve y cuarto de la noche", at(24, 21, 15), "llamar al banco"], ["recuérdame a las 17h llamar a Ana, por favor", at(23, 17), "llamar a Ana"], ["¿Puedes recordarme comprar leche esta tarde?", at(23, 14), "comprar leche"],
    ["pon un recordatorio para mañana a las 9: dentista", at(24, 9), "dentista"], ["recuérdame que la reunión es a las 3", at(23, 15), "la reunión es a las 3"], ["recuerdame pasado manana por la manana ir al medico", at(25, 9), "ir al medico"], ["recuérdame a las 9 menos cuarto salir", at(23, 20, 45), "salir"],
    ["pon un temporizador de una hora y media para la carne", at(23, 13), "your carne timer"], ["avísame en 10 minutos", at(23, 11, 40), "your timer"], ["pon una alarma para las 6 y media de la mañana", at(24, 6, 30), "your alarm"], ["despiértame mañana a las 7", at(24, 7), "wake up"]],
  fr: [["Rappelle-moi demain à 9h d'appeler la banque", at(24, 9), "appeler la banque"], ["rappelle-moi d’appeler maman à 17h30", at(23, 17, 30), "appeler maman"], ["rappelle moi dans une demi-heure de bouger la voiture", at(23, 12), "bouger la voiture"], ["rappelle-moi dans 1h30 de sortir le gâteau", at(23, 13), "sortir le gâteau"], ["peux-tu me rappeler d'acheter du pain demain matin ?", at(24, 9), "acheter du pain"],
    ["crée un rappel pour demain à 9h : dentiste", at(24, 9), "dentiste"], ["rappelle-moi que la réunion est à 15h", at(23, 15), "la réunion est à 15h"], ["lance un minuteur de 5 minutes pour les pâtes", at(23, 11, 35), "your pâtes timer"], ["réveille-moi à 7 h demain", at(24, 7), "wake up"], ["mets une alarme à 7h", at(24, 7), "your alarm"]],
  de: [["Erinnere mich morgen um 9 daran, die Bank anzurufen", at(24, 9), "die Bank anzurufen"], ["erinnere mich daran, die Bank morgen um 9 anzurufen", at(24, 9), "die Bank anzurufen"], ["erinnere mich um 17 Uhr an Wäsche und Post", at(23, 17), "Wäsche und Post"], ["erinnere mich um halb sechs an den Termin", at(23, 17, 30), "den Termin"],
    ["kannst du mich um 5 an die Wäsche erinnern?", at(23, 17), "die Wäsche"], ["erinnere mich, dass die Besprechung um 15 Uhr ist", at(23, 15), "die Besprechung um 15 Uhr ist"], ["erinnere mich am 28. Dezember um 10 Uhr an die Miete", at(28, 10), "die Miete"], ["erinnere mich in anderthalb Stunden an den Kuchen", at(23, 13), "den Kuchen"],
    ["erinnere mich übermorgen früh an den Zahnarzt", at(25, 9), "den Zahnarzt"], ["sag mir in 10 Minuten Bescheid", at(23, 11, 40), "your timer"], ["Timer für 10 Minuten bitte", at(23, 11, 40), "your timer"], ["Stell einen Timer auf 10 Minuten", at(23, 11, 40), "your timer"], ["stell einen 10-Minuten-Timer", at(23, 11, 40), "your timer"], ["stell mir den Wecker auf halb sieben", at(24, 6, 30), "your alarm"], ["kannst du mich morgen um 7 wecken?", at(24, 7), "wake up"]],
  it: [["Ricordami domani alle 9 di chiamare la banca", at(24, 9), "chiamare la banca"], ["ricordami tra mezz'ora di spostare la macchina", at(23, 12), "spostare la macchina"], ["ricordami all'una di mangiare", at(23, 13), "mangiare"], ["ricordami che la riunione è alle 15", at(23, 15), "la riunione è alle 15"],
    ["crea un promemoria per le 5: dentista", at(23, 17), "dentista"], ["metti un timer da 5 minuti per la pasta", at(23, 11, 35), "your pasta timer"], ["metti la sveglia alle 7", at(24, 7), "your alarm"], ["svegliami domani alle 6 e mezza", at(24, 6, 30), "wake up"]],
  pt: [["Me lembre amanhã às 9 de ligar para o banco", at(24, 9), "ligar para o banco"], ["me lembre na sexta às 14:30 que tenho dentista", at(25, 14, 30), "tenho dentista"], ["me lembre às 8 da noite de regar as plantas", at(23, 20), "regar as plantas"], ["me lembre quinze para as cinco de sair", at(23, 16, 45), "sair"],
    ["me lembre que a reunião é às 15h", at(23, 15), "a reunião é às 15h"], ["coloque um timer de 5 minutos para o macarrão", at(23, 11, 35), "your macarrão timer"], ["coloca um alarme para as 7", at(24, 7), "your alarm"], ["define um alarme para 6:45", at(24, 6, 45), "your alarm"], ["me acorde amanhã às 6 e meia", at(24, 6, 30), "wake up"]],
};
test("a reminder, a timer or an alarm is set at the time that was said, in the owner's own words", () => {
  for (const code of CODES) for (const [said, due, text] of SET[code]) {
    // Also with the menus in English: the sentence says which language it is.
    for (const menus of [code, "en"]) {
      const got = reminderInTongue(said, now, menus);
      assert.equal(got?.command?.action, "set", said); assert.equal(got.code, code, said);
      assert.equal(+got.command.due, due, `${said}: ${got.command.due}`); assert.equal(got.command.text, text, said);
    }
  }
});

test("a sentence about every day, a question or plain talk is not hers to set", () => {
  for (const said of ["recuérdame todos los días a las 8 tomar la pastilla", "recuérdame cada lunes a las 8 sacar la basura", "rappelle-moi tous les jours à 8h de prendre mes cachets", "erinnere mich jeden Tag um 8 an die Tabletten", "erinnere mich montags um 8 an den Müll", "ricordami ogni giorno alle 8 di prendere le pillole", "me lembre todo dia às 8 de tomar o remédio",
    "recuérdame quién escribió Hamlet", "recuérdame el nombre de mi médico", "rappelle-moi pourquoi le ciel est bleu", "rappelle-moi la recette", "erinnere mich, wer Hamlet geschrieben hat", "ricordami la ricetta", "me lembre quem escreveu Hamlet",
    "qué es un temporizador", "pon un cronómetro", "para la música", "mich interessiert das Wetter", "Erinnerungen sind schön", "quanto è alta la torre di Pisa", "la alarma de incendios suena mucho", "me lembro de você",
    "remind me at 5 to call mom", "what is a timer", "alarm systems are expensive", "timer", "", "a".repeat(400)]) assert.equal(reminderInTongue(said, now, "en"), null, said);
});

test("a day that can't be pinned down, or that belongs to the thing, is asked about and never taken as today", () => {
  for (const [code, said] of [["es", "recuérdame llamar a Sam la semana que viene a las 5"], ["es", "recuérdame preparar la reunión de mañana a las 5"], ["fr", "rappelle-moi d'appeler Sam la semaine prochaine à 17h"], ["de", "erinnere mich daran, Sam nächste Woche um 5 anzurufen"], ["it", "ricordami di chiamare Sam la settimana prossima alle 5"], ["pt", "me lembre de ligar para o Sam na semana que vem às 5"]]) {
    const { command } = reminderInTongue(said, now, code);
    assert.equal(command.due, null, said); assert.equal(command.reason, "no_time", said);
  }
});

test("she asks for the missing time or thing in that language, and the answer sets it", () => {
  for (const [code, said, question, answer, due, text] of [
    ["es", "recuérdame comprar leche", "¿Cuándo te lo recuerdo? (comprar leche)", "mañana a las 9", at(24, 9), "comprar leche"],
    ["fr", "rappelle-moi d'acheter du lait", "Quand dois-je vous le rappeler ? (acheter du lait)", "à 17h", at(23, 17), "acheter du lait"],
    ["de", "erinnere mich daran, Milch zu kaufen", "Wann soll ich dich erinnern? (Milch zu kaufen)", "in einer Stunde", at(23, 12, 30), "Milch zu kaufen"],
    ["it", "ricordami di comprare il latte", "Quando devo ricordartelo? (comprare il latte)", "domani mattina", at(24, 9), "comprare il latte"],
    ["pt", "me lembre de comprar leite", "Quando devo lembrar você? (comprar leite)", "às 17h", at(23, 17), "comprar leite"],
    ["es", "recuérdame a las 5", "¿Qué debo recordarte?", "llamar al banco", at(23, 17), "llamar al banco"],
  ]) {
    const { command } = reminderInTongue(said, now, code), open = { ...openReminder(command), own: true, code };
    assert.equal(packs[code](openQuestion(open)), question);
    const order = completeOpen(open, answerInTongue(answer, code) || answer, now), plan = planReminder([], { ...parse(order), own: true }, { now });
    assert.equal(Date.parse(plan.reminder.due), due, order); assert.equal(plan.reminder.text, text);
  }
  for (const [code, words] of [["es", "olvídalo"], ["fr", "laisse tomber"], ["de", "vergiss es"], ["it", "lascia stare"], ["pt", "deixa pra lá"]]) assert.equal(completeOpen({ kind: "reminder", what: "to x" }, answerInTongue(words, code), now), "drop", words);
  assert.equal(answerInTongue("7h", "fr", "alarm"), "at 7:00"); assert.equal(answerInTongue("2h", "fr", "timer"), "120 minutes"); assert.equal(answerInTongue("2 horas", "es", "reminder"), "120 minutes");
  const timer = reminderInTongue("pon un temporizador para la pasta", now, "es").open;
  assert.equal(packs.es(openQuestion(timer)), "¿Cuánto debe durar el temporizador (pasta)?");
  assert.equal(parse(completeOpen(timer, answerInTongue("10 minutos", "es"), now)).text, "your pasta timer");
  assert.equal(+parse(completeOpen(reminderInTongue("stell einen Wecker", now, "de").open, answerInTongue("morgen um 7", "de", "alarm"), now)).due, at(24, 7));
});

test("asked what is set, how long is left, or to cancel, she knows which", () => {
  for (const [code, list, left, one, all] of [
    ["es", "¿Qué recordatorios tengo?", "¿cuánto le queda al temporizador?", "cancela el recordatorio del banco", "cancela todos los recordatorios"], ["fr", "quels sont mes rappels ?", "combien de temps reste-t-il sur le minuteur", "annule le rappel de la banque", "annule tous mes rappels"],
    ["de", "welche Erinnerungen habe ich?", "wie lange läuft der Timer noch?", "lösche die Erinnerung an die Bank", "lösche alle Erinnerungen"], ["it", "quali promemoria ho", "quanto manca al timer", "annulla il promemoria della banca", "annulla tutti i promemoria"], ["pt", "quais são meus lembretes", "quanto falta para o timer", "cancela o lembrete do banco", "cancela todos os lembretes"],
  ]) {
    const read = said => { const { code: _, ...rest } = reminderInTongue(said, now, code).command; return rest; };
    assert.deepEqual(read(list), { action: "list" }, list); assert.deepEqual(read(left), { action: "list", kind: "timer", query: "" }, left);
    assert.deepEqual(read(one), { action: "cancel", query: { es: "banco", fr: "banque", de: "Bank", it: "banca", pt: "banco" }[code], kind: "reminder" }, one); assert.deepEqual(read(all), { action: "cancel_all" }, all);
  }
  assert.equal(undoInTongue("Cancélalo", "es"), "cancel that"); assert.equal(undoInTongue("rückgängig", "de"), "undo"); assert.equal(undoInTongue("cancela la cena", "es"), "");
});

test("her answer is in the language, with its day and its time", () => {
  const LABELS = { es: ["hoy a las 17:00", "mañana a la 1:05", "el viernes 25 de diciembre a las 14:30"], fr: ["aujourd’hui à 17 h", "demain à 1 h 05", "le vendredi 25 décembre à 14 h 30"], de: ["heute um 17:00 Uhr", "morgen um 1:05 Uhr", "am Freitag, 25. Dezember um 14:30 Uhr"], it: ["oggi alle 17:00", "domani all’1:05", "venerdì 25 dicembre alle 14:30"], pt: ["hoje às 17:00", "amanhã à 1:05", "na sexta-feira, 25 de dezembro às 14:30"] };
  for (const code of CODES) {
    assert.deepEqual([at(23, 17), at(24, 1, 5), at(25, 14, 30)].map(due => dueWords(dueLabel(new Date(due), now), code)), LABELS[code]);
    for (const [said, , text] of SET[code]) {
      const plan = planReminder([], reminderInTongue(said, now, code).command, { now });
      assert.ok(plan.ok, said);
      for (const reply of [plan.reply, listReply(plan.reminders, now), planCancel(plan.reminders, "", now, "reminder").reply]) {
        const words = reminderWords(reply, code, line => packs[code](line) ?? line);
        assert.doesNotMatch(words, /\b(?:remind you|I hold|today|tomorrow|December|your|wake up|Cancelled|Reminders appear)\b|\d [ap]m\b/, `${said}: ${words}`);
        if (!/^(?:your|wake)/.test(text)) assert.ok(words.includes(text), `${said}: ${words}`);
      }
    }
    const set = planReminder([], reminderInTongue(SET[code].find(([, , text]) => text === "your alarm")[0], now, code).command, { now });
    assert.doesNotMatch(reminderWords(kindReply(set.reminders, "alarm", "", now).reply, code, line => packs[code](line) ?? line), /alarm is|tomorrow/);
  }
  assert.equal(dueWords("5 minutes", "de"), "5 Minuten"); assert.equal(dueWords("1 hour 1 minute", "fr"), "1 heure et 1 minute"); assert.equal(dueWords("1 hour and 30 minutes", "es"), "1 hora y 30 minutos"); assert.equal(dueWords("1:05 pm", "es"), "las 13:05"); assert.equal(dueWords("tomorrow", "es"), null); assert.equal(dueWords("5 minutes", "en"), null);
  assert.equal(reminderWords("I will remind you today at 5:00 pm: call Sam.", "en", () => "x"), "I will remind you today at 5:00 pm: call Sam.");
});

test("a letter keeps its place without its accent", () => {
  for (const word of ["Mañana, größer", "İstanbul", "d’été", "È già ora 🍕 ok"]) assert.equal(fold(word).length, word.length, word);
});

function parse(order) { return parseReminderCommand(order, now); }
