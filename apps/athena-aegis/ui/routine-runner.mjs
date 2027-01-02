/**
 * ROUTINE-1: runs a routine when its time comes. The host (ui/app.js) sends
 * each ask through sendMessage, the owner's own door, so nothing here can skip
 * Aegis, a permission or an approval card. The owner always comes first: she
 * waits while they type, talk or use a screen, and their next words end the run.
 */
import { dueRoutines, markDone, openingWords } from "./routines.mjs";

/** Still for this long means an answer and its voice are finished. */
export const QUIET_MS = 2500;
/** Give up on an answer that never settles. An open approval card is not counted. */
export const PATIENCE_MS = 180_000;
/** Time to read an answer nobody spoke. */
export const readingTime = words => Math.min(12_000, Math.max(3_000, words.length * 40));

/**
 * @param {object} host
 *   now()                 the time
 *   wait(ms)              a pause
 *   routines()/save(list) the store
 *   canTell()             a reminder can go into the chat now
 *   canStart()            the owner is not busy with anything
 *   tell(text)            one line in the open chat, spoken when her voice is on
 *   begin(asked)          chooses the chat for a run and returns it
 *   open(chat, text)      her opening line; resolves when it has been said
 *   ask(chat, text)       sends one ask; false when it could not be sent
 *   working()             an answer, its voice or a look-up is under way
 *   deciding()            an approval card is open
 *   answer(chat)          her latest words there
 *   spoke()               her voice is on
 *   mine(chat, count)     nobody but this run has asked anything there
 *   clear()               puts away what the last part opened
 *   failed(chat, step)    says that a part could not be done
 */
export function createRoutineRunner(host) {
  let running = null;

  async function settled(run) {
    for (let still = 0, waited = 0; still < QUIET_MS && waited < PATIENCE_MS; ) {
      await host.wait(250);
      if (run.stopped) return;
      if (host.working()) still = 0; else still += 250;
      if (!host.deciding()) waited += 250;
    }
  }
  async function start(turn) {
    const run = running = { routine: turn.routine, stopped: false };
    try {
      const chat = host.begin(turn.asked);
      let asked = host.asked(chat);
      if (!turn.quiet) await host.open(chat, openingWords(turn, host.now()));
      for (const [index, step] of turn.routine.steps.entries()) {
        if (index) { if (!host.spoke()) await host.wait(readingTime(host.answer(chat))); }
        if (run.stopped || !host.mine(chat, asked)) return "ended";
        if (index) host.clear();
        const sent = await host.ask(chat, step.ask);
        if (run.stopped) return "ended";
        if (sent) asked++; else host.failed(chat, step);
        await settled(run);
      }
      return "done";
    } finally { if (running === run) running = null; }
  }

  return Object.freeze({
    /** Called every few seconds, and when Athena comes back in front. */
    tick() {
      if (running) return null;
      const now = host.now(), { due, passed } = dueRoutines(host.routines(), now);
      if (passed.length) host.save(markDone(host.routines(), passed.map(routine => routine.id), now));
      const told = host.canTell() ? due.filter(turn => turn.routine.kind === "say") : [];
      if (told.length) {
        host.save(markDone(host.routines(), told.map(turn => turn.routine.id), now, true));
        host.tell(told.map(turn => openingWords(turn, now)).join("\n"), told.map(turn => turn.routine.id));
        return null;
      }
      const next = due.find(turn => turn.routine.kind === "ask");
      if (!next || !host.canStart()) return null;
      host.save(markDone(host.routines(), [next.routine.id], now, true));
      return start(next);
    },
    /** The owner asked for it now. Its own time still stands. */
    run(routine) { this.stop(); return start({ routine, at: host.now(), late: false, asked: true, quiet: true }); },
    stop() { if (running) { running.stopped = true; running = null; } },
    get running() { return running?.routine ?? null; },
  });
}
