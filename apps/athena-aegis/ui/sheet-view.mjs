/**
 * SPREADSHEET-1: the page. The cells on the screen are ordinary elements that
 * are used again while it scrolls; row 1, the letters and the numbers stay at the
 * edge by themselves. What is typed goes to the engine in its worker
 * (sheet-worker.mjs), and what stands in a cell always comes back from there.
 */
import { KEEP_BYTES, LAST_COLUMN, LAST_ROW, MOST_BYTES, READY, bareName, between, columnName, createAxis, decodeText, fewerDecimals, inkOn, linesIn, lostParts, oldOffice, parseRows, putCell, rangeName, sheetKind, toCommas, wantsCell } from "./sheet-logic.mjs";

import { openDesk } from "./sheet-desk.mjs";
import { CANT, TOO_LONG, WAYS, findWish, foundSaid, missSaid, sortSaid, sortWish } from "./sheet-sort.mjs";
import { sheetTalk } from "./sheet-talk.mjs";

export const SHEET_KEY = "athena.sheet.v1";
/** The smallest letters a number gets to fit its column, as a part of its own size. */
const SMALLEST = .74;
const FILLS = [["none", "No color", ""], ["yellow", "Yellow", "#FFE699"], ["green", "Green", "#A9D8A0"], ["blue", "Blue", "#A8D0F5"], ["red", "Red", "#F5B0A8"], ["purple", "Purple", "#D3BDF0"], ["gray", "Gray", "#CBD2DC"]];
const tobase = bytes => { let text = ""; for (let at = 0; at < bytes.length; at += 32768) text += String.fromCharCode(...bytes.subarray(at, at + 32768)); return btoa(text); }, frombase = text => Uint8Array.from(atob(text), sign => sign.charCodeAt(0));

/**
 * @param host.storage of the person  @param host.save(name, bytes) resolves to the file's name or null
 * @param host.ask(file) hands the sheet to the chat, or null where that is closed  @param host.how { language, region, zone, currency }
 */
export function createSheetView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-sht]")].map(node => [node.dataset.sht, node])), make = (tag, name) => { const node = document.createElement(tag); if (name) node.className = name; return node; };
  const pen = make("canvas").getContext("2d"), inner = make("div", "sht-inner"), bands = Object.fromEntries(["top", "side", "corner"].map(name => { const node = make("div", `sht-band sht-${name}`); inner.append(node); return [name, node]; })), handle = make("i", "sht-handle"), cellBox = make("input", "sht-in"); ui.stage.append(inner);
  // What stands in the cells is the owner's own: a column named "Date" is not called "Datum" in the German app.
  inner.translate = false;
  cellBox.autocomplete = "off"; cellBox.spellcheck = false; cellBox.setAttribute("aria-label", host.translate("What stands in this cell"));
  let desk = null, page = null, name = "", opened = false, changed = false, tooBig = false, before = null, last = null, asking = false, goal = null, stamp = 0, frame = 0, keeping = 0, counting = 0, saying = 0, saving = false, waiting = 0, panel = "";
  // SHEET-SORT-1: the table around the chosen cell, the column it is sorted by, whether its top line stays (when the owner said so), and what was sorted or looked for last.
  let table = null, by = null, topped = null, lastSort = null, lastFind = "", typing = 0;
  let from = { row: 1, column: 1 }, to = from, edit = null, drag = null, spoken = 0, ready = { area: "", copy: null };
  let k = 1, words = 1, headW = 46, headH = 28, rowAxis, columnAxis, frozen = { rows: 0, columns: 0 }, merges = [], used = { rows: 0, columns: 0 }, wish = { rows: 0, columns: 0 }, seenRows = [], seenColumns = [], tabsNow = "";
  const nodes = new Map(), PLAIN = Object.freeze({ text: "", content: "", kind: "", money: false, style: Object.freeze({ size: 12, color: "", fill: "", align: "general", format: "general" }) }), range = () => { let area = between(from, to); for (let again = true; again;) { again = false; for (const one of merges) { const end = { bottom: one.row + one.height - 1, right: one.column + one.width - 1 }; if (one.row <= area.bottom && end.bottom >= area.top && one.column <= area.right && end.right >= area.left && (one.row < area.top || one.column < area.left || end.bottom > area.bottom || end.right > area.right)) { area = { top: Math.min(area.top, one.row), left: Math.min(area.left, one.column), bottom: Math.max(area.bottom, end.bottom), right: Math.max(area.right, end.right) }; again = true; } } } return area; };
  const wholes = area => ({ columns: area.top === 1 && area.bottom === LAST_ROW, rows: area.left === 1 && area.right === LAST_COLUMN }), mergeAt = (row, column) => merges.find(one => row >= one.row && row < one.row + one.height && column >= one.column && column < one.column + one.width);

  function say(text = "", tone = "", stays = false) { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; root.dataset.said = String(!!text); if (text && !stays) saying = setTimeout(() => say(""), 9000); }
  const fail = error => { console.warn("sheet:", error); say("That did not work here. Nothing was changed.", "error"); };

  /* Where things lie. */
  function measure() {
    const worn = view.getComputedStyle(ui.stage), px = Number.parseFloat(worn.getPropertyValue("--a-u")) || 16;
    // LARGE-TEXT-1: a phone set to larger text enlarges the words and not the cells, so the sheet grows as a whole, and its words by no more than that.
    words = Number.parseFloat(worn.getPropertyValue("--words")) || 1; k = Math.max(1, px / 16) * Math.min(1.3, Math.max(1, words)); ({ merges, frozen, used } = page);
    rowAxis = createAxis(page.heights.length, row => Math.round(Math.max(page.heights[row - 1], lines.get(row) ?? 0) * k)); columnAxis = createAxis(page.widths.length, column => Math.round(page.widths[column - 1] * k));
    headH = Math.round(28 * k); headW = Math.round(Math.max(40, 18 + 8.5 * String(rowAxis.count).length) * k); inner.style.width = `${headW + columnAxis.total + 8}px`; inner.style.height = `${headH + rowAxis.total + 8}px`; root.dataset.lines = String(page.lines);
  }
  const keyOf = (row, column) => row * 20000 + column, cellFacts = (row, column) => known.get(keyOf(row, column)) ?? PLAIN;
  /** What the next answer has to bring: the cells on the screen with some around them, and the chosen one. */
  const window_ = () => { const wide = (list, by, most) => { const first = list[0] ?? 1, end = list.at(-1) ?? 1, out = new Set(list); for (let nr = Math.max(1, (list.find(nr => nr > (list === seenRows ? frozen.rows : frozen.columns)) ?? first) - by); nr <= Math.min(most, end + by); nr++) out.add(nr); return out; }; const rows = wide(seenRows, 25, LAST_ROW), columns = wide(seenColumns, 4, LAST_COLUMN); rows.add(from.row); columns.add(from.column); return { rows: [...rows], columns: [...columns], wish }; };
  /** What the engine says about the sheet now. */
  function use(state) {
    if (!state) return; page = state; known = new Map(state.cells.map(cell => [keyOf(cell.row, cell.column), cell])); const names = JSON.stringify([state.sheets, state.sheet]); if (names !== tabsNow) { tabsNow = names; tabs(); tall.clear(); } grow(); measure();
    if (goal && goal.row <= rowAxis.count && goal.column <= columnAxis.count) { const { row, column } = goal; goal = null; bring(row, column); } around(); later();
  }
  /** Asks for what is missing on the screen, one question at a time. */
  async function fetchCells() { if (asking || !desk) return; const mine = desk; asking = true; try { const { state } = await mine.ask("cells", [], window_()); if (desk === mine) use(state); } catch (error) { if (desk === mine) broke(error); } finally { asking = false; } }
  const fontOf = (style, grown = 1) => `${style.italic ? "italic " : ""}${style.bold ? 650 : 400} ${Math.max(12, Math.round(style.size * 1.08)) * k / grown}px `, face = () => view.getComputedStyle(ui.stage).fontFamily;
  let faceNow = ""; const wide = (text, style) => { pen.font = fontOf(style) + (faceNow ||= face()); return pen.measureText(text).width; };
  /**
   * WRAP-GROWS-1: a file says that words go on in the next line, but seldom how
   * high the row then is; every program works that out when it opens it. So does
   * this one, for the cells it has seen. Nothing of it is written into the file.
   */
  const tall = new Map(), lines = new Map();
  function grow() {
    const plain = page.heights.at(-1); lines.clear();
    for (const [key, { row, column, text, kind, style }] of known) { if (!style.wrap || kind !== "text" || !text || Math.abs(page.heights[row - 1] - plain) > .5 || page.merges.some(one => row >= one.row && row < one.row + one.height && column >= one.column && column < one.column + one.width)) tall.delete(key); else tall.set(key, { row, high: linesIn(text, page.widths[column - 1] * k - 13 * k, words => wide(words, style)) * Math.max(12, Math.round(style.size * 1.08)) * 1.3 + 8 }); }
    for (const { row, high } of tall.values()) if (high > plain && high > (lines.get(row) ?? 0)) lines.set(row, Math.min(400, high));
  }
  /** Words run on over empty cells beside them, as in every spreadsheet. A number that has no room is not cut, for a cut number is a wrong one. */
  function look(row, column, width) {
    const { text, kind, style } = cellFacts(row, column), out = { text, align: { left: "left", right: "right", center: "center", centerContinuous: "center" }[style.align] ?? (kind === "number" ? "right" : kind === "text" || !kind ? "left" : "center"), room: width };
    if (!text || style.wrap && kind === "text") return out; const need = wide(text, style) + 12 * k; if (need <= width) return out;
    if (kind === "number") {
      // ROOM-FOR-NUMBERS-1: a file's columns were made for narrower letters. An unrounded number shows fewer decimals, as in Excel, and a date or an amount gets slightly smaller letters.
      const room = width - 12 * k, shorter = style.format === "general" ? fewerDecimals(text, words => wide(words, style) <= room) : ""; if (shorter) { out.text = shorter; out.cut = true; return out; }
      const by = Math.floor(100 * room / (need - 12 * k)) / 100; if (by >= SMALLEST) { out.by = by; return out; }
      out.text = "#".repeat(Math.max(1, Math.floor((width - 12 * k) / (wide("#", style) || 8)))); out.cut = true; return out;
    }
    if (out.align === "left") for (let next = column + 1; out.room < need && next <= columnAxis.count && known.has(keyOf(row, next)) && !cellFacts(row, next).text && !mergeAt(row, next); next++) out.room += columnAxis.size(next); return out;
  }
  function put(key, layer, className, x, y, w, h, fresh) {
    let node = nodes.get(key); if (!node) { node = make("div", className); node.append(make("span", "sht-words")); layer.append(node); nodes.set(key, node); }
    node.seen = stamp; const place = `${x} ${y} ${w} ${h}`; if (node.place !== place) { node.place = place; Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }); } fresh(node, node.firstChild); return node;
  }
  function drawCell(row, column) {
    const one = mergeAt(row, column); if (one) { row = one.row; column = one.column; } const key = `${row},${column}`; if (nodes.get(key)?.seen === stamp) return;
    const x = headW + columnAxis.start(column), y = headH + rowAxis.start(row), w = (one ? columnAxis.end(column + one.width - 1) : columnAxis.end(column)) + headW - x, h = (one ? rowAxis.end(row + one.height - 1) : rowAxis.end(row)) + headH - y; if (!w || !h) return;
    const layer = row <= frozen.rows ? column <= frozen.columns ? bands.corner : bands.top : column <= frozen.columns ? bands.side : inner, area = shown, inside = row >= area.top && row <= area.bottom && column >= area.left && column <= area.right, active = row === from.row && column === from.column, writing = edit && edit.row === row && edit.column === column;
    const { style } = cellFacts(row, column), seen = writing ? { text: edit.text, align: "left", room: w } : look(row, column, w), ink = inkOn(style.fill, style.color), end = row === one?.row && one || { height: 1, width: 1 };
    const node = put(key, layer, "sht-cell", x, y, w, h, (node, span) => {
      const sign = [seen.text, seen.align, seen.room, seen.by, ink, style.fill, style.bold, style.italic, style.under, style.strike, style.size, style.wrap, inside, active, writing, k].join("\u0001"); if (node.sign === sign) return; node.sign = sign;
      if (span.textContent !== seen.text) span.textContent = seen.text; node.title = seen.cut ? cellFacts(row, column).text : ""; span.style.cssText = `max-width:${Math.max(0, seen.room - 1)}px;font:${fontOf(style, words / (seen.by ?? 1))}var(--a-face);${ink ? `color:${ink};` : ""}${style.under || style.strike ? `text-decoration:${style.under ? "underline " : ""}${style.strike ? "line-through" : ""};` : ""}`;
      node.style.backgroundColor = style.fill || ""; node.dataset.align = seen.align; node.toggleAttribute("data-wrap", style.wrap); node.toggleAttribute("data-in", inside && !(active && area.top === area.bottom && area.left === area.right)); node.toggleAttribute("data-at", active); node.toggleAttribute("data-over", seen.room > w); node.toggleAttribute("data-write", !!writing);
    });
    if (row + end.height - 1 === area.bottom && column + end.width - 1 === area.right && !edit) { if (handle.parentNode !== node) node.append(handle); } else if (handle.parentNode === node) handle.remove();
  }
  let known = new Map(), shown = { top: 1, left: 1, bottom: 1, right: 1 };
  function draw() {
    if (!page || ui.work.hidden || !root.open) return; stamp++; const { scrollLeft, scrollTop, clientWidth, clientHeight } = ui.stage; if (!clientWidth) return;
    // Near the end there is more to come, as far as a sheet goes.
    if (scrollTop + clientHeight > headH + rowAxis.total - 200 && rowAxis.count < LAST_ROW && scrollTop > 0) wish = { ...wish, rows: Math.min(LAST_ROW, rowAxis.count + 200) }; if (scrollLeft + clientWidth > headW + columnAxis.total - 200 && columnAxis.count < LAST_COLUMN && scrollLeft > 0) wish = { ...wish, columns: Math.min(LAST_COLUMN, columnAxis.count + 10) };
    shown = range(); const list = (axis, start, room, still) => { const out = []; for (let nr = 1; nr <= still; nr++) if (axis.size(nr)) out.push(nr); const first = Math.max(still + 1, axis.at(start + axis.end(still)) - 1); for (let nr = first; nr <= axis.count && axis.start(nr) < start + room; nr++) if (axis.size(nr)) out.push(nr); return out; };
    const rows = list(rowAxis, scrollTop, clientHeight, frozen.rows), columns = list(columnAxis, scrollLeft, clientWidth, frozen.columns), whole = wholes(shown); seenRows = rows; seenColumns = columns; const head = on => node => node.toggleAttribute("data-on", on);
    put("corner", bands.corner, "sht-head sht-all", 0, 0, headW, headH, head(whole.columns && whole.rows));
    for (const column of columns) put(`c${column}`, column <= frozen.columns ? bands.corner : bands.top, "sht-head", headW + columnAxis.start(column), 0, columnAxis.size(column), headH, (node, span) => { if (span.textContent !== columnName(column)) span.textContent = columnName(column); node.toggleAttribute("data-on", column >= shown.left && column <= shown.right); });
    for (const row of rows) put(`r${row}`, row <= frozen.rows ? bands.corner : bands.side, "sht-head", 0, headH + rowAxis.start(row), headW, rowAxis.size(row), (node, span) => { if (span.textContent !== String(row)) span.textContent = row; node.toggleAttribute("data-on", row >= shown.top && row <= shown.bottom); });
    for (const row of rows) for (const column of columns) drawCell(row, column);
    for (const [key, node] of nodes) if (node.seen !== stamp && !node.contains(cellBox)) { if (node.contains(handle)) handle.remove(); node.remove(); nodes.delete(key); }
    bands.top.toggleAttribute("data-still", frozen.rows > 0); bands.side.toggleAttribute("data-still", frozen.columns > 0);
    if (wish.rows > rowAxis.count || wish.columns > columnAxis.count || rows.some(row => !known.has(keyOf(row, columns.at(-1)))) || columns.some(column => !known.has(keyOf(rows.at(-1), column))) || !known.has(keyOf(from.row, from.column)) || rows.length && !known.has(keyOf(rows[frozen.rows] ?? rows[0], columns[0]))) void fetchCells();
  }
  const later = () => { frame ||= view.requestAnimationFrame(() => { frame = 0; draw(); }); };

  /* What is around the cells. */
  function around() {
    const area = range(), one = rangeName(area); if (ui.name.textContent !== one) ui.name.textContent = one; if (!edit) { const { content: text } = cellFacts(from.row, from.column); if (ui.bar.value !== text) ui.bar.value = text; } root.dataset.writing = String(!!edit);
    const { style } = cellFacts(from.row, from.column); ui.bold.setAttribute("aria-pressed", String(!!style.bold)); ui.italic.setAttribute("aria-pressed", String(!!style.italic)); ui.money.setAttribute("aria-pressed", String(cellFacts(from.row, from.column).money)); ui.percent.setAttribute("aria-pressed", String(/%/.test(style.format)));
    ui.undo.disabled = !page.canUndo; ui.redo.disabled = !page.canRedo; ui.fill.disabled = area.top === area.bottom && area.top === 1; for (const node of ui.fills.children) node.setAttribute("aria-pressed", String((node.dataset.fill || "") === (style.fill || "").toUpperCase()));
    for (const [node, name] of [[ui.colors, "fills"], [ui.lines, "parts"], [ui.order, "sorts"], [ui.seek, "finds"]]) { node.setAttribute("aria-expanded", String(panel === name)); ui[name].hidden = panel !== name; } ui.freeze.setAttribute("aria-pressed", String(frozen.rows > 0)); ui.title.textContent = name;
    ui.now.textContent = `${one}${area.top === area.bottom && area.left === area.right ? `: ${cellFacts(from.row, from.column).text || host.translate("empty")}` : ""}`; facts(area);
  }
  function facts(area) {
    const name = `${page.sheet} ${rangeName(area)}`; clearTimeout(counting); if (ready.area !== name) { ready = { area: name, copy: null }; ui.facts.textContent = ""; } if (drag) return;
    counting = setTimeout(async () => {
      const mine = desk; if (!mine) return; if (panel === "sorts") void aboutTable(); let got; try { got = (await mine.ask("facts", [area])).value; } catch (error) { if (desk === mine) broke(error); return; } if (desk !== mine || ready.area !== name) return; ready.copy = got.copy;
      const dates = /[dmy]/i.test(cellFacts(area.top, area.left).style.format.replace(/"[^"]*"|\[[^\]]*\]|general/gi, ""));
      ui.facts.textContent = !got.filled ? "" : got.count && !dates ? [["Sum", got.sum], ["Average", got.average], ["Cells", got.count]].map(([word, value]) => `${host.translate(word)} ${value}`).join("   ") : `${host.translate("Cells")} ${got.filled}`;
    }, 140);
  }
  function tabs() {
    const list = page.sheets.filter(({ hidden }) => !hidden); ui.tabs.replaceChildren(...list.map(({ name, at }) => { const node = make("button"); node.type = "button"; node.textContent = name; node.dataset.at = at; node.setAttribute("aria-pressed", String(at === page.sheet)); return node; })); ui.dropsheet.disabled = list.length < 2;
  }
  function show() { ui.start.hidden = !!opened; ui.work.hidden = !opened; root.dataset.page = opened ? "work" : "start"; ui.goon.hidden = !desk || opened; ui.back.hidden = !before; if (desk) ui.goon.textContent = `${host.translate("Go on with")} ${name}`; if (before) ui.back.textContent = `${host.translate("Bring back")} ${before.name}`; if (opened) { measure(); around(); later(); } }
  /** The engine broke: what was there a moment ago is opened again. */
  function broke(error) { if (error?.message === "closed") return; if (!error?.broken) return fail(error); console.warn("sheet:", error); const title = name, bytes = last; desk?.close(); desk = page = null; opened = false; show(); if (bytes) void begin(async () => ({ desk: await openDesk(host.how, { bytes }), name: title, said: "That did not work here. This is your sheet as it was a moment ago." })); else say("That did not work here, and the sheet had to be closed.", "error", true); }
  /** One change. They are worked through in the order they were asked for. @returns what the engine answers, null when it could not */
  async function change(what, ...args) {
    const mine = desk; spoken = 0; try { const { value, state } = await mine.ask(what, args, window_()); if (desk !== mine) return null; use(state); changed = true; clearTimeout(keeping); keeping = setTimeout(keep, 900); return value ?? true; } catch (error) { if (desk === mine) broke(error); return null; }
  }
  const act = async (what, ...args) => { settle(); return change(what, ...args); };

  /* SHEET-SORT-1: rows in order, and words found. */
  const placeOf = one => one && `${page.sheet} ${one.top} ${one.left}`;
  /** What the buttons for sorting say: the columns of the table around the chosen cell, and the two ways of the one that counts. */
  async function aboutTable() {
    const mine = desk, { row, column } = from; let got; try { got = (await mine.ask("table", [row, column, null])).value; if (got && topped?.at === placeOf(got) && topped.named !== got.named) got = (await mine.ask("table", [row, column, topped.named])).value; } catch (error) { if (desk === mine) broke(error); return; }
    if (desk !== mine || from.row !== row || from.column !== column) return; const moved = !table || !got || by.at >= got.names.length || placeOf(got) !== placeOf(table) || by?.chosen !== column; table = got; if (moved) by = { chosen: column, at: got ? Math.max(0, Math.min(got.names.length - 1, column - got.left)) : 0 }; drawSort();
  }
  function drawSort() {
    const can = !!table && table.last > table.first, [up, down] = WAYS[table?.kinds[by.at] ?? ""], names = (table?.names ?? []).map((name, at) => table.named && name !== columnName(table.left + at) ? name : host.translate(`Column ${columnName(table.left + at)}`)), sign = names.join("\n");
    if (ui.sortby.dataset.sign !== sign) { ui.sortby.dataset.sign = sign; ui.sortby.replaceChildren(...names.map((name, at) => { const node = make("option"); node.value = at; node.textContent = name.slice(0, 40); node.translate = false; return node; })); } ui.sortby.value = by?.at ?? "";
    for (const node of [ui.sortby, ui.sortup, ui.sortdown]) node.disabled = !can; ui.sorthead.disabled = !table || table.bottom === table.top; ui.sorthead.setAttribute("aria-pressed", String(!!table?.named)); if (ui.sortup.textContent !== up) ui.sortup.textContent = up; if (ui.sortdown.textContent !== down) ui.sortdown.textContent = down;
  }
  /** @param wish for the worker  @returns what it did, or null when the engine broke */
  async function sort(wish) { if (used.rows > 3000) say("Sorting…", "", true); const did = await act("sort", wish); if (!did) return null; if (did.table && !did.why) lastSort = { row: did.table.top, column: did.table.left, named: did.table.named, sheet: page.sheet, keys: did.keys }; return did; }
  async function sortBy(down) {
    if (!table) return; settle(); const did = await sort({ row: table.head, column: table.left, named: table.named, keys: [{ at: by.at, down }] }); if (!did) return;
    say(did.why || did.miss ? CANT[did.why ?? "table"] : did.same ? "It is in that order already." : did.elsewhere ? "Sorted. A formula outside the table points to one of its rows, so check that one." : "Sorted. Undo brings the old order back.", "", !!(did.why || did.elsewhere)); bring(table.head, from.column);
  }
  /** Goes to the next place where the words stand, after the chosen cell. @param way 1, -1 back, 0 from here on */
  async function seek(words, way = 1, start = false) {
    const mine = desk; let got; try { got = (await mine.ask("find", [words, start])).value; } catch (error) { if (desk === mine) broke(error); return null; } if (desk !== mine) return null; const { here } = got, after = ([row, column]) => row - from.row || column - from.column;
    let at = way < 0 ? here.findLastIndex(one => after(one) < 0) : here.findIndex(one => way ? after(one) > 0 : after(one) >= 0); if (at < 0) at = way < 0 ? here.length - 1 : 0; if (here.length) choose({ row: here[at][0], column: here[at][1] }); return { ...got, at };
  }
  async function look4(way) {
    const words = ui.seekbox.value.trim(); ui.found.textContent = ""; if (!words) return; settle(); const got = await seek(words, way); if (!got || ui.seekbox.value.trim() !== words) return;
    ui.found.textContent = got.here.length ? `${got.at + 1} / ${got.here.length}` : got.others.length ? `${host.translate("Only on another sheet:")} ${got.others.map(({ name }) => name).join(", ")}` : host.translate("Not in this sheet");
  }
  function openFind() { settle(); panel = "finds"; around(); later(); ui.seekbox.focus({ preventScroll: true }); ui.seekbox.select(); }

  /* Kept on this device, so that closing Athena loses nothing. As an Excel file, which later versions read too. */
  async function keep() {
    clearTimeout(keeping); keeping = 0; if (!desk || !changed) return; const mine = desk, title = name; let bytes; changed = false; try { bytes = (await mine.ask("save")).value; } catch (error) { if (desk === mine) broke(error); return; } if (desk !== mine) return; last = bytes; if (tooBig) return;
    let done = bytes.length <= KEEP_BYTES; if (done) try { host.storage.setItem(SHEET_KEY, JSON.stringify({ name: title, data: tobase(bytes) })); } catch { done = false; }
    if (!done) { tooBig = true; try { host.storage.removeItem(SHEET_KEY); } catch { /* nothing there */ } if (root.open) say("This sheet is too large to keep here. Save it before you close Athena.", "", true); }
  }
  async function bringBack() {
    if (desk) return; let kept = null; try { kept = JSON.parse(host.storage.getItem(SHEET_KEY) ?? "null"); } catch { /* unreadable */ } if (typeof kept?.data !== "string") return;
    const mine = ++waiting; try { const bytes = frombase(kept.data), made = await openDesk(host.how, { bytes }); if (mine !== waiting || desk) { made.close(); return; } last = bytes; take(made, String(kept.name ?? "Spreadsheet").slice(0, 80), { quiet: true }); } catch (error) { console.warn("sheet:", error); }
  }

  /* Opening. */
  function take(made, title, { quiet = false, start = [1, 1] } = {}) {
    edit = null; cellBox.remove(); desk?.close(); desk = made; name = title; changed = false; tooBig = false; panel = ""; goal = null; wish = { rows: 0, columns: 0 }; ready = { area: "", copy: null }; tabsNow = ""; table = by = topped = lastSort = null; lastFind = ""; ui.found.textContent = ""; from = to = { row: start[0], column: start[1] }; opened = !quiet; for (const node of nodes.values()) node.remove(); nodes.clear(); seenRows = seenColumns = []; ui.stage.scrollTo(0, 0); use(made.first);
  }
  /** What was open stays until the next one is there, and the first page brings it back while Athena runs. */
  async function begin(how) {
    const mine = ++waiting; root.dataset.busy = "true"; say("Opening…", "", true);
    try { const made = await how(); if (mine !== waiting) { made.desk.close(); return false; }
      if (desk && page.used.rows) { settle(); before = await desk.ask("save").then(({ value }) => ({ name, bytes: value }), () => before); } last = null; take(made.desk, made.name, made); opened = true; show(); say(made.said ?? "", "", !!made.stays); changed = true; clearTimeout(keeping); keeping = setTimeout(keep, 300); if (made.fit) void fit(); ui.stage.focus({ preventScroll: true }); return true; }
    catch (error) { if (mine === waiting) { console.warn("sheet:", error); show(); say(error?.plain ?? "This file could not be opened. It may be damaged.", "error", true); } return false; }
    finally { if (mine === waiting) delete root.dataset.busy; }
  }
  const plainly = text => Object.assign(new Error(text), { plain: text });
  const openFile = file => begin(async () => {
    const kind = sheetKind(file.name), title = bareName(file.name); if (!kind) throw plainly("That is not a spreadsheet. I open Excel files (.xlsx) and CSV files."); if (kind === "other") throw plainly("I open Excel files that end in .xlsx, and CSV files. Save this one as .xlsx first, then open it here.");
    if (file.size > MOST_BYTES) throw plainly("This file is over 10 MB, which is too much for this page."); const bytes = new Uint8Array(await file.arrayBuffer());
    if (kind === "rows") { const rows = parseRows(decodeText(bytes), /\.tsv$/i.test(file.name) ? "\t" : ""); if (!rows.length) throw plainly("There is nothing in this file."); return { desk: await openDesk(host.how, { rows }), name: title, fit: true }; }
    if (oldOffice(bytes)) throw plainly("This file is locked with a password, or from an old Excel. Open it there, save it as .xlsx without a password, then open it here.");
    const lost = lostParts(bytes), made = await openDesk(host.how, { bytes }).catch(error => { throw error?.tooBig ? plainly("There is too much in this file for this page.") : error; }); return { desk: made, name: title, stays: lost.length > 0, said: lost.length ? `${host.translate("This file also holds things I can't show, and a file saved here will not have them. Keep the original.")} (${lost.map(word => host.translate(word)).join(", ")})` : "" };
  });
  const openReady = id => begin(async () => { const one = READY[id], words = one ? Object.fromEntries([one.name, ...one.rows.flat(), ...one.formulas.map(([, , text]) => text)].filter(text => text && !text.startsWith("=")).map(text => [text, host.translate(text)])) : {}; return { desk: await openDesk(host.how, one ? { ready: id, words } : {}), name: host.translate(one?.name ?? "Spreadsheet"), start: one?.start }; });
  /** Columns as wide as their words. */
  async function fit(columns = null) {
    const mine = desk; let list; try { list = (await mine.ask("longest", [columns])).value; } catch (error) { if (desk === mine) broke(error); return; } if (desk !== mine) return;
    void change("widths", list.filter(({ cells }) => cells.length).map(({ column, cells }) => [column, column, Math.min(360, Math.max(56, Math.ceil(Math.max(...cells.map(({ text, style }) => wide(text, style))) / k + 18)))]));
  }

  /* Choosing cells. */
  function bring(row, column) {
    if (row > rowAxis.count && row < LAST_ROW || column > columnAxis.count && column < LAST_COLUMN) { goal = { row, column }; wish = { rows: row < LAST_ROW ? row + 30 : 0, columns: column < LAST_COLUMN ? column + 6 : 0 }; void fetchCells(); return; }
    const { stage } = ui, still = { x: headW + columnAxis.end(frozen.columns), y: headH + rowAxis.end(frozen.rows) };
    if (row > frozen.rows && row <= rowAxis.count) { const top = headH + rowAxis.start(row), bottom = headH + rowAxis.end(row); if (top < stage.scrollTop + still.y) stage.scrollTop = top - still.y; else if (bottom > stage.scrollTop + stage.clientHeight) stage.scrollTop = bottom - stage.clientHeight + 2; }
    if (column > frozen.columns && column <= columnAxis.count) { const left = headW + columnAxis.start(column), right = headW + columnAxis.end(column); if (left < stage.scrollLeft + still.x || right - left > stage.clientWidth - still.x) stage.scrollLeft = left - still.x; else if (right > stage.scrollLeft + stage.clientWidth) stage.scrollLeft = right - stage.clientWidth + 2; }
  }
  function choose(a, b = a, { move = true } = {}) { from = a; to = b; if (move) bring(b.row, b.column); around(); later(); }
  const inBounds = (row, column) => ({ row: Math.max(1, Math.min(LAST_ROW, row)), column: Math.max(1, Math.min(LAST_COLUMN, column)) });
  /** One step on, over hidden rows and out of a joined cell. */
  function step(at, down, right) { const one = mergeAt(at.row, at.column); let { row, column } = at; if (one) { if (down > 0) row = one.row + one.height - 1; if (down < 0) row = one.row; if (right > 0) column = one.column + one.width - 1; if (right < 0) column = one.column; } do { row += down; column += right; } while (row > 1 && column > 1 && row < LAST_ROW && column < LAST_COLUMN && (row <= rowAxis.count && !rowAxis.size(row) || column <= columnAxis.count && !columnAxis.size(column))); const next = inBounds(row, column), into = mergeAt(next.row, next.column); return into ? { row: into.row, column: into.column } : next; }

  /* Writing. */
  function write(text = null, { where = "cell", caret } = {}) {
    if (!edit) { edit = { row: from.row, column: from.column, text: text ?? cellFacts(from.row, from.column).content, last: null, box: null }; to = from; bring(from.row, from.column); }
    edit.box = where === "bar" ? ui.bar : cellBox; draw(); const node = nodes.get(`${edit.row},${edit.column}`); if (where === "cell" && node) { node.append(cellBox); }
    for (const box of [ui.bar, cellBox]) if (box.value !== edit.text) box.value = edit.text; edit.box.focus({ preventScroll: true }); if (caret !== undefined || where === "cell") { const at = caret ?? edit.text.length; edit.box.setSelectionRange(at, at); } around(); later();
  }
  function typed(box) { if (!edit) { edit = { row: from.row, column: from.column, text: "", last: null, box }; to = from; } edit.text = box.value; edit.last = null; for (const other of [ui.bar, cellBox]) if (other !== box) other.value = edit.text; around(); later(); }
  function drop() { if (!edit) return; edit = null; const had = document.activeElement === cellBox || document.activeElement === ui.bar; cellBox.remove(); if (had) ui.stage.focus({ preventScroll: true }); if (page) { around(); later(); } }
  /** What was typed goes to the engine; until its answer is there, the cell shows the words as they were typed. */
  function settle(down = 0, right = 0) {
    if (!edit) return; const { row, column, text } = edit, was = cellFacts(row, column); edit = null; if (text !== was.content) { known.set(keyOf(row, column), { ...was, row, column, content: text, text: text.startsWith("=") ? was.text : text, kind: "text" }); void written(row, column, text); } edit = { row, column }; drop();
    if (down || right) choose(step({ row, column }, down, right));
  }
  async function written(row, column, text) { const got = await change("write", row, column, text); if (!got) return; if (got.kind === "error" && text.startsWith("=")) say(EXPLAIN[got.text.replace(/[#!?/]/g, "")] ?? "This formula has no answer. Check the cells it uses."); else if (Object.values(EXPLAIN).some(words => host.translate(words) === ui.said.textContent || words === ui.said.textContent)) say(""); }
  const EXPLAIN = { DIV0: "This divides by zero or by an empty cell.", NAME: "I don't know a word in this formula. Check how the function is spelled.", REF: "This formula uses a cell that is not there.", VALUE: "This formula uses words where it needs numbers.", CIRC: "This formula uses its own cell, so it has no answer.", ERROR: "This formula is not finished. Check its brackets and signs.", NIMPL: "This function does not work here yet." };
  /** A press on a cell while a formula is written. */
  function point(a, b = a) { const caret = edit.box.selectionStart ?? edit.text.length, next = putCell(edit.text, caret, edit.last, rangeName(between(a, b))); edit.text = next.text; edit.last = next.last; for (const box of [ui.bar, cellBox]) box.value = edit.text; edit.box.focus({ preventScroll: true }); edit.box.setSelectionRange(next.last.end, next.last.end); later(); around(); }
  const pointing = () => edit && wantsCell(edit.text, edit.box.selectionStart ?? 0, edit.last);

  /* Mouse and finger. */
  function hit(event) {
    const box = ui.stage.getBoundingClientRect(), x = event.clientX - box.left - ui.stage.clientLeft, y = event.clientY - box.top - ui.stage.clientTop, at = (point, head, axis, still, scroll) => { const near = point - head; return near < 0 ? 0 : axis.at(near < axis.end(still) ? near : near + scroll); };
    const row = at(y, headH, rowAxis, frozen.rows, ui.stage.scrollTop), column = at(x, headW, columnAxis, frozen.columns, ui.stage.scrollLeft); let edge = 0;
    if (!row && column) { const right = headW + columnAxis.end(column) - (column > frozen.columns ? ui.stage.scrollLeft : 0), reach = event.pointerType === "mouse" ? 5 : 14; edge = Math.abs(right - x) <= reach ? column : column > 1 && x - (right - columnAxis.size(column)) <= reach ? column - 1 : 0; } return { row, column, edge, x, y };
  }
  function start(event, spot) {
    const { row, column } = spot;
    if (pointing() && row && column) { point({ row, column }); drag = { kind: "point", a: { row, column } }; return; } settle(); ui.stage.focus({ preventScroll: true });
    if (!row && !column) return choose({ row: 1, column: 1 }, { row: LAST_ROW, column: LAST_COLUMN }, { move: false });
    if (!row) { const a = event.shiftKey ? { row: 1, column: from.column } : { row: 1, column }; choose(a, { row: LAST_ROW, column }, { move: false }); drag = { kind: "columns" }; return; } if (!column) { const a = event.shiftKey ? { row: from.row, column: 1 } : { row, column: 1 }; choose(a, { row, column: LAST_COLUMN }, { move: false }); drag = { kind: "rows" }; return; }
    const one = mergeAt(row, column), cell = one ? { row: one.row, column: one.column } : { row, column }; choose(event.shiftKey ? from : cell, cell, { move: false }); drag = { kind: "cells" };
  }
  ui.stage.addEventListener("pointerdown", event => {
    if (!page || event.button || cellBox.contains(event.target)) return; const spot = hit(event), box = ui.stage.getBoundingClientRect(); if (event.clientX - box.left > ui.stage.clientWidth || event.clientY - box.top > ui.stage.clientHeight) return;
    if (event.target === handle) { event.preventDefault(); drag = { kind: event.pointerType === "mouse" ? "fill" : "cells", area: range() }; ui.stage.setPointerCapture(event.pointerId); return; }
    if (spot.edge) { settle(); event.preventDefault(); drag = { kind: "width", column: spot.edge, x: event.clientX, was: page.widths[spot.edge - 1], now: 0 }; ui.stage.setPointerCapture(event.pointerId); return; }
    // A finger scrolls; its press is a click, below.
    if (event.pointerType !== "mouse") return; event.preventDefault(); start(event, spot); if (drag) ui.stage.setPointerCapture(event.pointerId);
  });
  ui.stage.addEventListener("mousedown", event => { if (!cellBox.contains(event.target)) event.preventDefault(); });
  let pulling = 0;
  ui.stage.addEventListener("pointermove", event => {
    if (!page) return; if (!drag) { if (event.pointerType === "mouse") ui.stage.style.cursor = event.target === handle ? "crosshair" : hit(event).edge ? "col-resize" : ""; return; }
    if (drag.kind === "width") { drag.now = Math.max(24, drag.was + (event.clientX - drag.x) / k); const node = nodes.get(`c${drag.column}`); if (node) { node.place = ""; node.style.width = `${drag.now * k}px`; } return; }
    // Past the edge it goes on, a little with every move.
    const box = ui.stage.getBoundingClientRect(), now = view.performance.now(); if (now - pulling > 40) { pulling = now; if (event.clientY > box.top + ui.stage.clientHeight - 8) ui.stage.scrollTop += 30; else if (event.clientY < box.top + headH) ui.stage.scrollTop -= 30; if (event.clientX > box.left + ui.stage.clientWidth - 8) ui.stage.scrollLeft += 40; else if (event.clientX < box.left + headW) ui.stage.scrollLeft -= 40; }
    const spot = hit(event), row = Math.max(1, spot.row), column = Math.max(1, spot.column);
    if (drag.kind === "point") return point(drag.a, { row, column }); if (drag.kind === "columns") return choose(from, { row: LAST_ROW, column }, { move: false }); if (drag.kind === "rows") return choose(from, { row, column: LAST_COLUMN }, { move: false });
    if (drag.kind === "fill") { const { area } = drag, down = row - area.bottom, right = column - area.right; const goal = down > 0 && down >= right ? { row, column: area.right } : right > 0 ? { row: area.bottom, column } : { row: area.bottom, column: area.right }; from = { row: area.top, column: area.left }; drag.goal = goal; to = goal; around(); later(); return; }
    choose(from, { row, column }, { move: false });
  });
  const lift = event => {
    if (!drag) return; const was = drag; drag = null; if (was.kind === "width") { if (was.now) void act("widths", [[was.column, was.column, was.now]]); else later(); return; }
    if (was.kind === "fill" && was.goal) { const { area, goal } = was; if (event.type === "pointercancel" || goal.row === area.bottom && goal.column === area.right) return choose({ row: area.top, column: area.left }, { row: area.bottom, column: area.right }, { move: false }); void act("fill", area, { bottom: goal.row, right: goal.column }); }
    around();
  };
  ui.stage.addEventListener("pointerup", lift); ui.stage.addEventListener("pointercancel", lift);
  ui.stage.addEventListener("click", event => { if (!page || event.pointerType === "mouse" || event.target === handle || cellBox.contains(event.target)) return; const spot = hit(event); if (spot.edge && !pointing()) return; const again = !edit && spot.row === from.row && spot.column === from.column && from.row === to.row && from.column === to.column; if (again) return write(null, { where: "bar" }); start(event, spot); drag = null; around(); });
  ui.stage.addEventListener("dblclick", event => { if (!page || cellBox.contains(event.target)) return; const spot = hit(event); if (spot.edge) { settle(); return void fit([spot.edge]); }; if (event.pointerType !== "touch" && spot.row && spot.column && !edit) write(); });
  ui.stage.addEventListener("scroll", later, { passive: true });

  /* Keys. */
  const clip = area => { const last = { bottom: Math.min(area.bottom, Math.max(area.top, used.rows)), right: Math.min(area.right, Math.max(area.left, used.columns)) }; return { ...area, ...last }; };
  ui.stage.addEventListener("keydown", event => {
    if (!page || event.target !== ui.stage) return; const { key } = event, quick = event.ctrlKey || event.metaKey, way = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] }[key], end = event.shiftKey ? to : from, go = at => choose(event.shiftKey ? from : at, at), leaf = Math.max(1, rowAxis.at(ui.stage.scrollTop + ui.stage.clientHeight - headH * 2) - rowAxis.at(ui.stage.scrollTop)); let done = true;
    if (event.altKey) return; if (way && quick) { const { shiftKey } = event; void desk.ask("edge", [end.row, end.column, key]).then(({ value }) => choose(shiftKey ? from : value, value), broke); } else if (way) go(step(end, ...way)); else if (key === "PageDown" || key === "PageUp") go(inBounds(end.row + (key === "PageDown" ? leaf : -leaf), end.column)); else if (key === "Home") { if (quick) ui.stage.scrollTo(0, 0); else ui.stage.scrollLeft = 0; go({ row: quick ? 1 : end.row, column: 1 }); } else if (key === "End" && quick) go(inBounds(used.rows, used.columns));
    else if (quick) { const what = key.toLowerCase(); if (what === "z") event.shiftKey ? redo() : undo(); else if (what === "y") redo(); else if (what === "b") toggle("bold"); else if (what === "i") toggle("italic"); else if (what === "a") choose({ row: 1, column: 1 }, inBounds(used.rows, used.columns), { move: false }); else if (what === "d") fillDown(); else if (what === "s") void store(); else done = false; }
    else if (key === "Delete" || key === "Backspace") clear(); else if (key === "Enter" || key === "F2") write(); else if (key.length === 1) write(key); else done = false;
    if (done) event.preventDefault();
  });
  for (const box of [ui.bar, cellBox]) {
    box.addEventListener("input", () => typed(box)); box.addEventListener("focus", () => { if (edit) edit.box = box; });
    box.addEventListener("keydown", event => { event.stopPropagation(); if (event.isComposing) return; if (event.key === "Enter") { event.preventDefault(); if (!edit) return ui.stage.focus({ preventScroll: true }); settle(event.shiftKey ? -1 : 1, 0); ui.stage.focus({ preventScroll: true }); } else if (event.key === "Escape") { event.preventDefault(); drop(); ui.stage.focus({ preventScroll: true }); } else if (event.key === "Tab" && edit) { event.preventDefault(); settle(0, event.shiftKey ? -1 : 1); ui.stage.focus({ preventScroll: true }); } });
  }
  root.addEventListener("cancel", event => { if (edit) { event.preventDefault(); drop(); } });
  for (const what of ["copy", "cut"]) ui.stage.addEventListener(what, event => { if (!page || event.target === cellBox) return; event.preventDefault(); copy(event.clipboardData, what === "cut"); });
  /** The clipboard takes words only while the key is down, so they were fetched when the cells were chosen; otherwise they follow. */
  function copy(to, cut) {
    const area = range(), here = ready.area === `${page.sheet} ${rangeName(area)}` ? ready.copy : null; if (here !== null) to?.setData("text/plain", here); const mine = desk;
    void mine.ask("hold", [area, cut]).then(async ({ value }) => { if (here === null) await host.copy(value); say(cut ? "Press where it goes, then paste." : "Copied."); }).catch(error => { if (desk === mine) broke(error); });
  }
  ui.stage.addEventListener("paste", async event => {
    if (!page || event.target === cellBox) return; event.preventDefault(); event.stopPropagation(); const text = event.clipboardData?.getData("text/plain") ?? "", file = event.clipboardData?.files?.[0]; if (!text) { if (file) void openFile(file); return; }
    const { top, left } = range(), got = await act("paste", top, left, text); if (got) choose({ row: got.top, column: got.left }, { row: got.bottom, column: got.right }, { move: false });
  });

  /* The buttons. */
  const clear = () => act("clear", range()), undo = () => { if (edit) drop(); else if (page.canUndo) void act("undo"); }, redo = () => { if (page.canRedo) void act("redo"); };
  const toggle = what => act("look", range(), what === "bold" ? "font.b" : "font.i", String(!cellFacts(from.row, from.column).style[what]));
  async function add(what) { const plan = await act("sum", range(), what); if (!plan) return; if (!plan.length) return say("There are no numbers above or beside this cell. Press an empty cell under your numbers first."); choose({ row: plan[0].row, column: plan[0].column }, { row: plan.at(-1).row, column: plan.at(-1).column }); }
  function fillDown() { let area = clip(range()); if (area.top === area.bottom) { if (area.top === 1) return; area = { ...area, top: area.top - 1 }; } void act("fill", { ...area, bottom: area.top }, { bottom: area.bottom, right: area.right }); }
  const percent = () => /%/.test(cellFacts(from.row, from.column).style.format), home = () => { ui.stage.scrollTo(0, 0); choose({ row: 1, column: 1 }); };
  const size = by => { const { left, right } = clip(range()); void act("widths", Array.from({ length: right - left + 1 }, (_, at) => [left + at, left + at, Math.round((page.widths[left + at - 1] ?? 90) * by)])); };
  const BUTTONS = {
    undo, redo, bold: () => toggle("bold"), italic: () => toggle("italic"), sum: () => add("SUM"), average: () => add("AVERAGE"), fill: fillDown, clear,
    money: () => cellFacts(from.row, from.column).money ? act("look", range(), "num_fmt", "general") : act("money", range()), percent: () => act("look", range(), "num_fmt", percent() ? "general" : "0%"),
    order: () => { settle(); panel = panel === "sorts" ? "" : "sorts"; if (panel) { table = null; void aboutTable(); } around(); later(); }, seek: () => { if (panel === "finds") { panel = ""; around(); later(); } else openFind(); }, seekup: () => look4(-1), seekdown: () => look4(1),
    sortup: () => sortBy(false), sortdown: () => sortBy(true), sorthead: () => { if (!table) return; topped = { at: placeOf(table), named: !table.named }; void aboutTable(); },
    colors: () => { panel = panel === "fills" ? "" : "fills"; around(); later(); }, lines: () => { panel = panel === "parts" ? "" : "parts"; around(); later(); },
    rowadd: () => { const { top, bottom } = clip(range()); void act("addRows", top, bottom - top + 1); }, columnadd: () => { const { left, right } = clip(range()); void act("addColumns", left, right - left + 1); }, rowdrop: () => { const { top, bottom } = clip(range()); void act("dropRows", top, bottom - top + 1); choose({ row: top, column: from.column }); }, columndrop: () => { const { left, right } = clip(range()); void act("dropColumns", left, right - left + 1); choose({ row: from.row, column: left }); },
    wider: () => size(1.25), narrower: () => size(.8), freeze: () => act("freeze", frozen.rows ? 0 : 1), dropsheet: async () => { if (await act("dropSheet")) { home(); say("The sheet is gone. Undo brings it back."); } },
    sheetadd: async () => { if (await act("addSheet")) home(); }, yes: () => { settle(1, 0); ui.stage.focus({ preventScroll: true }); }, no: () => { drop(); ui.stage.focus({ preventScroll: true }); },
    save: () => void store(), other: () => { settle(); void keep(); opened = false; show(); say(""); ui.choose.focus({ preventScroll: true }); }, choose: () => ui.file.click(), blank: () => void openReady(""), back: () => { const { name, bytes } = before; void begin(async () => ({ desk: await openDesk(host.how, { bytes }), name })); }, goon: () => { opened = true; show(); say(""); ui.stage.focus({ preventScroll: true }); },
    ask: async () => { settle(); const rows = await desk.ask("rows").then(({ value }) => value, () => []); if (!rows.length) return say("There is nothing in this sheet yet."); host.ask(new view.File([toCommas(rows)], `${name}.csv`, { type: "text/csv" })); }, close: () => root.close(),
  };
  for (const [name, press] of Object.entries(BUTTONS)) ui[name]?.addEventListener("click", press); if (!host.ask) ui.ask.hidden = true;
  // A press on a button must not take the box away from the finger before its words are in.
  for (const node of [ui.tools, ui.fills, ui.parts]) node.addEventListener("mousedown", event => event.preventDefault());
  for (const node of [ui.sorts, ui.finds]) node.addEventListener("mousedown", event => { if (event.target.closest("button")) event.preventDefault(); });
  ui.sortby.addEventListener("change", () => { by.at = Number(ui.sortby.value); drawSort(); });
  ui.seekbox.addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(() => void look4(0), 200); });
  ui.seekbox.addEventListener("keydown", event => { if (event.isComposing) return; if (event.key === "Enter") { event.preventDefault(); clearTimeout(typing); void look4(event.shiftKey ? -1 : 1); } else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); panel = ""; around(); later(); ui.stage.focus({ preventScroll: true }); } });
  root.addEventListener("keydown", event => { if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "f" && page && opened) { event.preventDefault(); openFind(); } });
  for (const [id, label, color] of FILLS) { const node = make("button"); node.type = "button"; node.dataset.fill = color; node.title = label; node.setAttribute("aria-label", label); if (color) node.style.setProperty("--swatch", color); node.addEventListener("click", () => void act("look", range(), "fill.color", color)); ui.fills.append(node); }
  for (const node of ui.ready.querySelectorAll("[data-ready]")) node.addEventListener("click", () => void openReady(node.dataset.ready));
  ui.tabs.addEventListener("click", event => { const node = event.target.closest("button"); if (!node) return; settle(); const at = Number(node.dataset.at); if (at === page.sheet) return rename(node); wish = { rows: 0, columns: 0 }; from = to = { row: 1, column: 1 }; const mine = desk; void mine.ask("show", [at], window_()).then(({ state }) => { if (desk !== mine) return; use(state); home(); }, broke); });
  function rename(node) {
    const box = make("input", "sht-rename"); box.value = node.textContent; box.maxLength = 31; box.setAttribute("aria-label", "Name of this sheet"); node.replaceWith(box); box.focus(); box.select(); let over = false;
    const end = good => { if (over) return; over = true; const text = box.value.trim(); if (good && text && text !== node.textContent) return void desk.ask("nameSheet", [text], window_()).then(({ state }) => { tabsNow = ""; use(state); changed = true; keeping ||= setTimeout(keep, 900); }, () => { tabs(); say("That name does not work. Use another one, without / \\ ? * [ ].", "error"); }); tabs(); };
    box.addEventListener("keydown", event => { event.stopPropagation(); if (event.key === "Enter" || event.key === "Escape") { event.preventDefault(); end(event.key === "Enter"); ui.stage.focus({ preventScroll: true }); } }); box.addEventListener("blur", () => end(true));
  }
  async function store() {
    if (saving) return; settle(); saving = true; ui.save.disabled = true;
    try { const file = await host.save(`${name.replace(/[<>:"/\\|?*]/g, " ")}.xlsx`, (await desk.ask("save")).value); if (file) { say("Saved as an Excel file."); } } catch (error) { console.warn("sheet:", error); say("That could not be saved.", "error"); } finally { saving = false; ui.save.disabled = false; }
  }
  ui.file.addEventListener("change", () => { const file = ui.file.files?.[0]; ui.file.value = ""; if (file) void openFile(file); });
  root.addEventListener("dragover", event => { if ([...event.dataTransfer?.types ?? []].includes("Files")) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = "copy"; } }); root.addEventListener("drop", event => { const file = event.dataTransfer?.files?.[0]; event.preventDefault(); event.stopPropagation(); if (file) void openFile(file); });
  root.addEventListener("close", () => { settle(); drag = null; void keep(); say(""); });
  new view.ResizeObserver(() => { if (root.open && page && opened) { measure(); later(); } }).observe(ui.stage);

  /** "Sort it by date": @returns {{ say: string } | null} null when it was about something else */
  async function ordered(content) {
    let wish = sortWish(content); if (!wish) return null; if (wish.turn) { if (!lastSort || lastSort.sheet !== page.sheet) return null; wish = { ...lastSort, keys: lastSort.keys.map(key => ({ ...key, down: !key.down })) }; }
    const did = await sort(wish); if (!did) return { say: "That did not work here. Nothing was changed." }; say(""); if (did.why) { opened = true; await there(); return { say: CANT[did.why] }; }
    if (did.miss) { if (did.miss === "table") return { say: CANT.table }; return /^\W*(?:please )?order\b/i.test(content) && did.by.by ? null : (opened = true, await there(), { say: missSaid(did) }); }
    if (!did.same) spoken = 1; opened = true; await there(); choose({ row: did.table.first, column: did.table.left + did.keys[0].at }); bring(did.table.head, did.table.left + did.keys[0].at); return { say: sortSaid(did) };
  }
  /** "Find the rent", "go to row 200". */
  async function found(content) {
    const wish = findWish(content); if (!wish) return null; const shown = async () => { opened = true; await there(); }, what = async (row, column) => {
      const near = (await desk.ask("table", [row, column, null])).value, line = (await desk.ask("line", [row])).value; if (!near) return ""; const parts = near.names.flatMap((name, at) => { const text = line[near.left + at - 1]; return !text || near.left + at === column ? [] : [near.named && row >= near.first ? `${name} ${text}` : text]; }); return parts.length ? ` ${parts.join(", ")}.` : "";
    };
    if (wish.cell) { const [, letters, row] = /^([A-Z]+)(\d+)$/.exec(wish.cell), column = [...letters].reduce((sum, one) => sum * 26 + one.charCodeAt(0) - 64, 0); if (Number(row) < 1) return null; await shown(); choose(inBounds(Number(row), column)); return { say: `Here is ${wish.cell}.` }; }
    if (wish.row) { await shown(); const at = inBounds(wish.row, 1); choose(at); return { say: `Here is row ${at.row}.${await what(at.row, 0)}` }; }
    if (wish.next && !lastFind) return null; const words = wish.next ? lastFind : wish.words, got = await seek(words, wish.next ? 1 : 0, true); if (!got) return null;
    if (!got.here.length) return got.others.length || wish.sure ? { say: foundSaid({ words, others: got.others }) } : null;
    lastFind = words; await shown(); const [row, column] = got.here[got.at], many = got.here.length; choose({ row, column }); const there_ = (await desk.ask("line", [row])).value[column - 1] || words; return { say: foundSaid({ text: there_, cell: `${columnName(column)}${row}`, beside: await what(row, column), nr: got.at + 1, many }) };
  }

  /** The sheet as a table for the printer, without the empty lines and columns around it. */
  function onPaper(texts) {
    const wide_ = texts.reduce((most, line) => Math.max(most, line.findLastIndex(Boolean) + 1), 0), table = make("table"), body = make("tbody"); table.append(body);
    for (const line of texts.slice(0, texts.findLastIndex(line => line.some(Boolean)) + 1)) { const row = make("tr"); for (const text of Array.from({ length: wide_ }, (_, at) => line[at] ?? "")) row.append(Object.assign(make("td"), { textContent: text })); body.append(row); } return table;
  }
  const there = async () => { if (!root.open) root.showModal(); show(); };
  return {
    get isOpen() { return root.open; }, /** Whether a sheet is there, open now or kept from the last time. */
    get busy() { try { return !!desk || !!host.storage.getItem(SHEET_KEY); } catch { return !!desk; } },
    /** @param wish { fresh, ready } from parseSheetRequest */
    async open(wish = {}) { await there(); if (wish.ready || wish.fresh) return openReady(wish.ready ?? ""); if (!desk) { await bringBack(); show(); } return true; },
    /** SHEET-TALK-1: what was said about the sheet that is open. @returns {{ say: string, chart?: string } | null} */
    async asked(content) {
      for (let at = 0; root.dataset.busy && at < 50; at++) await new Promise(done => setTimeout(done, 100)); if (!desk) await bringBack(); if (!desk || !page) return null; settle();
      if (spoken && /^\W*(?:please )?(?:undo|(?:take|put) (?:that|it) back)(?: (?:that|it|the last (?:one|change)))?\W*$/i.test(content)) { const many = spoken; await change("undoMany", many); opened = true; await there(); return { say: "Taken back." }; }
      const talked = await ordered(content) ?? await found(content); if (talked) return talked;
      const mine = desk; let all; try { all = (await mine.ask("all")).value; } catch (error) { if (desk === mine) broke(error); return null; } const wish = desk === mine ? sheetTalk(content, all.cells, all.texts) : null; if (!wish) return null; if (all.cut && !wish.title && !wish.sure) return { say: TOO_LONG };
      if (wish.chart) return { ...wish, chart: wish.chart.split("\n").slice(0, 80).join("\n") }; // A chart draws the first 60 and says so.
      opened = true; await there(); if (wish.title) { name = wish.title.slice(0, 80); changed = true; void keep(); around(); if (wish.save) void store(); return { say: wish.say }; }
      if (wish.copy) { await host.copy(all.texts.map(line => line.join("\t")).join("\n")); return { say: wish.say }; }
      if (wish.print) { if (!host.print) return { say: wish.off }; host.print(name, onPaper(all.texts)); return { say: wish.say }; }
      if (wish.wide) wish.steps = [...wish.steps ?? [], ["widths", Array.from({ length: Math.max(1, Math.min(26, page.used.columns)) }, (_, at) => [at + 1, at + 1, Math.min(480, Math.max(40, Math.round((page.widths[at] ?? 90) * wish.wide)))])]];
      if (!wish.steps?.length) return { say: wish.say };
      if (await change("steps", wish.steps) === null) return { say: "That did not work here. Nothing was changed." }; spoken = wish.steps.length;
      const at = wish.steps.find(([what]) => what === "write"); if (at) choose({ row: at[1], column: at[2] }); if (!all.cells.length) void fit().then(() => { spoken = wish.steps.length + 1; }); return { say: wish.say };
    },
    async take(file) { await there(); return openFile(file); },
    /** A finished file, such as a sheet of the Studio. */
    async bytes(title, bytes) { await there(); return begin(async () => ({ desk: await openDesk(host.how, { bytes }), name: title, fit: true })); },
    forget() { waiting++; clearTimeout(keeping); edit = null; cellBox.remove(); desk?.close(); desk = page = last = null; before = null; opened = false; changed = false; try { host.storage.removeItem(SHEET_KEY); } catch { /* nothing there */ } if (root.open) show(); },
  };
}
