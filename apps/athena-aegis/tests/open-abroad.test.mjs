import assert from "node:assert/strict";
import test from "node:test";
import { READY_TOOLS } from "../ui/tool-library.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { openAbroad, plainly } from "../ui/open-abroad.mjs";
import { inEnglish } from "../ui/say-abroad.mjs";

const CODES = ["de", "es", "fr", "it", "pt"], packs = {};
for (const code of CODES) {
  const inIt = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default), own = await import(`../ui/findwords/${code}.mjs`);
  packs[code] = { own, names: READY_TOOLS.filter(tool => tool.target).flatMap(tool => [tool.name, tool.also].filter(Boolean).map(name => [inIt(name) ?? name, tool.target])) };
}
const ask = (code, text) => openAbroad(text, code, packs[code].names, packs[code].own);

// What is asked, and the page that opens; null goes on as it was said.
const ASKS = {
  de: {
    "Kannst du mir bitte den Kalender zeigen?": "nav-calendar",
    "Öffne die Einstellungen": "settings",
    "mach mal die Einstellungen auf": "settings",
    "Geh zu den Erinnerungen": "nav-reminders",
    "geh zum Schach": "nav-chess",
    "Ich möchte Schach spielen": "nav-chess",
    "Lass uns Schach spielen": "nav-chess",
    "Zeig mir meine Fotos": "nav-photos",
    "Wo sind meine Dateien?": "nav-files",
    "Ich will den Nachthimmel sehen": "nav-sky",
    "Öffne bitte das Wörterbuch": "nav-words",
    "Öffne den Wecker": "nav-reminders",
    "Zeig mir die Landkarte": "nav-map",
    "Kalender öffnen": "nav-calendar",
    "Bring mich zur Bibliothek": "nav-books",
    "Athena, öffne mal den Übersetzer": "nav-translate",
    "Starte den Übersetzer": "nav-translate",
    "Ich will schlafen": null,
    "Ich will die Welt sehen": null,
    "Öffne die Tür": null,
    "Zeig mir ein Rezept für Kuchen": null,
    "Öffne den Kalender und lösch alles": null,
    "Ich will nach Hause gehen": null,
    "Kannst du Schach spielen?": null,
    "Erkläre mir Schach": null,
    "Ich muss zur Arbeit gehen": null,
    "Zeig mir Anatomie": "nav-body",
    "Ruf den Übersetzer auf": "nav-translate",
    "Kann ich Sudoku spielen": "nav-sudoku",
    "Zeig mir die E-Mail": "nav-mail",
  },
  es: {
    "¿Puedes abrir el calendario, por favor?": "nav-calendar",
    "Abre los ajustes": "settings",
    "Abre la configuración": "settings",
    "Quiero jugar al ajedrez": "nav-chess",
    "¿Jugamos al ajedrez?": "nav-chess",
    "Muestrame mis fotos": "nav-photos",
    "Llévame al mapa": "nav-map",
    "¿Dónde están mis archivos?": "nav-files",
    "Quiero ver el cielo nocturno": "nav-sky",
    "Ve a recordatorios": "nav-reminders",
    "Abre la página de música": "nav-music",
    "Quiero ver el mundo": null,
    "Abre la puerta": null,
    "Quiero ir a casa": null,
    "Quiero dormir": null,
    "¿Qué es el ajedrez?": null,
    "Enséñame el diccionario": "nav-words",
    "¿Me puedes enseñar las listas?": "nav-lists",
    "Abre la alarma": "nav-reminders",
    "Vamos a jugar al sudoku": "nav-sudoku",
  },
  fr: {
    "Peux-tu ouvrir l’agenda s’il te plaît ?": "nav-calendar",
    "Ouvre les réglages": "settings",
    "Ouvrez les paramètres": "settings",
    "Je veux jouer aux échecs": "nav-chess",
    "On joue aux échecs ?": "nav-chess",
    "Montre-moi mes photos": "nav-photos",
    "Va dans les réglages": "settings",
    "Où sont mes fichiers ?": "nav-files",
    "Je voudrais voir le ciel nocturne": "nav-sky",
    "Ouvre la page des rappels": "nav-reminders",
    "Emmène-moi à la bibliothèque": "nav-books",
    "Je veux voir le monde": null,
    "Ouvre la porte": null,
    "Je veux dormir": null,
    "Ouvre le dictionnaire": "nav-words",
    "Pourriez-vous m'ouvrir le traducteur": "nav-translate",
  },
  it: {
    "Puoi aprire il calendario per favore?": "nav-calendar",
    "Apri le impostazioni": "settings",
    "Vai alle impostazioni": "settings",
    "Voglio giocare a scacchi": "nav-chess",
    "Giochiamo a scacchi": "nav-chess",
    "Fammi vedere le mie foto": "nav-photos",
    "Dove sono i miei file?": "nav-files",
    "Vorrei vedere il cielo notturno": "nav-sky",
    "Portami alla biblioteca": "nav-books",
    "Apri la pagina dei promemoria": "nav-reminders",
    "Voglio vedere il mondo": null,
    "Apri la porta": null,
    "Voglio dormire": null,
    "Mi puoi mostrare le liste": "nav-lists",
    "Apri la sveglia": "nav-reminders",
  },
  pt: {
    "Você pode abrir o calendário, por favor?": "nav-calendar",
    "Abra as configurações": "settings",
    "Vá para as configurações": "settings",
    "Quero jogar xadrez": "nav-chess",
    "Vamos jogar xadrez": "nav-chess",
    "Me mostra minhas fotos": "nav-photos",
    "Onde estão meus arquivos?": "nav-files",
    "Quero ver o céu noturno": "nav-sky",
    "Me leve para a biblioteca": "nav-books",
    "Abra a página de lembretes": "nav-reminders",
    "Abre o dicionário pra mim": "nav-words",
    "Quero ver o mundo": null,
    "Abra a porta": null,
    "Quero dormir": null,
    "Abre o alarme": "nav-reminders",
    "Vá ao mapa": "nav-map",
    "Quero ir para casa": null,
  },
};
test("a page opens however it is asked for, in five languages (OPEN-ABROAD-1)", () => {
  for (const code of CODES) for (const [text, want] of Object.entries(ASKS[code])) {
    assert.equal(ask(code, text), want, `${code}: ${text}`);
    assert.equal(inEnglish(text, code), "", `${code}: another tool reads “${text}” first`);
  }
});

test("every page on the screen opens by its name as a question", () => {
  const ASK = { de: ["Öffne N", "Kannst du N öffnen?"], es: ["Abre N, por favor", "¿Puedes abrir N?"], fr: ["Ouvre N", "Peux-tu ouvrir N ?"], it: ["Apri N", "Puoi aprire N?"], pt: ["Abra N", "Você pode abrir N?"] };
  for (const code of CODES) for (const [name, target] of packs[code].names) for (const way of ASK[code]) {
    const got = ask(code, way.replace("N", name)), same = packs[code].names.filter(([other]) => plainly(other) === plainly(name)).map(([, at]) => at);
    assert.ok(same.includes(got), `${code}: ${way.replace("N", name)} opens ${got}, not ${target}`);
  }
});

test("other languages, long texts and whole stories open nothing", () => {
  assert.equal(openAbroad("Open chess", "en", packs.de.names, packs.de.own), null);
  assert.equal(openAbroad("x".repeat(500), "de", packs.de.names), null);
  assert.equal(openAbroad(undefined, "de", packs.de.names), null);
  for (const text of ["Warum spielen Menschen Schach?", "Öffne den Brief von Oma und lies ihn mir vor", "Zeig mir, wie man Schach spielt", "Ich möchte mehr Musik hören", "Was ist ein Kalender?"]) assert.equal(ask("de", text), null, text);
});
