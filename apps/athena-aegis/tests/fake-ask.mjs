/** The little of a page that ask-card.mjs needs: every card is written down and answered at once. */
export function fakeAsk(answer, asked = []) {
  const make = tag => ({ tag, style: {}, parts: [], on: {}, setAttribute() {}, append(...parts) { this.parts.push(...parts); }, remove() {}, addEventListener(name, run) { this.on[name] = run; },
    close() { this.on.close?.(); }, showModal() { const row = this.parts.find(part => part.tag === "div"), [keep, go] = row.parts; asked.push(this.parts.filter(part => part.tag === "p").map(part => part.textContent).join("\n\n")); (answer ? go : keep).on.click(); } });
  return { createElement: make, body: make("body") };
}
