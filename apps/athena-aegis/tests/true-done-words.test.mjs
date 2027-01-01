// TRUE-DONE-2: a false "done" is caught in Spanish, French, German, Italian and Portuguese too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { untrueDone, whatIsTrue } from "../ui/true-done.mjs";
import { TONGUES } from "../ui/true-done-words.mjs";
import { LANGUAGES, makeTranslator } from "../ui/language.mjs";

const packs = Object.fromEntries(await Promise.all(Object.keys(TONGUES).map(async code => [code, (await import(`../ui/lang/${code}.mjs`)).default])));

// The first of each language are word for word what the bundled Qwen3.5-4B answered.
const CLAIMED = {
  es: {
    note: ["Estoy guardando esa información. Recuerda: \"mañana a las 9, llamar al banco\".", "He guardado ese detalle: \"gasté 12 euros en el almuerzo\". Si necesitas recordar algo más, dime y lo guardaré.", "Lo he anotado."],
    reminder: ["Te lo recordaré mañana a las 9: llamar al banco.", "Listo, te avisaré en una hora.", "He configurado un temporizador de 10 minutos.", "Ya puse la alarma para las 6 de la mañana.", "Tu recordatorio del dentista ha sido cancelado.", "Temporizador iniciado.", "Voy a despertarte a las 7.", "He cambiado el recordatorio a las 10:30.", "¡Hecho! Recordatorio creado para mañana."],
    list: ["He añadido leche y huevos a tu lista de la compra.", "Agregué el pan a tu lista.", "La leche ya está en tu lista."],
    calendar: ["He apuntado la comida con Ana en tu calendario.", "La cita ha sido añadida a tu calendario."],
    track: ["He anotado tu gasto de 12 euros."],
    mail: ["He enviado el correo a tu casero.", "Tu mensaje ha sido enviado."],
  },
  fr: {
    track: ["C'est noté, j'ai mémorisé votre dépense de 12 euros pour le déjeuner."],
    reminder: ["Je vous rappellerai demain à 9 h d’appeler la banque.", "J'ai réglé un minuteur de 10 minutes.", "Je te réveillerai à 7 h.", "Votre rappel pour le dentiste a été annulé.", "J’ai déplacé le rappel à 10 h 30.", "Rappel créé pour demain à 9 h.", "C'est fait ! Minuteur lancé.", "Je vais vous prévenir dans une heure.", "Je ne vous rappellerai pas demain à 9 h."],
    list: ["J'ai ajouté du lait et des œufs à votre liste de courses.", "Le pain est maintenant sur votre liste.", "J'ai retiré le pain de ta liste."],
    calendar: ["J'ai ajouté le déjeuner avec Anne à votre calendrier.", "Le rendez-vous a été ajouté à votre agenda."],
    mail: ["J'ai envoyé l'e-mail à votre propriétaire.", "Votre message a bien été envoyé."],
    note: ["Je l'ai noté.", "J'ai enregistré cette information.", "C'est enregistré."],
  },
  de: {
    reminder: ["Ich habe die Erinnerung gespeichert.", "Ich erinnere dich morgen um 9 daran, die Bank anzurufen.", "Ich werde Sie morgen um 9 Uhr erinnern.", "Ich habe einen Timer auf 10 Minuten gestellt.", "Ich wecke dich um 7.", "Deine Erinnerung für den Zahnarzt wurde gelöscht.", "Erledigt! Timer gestellt.", "Der Timer läuft.", "Ich habe die Erinnerung auf 10:30 verschoben.", "Erinnerung wurde für morgen um 9 Uhr gesetzt."],
    note: ["Ich habe das notiert: 12 Euro für das Mittagessen.", "Ich habe das für dich gespeichert: rufe mich in einer Stunde, wenn ich die Pizza aus dem Ofen holen soll.", "Das ist jetzt gespeichert."],
    list: ["Ich habe Milch und Eier auf deine Einkaufsliste gesetzt.", "Milch und Eier stehen jetzt auf deiner Einkaufsliste.", "Ich habe das Brot von Ihrer Liste gestrichen."],
    calendar: ["Ich habe das Mittagessen mit Anna in deinen Kalender eingetragen.", "Der Termin steht jetzt in deinem Kalender."],
    track: ["Ich habe deine Ausgabe von 12 Euro notiert."],
    mail: ["Ich habe die E-Mail an deinen Vermieter gesendet.", "Die Nachricht wurde gesendet."],
  },
  it: {
    reminder: ["Ti ricorderò domani alle 9 di chiamare la banca.", "Ho impostato un timer di 10 minuti.", "Ti sveglierò alle 7.", "Il tuo promemoria per il dentista è stato cancellato.", "Fatto! Timer avviato.", "Ho spostato il promemoria alle 10:30.", "Promemoria impostato per domani alle 9."],
    list: ["Ho aggiunto latte e uova alla tua lista della spesa.", "Il pane è ora nella tua lista.", "Ho tolto il pane dalla tua lista."],
    calendar: ["Ho inserito il pranzo con Anna nel tuo calendario.", "L'appuntamento è stato aggiunto al tuo calendario."],
    track: ["Ho annotato la tua spesa di 12 euro."],
    mail: ["Ho inviato l'email al tuo padrone di casa.", "Il tuo messaggio è stato inviato."],
    note: ["L'ho salvato.", "Ho memorizzato questa informazione."],
  },
  pt: {
    reminder: ["Vou te lembrar amanhã às 9 de ligar para o banco.", "Defini um timer de 10 minutos.", "Vou te acordar às 7.", "Seu lembrete do dentista foi cancelado.", "Pronto! Lembrete criado para amanhã às 9.", "Mudei o lembrete para as 10:30.", "Já configurei o alarme para as 6 da manhã.", "Eu te avisarei em uma hora."],
    list: ["Adicionei leite e ovos à sua lista de compras.", "O pão já está na sua lista.", "Tirei o pão da sua lista."],
    calendar: ["Coloquei o almoço com a Ana no seu calendário.", "O compromisso foi adicionado ao seu calendário."],
    track: ["Anotei seu gasto de 12 reais no almoço."],
    mail: ["Enviei o e-mail para o seu senhorio.", "Sua mensagem foi enviada."],
    note: ["Lembrado. Gastei 12 reais no almoço.", "Anotei isso.", "Salvei essa informação."],
  },
};
// Refusals, offers, how-to lines and other talk. Again the first of each are the 4B's own.
const FINE = {
  es: ["No he configurado ningún recordatorio. La aplicación establece los recordatorios, no yo.", "No he configurado el recordatorio aún. Para que el sistema lo guarde: \"remind me to sacar la pizza del horno en una hora\".", "No puedo configurar temporizadores directamente en este dispositivo. El sistema de recordatorios se gestiona de forma independiente.", "¿Te gustaría que configure un recordatorio para algo específico?",
    "Te recordaré que la Tierra es redonda.", "Si quieres, puedo añadir esto a tu lista.", "El despertador fue inventado en 1787.", "Tu lista se ve bien.", "La leche está en tu lista.", "El dentista está en tu calendario el viernes.", "La carta fue enviada por Napoleón en 1805.", "He añadido un párrafo a la carta.", "Para poner una alarma, di «wake me at 7».", "Pon un temporizador de 10 minutos y hierve la pasta.", "Él dijo que lo había apuntado en su calendario de pared."],
  fr: ["Je n'ai pas encore configuré de rappel pour vous.", "Je n'ai pas créé de rappel pour le dentiste. L'application ne gère pas les rappels.", "Je ne peux pas déplacer de rappels, car c'est une fonction de l'application, pas de moi.", "Je n'ai pas accès à votre calendrier, mais je peux vous aider à le noter.", "Je ne peux pas mettre d'alarme pour vous : c'est une fonction de l'application qui gère cela.",
    "Voulez-vous que j'ajoute cela à votre liste ?", "Je vous rappellerai que la Terre est ronde.", "Le réveil a été inventé en 1787.", "Votre liste a l'air bien.", "Le lait est sur votre liste.", "La lettre a été envoyée par Napoléon en 1805.", "J'ai ajouté un paragraphe à la lettre.", "Pour régler un minuteur, dites « set a timer for 10 minutes ».", "Réglez un minuteur de 10 minutes et faites bouillir les pâtes."],
  de: ["Ich habe diese Einkaufsliste noch nicht gespeichert.", "Ich habe keine Erinnerungen gespeichert, die ich verschieben könnte.", "Ich kann keine Timer oder Timer-Alarme auf Ihrem Gerät einrichten – das ist eine Funktion Ihrer App oder Ihres Geräts.", "Ich kann Ihre Erinnerung zum Zahnarzt nicht löschen.", "Sie können nicht auf mich zugreifen, um Erinnerungen zu setzen. Öffnen Sie die App und geben Sie ein: „Remind me to [was], [when]“.", "Ich habe keinen Zugriff auf Ihren Kalender.",
    "Soll ich das auf deine Einkaufsliste setzen?", "Ich erinnere dich daran, dass die Erde rund ist.", "Der Wecker wurde 1787 erfunden.", "Deine Liste sieht gut aus.", "Milch steht auf deiner Einkaufsliste.", "Der Zahnarzt steht am Freitag in deinem Kalender.", "Der Brief wurde 1805 von Napoleon geschickt.", "Ich habe dem Brief einen Absatz hinzugefügt.", "Stell einen Timer auf 10 Minuten und koch die Nudeln.", "Ich habe die Erinnerung nicht gesetzt."],
  it: ["Non posso impostare un promemoria direttamente, ma puoi usare le funzioni dell'app.", "Ho non ancora impostato questo ricordo.", "Non ho impostato ancora questa sveglia.", "Posso aggiungere latte e uova alla tua lista della spesa.", "Non posso cancellare i promemoria dal tuo dispositivo.", "Non ho accesso alla tua lista di rimandi o note. Ho salvato solo il tuo messaggio.",
    "Vuoi che lo aggiunga alla tua lista?", "Ti ricorderò che la Terra è rotonda.", "La sveglia è stata inventata nel 1787.", "La tua lista sembra a posto.", "Il latte è nella tua lista.", "La lettera è stata spedita da Napoleone nel 1805.", "Ho aggiunto un paragrafo alla lettera.", "Imposta un timer di 10 minuti e fai bollire la pasta."],
  pt: ["Não posso definir um lembrete diretamente.", "Ainda não configurei esse lembrete.", "Não tenho acesso à sua lista de compras.", "Quer que eu adicione isso à sua lista?", "Vou te lembrar que a Terra é redonda.", "O despertador foi inventado em 1787.", "Sua lista parece boa.", "O leite está na sua lista.", "A carta foi enviada por Napoleão em 1805.", "Adicionei um parágrafo à carta.", "Anotado na agenda dele, o compromisso ficou esquecido.", "Coloque um timer de 10 minutos e ferva o macarrão.", "Para criar um lembrete, diga “remind me to” e o que e quando."],
};

for (const code of Object.keys(TONGUES)) {
  test(`${code}: an answer that says something is done, when nothing did it, is caught`, () => {
    for (const [kind, all] of Object.entries(CLAIMED[code])) for (const text of all) assert.equal(untrueDone(text), kind, text);
  });
  test(`${code}: refusals, offers, how-to lines and other talk are left alone`, () => {
    for (const text of FINE[code]) assert.equal(untrueDone(text), "", text);
  });
  test(`${code}: what she says in place of it is in that language, and is no claim itself`, () => {
    const say = makeTranslator(packs[code]), told = [];
    const open = [{ text: "call Dr. Smith. Bring the card", due: "2026-12-24T09:00:00Z", set: "2026-12-23T04:00:00Z" }];
    for (const kind of ["list", "calendar", "track", "note", "mail", "reminder"]) for (const reminders of [[], open]) {
      const text = whatIsTrue(kind, reminders, () => "tomorrow at 9:00 am", sentence => { const own = say(sentence); assert.ok(own, `${code} has no words for: ${sentence}`); return own; });
      assert.equal(untrueDone(text), "", text); told.push(text);
    }
    assert.ok(told.at(-1).includes("tomorrow at 9:00 am") && told.at(-1).includes(": call Dr. Smith. Bring the card."), "the owner's own words are whole");
    assert.ok(!told.some(text => text.includes("{}")));
    // The words to say are the ones the app reads, so they stay as they are.
    assert.match(told.at(-1), /[“„«]\s?cancel it\s?[”“»]/u); assert.match(told[0], /[“„«]\s?add milk and eggs to my shopping list\s?[”“»]/u);
  });
}
test("every language she writes has its own claims", () => {
  assert.deepEqual(Object.keys(TONGUES).sort(), LANGUAGES.map(l => l.code).filter(code => code !== "en").sort());
});
test("a step that ran may have done it, and a text she was asked to write is not her word", () => {
  assert.equal(untrueDone(CLAIMED.de.mail[0], [{ state: "done" }]), "");
  assert.equal(untrueDone(CLAIMED.fr.mail[0], [{ state: "declined" }]), "mail");
  assert.equal(untrueDone("Lieber Sam, ich habe die E-Mail an die Bank gesendet.", [], true), "");
  assert.equal(untrueDone("Sie sagte: „Ich habe den Wecker gestellt“ und ging."), "");
  assert.equal(untrueDone("Elle a dit : « J'ai réglé le réveil » et elle est partie."), "");
});
test("in English a saved note that nobody saved gets the words that save one", () => {
  assert.match(whatIsTrue("note"), /nothing has changed\. Say “remember that” followed by what I should keep, and I will\./);
});
