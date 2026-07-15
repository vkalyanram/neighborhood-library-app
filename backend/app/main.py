import traceback
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.logger import configure_logging, get_logger
from app.routers import books, members, loans

# Initialise logging before anything else
configure_logging()
logger = get_logger(__name__)


# ── Lifespan ───────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Neighborhood Library API starting up (version %s)", settings.app_version)
    yield
    logger.info("Neighborhood Library API shut down")


# ── App ────────────────────────────────────────────────────────────────────

app = FastAPI(
    title=settings.app_title,
    description="REST API for managing books, members, and loans at a neighborhood library.",
    version=settings.app_version,
    lifespan=lifespan,
)

# ── CORS ───────────────────────────────────────────────────────────────────

_cors_origins = settings.cors_origins + ["http://frontend:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Global error handlers ──────────────────────────────────────────────────


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """
    Catch-all for any unhandled exception. Logs the full traceback and
    returns a generic 500 so internal details are never leaked to clients.
    """
    logger.error(
        "Unhandled exception on %s %s\n%s",
        request.method,
        request.url.path,
        traceback.format_exc(),
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected error occurred. Please try again later."},
    )


# ── Routers ────────────────────────────────────────────────────────────────

app.include_router(books.router)
app.include_router(members.router)
app.include_router(loans.router)


# ── Health ─────────────────────────────────────────────────────────────────

@app.get("/", tags=["Health"])
def health_check():
    logger.debug("health_check called")
    return {"status": "ok", "message": "Neighborhood Library API is running"}
