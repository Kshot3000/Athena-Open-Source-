/**
 * LINK-TALK-1: does what was said about linking the email, the calendar, the
 * smart home, other devices, other programs and add-ons. The sentences are read
 * in link-talk.mjs, without a model. Read by views-does.mjs when one of them is
 * spoken of. It opens a page; to link and to unlink stay a press there.
 */
import { nearTo } from "./near-talk.mjs";
import { linkTalk } from "./link-talk.mjs";

const OF = { mail: "mail", calendar: "calendar", home: "home", connection: "links", addon: "addons", privacy: "offline", access: "devices" };
const SOURCE = { mail: "mail", calendar: "calendar", home: "home", links: "connection", addons: "addon", devices: "access" };
/** Words that say the talk is about linking, and not about a letter, an event or a lamp. */
const ASKED = /\b(?:connect\w*|link(?:ed|ing)?|hook(?:ed)? up|pair(?:ed)?|sync(?:ed)?|set up|sign in|log ?in|app password|token|mcp|home assistant|ics|ical)\b/i;
const SAID = /\b(?:is linked|linked yet|Linked now|linked there|be linked|can't be linked|normal password|16 letters|I can only read|Which one is it|Connect them once|app password|paste (?:it|that|them)|not linked to your home|connections are open|Show a code|same Wi-Fi|Home Assistant)\b/i;

/** @param {object} app what the app lends: the pages and what is linked, and how an answer is written down */
export function linkTalking(app) {
  const { answerLocally, mail, book, calendar, home, homeView, runner, linksView, addons, addonsView, share, root, phone } = app;
  /** What was spoken of a moment ago, when it was about linking. */
  function spoken(t, content) {
    const near = nearTo(t, Object.keys(OF)); if (!near) return { area: "", asks: [] };
    const area = OF[near.message.source], at = t.messages.indexOf(near.message), asks = t.messages.slice(Math.max(0, at - 5)).filter(m => m.role === "user").map(m => String(m.content ?? "")), last = asks.at(-1 - t.messages.slice(at + 1).filter(m => m.role === "user").length) ?? "", hers = String(near.message.content ?? "");
    if (area === "offline") return { area: /\boff ?line\b|\binternet\b/i.test(last) ? area : "", asks };
    return { area: area === "links" || area === "addons" || /\b(?:unlink|disconnect|unpair)\b/i.test(content) || ASKED.test(last) && (area !== "devices" || /phone|pc|computer|device|tablet|laptop/i.test(asks.join(" "))) || SAID.test(hers) ? area : "", asks };
  }
  function show(open, service) {
    if (open === "mail") void (service && !mail.account ? mail.link(service) : mail.account ? mail.link() : mail.open()); else if (open === "calendar") calendar.link(service); else if (open === "home") homeView.open(); else if (open === "links") linksView.open(); else if (open === "addons") addonsView.open();
    else if (open === "devices") { root("nav-memory").click(); root("memory-share").scrollIntoView({ block: "start" }); root(phone ? "share-enter-code" : "share-show-code")?.focus({ preventScroll: true }); }
  }
  return Object.freeze({
    /** @returns {Promise<true|string|null>} true when it was answered, or the sentence as the readers after this one know it */
    async hear(content, t, options) {
      const { area, asks } = spoken(t, content), now = async () => { if (!mail.account) await mail.load().catch(() => {}); if (!addons.catalog.length) await addons.browse().catch(() => {}); return linkTalk(content, { area, asks, phone, mail: mail.account?.address ?? "", calendars: book.links.map(link => link.name), home: home.status.linked, links: runner.connections.map(link => link.name), devices: share.devices().map(device => device.name), addons: addons.installed.map(addon => addon.name), offered: addons.catalog }); };
      if (!linkTalk(content, { area, asks, phone })) return null;
      const got = await now(); if (!got || typeof got === "string") return got;
      answerLocally(t, content, got.say, SOURCE[got.area] ?? "connection", options); if (got.open) show(got.open, got.service); return true;
    },
  });
}
