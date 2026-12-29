import assert from "node:assert/strict";
import test from "node:test";
import { declined, parseSceneRequest, plainChange, plainScene, readScene, sceneLines, scenePrompt, sceneProblem, sceneTitle } from "../ui/scene-source.mjs";
import { SHAPES_3D, THINGS, boundsOf, buildShape, buildThing, thingNamed } from "../ui/scene-things.mjs";
import { KINDS, loadWorks, parseStudioRequest, saveWorks } from "../ui/studio-source.mjs";

const box = group => { const { low, high } = boundsOf(group.parts); return { low: low.map((v, i) => v + group.at[i]), high: high.map((v, i) => v + group.at[i]) }; };
const by = (plan, name) => plan.groups.filter(g => g.name === name);

test("a wish for something in 3D is heard, and its neighbours are not", () => {
  for (const [said, brief] of [
    ["make a 3D model of a red mug", "a red mug"], ["Athena, can you build a robot in 3D?", "a robot"], ["use Blender to make a castle at night", "a castle at night"],
    ["create a 3d scene with a boat and a palm tree", "a boat and a palm tree"], ["model a chair in Blender", "a chair"], ["make a 3D animation of a bouncing ball", "a bouncing ball"], ["make a blender scene", ""],
  ]) assert.equal(parseSceneRequest(said)?.brief, brief, said);
  assert.equal(parseSceneRequest("make a 3D animation of a bouncing ball").film, true);
  assert.equal(parseSceneRequest("make a 3D model of a cat").film, false);
  for (const said of ["show it in 3D", "make a 3D game", "what is Blender?", "download blender", "open blender", "make a picture of a cat", "make a smoothie in a blender", "make a 3D chart of my sales", "show me caffeine in 3D", "design my living room in 3D", "make a 3D model of caffeine molecule", "make me a sandwich", "turn this photo into 3D"])
    assert.equal(parseSceneRequest(said), null, said);
  assert.equal(parseStudioRequest("make a 3D animation of a rocket").kind, "scene");
  assert.equal(parseStudioRequest("make a video of a rocket").kind, "video");
  assert.equal(parseStudioRequest("make a picture of a rocket").kind, "picture");
  assert.equal(sceneTitle("a red mug"), "Red mug");
});

test("one known thing, or solid letters, needs no model", () => {
  assert.equal(plainScene("a red mug"), "Look: studio\nMug | mug | normal | ground | #c8372f | own");
  assert.equal(plainScene("a golden trophy at sunset"), "Look: sunset\nTrophy | trophy | normal | ground | #dba52a | metal");
  assert.match(plainScene("a spinning glass heart gem"), /^$|gem/);
  assert.match(plainScene("a floating planet at night"), /^Look: night\nPlanet \| planet \| normal \| ground \| own \| own \| float$/);
  for (const [said, text, color] of [["my name KYLE in gold letters", "", ""], ["KYLE in gold letters", "KYLE", "#dba52a"], ["gold letters that say Athena", "Athena", "#dba52a"], ["the words Happy Birthday in pink", "Happy Birthday", "#ee82ab"], ["a sign that says OPEN in red", "OPEN", "#c8372f"]]) {
    const list = plainScene(said); if (!text) continue;
    assert.ok(list.includes(`letters "${text}"`) && list.includes(color), `${said}: ${list}`);
  }
  for (const said of ["a cat next to a christmas tree", "a dragon", "my name in gold", "a mug on a table"]) assert.equal(plainScene(said), "", said);
});

test("every ready thing and every shape stands on the ground with numbers Blender can use", () => {
  for (const name of THINGS) {
    assert.equal(thingNamed(name), name);
    const plan = readScene(`X | ${name} | normal | ground | own | own`), all = plan.groups[0].parts;
    for (const p of all) {
      assert.match(p.color, /^#[0-9a-f]{6}$/i, name);
      assert.ok([...p.size, ...p.at, ...p.turn, ...(p.path ?? []).flat(), ...(p.profile ?? []).flat(), ...(p.points ?? []).flat()].every(Number.isFinite) && p.size.every(v => v > 0), name);
      assert.ok(Math.max(p.path?.length ?? 0, p.profile?.length ?? 0, p.points?.length ?? 0) <= 64, name);
    }
    const { low, high } = box(plan.groups[0]);
    assert.ok(name === "rock" || Math.abs(low[2]) < 0.005, `${name} ${low[2]}`); assert.ok(high[2] > 0.05 && high[2] < 3, `${name} ${high[2]}`);
  }
  for (const shape of SHAPES_3D) {
    const { low, high } = boundsOf(buildShape(shape, [20, 6, 20], "#ffffff", "matte", "Hi"));
    assert.ok(Math.abs(low[2]) < 0.6 && high[2] > 5, `${shape} ${low} ${high}`);
  }
  assert.equal(buildThing("mug", "#112233", "metal")[0].color, "#112233");
});

test("places are worked out from words, in any order", () => {
  const plan = readScene("Look: night\nMug | mug | normal | on Table, left | own | own\nTable | table | normal | ground | own | own\nBook | book | normal | on Table | own | own\nCat | cat | normal | right of the table | own | own\nGift | gift | small | 3 around Cat | own | own");
  assert.equal(plan.look, "night");
  const [table] = by(plan, "Table").map(box), [mug] = by(plan, "Mug").map(box), [book] = by(plan, "Book").map(box), [cat] = by(plan, "Cat").map(box);
  assert.ok(Math.abs(mug.low[2] - table.high[2]) < 0.01 && Math.abs(book.low[2] - table.high[2]) < 0.01);
  assert.ok(mug.high[0] <= book.low[0] + 0.001 || book.high[0] <= mug.low[0] + 0.001 || mug.high[1] <= book.low[1] + 0.001 || book.high[1] <= mug.low[1] + 0.001, "they do not sit inside each other");
  assert.ok(cat.low[0] > table.high[0] && Math.abs(cat.low[2]) < 0.01);
  assert.equal(by(plan, "Gift").length, 3);
  // A lawn holds everything that stands on it.
  const garden = readScene("Lawn | cylinder | 100 x 100 x 5 | ground | #5f9e46 | matte\nHouse | house | normal | ground | own | own\nTree | tree | normal | ground | own | own"), [lawn] = by(garden, "Lawn").map(box);
  for (const name of ["House", "Tree"]) { const [b] = by(garden, name).map(box); assert.ok(Math.abs(b.low[2] - lawn.high[2]) < 0.01 && b.low[0] > lawn.low[0] && b.high[0] < lawn.high[0], name); }
  const [house, tree] = ["House", "Tree"].map(n => box(by(garden, n)[0])); assert.ok(house.high[0] <= tree.low[0] || tree.high[0] <= house.low[0]);
  assert.equal(readScene("Christmas tree | tree | normal | ground | own | own").groups[0].parts.length, buildThing("pine").length);
  assert.equal(readScene("Tree | christmas tree | normal | ground | own | own").groups[0].parts.length, buildThing("pine").length);
  // A circle of names that point at each other still ends.
  assert.equal(readScene("A | box | 9 | on B | red | matte\nB | box | 9 | on A | red | matte").groups.length, 2);
  assert.equal(readScene(Array.from({ length: 60 }, (_, i) => `C${i} | cake | normal | 12 on ground | own | own`).join("\n")).groups.flatMap(g => g.parts).length <= 400, true);
});

test("a reply is cut down to the list, and nothing else comes through", () => {
  const list = sceneLines("Sure!\n```\n**Look: Sunset**, warm\n1. Boat | sailboat | big | ground | #ffffff | glossy\nSky | import os | 3 | ground | red | matte\nBall | sphere | 10 x 10 x 10 | right of Boat | red | glossy\n| bounce\n```");
  assert.equal(list, "Look: sunset\nBoat | sailboat | big | ground | #ffffff | glossy\nBall | sphere | 10 x 10 x 10 | right of Boat | red | glossy | bounce");
  const plan = readScene(list); assert.equal(plan.groups.length, 2); assert.equal(plan.groups[1].move, "bounce");
  assert.equal(sceneLines("I cannot do that."), ""); assert.equal(readScene("hello"), null);
  assert.equal(declined("NO."), true); assert.equal(declined("Nose | ball | 3 | ground | red | matte"), false);
  assert.match(sceneProblem("Look: night\nX | dragon | normal | ground"), /“dragon” is not a thing/); assert.equal(sceneProblem(list), "");
  assert.match(scenePrompt("make it bigger", "Look: night\nMug | mug"), /as it stands:\nLook: night/);
});

test("simple changes are made without the model", () => {
  const mug = plainScene("a red mug");
  assert.match(plainChange(mug, "make it blue"), /#2c6fc4 \| own$/); assert.match(plainChange(mug, "turn it into gold"), /#dba52a \| metal$/);
  assert.match(plainChange(mug, "make it glass"), /#c8372f \| glass$/); assert.match(plainChange(mug, "at night"), /^Look: night\n/); assert.match(plainChange(mug, "dark background"), /^Look: dark\n/);
  for (const said of ["add a tree", "make it bigger", "make the handle blue"]) assert.equal(plainChange(mug, said), "", said);
  assert.equal(plainChange(`${mug}\nCat | cat | normal | right of Mug | own | own`, "make it blue"), "");
});

test("a scene is kept with its list, and older works are read as before", () => {
  let kept = null; const storage = { getItem: () => kept, setItem: (_, v) => { kept = v; } }, id = "2f1c4f0e-8d43-4a57-9df4-0a3a1c1c1c1c", words = "Look: night\n" + "Mug | mug | normal | ground | own | own\n".repeat(20);
  saveWorks([{ id: "a", kind: "scene", brief: "a mug", title: "Mug", at: 1, pieces: [{ state: "done", id, words, film: true, shape: "tall", seconds: 9 }] }, { id: "b", kind: "picture", brief: "x", title: "X", at: 1, pieces: [{ state: "done", id, words: "w", shape: "wide" }] }], storage);
  const [scene, picture] = loadWorks(storage);
  assert.deepEqual([scene.pieces[0].words, scene.pieces[0].film, scene.pieces[0].shape], [words, true, "tall"]); assert.equal("film" in picture.pieces[0], false); assert.equal(KINDS.scene.ext, "png");
});

test("water lies under everything, stars hang above it, and what is said twice is built once", () => {
  const plan = readScene("Look: night\nBoat | boat | small | ground | own | own\nWater | half ball | 900 x 900 x 20 | ground | #0066cc | glossy\nStars | star | small | 5 around Boat | #ffffff | glow\nTrees | tree | small | 5 around Boat | own | own\nTrees | tree | small | 5 around Boat | own | own\nShadow | box | 90 x 90 x 1 | ground | #000000 | matte");
  const of = name => plan.groups.filter(g => g.name === name);
  assert.deepEqual(["Boat", "Water", "Stars", "Trees", "Shadow"].map(n => of(n).length), [1, 1, 5, 5, 0]);
  assert.ok(of("Water")[0].at[2] < 0 && of("Stars").every(s => s.at[2] > of("Boat")[0].at[2] + 0.3));
  assert.match(scenePrompt("a campfire next to a fire truck in the snow"), /they are in the request: campfire/);
  assert.doesNotMatch(scenePrompt("something nice"), /they are in the request/);
});
