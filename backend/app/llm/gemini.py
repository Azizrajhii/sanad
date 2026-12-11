"""Google Gemini through the official google-genai SDK, with a lighter fallback model on rate limits or outages."""
import logging
import time
from collections.abc import Iterator

from google import genai
from google.genai import errors, types

from app.llm.base import LLMError

log = logging.getLogger("sanad.llm")
COOLDOWN_S = 600  # a model that answered 429 is skipped this long (free-tier daily quotas reset slowly)


class GeminiLLM:
    name = "gemini"

    def __init__(self, api_key: str, model: str, fallback_model: str = "") -> None:
        if not api_key:
            raise LLMError("config", "GEMINI_API_KEY is not set")
        self._client = genai.Client(api_key=api_key)
        self._models = [m for m in (model, fallback_model) if m]
        self._cooldown_until: dict[str, float] = {}

    def _candidates(self) -> list[str]:
        """Models to try in order, skipping rate-limited ones (all of them if every model is cooling down)."""
        now = time.time()
        ready = [m for m in self._models if self._cooldown_until.get(m, 0) <= now]
        return ready or self._models

    @staticmethod
    def _config(model: str, system: str) -> types.GenerateContentConfig:
        return types.GenerateContentConfig(
            system_instruction=system,
            temperature=0.0,
            max_output_tokens=1024,
            # No hidden reasoning tokens = faster answers; "-lite" models reject this setting.
            thinking_config=None if model.endswith("-lite") else types.ThinkingConfig(thinking_budget=0),
        )

    def _wrap(self, model: str, exc: Exception) -> LLMError:
        if isinstance(exc, errors.APIError) and exc.code == 429:
            self._cooldown_until[model] = time.time() + COOLDOWN_S
            log.warning("rate limited model=%s cooldown_s=%d", model, COOLDOWN_S)
            return LLMError("rate_limit", "The AI model is rate-limited right now.")
        log.warning("llm failure model=%s error=%s detail=%.200s", model, type(exc).__name__, exc)
        return LLMError("unavailable", f"The AI model is unavailable ({type(exc).__name__}).")

    def stream(self, system: str, prompt: str) -> Iterator[str]:
        models = self._candidates()
        for i, model in enumerate(models):
            started = False
            try:
                for part in self._client.models.generate_content_stream(model=model, contents=prompt, config=self._config(model, system)):
                    if part.text:
                        started = True
                        yield part.text
                return
            except Exception as exc:  # noqa: BLE001 - surface every SDK/network failure as LLMError
                err = self._wrap(model, exc)
                if started or i == len(models) - 1:
                    raise err from exc  # otherwise: rate limit or outage before any token → try the fallback

    def complete(self, system: str, prompt: str) -> str:
        models = self._candidates()
        for i, model in enumerate(models):
            try:
                res = self._client.models.generate_content(model=model, contents=prompt, config=self._config(model, system))
                return res.text or ""
            except Exception as exc:  # noqa: BLE001
                err = self._wrap(model, exc)
                if i == len(models) - 1:
                    raise err from exc
        return ""
