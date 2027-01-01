// HEADACHE-1: the signs she names are real ones.
import test from "node:test";
import assert from "node:assert/strict";
import { withFirstHelp } from "../ui/first-help.mjs";

const sent = said => withFirstHelp([{ role: "user", content: said }], said, "en-US")[0].content;
test("a headache comes with its own signs, a sore throat does not", () => {
  for (const said of ["I have a headache", "my head hurts", "my daughter has a migraine", "my head is pounding"]) assert.match(sent(said), /name no other signs: What helps: Water.*911 only if it came suddenly and is the worst ever/s, said);
  assert.doesNotMatch(sent("I have a sore throat"), /headache/);
  assert.equal(sent("write a story about a headache"), "write a story about a headache");
});
