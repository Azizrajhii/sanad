"""Google Gemini through the official google-genai SDK."""
from collections.abc import Iterator

from google import genai
from google.genai import errors, types

from app.llm.base import LLMError


class GeminiLLM:
    name = "gemini"

    def __init__(self, api_key: str, model: str) -> None:
        if not api_key:
            raise LLMError("config", "GEMINI_API_KEY is not set")
        self._client = genai.Client(api_key=api_key)
        self._model = model

    def _config(self, system: str) -> types.GenerateContentConfig:
        return types.GenerateContentConfig(
            system_instruction=system,
            temperature=0.1,
            max_output_tokens=1024,
            thinking_config=types.ThinkingConfig(thinking_budget=0),  # speed: no hidden reasoning tokens
        )

    @staticmethod
    def _wrap(exc: Exception) -> LLMError:
        if isinstance(exc, errors.APIError) and exc.code == 429:
            return LLMError("rate_limit", "The AI model is rate-limited right now.")
        return LLMError("unavailable", f"The AI model is unavailable ({type(exc).__name__}).")

    def stream(self, system: str, prompt: str) -> Iterator[str]:
        try:
            for part in self._client.models.generate_content_stream(model=self._model, contents=prompt, config=self._config(system)):
                if part.text:
                    yield part.text
        except Exception as exc:  # noqa: BLE001 - surface every SDK/network failure as LLMError
            raise self._wrap(exc) from exc

    def complete(self, system: str, prompt: str) -> str:
        try:
            res = self._client.models.generate_content(model=self._model, contents=prompt, config=self._config(system))
            return res.text or ""
        except Exception as exc:  # noqa: BLE001
            raise self._wrap(exc) from exc
