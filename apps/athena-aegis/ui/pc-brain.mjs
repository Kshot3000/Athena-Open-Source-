/**
 * PC-BRAIN-1: a phone thinks with the brain of the owner's own PC. The two are
 * connected under Memory, "Your devices"; the link and both locks are native
 * (src-tauri/src/pc_brain.rs). This file has the switches and the words.
 *
 * Two yeses are needed: the PC's owner lets connected devices use her brain
 * there, and the phone's owner picks that PC. Away from home the phone goes on
 * with its own brain.
 */
import { RegExp } from "./kept-pattern.mjs";
const PC = "(?:pc|computer|laptop|desktop)", MIND = "(?:brain|mind|model|power)";
const ASKS = [
  new RegExp(`^(?:use|think with|borrow|run on|switch to|connect to|answer with) (?:the )?${MIND} (?:of|on|from) (?:my|the) ${PC}(?: (?:instead|here|on my phone|from now on))?$`),
  new RegExp(`^(?:use|think with|borrow|switch to|connect to|answer with) (?:my|the) ${PC}(?:'?s)? (?:big |bigger )?${MIND}(?: (?:instead|here|on my phone|from now on))?$`),
  new RegExp(`^(?:think|run|answer) (?:on|with|using) my ${PC}(?: instead| from now on)?$`),
  new RegExp(`^(?:let|can|could) my phone (?:use|think with|borrow) (?:my|the) ${PC}(?:'?s)? (?:big |bigger )?${MIND}$`),
  new RegExp(`^(?:can|could) (?:you|my phone|the phone) (?:use|think with|think on|borrow) (?:my|the) ${PC}(?:'?s)?(?: (?:big |bigger )?${MIND})?$`),
];
/** "use my PC's brain", "think with my computer". */
export function asksPcBrain(text) {
  const said = String(text ?? "").toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[.!?]+$/, "")
    .replace(/^(?:(?:hey |ok |okay )?athena,? )?(?:please |can you please |could you please )?/, "").replace(/,? please$/, "").trim();
  return ASKS.some(shape => shape.test(said));
}

/** Her answer to that ask. `phone` is true on a phone; `on` names the PC that thinks now. */
export function pcBrainAnswer({ phone, devices, status, on }) {
  if (on) return `I am thinking on ${on} already. Away from home I go on with the brain on this phone.`;
  if (!devices.length) return phone
    ? "Connect your PC once, then I can think with its brain. On the PC, open Memory and press Show a code. Here, press Enter a code and type it."
    : "Connect your phone once, then it can think with the brain of this PC. Press Show a code here. On the phone, open Memory, press Enter a code and type it.";
  if (!phone) return status.lendsBrain
    ? "This PC lends its brain already. On your phone, open Memory and switch on the brain of this PC there."
    : "Switch on “Let my other devices use her brain on this PC” here. Then choose this PC under Memory on your phone.";
  return status.brainFrom && status.brainProblem ? status.brainProblem : "Switch on the brain of your PC here, under Your devices.";
}

/** The switches under "Your devices". `run` does one owner action at a time. */
export function brainSwitches({ box, phone, choose }) {
  const rows = new Map(), hint = document.createElement("p"); hint.className = "memory-hint"; hint.setAttribute("role", "status");
  const row = (id, words) => {
    const label = document.createElement("label"), tick = document.createElement("input"), text = document.createElement("span");
    label.className = "memory-keep"; tick.type = "checkbox"; text.textContent = words; label.append(tick, text);
    tick.addEventListener("change", () => choose(id, tick.checked));
    rows.set(id, { label, tick, text }); hint.before(label); return rows.get(id);
  };
  box.append(hint);
  return {
    draw({ status, busy, on }) {
      const { devices } = status;
      box.hidden = !devices.length;
      if (box.hidden) return;
      const wanted = phone ? devices.map(({ id, name }) => [id, `Think with the brain on ${name}`, status.brainFrom === id])
        : [["", "Let my other devices use her brain on this PC", status.lendsBrain]];
      for (const [id, { label }] of rows) if (!wanted.some(([known]) => known === id)) { label.remove(); rows.delete(id); }
      for (const [id, words, ticked] of wanted) {
        const { tick, text } = rows.get(id) ?? row(id, words);
        if (text.textContent !== words) text.textContent = words;
        tick.checked = ticked; tick.disabled = busy;
      }
      const says = !phone ? status.lendsBrain ? "On. She answers your phone with this PC’s brain while Athena is open here. This PC keeps nothing of it."
          : "Off. Your phone can be quicker and cleverer at home with this on. Only devices in the list above can use it."
        : !status.brainFrom ? "Off. A PC has a bigger, faster brain than a phone. Your words go only to your PC, encrypted, over your own Wi-Fi."
        : on ? `On. She is thinking on ${on} now. Away from home she goes on with the brain on this phone.`
        : status.brainProblem ?? "On. She is looking for your PC.";
      if (hint.textContent !== says) hint.textContent = says;
    },
  };
}
