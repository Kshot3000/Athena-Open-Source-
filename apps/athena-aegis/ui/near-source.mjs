/**
 * NEAR-SHARE-1: "Send this photo to my phone", "get the photos off my phone",
 * "share files between my phone and PC". Only whole sentences with a device of
 * the owner's in them, or files going to another device; a mail, a text to
 * somebody and "put my shopping list on my phone" go on as before.
 */
import { RegExp } from "./kept-pattern.mjs";
const COURTESY = /^(?:(?:hey|hi|ok|okay|so|well|now|um|uh)[, ]+)*(?:athena[,:]? )?(?:(?:(?:how )?(?:can|could|do|would|will|should) (?:you|we|i)|how to|what's the best way to|is there a way to|let's|let us|i(?:'d like| would like| want| need) to|i want you to|help me(?: to)?) )?(?:please )?/i;
const TAIL = /(?:,? (?:please|for me|now|today|athena|quickly|fast|wirelessly|without (?:a |any )?(?:cable|wire|cloud|internet)|over (?:the |my )?wi-?fi|por favor|bitte|per favore|s'il te plaît|s'il vous plaît))*[.?!\s]*$/iu;
const DEVICE = "(?:(?:my|our|the|this|that|another|an|a|your|his|her|their|other|second|old|new|android|windows|work|samsung) )*(?:phones?|cell ?phones?|mobile|tablet|pc|computer|laptop|desktop|notebook|device|iphone|ipad|mac|macbook)(?: too| as well)?";
const THING = "(?:(?:some|all|a|an|the|my|our|this|that|these|those|few|couple of|bunch of|big|large|of) )*(?:files?|photos?|pictures?|pics?|images?|videos?|movies?|clips?|documents?|docs?|pdfs?|songs?|recordings?|screenshots?)(?: (?:and|or) (?:(?:my|the|some) )?(?:files?|photos?|pictures?|videos?|documents?|music))?";
const SEND = "(?:send|share|transfer|move|copy|get|put|beam|airdrop|bring|pass|drop|push|upload|download|sync|import|pull|take)(?: over| across| up)?";
const ASKS = [
  ["send", new RegExp(`^${SEND} (${THING}) (?:over |across )?(?:to|onto) ${DEVICE}$`, "i")],
  // "Take a screenshot on my phone" and "download videos on my phone" mean something else.
  ["send", new RegExp(`^(?:send|share|transfer|move|copy|put|beam|airdrop|drop|sync)(?: over| across)? (${THING}) (?:on|into|with) ${DEVICE}$`, "i")],
  ["get", new RegExp(`^${SEND} (${THING}) (?:from|off|off of|out of) ${DEVICE}(?: (?:to|onto|on|into) (?:${DEVICE}|here|this one))?$`, "i")],
  ["both", new RegExp(`^${SEND} (${THING}) (?:between|across|among) ${DEVICE}(?: and ${DEVICE})?$`, "i")],
  ["both", new RegExp(`^(?:${SEND}|open|start|use)(?: the)? (?:near(?:by)? (?:share|sharing|send)|quick share|air ?drop|local ?send|send files|file (?:sharing|sharer|transfer))(?: page| app| tool)?$`, "i")],
  ["send", new RegExp(`^(?:send|share|transfer|beam|airdrop) (?:a |some |my )?(?:files?|photos?|pictures?|videos?)(?: (?:nearby|wirelessly|to (?:someone|somebody|a friend) (?:nearby|next to me|on (?:my|the|this) wi-?fi)))?$`, "i")],
  ["get", new RegExp(`^receive (${THING})(?: from ${DEVICE})?$`, "i")],
];
/** The other five languages, in the plain way. */
const TONGUES = [
  ["send", /^(?:envía|enviar|envia|manda|mandar|pasa|pasar|comparte|compartir)(?:me)? (?:(?:mis|unos|unas|un|una|los|las|el|la|est[ae]s?|algunos|algunas) )?(archivos?|fotos?|vídeos?|videos?|documentos?) (?:a|al|a la|con) (?:(?:mi|otro|el|la|otra) )?(?:teléfono|móvil|celular|ordenador|pc|computadora|portátil|tableta|dispositivo)$/iu],
  ["send", /^(?:envoie|envoyer|envoi|transfère|transférer|partage|partager)(?:r)? (?:(?:mes|des|un|une|les|le|la|cette|ces|ce) )?(fichiers?|photos?|vidéos?|documents?) (?:à|au|sur|vers|avec) (?:(?:mon|le|un|un autre|ma|la) )?(?:téléphone|portable|ordinateur|pc|tablette|appareil)$/iu],
  ["send", /^(?:schick(?:e)?|sende|übertrag(?:e)?|teil(?:e)?) (?:(?:meine|die|ein|eine|ein paar|diese[sn]?|das|den|einige) )?(dateien|datei|fotos?|bilder|bild|videos?|dokumente?) (?:an|auf|zu|mit) (?:(?:mein|meinen|das|den|ein anderes|dem|meinem) )?(?:handy|telefon|smartphone|pc|computer|laptop|tablet|gerät)$/iu],
  ["send", /^(?:invia|inviare|manda|mandare|trasferisci|trasferire|condividi) (?:(?:i miei|le mie|dei|delle|un|una|i|le|il|la|questa|questo|queste|questi) )?(file|foto|video|documenti|documento) (?:a|al|sul|con) (?:(?:mio|il mio|un altro|altro) )?(?:telefono|cellulare|computer|pc|portatile|tablet|dispositivo)$/iu],
  ["send", /^(?:envie|envia|enviar|mande|manda|mandar|passe|passar|transfira|compartilhe) (?:(?:meus|minhas|uns|umas|um|uma|os|as|o|a|esta|este|estas|estes) )?(arquivos?|ficheiros?|fotos?|vídeos?|documentos?) (?:para|pro|com) (?:(?:o meu|meu|o|outro|a) )?(?:celular|telefone|telemóvel|computador|pc|notebook|tablet|dispositivo)$/iu],
];
const HERE = /\b(?:this|that|esta|cette|dieses|diese|questa) \p{L}+$/iu, PHOTO = /photo|picture|pic|image|foto|bild/iu;

/**
 * @param photo whether the chat has one, for "send this photo to my phone"
 * @returns {{ way: "send" | "get" | "both", here?: true } | null}
 */
export function parseNearRequest(content, { photo = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160 || /\n/.test(raw)) return null;
  const text = raw.replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(COURTESY, "").replace(TAIL, "");
  for (const [way, form] of [...ASKS, ...TONGUES]) {
    const hit = form.exec(text); if (!hit) continue; const thing = hit[1] ?? "";
    return { way, ...(photo && way === "send" && PHOTO.test(thing) && HERE.test(thing) && { here: true }) };
  }
  return null;
}

/** What she says while the page opens. */
export function nearAnswer({ way, here }) {
  if (here) return "Your photo is ready to go. Open Send files on the other device too and press its name here, or let it scan a code.";
  if (way === "get") return "Open Send files on the other device too, choose the files there and press this device's name. Or press “Bring files here” and scan the code with it.";
  return "Choose your files, then press the device they go to. It needs Send files open too, or it scans a code. Everything stays on your own Wi-Fi.";
}
