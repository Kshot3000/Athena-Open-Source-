// COURSE-3D-1: every course of the library has a picture of its own, and every picture is used.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { courseThing } from "../ui/course-things.mjs";
import { SUBJECTS } from "../ui/lesson-courses.mjs";

const at = path => new URL(`../${path}`, import.meta.url), ids = SUBJECTS.flatMap(subject => subject.courses.map(course => course.id)), things = ids.map(courseThing);

test("every course has a picture, and no two have the same", () => {
  assert.ok(ids.length > 80);
  for (const [i, file] of things.entries()) { assert.ok(file, ids[i]); assert.ok(existsSync(at(`ui/assets/${file}.webp`)), `${ids[i]}: ${file}`); }
  assert.equal(new Set(things).size, things.length, things.filter((file, i) => things.indexOf(file) !== i).join());
});

test("a course of the owner's own has none", () => { assert.equal(courseThing("own-bees"), ""); assert.equal(courseThing(), ""); assert.equal(courseThing("constructor"), ""); });

test("the course pictures are small, all used, and each has its recipe", () => {
  const files = readdirSync(at("ui/assets/courses")), recipe = readFileSync(at("release/abilities/courses.py"), "utf8"); let all = 0;
  for (const file of files) {
    const name = file.replace(".webp", ""), size = statSync(at(`ui/assets/courses/${file}`)).size; all += size;
    assert.ok(size < 16_000, `${file}: ${size}`); assert.ok(things.includes(`courses/${name}`), `${file} is used`); assert.match(recipe, new RegExp(`def _?${name}\\(`));
  }
  assert.ok(all < 420_000, String(all));
});
