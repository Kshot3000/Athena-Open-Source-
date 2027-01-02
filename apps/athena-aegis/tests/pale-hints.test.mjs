// PALE-1: what belongs on a page stands there pale until it is written, and never in the saved file.
import assert from "node:assert/strict";
import { test } from "node:test";
import { layoutInvoice } from "../ui/invoice-layout.mjs";
import { cleaned as invoice } from "../ui/invoice-store.mjs";
import { HINTS, LOOKS, layoutResume, withHints } from "../ui/resume-layout.mjs";
import { cleaned } from "../ui/resume-store.mjs";

const measure = (text, font, size) => text.length * size * .5, said = (ops, pale) => ops.filter(op => op.t === "text" && !!op.pale === pale).map(op => op.text);
test("a resume with its first lines shows pale where the rest goes, in every look", () => {
  for (const look of Object.keys(LOOKS)) {
    const mine = cleaned({ title: "Cashier", phone: "555 0100", look, jobs: [{}], schools: [{}] }), { resume, pale } = withHints(mine), pages = layoutResume(resume, { measure, pale });
    assert.equal(pages.length, 1); assert.deepEqual(said(pages[0], false), ["Cashier", "555 0100"], look);
    for (const words of [HINTS.name, HINTS.about, "EXPERIENCE", HINTS.jobs[0].role, HINTS.skills]) assert.ok(said(pages[0], true).includes(words), words);
    assert.deepEqual(layoutResume(mine, { measure }).flat().filter(op => op.pale), [], "the file has none");
  }
});
test("from the first job, school or sentence on, the page is what will be saved", () => {
  for (const more of [{ about: "Quick." }, { jobs: [{ role: "Cashier" }] }, { schools: [{ at: "Springfield High" }] }]) { const mine = cleaned({ name: "Ann", ...more }); assert.deepEqual(withHints(mine), { resume: mine, pale: [] }); }
  assert.ok(withHints(cleaned({ name: "Ann" }), text => `«${text}»`).resume.jobs[0].at === "«Company»", "in the app's language");
});
test("an invoice for somebody shows its table pale until the first line, and the file does not", () => {
  const mine = invoice({ to: "Bob Stone" }, { today: "2027-01-02" }), shown = layoutInvoice(mine, { measure, hints: true }).flat(), saved = layoutInvoice(mine, { measure }).flat();
  assert.ok(said(shown, false).includes("Bob Stone")); for (const words of ["Your name or business", "Description", "What"]) assert.ok(said(shown, true).includes(words), words);
  assert.deepEqual(saved, shown.filter(op => !op.pale).map((op, at) => ({ ...op, y: saved[at].y })));
  const done = invoice({ to: "Bob", from: "Ann", lines: [{ what: "Lawn", many: "1", each: "40" }] }, { today: "2027-01-02" }); assert.deepEqual(layoutInvoice(done, { measure, hints: true }), layoutInvoice(done, { measure }));
});
