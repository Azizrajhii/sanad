"""FastAPI entry point: API under /api, the built React app on every other path."""
import asyncio
import logging
import mimetypes
import time
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator, Awaitable, Callable

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes import router
from app.config import DEMO_DOCS_DIR, LLM_PROVIDER, STATIC_DIR
from app.ingest.service import ingest_dir
from app.rag.store import Registry

logging.basicConfig(level=logging.INFO, format="%(asctime)s level=%(levelname)s logger=%(name)s %(message)s")
log = logging.getLogger("sanad")


async def _purge_loop(registry: Registry) -> None:
    while True:
        await asyncio.sleep(300)
        if n := registry.purge_expired():
            log.info("purged expired sessions=%d", n)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    registry = Registry()
    if not registry.demo.docs and DEMO_DOCS_DIR.exists():
        log.info("demo index empty, ingesting %s", DEMO_DOCS_DIR.name)
        ingest_dir(registry.demo, DEMO_DOCS_DIR)
    app.state.registry = registry
    log.info("ready docs=%d chunks=%d llm=%s", len(registry.demo.docs), len(registry.demo.chunks), LLM_PROVIDER)
    task = asyncio.create_task(_purge_loop(registry))
    yield
    task.cancel()


app = FastAPI(title="Sanad", lifespan=lifespan, docs_url="/api/docs", openapi_url="/api/openapi.json")
app.include_router(router)


@app.middleware("http")
async def access_log(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    t0 = time.perf_counter()
    response = await call_next(request)
    if request.url.path.startswith("/api"):
        log.info("http method=%s path=%s status=%d ms=%d", request.method, request.url.path, response.status_code, (time.perf_counter() - t0) * 1000)
    return response


@app.middleware("http")
async def security_headers(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


if STATIC_DIR.exists():
    # The pdf.js worker is an ES module (.mjs); Python's mimetypes may not know the extension → text/plain → refused.
    mimetypes.add_type("text/javascript", ".mjs")
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")

    root = STATIC_DIR.resolve()

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def spa(path: str) -> FileResponse:
        """Every page is pre-rendered to its own file: /demo -> demo.html, /documents/<id> -> documents/<id>.html."""
        path = path.rstrip("/")
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404, "Not found.")
        for name in (path, f"{path}.html") if path else ("index.html",):
            file = (root / name).resolve()
            if file.is_relative_to(root) and file.is_file():
                return FileResponse(file)
        missing = root / "404.html"
        return FileResponse(missing, status_code=404) if missing.is_file() else FileResponse(root / "index.html")
