"""Windows CI build-only smoke using a disposable local Qwen HTTP fixture."""
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import tempfile
import threading
from urllib.parse import urlsplit
from uuid import uuid4


ROOT = Path(__file__).resolve().parents[3]


def gated_build() -> None:
    registry = json.loads((ROOT / "athena/models.json").read_text(encoding="utf-8"))
    entry = next(model for model in registry["models"] if model["id"] == registry["default"])
    endpoint = urlsplit(entry["endpoint"])
    if endpoint.hostname != "127.0.0.1" or not endpoint.port:
        raise RuntimeError("The Windows CI fixture needs the checked-in IPv4 loopback endpoint")
    model_id = entry["model"]
    key = uuid4().hex

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args) -> None:
            pass

        def respond(self, payload: dict) -> None:
            if self.headers.get("Authorization") != f"Bearer {key}":
                self.send_error(401)
                return
            raw = json.dumps(payload).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self) -> None:
            if self.path != "/v1/models":
                self.send_error(404)
                return
            self.respond({"data": [{"id": model_id}]})

        def do_POST(self) -> None:
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            if self.path != "/v1/chat/completions" or body.get("model") != model_id:
                self.send_error(400)
                return
            self.respond({"choices": [{"message": {"content": "ready"}}]})

    with tempfile.TemporaryDirectory(prefix="Athena PC CI ") as temporary:
        folder = Path(temporary)
        state = folder / "state.json"
        log = folder / "launcher.log"
        head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
        state.write_text(json.dumps({"current": head, "previous": head, "verified": True}),
                         encoding="ascii")
        env = {**os.environ, entry["api_key_env"]: key}
        with ThreadingHTTPServer((endpoint.hostname, endpoint.port), Handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                subprocess.run([
                    "powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
                    "-File", str(ROOT / "scripts/run_pc_app.ps1"),
                    "-RepoPath", str(ROOT), "-StatePath", str(state),
                    "-LockPath", str(folder / "rig.lock"), "-LogPath", str(log), "-BuildOnly",
                ], cwd=ROOT, env=env, timeout=25 * 60, check=True)
            except subprocess.CalledProcessError:
                build_log = folder / "launcher.log.build.log"
                if build_log.exists():
                    print(build_log.read_text(encoding="utf-16", errors="replace")[-8000:])
                raise
            finally:
                server.shutdown()
                thread.join()

    binary = ROOT / "apps/athena-aegis/src-tauri/target/rig/release/athena-aegis-app.exe"
    if not binary.is_file() or binary.stat().st_size == 0:
        raise RuntimeError("The launcher did not produce athena-aegis-app.exe")
    if subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT):
        raise RuntimeError("The PC app build left the verified tree dirty")
    print(f"Verified launcher built the PC app (athena-aegis-app.exe) from {head} against the local Qwen fixture.")


if __name__ == "__main__":
    gated_build()
