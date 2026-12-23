"""Two real copies of the app connect and share notes and lists (MEMORY-SHARE-1, LISTS-2).

Runs on Linux as root only: needs Xvfb, WebKitWebDriver, iproute2 and a
debug build (`cargo build` in src-tauri). Each copy has its own home
folder and its own network machine (a network namespace with its own
192.168.77.x address), joined by a virtual cable that this test listens
to, like a PC and a phone on one Wi-Fi. Clicks and typing go through the real screens; notes
cross the real encrypted link; neither copy has a model, which sharing
does not need.

    python3 tests/memory-share-app.py <screenshot folder>
"""
import base64, json, os, pathlib, re, shutil, socket, subprocess, sys, tempfile, threading, time, urllib.request

APP = pathlib.Path(__file__).resolve().parents[1] / "src-tauri/target/debug/athena-aegis-app"
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()); OUT.mkdir(parents=True, exist_ok=True)
ELEMENT = "element-6066-11e4-a52e-4f735466cecf"
procs, homes = [], []


def run(*command): subprocess.run(command, check=True)


class Machine:
    """Sockets made inside `with machine:` belong to that network machine."""
    def __init__(self, name, cable, address):
        self.name, self.cable = name, cable
        run("ip", "netns", "add", name); run("ip", "link", "set", cable, "netns", name)
        self.ip("link", "set", "lo", "up"); self.ip("link", "set", cable, "up"); self.address = None; self.move(address)
    def ip(self, *command): run("ip", "-n", self.name, *command)
    def move(self, address):
        if self.address: self.ip("addr", "del", f"{self.address}/24", "dev", self.cable)
        self.address = address; self.ip("addr", "add", f"{address}/24", "brd", "+", "dev", self.cable)
    def __enter__(self):
        self.back = os.open("/proc/thread-self/ns/net", os.O_RDONLY)
        there = os.open(f"/run/netns/{self.name}", os.O_RDONLY); os.setns(there, os.CLONE_NEWNET); os.close(there)
    def __exit__(self, *_): os.setns(self.back, os.CLONE_NEWNET); os.close(self.back)


def call(port, method, path, body=None):
    request = urllib.request.Request(f"http://127.0.0.1:{port}{path}", method=method,
        data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(request, timeout=60) as reply:
        return json.load(reply)["value"]


class Copy:
    def __init__(self, name, port, display, machine):
        self.name, self.port, self.display, self.machine = name, port, display, machine
        self.home = tempfile.mkdtemp(prefix="athena-share-")
        homes.append(self.home); self.start()

    def start(self):
        env = {**os.environ, "HOME": self.home, "XDG_DATA_HOME": self.home + "/data", "XDG_CONFIG_HOME": self.home + "/config",
               "XDG_CACHE_HOME": self.home + "/cache", "COMPUTERNAME": self.name, "DISPLAY": self.display, "WEBKIT_DISABLE_COMPOSITING_MODE": "1",
               "TAURI_AUTOMATION": "true", "TAURI_WEBVIEW_AUTOMATION": "true"}
        self.driver = subprocess.Popen(["ip", "netns", "exec", self.machine.name, "WebKitWebDriver", f"--port={self.port}"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        procs.append(self.driver)
        for _ in range(100):
            try:
                with self.machine: socket.create_connection(("127.0.0.1", self.port), 1).close()
                break
            except OSError: time.sleep(.1)
        made = self.ask("POST", "/session", {"capabilities": {"alwaysMatch": {"webkitgtk:browserOptions": {"binary": str(APP), "args": []}}}})
        self.at = f"/session/{made['sessionId']}"
        ready = "document.querySelector('#share-show-code') && !document.querySelector('#share-show-code').disabled"
        self.until(ready)
        # Two copies draw their sky without a graphics card here.
        if self.js("localStorage.getItem('athena.graphics.v1')") != "light":
            self.js("(localStorage.setItem('athena.graphics.v1','light'),setTimeout(()=>location.reload(),50),1)"); time.sleep(2); self.until(ready)

    def ask(self, *request):
        with self.machine: return call(self.port, *request)

    def stop(self):
        try: self.ask("DELETE", self.at)
        except Exception: pass
        self.driver.terminate(); self.driver.wait(10)

    def js(self, script): return self.ask("POST", self.at + "/execute/sync", {"script": "return " + script, "args": []})

    def until(self, script, seconds=25):
        end = time.time() + seconds
        while time.time() < end:
            try:
                if self.js(script): return
            except Exception: pass
            time.sleep(.2)
        raise SystemExit(f"FAILED on {self.name}: {script}\n  devices: {self.js('document.querySelector(`#memory-share`)?.innerText')}")

    def element(self, css): return self.ask("POST", self.at + "/element", {"using": "css selector", "value": css})[ELEMENT]
    def click(self, css): self.ask("POST", f"{self.at}/element/{self.element(css)}/click", {})
    def type(self, css, text): self.ask("POST", f"{self.at}/element/{self.element(css)}/value", {"text": text})
    def text(self, css): return self.js(f"document.querySelector({json.dumps(css)}).textContent")
    def notes(self): return self.js("[...document.querySelectorAll('#memory-list li span')].map(x=>x.textContent)")
    def open_memory(self): self.js("(document.querySelector('#memory-dialog').open||document.querySelector('#nav-memory').click(),1)")
    def close_memory(self): self.js("(document.querySelector('#memory-dialog').close(),1)")

    def say(self, words):
        self.close_memory()
        self.js(f"(()=>{{const p=document.querySelector('#prompt');p.value={json.dumps(words)};p.dispatchEvent(new Event('input',{{bubbles:true}}));document.querySelector('#composer').requestSubmit();return 1}})()")
        time.sleep(.3); self.open_memory()

    def shot(self, name): (OUT / name).write_bytes(base64.b64decode(self.ask("GET", self.at + "/screenshot")))
    def has(self, words): self.until(f"[...document.querySelectorAll('#memory-list li span')].some(x=>x.textContent==={json.dumps(words)})")
    def lacks(self, words): self.until(f"![...document.querySelectorAll('#memory-list li span')].some(x=>x.textContent==={json.dumps(words)})")


    def shopping(self): return json.loads(self.js("(()=>{const d=JSON.parse(localStorage.getItem('athena.lists.v1')??'{}');return JSON.stringify((d.items??[]).filter(i=>i.list==='shopping').map(i=>i.text+(i.done?' done':'')).sort())})()"))
    def shops(self, *things):
        end = time.time() + 25
        while time.time() < end:
            if self.shopping() == sorted(things): return
            time.sleep(.2)
        raise SystemExit(f"FAILED on {self.name}: {self.shopping()} instead of {sorted(things)}")


def passed(words): print("ok -", words, flush=True)


try:
    for display in (":91", ":92"):
        procs.append(subprocess.Popen(["Xvfb", display, "-screen", "0", "1400x900x24"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
    time.sleep(1)
    run("ip", "link", "add", "ath-c1", "type", "veth", "peer", "name", "ath-c2")
    near, far = Machine("ath-pc", "ath-c1", "192.168.77.10"), Machine("ath-phone", "ath-c2", "192.168.77.20")
    # Everything that crosses the cable, both ways.
    with near: tap = socket.socket(socket.AF_PACKET, socket.SOCK_RAW, socket.ntohs(3)); tap.bind(("ath-c1", 0))
    crossed = bytearray()
    def listen():
        try:
            while True: crossed.extend(tap.recv(65535))
        except OSError: pass  # the cable is taken down at the end
    threading.Thread(target=listen, daemon=True).start()
    pc, phone = Copy("Studio PC", 4491, ":91", near), Copy("Phone", 4492, ":92", far)

    pc.say("remember that my sister flies in on Friday")
    phone.say("remember that the cat is called Pixel")
    pc.has("My sister flies in on Friday."); phone.has("The cat is called Pixel.")
    for machine in (near, far):
        with machine:
            try: socket.create_connection(("127.0.0.1", 48210), 1); raise SystemExit("FAILED: the port is open before any device is connected")
            except ConnectionRefusedError: pass
    assert not re.search(rb"ATH[MQR]1", crossed), "something was sent before a device was connected"
    passed("no port is open before a device is connected")

    pc.click("#share-show-code"); pc.until("!document.querySelector('#share-code').hidden")
    code = pc.text("#share-code-value"); assert re.fullmatch(r"\w{4}-\w{4}-\w{4}", code), code
    pc.js("(document.querySelector('#memory-share').scrollIntoView(),1)"); pc.shot("code.png")
    phone.click("#share-enter-code"); phone.type("#share-code-input", "AAAA-AAAA-AAAA"); phone.click("#share-connect")
    phone.until("/did not work/.test(document.querySelector('#share-status').textContent)")
    passed("a wrong code is refused in words")
    phone.js("(document.querySelector('#share-code-input').value='',1)")
    phone.type("#share-code-input", code.lower()); phone.click("#share-connect")
    phone.has("My sister flies in on Friday."); pc.has("The cat is called Pixel.")
    passed("with the code typed and no address, both hold both notes")
    pc.until("/Phone/.test(document.querySelector('#share-devices').textContent)")
    pc.js("(document.querySelector('#memory-share').scrollIntoView(),1)"); pc.shot("connected.png")

    phone.say("remember that I like green tea"); pc.has("I like green tea.")
    passed("a new note arrives by itself")
    pc.say("forget that the cat is called Pixel"); phone.lacks("The cat is called Pixel.")
    passed("forgetting on one forgets on the other")

    pc.say("add milk, eggs and marmalade to my shopping list"); phone.shops("Milk", "Eggs", "Marmalade")
    phone.say("I got the milk"); pc.shops("Milk done", "Eggs", "Marmalade")
    pc.say("take the eggs off my shopping list"); phone.shops("Milk done", "Marmalade")
    passed("the shopping list is the same on both: added, crossed off and taken off")

    phone.stop(); pc.say("remember that the gate code changed on Monday"); time.sleep(3)
    pc.say("forget that I like green tea"); pc.say("add saffron to my shopping list")
    phone.start(); phone.open_memory(); phone.shops("Milk done", "Marmalade", "Saffron")
    phone.has("The gate code changed on Monday."); phone.lacks("I like green tea.")
    passed("a copy that was closed catches up after it reopens, forgets and lists included")

    far.move("192.168.77.45"); phone.say("remember that the plumber comes at noon"); pc.has("The plumber comes at noon.")
    pc.say("remember that the bins go out on Tuesday"); phone.has("The bins go out on Tuesday.")
    passed("a phone given a new address is found again")

    kept = sorted(phone.notes())
    pc.until("document.querySelector('#share-devices button')"); pc.click("#share-devices button")
    pc.until("document.querySelector('#share-devices').hidden")
    phone.say("remember that this stays on the phone"); time.sleep(4); pc.open_memory()
    assert "This stays on the phone." not in pc.notes()
    assert set(kept) <= set(phone.notes())
    passed("a removed device gets nothing more, and keeps what it had")
    assert len(crossed) > 5000 and b"ATHM1S" in crossed
    for private in ("sister", "Pixel", "green tea", "gate code", "plumber", "Tuesday", "marmalade", "Marmalade", "saffron", "Studio PC", code, code.replace("-", "")):
        assert private.encode() not in crossed, private
    passed(f"{len(crossed)} bytes crossed the cable; no note, name or code was readable in them")
    print("PASSED")
finally:
    for proc in reversed(procs):
        proc.terminate()
    time.sleep(1)
    for name in ("ath-pc", "ath-phone"): subprocess.run(["ip", "netns", "del", name], stderr=subprocess.DEVNULL)
    subprocess.run(["ip", "link", "del", "ath-c1"], stderr=subprocess.DEVNULL)
    for home in set(homes): shutil.rmtree(home, ignore_errors=True)
