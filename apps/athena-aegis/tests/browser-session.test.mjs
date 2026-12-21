// #177 INTERACTIVE BROWSING, increment 1: the session/policy contract.
// Pure-node tests for ui/browser-session.mjs — the typed action contract,
// HTTPS-only public-destination policy (re-checked per redirect hop),
// per-action owner approval for consequential actions (no blanket
// approvals), cancel/handoff semantics, and untrusted-content isolation.
import test from "node:test";
import assert from "node:assert/strict";
import {
  BROWSER_ACTIONS, CONSEQUENTIAL_KINDS, MAX_PAGE_TEXT_BYTES,
  checkUrl, isConsequentialLabel, sanitizeForModel, createBrowserSession,
} from "../ui/browser-session.mjs";

const P1 = "https://shop.example/page1";
const P2 = "https://shop.example/boots";
const P3 = "https://partner.example/offer";

test("the action contract is exactly the nine typed actions", () => {
  assert.deepEqual([...BROWSER_ACTIONS],
    ["open", "inspect", "follow_link", "click", "type", "scroll", "back", "cancel", "handoff"]);
  assert.deepEqual([...CONSEQUENTIAL_KINDS],
    ["submit", "send", "purchase", "upload", "account_change"]);
  const s = createBrowserSession();
  for (const bad of ["shell", "navigate", "execute", "run", "constructor", "__proto__", "toString"]) {
    const r = s.request(bad, {});
    assert.equal(r.ok, false, bad);
    assert.match(r.reason, /unknown action/i);
  }
  // Argument bounds: nothing sneaks through with missing/wrong fields.
  assert.equal(s.request("open", {}).ok, false);
  assert.equal(s.request("open", { url: 7 }).ok, false);
  assert.equal(s.request("click", {}).ok, false);
  assert.equal(s.request("type", { target: "x" }).ok, false);
  assert.equal(s.request("type", { target: "x", text: 7 }).ok, false);
  assert.equal(s.request("click", { target: "x".repeat(500) }).ok, false);
});

test("checkUrl allows only public HTTPS destinations", () => {
  assert.equal(checkUrl(P1).ok, true);
  assert.equal(checkUrl("https://example.com/a/b?c=d#f").ok, true);
  // Schemes
  for (const bad of ["http://example.com/", "file:///etc/passwd", "data:text/html,hi",
    "javascript:alert(1)", "ftp://example.com/x"])
    assert.equal(checkUrl(bad).ok, false, bad);
  // Credentials in the URL
  assert.equal(checkUrl("https://user:***@example.com/").ok, false);
  // Loopback / private / link-local / local names (v4 + v6)
  for (const bad of ["https://localhost/x", "https://sub.localhost/x", "https://127.0.0.1/",
    "https://127.1/", "https://2130706433/", "https://10.0.0.5/", "https://172.16.0.1/",
    "https://192.168.1.1/", "https://169.254.1.1/", "https://100.64.1.1/",
    "https://[::1]/", "https://[fd00::1]/", "https://[fe80::1]/",
    // IPv4-mapped IPv6: the URL parser normalises the dotted spelling
    // to hex hextets, so every spelling below must land on the same
    // private-IPv4 verdict as the plain address.
    "https://[::ffff:127.0.0.1]/", "https://[::ffff:7f00:1]/",
    "https://[0:0:0:0:0:ffff:127.0.0.1]/", "https://[::ffff:10.0.0.5]/",
    "https://[::ffff:192.168.1.1]/", "https://[::ffff:c0a8:101]/",
    "https://[::ffff:169.254.169.254]/", "https://[::ffff:0.0.0.1]/",
    "https://printer.local/", "https://nas.internal/", "https://x.onion/",
    "https://0.0.0.0/", "https://224.0.0.1/"])
    assert.equal(checkUrl(bad).ok, false, bad);
  // A public IPv4-mapped destination is still a public destination.
  assert.equal(checkUrl("https://[::ffff:8.8.8.8]/").ok, true);
  // Token-shaped query parameters never ride along in a navigation URL
  for (const bad of ["https://example.com/?token=abc", "https://example.com/?api_key=abc",
    "https://example.com/?password=***", "https://example.com/?session=abc",
    "https://example.com/?secret=***"])
    assert.equal(checkUrl(bad).ok, false, bad);
  // Ordinary query parameters are fine
  assert.equal(checkUrl("https://example.com/?q=boots&page=2").ok, true);
  // Garbage
  assert.equal(checkUrl("").ok, false);
  assert.equal(checkUrl("not a url").ok, false);
  assert.equal(checkUrl("https://" + "a".repeat(3000)).ok, false);
});

test("the consequential-label heuristic catches what the model fails to declare", () => {
  for (const label of ["Buy now", "Place order", "Checkout", "Pay $20", "Submit",
    "Send message", "Upload file", "Sign up", "Register", "Delete account",
    "Subscribe", "Donate", "Transfer funds"])
    assert.equal(isConsequentialLabel(label), true, label);
  for (const label of ["Boots", "Search", "Next page", "Read more", "Back to list"])
    assert.equal(isConsequentialLabel(label), false, label);
});

test("sanitizeForModel withholds secret shapes and caps the size", () => {
  const leaky = "Hello password=*** token: ghp_" + "a1B2c3D4e5F6g7H8i9J0" +
    " and sk-proj-" + "X".repeat(30) + " here.";
  const clean = sanitizeForModel(leaky);
  assert.equal(/hunter2|ghp_a1B2|sk-proj-XXX/.test(clean), false);
  assert.match(clean, /withheld/i);
  const big = sanitizeForModel("olive ".repeat(10000));
  assert.ok(new TextEncoder().encode(big).length <= MAX_PAGE_TEXT_BYTES + 80);
  assert.match(big, /cut to fit/);
});

test("open/inspect follow the policy, and page content is untrusted data", () => {
  const s = createBrowserSession();
  // Nothing to inspect before a page is open.
  assert.equal(s.request("inspect", {}).ok, false);
  assert.equal(s.request("click", { target: "x" }).ok, false);
  // Blocked destinations never open.
  const blocked = s.request("open", { url: "http://127.0.0.1/admin" });
  assert.equal(blocked.ok, false);
  assert.equal(s.status, "idle");
  // A public HTTPS page opens.
  const opened = s.request("open", { url: P1 });
  assert.equal(opened.ok, true);
  assert.equal(s.status, "browsing");
  assert.equal(s.currentUrl, P1);
  // Driver reports the read; the model sees untrusted, scrubbed, capped text.
  s.observePage({ url: P1, text: "Welcome to the shop. password=***", controls: ["Search", "Boots"] });
  const seen = s.request("inspect", {});
  assert.equal(seen.ok, true);
  assert.equal(seen.trusted, false);
  assert.equal(/hunter2/.test(seen.text), false);
  assert.match(seen.text, /UNTRUSTED/i);
  assert.ok(seen.controls.includes("Search"));
  // A read reported for a different URL is stale: refused at the write,
  // so it can neither hide the good read nor bind an approval hash.
  assert.equal(s.observePage({ url: P2, text: "other page" }).ok, false);
  assert.match(s.request("inspect", {}).text, /Welcome to the shop/);
});

test("redirect hops are re-checked by policy; blocked landings never move the session", () => {
  const s = createBrowserSession();
  s.request("open", { url: P1 });
  s.observePage({ url: P1, text: "shop", controls: ["Partner offer"] });
  // Redirect to another public HTTPS host: allowed, session adopts it.
  assert.equal(s.request("follow_link", { target: "Partner offer" }).ok, true);
  assert.equal(s.confirmNavigation(P3).ok, true);
  assert.equal(s.currentUrl, P3);
  // Redirect into a private range: blocked, session stays put.
  const blocked = s.confirmNavigation("https://192.168.0.1/admin");
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /redirect|blocked/i);
  assert.equal(s.currentUrl, P3);
  // Redirect carrying credentials: blocked.
  assert.equal(s.confirmNavigation("https://user:***@example.com/").ok, false);
  assert.equal(s.currentUrl, P3);
});

test("consequential actions wait for the owner; approvals are one-shot, never blanket", () => {
  const s = createBrowserSession();
  s.request("open", { url: P2 });
  s.observePage({ url: P2, text: "Boots page", controls: ["Buy now", "Next page", "Send form", "Message"] });
  // Read-only click executes directly.
  const read = s.request("click", { target: "Next page" });
  assert.equal(read.ok, true);
  assert.equal(read.step, "execute");
  // Declared consequence (submit) requires owner review.
  const submit = s.request("click", { target: "Send form", consequence: "submit" });
  assert.equal(submit.ok, false);
  assert.equal(submit.approvalRequired, true);
  assert.equal(submit.approval.destination, P2);
  // Heuristic catches an undeclared buy.
  const buy = s.request("click", { target: "Buy now" });
  assert.equal(buy.approvalRequired, true);
  const fp = buy.approval.fingerprint;
  // Unapproved execution refuses.
  assert.equal(s.executeApproved(fp).ok, false);
  // Owner approves; one fingerprint executes once.
  assert.equal(s.approve(fp).ok, true);
  const run = s.executeApproved(fp);
  assert.equal(run.ok, true);
  assert.equal(run.step, "execute");
  assert.equal(run.command.target, "Buy now");
  // Same action again: a NEW approval is required (no blanket approvals).
  const again = s.request("click", { target: "Buy now" });
  assert.equal(again.approvalRequired, true);
  assert.equal(s.executeApproved(fp).ok, false);
  // Approving one action never covers another.
  const other = s.request("type", { target: "Message", text: "hello", consequence: "send" });
  assert.equal(other.approvalRequired, true);
  assert.notEqual(other.approval.fingerprint, fp);
  assert.equal(s.executeApproved(fp).ok, false);
});

test("cancel() stops every pending action; approvals die with it", () => {
  const s = createBrowserSession();
  s.request("open", { url: P2 });
  s.observePage({ url: P2, text: "Boots page", controls: ["Buy now"] });
  const buy = s.request("click", { target: "Buy now" });
  assert.equal(buy.approvalRequired, true);
  const fp = buy.approval.fingerprint;
  assert.equal(s.approve(fp).ok, true); // approved but not yet executed
  const stopped = s.request("cancel", {}); // Stop semantics
  assert.equal(stopped.ok, true);
  assert.ok(stopped.cancelled >= 1);
  assert.equal(s.executeApproved(fp).ok, false);
  // A fresh request after cancel still requires a fresh approval.
  const again = s.request("click", { target: "Buy now" });
  assert.equal(again.approvalRequired, true);
});

test("navigation away invalidates approvals pinned to the old page", () => {
  const s = createBrowserSession();
  s.request("open", { url: P2 });
  s.observePage({ url: P2, text: "Boots page", controls: ["Buy now"] });
  const buy = s.request("click", { target: "Buy now" });
  assert.equal(s.approve(buy.approval.fingerprint).ok, true);
  s.request("open", { url: P3 }); // owner/model moved to another page
  assert.equal(s.executeApproved(buy.approval.fingerprint).ok, false);
});

test("back() walks session history and re-checks policy", () => {
  const s = createBrowserSession();
  s.request("open", { url: P1 });
  s.request("open", { url: P2 });
  assert.equal(s.currentUrl, P2);
  const back = s.request("back", {});
  assert.equal(back.ok, true);
  assert.equal(back.url, P1);
  assert.equal(s.currentUrl, P1);
  // Observations do not survive navigation.
  s.observePage({ url: P1, text: "x" });
  s.request("open", { url: P2 });
  assert.equal(s.request("inspect", {}).ok, false);
  // Nothing before the first page.
  const t = createBrowserSession();
  t.request("open", { url: P1 });
  assert.equal(t.request("back", {}).ok, false);
});

test("handoff freezes the session until the owner resumes; close ends it", () => {
  const s = createBrowserSession();
  s.request("open", { url: P1 });
  s.observePage({ url: P1, text: "shop", controls: ["Next"] });
  const handed = s.request("handoff", { reason: "owner takes over" });
  assert.equal(handed.ok, true);
  assert.equal(s.status, "handed_off");
  const frozen = s.request("click", { target: "x" });
  assert.equal(frozen.ok, false);
  assert.match(frozen.reason, /owner/i);
  // Handoff clears pending approvals too.
  assert.equal(s.pendingApprovals().length, 0);
  assert.equal(s.resume().ok, true);
  assert.equal(s.status, "browsing");
  assert.equal(s.request("click", { target: "Next" }).ok, true);
  assert.equal(s.close().ok, true);
  assert.equal(s.status, "closed");
  assert.equal(s.request("open", { url: P1 }).ok, false);
  assert.equal(s.resume().ok, false);
});

test("multi-page fixture flow: search -> read -> follow -> buy approval -> back -> handoff", () => {
  // Synthetic fixture data only — no network, no real site.
  const s = createBrowserSession();
  assert.equal(s.request("open", { url: "https://search.example/?q=boots" }).ok, true);
  s.observePage({ url: "https://search.example/?q=boots",
    text: "Results for boots. token=***", controls: ["Boots shop", "Next"] });
  const results = s.request("inspect", {});
  assert.equal(results.ok, true);
  assert.equal(/s3cr3t/.test(results.text), false);
  // Follow a read-only link; driver lands on the shop after a public redirect.
  assert.equal(s.request("follow_link", { target: "Boots shop" }).ok, true);
  assert.equal(s.confirmNavigation(P2).ok, true);
  s.observePage({ url: P2, text: "Work boots, $40.", controls: ["Buy now", "Back to results"] });
  // The purchase needs the owner: destination + exact action shown.
  const buy = s.request("click", { target: "Buy now" });
  assert.equal(buy.approvalRequired, true);
  assert.equal(buy.approval.destination, P2);
  assert.match(buy.approval.exactAction, /Buy now/);
  assert.equal(s.approve(buy.approval.fingerprint).ok, true);
  assert.equal(s.executeApproved(buy.approval.fingerprint).ok, true);
  // Owner can take over at any point.
  assert.equal(s.request("handoff", {}).ok, true);
  assert.equal(s.status, "handed_off");
  // Back into history after resume still works.
  assert.equal(s.resume().ok, true);
  assert.equal(s.request("back", {}).ok, true);
  assert.equal(s.currentUrl, "https://search.example/?q=boots");
  assert.equal(s.close().ok, true);
});

test("sanitizeForModel never splits a surrogate pair at the byte cap", () => {
  const page = sanitizeForModel("a" + "\u{1F600}".repeat(5000));
  assert.equal(page.isWellFormed(), true);
  assert.match(page, /cut to fit/);
  assert.ok(new TextEncoder().encode(page).length <= MAX_PAGE_TEXT_BYTES + 80);
  const s = createBrowserSession();
  assert.equal(s.request("open", { url: P1 }).ok, true);
  s.observePage({ url: P1, text: "shop", controls: ["a" + "\u{1F600}".repeat(500)] });
  assert.equal(s.request("inspect", {}).controls[0].isWellFormed(), true);
});

test("state gates: navigation, handoff and approvals only while browsing", () => {
  // Idle: a driver report must not move a session with no page open,
  // and there is nothing to hand off.
  const s = createBrowserSession();
  assert.equal(s.confirmNavigation(P1).ok, false);
  assert.equal(s.currentUrl, null);
  assert.equal(s.status, "idle");
  assert.equal(s.request("handoff", {}).ok, false);
  assert.equal(s.status, "idle");
  // Opening that same URL afterwards really navigates.
  assert.equal(s.request("open", { url: P1 }).navigation, "requested");
  // A stale read for another URL leaves the observed page (and so the
  // approval content hash) pinned to the destination page.
  s.observePage({ url: P1, text: "Boots, $40.", controls: ["Buy now"] });
  assert.equal(s.observePage({ url: P2, text: "Boots, $400." }).ok, false);
  const buy = s.request("click", { target: "Buy now" });
  assert.equal(buy.approvalRequired, true);
  assert.equal(s.approve(buy.approval.fingerprint).ok, true);
  assert.equal(s.executeApproved(buy.approval.fingerprint).ok, true);
  // Handed off: the driver cannot move the session under the owner.
  assert.equal(s.request("handoff", {}).ok, true);
  assert.equal(s.confirmNavigation(P2).ok, false);
  assert.equal(s.currentUrl, P1);
  assert.equal(s.approve("anything").ok, false);
  assert.equal(s.executeApproved("anything").ok, false);
  assert.equal(s.resume().ok, true);
  assert.equal(s.status, "browsing");
  // Closed: navigation reports and approvals stay refused.
  assert.equal(s.close().ok, true);
  assert.equal(s.confirmNavigation(P2).ok, false);
  assert.equal(s.currentUrl, P1);
  assert.equal(s.approve("anything").ok, false);
  assert.equal(s.executeApproved("anything").ok, false);
});

test("secret-shaped control labels are refused, never shown or targetable", () => {
  const s = createBrowserSession();
  assert.equal(s.request("open", { url: P1 }).ok, true);
  const fake = "abcd" + "1234efgh";
  s.observePage({ url: P1, text: "shop", controls: [
    "Search",
    "Continue token=" + fake,
    "ghp" + "_" + fake + fake,
    // A secret straddling the 200-char control cap must be caught on the
    // full label, not leave a partial secret shape after the cut.
    "x".repeat(190) + " password=" + fake,
    "Buy now",
  ] });
  const seen = s.request("inspect", {});
  assert.deepEqual(seen.controls, ["Search", "Buy now"]);
  assert.equal(JSON.stringify(seen).includes(fake), false);
  // Inspect hands out a copy: caller mutation cannot change the observed
  // page (or the approval content hash bound to it).
  seen.controls.push("Injected");
  assert.deepEqual(s.request("inspect", {}).controls, ["Search", "Buy now"]);
  // Nor can a caller aim an action at a secret-shaped label directly.
  assert.equal(s.request("click", { target: "Continue token=" + fake }).ok, false);
  const buy = s.request("click", { target: "Buy now" });
  assert.equal(s.approve(buy.approval.fingerprint).ok, true);
  assert.equal(s.executeApproved(buy.approval.fingerprint).ok, true);
});

test("actions bind to one observed control, never an invented or ambiguous target", () => {
  const s = createBrowserSession();
  assert.equal(s.request("open", { url: P1 }).ok, true);
  // No observation: nothing is targetable, and no null-hash approval is minted.
  assert.equal(s.request("click", { target: "Next" }).ok, false);
  assert.equal(s.request("click", { target: "Buy now" }).approvalRequired, undefined);
  assert.equal(s.pendingApprovals().length, 0);
  s.observePage({ url: P1, text: "shop", controls: ["Next", "Buy now", "Details", "Details", "Search"] });
  // Invented, case-shifted and ambiguous labels are refused.
  assert.equal(s.request("click", { target: "Checkout" }).ok, false);
  assert.equal(s.request("click", { target: "next" }).ok, false);
  assert.equal(s.request("click", { target: "Details" }).ok, false);
  assert.equal(s.request("type", { target: "Password", text: "x" }).ok, false);
  // The exact observed controls still work, consequential ones via approval.
  assert.equal(s.request("click", { target: "Next" }).ok, true);
  assert.equal(s.request("type", { target: "Search", text: "boots" }).ok, true);
  const buy = s.request("click", { target: "Buy now" });
  assert.equal(buy.approvalRequired, true);
  assert.equal(s.approve(buy.approval.fingerprint).ok, true);
  assert.equal(s.executeApproved(buy.approval.fingerprint).ok, true);
  // Navigation clears the observation, so the old page's controls die with it.
  assert.equal(s.request("open", { url: P2 }).ok, true);
  assert.equal(s.request("click", { target: "Next" }).ok, false);
});

test("unknown consequences are refused and sensitive fields need owner approval", () => {
  const s = createBrowserSession();
  assert.equal(s.request("open", { url: P1 }).ok, true);
  const sensitive = ["Password", "Confirm passcode", "API token", "One-time code",
    "Verification code", "Card number", "CVV", "Social Security number", "Bank account"];
  s.observePage({ url: P1, text: "account", controls: ["Next", "Search", ...sensitive] });
  // A declaration the contract does not know is a caller error, never a
  // reason to fall back to the label heuristic and execute directly.
  for (const consequence of ["payment", "purchse", "PURCHASE", "", null, 7]) {
    const r = s.request("click", { target: "Next", consequence });
    assert.equal(r.ok, false, String(consequence));
    assert.equal(r.approvalRequired, undefined, String(consequence));
    assert.match(r.reason, /unknown consequence/i);
  }
  assert.equal(s.pendingApprovals().length, 0);
  // Typing into a credential, payment or one-time-code field is
  // consequential by the field itself, even when the caller declares
  // nothing and the label contains no consequential verb.
  for (const target of sensitive) {
    const r = s.request("type", { target, text: "example-value" });
    assert.equal(r.ok, false, target);
    assert.equal(r.approvalRequired, true, target);
    assert.equal(s.executeApproved(r.approval.fingerprint).ok, false, target);
  }
  // Ordinary typing and merely focusing a field stay direct.
  assert.equal(s.request("type", { target: "Search", text: "boots" }).ok, true);
  assert.equal(s.request("click", { target: "Password" }).ok, true);
  // Owner approval still executes the exact sensitive typing once.
  const pending = s.pendingApprovals().find(p => p.exactAction.includes('"Password"'));
  assert.ok(pending);
  assert.equal(s.approve(pending.fingerprint).ok, true);
  const run = s.executeApproved(pending.fingerprint);
  assert.equal(run.ok, true);
  assert.equal(run.command.target, "Password");
  assert.equal(s.executeApproved(pending.fingerprint).ok, false);
});

test("approvals carry a fresh nonce, their kinds and reasons, and expire", () => {
  let now = 1_000_000;
  const s = createBrowserSession({ now: () => now, approvalTtlMs: 60_000 });
  assert.equal(s.request("open", { url: P1 }).ok, true);
  s.observePage({ url: P1, text: "shop", controls: ["Buy now", "Password", "Continue"] });
  const first = s.request("click", { target: "Continue", consequence: "purchase" });
  assert.equal(first.approvalRequired, true);
  assert.deepEqual(first.approval.kinds, ["purchase"]);
  assert.deepEqual(first.approval.reasons, ["declared"]);
  assert.equal(first.approval.expiresAt, now + 60_000);
  assert.equal(s.approve(first.approval.fingerprint).ok, true);
  // Re-requesting the identical action mints a different approval and
  // supersedes the old one, so two cards can never execute it twice.
  const second = s.request("click", { target: "Continue", consequence: "purchase" });
  assert.notEqual(second.approval.fingerprint, first.approval.fingerprint);
  assert.equal(s.executeApproved(first.approval.fingerprint).ok, false);
  assert.equal(s.pendingApprovals().length, 1);
  // The owner UI can say why approval was required, and handed-out
  // arrays are copies the caller cannot use to rewrite the record.
  const pending = s.pendingApprovals()[0];
  assert.deepEqual(pending.kinds, ["purchase"]);
  assert.deepEqual(pending.reasons, ["declared"]);
  assert.equal(pending.expiresAt, now + 60_000);
  pending.kinds.push("send");
  assert.deepEqual(s.pendingApprovals()[0].kinds, ["purchase"]);
  const label = s.request("click", { target: "Buy now" });
  assert.deepEqual(label.approval.kinds, []);
  assert.deepEqual(label.approval.reasons, ["consequential_label"]);
  const field = s.request("type", { target: "Password", text: "example-value" });
  assert.deepEqual(field.approval.reasons, ["sensitive_field"]);
  // Approval does not extend the window; at expiry the record is gone
  // whether the owner tries to approve it, execute it or list it.
  assert.equal(s.approve(second.approval.fingerprint).ok, true);
  now += 60_000;
  assert.equal(s.executeApproved(second.approval.fingerprint).ok, false);
  assert.equal(s.approve(label.approval.fingerprint).ok, false);
  assert.equal(s.pendingApprovals().length, 0);
  // A fresh request after expiry works normally inside its own window.
  const fresh = s.request("click", { target: "Buy now" });
  assert.equal(fresh.approvalRequired, true);
  now += 59_999;
  assert.equal(s.approve(fresh.approval.fingerprint).ok, true);
  assert.equal(s.executeApproved(fresh.approval.fingerprint).ok, true);
});

test("no route executes an action twice: direct execution and text variants supersede", () => {
  const s = createBrowserSession({ now: () => 5_000_000 });
  assert.equal(s.request("open", { url: P1 }).ok, true);
  s.observePage({ url: P1, text: "shop", controls: ["Buy now", "Continue"] });
  // An approved card dies when the identical action executes directly:
  // one owner approval can never become two executions.
  const card = s.request("click", { target: "Continue", consequence: "purchase" });
  assert.equal(s.approve(card.approval.fingerprint).ok, true);
  const direct = s.request("click", { target: "Continue" });
  assert.equal(direct.ok, true);
  assert.equal(s.executeApproved(card.approval.fingerprint).ok, false);
  assert.equal(s.pendingApprovals().length, 0);
  // A stray text field does not change a click's identity: the second
  // request supersedes the first instead of minting a twin card the
  // owner cannot tell apart.
  const a = s.request("click", { target: "Buy now", text: "a" });
  const b = s.request("click", { target: "Buy now", text: "b" });
  assert.equal(s.pendingApprovals().length, 1);
  assert.equal(s.approve(a.approval.fingerprint).ok, false);
  assert.equal(s.approve(b.approval.fingerprint).ok, true);
  assert.equal(s.executeApproved(b.approval.fingerprint).ok, true);
  // But typing IS its text: different text is a different action, and
  // both sensitive-field approvals stay live side by side.
  s.observePage({ url: P1, text: "shop", controls: ["Buy now", "Continue", "Password"] });
  const t1 = s.request("type", { target: "Password", text: "one" });
  const t2 = s.request("type", { target: "Password", text: "two" });
  assert.notEqual(t1.approval.fingerprint, t2.approval.fingerprint);
  assert.equal(s.pendingApprovals().length, 2);
});

test("the approval window can only shrink: cap, invalid values, clock overflow", () => {
  // A caller asking for more than the maximum gets the maximum.
  const capped = createBrowserSession({ now: () => 7_000_000, approvalTtlMs: 10 * 60 * 1000 });
  capped.request("open", { url: P1 });
  capped.observePage({ url: P1, text: "shop", controls: ["Buy now"] });
  assert.equal(capped.request("click", { target: "Buy now" }).approval.expiresAt, 7_000_000 + 5 * 60 * 1000);
  // An invalid explicit window fails closed: approvals are born
  // expired, so neither approve nor execute can ever use them.
  for (const bad of [0, -1, NaN, "60000"]) {
    const s = createBrowserSession({ now: () => 7_000_000, approvalTtlMs: bad });
    s.request("open", { url: P1 });
    s.observePage({ url: P1, text: "shop", controls: ["Buy now"] });
    const req = s.request("click", { target: "Buy now" });
    assert.equal(req.approvalRequired, true);
    assert.equal(s.approve(req.approval.fingerprint).ok, false);
    assert.equal(s.pendingApprovals().length, 0);
  }
  // A clock so large that now + ttl overflows mints nothing.
  const huge = createBrowserSession({ now: () => 1.8e308 });
  huge.request("open", { url: P1 });
  huge.observePage({ url: P1, text: "shop", controls: ["Buy now"] });
  const req = huge.request("click", { target: "Buy now" });
  assert.equal(req.ok, false);
  assert.equal(req.approvalRequired, undefined);
  assert.equal(huge.pendingApprovals().length, 0);
});
