"""A new owner's set-up with the real app and the real downloads (FIRST-RUN-1).

Runs on Linux as root only, for about 4 GB of downloads. It starts the real
app with an empty home on its own small drive and presses the real buttons:
a full drive, a lost connection, a pause, a sudden power cut and a drive that
fills up on the way, until she answers and speaks. Every finished file is
checked here again against packs.json, without the app's code.

Needs Xvfb, WebKitWebDriver, pulseaudio, a build with the neural-voice feature
whose folder holds `runtime/llama-server.exe` (the pinned Windows engine, run
through Wine by binfmt_misc). So the engine is the shipped one, and the window,
the graphics card check and the sound output are not Windows.

    python3 tests/first-run-app.py <app binary> <output folder>
"""
import array, base64, hashlib, json, os, pathlib, select, shutil, signal, socket, subprocess, sys, tempfile, threading, time, urllib.parse, urllib.request, wave

APP, OUT = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
PACKS = {p["id"]: p for p in json.loads((pathlib.Path(__file__).resolve().parents[1] / "src-tauri/packs.json").read_text())["packs"]}
STARTER = [p for p in PACKS.values() if p["starter"]]
ELEMENT = "element-6066-11e4-a52e-4f735466cecf"
WORK = pathlib.Path(tempfile.mkdtemp(prefix="athena-new-")); DRIVE = WORK / "drive"; HOME = DRIVE / "home"
DATA = HOME / "data/com.kshot.athenaaegissystems"
procs, began = [], time.time()


def passed(words): print(f"ok {time.time() - began:5.0f}s - {words}", flush=True)
def spawn(*command, **more):
    procs.append(subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **more)); return procs[-1]


class Line:
    """The app's only way out: a proxy on this machine that can be cut."""
    def __init__(self):
        up = urllib.parse.urlparse(os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy") or "")
        self.up, self.cut, self.open, self.asked = (up.hostname, up.port) if up.hostname else None, False, set(), []
        self.server = socket.create_server(("127.0.0.1", 0)); self.port = self.server.getsockname()[1]
        threading.Thread(target=self.serve, daemon=True).start()
    def serve(self):
        while True:
            near, _ = self.server.accept(); threading.Thread(target=self.carry, args=(near,), daemon=True).start()
    def carry(self, near):
        far = None
        try:
            head = b""
            while b"\r\n\r\n" not in head:
                more = near.recv(4096)
                if not more: return
                head += more
            target = head.split()[1].decode(); self.asked.append(target)
            if self.cut: return
            if self.up: far = socket.create_connection(self.up, 20); far.sendall(head)
            else:
                host, port = target.rsplit(":", 1); far = socket.create_connection((host, int(port)), 20); near.sendall(b"HTTP/1.1 200 OK\r\n\r\n")
            self.open |= {near, far}
            while not self.cut:
                for ready in select.select([near, far], [], [], .5)[0]:
                    data = ready.recv(1 << 18)
                    if not data: return
                    (far if ready is near else near).sendall(data)
        except (OSError, ValueError): pass
        finally:
            for end in (near, far):
                if end: self.open.discard(end); end.close()


class App:
    def __init__(self, line, display):
        self.env = {**{k: v for k, v in os.environ.items() if "proxy" not in k.lower()}, "HOME": str(HOME), "XDG_DATA_HOME": f"{HOME}/data", "XDG_CONFIG_HOME": f"{HOME}/config",
            "XDG_CACHE_HOME": f"{HOME}/cache", "DISPLAY": display, "WEBKIT_DISABLE_COMPOSITING_MODE": "1", "HTTPS_PROXY": f"http://127.0.0.1:{line.port}",
            "NO_PROXY": "127.0.0.1,localhost", "PULSE_SERVER": f"unix:{WORK}/pulse", "TAURI_AUTOMATION": "true", "TAURI_WEBVIEW_AUTOMATION": "true"}
    def ask(self, method, path, body=None):
        request = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", method=method, data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": "application/json"})
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(request, timeout=60) as reply: return json.load(reply)["value"]
    def start(self):
        with socket.create_server(("127.0.0.1", 0)) as spare: self.port = spare.getsockname()[1]
        self.driver = spawn("WebKitWebDriver", f"--port={self.port}", env=self.env)
        for _ in range(100):
            try: socket.create_connection(("127.0.0.1", self.port), 1).close(); break
            except OSError: time.sleep(.1)
        made = self.ask("POST", "/session", {"capabilities": {"alwaysMatch": {"webkitgtk:browserOptions": {"binary": str(APP), "args": []}}}})
        self.at = f"/session/{made['sessionId']}"
        self.until("!!document.querySelector('#first-run')")
    def pids(self): return [int(p) for p in subprocess.run(["pgrep", "-f", f"^{APP}"], capture_output=True, text=True).stdout.split()]
    def power_cut(self):
        for pid in self.pids(): os.kill(pid, signal.SIGKILL)
        self.driver.kill(); self.driver.wait()
        while self.pids(): time.sleep(.1)
        subprocess.run(["pkill", "-9", "-f", "llama-server.exe"])
    def js(self, script): return self.ask("POST", self.at + "/execute/sync", {"script": "return " + script, "args": []})
    def until(self, script, seconds=30, why=""):
        end = time.time() + seconds
        while time.time() < end:
            try:
                got = self.js(script)
                if got: return got
            except OSError: pass
            time.sleep(.25)
        self.shot("failed"); raise SystemExit(f"FAILED: {why or script}\n{self.js('document.querySelector(`#first-run`).innerText')}\n{self.js('document.body.innerText.slice(0,1500)')}")
    def part(self, name): return self.js(f"document.querySelector('[data-first={name}]').textContent")
    def press(self, css):
        found = self.ask("POST", self.at + "/element", {"using": "css selector", "value": css})[ELEMENT]
        self.ask("POST", f"{self.at}/element/{found}/click", {})
    def go(self): self.press("[data-first=go]")
    def shot(self, name): (OUT / f"{name}.png").write_bytes(base64.b64decode(self.ask("GET", self.at + "/screenshot")))
    def say(self, words):
        self.js(f"(()=>{{const p=document.querySelector('#prompt');p.value={json.dumps(words)};p.dispatchEvent(new Event('input',{{bubbles:true}}));document.querySelector('#composer').requestSubmit();return 1}})()")


def here(): return sum(f.stat().st_size for f in DATA.rglob("*") if f.is_file() and f.parent.name != "logs") if DATA.exists() else 0
def wait_for(what, seconds, why):
    end = time.time() + seconds
    while not what():
        if time.time() > end: app.shot("failed"); raise SystemExit(f"FAILED: {why}: {app.part('line')} {app.part('trouble')}")
        time.sleep(.1)
def free(): stat = os.statvfs(DRIVE); return stat.f_bavail * stat.f_frsize
def leave_free(size):
    ballast = DRIVE / "ballast"
    ballast.unlink(missing_ok=True); os.sync()
    if size is not None: subprocess.run(["fallocate", "-l", str(free() - size), ballast], check=True)
def file_of(pack, name): return DATA / pack["folder"] / name


try:
    # A drive of its own, so filling it harms nothing else.
    DRIVE.mkdir(); subprocess.run(["truncate", "-s", "12G", WORK / "disk"], check=True)
    subprocess.run(["mkfs.ext4", "-q", "-m", "0", WORK / "disk"], check=True); subprocess.run(["mount", "-o", "loop", WORK / "disk", DRIVE], check=True); HOME.mkdir()
    spawn("Xvfb", ":96", "-screen", "0", "1400x900x24")
    spawn("pulseaudio", "-n", "--exit-idle-time=-1", "--daemonize=no", "-L", f"module-native-protocol-unix socket={WORK}/pulse auth-anonymous=1", "-L", "module-null-sink sink_name=speaker")
    time.sleep(2)
    line = Line(); app = App(line, ":96")

    leave_free(2_000_000_000)
    app.start(); app.until("document.querySelector('#first-run').open", why="the set-up window opens by itself")
    app.until("!/Looking/.test(document.querySelector('[data-first=advice]').textContent)")
    assert not line.asked, line.asked
    assert "more free space" in app.part("trouble") and "check again" in app.part("go")
    app.shot("1-no-room"); passed("a new PC without room is told so, and nothing went online: " + app.part("trouble"))
    leave_free(None); app.go()
    app.until("/^Download/.test(document.querySelector('[data-first=go]').textContent)", why="freed space is noticed"); passed("freed space is noticed without a restart: " + app.part("go"))

    app.go(); wait_for(lambda: here() > 300e6, 300, "the first 300 MB arrive")
    line.cut = True; app.until("/dropped/.test(document.querySelector('[data-first=line]').textContent)", 40, "a lost line is said"); kept = here(); app.shot("2-line-lost")
    time.sleep(8); assert here() == kept; line.cut = False
    wait_for(lambda: here() > kept + 50e6, 90, "it carries on by itself"); passed(f"a lost connection: kept {kept / 1e6:.0f} MB and carried on by itself")

    app.press("[data-first=pause]"); app.until("/^Carry on/.test(document.querySelector('[data-first=go]').textContent)"); kept = here(); time.sleep(3)
    assert here() == kept; app.go(); wait_for(lambda: here() > kept + 50e6, 60, "it carries on after a pause"); passed("pause and carry on")

    wait_for(lambda: here() > 900e6, 300, "900 MB"); app.power_cut(); kept = here(); time.sleep(1); app.start()
    app.until("document.querySelector('#first-run').open && /^Carry on/.test(document.querySelector('[data-first=go]').textContent)", 40, "after a power cut the window offers to carry on"); app.shot("3-after-power-cut")
    assert here() >= kept * .98; leave_free(None); app.go(); wait_for(lambda: here() > kept + 50e6, 60, "it carries on after a power cut"); passed(f"a power cut: {kept / 1e6:.0f} MB kept, " + app.part("line"))

    leave_free(200_000_000); app.until("!document.querySelector('[data-first=trouble]').hidden", 120, "a full drive is said"); app.until("/check again/.test(document.querySelector('[data-first=go]').textContent)"); kept = here(); app.shot("4-drive-full")
    passed("the drive filled up on the way: " + app.part("trouble")); leave_free(None); app.go()
    app.until("/^Carry on/.test(document.querySelector('[data-first=go]').textContent)"); app.go()
    wait_for(lambda: here() > kept + 50e6, 60, "it carries on once there is room"); passed("room again, and it carried on")

    app.until("/She is awake/.test(document.querySelector('[data-first=intro]').textContent) || /is awake/.test(document.querySelector('[data-first=title]').textContent)", 1500, "her brain arrives and she wakes")
    app.shot("5-awake"); passed("her brain arrived and she woke: " + app.part("intro"))
    app.press("[data-first=later]"); app.say("What is the capital of France? Answer in one short sentence."); asked = time.time()
    answer = app.until("(()=>{const a=[...document.querySelectorAll('#messages .message-athena .message-content')].at(-1);return !document.querySelector('.message-pending') && a && /Paris/.test(a.textContent) && a.textContent})()", 600, "her first answer")
    app.shot("6-first-answer"); passed(f"her first real answer after {time.time() - asked:.0f}s: {answer.strip()}")

    app.js("(document.querySelector('#first-run-open').click(),1)")
    app.until("document.querySelector('#first-run').dataset.step === 'done'", 1500, "everything arrives"); app.shot("7-everything")
    for pack in STARTER:
        for f in pack["files"]:
            digest = hashlib.sha256()
            with open(file_of(pack, f["name"]), "rb") as data:
                while block := data.read(1 << 22): digest.update(block)
            assert digest.hexdigest() == f["sha256"], f["name"]
    assert not list(DATA.rglob("*.part")); passed(f"all {sum(len(p['files']) for p in STARTER)} files have their pinned hash, {sum(f['bytes'] for p in STARTER for f in p['files']) / 1e9:.2f} GB")
    hosts = {a.rsplit(':', 1)[0] for a in line.asked}; assert all(h == "huggingface.co" or h.endswith(".hf.co") or h.endswith(".huggingface.co") for h in hosts), hosts
    passed(f"the app only ever called {sorted(hosts)}")

    app.press("[data-first=close]")
    app.until("[...document.querySelectorAll('#messages button')].some(b=>/Listen/.test(b.textContent)&&!b.disabled)", 90, "she can speak")
    tape = subprocess.Popen(["parec", f"--server=unix:{WORK}/pulse", "-d", "speaker.monitor", "--file-format=wav", "--rate=16000", "--channels=1", OUT / "first-words.wav"])
    procs.append(tape); time.sleep(1); app.js("([...document.querySelectorAll('#messages button')].filter(b=>/Listen/.test(b.textContent)).at(-1).click(),1)")
    time.sleep(45); tape.terminate(); tape.wait(); app.shot("8-speaking"); 
    with wave.open(str(OUT / "first-words.wav")) as tape: loudest = max(map(abs, array.array("h", tape.readframes(tape.getnframes()))))
    assert loudest > 3000, f"silence: {loudest}"; passed("she said it aloud: first-words.wav")
finally:
    for p in reversed(procs):
        if p.poll() is None: p.terminate()
    subprocess.run(["pkill", "-9", "-f", f"^{APP}"]); subprocess.run(["pkill", "-9", "-f", "llama-server.exe"]); time.sleep(1)
    if os.environ.get("ATHENA_KEEP"): print("kept", DRIVE)
    else: subprocess.run(["umount", "-l", DRIVE]); shutil.rmtree(WORK, ignore_errors=True)
