/**
 * CODE-BLOCKS-1: the blocks themselves. Blockly (Apache-2.0, vendor/blockly)
 * draws them, snaps them together and lets the keyboard move them. It is loaded
 * when the page opens. Its own sounds are off and its pictures come from here,
 * so it asks no other server for anything.
 */
import { GROWTH, INKS, LENGTHS, ANGLES, MANY, SIDES, TIMES } from "./coding-run.mjs";

let engine = null;
const script = (document, src) => new Promise((done, fail) => { const tag = document.createElement("script"); tag.src = src; tag.onload = done; tag.onerror = () => { tag.remove(); fail(new Error("The coding blocks could not be loaded.")); }; document.head.append(tag); });
export function loadBlockly(document, language = "en") {
  return engine ??= (async () => {
    await script(document, "./vendor/blockly/blockly_compressed.js"); await script(document, `./vendor/blockly/msg/${{ pt: "pt-br", es: "es", fr: "fr", de: "de", it: "it" }[language] ?? "en"}.js`);
    return document.defaultView.Blockly;
  })().catch(error => { engine = null; throw error; });
}

// No word may begin or end all of them: Blockly would take it out and put it on the block.
const WHERE = { ahead: "ahead", left: "to the left", right: "to the right" };
const list = (name, options) => ({ type: "field_dropdown", name, options }), inside = name => ({ type: "input_statement", name });
/** The words on the blocks are translated before Blockly measures them. */
export function blockWords(t, draws = false) {
  const ways = [[`${t("left")} ↺`, "left"], [`${t("right")} ↻`, "right"]], numbers = values => values.map(value => [String(value), String(value)]);
  return [
    { type: "cd_start", message0: t("When I press Go"), nextStatement: null, style: "cd_start" },
    { type: "cd_forward", message0: t("Step forward"), style: "cd_move" },
    { type: "cd_turn", message0: t("Turn %1"), args0: [list("way", ways)], style: "cd_turn" },
    { type: "cd_repeat", message0: t("Repeat %1 times"), args0: [list("times", numbers(draws ? MANY : TIMES))], message1: "%1", args1: [inside("body")], style: "cd_loop" },
    { type: "cd_until", message0: t("Repeat until the gate"), message1: "%1", args1: [inside("body")], style: "cd_loop" },
    { type: "cd_if", message0: t("If there is a path %1"), args0: [list("side", SIDES.map(side => [t(WHERE[side]), side]))], message1: "%1", args1: [inside("body")], style: "cd_ask" },
    { type: "cd_ifelse", message0: t("If there is a path %1"), args0: [list("side", SIDES.map(side => [t(WHERE[side]), side]))], message1: "%1", args1: [inside("body")], message2: t("Otherwise"), message3: "%1", args3: [inside("other")], style: "cd_ask" },
    { type: "cd_line", message0: t("Draw a line %1 long"), args0: [list("length", numbers(LENGTHS))], style: "cd_move" },
    { type: "cd_hop", message0: t("Jump %1 far"), args0: [list("length", numbers(LENGTHS))], style: "cd_move" },
    { type: "cd_spin", message0: t("Turn %1 by %2"), args0: [list("way", ways), list("angle", ANGLES.map(angle => [`${angle}°`, String(angle)]))], style: "cd_turn" },
    { type: "cd_ink", message0: t("Color %1"), args0: [list("ink", Object.keys(INKS).map(ink => [t(ink[0].toUpperCase() + ink.slice(1)), ink]))], style: "cd_ask" },
    { type: "cd_grow", message0: t("Make lines %1 longer"), args0: [list("by", numbers(GROWTH))], style: "cd_ask" },
  ].map(block => block.type === "cd_start" ? block : { ...block, previousStatement: null, nextStatement: null });
}
/** What lies ready to drag, with values that are useful at once. */
export const shelf = (kinds, draws = false) => ({ kind: "flyoutToolbox", contents: kinds.map(kind => ({ kind: "block", type: `cd_${kind}`, fields: { ...kind === "line" || kind === "hop" ? { length: "50" } : kind === "spin" ? { way: "right", angle: "90" } : kind === "repeat" ? { times: draws ? "4" : "3" } : kind === "grow" ? { by: "5" } : {} } })) });

const paint = (main, dark, light) => ({ colourPrimary: main, colourSecondary: dark, colourTertiary: light });
export function defineBlocks(Blockly, t, draws = false) {
  // The drawing board has larger numbers to repeat than the puzzles.
  const blocks = blockWords(t, draws); for (const { type } of blocks) delete Blockly.Blocks[type]; Blockly.common.defineBlocksWithJsonArray(blocks);
  return Blockly.Theme.defineTheme("athena", { name: "athena", base: Blockly.Themes.Zelos, startHats: true,
    blockStyles: { cd_start: { ...paint("#1b7a45", "#146036", "#5fd596"), hat: "cap" }, cd_move: paint("#2a6fc4", "#1f569b", "#8cc4ff"), cd_turn: paint("#0f7a85", "#0b5d66", "#6fdde6"), cd_loop: paint("#a45c00", "#7f4700", "#ffc45a"), cd_ask: paint("#7552d6", "#5a3dad", "#c4afff") },
    componentStyles: { workspaceBackgroundColour: "#081a3600", flyoutBackgroundColour: "#0d2750", flyoutForegroundColour: "#e4f1ff", flyoutOpacity: 1, scrollbarColour: "#7fb4e8", scrollbarOpacity: .28, insertionMarkerColour: "#ffffff", insertionMarkerOpacity: .35, selectedGlowColour: "#ffe2a0", replacementGlowColour: "#ffe2a0" },
    fontStyle: { family: "DM Sans, system-ui, sans-serif", weight: "600", size: 12 } });
}
