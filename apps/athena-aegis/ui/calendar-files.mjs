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
/** Windows' own names for the zones people mostly live in. Outlook writes them. */
const WINDOWS = Object.freeze(Object.fromEntries("Hawaiian>Pacific/Honolulu|Alaskan>America/Anchorage|Pacific>America/Los_Angeles|US Mountain>America/Phoenix|Mountain>America/Denver|Central>America/Chicago|Canada Central>America/Regina|Central Standard Time (Mexico)>America/Mexico_City|Eastern>America/New_York|US Eastern>America/Indiana/Indianapolis|SA Pacific>America/Bogota|Atlantic>America/Halifax|Newfoundland>America/St_Johns|E. South America>America/Sao_Paulo|Argentina>America/Argentina/Buenos_Aires|GMT>Europe/London|Greenwich>Atlantic/Reykjavik|W. Europe>Europe/Berlin|Romance>Europe/Paris|Central Europe>Europe/Budapest|Central European>Europe/Warsaw|GTB>Europe/Bucharest|FLE>Europe/Kiev|Turkey>Europe/Istanbul|Israel>Asia/Jerusalem|Egypt>Africa/Cairo|South Africa>Africa/Johannesburg|W. Central Africa>Africa/Lagos|E. Africa>Africa/Nairobi|Russian>Europe/Moscow|Arab>Asia/Riyadh|Arabian>Asia/Dubai|Pakistan>Asia/Karachi|India>Asia/Kolkata|Bangladesh>Asia/Dhaka|SE Asia>Asia/Bangkok|China>Asia/Shanghai|Singapore>Asia/Singapore|Taipei>Asia/Taipei|Tokyo>Asia/Tokyo|Korea>Asia/Seoul|W. Australia>Australia/Perth|AUS Central>Australia/Darwin|Cen. Australia>Australia/Adelaide|E. Australia>Australia/Brisbane|AUS Eastern>Australia/Sydney|New Zealand>Pacific/Auckland".split("|").map(row => { const [name, zone] = row.split(">"); return [name.includes("Time") ? name : `${name} Standard Time`, zone]; })));
/** The clock of a zone this device knows by name, or null. Some programs put the city before or behind a path of their own. */
function clockOf(name) {
  for (const zone of [WINDOWS[name], name, name.split("/").slice(-3).join("/"), name.split("/").slice(-2).join("/")]) if (zone) try { return new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }); } catch { /* not this one */ }
  return null;
}
/** ZONE-NAMES-1: a file that says "New York time" and does not explain when its clocks change is read with what this device knows of it. */
function nameZones(ics, root) {
  const told = new Set(root.getAllSubcomponents("vtimezone").map(zone => String(zone.getFirstPropertyValue("tzid"))));
  for (const [, quoted, bare] of ics.replace(/\r?\n[ \t]/g, "").matchAll(/;TZID=(?:"([^"\r\n]+)"|([^:;"\r\n]+))/gi)) {
    const tzid = quoted ?? bare; if (told.has(tzid) || ICAL.TimezoneService.has(tzid)) continue; told.add(tzid); const clock = clockOf(tzid); if (!clock) continue;
    const shown = at => { const part = Object.fromEntries(clock.formatToParts(at).map(({ type, value }) => [type, +value])); return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second); };
    const made = new ICAL.Timezone({ tzid });
    made.utcOffset = time => { const wall = Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute, time.second), first = wall - (shown(wall) - wall); return (shown(first) - first) / 1000; };
    ICAL.TimezoneService.register(made);
  }
}
/** One calendar's answer as events between two moments, repeats included. */
export function readBatch(batch, from, to) {
  const found = [];
  for (const item of batch.items) {
    let root; try { root = new ICAL.Component(ICAL.parse(item.ics)); } catch { continue; }
    // A file's own time zones, for clocks that change on other days than ours.
    for (const zone of root.getAllSubcomponents("vtimezone")) { try { const made = new ICAL.Timezone(zone); if (made.tzid && !ICAL.TimezoneService.has(made.tzid)) ICAL.TimezoneService.register(made); } catch { /* its times are read as local */ } }
    try { nameZones(String(item.ics), root); } catch { /* read as the time here */ }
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
