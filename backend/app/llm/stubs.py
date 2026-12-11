"""STUBS: OpenAI and Anthropic providers are not implemented yet.

To add one: install its SDK, implement stream() and complete() like GeminiLLM, and set LLM_PROVIDER.
"""
from collections.abc import Iterator

from app.llm.base import LLMError


class _StubLLM:
    name = "stub"

    def __init__(self) -> None:
        raise LLMError("config", f"LLM provider '{self.name}' is a stub; use LLM_PROVIDER=gemini or fake.")

    def stream(self, system: str, prompt: str) -> Iterator[str]:
        raise NotImplementedError

    def complete(self, system: str, prompt: str) -> str:
        raise NotImplementedError


class OpenAILLM(_StubLLM):
    name = "openai"


class AnthropicLLM(_StubLLM):
    name = "anthropic"
