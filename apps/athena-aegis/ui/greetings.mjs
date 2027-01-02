import { kept, RegExp } from "./kept-pattern.mjs";
/**
 * GREETINGS-1: "translate merry christmas grandma we miss you to spanish" came
 * back as "te missamos", and Polish was wrong as well. The few sentences that go
 * on every card are known by heart here, in seven languages. When a message holds
 * nothing else, the app answers. Otherwise the right words go along to her model.
 */
const LANGUAGES = [["Spanish", /^(?:spanish|espanol|mexican)$/], ["French", /^(?:french|francais)$/], ["German", /^(?:german|deutsch)$/], ["Italian", /^(?:italian|italiano)$/], ["Portuguese", /^(?:portuguese|brazilian(?: portuguese)?|portugues)$/], ["Polish", /^(?:polish|polski)$/], ["Tagalog", /^(?:tagalog|filipino|pilipino)$/]];
const NAMES = "(spanish|espanol|mexican|french|francais|german|deutsch|italian|italiano|portuguese|brazilian portuguese|brazilian|portugues|polish|polski|tagalog|filipino|pilipino)";
// [what is said, then in the order of LANGUAGES]
const SAID = [
  ["(?:have a )?(?:very )?merry (?:christmas|xmas|x-mas)", "Feliz Navidad", "Joyeux Noël", "Frohe Weihnachten", "Buon Natale", "Feliz Natal", "Wesołych Świąt", "Maligayang Pasko"],
  ["(?:and )?(?:a )?happy new ?year", "Feliz Año Nuevo", "Bonne année", "Frohes neues Jahr", "Felice anno nuovo", "Feliz Ano Novo", "Szczęśliwego Nowego Roku", "Manigong Bagong Taon"],
  ["happy holidays", "Felices fiestas", "Joyeuses fêtes", "Schöne Feiertage", "Buone feste", "Boas festas", "Wesołych Świąt", "Maligayang Pasko"],
  ["happy (?:birthday|bday)", "Feliz cumpleaños", "Joyeux anniversaire", "Alles Gute zum Geburtstag", "Buon compleanno", "Feliz aniversário", "Wszystkiego najlepszego z okazji urodzin", "Maligayang kaarawan"],
  ["we (?:all )?miss (?:you|u)(?: so much| a lot| very much)?", "Te extrañamos mucho", "Tu nous manques beaucoup", "Wir vermissen dich sehr", "Ci manchi tanto", "Estamos com muita saudade de você", "Bardzo za tobą tęsknimy", "Miss na miss ka na namin"],
  ["i miss (?:you|u)(?: so much| a lot| very much)?", "Te extraño mucho", "Tu me manques beaucoup", "Ich vermisse dich sehr", "Mi manchi tanto", "Estou com muita saudade de você", "Bardzo za tobą tęsknię", "Miss na miss na kita"],
  ["we (?:all )?love (?:you|u)(?: so much| a lot| very much)?", "Te queremos mucho", "Nous t'aimons très fort", "Wir haben dich sehr lieb", "Ti vogliamo tanto bene", "Nós te amamos muito", "Bardzo cię kochamy", "Mahal na mahal ka namin"],
  ["i love (?:you|u)(?: so much| a lot| very much)?", "Te quiero mucho", "Je t'aime très fort", "Ich hab dich sehr lieb", "Ti voglio tanto bene", "Eu te amo muito", "Bardzo cię kocham", "Mahal na mahal kita"],
  ["thank (?:you|u) (?:so much|very much|a lot)|thanks (?:so much|a lot)", "Muchas gracias", "Merci beaucoup", "Vielen Dank", "Grazie mille", "Muito obrigado", "Bardzo dziękuję", "Maraming salamat"],
  ["thank (?:you|u)|thanks", "Gracias", "Merci", "Danke", "Grazie", "Obrigado", "Dziękuję", "Salamat"],
  ["get well soon|feel better soon", "Que te mejores pronto", "Bon rétablissement", "Gute Besserung", "Guarisci presto", "Melhoras", "Szybkiego powrotu do zdrowia", "Magpagaling ka"],
  ["congratulations|congrats", "Felicidades", "Félicitations", "Herzlichen Glückwunsch", "Congratulazioni", "Parabéns", "Gratulacje", "Congratulations"],
  ["good morning", "Buenos días", "Bonjour", "Guten Morgen", "Buongiorno", "Bom dia", "Dzień dobry", "Magandang umaga"],
  ["good night", "Buenas noches", "Bonne nuit", "Gute Nacht", "Buonanotte", "Boa noite", "Dobranoc", "Magandang gabi"],
  ["see you soon", "Nos vemos pronto", "À bientôt", "Bis bald", "A presto", "Até logo", "Do zobaczenia", "Magkita tayo ulit"],
].map(([words, ...rest]) => [new RegExp(`^(?:${words})(?=$|[ ,.!;])`), ...rest]);
// Said to them, so Polish has its own form for calling someone.
const WHO = [["grand?ma|granny|grandmother|nana", "abuela", "mamie", "Oma", "nonna", "vovó", "babciu", "Lola"], ["grand?pa|grandfather|papaw", "abuelo", "papi", "Opa", "nonno", "vovô", "dziadku", "Lolo"], ["mom|mum|mommy|mama", "mamá", "maman", "Mama", "mamma", "mãe", "mamo", "Nanay"], ["dad|daddy|papa", "papá", "papa", "Papa", "papà", "pai", "tato", "Tatay"],
  ["everyone|everybody|all|yall|you all", "a todos", "à tous", "euch allen", "a tutti", "a todos", "wszystkim", "sa inyong lahat"]].map(([words, ...rest]) => [new RegExp(`^(?:to )?(?:my )?(?:dear )?(?:${words})(?=$|[ ,.!;])`), ...rest]);
// "Te extrañamos" is said to one person. To a whole family it is another word, and that is left to her model.
const TO_ONE = /^(?:we|i) |^(?:get|feel) /, MANY = /\b(?:everyone|everybody|all|y ?all|guys|family|both)\b| and (?:grand|mom|mum|dad|papa|uncle|aunt)/;
const NOTE = { Spanish: "In Spain people say *te echo de menos* and *te echamos de menos* for missing someone.", Portuguese: "A woman says *obrigada* instead of *obrigado*." };

const plain = text => String(text ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’"“”]/g, "").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "");
/** What is to be put into which language: { words, at }, or null. */
function asked(text) {
  const said = plain(text).replace(/^(?:(?:hey|ok|okay|so|and|please|pls|athena|can you|could you)[, ]+)*/, "");
  const m = kept(`^(?:translate|say|write|put|how (?:do|would|can) (?:you|i|we) (?:say|write|spell)|how to say|whats|what is) (.{2,140}?),? (?:(?:in)?to|in) ${NAMES}(?: (?:please|for me|for a card|for my card))*$`).exec(said) ?? kept(`^(.{2,80}?),? in ${NAMES}$`).exec(said);
  return m && { words: m[1].replace(/^(?:this|the following|it)[:,]? /, ""), at: LANGUAGES.findIndex(([, name]) => name.test(m[2])) };
}
/** The pieces it is made of, and whether that is all of it. */
function pieces(words, at) {
  const found = [], many = MANY.test(words.replace(/^we all | we all /g, " ")); let rest = words.replace(/\bchristmas and (?:a )?happy/, "christmas happy"), whole = true;
  while (rest) {
    rest = rest.replace(/^(?:[,.!;:& -]|and (?=(?:we|i|a|happy|thank|merry|good|get|see|congrat)))+/, ""); if (!rest) break;
    const line = !(many && TO_ONE.test(rest)) && SAID.find(([pattern]) => pattern.test(rest)), who = !line && found.length && WHO.find(([pattern]) => pattern.test(rest)), hit = line || who;
    if (hit) { const [had] = hit[0].exec(rest); found.push({ had, is: hit[at + 1], who: !!who }); rest = rest.slice(had.length); } else { whole = false; rest = rest.replace(/^[^ ]+/, ""); }
  }
  return { found, whole };
}
/** Everything she has by heart, as an answer, or null. `before` is the message in front: "n polish" means the same words. */
export function greeting(text, before = "") {
  let ask = asked(text);
  const again = !ask && kept(`^(?:(?:n|and|now|also|ok|what about|how about|same|the same|same thing|it|that)[, ]+)*(?:in(?:to)? |to )?${NAMES}(?: too| please| as well)*$`).exec(plain(text)), was = again && asked(before);
  if (was) ask = { ...was, at: LANGUAGES.findIndex(([, name]) => name.test(again[1])) };
  if (!ask || ask.at < 0) return null;
  const { found, whole } = pieces(ask.words, ask.at); if (!whole || !found.length) return null;
  const said = [];
  for (const { is, who } of found) if (who) said[said.length - 1] += `${/^(?:a |à |euch |sa |wszystkim)/.test(is) ? " " : ", "}${is}`; else said.push(is);
  // Spanish opens an exclamation as well, and French leaves a small gap before its mark.
  const [name] = LANGUAGES[ask.at], line = said.map(each => name === "Spanish" ? `¡${each}!` : name === "French" ? `${each}\u202f!` : `${each}!`).join(" ");
  const note = name === "Spanish" ? /extrañ/.test(line) : name === "Portuguese" && /obrigado/i.test(line);
  return `**${line}**${note ? `\n\n${NOTE[name]}` : ""}`;
}
/** The right words for the parts she knows, for a message that says more. */
export function withGreetings(messages, question) {
  const last = messages.at(-1), ask = last?.role === "user" ? asked(question) : null; if (!ask || ask.at < 0) return messages;
  const { found } = pieces(ask.words, ask.at), known = found.filter(each => !each.who || found.length > 1); if (!known.length) return messages;
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(In ${LANGUAGES[ask.at][0]}, ${known.map(({ had, is }) => `"${had}" is "${is}"`).join(", ")}. Use these words, and give the whole translation first.)` }];
}
