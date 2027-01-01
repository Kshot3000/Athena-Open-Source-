/**
 * AGREEMENT-1: the window with the user agreement (agreement.mjs says when it stands there).
 */
import { DATED, SECTIONS, SHORT, TITLE } from "./agreement-text.mjs";

/** @param {{ waiting(): boolean, agreed(): void }} host */
export function createAgreementView(dialog, host) {
  const part = name => dialog.querySelector(`[data-agree="${name}"]`), page = dialog.ownerDocument;
  const make = (tag, text) => { const node = page.createElement(tag); node.textContent = text; return node; };
  part("short").append(...SHORT.map(text => make("li", text)));
  part("whole").append(make("h3", TITLE), make("p", `${DATED}. This whole text is what counts. The short lines above only help you read it.`),
    ...SECTIONS.flatMap(({ title, text, strong }, at) => [make("h4", `${at + 1}. ${title}`), ...text.map(words => { const line = make("p", words); if (strong) line.className = "agree-strong"; return line; })]));

  function open() {
    part("close").hidden = host.waiting();
    part("ask").hidden = !host.waiting();
    if (!dialog.open) { dialog.showModal(); part("whole").scrollTop = 0; }
  }
  part("yes").addEventListener("click", () => { host.agreed(); dialog.close(); });
  part("read").addEventListener("click", () => { part("whole").scrollIntoView({ block: "start" }); part("whole").focus({ preventScroll: true }); });
  part("close").addEventListener("click", () => dialog.close());
  // Escape, a back gesture or another window that tidies up does not stand for a yes.
  dialog.addEventListener("cancel", event => { if (host.waiting()) event.preventDefault(); });
  dialog.addEventListener("close", () => { if (host.waiting()) open(); });
  return Object.freeze({ open });
}
