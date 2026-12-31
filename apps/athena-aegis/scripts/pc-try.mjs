// PC-TRY-1: plays whole conversations in the real, installed or built app on a
// PC, through the debugging port of its own window, and writes down each answer,
// how long it took and whether the app or her model gave it. It sends nothing
// anywhere, moves no mouse and presses no key of Windows.
// Usage: node scripts/pc-try.mjs <port> <talks.json> <out folder> [names,by,comma]
// The copy it drives must be a test copy: it refuses a window whose data folder
// does not end in ".qa". IDLE=60 waits, between two sentences, until nobody has
// touched the PC for that many seconds.
import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [port, talksFile, folder, only] = process.argv.slice(2), out = resolve(folder); mkdirSync(out, { recursive: true });
const wait = ms => new Promise(done => setTimeout(done, ms));
const talks = Object.entries(JSON.parse(readFileSync(talksFile, "utf8"))).filter(([name]) => !only || only.split(",").includes(name));

let idle = Infinity;
if (process.env.IDLE && process.platform === "win32") {
  const look = `Add-Type 'using System;using System.Runtime.InteropServices;public class L{[StructLayout(LayoutKind.Sequential)]public struct I{public uint s;public uint t;}[DllImport("user32.dll")]public static extern bool GetLastInputInfo(ref I i);[DllImport("kernel32.dll")]public static extern uint GetTickCount();public static uint S(){I i=new I();i.s=8;GetLastInputInfo(ref i);return (GetTickCount()-i.t)/1000;}}';while($true){[L]::S();Start-Sleep 1}`;
  const child = spawn("powershell", ["-NoProfile", "-Command", look], { stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
  child.stdout.on("data", text => { idle = Number(String(text).trim().split(/\s+/).at(-1)); }); process.on("exit", () => child.kill());
  idle = 0;
}
const quiet = async () => { let told = false; while (idle < Number(process.env.IDLE)) { if (!told) console.log("Waiting: somebody is using the PC."); told = true; await wait(2000); } };

const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(target => target.type === "page" && /localhost|127\.0\.0\.1/.test(target.url) && !/quick|dictate|obelisk/.test(target.url));
if (!page) throw new Error("No window of hers on this port");
const socket = new WebSocket(page.webSocketDebuggerUrl); await new Promise((open, fail) => { socket.onopen = open; socket.onerror = fail; });
let last = 0; const asked = new Map(), errors = [];
socket.onmessage = ({ data }) => { const { id, result, error, method, params } = JSON.parse(data); if (id) { asked.get(id)?.(error ? Promise.reject(new Error(error.message)) : result); asked.delete(id); } else if (method === "Runtime.exceptionThrown") errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text); };
const send = (method, params = {}) => new Promise(done => { asked.set(++last, done); socket.send(JSON.stringify({ id: last, method, params })); });
const run = async code => { const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text); return result.value; };
await send("Runtime.enable");
const home = process.env.STAND_IN ? "x.qa" : await run("return await window.__TAURI__.path.appLocalDataDir()");
if (!/\.qa[\\/]?$/.test(home)) throw new Error("This is not a test copy. Nothing was typed.");

const see = () => run(`const all=[...document.querySelectorAll("#messages .message:not(.message-pending)")],end=all.at(-1);return {count:all.length,busy:!!document.querySelector("#messages .message-pending"),draft:!!document.querySelector("#messages .message-streaming .message-content")?.textContent.trim(),mine:!!end&&!end.classList.contains("message-user"),text:end?.querySelector(".message-content")?.innerText??"",from:[...(end?.querySelectorAll(".message-source")??[])].map(e=>e.textContent).join(", "),steps:[...(end?.querySelectorAll(".agent-step")??[])].map(e=>e.innerText.replace(/\\s+/g," ").slice(0,120)),page:[...document.querySelectorAll("dialog[open]")].map(e=>e.id).join(","),wants:document.querySelector("#messages .message-pending .agent-allow")?.closest(".agent-step")?.innerText.replace(/\\s+/g," ").slice(0,160)??"",problem:document.querySelector("#turn-error")?.innerText??""}`);
const shot = async name => { const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 80 }); writeFileSync(join(out, `${name}.jpg`), Buffer.from(data, "base64")); };
const close = () => run(`for(const open of document.querySelectorAll("dialog[open]"))open.close();`);

for (const [name, lines] of talks) {
  await quiet(); await close(); await run(`document.getElementById("new-chat").click()`); await wait(400);
  console.log(`\n# ${name}`);
  for (const [at, line] of lines.entries()) {
    const { say, want, stay, limit = 120 } = typeof line === "string" ? { say: line } : line;
    await quiet(); if (!stay) await close();
    const before = await see(), began = performance.now(), failed = errors.length;
    await run(`const box=document.getElementById("prompt");box.focus();box.value=${JSON.stringify(say)};box.dispatchEvent(new Event("input",{bubbles:true}));box.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",code:"Enter",bubbles:true,cancelable:true}));`);
    let now = before, first = 0, words = 0, allowed = [], same = 0, text = "";
    // Done when her answer has stood unchanged for a second and nothing is on its way.
    while (performance.now() - began < limit * 1000) {
      await wait(first ? 200 : 30); now = await see();
      // She asks before she uses some tools. Only a web search or the weather is let through; a command, a file, a program or a page is refused.
      if (now.wants && allowed.length < 4) { const fine = /^(?:search the web|.{0,20}weather)/i.test(now.wants); allowed.push(`${fine ? "" : "REFUSED "}${now.wants}`); await run(`document.querySelector("#messages .message-pending .agent-allow")${fine ? "" : "?.nextElementSibling"}?.click();`); await wait(300); }
      const fresh = now.count > before.count;
      if (!words && (now.draft || (fresh && now.mine && now.text))) words = performance.now() - began;
      if (!first && fresh && now.mine && now.text) first = performance.now() - began;
      if (!fresh && !now.busy && performance.now() - began > 6000) break; // an order that is not written into the chat
      if (fresh && now.mine && !now.busy && now.text === text) { same ||= performance.now(); if (performance.now() - same > 1000) break; } else same = 0;
      text = now.text;
    }
    const late = performance.now() - began >= limit * 1000; if (late) { await run(`document.getElementById("cancel-chat")?.click();`); await wait(1500); }
    const row = { talk: name, at, say, answer: now.count > before.count ? now.text : "(nothing in the chat)", by: now.from || "her model", steps: now.steps, allowed, page: now.page, firstWords: +(words / 1000).toFixed(2), seconds: +((first || performance.now() - began) / 1000).toFixed(2), problem: now.problem, errors: errors.slice(failed), ok: want ? new RegExp(want, "i").test(now.text) : undefined };
    appendFileSync(join(out, "answers.jsonl"), JSON.stringify(row) + "\n");
    console.log(`> ${say}\n  ${row.ok === false ? "UNEXPECTED " : ""}[${row.by}; ${row.firstWords} s to first words, ${row.seconds} s in all${row.page ? `; page ${row.page}` : ""}${row.steps.length ? `; steps ${row.steps.join(" / ")}` : ""}] ${allowed.length ? `(asked first: ${allowed.join(" / ")}) ` : ""}${late ? "(STOPPED, too slow) " : ""}${row.answer.replace(/\s*\n\s*/g, " | ").slice(0, 700)}${row.problem ? `\n  PROBLEM ${row.problem}` : ""}${row.errors.length ? `\n  PAGE ERROR ${row.errors.join(" ; ").slice(0, 400)}` : ""}`);
    if (row.page || row.ok === false || now.count === before.count) await shot(`${name}-${at + 1}`);
  }
}
socket.close(); process.exit(0);
