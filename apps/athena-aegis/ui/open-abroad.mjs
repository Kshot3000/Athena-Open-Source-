// OPEN-ABROAD-1: "Kannst du mir bitte den Kalender zeigen?" opens the calendar.
// In English where-to.mjs knows the many ways people name a screen. This is the
// same for the five other languages. Whole sentences only: one that names no
// screen comes back as null and goes on as it was said.

/** Without accents, capitals, dashes and marks, so that "Muestrame" and "muéstrame" are one. */
import { RegExp } from "./kept-pattern.mjs";
export const plainly = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ß/g, "ss").replace(/œ/g, "oe").replace(/[’`´]/g, "'")
  .replace(/[.!?¡¿«»“”„"…,:]/g, " ").replace(/[-–]/g, " ").replace(/\s+/g, " ").trim();

// In every row: `polite` before and after the ask, `go` what opens, `asks` a question with the verb at either end,
// `wants` a wish (only the names on the screen count there: "ich will schlafen" is no wish for a page),
// `plays` for games, `mine` "where are my…", `the` what stands before a name, `kind` the word for a page.
const TO = { de: "(?:zu|zum|zur|in|ins|auf) ", es: "(?:al?|en) ", fr: "(?:a|au|aux|dans|sur|vers) ", it: "(?:(?:ai?|al|alla|allo|alle|agli|in|nel|nella|nelle|nei) |all')", pt: "(?:para|pra|pro|ao?|aos|as|em|no|na|nos|nas) " };
const ROWS = {
  de: {
    polite: "hallo|hey|hi|bitte|mal|jetzt|kurz|danke|ok|okay|also|schnell|wieder|doch",
    go: [`(?:offne|offnen|zeige?|zeig)(?: mir| uns)? N(?: an)?`, `(?:geh|gehe|spring|springe|wechsle|wechsel|zuruck) ${TO.de}N`, `bringe? (?:mich|uns) ${TO.de}N`, `(?:starte?|aufrufen) N`, `(?:mach|mache|ruf|rufe|schlag) N auf`, `N (?:offnen|zeigen|anzeigen|aufmachen|aufrufen|starten)`,
      `(?:kannst|konntest|wurdest|magst) du (?:(?:mir|uns|mich) )*N (?:offnen|zeigen|anzeigen|aufmachen|aufrufen|starten|bringen)`],
    wants: [`ich (?:will|mochte|muss|wurde) (?:(?:gern|gerne) )*N (?:offnen|sehen|ansehen|anschauen|benutzen|nutzen|aufmachen|gehen)`, `ich (?:will|mochte|muss) (?:zum|zur|in die|ins) N`],
    plays: [`(?:ich (?:will|mochte|wurde gerne?)|lass uns|wir wollen|konnen wir|wollen wir|kann ich) N spielen`, `spiele? N mit mir`, `N spielen`],
    mine: [`wo (?:finde ich|sind meine|ist mein|ist meine) N`], the: "zu|zum|zur|in|ins|auf|der|die|das|den|dem|unsere?n?|meine?[nmr]?|deine?[nmr]?", kind: ["(?:seite|ansicht|app|werkzeug)", "(?:seite|ansicht|app)"],
    more: { settings: "einstellungen einstellung optionen", explore: "entdecken" },
  },
  es: {
    polite: "hola|oye|por favor|ahora|ya|gracias|vale|bueno|rapido|otra vez",
    go: [`(?:abre|abreme|abrir|abras|muestra|muestrame|muestranos|ensename|mostrar) N`, `(?:ve|vete|vamos|ir|vuelve|volver|llevame|entra|entrar) ${TO.es}N`, `(?:(?:me |nos )?(?:puedes|podrias|puede|podria) )(?:abrir|abrirme|mostrar|mostrarme|ensenar|ensenarme) N`, `(?:me )?(?:puedes|podrias) (?:llevar|llevarme|ir) ${TO.es}N`],
    wants: [`(?:quiero|necesito|quisiera|me gustaria) (?:ver|abrir|usar|entrar en|ir al?) N`],
    plays: [`(?:(?:quiero|quisiera|me gustaria|podemos|vamos a) )?(?:jugar|juguemos|juega|jugamos)(?: conmigo)? al? N(?: conmigo| contigo)?`],
    mine: [`donde (?:estan|esta|encuentro|tengo) N`], the: "el|la|los|las|mis?|nuestr[oa]s?|tus?", kind: ["(?:pagina|pantalla|app|aplicacion|herramienta|seccion)(?: de)?", "(?:app)"],
    more: { settings: "ajustes configuracion opciones preferencias", explore: "explorar" },
  },
  fr: {
    polite: "bonjour|salut|s'il te plait|s'il vous plait|stp|svp|maintenant|merci|ok|alors|vite|encore",
    go: [`(?:ouvre|ouvrez|ouvrir|montre|montrez|montrer|affiche|affichez|afficher|lance|lancez|lancer)(?: moi| nous)? N`, `(?:va|vas|allez|aller|allons|retourne|retournez|reviens|revenez|emmene moi|emmenez moi) ${TO.fr}N`, `(?:(?:est ce que )?(?:peux tu|pouvez vous|pourrais tu|pourriez vous|tu peux|vous pouvez|tu pourrais|vous pourriez))(?: me| nous| m')? ?(?:ouvrir|montrer|afficher|lancer) N`, `(?:peux tu|pouvez vous|tu peux|vous pouvez) (?:aller|m'emmener|m'amener) ${TO.fr}N`],
    wants: [`(?:je (?:veux|voudrais|souhaite|dois)|j'aimerais)(?: bien)? (?:voir|ouvrir|utiliser|afficher|aller ${TO.fr.trim()}) N`],
    plays: [`(?:(?:je (?:veux|voudrais)|j'aimerais|on peut|peut on|allons)(?: bien)? )?(?:jouer|jouons|joue|jouez|on joue)(?: avec moi)? (?:a|au|aux) N(?: avec moi| ensemble)?`],
    mine: [`ou (?:sont|est|se trouvent|se trouve|trouver|je trouve|puis je trouver) N`], the: "le|la|les|l'|mes|mon|ma|nos|notre|ton|ta|tes|vos|votre", kind: ["(?:page|ecran|appli|application|outil|section)(?: des?| du| d')?", "(?:appli)"],
    more: { settings: "reglages parametres preferences options", explore: "explorer" },
  },
  it: {
    polite: "ciao|ehi|per favore|per piacere|adesso|ora|grazie|ok|allora|subito|di nuovo",
    go: [`(?:apri|aprimi|aprire|mostra|mostrami|mostraci|mostrare|fammi vedere|facci vedere|avvia) N`, `(?:vai|andiamo|torna|portami|entra|vammi) ${TO.it}N`, `(?:mi |ci )?(?:puoi|potresti|puo|potrebbe) (?:aprire|aprirmi|mostrare|mostrarmi|farmi vedere|far vedere) N`, `(?:mi )?(?:puoi|potresti) (?:portare|portarmi|andare) ${TO.it}N`],
    wants: [`(?:voglio|vorrei|devo|mi piacerebbe) (?:vedere |aprire |usare |andare ${TO.it})N`],
    plays: [`(?:(?:voglio|vorrei|possiamo|mi piacerebbe) )?(?:giocare|giochiamo|gioca)(?: con me)? (?:ai|al|alla|allo|alle|agli|a) N(?: con me| insieme)?`],
    mine: [`dove (?:sono|trovo|e|posso trovare) N`], the: "(?:il|lo|la|i|gli|le)(?: mie[i]?| mi[oa]| nostr[oiae])?|l'|mie[i]?|mi[oa]", kind: ["(?:pagina|schermata|app|sezione|strumento)(?: di| dei| delle| della| del)?", "(?:app)"],
    more: { settings: "impostazioni opzioni preferenze", explore: "esplora" },
  },
  pt: {
    polite: "ola|oi|ei|por favor|agora|obrigad[oa]|ok|entao|rapido|de novo",
    go: [`(?:abre|abra|abrir|mostre|mostra|mostrar|exiba)(?: me| para mim| pra mim)? N(?: para mim| pra mim)?`, `me mostr[ea] N`, `(?:va|vai|vamos|ir|volte|volta|me lev[ea]|entre|entra) ${TO.pt}(?:[oa]s? )?N`, `(?:voce )?(?:pode|poderia|consegue)(?: me)? (?:abrir|mostrar) N(?: para mim| pra mim)?`, `(?:voce )?(?:pode|poderia)(?: me)? (?:levar|ir) ${TO.pt}(?:[oa]s? )?N`],
    wants: [`(?:eu )?(?:quero|queria|preciso|gostaria de) (?:ver|abrir|usar|ir ${TO.pt.trim()}(?: [oa]s?)?) N`],
    plays: [`(?:(?:eu )?(?:quero|queria|podemos|vamos|gostaria de) )?(?:jogar|joga|jogue|joguemos)(?: comigo)? N(?: comigo| juntos)?`],
    mine: [`onde (?:estao|esta|ficam|fica|encontro|eu encontro|acho) N`], the: "(?:os?|as?)(?: meus?| minhas?| nossos?| nossas?)?|meus?|minhas?", kind: ["(?:pagina|tela|app|aplicativo|secao|ferramenta)(?: d[aeo]s?)?", "(?:app)"],
    more: { settings: "configuracoes ajustes opcoes preferencias", explore: "explorar" },
  },
};
/** "I want to see the world" and "I want to go home" are about life, not about pages. */
const LIFE = new Set(["nav-world", "nav-home", "nav-voice", "nav-water", "nav-memory", "nav-body", "nav-places"]);
const GAMES = new Set(["nav-chess", "nav-guess", "nav-crossword", "nav-sudoku", "nav-solitaire", "nav-jigsaw", "nav-wheel", "nav-coding", "nav-kids"]);

const made = new Map();
function shapes(code) {
  if (!made.has(code)) {
    const row = ROWS[code], whole = source => new RegExp(`^${source.replace("N", "(?<name>.{2,40}?)")}$`);
    made.set(code, { front: new RegExp(`^(?:athena|${row.polite}) `), back: new RegExp(` (?:athena|${row.polite})$`), the: new RegExp(`^(?:(?:${row.the}) |l')`), kind: row.kind.map((source, last) => new RegExp(last ? ` ${source}$` : `^${source}(?: |(?<='))`)),
      kinds: ["go", "plays", "wants", "mine"].map(kind => [kind, row[kind].map(whole)]), inside: new RegExp(` (?:${row.polite.split("|").filter(word => !word.includes("mal")).join("|")}|mal)(?= )`, "g") });
  }
  return made.get(code);
}

/**
 * The target of the page that was asked for, or "settings" and "explore", or null. `names` are pairs of a page's name
 * as it stands on the screen and its target, `own` the other words people use for it (findwords/).
 */
export function openAbroad(content, code, names, own = {}) {
  if (!ROWS[code] || typeof content !== "string" || content.length > 120) return null;
  // First as it was written, then with one polite word less at a time: a page may be called "Gerade jetzt" or "Über Athena".
  const S = shapes(code), steps = new Set(); let said = plainly(content);
  for (let left = said; left; ) { said = left; steps.add(said); left = [said.replace(S.back, ""), said.replace(S.front, "")].find(less => less !== said); }
  steps.add(said.replace(S.inside, ""));
  const called = (name, words, fits) => {
    const ways = [name], add = way => { if (way && way.length > 1 && !ways.includes(way)) ways.push(way); };
    for (let at = 0; at < ways.length && ways.length < 8; at++) { add(ways[at].replace(S.the, "")); add(ways[at].replace(S.kind[0], "")); add(ways[at].replace(S.kind[1], "")); }
    const named = names.find(([own, target]) => fits(target) && ways.includes(plainly(own)))?.[1]; if (named) return named;
    const extra = Object.entries(ROWS[code].more).find(([, list]) => ways.some(way => list.split(" ").includes(way)))?.[0]; if (extra && fits(extra)) return extra;
    if (!words) return null;
    for (const lists of [own.MEANT, own.WORDS]) {
      const hits = Object.entries(lists ?? {}).filter(([target, list]) => fits(target) && names.some(([, known]) => known === target) && plainly(list).split(" ").some(word => ways.includes(word)));
      if (hits.length === 1) return hits[0][0];
    }
    return null;
  };
  for (const text of steps) for (const [kind, list] of S.kinds) for (const shape of list) {
    const name = shape.exec(text)?.groups.name; if (!name) continue;
    const target = called(name, kind !== "wants", kind === "plays" ? target => GAMES.has(target) : kind === "wants" ? target => !LIFE.has(target) : () => true);
    if (target) return target;
  }
  return null;
}
