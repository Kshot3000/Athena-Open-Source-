// MATH-CARD-1: what she works out for school can be read into its parts, and no letter of it is lost.
import assert from "node:assert/strict";
import test from "node:test";
import { algebra } from "../ui/algebra.mjs";
import { drawn, readGrades, readMath, readStep, shapeIn, wordsOf } from "../ui/math-answer.mjs";
import { schoolMath } from "../ui/school-math.mjs";

const kinds = line => { const out = [], walk = tree => tree.forEach(each => { out.push(each.kind); for (const side of ["top", "under", "inside"]) if (each[side]) walk(each[side]); }); walk(readMath(line)); return out; };
const ASKS = ["solve 2x + 3 = 11", "solve 2x^2 + 3x - 4 = 0", "solve x^2 - 5x + 6 = 0", "solve 3(x - 2) = 2x + 5", "solve x/3 + 2 = 5", "solve 2x + 3 > 11", "solve x^3 = 27", "solve x + y = 10, x - y = 2", "solve a = b + c for b", "factor x^2 + 5x + 6", "expand (x+2)(x-3)", "simplify (x^2-4)/(x-2)", "solve 1/x = 4", "solve x^2 + 1 = 0", "solve 0.5x - 1.2 = 3", "solve x^5 = 40"];

test("every line of an answer is the same line after it was read", () => {
  for (const ask of ASKS) for (const line of algebra(ask).split("\n").map(each => each.replace(/^\d+\. |\*\*/g, "")).filter(Boolean)) {
    assert.equal(wordsOf(readMath(line)), line); assert.equal(readStep(line).parts.map(({ text }) => text).join(""), line);
  }
});
test("fractions, roots, powers and letters", () => {
  assert.ok(kinds("x = (−3 ± √41)/4").includes("part")); assert.ok(kinds("x = (−3 ± √41)/4").includes("root")); assert.ok(kinds("x = (−b ± √(b² − 4ac)) / 2a").includes("part"));
  const [{ top, under }] = readMath("(x² − 4)/(x − 2)"); assert.equal(wordsOf(top), "(x² − 4)"); assert.equal(wordsOf(under), "(x − 2)");
  assert.equal(kinds("x² + 5x").filter(kind => kind === "up").length, 1); assert.ok(!kinds("with both sides").includes("letter"));
  for (const odd of ["(", ")", "/", "√", "((x)", "x/", "3/ ", "(x + 2"]) assert.equal(wordsOf(readMath(odd)), odd);
});
test("steps: what is done and the line it leads to", () => {
  const of = (text, kind) => readStep(text).parts.find(each => each.kind === kind)?.text;
  assert.equal(of("Take 3 from both sides: 2x = 8", "line"), "2x = 8"); assert.equal(of("Start with 2x + 3 = 11", "line"), "2x + 3 = 11"); assert.equal(of("Start with 2x + 3 = 11", "do"), "Start with"); assert.equal(of("Then x = 6", "line"), "x = 6");
  assert.equal(of("Use the quadratic formula, x = (−b ± √(b² − 4ac)) / 2a, with a = 2, b = 3, c = −4", "rest"), "with a = 2, b = 3, c = −4"); assert.equal(of("Put that into the second: −2y + 8 = 0, so y = 4", "rest"), "so y = 4"); assert.equal(of("One of the factors must be zero", "line"), undefined);
});
test("shapes are found in her own line, and drawn inside their field", () => {
  for (const [ask, kind, sizes] of [["area of a circle with radius 5 inches", "circle", [5]], ["circumference of a circle with diameter 10 cm", "circle", [5]], ["area of a triangle with base 6 and height 4", "triangle", [6, 4]], ["area of a rectangle 5 by 8 feet", "rectangle", [5, 8]], ["perimeter of a rectangle 5 by 8", "rectangle", [5, 8]], ["diagonal of a rectangle 3 by 4", "rectangle", [3, 4]],
    ["volume of a cylinder radius 3 height 10", "cylinder", [3, 10]], ["surface area of a cylinder radius 3 height 10", "cylinder", [3, 10]], ["volume of a sphere with radius 4", "sphere", [4]], ["volume of a box 3 by 4 by 5", "box", [3, 4, 5]], ["surface area of a box 3 by 4 by 5", "box", [3, 4, 5]], ["volume of a cube with side 3", "box", [3, 3, 3]], ["surface area of a cube with side 3", "cube", [3]],
    ["hypotenuse of a right triangle with legs 3 and 4", "right", [3, 4]], ["area of a trapezoid with bases 3 and 5 and height 4", "trapezoid", [3, 5, 4]], ["volume of a cone radius 3 height 4", "cone", [3, 4]], ["area of a parallelogram with base 5 and height 3", "parallelogram", [5, 3]], ["volume of a pyramid with base 6 and height 4", "pyramid", [6, 4]], ["area of a semicircle with radius 4", "semicircle", [4]], ["slope between (1,5) and (4,-1)", "slope", [-6, 3]], ["perimeter of a square with side 6", "square", [6]], ["area of a rectangle 1 by 900", "rectangle", [1, 900]]]) {
    const reply = schoolMath(ask, []); assert.ok(reply, ask); const shape = shapeIn(reply.replace(/^\*\*.+?\*\*\. /, ""), ask); assert.ok(shape, `${ask}: ${reply}`); assert.equal(shape.kind, kind, ask); assert.deepEqual(shape.sizes, sizes, ask);
    const { faces, marks } = drawn(shape); assert.ok(faces.length && marks.length, ask); for (const { x, y } of marks) assert.ok(x > 6 && x < 194 && y > 8 && y < 156, `${ask}: ${x} ${y}`);
  }
  assert.equal(shapeIn("3 × 4.", "what is 3 times 4"), null); assert.equal(shapeIn("√(50 / π).", "radius of a circle with area 50"), null);
});
test("grades", () => {
  const { grades, more } = readGrades("A 4.0, B+ 3.3, A- 3.7, C 2.0. That is 13 points over 4 classes, each counted the same."); assert.deepEqual(grades.map(({ grade }) => grade), ["A", "B+", "A-", "C"]); assert.match(more, /^That is 13/);
  assert.ok(readGrades(schoolMath("gpa with an A in math (3 credits), B+ in english (4 credits)", []).split("\n")[0].replace(/^\*\*.+?\*\*\. /, ""))); assert.equal(readGrades("90 × 20% + 80 × 50%."), null);
});
