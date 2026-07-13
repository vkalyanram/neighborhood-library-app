from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.routers import books, members, loans

app = FastAPI(
    title=settings.app_title,
    description="REST API for managing books, members, and loans at a neighborhood library.",
    version=settings.app_version,
)

# Allow both local dev and Docker networking origins
_cors_origins = settings.cors_origins + ["http://frontend:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(books.router)
app.include_router(members.router)
app.include_router(loans.router)


@app.get("/", tags=["Health"])
def health_check():
    return {"status": "ok", "message": "Neighborhood Library API is running"}
