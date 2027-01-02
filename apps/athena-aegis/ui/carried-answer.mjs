/**
 * What the app answers by itself because of the lines before: the talks about life, one module for each round, and
 * then the facts of carried.mjs. Read together with quick-answers.mjs, after the home screen: carried.mjs itself is
 * read at the start (withCarried), so nothing that only answers belongs there (tests/later.test.mjs).
 */
import { carriedFacts } from "./carried.mjs";
import { closeTalk } from "./close-talk.mjs";
import { goodAdvice } from "./good-advice.mjs";
import { lifeTurns } from "./life-turns.mjs";
import { nextSteps } from "./next-steps.mjs";
import { closeHome } from "./close-home.mjs";
import { firstTimes } from "./first-times.mjs";
import { whatNow } from "./what-now.mjs";
import { talkOver } from "./talk-over.mjs";
import { straightTalk } from "./straight-talk.mjs";
import { hardNews } from "./hard-news.mjs";
import { goodSense } from "./good-sense.mjs";
import { closeQuarters } from "./close-quarters.mjs";
import { openTalk } from "./open-talk.mjs";
import { faceToFace } from "./face-to-face.mjs";
import { fairShare } from "./fair-share.mjs";
import { inPots } from "./in-pots.mjs";
import { bigSteps } from "./big-steps.mjs";
import { dayByDay } from "./day-by-day.mjs";
import { plainTrouble } from "./plain-trouble.mjs";
import { badDay } from "./bad-day.mjs";
import { grief } from "./grief.mjs";
import { hardPlaces } from "./hard-places.mjs";
import { goodDays } from "./good-days.mjs";
import { signHidden, smallMatters } from "./small-matters.mjs";
import { speech } from "./speeches.mjs";

/** An answer that goes on with the talk, or null. `earlier`: the owner's lines before, oldest first. */
export function carriedAnswer(text, earlier = [], { small = /android/i.test(globalThis.navigator?.userAgent ?? ""), tag = globalThis.navigator?.language ?? "" } = {}) {
  const said = String(text ?? "").replace(/\s+/g, " ").trim(); if (!said || said.length > 120) return null;
  const green = openTalk(text, earlier, "vegan"); if (green) return green;
  return plainTrouble(text, earlier, { tag })
    ?? signHidden(text, earlier)
    ?? closeTalk(text, earlier, { small, tag })
    ?? goodAdvice(text, earlier, { tag })
    ?? lifeTurns(text, earlier, { tag })
    ?? nextSteps(text, earlier, { tag })
    ?? closeHome(text, earlier)
    ?? firstTimes(text, earlier, { tag })
    ?? whatNow(text, earlier, { tag })
    ?? talkOver(text, earlier)
    ?? straightTalk(text, earlier, { tag })
    ?? hardNews(text, earlier, { tag })
    ?? goodSense(text, earlier, { tag })
    ?? closeQuarters(text, earlier)
    ?? openTalk(text, earlier)
    ?? faceToFace(text, earlier)
    ?? fairShare(text, earlier)
    ?? inPots(text, earlier)
    ?? bigSteps(text, earlier)
    ?? dayByDay(text, earlier)
    ?? badDay(text, earlier)
    ?? smallMatters(text, earlier) ?? speech(text, earlier)
    ?? goodDays(text, earlier)
    ?? hardPlaces(text, earlier, { tag }) ?? grief(text, earlier, { tag })
    ?? carriedFacts(text, earlier, { small, tag });
}
