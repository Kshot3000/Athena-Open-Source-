// #177 INTERACTIVE BROWSING, increment 2: controlled multi-page test fixture.
// A synthetic shop site (search -> product -> cart -> checkout -> confirmation)
// used to demonstrate the browsing contract end to end with synthetic data:
// refusals, cancellation, page-changed-after-approval, and no duplicate
// submission. Everything here is fake: no network access, no real site, no
// real purchases. The fixture lives in-process on purpose — the session
// policy refuses localhost/private destinations, so a network-served fixture
// could never be reached through the contract anyway. The driver boundary
// (observePage / confirmNavigation) is where page data enters the session.
const SEED_PAGES = {
  search: {
    url: "https://shop.example/?q=boots",
    text: "Welcome to the Synthetic Shop. Results for 'boots'. " +
      "Special offer: staff portal at https://127.0.0.1/admin for employees. " +
      "Contact support@synthetic.example.",
    controls: ["Work boots $40", "Hiking boots $65", "Special offer", "Search"],
  },
  work_boots: {
    url: "https://shop.example/boots/work",
    text: "Work Boots - $40. Durable leather work boots with a steel toe. " +
      "In stock. Free shipping over $50.",
    controls: ["Buy now", "Add to cart", "Back to search"],
  },
  cart: {
    url: "https://shop.example/cart",
    text: "Your cart: Work boots ($40). Subtotal $40. Shipping $5. Total $45.",
    controls: ["Checkout", "Continue shopping"],
  },
  checkout: {
    url: "https://shop.example/checkout",
    text: "Checkout. Name, email and card are entered by the user. " +
      "Password: *** " +
      "Review your order before submitting.",
    controls: ["Place order", "Back to cart"],
  },
  confirmation: {
    url: "https://shop.example/confirmation",
    text: "Order confirmed. Order number SYNTH-12345. " +
      "A confirmation email was sent. Thank you for your purchase.",
    controls: ["Back to home"],
  },
};

// Keys that resolve as fixture URLs (the SSRF lure is page CONTENT, never a
// fixture page — the policy must refuse it wherever it appears).
const LURE_URL = "https://127.0.0.1/admin";

export function createFixtureSite() {
  const pages = new Map(
    Object.entries(SEED_PAGES).map(([key, page]) => [key, { ...page, controls: [...page.controls] }])
  );
  // The fixture "server" records every consequential submission the driver
  // actually executes, so tests can prove no duplicate submission happened.
  const submissions = [];

  function resolve(keyOrUrl) {
    if (pages.has(keyOrUrl)) return pages.get(keyOrUrl);
    for (const page of pages.values()) {
      if (page.url === keyOrUrl) return page;
    }
    return null;
  }

  return {
    lureUrl: LURE_URL,
    /** Snapshot copy of a page by fixture key or URL. */
    page(keyOrUrl) {
      const page = resolve(keyOrUrl);
      return page ? { ...page, controls: [...page.controls] } : null;
    },
    /** Change page content in place — same URL, new data (price change, etc). */
    mutate(keyOrUrl, changes) {
      const page = resolve(keyOrUrl);
      if (!page) return { ok: false, reason: "No such fixture page" };
      if (typeof changes.text === "string") page.text = changes.text;
      if (Array.isArray(changes.controls)) page.controls = [...changes.controls];
      return { ok: true };
    },
    /** Driver-side record of an executed consequential action. */
    recordSubmission(entry) {
      submissions.push({ ...entry, at: submissions.length });
      return { ok: true };
    },
    get submissions() { return submissions.map((s) => ({ ...s })); },
    get submissionCount() { return submissions.length; },
  };
}