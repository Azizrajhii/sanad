"""Pick the LLM backend from LLM_PROVIDER."""
from functools import lru_cache

from app.config import GEMINI_API_KEY, GEMINI_FALLBACK_MODEL, GEMINI_MODEL, LLM_PROVIDER
from app.llm.base import LLMError, LLMProvider


@lru_cache(maxsize=1)
def get_llm() -> LLMProvider:
    if LLM_PROVIDER == "gemini":
        from app.llm.gemini import GeminiLLM

        return GeminiLLM(GEMINI_API_KEY, GEMINI_MODEL, GEMINI_FALLBACK_MODEL)
    if LLM_PROVIDER == "fake":
        from app.llm.fake import FakeLLM

        return FakeLLM()
    if LLM_PROVIDER in ("openai", "anthropic"):
        from app.llm.stubs import AnthropicLLM, OpenAILLM

        return OpenAILLM() if LLM_PROVIDER == "openai" else AnthropicLLM()
    raise LLMError("config", f"Unknown LLM_PROVIDER '{LLM_PROVIDER}'")


__all__ = ["LLMError", "LLMProvider", "get_llm"]
