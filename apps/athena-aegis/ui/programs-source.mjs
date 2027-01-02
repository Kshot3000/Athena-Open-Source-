/**
 * PROGRAMS-1: free creative programs people work in themselves. She never
 * installs one because of a sentence: it opens the page, and the owner presses.
 * The ids are those of programs.rs.
 */
import { RegExp } from "./kept-pattern.mjs";
export const PROGRAMS = Object.freeze([
  { id: "krita", name: "Krita", does: "Paint and draw, with brushes that feel real", icon: "draw", page: "https://krita.org/", license: "GPL-3.0" },
  { id: "gimp", name: "GIMP", does: "Change photos and pictures in layers, like Photoshop", icon: "photos", page: "https://www.gimp.org/", license: "GPL-3.0" },
  { id: "inkscape", name: "Inkscape", does: "Draw logos and signs that stay sharp at any size", icon: "poster", page: "https://inkscape.org/", license: "GPL-2.0" },
  { id: "kdenlive", name: "Kdenlive", does: "Cut longer films with many tracks and effects", icon: "movie", page: "https://kdenlive.org/", license: "GPL-3.0" },
  { id: "audacity", name: "Audacity", does: "Record, clean and mix sound", icon: "recorder", page: "https://www.audacityteam.org/", license: "GPL-3.0" },
  { id: "opentoonz", name: "OpenToonz", does: "Animate drawings, frame by frame", icon: "flash", page: "https://opentoonz.github.io/e/", license: "BSD-3-Clause" },
].map(Object.freeze));

const NAMES = "(krita|(?:the )?gimp|ink ?scape|kden ?live|audacity|open ?toonz)";
const idOf = said => said.replace(/^the /, "").replace(/ /g, "");
const COURTESY = /^(?:(?:hey|hi|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?(?:(?:i(?:'d| would) like|i want|i need|help me|let's)(?: you)?(?: to)? )?/, TAIL = /(?:,? (?:please|for me|now|on (?:my|this) (?:pc|computer|laptop)))+$/;
const GET = new RegExp(`^(?:get|download|install|set up|add)(?: me)? ${NAMES}$`), OWN = new RegExp(`^(?:(?:krita|gimp|inkscape|kdenlive|audacity|opentoonz) (?:installieren|herunterladen)|(?:instala|instalar|descarga|descargar|installe|installer|télécharge|télécharger|installa|installare|scarica|scaricare|instale|baixe|baixar) (krita|gimp|inkscape|kdenlive|audacity|opentoonz))$`, "u");
const WITH = new RegExp(`^(?:open|edit|change|draw on|paint on|work on|touch up|clean up|fix) (?:a|an|my|the|this|that|one of my|some) (?:[a-z]+ ){0,2}(?:photos?|pictures?|images?|drawings?|logos?|files?|projects?|songs?|recordings?|sounds?|podcasts?) (?:in|with|using) ${NAMES}$`);
const KIND = "(?:drawing|painting|art|photos?|photo editing|editing (?:photos?|videos?|sound|audio|music)|animation|animating|making (?:cartoons|animations|logos|art)|logos?|video editing|sound editing|audio editing|creative)";
const LIST = [
  /^(?:open |show me |show |go to |see )?(?:the |your )?(?:creative|free creative|open[- ]source creative) (?:programs|apps|software|tools)$/,
  new RegExp(`^(?:what|which) (?:good |free |other |open[- ]source |creative )*(?:programs?|apps?|software) (?:are there|is there|can (?:you|i) (?:get|install)|do you (?:have|know)|should i (?:get|use))(?: me)?(?: (?:for|to do) ${KIND})?$`),
  new RegExp(`^(?:get|find|show|give) me (?:a |some )?(?:good )?(?:free|open[- ]source) (?:programs?|apps?|software) for ${KIND}$`),
];
/** @returns {{ id: string, file: boolean } | null} an empty id is the whole page */
export function parseProgramsRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /\n/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "").replace(COURTESY, "").replace(TAIL, "");
  const get = GET.exec(text), work = WITH.exec(text); if (get) return { id: idOf(get[1]), file: false }; if (work) return { id: idOf(work[1]), file: true };
  if (OWN.test(text)) return { id: PROGRAMS.find(p => text.includes(p.id)).id, file: false };
  return LIST.some(form => form.test(text)) ? { id: "", file: false } : null;
}
/** Where a sentence about one program goes on, or the list. */
export function programsAnswer(wish, offered) {
  if (!offered) return "I can get these programs on a Windows PC only.";
  const one = PROGRAMS.find(p => p.id === wish.id);
  return !one ? "Here are free programs for painting, photos, logos, video, sound and animation." : wish.file ? `Press Open a file at ${one.name}, and choose it there.` : `Press Get it at ${one.name}. It is free and comes from its maker.`;
}
