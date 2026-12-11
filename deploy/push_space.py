"""Create or update the Hugging Face Space and push Sanad to it, then wait until it answers.

Needs in .env:  HF_TOKEN (a *write* token)  ·  HF_SPACE (e.g. aziz-rajhi/sanad)  ·  GEMINI_API_KEY
Run from the repo root:  backend/.venv/Scripts/python deploy/push_space.py
"""
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from dotenv import load_dotenv
from huggingface_hub import CommitOperationAdd, HfApi

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")
# Only what the Docker build needs (tracked files only, so secrets and local data can never be pushed).
KEEP = ("Dockerfile", ".dockerignore", "backend/", "frontend/", "demo-docs/")
SKIP = ("frontend/e2e/", "frontend/scripts/", "frontend/playwright.config.ts", "backend/tests/")


def main() -> None:
    token, space, gemini = os.getenv("HF_TOKEN"), os.getenv("HF_SPACE"), os.getenv("GEMINI_API_KEY")
    if not (token and space and gemini):
        sys.exit("Set HF_TOKEN, HF_SPACE and GEMINI_API_KEY in .env first (see DEPLOY.md).")
    api = HfApi(token=token)
    api.create_repo(space, repo_type="space", space_sdk="docker", exist_ok=True)
    api.add_space_secret(space, "GEMINI_API_KEY", gemini)
    for key in ("VITE_PORTFOLIO_URL", "VITE_UPWORK_URL"):
        if os.getenv(key):
            api.add_space_variable(space, key, os.environ[key])

    files = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    files = [f for f in files if f.startswith(KEEP) and not f.startswith(SKIP)]
    ops = [CommitOperationAdd(path_in_repo=f, path_or_fileobj=str(ROOT / f)) for f in files]
    ops.append(CommitOperationAdd(path_in_repo="README.md", path_or_fileobj=str(ROOT / "deploy" / "hf-space-README.md")))
    api.create_commit(space, repo_type="space", operations=ops, commit_message="Deploy Sanad")
    print(f"Pushed {len(ops)} files to https://huggingface.co/spaces/{space}; waiting for the build…")

    deadline = time.time() + 40 * 60
    while time.time() < deadline:
        stage = api.get_space_runtime(space).stage
        print("  stage:", stage)
        if stage == "RUNNING":
            break
        if stage in ("BUILD_ERROR", "RUNTIME_ERROR", "CONFIG_ERROR"):
            sys.exit(f"Space failed: {stage}. Open the Logs tab on the Space page.")
        time.sleep(30)

    url = f"https://{space.replace('/', '-').replace('_', '-').lower()}.hf.space"
    req = urllib.request.Request(f"{url}/api/chat", data=json.dumps({"question": "Combien de jours de congé par an ?"}).encode(),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as res:
        last = [json.loads(line[6:]) for line in res.read().decode().splitlines() if line.startswith("data: ")][-1]
    print("Live check:", last.get("answer", last))
    print("Live URL:", url)


if __name__ == "__main__":
    main()
