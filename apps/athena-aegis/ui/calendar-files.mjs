/**
 * Linked calendars: their files read into events, and written. It brings the
 * iCalendar reader with it, so it is only read when a calendar is linked
 * (calendar-book.mjs). Pure, like calendar-source.mjs.
 */
import { dayKey, ruleLine } from "./calendar-repeats.mjs";
import { LIMITS, line } from "./calendar-source.mjs";
import ICAL from "./vendor/ical/ical.min.js";

const DAY = 86_400_000;
/** An event's time as this device's own clock shows it. */
const local = time => (time.isDate ? new Date(time.year, time.month - 1, time.day) : time.toJSDate());
/** One calendar's answer as events between two moments, repeats included. */
export function readBatch(batch, from, to) {
  const found = [];
  for (const item of batch.items) {
    let root; try { root = new ICAL.Component(ICAL.parse(item.ics)); } catch { continue; }
    // A file's own time zones, for clocks that change on other days than ours.
    for (const zone of root.getAllSubcomponents("vtimezone")) { try { const made = new ICAL.Timezone(zone); if (made.tzid && !ICAL.TimezoneService.has(made.tzid)) ICAL.TimezoneService.register(made); } catch { /* its times are read as local */ } }
    const parts = root.getAllSubcomponents("vevent"), changed = new Map();
    for (const part of parts) if (part.hasProperty("recurrence-id")) { const uid = part.getFirstPropertyValue("uid"); changed.set(uid, [...changed.get(uid) ?? [], part]); }
    for (const part of parts) {
      if (found.length >= LIMITS.shown) return found;
      try {
        const uid = part.getFirstPropertyValue("uid");
        if (part.hasProperty("recurrence-id") && parts.some(p => p !== part && !p.hasProperty("recurrence-id") && p.getFirstPropertyValue("uid") === uid)) continue;
        const event = new ICAL.Event(part, { strictExceptions: false, exceptions: changed.get(uid) ?? [] });
        const add = (e, start, end) => {
          const [a, b] = [local(start), local(end)]; const last = b > a ? b : new Date(a.getTime() + (start.isDate ? DAY : 0));
          if (!(a < to && (last > from || a >= from)) || String(e.component.getFirstPropertyValue("status")).toUpperCase() === "CANCELLED") return;
          found.push(Object.freeze({ id: `${batch.link}|${batch.calendar}|${e.uid}|${a.getTime()}`, title: line(e.summary, LIMITS.title) || "Busy", place: line(e.location, LIMITS.place), start: a, end: last, allDay: start.isDate, source: "linked", calendar: batch.name, color: batch.color, link: batch.link, at: batch.calendar, href: item.href, etag: item.etag, ics: item.ics,
            repeats: event.isRecurring(), guests: e.component.hasProperty("attendee") || e.component.hasProperty("organizer"), free: String(e.component.getFirstPropertyValue("transp")).toUpperCase() === "TRANSPARENT", write: batch.write && !!item.href && !!item.etag }));
        };
        if (!event.isRecurring()) { add(event, event.startDate, event.endDate); continue; }
        const steps = event.iterator(); let next, n = 0;
        // Old daily events are stepped through from their first day.
        while (n++ < 20_000 && (next = steps.next())) { if (local(next) >= to) break; const one = event.getOccurrenceDetails(next); add(one.item, one.startDate, one.endDate); if (found.length >= LIMITS.shown) break; }
      } catch { /* one odd event does not hide the rest */ }
    }
  }
  return found;
}
function setTimes(part, when) {
  for (const [name, date] of [["dtstart", when.start], ["dtend", when.end]]) {
    part.removeAllProperties(name); const time = when.allDay ? ICAL.Time.fromDateString(dayKey(date)) : ICAL.Time.fromJSDate(date, !when.every);
    part.addPropertyWithValue(name, time);
  }
  part.removeAllProperties("duration");
}
const file = root => `${root.toString().replace(/\r?\n/g, "\r\n")}\r\n`;
/** The file for a new event in a linked calendar. One that repeats keeps its hour as the clock on the wall shows it, also after the clocks change. */
export function newFile(event, uid, now) {
  const root = new ICAL.Component("vcalendar"), part = new ICAL.Component("vevent");
  root.addPropertyWithValue("version", "2.0"); root.addPropertyWithValue("prodid", "-//Athena//Calendar//EN");
  part.addPropertyWithValue("uid", uid); part.addPropertyWithValue("dtstamp", ICAL.Time.fromJSDate(now, true)); part.addPropertyWithValue("summary", event.title);
  if (event.place) part.addPropertyWithValue("location", event.place);
  setTimes(part, event); if (event.every) part.addPropertyWithValue("rrule", ICAL.Recur.fromString(ruleLine(event))); root.addSubcomponent(part); return file(root);
}
/** The same event at another time, everything else in it kept. */
export function movedFile(event, when, now, words = null) {
  const root = new ICAL.Component(ICAL.parse(event.ics)), part = root.getFirstSubcomponent("vevent"); setTimes(part, when);
  if (words && words.title !== event.title) part.updatePropertyWithValue("summary", words.title);
  if (words && words.place !== event.place) { if (words.place) part.updatePropertyWithValue("location", words.place); else part.removeAllProperties("location"); }
  part.updatePropertyWithValue("sequence", (Number(part.getFirstPropertyValue("sequence")) || 0) + 1); part.updatePropertyWithValue("dtstamp", ICAL.Time.fromJSDate(now, true)); return file(root);
}
