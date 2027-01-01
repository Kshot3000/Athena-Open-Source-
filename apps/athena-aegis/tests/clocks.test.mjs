// CLOCKS-1: a timer can be seen, paused and heard, and there is a stopwatch.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { RINGS, createBell, elapsed, figures, lasted, nameOf, parseStopwatchAsk, pausedAt, planWatch, splitPaused, withPaused } from "../ui/clocks.mjs";
import { deliveryReply, kindReply, listReply, parseReminderCommand, planCancel } from "../ui/athena-reminders.mjs";
import { parseMoveRequest, planMove, toldText } from "../ui/reminder-moves.mjs";
import { parseSettingAsk } from "../ui/settings-asks.mjs";

const NOW = new Date(2026, 11, 23, 11, 30), later = seconds => new Date(+NOW + seconds * 1000);
const row = (id, text, seconds, set = 0) => Object.freeze({ id, text, due: later(seconds).toISOString(), set: later(set).toISOString() });
const PASTA = row("p", "your pasta timer", 600), PLAIN = row("t", "your timer", 1500), MOM = row("m", "call mom", 7200);

test("figures and lengths of time read as people say them", () => {
  assert.deepEqual([598_000, 597_400, 59_000, 400, 0, -5, 3_723_000].map(ms => figures(ms)), ["9:58", "9:58", "0:59", "0:01", "0:00", "0:00", "1:02:03"]);
  assert.equal(figures(61_900, { up: true }), "1:01", "a stopwatch shows the seconds that are over");
  assert.deepEqual([134_000, 60_000, 1000, 0, 3_900_000, 3_723_000].map(lasted), ["2 minutes and 14 seconds", "1 minute", "1 second", "0 seconds", "1 hour and 5 minutes", "1 hour, 2 minutes and 3 seconds"]);
  assert.deepEqual(["your pasta timer", "your timer", "your 5 minute timer", "your wash cycle timer"].map(nameOf), ["Pasta", "", "", "Wash cycle"]);
});

test("a stopwatch is started, read, stopped and lapped in plain words", () => {
  const start = ["start a stopwatch", "Start the stopwatch.", "stopwatch", "time me", "can you time me while I plank", "please start a stop watch", "I need a stopwatch", "start timing"];
  for (const said of start) assert.equal(parseStopwatchAsk(said), "start", said);
  // Without one running, only what names it is about it. A program on this PC is opened, and the clock on the wall is another thing.
  for (const said of ["how long has it been", "lap", "stop", "done", "resume", "open the stopwatch", "launch stopwatch", "what's the time", "time me out", "what is a stopwatch", "make a stopwatch app"]) assert.equal(parseStopwatchAsk(said), null, said);
  const watch = planWatch(null, "start", NOW).watch;
  for (const [said, what] of [["how long has it been?", "read"], ["what's my time", "read"], ["check the stopwatch", "read"], ["lap", "lap"], ["next lap", "lap"], ["stop the stopwatch", "stop"], ["pause the stopwatch", "stop"], ["resume the stopwatch", "go"], ["reset the stopwatch", "reset"], ["clear the stopwatch", "away"]]) assert.equal(parseStopwatchAsk(said, watch), what, said);
  for (const said of ["how long has it been since I called mom", "what's the time", "stop", "what time is it", "reset it", "stop the music"]) assert.equal(parseStopwatchAsk(said, watch), null, said);
  for (const [said, what] of [["stop", "stop"], ["pause it", "stop"], ["go on", "go"], ["reset it", "reset"]]) assert.equal(parseStopwatchAsk(said, watch, true), what, said);
});

test("the stopwatch keeps its time over a stop, and its laps", () => {
  let watch = null; const go = (what, seconds) => { const got = planWatch(watch, what, later(seconds)); watch = got.watch; return got.reply; };
  assert.match(go("stop", 0), /^No stopwatch is running\./); assert.equal(watch, null);
  assert.equal(go("start", 0), "Go. The stopwatch is running."); assert.equal(go("read", 74), "1 minute and 14 seconds so far."); assert.equal(go("lap", 94), "Lap 1: 1 minute and 34 seconds.");
  assert.equal(go("lap", 159), "Lap 2: 1 minute and 5 seconds. 2 minutes and 39 seconds in all."); assert.match(go("start", 160), /^It is running already/);
  assert.equal(go("stop", 164), "Stopped at 2 minutes and 44 seconds.\n- Lap 1: 1 minute and 34 seconds\n- Lap 2: 1 minute and 5 seconds"); assert.equal(elapsed(watch, +later(900)), 164_000, "it stands still");
  assert.equal(go("go", 1000), "Going on from 2 minutes and 44 seconds."); assert.equal(elapsed(watch, +later(1010)), 174_000); assert.equal(go("reset", 1010), "Back to zero, and running."); assert.match(go("away", 1012), /^The stopwatch is gone\./); assert.equal(watch, null);
});

test("a timer is paused and goes on with what was left", () => {
  let list = [PASTA, PLAIN, MOM], paused = [], about = null, now = NOW;
  const say = (said, seconds) => {
    now = later(seconds); const open = withPaused(list, paused, now), command = parseMoveRequest(said, now, about, open); assert.ok(command, said);
    const plan = planMove(open, command, now, about); if (plan.ok) ({ reminders: list, paused } = splitPaused(plan.reminders)); about = plan.about; return plan.reply;
  };
  assert.equal(say("pause the pasta timer", 60), "Your pasta timer is paused, with 9 minutes left."); assert.deepEqual(list, [PLAIN, MOM]); assert.deepEqual(paused, [{ id: "p", text: "your pasta timer", left: 540_000, total: 600_000 }]);
  assert.equal(say("resume", 360), "Your pasta timer goes on: 9 minutes, until 11:45 am."); assert.deepEqual(paused, []);
  const on = list.find(r => r.id === "p"); assert.equal(on.due, later(900).toISOString()); assert.equal(Date.parse(on.due) - Date.parse(on.set), 600_000, "how much has run down still shows");
  // Two run, so she asks. All of them at once works too.
  about = null; assert.match(say("pause the timer", 361), /^Which one: /); assert.match(say("pause all timers", 362), /^Paused:\n- your pasta timer, 8 minutes and 58 seconds left\n- your timer, 19 minutes left$/); assert.deepEqual(list, [MOM]);
  assert.match(say("resume the timers", 400), /^They go on:/); assert.equal(paused.length, 0);
  about = null; assert.match(say("resume the pasta timer", 401), /^Your pasta timer is running, 9 minutes left\.$/);
  // Started over, a paused one runs again from its full length.
  say("pause the pasta timer", 402); assert.match(say("restart the pasta timer", 403), /10 minutes left/); assert.equal(paused.length, 0);
  // Only a timer can be paused.
  for (const said of ["pause the music", "hold it", "resume", "continue the story", "pause my dentist reminder"]) assert.equal(parseMoveRequest(said, NOW, null, list), null, said);
});

test("a paused timer is told as paused, cancelled, and brought back", () => {
  const held = { id: "p", text: PASTA.text, ...pausedAt(PASTA, later(60)) }, open = withPaused([MOM], [held], later(90));
  assert.equal(kindReply(open, "timer", "", later(90)).reply, "Your pasta timer is paused, with 9 minutes left."); assert.match(listReply(open, later(90)), /- paused: your pasta timer, 9 minutes left/);
  assert.match(kindReply(withPaused([PLAIN], [held], later(90)), "timer", "", later(90)).reply, /^2 timers are set:\n- your pasta timer, 9 minutes left \(paused\)\n- your timer/);
  const gone = planCancel(open, "", later(90), "timer"); assert.equal(gone.reply, "Cancelled: your pasta timer."); assert.deepEqual(gone.reminders, [MOM]);
  // However long it takes to say so.
  const back = planMove([MOM], { action: "back" }, later(4000), { kind: "dropped", rows: [gone.removed] }); assert.equal(back.reply, "Put back, with 9 minutes left. It is still paused."); assert.deepEqual(splitPaused(back.reminders).paused, [held]);
  assert.equal(withPaused([MOM], [], NOW).length, 1);
});

test("a finished timer says so, and “snooze” still knows it", () => {
  assert.equal(deliveryReply(PASTA, later(601)), "Your pasta timer is done."); assert.equal(toldText("Your pasta timer is done."), "Your pasta timer"); assert.equal(toldText("Your timer is done."), "Your timer");
  const late = deliveryReply(PASTA, later(9000), later(8000)); assert.equal(late, "Your pasta timer was done today at 11:40 am, while Athena was closed."); assert.equal(toldText(late), "Your pasta timer");
  assert.equal(toldText("Your work is done."), ""); assert.equal(deliveryReply(MOM, later(7201)), "You asked me to remind you: Call mom.");
});

test("the bell rings until it is stopped, waits while she speaks, and is short when her window is away", () => {
  let clock = 0, next = null, still = false, away = false, strokes = 0;
  const bell = createBell({ strike: () => strokes++, still: () => still, away: () => away, now: () => clock || 1, wait: (act, ms) => (next = { act, ms }), clear: () => { next = null; } });
  const run = ms => { const end = clock + ms; while (next && clock + next.ms <= end) { const { act, ms: by } = next; clock += by; next = null; act(); } clock = end; };
  clock = 1; bell.ring("timer"); assert.equal(strokes, 1); run(10_000); assert.equal(strokes, 4); still = true; run(6400); assert.equal(strokes, 4); still = false; run(200_000); assert.equal(bell.ringing, false); assert.ok(strokes < 1 + RINGS.timer / RINGS.every + 1);
  strokes = 0; bell.ring("alarm"); run(100_000); assert.ok(bell.ringing, "an alarm rings longer"); assert.equal(bell.stop(), true); const heard = strokes; run(60_000); assert.equal(strokes, heard); assert.equal(bell.stop(), false);
  away = true; strokes = 0; bell.ring("alarm"); run(200_000); assert.ok(strokes <= 1 + RINGS.away / RINGS.every, String(strokes));
});

test("her next reminder is one answer, and “be quiet” is about her voice", () => {
  for (const said of ["when is my next reminder", "what's my next alarm"]) assert.equal(parseReminderCommand(said, NOW)?.next, true, said);
  for (const said of ["what are my reminders", "when is my next timer"]) assert.equal(parseReminderCommand(said, NOW)?.next, undefined, said);
  for (const said of ["be quiet", "stop talking", "please be quiet", "hush", "shush"]) assert.deepEqual(parseSettingAsk(said), { set: "aloud", to: false }, said);
  for (const said of ["stop talking about work", "be quiet at night", "is it quiet there"]) assert.equal(parseSettingAsk(said), null, said);
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  // A stop word also ends the bell, and what she says of a timer comes after its first stroke.
  assert.equal(app.split("if(isStop(text))bell.stop();").length, 3); assert.match(app, /if\(rings\)setTimeout\(say,1200\);else say\(\);/);
});

test("CLOCK-3D-1 and CODE-3D-1: each picture is made, used and light, and the orb keeps its light in high contrast", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs"), at = path => new URL(`../${path}`, import.meta.url), read = path => readFileSync(at(path), "utf8"), made = read("release/abilities/pieces.py");
  for (const [folder, sheet] of [["clock", "ui/clocks.css"], ["code", "ui/qr.css"]]) for (const file of readdirSync(at(`ui/assets/${folder}`))) { assert.ok(read(sheet).includes(`./assets/${folder}/${file}`), file); assert.ok(made.includes(`def ${folder}_${file.replace(".webp", "")}()`), file); assert.ok(statSync(at(`ui/assets/${folder}/${file}`)).size < 8000, file); }
  for (const kind of ["wifi", "link", "phone", "contact", "text"]) assert.ok(read("ui/qr.css").includes(`[data-qr-kind=${kind}] {--thing:`), kind);
  assert.match(read("ui/contrast.css"), /body button:not\(\.oly-orb,\.oly-touch,/);
});
