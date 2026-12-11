"""Deterministic offline LLM: answers by quoting the best-matching retrieved sources.

Used for tests and when no API key is configured, so the app always runs.
"""
import re
from collections.abc import Iterator

from app.rag.store import tokenize

_SOURCE_RE = re.compile(r'<source id="(\d+)"[^>]*>\n(.*?)\n</source>', re.S)


class FakeLLM:
    name = "fake"

    def complete(self, system: str, prompt: str) -> str:
        if "STANDALONE QUESTION" in prompt:  # follow-up rewrite: glue the previous question on
            prev = re.findall(r"^user: (.*)$", prompt, re.M)
            question = re.search(r"^Follow-up: (.*)$", prompt, re.M)
            q = question.group(1) if question else ""
            return f"{prev[-1]} {q}" if prev else q
        question = re.search(r"<question>\n(.*?)\n</question>", prompt, re.S)
        q_tokens = set(tokenize(question.group(1) if question else ""))
        best = []
        for sid, body in _SOURCE_RE.findall(prompt):
            overlap = len(q_tokens & set(tokenize(body)))
            if overlap >= 2:
                best.append((overlap, sid, body))
        if not best:
            return "Je ne trouve pas cette information dans les documents."
        best.sort(key=lambda t: -t[0])
        lines = []
        for _, sid, body in best[:2]:
            sentence = re.split(r"(?<=[.!?])\s", body.split(": ", 1)[-1])[0]
            lines.append(f"- {sentence.strip()} [{sid}]")
        return "\n".join(lines)

    def stream(self, system: str, prompt: str) -> Iterator[str]:
        for word in re.split(r"(\s+)", self.complete(system, prompt)):
            if word:
                yield word
