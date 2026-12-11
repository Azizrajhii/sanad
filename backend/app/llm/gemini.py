"""Google Gemini through the official google-genai SDK, with a lighter fallback model on rate limits."""
from collections.abc import Iterator

from google import genai
from google.genai import errors, types

from app.llm.base import LLMError


class GeminiLLM:
    name = "gemini"

    def __init__(self, api_key: str, model: str, fallback_model: str = "") -> None:
        if not api_key:
            raise LLMError("config", "GEMINI_API_KEY is not set")
        self._client = genai.Client(api_key=api_key)
        self._models = [m for m in (model, fallback_model) if m]

    @staticmethod
    def _config(model: str, system: str) -> types.GenerateContentConfig:
        return types.GenerateContentConfig(
            system_instruction=system,
            temperature=0.1,
            max_output_tokens=1024,
            # No hidden reasoning tokens = faster answers; "-lite" models reject this setting.
            thinking_config=None if model.endswith("-lite") else types.ThinkingConfig(thinking_budget=0),
        )

    @staticmethod
    def _wrap(exc: Exception) -> LLMError:
        if isinstance(exc, errors.APIError) and exc.code == 429:
            return LLMError("rate_limit", "The AI model is rate-limited right now.")
        return LLMError("unavailable", f"The AI model is unavailable ({type(exc).__name__}).")

    def stream(self, system: str, prompt: str) -> Iterator[str]:
        for i, model in enumerate(self._models):
            started = False
            try:
                for part in self._client.models.generate_content_stream(model=model, contents=prompt, config=self._config(model, system)):
                    if part.text:
                        started = True
                        yield part.text
                return
            except Exception as exc:  # noqa: BLE001 - surface every SDK/network failure as LLMError
                err = self._wrap(exc)
                if started or err.kind != "rate_limit" or i == len(self._models) - 1:
                    raise err from exc

    def complete(self, system: str, prompt: str) -> str:
        for i, model in enumerate(self._models):
            try:
                res = self._client.models.generate_content(model=model, contents=prompt, config=self._config(model, system))
                return res.text or ""
            except Exception as exc:  # noqa: BLE001
                err = self._wrap(exc)
                if err.kind != "rate_limit" or i == len(self._models) - 1:
                    raise err from exc
        return ""
