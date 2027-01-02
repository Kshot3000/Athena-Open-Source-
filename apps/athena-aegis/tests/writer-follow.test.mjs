import test from "node:test";
import assert from "node:assert/strict";
import { followCaret, wayTo } from "../ui/writer-follow.mjs";

const box = { left: 0, top: 100, right: 600, bottom: 700 }, line = (top, left = 200) => ({ left, right: left + 1, top, bottom: top + 20 });
test("WRITER-FOLLOWS-1: a cursor in sight leaves the page alone, one line too far moves it a line, a jump lands it a third down", () => {
  assert.deepEqual(wayTo(line(300), box), { x: 0, y: 0 });
  const next = wayTo(line(685), box); assert.ok(next.y > 0 && next.y <= 40, String(next.y));
  assert.equal(5000 - wayTo(line(5000), box).y, 100 + 210); assert.equal(-4000 - wayTo(line(-4000), box).y, 100 + 210);
  assert.ok(wayTo(line(95), box).y < 0); assert.ok(wayTo(line(300, 640), box).x > 0); assert.ok(wayTo(line(300, -50), box).x < 0);
});
function desk() {
  const on = {}, frames = [], late = []; let time = 0, top = 0, caret = line(2000);
  const view = { requestAnimationFrame: run => frames.push(run), setTimeout: run => late.push(run), clearTimeout: () => { late.length = 0; } };
  const stage = { addEventListener: (kind, run) => { (on[kind] ??= []).push(run); }, getBoundingClientRect: () => box, scrollBy: (x, y) => { top += y; caret = line(caret.top - y); } };
  const follow = followCaret(stage, () => caret, { view, now: () => time });
  return { follow, tell: (kind, event = {}) => on[kind].forEach(run => run(event)), wait: ms => { time += ms; }, rest: () => { for (const run of [...frames.splice(0), ...late.splice(0)]) run(); return top; }, put: at => { caret = at; } };
}
test("the page goes along with the writer's own keys, never with what they look at by hand", () => {
  const at = desk(); at.follow.moved(); assert.equal(at.rest(), 0, "something else changed");
  at.tell("keydown", { key: "Shift" }); at.tell("keydown", { key: "c", ctrlKey: true }); at.follow.moved(); assert.equal(at.rest(), 0, "copying moves nothing");
  at.tell("keydown", { key: "a" }); at.follow.moved(); assert.equal(at.rest(), 1690);
  at.put(line(-900)); at.tell("wheel"); at.follow.moved(); assert.equal(at.rest(), 1690, "moved by hand");
  at.tell("beforeinput"); at.wait(5000); at.follow.moved(); assert.equal(at.rest(), 1690, "long ago");
  at.follow.bring(); assert.ok(at.rest() < 1690, "Undo shows its place");
  at.put(null); at.tell("paste"); at.follow.moved(); at.rest();
});
