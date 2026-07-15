"""
Pytest fixtures shared across all test modules.

Uses a file-based SQLite database (test.db) so all threads/connections
share the same schema. Each test gets a clean slate: tables are created
before and dropped after every test function.
"""

import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app

# ── File-based SQLite so all threads share the same DB ────────────────────
TEST_DB_PATH = os.path.join(os.path.dirname(__file__), "test.db")
SQLALCHEMY_TEST_URL = f"sqlite:///{TEST_DB_PATH}"

engine = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(autouse=True)
def _clean_db():
    """Create all tables before each test, drop them after."""
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(_clean_db):
    """
    Return a TestClient whose DB dependency is overridden to use the
    shared SQLite session.
    """
    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


# ── Seed helpers ───────────────────────────────────────────────────────────

@pytest.fixture()
def sample_book(client):
    """Create and return a single book via the API."""
    resp = client.post("/books", json={
        "title": "Clean Code",
        "author": "Robert C. Martin",
        "isbn": "9780132350884",
        "total_copies": 3,
    })
    assert resp.status_code == 201
    return resp.json()


@pytest.fixture()
def sample_member(client):
    """Create and return a single member via the API."""
    resp = client.post("/members", json={
        "name": "Alice Smith",
        "email": "alice@example.com",
        "phone": "555-0101",
    })
    assert resp.status_code == 201
    return resp.json()


@pytest.fixture()
def sample_loan(client, sample_book, sample_member):
    """Create and return an active loan via the API."""
    resp = client.post("/loans/borrow", json={
        "book_id": sample_book["id"],
        "member_id": sample_member["id"],
        "due_date": "2099-12-31T00:00:00Z",
    })
    assert resp.status_code == 201
    return resp.json()
