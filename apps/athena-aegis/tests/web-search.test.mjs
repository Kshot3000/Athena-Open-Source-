import { test } from "node:test";
import assert from "node:assert/strict";
import {
  WEB_SEARCH_EVAL_CASES,
  WEB_SEARCH_LIMITS,
  planWebSearch,
  scoreWebSearchEval,
  shapeWebSearchResults,
} from "../ui/web-search.mjs";

const own = { endpoint: "http://127.0.0.1:8080", query: "how do I prune a fig tree" };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = WEB_SEARCH_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreWebSearchEval(WEB_SEARCH_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", ...own, expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreWebSearchEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged request is the fixed template and nothing else", () => {
  const plan = planWebSearch(own);
  assert.equal(plan.ok, true);
  assert.equal(plan.method, "GET");
  assert.equal(
    plan.requestUrl,
    "http://127.0.0.1:8080/search?q=how%20do%20I%20prune%20a%20fig%20tree&format=json",
  );
  const underPath = planWebSearch({ endpoint: "http://localhost:8888/searxng/", query: "figs" });
  assert.equal(underPath.requestUrl, "http://localhost:8888/searxng/search?q=figs&format=json");
});

test("the plan discloses where queries go: own machine vs a configured remote host", () => {
  const mine = planWebSearch(own);
  assert.equal(mine.ownInstance, true);
  assert.match(mine.disclosure, /your own search instance on this machine/);
  const remote = planWebSearch({ endpoint: "https://search.example.org", query: "figs" });
  assert.equal(remote.ownInstance, false);
  assert.equal(remote.endpointHost, "search.example.org");
  assert.match(remote.disclosure, /search\.example\.org/);
});

test("no endpoint configured is a refusal, never a silent default service", () => {
  const plan = planWebSearch({ query: "figs" });
  assert.equal(plan.decision, "deny");
  assert.equal(plan.requestUrl, null);
  assert.match(plan.reasons.join(" "), /ships no default/);
});

test("shaping keeps only title/url/snippet, drops non-web schemes, labels untrusted", () => {
  const body = JSON.stringify({
    query: "figs",
    results: [
      { title: "Fig care", url: "https://example.org/figs", content: "Water weekly.", engine: "bing", score: 9 },
      { title: "Evil", url: "javascript:alert(1)", content: "click me" },
      { title: "Local file", url: "file:///etc/passwd", content: "nope" },
      { title: "Second", url: "http://example.net/a", content: "More figs." },
    ],
  });
  const shaped = shapeWebSearchResults({ status: 200, body });
  assert.equal(shaped.status, "ok");
  assert.equal(shaped.trust, "untrusted");
  assert.equal(shaped.results.length, 2);
  assert.deepEqual({ ...shaped.results[0] }, { title: "Fig care", url: "https://example.org/figs", snippet: "Water weekly." });
  assert.deepEqual(Object.keys(shaped.results[0]).sort(), ["snippet", "title", "url"]);
});

test("shaping caps the count and the field lengths", () => {
  const many = Array.from({ length: WEB_SEARCH_LIMITS.maxResults + 5 }, (_, i) => ({
    title: "t".repeat(500),
    url: `https://example.org/${i}`,
    content: "c".repeat(900),
  }));
  const shaped = shapeWebSearchResults({ status: 200, body: JSON.stringify({ results: many }) });
  assert.equal(shaped.results.length, WEB_SEARCH_LIMITS.maxResults);
  assert.equal(shaped.results[0].title.length, WEB_SEARCH_LIMITS.maxTitleChars);
  assert.equal(shaped.results[0].snippet.length, WEB_SEARCH_LIMITS.maxSnippetChars);
});

test("a failed or malformed search is an error, never an empty result set", () => {
  for (const bad of [
    { status: 503, body: "" },
    { status: 200, body: "not json" },
    { status: 200, body: JSON.stringify({ answers: [] }) },
    { body: JSON.stringify({ results: [] }) },
  ]) {
    const shaped = shapeWebSearchResults(bad);
    assert.equal(shaped.status, "error", JSON.stringify(bad));
    assert.equal(shaped.results, null);
  }
  const honestEmpty = shapeWebSearchResults({ status: 200, body: JSON.stringify({ results: [] }) });
  assert.equal(honestEmpty.status, "ok");
  assert.equal(honestEmpty.results.length, 0);
});
