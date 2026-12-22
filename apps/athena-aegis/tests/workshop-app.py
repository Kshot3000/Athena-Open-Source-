"""The sandbox inside the real app (WORKSHOP-1), on Linux's web view.

Needs Xvfb, WebKitWebDriver and a debug build (`cargo build` in src-tauri):

    python3 tests/workshop-app.py

It proves the native address, its policy and Python in the packaged app, and
that code in the sandbox cannot reach the app's commands. Windows and Android
use other web views and are not proven here.
"""
import json, os, pathlib, socket, subprocess, tempfile, time, urllib.request

APP = pathlib.Path(__file__).resolve().parents[1] / "src-tauri/target/debug/athena-aegis-app"
PORT, DISPLAY = 4497, ":97"
CHECK = r"""
const done = arguments[arguments.length - 1];
import("./workshop-sandbox.mjs").then(async ({ createTester, createSandbox }) => {
  const tester = createTester(), got = {};
  got.app = await tester.app("<p>a</p>\n<button onclick='nope()'>Go</button>");
  got.loop = await tester.app("<p>a</p>\n<script>\nwhile (true) { }\n</script>");
  const ran = await tester.script("python", "print(sum(int(x) for x in open('a.txt')))\nopen('b.txt','w').write('made')", [{ name: "a.txt", bytes: new TextEncoder().encode("4\n5\n") }]);
  got.python = [ran.ok, ran.output, ran.error, ran.files.map(file => [file.name, new TextDecoder().decode(file.bytes)])];
  const box = createSandbox(document.body);
  got.tried = await new Promise(heard => { box.listen(event => { if (event.is === "data") heard(JSON.parse(event.data.tried)); });
    box.show(`<p>x</p><script>(async()=>{const tried={},go=async(name,act)=>{try{tried[name]="OUT "+await act()}catch(e){tried[name]="no"}};
      await go("commands here",()=>window.__TAURI__.core.invoke("qwen_status"));
      await go("internals here",()=>window.__TAURI_INTERNALS__.invoke("qwen_status"));
      await go("commands above",()=>top.__TAURI__.core.invoke("qwen_status"));
      await go("command address",()=>fetch("ipc://localhost/qwen_status",{method:"POST",body:"{}"}).then(r=>r.status));
      await go("app files",()=>fetch("tauri://localhost/app.js").then(r=>r.text()));
      await go("sandbox files",()=>fetch("workshop://localhost/app.js").then(r=>{if(!r.ok)throw 1;return 1}));
      await go("internet",()=>fetch("https://example.com/").then(r=>r.status));
      localStorage.setItem("tried",JSON.stringify(tried))})()<\/script>`); setTimeout(() => heard("no answer"), 9000); });
  box.close(); done(got);
}).catch(error => done(String(error)));
"""

def call(method, path, body=None):
    request = urllib.request.Request(f"http://127.0.0.1:{PORT}{path}", method=method, data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(request, timeout=100) as reply: return json.load(reply)["value"]

home, procs = tempfile.TemporaryDirectory(prefix="athena-workshop-"), []
try:
    env = {**os.environ, "HOME": home.name, "XDG_DATA_HOME": home.name + "/data", "XDG_CONFIG_HOME": home.name + "/config", "XDG_CACHE_HOME": home.name + "/cache",
           "DISPLAY": DISPLAY, "WEBKIT_DISABLE_COMPOSITING_MODE": "1", "TAURI_AUTOMATION": "true", "TAURI_WEBVIEW_AUTOMATION": "true"}
    quiet = {"stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL}
    procs.append(subprocess.Popen(["Xvfb", DISPLAY, "-screen", "0", "1400x900x24"], **quiet)); time.sleep(1)
    procs.append(subprocess.Popen(["WebKitWebDriver", f"--port={PORT}"], env=env, **quiet))
    for _ in range(100):
        try: socket.create_connection(("127.0.0.1", PORT), 1).close(); break
        except OSError: time.sleep(.1)
    at = "/session/" + call("POST", "/session", {"capabilities": {"alwaysMatch": {"webkitgtk:browserOptions": {"binary": str(APP), "args": []}}}})["sessionId"]
    call("POST", at + "/timeouts", {"script": 90000})
    for _ in range(60):
        if call("POST", at + "/execute/sync", {"script": "return document.readyState === 'complete' && !!document.querySelector('#nav-workshop')", "args": []}): break
        time.sleep(.3)
    got = call("POST", at + "/execute/async", {"script": CHECK, "args": []})
    call("DELETE", at)
    print(json.dumps(got, indent=1))
    # This web view reports that a script failed, but hides the words from a
    # frame with no origin. Chromium's (Windows, Android) gives them.
    assert got["app"]["errors"] and got["app"]["pressed"] == 1
    assert got["loop"]["errors"] and not got["loop"]["hung"], "the endless loop was let go"
    assert got["python"] == [True, "9\n", "", [["b.txt", "made"]]]
    assert set(got["tried"].values()) == {"no"}, got["tried"]
    print("workshop app proof passed")
finally:
    for proc in reversed(procs): proc.terminate(); proc.wait(10)
    home.cleanup()
