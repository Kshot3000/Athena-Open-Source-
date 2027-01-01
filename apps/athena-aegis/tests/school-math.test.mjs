// SCHOOL-MATH-1: equations, shapes, points and grades the app works out itself.
// All of these went to her model before, which slips on figures.
import test from "node:test";
import assert from "node:assert/strict";
import { algebra } from "../ui/algebra.mjs";
import { schoolMath } from "../ui/school-math.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { speechText } from "../ui/voice.mjs";

const quick = (said, asks = []) => parseQuickRequest(said, new Date(2026, 11, 26, 14), asks.at(-1) ?? "", asks, [], asks)?.answer ?? null;
const all = (work, cases) => { for (const [said, words] of cases) assert.ok(work(said)?.includes(words), `${said} -> ${work(said)}`); };
const none = (work, cases) => { for (const said of cases) assert.equal(work(said), null, said); };

test("one unknown is solved step by step, and put back in", () => {
  assert.equal(quick("Solve 2x + 3 = 11"), "**x = 4**.\n\n1. Start with 2x + 3 = 11\n2. Take 3 from both sides: 2x = 8\n3. Divide both sides by 2: x = 4\n\nCheck: with x = 4, both sides are 11.");
  all(quick, [["what is x if 3x - 7 = 20", "x = 9"], ["two x plus three equals eleven", "x = 4"], ["solve for x: 5(x - 2) = 3x + 4", "x = 7"], ["1/2x + 3 = 7", "x = 8"], ["solve 3x = 10", "x = 10/3, about 3.33333"], ["0.5x + 1.2 = 3", "x = 3.6"], ["if 4n = 28, what is n", "n = 7"], ["solve 7 = 3 − 2x", "x = −2"],
    ["solve 6/x = 2", "x = 3"], ["3x+2=14 find x", "x = 4"], ["I need help solving 3x - 5 = 10", "x = 5"], ["my son needs help with 3x + 4 = 19", "x = 5"], ["solve 2x + 3 = 11 step by step please", "x = 4"], ["solve 2(x+1) = 2x + 2", "Every number works"], ["solve 2x = 2x + 1", "no solution"], ["-2x > 6", "x < −3"], ["solve 5x - 3 <= 2x + 9", "x ≤ 4"], ["solve for y: 2x + 3y = 10", "y = −2x/3 + 10/3"]]);
  assert.match(quick("solve (x^2-4)/(x-2) = 4"), /no solution[\s\S]*dividing by zero/);
});

test("squares and higher powers", () => {
  all(quick, [["solve x^2 - 5x + 6 = 0", "x = 3 or 2"], ["solve x squared minus nine equals zero", "x = 3 or −3"], ["solve x² = 50", "x = ±5√2**, about 7.07107 and −7.07107"], ["solve 2x^2 + 3x - 4 = 0", "x = (−3 ± √41)/4**, about 0.850781 and −2.35078"], ["x^2 - 6x + 9 = 0", "**x = 3**"], ["solve x^2 + x + 1 = 0", "No real number works"],
    ["solve x^2 + x + 1 = 0", "x = (−1 ± i√3)/2"], ["solve x^3 - 6x^2 + 11x - 6 = 0", "x = 3, 2 or 1"], ["solve x^3 = 5", "1.70998"], ["what are the roots of x^2 - 4 = 0", "x = 2 or −2"], ["solve by factoring x^2 + 5x + 6 = 0", "Factor: (x + 2)(x + 3) = 0"], ["solve x^2 + 5x + 6 = 0 using the quadratic formula", "x = (−b ± √1) / 2a = (−5 ± 1) / 2"]]);
});

test("very long figures don't hold the Ask bar up", () => {
  const started = performance.now(); algebra(`solve x^2 - ${"1234567890".repeat(3)}x + 1 = 0`); algebra(`solve ${"(".repeat(200)}x = 1`);
  assert.ok(performance.now() - started < 1000);
});

test("random equations with known answers all come back right", () => {
  let seed = 7; const pick = (low, high) => low + (seed = seed * 48271 % 2147483647) % (high - low + 1), sign = n => (n < 0 ? `- ${-n}` : `+ ${n}`), minus = n => String(n).replace("-", "−");
  for (let i = 0; i < 300; i++) {
    const x = pick(-20, 20), a = pick(2, 9), b = pick(-30, 30), c = pick(-9, 1), y = pick(-20, 20);
    assert.match(algebra(`solve ${a}x ${sign(b)} = ${c}x ${sign(a * x + b - c * x)}`), new RegExp(`^\\*\\*x = ${minus(x)}\\*\\*`));
    const [high, low] = [Math.max(x, y), Math.min(x, y)], roots = x === y ? minus(x) : `${minus(high)} or ${minus(low)}`;
    assert.ok(algebra(`solve ${a}x^2 ${sign(-a * (x + y))}x ${sign(a * x * y)} = 0`).startsWith(`**x = ${roots}**`), `${a} ${x} ${y}`);
    assert.ok(algebra(`solve ${a}x ${sign(b || 1)}y = ${a * x + (b || 1) * y} and x - y = ${x - y}`)?.startsWith(a + (b || 1) ? `**x = ${minus(x)}, y = ${minus(y)}**` : "**There are endless"), `${a} ${b} ${x} ${y}`);
  }
});

test("several equations together, and expressions", () => {
  all(quick, [["x + y = 10 and x - y = 2", "x = 6, y = 4"], ["solve\n2x + 3y = 12\n4x - y = 5", "x = 27/14, y = 19/7"], ["solve x + y + z = 6, x - y = 0, x + z = 4", "x = 2, y = 2, z = 2"], ["solve x + y = 2 and 2x + 2y = 4", "endless solutions"], ["solve x + y = 2 and x + y = 4", "no solution"],
    ["factor x^2 - 5x + 6", "**(x − 2)(x − 3)**"], ["factorise 6x² + 7x - 3", "(2x + 3)(3x − 1)"], ["factor 2x^2 + 4x", "2x(x + 2)"], ["factor x^2 + 1", "can't be factored"], ["expand (x+2)(x-3)", "x² − x − 6"], ["expand (x+y)^2", "x² + 2xy + y²"], ["simplify 3x + 2x - 4", "5x − 4"], ["simplify (x^2-4)/(x-2)", "**x + 2**, as long as x is not 2"]]);
});

test("what is no school equation goes to Athena or to its own tool", () => {
  none(quick, ["x = 5", "y = 2x + 1", "a = b", "E = mc^2", "1m = 100cm", "solve this puzzle", "solve my problem", "simplify this for me: the cat sat on the mat", "expand on that", "factor in the tax", "solve 2x + 3", "x = 5, y = 3", "solve x^5 - x + 1 = 0", "solve 9^9^9^9x = 1", "simplify it"]);
});

test("shapes, with their units", () => {
  all(quick, [["area of a circle with radius 5", "**About 78.54**. π × radius² = π × 5² = 25π."], ["what's the area of a circle with a diameter of 10 inches", "78.54 square inches"], ["volume of a cylinder with a radius of 3 inches and a height of 1 foot", "339.29 cubic inches"], ["volume of a cylinder with radius 5 feet 6 inches and height 10 feet", "950.33 cubic feet"], ["volume of a sphere with radius 2 cm", "33.51 cubic cm"],
    ["surface area of a cube with side 4", "**96**"], ["volume of a box 3 by 4 by 5 feet", "**60 cubic feet**"], ["hypotenuse of a 3 4 triangle", "**5**"], ["missing side of a right triangle with hypotenuse 13 and leg 5", "**12**"], ["area of a triangle with base 6 and height 4", "**12**"], ["area of a triangle with sides 3, 4 and 5", "**6**"], ["perimeter of a rectangle 5 by 8", "**26**"],
    ["area of a trapezoid with bases 3 and 5 and height 4", "**16**"], ["volume of a cone with radius 3 and height 4", "37.7"], ["radius of a circle with an area of 50 square feet", "3.99 feet"], ["area of a 14 inch pizza", "153.94 square inches"], ["cube root of 27", "**3**"], ["area of a triangle with sides 1, 2 and 9", "don't make a triangle"]]);
  none(quick, ["area of a circle", "what is the area of texas", "diameter of the moon", "what's the area code 212", "volume 50", "how much does a 5 foot side table cost"]);
  const first = ["area of a circle with radius 5"]; assert.match(quick("and the circumference?", first), /31\.42/); assert.match(quick("what about radius 10", first), /314\.16/);
});

test("points on a grid", () => {
  all(quick, [["slope between (1, 2) and (3, 6)", "**2**"], ["equation of the line through (1,2) and (4,3)", "y = (1/3)x + 5/3"], ["distance between (0,0) and (3,4)", "**5**"], ["midpoint of (1,2) and (5,8)", "(3, 5)"], ["slope between (2, 1) and (2, 5)", "no slope"]]);
});

test("grades", () => {
  all(quick, [["what's my GPA with A, B+, A-, C", "**3.25**"], ["gpa for an A in math, a B in English and a C+ in history", "**3.10**"], ["gpa: A (4 credits), B (3 credits), C (3 credits)", "**3.10**"], ["What's my gpa if I got 3 As and 2 Bs", "**3.60**"],
    ["I have an 85 and the final is worth 20%, what do I need to get a 90", "**110%**"], ["I have an 85 and the final is worth 20%, what do I need to get a 90", "finish with 88%"], ["I have a 95 and the final counts 20%, what do I need on the final to keep a 90", "**70%**"], ["what do i need on my final to get an A if i have an 88 and it's worth 30%", "**94.7%** on the final to finish with 90% (an A at most schools)"],
    ["my grade is 72, the final is worth 25%, what do I need on the final to pass", "**24%**"], ["what's my grade if homework is 90 worth 20%, tests 80 worth 50% and final 70 worth 30%", "**79%**"]]);
  none(quick, ["what's my gpa", "what's a good gpa for college", "what do I need for the exam tomorrow", "how much time do I need for the final", "what do I need to bring to the final exam"]);
});

test("she asks for the figures that are missing, and goes on with the answer", () => {
  const ask = "what grade do I need on the final"; assert.match(quick(ask), /Tell me your grade now, how much the final counts and the grade you want/);
  assert.match(quick("I have an 85, it's worth 20% and I want a 90", [ask]), /\*\*110%\*\*/);
  assert.equal(quick("set a timer for 5 minutes", [ask]), null);
});

test("a formula is said the way a teacher says it", () => {
  assert.match(speechText(quick("solve 2x + 3 = 11")).text, /^x = 4\. First, Start with 2 x \+ 3 = 11\./);
  assert.match(speechText(quick("solve x^2 - 5x + 6 = 0")).text, /x² minus 5 x \+ 6 = 0.*\(x minus 2\) times \(x minus 3\) = 0/);
  assert.equal(speechText("It is 2x faster, and/or 60 km/h.").text, "It is 2x faster, and/or 60 km/h.");
});
