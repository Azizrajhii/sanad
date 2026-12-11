"""The small interface every LLM backend implements."""
from collections.abc import Iterator
from typing import Protocol


class LLMError(Exception):
    """Raised by providers. kind is 'rate_limit', 'unavailable' or 'config'."""

    def __init__(self, kind: str, message: str) -> None:
        super().__init__(message)
        self.kind = kind


class LLMProvider(Protocol):
    name: str

    def stream(self, system: str, prompt: str) -> Iterator[str]:
        """Yield the answer text in pieces as it is generated."""
        ...

    def complete(self, system: str, prompt: str) -> str:
        """Return the whole answer at once."""
        ...
