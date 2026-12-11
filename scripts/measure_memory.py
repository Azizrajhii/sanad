"""Measure the server's memory and start-up time under a realistic demo workload.

Usage (from the repo root, needs GEMINI_API_KEY in .env):
  backend/.venv/Scripts/python scripts/measure_memory.py

Run 1, cold start: start the server on the committed index and time process start → /api/health OK.
Run 2, workload: start on an empty data dir, so the 4 demo PDFs are parsed, chunked, embedded and indexed at startup
(embeddings come from a copy of the local cache: no API quota spent on re-embedding), then 30 chat requests
(the 6 suggested questions + 24 eval questions) and 1 PDF upload. RSS of the server process (and its children) is
sampled every 100 ms; the peak is reported.
"""
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import httpx
import psutil

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
PYTHON = BACKEND / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
TARGET_MB = 380


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def rss_mb(proc: psutil.Process) -> float:
    """RSS of the server and its children (on Windows the venv python.exe is a launcher with a child)."""
    total = 0
    for p in [proc, *proc.children(recursive=True)]:
        try:
            total += p.memory_info().rss
        except psutil.NoSuchProcess:
            pass
    return total / 2**20


class Sampler(threading.Thread):
    def __init__(self, proc: psutil.Process) -> None:
        super().__init__(daemon=True)
        self.proc, self.peak, self.stop = proc, 0.0, False

    def run(self) -> None:
        while not self.stop:
            self.peak = max(self.peak, rss_mb(self.proc))
            time.sleep(0.1)


def start(data_dir: Path, port: int, sampler: list | None = None) -> tuple[subprocess.Popen, float]:
    env = {**os.environ, "SANAD_DATA_DIR": str(data_dir), "PORT": str(port)}
    t0 = time.perf_counter()
    server = subprocess.Popen(
        [str(PYTHON), "-m", "uvicorn", "app.main:app", "--port", str(port), "--workers", "1", "--proxy-headers", "--no-access-log"],
        cwd=BACKEND, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    if sampler is not None:  # sample from the very first moment, so start-up ingestion is included in the peak
        sampler.append(Sampler(psutil.Process(server.pid)))
        sampler[0].start()
    while time.perf_counter() - t0 < 300:
        try:
            if httpx.get(f"http://127.0.0.1:{port}/api/health", timeout=1).status_code == 200:
                return server, time.perf_counter() - t0
        except httpx.HTTPError:
            pass
        time.sleep(0.1)
    server.kill()
    raise RuntimeError("server did not become healthy")


def stop(server: subprocess.Popen) -> None:
    for p in psutil.Process(server.pid).children(recursive=True):
        p.kill()
    server.kill()
    server.wait()


def chat(base: str, question: str, ip: str) -> tuple[float, dict]:
    """POST /api/chat and read the SSE stream to the end; returns seconds to the final event and that event."""
    t0 = time.perf_counter()
    last: dict = {}
    # Distinct X-Forwarded-For per request so the app's own per-IP rate limit (20 / 10 min) doesn't interfere.
    with httpx.stream("POST", f"{base}/api/chat", json={"question": question, "history": []}, headers={"X-Forwarded-For": ip}, timeout=120) as r:
        for line in r.iter_lines():
            if line.startswith("data: "):
                last = json.loads(line[6:])
    return time.perf_counter() - t0, last


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    suggested = re.findall(r"\{ q: '([^']+)'", (ROOT / "frontend/src/components/EmptyState.tsx").read_text(encoding="utf-8"))
    evalq = [json.loads(line)["question"] for line in (ROOT / "eval/questions.jsonl").read_text(encoding="utf-8").splitlines() if line.strip()]
    questions = suggested + [q for q in evalq if q not in suggested][:30 - len(suggested)]
    assert len(questions) == 30

    # Run 1: cold start on the committed index
    port = free_port()
    server, cold = start(BACKEND / "data", port)
    idle = rss_mb(psutil.Process(server.pid))
    stop(server)

    # Run 2: ingestion + 30 chats + 1 upload on a fresh data dir
    tmp = Path(tempfile.mkdtemp(prefix="sanad-mem-"))
    for name in ("embed_cache.sqlite", "suggested_answers.json"):
        if (BACKEND / "data" / name).exists():
            shutil.copy(BACKEND / "data" / name, tmp / name)
    port = free_port()
    base = f"http://127.0.0.1:{port}"
    samplers: list[Sampler] = []
    env_server, ingest_s = start(tmp, port, samplers)
    sampler = samplers[0]
    time.sleep(0.3)
    after_ingest = rss_mb(psutil.Process(env_server.pid))

    results = []
    for i, q in enumerate(questions):
        secs, done = chat(base, q, f"10.0.{i // 200}.{i % 200 + 1}")
        results.append((q, secs, done.get("type"), done.get("cached", False)))
        print(f"  {secs:5.2f} s  {done.get('type'):5}  cached={done.get('cached', False)!s:5}  {q}")
        if not done.get("cached"):
            time.sleep(4)  # stay under the free-tier requests-per-minute limit
    after_chats = rss_mb(psutil.Process(env_server.pid))

    pdf = ROOT / "demo-docs" / "Contrat_de_service_Nova.pdf"
    with httpx.Client(timeout=300) as c:
        r = c.post(f"{base}/api/upload", files={"file": (pdf.name, pdf.read_bytes(), "application/pdf")},
                   data={"session_id": "measure-memory-0001"}, headers={"X-Forwarded-For": "10.9.9.9"})
        upload_last = [json.loads(line[6:]) for line in r.text.splitlines() if line.startswith("data: ")][-1]
    time.sleep(0.5)
    after_upload = rss_mb(psutil.Process(env_server.pid))
    sampler.stop = True
    stop(env_server)
    shutil.rmtree(tmp, ignore_errors=True)

    sugg_times = [s for q, s, _, _ in results if q in suggested]
    errors = [q for q, _, t, _ in results if t != "done"]
    report = {
        "cold_start_s": round(cold, 2),
        "rss_idle_committed_index_mb": round(idle, 1),
        "startup_with_ingestion_s": round(ingest_s, 2),
        "rss_after_ingestion_mb": round(after_ingest, 1),
        "rss_after_30_chats_mb": round(after_chats, 1),
        "rss_after_upload_mb": round(after_upload, 1),
        "rss_peak_mb": round(sampler.peak, 1),
        "suggested_question_max_s": round(max(sugg_times), 2),
        "chat_errors": len(errors),
        "upload": upload_last.get("stage"),
    }
    print(json.dumps(report, indent=1))
    print(f"peak {sampler.peak:.0f} MB → {'OK' if sampler.peak < TARGET_MB else 'OVER'} (target < {TARGET_MB} MB); "
          f"cold start {cold:.1f} s → {'OK' if cold < 20 else 'OVER'} (target < 20 s)")


if __name__ == "__main__":
    main()
