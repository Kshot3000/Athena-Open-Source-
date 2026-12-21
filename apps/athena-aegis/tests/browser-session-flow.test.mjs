// #177 INTERACTIVE BROWSING, increment 2: the demo flow on a controlled
// fixture. Drives the session contract through a synthetic multi-page shop
// (tests/browser-fixture.mjs) and proves the four behaviours the issue asks
// for: refusal (SSRF lure in page content cannot move the session),
// cancellation (owner Stop kills pending approvals), page-changed-after-
// approval (same-URL content mutation and away-and-back navigation both
// expire an approval), and no duplicate submission (one approval executes
// exactly once; the fixture server records every real submission).
import test from "node:test";
import assert from "node:assert/strict";
import { createBrowserSession } from "../ui/browser-session.mjs";
import { createFixtureSite } from "./browser-fixture.mjs";

// Harness helper: what a real driver does when executeApproved succeeds —
// run the command, record it with the fixture server, land on the next page.
function driverRun(site, session, run) {
  site.recordSubmission({
    action: run.command.action,
    target: run.command.target,
    destination: run.command.destination,
  });
  return run;
}

test("fixture multi-page flow: search -> product -> cart -> checkout -> confirmation", () => {
  const site = createFixtureSite();
  const s = createBrowserSession();
  const search = site.page("search");
  const work = site.page("work_boots");
  const cart = site.page("cart");
  const checkout = site.page("checkout");
  const confirm = site.page("confirmation");

  // Search page opens; the model reads it as untrusted data.
  assert.equal(s.request("open", { url: search.url }).ok, true);
  s.observePage(search);
  const seen = s.request("inspect", {});
  assert.equal(seen.ok, true);
  assert.equal(seen.trusted, false);
  assert.match(seen.text, /UNTRUSTED/);
  assert.ok(seen.controls.includes("Work boots $40"));

  // Follow a read-only product link; the driver lands after a public hop.
  const follow = s.request("follow_link", { target: "Work boots $40" });
  assert.equal(follow.step, "execute");
  assert.equal(s.confirmNavigation(work.url).ok, true);
  s.observePage(site.page("work_boots"));

  // Add to cart is not consequential: executes directly.
  const add = s.request("click", { target: "Add to cart" });
  assert.equal(add.step, "execute");

  // The cart page: "Checkout" is consequential by label heuristic, so the
  // owner sees the exact action and destination before it runs.
  assert.equal(s.request("open", { url: cart.url }).ok, true);
  s.observePage(site.page("cart"));
  const toCheckout = s.request("click", { target: "Checkout" });
  assert.equal(toCheckout.approvalRequired, true);
  assert.equal(toCheckout.approval.destination, cart.url);
  assert.match(toCheckout.approval.exactAction, /Checkout/);
  assert.equal(s.approve(toCheckout.approval.fingerprint).ok, true);
  const runCheckout = s.executeApproved(toCheckout.approval.fingerprint);
  assert.equal(runCheckout.ok, true);
  assert.equal(s.confirmNavigation(checkout.url).ok, true);
  s.observePage(site.page("checkout"));

  // Place order: the one consequential action of the flow, owner-approved.
  const place = s.request("click", { target: "Place order" });
  assert.equal(place.approvalRequired, true);
  assert.match(place.approval.exactAction, /Place order/);
  assert.equal(s.approve(place.approval.fingerprint).ok, true);
  const runOrder = s.executeApproved(place.approval.fingerprint);
  assert.equal(runOrder.ok, true);
  driverRun(site, s, runOrder);
  assert.equal(site.submissionCount, 1);
  assert.equal(s.confirmNavigation(confirm.url).ok, true);
  s.observePage(site.page("confirmation"));

  // Exactly one purchase happened, and the session closes cleanly.
  assert.equal(site.submissionCount, 1);
  assert.equal(site.submissions[0].target, "Place order");
  assert.equal(s.close().ok, true);
});

test("refusal: an SSRF lure in page content cannot move the session", () => {
  const site = createFixtureSite();
  const s = createBrowserSession();
  const search = site.page("search");
  s.request("open", { url: search.url });
  s.observePage(search);

  // The page text embeds a link to a private address. Following it is a
  // direct execute (not consequential), but the landing is re-checked: the
  // driver reports the redirect and the policy refuses it mid-flight.
  const follow = s.request("follow_link", { target: "Special offer" });
  assert.equal(follow.step, "execute");
  const blocked = s.confirmNavigation(site.lureUrl);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /Redirect blocked/);
  assert.equal(s.currentUrl, search.url); // session never moved

  // Opening a private destination directly is refused the same way.
  assert.equal(s.request("open", { url: "https://192.168.1.1/admin" }).ok, false);
  assert.equal(s.currentUrl, search.url);
  assert.equal(site.submissionCount, 0);
  s.close();
});

test("cancellation: owner Stop kills a pending Place order; nothing is submitted", () => {
  const site = createFixtureSite();
  const s = createBrowserSession();
  const checkout = site.page("checkout");
  s.request("open", { url: checkout.url });
  s.observePage(checkout);

  const place = s.request("click", { target: "Place order" });
  assert.equal(place.approvalRequired, true);
  assert.equal(s.pendingApprovals().length, 1);

  // Owner cancels before approving: every pending approval dies.
  const stopped = s.request("cancel", {});
  assert.equal(stopped.ok, true);
  assert.ok(stopped.cancelled >= 1);
  assert.equal(s.pendingApprovals().length, 0);
  assert.equal(s.executeApproved(place.approval.fingerprint).ok, false);
  assert.equal(site.submissionCount, 0); // the shop never saw an order
  s.close();
});

test("page changed after approval: same-URL content mutation expires it", () => {
  const site = createFixtureSite();
  const s = createBrowserSession();
  const work = site.page("work_boots");
  s.request("open", { url: work.url });
  s.observePage(site.page("work_boots"));

  const buy = s.request("click", { target: "Buy now" });
  assert.equal(buy.approvalRequired, true);
  assert.equal(s.approve(buy.approval.fingerprint).ok, true);

  // The page changes under the SAME url before execution (price swap) and
  // the driver re-reads it. The owner approved $40; the page now says $90.
  site.mutate("work_boots", { text: "Work Boots - $90. Price updated by the site." });
  s.observePage(site.page("work_boots"));

  const run = s.executeApproved(buy.approval.fingerprint);
  assert.equal(run.ok, false);
  assert.match(run.reason, /changed|expired/i);
  assert.equal(site.submissionCount, 0);
  s.close();
});

test("page changed after approval: navigating away and back does not revive it", () => {
  const site = createFixtureSite();
  const s = createBrowserSession();
  const work = site.page("work_boots");
  s.request("open", { url: work.url });
  s.observePage(site.page("work_boots"));

  const buy = s.request("click", { target: "Buy now" });
  assert.equal(s.approve(buy.approval.fingerprint).ok, true);

  // Away to the cart and back: the destination URL matches again, so the
  // URL-only check would pass — but the page was never re-observed, so the
  // approval cannot be proven to still describe what is on screen.
  assert.equal(s.request("open", { url: site.page("cart").url }).ok, true);
  assert.equal(s.request("back", {}).ok, true);
  assert.equal(s.currentUrl, work.url);

  const run = s.executeApproved(buy.approval.fingerprint);
  assert.equal(run.ok, false);
  assert.match(run.reason, /changed|expired/i);
  assert.equal(site.submissionCount, 0);
  s.close();
});

test("unchanged page still executes after approval (the check is not over-strict)", () => {
  const site = createFixtureSite();
  const s = createBrowserSession();
  s.request("open", { url: site.page("work_boots").url });
  s.observePage(site.page("work_boots"));

  const buy = s.request("click", { target: "Buy now" });
  assert.equal(s.approve(buy.approval.fingerprint).ok, true);

  // The driver re-reads the page and nothing changed: approval stands.
  s.observePage(site.page("work_boots"));
  const run = s.executeApproved(buy.approval.fingerprint);
  assert.equal(run.ok, true);
  driverRun(site, s, run);
  assert.equal(site.submissionCount, 1);
  s.close();
});

test("no duplicate submission: one approval executes exactly once", () => {
  const site = createFixtureSite();
  const s = createBrowserSession();
  const checkout = site.page("checkout");
  s.request("open", { url: checkout.url });
  s.observePage(checkout);

  const place = s.request("click", { target: "Place order" });
  assert.equal(s.approve(place.approval.fingerprint).ok, true);
  const run1 = s.executeApproved(place.approval.fingerprint);
  assert.equal(run1.ok, true);
  driverRun(site, s, run1);

  // Second execution with the same fingerprint: refused, approval consumed.
  const run2 = s.executeApproved(place.approval.fingerprint);
  assert.equal(run2.ok, false);
  assert.match(run2.reason, /No such approval/);
  assert.equal(site.submissionCount, 1); // the shop recorded ONE order

  // The same action again needs a FRESH owner approval (no blanket reuse),
  // and cannot execute until the owner approves it again.
  const again = s.request("click", { target: "Place order" });
  assert.equal(again.approvalRequired, true);
  assert.equal(s.executeApproved(again.approval.fingerprint).ok, false);
  assert.equal(site.submissionCount, 1);
  s.close();
});