from collections.abc import Iterator

from fastapi.testclient import TestClient
from google.genai import errors

from app.llm.base import LLMError
from app.llm.fake import FakeLLM
from app.llm.gemini import GeminiLLM
from app.rag.answer import chat_events


class CountingLLM(FakeLLM):
    calls = 0

    def stream(self, system: str, prompt: str) -> Iterator[str]:
        CountingLLM.calls += 1
        yield from super().stream(system, prompt)


def test_repeated_first_question_is_served_from_cache(client: TestClient) -> None:
    idx = client.app.state.registry.demo
    llm = CountingLLM()
    first = list(chat_events(idx, llm, "Quel est le plafond pour un repas avec un client ?", []))[-1]
    second = list(chat_events(idx, llm, "quel est le plafond pour un repas avec un client", []))[-1]
    assert CountingLLM.calls == 1
    assert second["cached"] and second["answer"] == first["answer"] and second["sources"] == first["sources"]


class DroppingLLM(FakeLLM):
    def stream(self, system: str, prompt: str) -> Iterator[str]:
        yield "Partial "
        raise LLMError("unavailable", "connection reset")


def test_dropped_stream_is_recovered_without_streaming(client: TestClient) -> None:
    done = list(chat_events(client.app.state.registry.demo, DroppingLLM(), "Quelle est la durée initiale du contrat de service ?", []))[-1]
    assert done["type"] == "done" and done["sources"] and "Partial" not in done["answer"]


def test_rate_limited_model_is_skipped_during_cooldown() -> None:
    llm = GeminiLLM("test-key", "main-model", "lite-model")
    tried: list[str] = []

    def fake_stream(model: str, contents: str, config: object) -> Iterator[object]:
        tried.append(model)
        if model == "main-model":
            raise errors.ClientError(429, {"error": {"message": "quota", "status": "RESOURCE_EXHAUSTED"}})
        yield type("Part", (), {"text": "ok [1]"})()

    llm._client.models.generate_content_stream = fake_stream  # type: ignore[method-assign]
    assert "".join(llm.stream("s", "p")) == "ok [1]"
    assert "".join(llm.stream("s", "p")) == "ok [1]"
    assert tried == ["main-model", "lite-model", "lite-model"]  # no second failed round-trip
