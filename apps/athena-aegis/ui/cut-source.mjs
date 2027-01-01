/**
 * CUT-OUT-1: when somebody wants a thing cut out of a photo, and what she says.
 * Pure words, no DOM. Whole sentences only, and a photo must be named, unless
 * one is attached to the chat: "cut out sugar" is about something else.
 */
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need| have)(?: you)? to |help me (?:to )?|let's |let me |(?:how (?:do|can|would) i|is there a way to) |please )+/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|for us|on my (?:phone|pc|computer)))*[.?!\s]*$/i;
const MY = "(?:(?:a|an|the|my|our|this|that|these|those|some|one of my|his|her|their) )?", PHOTO = `${MY}(?:\\w+ )?(?:photos?|pictures?|pics?|images?|selfies?|portraits?|snapshots?)`;
const BACK = "(?:the |its |my )?back ?ground", IN = "(?:from|of|in|out of|off|off of|on|behind)", THING = `${MY}[\\p{L}'-]+(?: [\\p{L}'-]+){0,2}?`;
const GONE = "(?:remove|erase|delete|take (?:out|away|off)|get rid of|cut (?:out|off|away)|strip|clear|drop)";
const WHITE = "(?:white|plain|plain white|solid white)", GRAY = "(?:black and white|gr[ae]y|b&w|colou?rless)";
/** Cutting words out of a page or a text is not done here. */
const WRITING = /\b(?:words?|text|writing|paragraphs?|sentences?|pages?|chapters?|lines?)\b/i;
const ASKS = [
  ["none", `${GONE} ${BACK} ${IN} ${PHOTO}`], ["none", `take ${BACK} (?:out of|off|off of) ${PHOTO}`], ["none", `${GONE} ${MY}(?:photo|picture|image)(?:'s)? back ?ground`],
  ["none", `(?:make|give) ${PHOTO}(?: have)? (?:a )?(?:transparent|clear|see-through|no)(?: back ?ground)?`], ["none", `make ${BACK} ${IN} ${PHOTO} (?:transparent|clear|see-through|disappear)`],
  ["none", "(?:(?:photo|picture|image) )?back ?ground (?:remover|eraser|removal)(?: tool)?"], ["none", `(?:open|use|start) (?:the |your )?(?:back ?ground (?:remover|eraser)|cut ?-?out(?: tool)?)`],
  ["none", `cut (?:${THING} out|out ${THING}) ${IN} ${PHOTO}`], ["none", `cut (?:something|someone|somebody|things) out(?: ${IN} ${PHOTO})`], ["none", `(?:make|create) (?:a |some )?stickers? (?:from|of|out of|with) ${PHOTO}`], ["none", `(?:turn|make) ${PHOTO} into (?:a )?stickers?`],
  ["white", `(?:make|turn|change) ${BACK} ${IN} ${PHOTO} (?:to |into )?${WHITE}`], ["white", `(?:put|give) ${PHOTO} (?:on )?(?:a )?${WHITE} back ?ground`],
  ["blur", `(?:blur|blur out|soften) ${BACK} ${IN} ${PHOTO}`], ["blur", `make ${BACK} ${IN} ${PHOTO} (?:blurry|blurred|soft)`], ["blur", `blur ${MY}(?:photo|picture|image)(?:'s)? back ?ground`],
  ["gray", `(?:make|turn|change) ${BACK} ${IN} ${PHOTO} (?:to |into )?${GRAY}`],
].map(([behind, words]) => [behind, new RegExp(`^${words}$`, "iu")]);
// With a photo in the chat, "the background" is that photo's.
const HERE = [
  ["none", `${GONE} ${BACK}`], ["none", `make ${BACK} (?:transparent|clear|see-through|disappear)`], ["none", `cut (?:(?:the|my|this|that|him|her|them|me|it)(?: [\\p{L}'-]+){0,2} out|out (?:(?:the|my|this|that) [\\p{L}'-]+(?: [\\p{L}'-]+)?|him|her|them|me|it))`],
  ["white", `(?:make|turn|change) ${BACK} (?:to |into )?${WHITE}`], ["white", `put (?:it|this|that|him|her|them|me) on (?:a )?${WHITE}(?: back ?ground)?`], ["blur", `(?:blur|blur out|soften) ${BACK}`], ["blur", `make ${BACK} (?:blurry|blurred|soft)`], ["gray", `(?:make|turn|change) ${BACK} (?:to |into )?${GRAY}`],
].map(([behind, words]) => [behind, new RegExp(`^${words}$`, "iu")]);
// The five other languages of the app, in their short forms.
const TONGUES = [
  ["none", /^(?:quita|quitar|elimina|eliminar|borra|borrar) el fondo (?:de|a) (?:la|mi|una|esta) (?:foto|imagen)$/i], ["blur", /^(?:desenfoca|desenfocar|difumina|difuminar) el fondo (?:de|en) (?:la|mi|una|esta) (?:foto|imagen)$/i],
  ["none", /^(?:enlève|enlever|supprime|supprimer|retire|retirer|efface|effacer) (?:le fond|l'arrière-plan) de (?:la|ma|une|cette) (?:photo|image)$/i], ["blur", /^(?:floute|flouter) (?:le fond|l'arrière-plan) de (?:la|ma|une|cette) (?:photo|image)$/i],
  ["none", /^(?:entferne|lösche) den hintergrund (?:von|aus|in) (?:dem|meinem|einem|diesem) (?:foto|bild)$/i], ["none", /^(?:den )?hintergrund (?:von|aus|in) (?:dem|meinem|einem|diesem) (?:foto|bild) (?:entfernen|löschen)$/i], ["blur", /^mach(?:e)? den hintergrund (?:von|in|auf) (?:dem|meinem|einem|diesem) (?:foto|bild) unscharf$/i],
  ["none", /^(?:togli|togliere|rimuovi|rimuovere|elimina|eliminare) lo sfondo (?:dalla|della|da una|di una|dalla mia|della mia|da questa|di questa) (?:foto|immagine)$/i], ["blur", /^(?:sfoca|sfocare) lo sfondo (?:della|di una|della mia|di questa) (?:foto|immagine)$/i],
  ["none", /^(?:remova|remover|tire|tirar|apague|apagar) o fundo (?:da|da minha|de uma|desta|dessa) (?:foto|imagem)$/i], ["blur", /^(?:desfoque|desfocar) o fundo (?:da|da minha|de uma|desta|dessa) (?:foto|imagem)$/i],
];

// CUE-FIRST-1: none of these patterns does without one of these words, and building them takes time.
const CUE = /phot|pic|image|selfie|portrait|snapshot|screenshot|back ?ground|cut ?-?out|sticker|logo|foto|imagen|bild|immagin|imagem/iu;
export const cuedCuts = () => [...ASKS, ...TONGUES].map(([, form]) => [CUE, form]);

/** @param photo whether a photo is attached to the chat  @returns {{behind: "none"|"white"|"blur"|"gray"} | null} */
export function parseCutRequest(content, { photo = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160 || WRITING.test(raw)) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, "");
  if (!photo && !CUE.test(text)) return null;
  for (const [behind, form] of [...ASKS, ...(photo ? HERE : [])]) if (form.test(plain)) return { behind };
  for (const [behind, form] of TONGUES) if (form.test(text)) return { behind };
  return null;
}
/** What she says. `here` is true when the photo in the chat is opened. */
export const cutAnswer = here => here ? "Here is your photo. Tap what you want to keep, then save the picture." : "Here are your photos. Choose one, tap what you want to keep, then save the picture. It all happens on this device.";
