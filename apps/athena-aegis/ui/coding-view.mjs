/**
 * CODE-BLOCKS-1: the page. On one side the blocks, on the other what the light
 * does with them. Blockly is loaded when the page is opened and taken apart
 * when it is closed.
 */
import { defineBlocks, loadBlockly, shelf } from "./coding-blocks.mjs";
import { createBoard } from "./coding-board.mjs";
import { DRAW_BLOCKS, PICTURES, PUZZLES, cleanProgram, countSteps, createCodingStore, fromBlocks, readBoard, runDrawing, runPuzzle, toBlocks } from "./coding-run.mjs";
import { plainTrouble } from "./trouble.mjs";

const ENDS = {
  off: "The light left the path. Look at the block that shines, and try again.", short: "The light stopped before the gate. What is still missing?", stars: "The light is at the gate, but a star is still waiting.",
  long: "The light goes round and round and never arrives. Change something inside the loop.", empty: "Drag a block under the green one first.",
};
const DRAW = "Snap blocks together and press Go. The light draws what they say.";

/** @param host {storage, language, translate(text), motion(), speak(text), hush(), tone(name), save(name, bytes) or null: a child's profile writes no files} */
export function createCodingView(root, host) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-cd]")].map(node => [node.dataset.cd, node])), tabs = [...root.querySelectorAll("[data-cd-tab]")], t = host.translate ?? (text => text);
  let store = createCodingStore(host.storage), tab = "puzzle", Blockly = null, blocks = null, flat = null, hinted = false, visit = 0, result = null, spoken = "";
  const board = createBoard(ui.board, { motion: host.motion }), puzzle = () => PUZZLES.find(each => each.id === store.at), number = () => PUZZLES.indexOf(puzzle()), draws = () => tab === "draw";
  const program = () => blocks ? fromBlocks(Blockly.serialization.workspaces.save(blocks), draws() ? "draw" : "puzzle") : [];
  const say = text => { ui.said.textContent = spoken = text; };
  /** On a phone the blocks lie in a row below; beside each other there is room for a column. */
  const upright = () => ui.blocks.clientWidth < 520;

  /** On a large screen the blocks are as large as the words beside them. */
  const roomy = () => Math.max(.9, Math.min(1.5, ui.blocks.clientWidth / 700, ui.blocks.clientHeight / 700));

  /* ---- the blocks ---- */
  function takeApart() { if (!blocks) return; blocks.dispose(); blocks = null; }
  function build(steps) {
    takeApart(); flat = upright(); Blockly.setParentContainer(root); Blockly.Scrollbar.scrollbarThickness = flat ? 7 : 14; const theme = defineBlocks(Blockly, t, draws());
    blocks = Blockly.inject(ui.blocks, { toolbox: shelf(draws() ? DRAW_BLOCKS : puzzle().blocks, draws()), theme, renderer: "zelos", ...flat && { rendererOverrides: { EMPTY_STATEMENT_INPUT_HEIGHT: 26 } }, media: "./vendor/blockly/media/", sounds: false, modalInputs: false, trashcan: false, comments: false, collapse: false, disable: false, horizontalLayout: flat, toolboxPosition: flat ? "end" : "start", ...!draws() && { maxBlocks: puzzle().most + 1 }, move: { scrollbars: true, drag: true, wheel: true }, zoom: { controls: false, wheel: false, pinch: true, startScale: flat ? .76 : roomy(), minScale: .6, maxScale: 1.8 } });
    put(steps); blocks.clearUndo(); const mine = blocks;
    // Blockly measures its letters on a canvas of its own at the end of the page. It is nothing for a screen reader.
    for (const ruler of document.querySelectorAll(".blocklyComputeCanvas")) ruler.setAttribute("aria-hidden", "true");
    blocks.addChangeListener(event => { if (event.isUiEvent || mine !== blocks || event.type === Blockly.Events.FINISHED_LOADING) return; changed(); });
  }
  /** Lays a program down without telling the change listener. */
  function put(steps) {
    Blockly.Events.disable(); try { Blockly.serialization.workspaces.load(toBlocks(steps, { x: flat ? 16 : 28, y: 20 }), blocks); } finally { Blockly.Events.enable(); }
    blocks.scroll(0, 0); left();
  }
  /** The same, as one step that Undo takes back. */
  function replace(steps) { Blockly.Events.setGroup(true); try { blocks.getTopBlocks().forEach(block => block.dispose(false)); Blockly.serialization.blocks.append(toBlocks(steps, { x: flat ? 16 : 28, y: 20 }).blocks.blocks[0], blocks, { recordUndo: true }); } finally { Blockly.Events.setGroup(false); } blocks.scroll(0, 0); changed(); }
  let before = "";
  function changed() {
    const now = program(), text = JSON.stringify(now); left(); if (text === before) return; before = text;
    if (draws()) store.draw(now); else store.build(puzzle().id, now); if (board.moving || root.dataset.ran !== undefined) reset();
  }
  function left() { if (draws()) { ui.left.textContent = ""; return; } const free = blocks.remainingCapacity(); ui.left.textContent = free > 1 ? `${free} more blocks fit` : free ? "1 more block fits" : "All blocks are used"; }

  /* ---- what the light does ---- */
  function reset() {
    result = null; delete root.dataset.ran; delete root.dataset.won; blocks?.highlightBlock(null); root.toggleAttribute("data-sheet", draws()); if (draws()) board.drawing(); else board.puzzle(readBoard(puzzle()));
    say(draws() ? DRAW : puzzle().task); buttons();
  }
  function buttons() {
    const won = root.dataset.won !== undefined, last = number() === PUZZLES.length - 1; ui.go.textContent = board.moving ? "Stop" : "Go"; ui.go.hidden = won && !last; ui.next.hidden = !won || last; ui.hint.hidden = draws(); ui.hint.textContent = hinted ? "Show me how" : "Hint";
    ui.keep.hidden = !draws() || !host.save; ui.keep.disabled = !result; ui.before.disabled = !number(); ui.after.disabled = last; ui.number.textContent = `Puzzle ${number() + 1} of ${PUZZLES.length}`; ui.levels.hidden = ui.dots.hidden = ui.hear.hidden = draws(); ui.pictures.hidden = !draws(); ui.board.setAttribute("aria-label", draws() ? "The sheet the light draws on" : "The path, the light and the gate");
    [...ui.dots.children].forEach((dot, at) => { const { id } = PUZZLES[at]; dot.toggleAttribute("data-done", store.done.includes(id)); dot.toggleAttribute("data-here", id === store.at); }); for (const button of tabs) button.setAttribute("aria-pressed", String(button.dataset.cdTab === tab));
  }
  async function go() {
    if (board.moving) return reset(); const steps = program(), mine = ++visit, step = move => { if (blocks && move.id) blocks.highlightBlock(move.id); };
    reset(); if (!steps.length) return say(ENDS.empty); root.dataset.ran = ""; host.hush?.();
    if (draws()) {
      const drawing = runDrawing(steps), going = board.draw(drawing, { step }); buttons(); if (!await going || mine !== visit) return;
      result = drawing; blocks?.highlightBlock(null); say(drawing.cut ? "That is as much as fits on one sheet." : drawing.moves.some(move => move.line) ? "Done! Change a number and see what happens." : "The light moved, but it drew nothing yet. Add a line."); host.tone("keep"); return buttons();
    }
    const { moves, end } = runPuzzle(steps, readBoard(puzzle())), going = moves.length ? board.walk(moves, { step }) : Promise.resolve(true); buttons(); if (!await going || mine !== visit) return;
    if (end !== "won") { say(ENDS[end]); host.tone("place"); return buttons(); }
    blocks?.highlightBlock(null); const first = store.solve(puzzle().id), used = countSteps(steps); root.dataset.won = ""; host.tone(first ? "answer" : "keep");
    say(store.done.length === PUZZLES.length && first ? "You solved every puzzle! Now draw something of your own." : used === 1 ? "You did it with 1 block!" : `You did it with ${used} blocks!`); const cheer = board.cheer(); buttons(); if (!ui.next.hidden) ui.next.focus({ preventScroll: true }); if (await cheer && mine === visit) buttons();
  }
  function open(id) { visit++; store.go(id); hinted = false; before = JSON.stringify(cleanProgram(store.built(id))); build(store.built(id)); before = JSON.stringify(program()); reset(); }
  function show(which) {
    visit++; tab = which; hinted = false; if (!draws()) return open(store.at); const steps = store.drawing ?? PICTURES[0].way; build(steps); before = JSON.stringify(program()); reset();
  }

  ui.dots.append(...PUZZLES.map(() => document.createElement("i")));
  ui.pictures.append(...PICTURES.map(({ name, way }) => { const button = document.createElement("button"); button.type = "button"; button.textContent = name; button.addEventListener("click", () => { if (!blocks) return; replace(way); void go(); }); return button; }));
  const press = (name, act) => ui[name].addEventListener("click", () => { if (blocks || name === "close") act(); });
  press("close", () => root.close()); press("go", () => void go()); press("next", () => open(PUZZLES[number() + 1].id)); press("before", () => open(PUZZLES[number() - 1].id)); press("after", () => open(PUZZLES[number() + 1].id));
  press("undo", () => blocks.undo(false)); press("clear", () => replace([])); press("hear", () => void host.speak?.(t(spoken)));
  press("hint", () => { if (hinted) { replace(puzzle().way); say("Here is one way. Press Go and watch the blocks light up."); hinted = false; } else { reset(); say(puzzle().hint); hinted = true; } buttons(); });
  press("keep", async () => { if (!result) return; try { const blob = await board.picture(); if (await host.save("drawing-with-code.png", new Uint8Array(await blob.arrayBuffer()))) say("Saved as a picture."); } catch (error) { ui.said.textContent = plainTrouble(error); } });
  for (const button of tabs) button.addEventListener("click", () => { if (blocks && button.dataset.cdTab !== tab) show(button.dataset.cdTab); });
  // Escape puts down a block or closes a list first; only then does it leave the page.
  root.addEventListener("keydown", event => { if (event.key === "Escape" && blocks && (Blockly.DropDownDiv.isVisible() || Blockly.WidgetDiv.isVisible() || Blockly.KeyboardMover.mover.isMoving())) event.preventDefault(); }, true);
  root.addEventListener("close", () => { visit++; board.stop(); host.hush?.(); takeApart(); });
  new window.ResizeObserver(() => { if (!root.open || !blocks) return; if (upright() !== flat) { const steps = program(); build(steps); } else Blockly.svgResize(blocks); if (!board.moving) board.fit(); }).observe(ui.blocks);

  return {
    get isOpen() { return root.open; },
    /** LAB-TALK-1: which puzzle is open and how far somebody got. */
    get state() { const { task, hint } = puzzle(); return { number: number() + 1, many: PUZZLES.length, done: store.done.length, task, hint, draws: draws(), said: spoken }; },
    /** What was asked for in words, as if its button was pressed. @returns what the chat says about it: the task of the puzzle that came, "empty" when there is no picture yet, or "" */
    does({ press: name, goto, tab: which }) {
      if (!blocks) return ""; if (goto) { if (draws()) tab = "puzzle"; open(PUZZLES[goto - 1].id); return puzzle().task; } if (which) { if (tab !== which) show(which); return ""; }
      if (name === "way") { hinted = true; ui.hint.click(); return ""; } if (name === "hint") hinted = false;
      if (name === "keep" && !result) return "empty"; ui[name].click(); return "";
    },
    forget() { store.forget(); store = createCodingStore(host.storage); if (root.open && blocks) show(tab); },
    /** @param wish {draw} the drawing sheet instead of the puzzles */
    async open(wish = {}) {
      if (!root.open) root.showModal(); if (wish.draw) tab = "draw"; board.fit(); buttons(); say("Getting the blocks ready…"); root.querySelector("h2").focus({ preventScroll: true });
      try { Blockly = await loadBlockly(document, host.language); if (!root.open) return; board.fit(); show(tab); } catch (error) { say(plainTrouble(error)); }
    },
  };
}
