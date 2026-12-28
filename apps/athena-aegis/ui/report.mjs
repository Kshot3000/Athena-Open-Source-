// PLAY-REPORT-1: "Report" under an answer, on a phone. Google Play wants a way
// to report what an AI wrote without leaving the app. The window shows all that
// leaves, and nothing leaves before Send (src-tauri/src/report.rs).
const REASONS = [
  ["offensive", "It is hateful or offensive"],
  ["sexual", "It is sexual"],
  ["danger", "It could hurt someone"],
  ["wrong", "It is wrong or misleading"],
  ["other", "Something else"],
];

/** The window of one report. `send` hands it to the native side. */
export function createReport(doc, send) {
  const make = (tag, set = {}, ...inside) => { const node = Object.assign(doc.createElement(tag), set); node.append(...inside); return node; };
  const dialog = make("dialog", { id: "report-dialog", className: "about-dialog document-dialog report-dialog" });
  dialog.setAttribute("aria-labelledby", "report-title");
  const close = make("button", { type: "button", textContent: "×" });
  close.setAttribute("aria-label", "Close");
  const reasons = make("fieldset", {}, make("legend", { textContent: "What is wrong with it?" }),
    ...REASONS.map(([value, words]) => make("label", {}, make("input", { type: "radio", name: "report-reason", value }), " ", make("span", { textContent: words }))));
  const note = make("textarea", { id: "report-note", rows: 2, maxLength: 1000 });
  const box = make("input", { type: "checkbox" }), said = make("blockquote", { translate: false, tabIndex: 0 });
  const status = make("p"), go = make("button", { type: "button", className: "dialog-done", textContent: "Send report" });
  status.setAttribute("role", "status");
  dialog.append(make("div", { className: "dialog-head" }, make("h2", { id: "report-title", textContent: "Report this answer" }), close),
    reasons, make("label", { htmlFor: "report-note", textContent: "Anything to add? (optional)" }), note,
    make("label", {}, box, " ", make("span", { textContent: "Send her answer with it" })), said,
    make("p", { className: "report-goes", textContent: "This goes to the makers of Athena, through Google Forms. Your name, your question and the rest of the chat are not sent." }),
    status, make("div", { className: "skill-actions" }, go));
  doc.body.append(dialog);
  let answer = "", busy = false, turn = 0;
  const chosen = () => dialog.querySelector("[name=report-reason]:checked")?.value ?? "";
  const refresh = () => { go.disabled = busy || !chosen(); said.hidden = !box.checked; };
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("change", refresh);
  go.addEventListener("click", async () => {
    if (busy || !chosen()) return;
    const mine = turn;
    busy = true; status.textContent = "Sending…"; refresh();
    try {
      await send({ reason: chosen(), note: note.value, answer: box.checked ? answer : "" });
      if (mine !== turn) return;
      status.textContent = "Thank you. Your report was sent.";
      go.hidden = true;
    } catch (error) { if (mine === turn) status.textContent = String(error?.message ?? error); }
    finally { if (mine === turn) { busy = false; refresh(); } }
  });
  return {
    open(text) {
      turn++; answer = text; busy = false; go.hidden = false; note.value = status.textContent = "";
      for (const one of dialog.querySelectorAll("[name=report-reason]")) one.checked = false;
      box.checked = true; said.textContent = text; refresh();
      dialog.showModal();
    },
  };
}
