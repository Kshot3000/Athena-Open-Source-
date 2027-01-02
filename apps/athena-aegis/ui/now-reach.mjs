/**
 * NOW-OFFLINE-1: what Right now says when nothing came back.
 *
 * With no internet every card failed for the same reason and said so seven
 * times over. Here the reasons of all the cards become one, and only what they
 * really show is claimed: two sources out, or a name that can not be found, is
 * no connection; one source out may be that source's own trouble.
 *
 * OFFLINE-2: World, Last 30 days and Maps judge and say it the same way.
 */
import { plainTrouble, troubleNext } from "./trouble.mjs";
const NO_ANSWER = /^(.+) did not answer\. Check the internet connection\.$/, NO_NAME = /could not resolve that host/, STAY = /^Athena is set to stay offline\./;

/** A feed asked again within seconds is refused here, on the device: that says nothing about the connection. */
const TOO_SOON = /^This feed was asked a moment ago\./;

/** Whether these reasons, all there are, together mean that there is no connection. */
export function noInternet(reasons, connected = true) {
  const told = reasons.filter(text => !TOO_SOON.test(text));
  if (!told.length || !told.every(text => NO_NAME.test(text) || NO_ANSWER.test(text))) return false;
  return !connected || told.some(text => NO_NAME.test(text)) || new Set(told.map(text => text.match(NO_ANSWER)[1])).size > 1;
}

/** Why a page has nothing new: "none" for no connection, "stay" when the owner asked for that in Privacy, or "". */
export const cutOff = (reasons, connected = true) => reasons.length && reasons.every(text => STAY.test(text)) ? "stay" : noInternet(reasons, connected) ? "none" : "";

/** A reason in words the owner can use. */
export const plainReason = text => NO_NAME.test(text) ? "I can't reach the internet right now." : plainTrouble(text);
/* WITHOUT-1: one lost connection, told in one way, whatever tool it happened to and whatever its own part called it. */
const LOST = /could not resolve that host|did not answer\b|fetch failed or timed out|could not be reached|did not arrive\b|connection dropped/i, linked = () => globalThis.navigator?.onLine !== false;
/** Whether it failed because there is no connection at all, so that no other address would help either. */
export const unreached = (error, connected = linked()) => { const text = String(error?.message ?? error); return NO_NAME.test(text) || !connected && LOST.test(text); };
/** What a page says when something from the internet did not come. `site` is the one the owner named. */
export function lossWords(error, site = "", connected = linked()) {
  const text = String(error?.message ?? error).replace(/^Error: /, ""); if (!LOST.test(text)) return plainTrouble(text);
  if (!connected) return "I can't reach the internet right now. Check the connection, then try again.";
  if (NO_NAME.test(text)) return site ? `I can't find ${site}. Check the address, or the internet connection.` : "I can't reach the internet right now. Check the connection, then try again.";
  return /fetch failed or timed out/i.test(text) ? `${site || "That site"} did not answer. Check the internet connection, or try again in a minute.` : text;
}
/** The same in the chat, for something that was asked. */
export const notGot = (error, connected = linked()) => { const text = String(error?.message ?? error); return NO_NAME.test(text) || !connected && LOST.test(text) ? "I can't reach the internet right now. Ask me again when the connection is back." : `I couldn't get that. ${troubleNext(text)}`; };
/** What she says over the globe ends with the sources that did not come. With no connection that is one plain sentence. */
export const cutShort = (text, connected = linked()) => connected ? text : text.replace(/(^| )I could not reach (?!your |the internet).+$/, (_, gap) => gap ? " There is no internet right now, so I have no weather or news for it." : "I can't reach the internet right now, so there is nothing new to show here.");
/** The same, for a card beside others that did load: the connection works. */
export const besideOthers = text => NO_NAME.test(text) ? "This source can't be reached right now." : plainTrouble(text).replace(NO_ANSWER, "$1 is not answering right now.");

/**
 * Why there is nothing at all, or null when something loaded, something is
 * still being looked up, or the cards have reasons of their own to give.
 * @param cards [{data, raw}], where raw is the reason as it came
 */
export function reachOf(cards, connected = true) {
  if (!cards.length || cards.some(card => card.data || !card.raw)) return null;
  const reasons = cards.map(card => card.raw);
  if (reasons.some(text => STAY.test(text))) return { kind: "stay" };
  if (noInternet(reasons, connected)) return { kind: "none" };
  if (reasons.every(text => NO_ANSWER.test(text))) return { kind: "one", name: reasons[0].match(NO_ANSWER)[1] };
  return cards.length > 1 && new Set(reasons).size === 1 ? { kind: "same", reason: reasons[0] } : null;
}

/** The picture (NONE-3D-1), the title, the sentence under it, and what she says about it. */
export function reachWords(gap) {
  switch (gap.kind) {
    case "stay": return { picture: "offline", title: "I'm staying offline", words: "You asked me to in Privacy, so nothing is looked up. These work without the internet.", line: "I'm set to stay offline, so there is nothing new to show." };
    case "one": return { picture: "quiet", title: `${gap.name} is not answering`, words: "It may be busy, or the internet may be off. I look again every minute while this page is open. These work without it.", line: `${gap.name} is not answering right now.` };
    case "same": return { picture: "quiet", title: "Nothing to show right now", words: gap.reason, line: gap.reason };
    default: return { picture: "offline", title: "No internet right now", words: "Weather, scores, prices and news need it. I look again every minute while this page is open. These work without it.", line: "I can't reach the internet right now." };
  }
}

/** Three things that need no connection, by the button that opens each. */
export const WITHOUT = Object.freeze([
  { id: "nav-sky", title: "Night sky", line: "The stars above you tonight", icon: "sky" },
  { id: "nav-chess", title: "Chess", line: "Play a game against her", icon: "chess" },
  { id: "nav-words", title: "Dictionary", line: "What words mean, and better ones", icon: "words" },
]);
