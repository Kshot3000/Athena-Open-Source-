import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PRODUCTION_PUBLIC_KEY_B64, b64urlDecode, ed25519Verify,
  licenseSummary, readStoredToken, verifyLicense,
} from "../ui/license.mjs";

// The shared LICENSE-1 vectors are the contract: the app must answer
// exactly what athena/license.py answers on the same inputs.
const vectors = JSON.parse(readFileSync(
  new URL("../../../tests/fixtures/license_test_vectors.json", import.meta.url), "utf8"));
const publicKeyB64 = vectors.public_key_b64;
const byName = Object.fromEntries(vectors.vectors.map(v => [v.name, v]));

// Extra fixtures minted with athena/license.py under the same RFC 8032
// test seed (never a production key), verified against the Python
// verifier before being pinned here.
const WRONG_PRODUCT = "eyJleHAiOjE3NjYxOTY4MDAsImlhdCI6MTc2MzAwMDAwMCwibm9uY2UiOiIwMTIzNDU2Nzg5YWJjZGVmIiwicGxhbiI6Im1vbnRobHkiLCJwcm9kdWN0Ijoib3RoZXItcHJvZHVjdCIsInN1YiI6IjZhNmMyNjE5NWMzNjgyZmFhODE2OTY2YWY3ODk3MTdjM2JmYTgzNGVlZTZjNTk5ZDY2N2QyYjM0MjljMjdjZmQiLCJ2IjoxfQ.L8p2i70w_DEQxMBm3Y2yhvpoNqmvHe7wwMsAeWP3s6voxViGfqBBItoOIAGRyb724HbAJbWpMC2jcPzlFelQAA";
const NOT_YET_VALID = "eyJleHAiOjE3NjYxOTY4MDAsImlhdCI6MTc2MzE3MjgwMCwibm9uY2UiOiIwMTIzNDU2Nzg5YWJjZGVmIiwicGxhbiI6Im1vbnRobHkiLCJwcm9kdWN0IjoiYXRoZW5hIiwic3ViIjoiNmE2YzI2MTk1YzM2ODJmYWE4MTY5NjZhZjc4OTcxN2MzYmZhODM0ZWVlNmM1OTlkNjY3ZDJiMzQyOWMyN2NmZCIsInYiOjF9.woYttwXOA9zwRbbNTL-nGXwSkV2uRbkIKoblyMrlsJZG9JCQC4-rrdRFFF5XAOhiRO1K484VXSe8BvnfvjhLCA";
const AT = 1763003600; // the valid_monthly vector's verify_at

test("shared vectors: valid_monthly verifies, expired answers expired", async () => {
  const valid = byName.valid_monthly;
  const result = await verifyLicense(valid.token, {publicKeyB64, nowSeconds: valid.verify_at});
  assert.equal(result.ok, true);
  assert.equal(result.reason, "valid");
  assert.equal(result.payload.plan, "monthly");
  assert.equal(result.payload.sub, valid.payload.sub);

  const expired = byName.expired;
  const stale = await verifyLicense(expired.token, {publicKeyB64, nowSeconds: expired.verify_at});
  assert.equal(stale.ok, false);
  assert.equal(stale.reason, "expired");
  assert.equal(stale.payload.exp, expired.payload.exp);
});

test("shared vectors: RFC 8032 core signature verifies raw", async () => {
  const core = byName.rfc8032_core;
  const signature = Uint8Array.from(Buffer.from(core.signature_hex, "hex"));
  assert.equal(await ed25519Verify(b64urlDecode(publicKeyB64), new Uint8Array(0), signature), true);
  const flipped = Uint8Array.from(signature);
  flipped[10] ^= 1;
  assert.equal(await ed25519Verify(b64urlDecode(publicKeyB64), new Uint8Array(0), flipped), false);
});

test("reason parity: wrong_product and not_yet_valid", async () => {
  const wrong = await verifyLicense(WRONG_PRODUCT, {publicKeyB64, nowSeconds: AT});
  assert.equal(wrong.reason, "wrong_product");
  assert.equal(wrong.payload.product, "other-product");
  const early = await verifyLicense(NOT_YET_VALID, {publicKeyB64, nowSeconds: AT});
  assert.equal(early.reason, "not_yet_valid");
});

test("reason parity: bad_signature on a tampered token", async () => {
  const token = byName.valid_monthly.token;
  const [body, sig] = token.split(".");
  const tampered = body + "." + (sig[0] === "A" ? "B" : "A") + sig.slice(1);
  const result = await verifyLicense(tampered, {publicKeyB64, nowSeconds: AT});
  assert.equal(result.reason, "bad_signature");
  assert.deepEqual(result.payload, {});
});

test("reason parity: malformed shapes never reach the signature check", async () => {
  for (const bad of ["", "abc", "a.b.c", "!.!", "AAAA.BBBB"]) {
    const result = await verifyLicense(bad, {publicKeyB64, nowSeconds: AT});
    assert.equal(result.reason, "malformed", JSON.stringify(bad));
  }
  // Non-canonical payload (keys reordered, spaces added) is malformed
  // even though the JSON parses — the check precedes the signature.
  const payload = {...byName.valid_monthly.payload};
  const reordered = JSON.stringify({nonce: payload.nonce, v: payload.v, product: payload.product,
    sub: payload.sub, iat: payload.iat, exp: payload.exp, plan: payload.plan});
  const body = Buffer.from(reordered, "utf8").toString("base64url");
  const result = await verifyLicense(body + "." + byName.valid_monthly.token.split(".")[1],
    {publicKeyB64, nowSeconds: AT});
  assert.equal(result.reason, "malformed");
  // A missing field is a shape failure, also malformed.
  const {nonce, ...short} = payload;
  const shortBody = Buffer.from(JSON.stringify(short), "utf8").toString("base64url");
  const shortResult = await verifyLicense(shortBody + ".AAAA", {publicKeyB64, nowSeconds: AT});
  assert.equal(shortResult.reason, "malformed");
});

test("no production key configured answers no_key, never a silent trust", async () => {
  assert.equal(PRODUCTION_PUBLIC_KEY_B64, "");
  const result = await verifyLicense(byName.valid_monthly.token, {nowSeconds: AT});
  assert.equal(result.ok, false);
  assert.equal(result.reason, "no_key");
});

test("stored token reading and the license row states", async () => {
  assert.equal(readStoredToken(null), "");
  assert.equal(readStoredToken("  abc.def  "), "abc.def");
  assert.equal(readStoredToken("has space"), "");
  assert.match(licenseSummary("", null), /^Preview/);
  const valid = await verifyLicense(byName.valid_monthly.token, {publicKeyB64, nowSeconds: AT});
  assert.match(licenseSummary("tok", valid), /^Licensed · monthly · until /);
  const expired = await verifyLicense(byName.expired.token,
    {publicKeyB64, nowSeconds: byName.expired.verify_at});
  assert.equal(licenseSummary("tok", expired), "Not licensed — expired");
  assert.equal(licenseSummary("tok", {ok:false, reason:"no_key", payload:{}}),
    "Not licensed — no_key");
});
