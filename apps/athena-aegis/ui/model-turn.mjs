/**
 * One turn of the shared model for work that runs on its own (long jobs,
 * websites). It waits for the model, yields to the owner, and does an
 * interrupted turn again.
 */
const words = error => String(error?.message ?? error);

/**
 * @param host {ask(prompt,{level}), idle(), waiting(), wait(ms)}
 * @param live throws when the work was stopped
 * @param changed called when `item.reason` changes
 */
export function createTurns(host, { live, stopped, changed }) {
  let asking = false;
  async function think(item, prompt, level, cool = false) {
    for (let failures = 0;;) {
      while (!host.idle()) {
        const why = host.waiting();
        if (item.reason !== why) { item.reason = why; changed(); }
        await host.wait(600); live(item);
      }
      if (item.reason) { item.reason = ""; changed(); }
      try {
        asking = true;
        const answer = await host.ask(prompt, cool ? { level, cool } : { level });
        live(item);
        return answer;
      } catch (error) {
        if (error === stopped) throw error;
        live(item);
        if (/cancelled|current generation first/i.test(words(error))) { await host.wait(400); live(item); continue; }
        if (/^(?:Error: )?Aegis/i.test(words(error)) || ++failures === 3) throw error;
        await host.wait(3000 * failures); live(item);
      } finally { asking = false; }
    }
  }
  return Object.freeze({ think, get asking() { return asking; } });
}
