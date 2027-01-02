/**
 * PULSE-TALK-1, SCAN-TALK-1: does what was said about what Last 30 days found,
 * and beside the scanner. The sentences are read in pulse-talk.mjs and
 * scan-talk.mjs, without a model. Read by views-does.mjs when one of them is
 * talked about.
 */
import { pulseTalk } from "./pulse-talk.mjs";
import { scanTalk } from "./scan-talk.mjs";

/** @param {object} app what the app lends, as in views-does.mjs */
export function workTalking(app) {
  const { answerLocally, awake, pulse, scan, root } = app, put = (t, content, words, source, options) => { answerLocally(t, content, words, source, options); return true; };
  async function onPulse(content, t, options, draft) {
    if (!await awake(pulse, t, draft)) return true; const on = pulse.state; if (!on?.topic) return null; const got = pulseTalk(content, on); if (!got) return on.searching && /^\W*(?:what|which|how|read|tell|so|and|anything)\b/i.test(content) && content.length < 50 ? put(t, content, `I'm still asking the sources about ${on.topic}. One moment.`, "last30", options) : null;
    if (got.search) { await app.handlePulseRequest(got.search, content, t, options); return true; }
    if (got.show !== undefined) pulse.show(got.show); if (got.only) pulse.only(got.only); if (got.do === "whole") pulse.whole(); if (got.do === "page") app.page(got.url);
    if (got.do === "tour") { put(t, content, got.say, "last30", { ...options, silent: true }); pulse.tour(); return true; } if (got.do === "stop") pulse.hush();
    return put(t, content, got.say, "last30", options);
  }
  async function onScan(content, t, options, draft) {
    if (!await awake(scan, t, draft)) return true; const got = scanTalk(content, { count: scan.count, phone: app.phone }); if (!got) return null; if (got.said) return put(t, content, scan.said(got.said), "scan", options);
    if (got.look) scan.toLook(got.look); if (got.press) { if (!scan.isOpen) scan.open(); const button = root("scan").querySelector(`[data-scan="${got.press === "camera" && scan.count ? "another" : got.press}"]`), there = button?.checkVisibility(); put(t, content, there || got.press === "ask" ? got.say : "Press Add photos on the page, or take the next one with the camera.", "scan", options); button?.click(); return true; }
    return put(t, content, got.say, "scan", options);
  }

  return Object.freeze({
    /** What follows on the last answer. */
    more: async (content, t, last, options, draft) => last.source === "last30" ? onPulse(content, t, options, draft) : onScan(content, t, options, draft),
  });
}
