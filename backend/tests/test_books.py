"""Tests for the /books endpoints."""

import pytest


class TestListBooks:
    def test_empty_list(self, client):
        resp = client.get("/books")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_returns_created_book(self, client, sample_book):
        resp = client.get("/books")
        assert resp.status_code == 200
        assert len(resp.json()) == 1
        assert resp.json()[0]["title"] == "Clean Code"

    def test_search_by_title(self, client, sample_book):
        resp = client.get("/books", params={"search": "clean"})
        assert resp.status_code == 200
        assert len(resp.json()) == 1

    def test_search_no_match(self, client, sample_book):
        resp = client.get("/books", params={"search": "zzznomatch"})
        assert resp.status_code == 200
        assert resp.json() == []

    def test_search_by_author(self, client, sample_book):
        resp = client.get("/books", params={"search": "martin"})
        assert resp.status_code == 200
        assert len(resp.json()) == 1


class TestGetBook:
    def test_get_existing(self, client, sample_book):
        resp = client.get(f"/books/{sample_book['id']}")
        assert resp.status_code == 200
        assert resp.json()["id"] == sample_book["id"]

    def test_get_not_found(self, client):
        resp = client.get("/books/9999")
        assert resp.status_code == 404
        assert "not found" in resp.json()["detail"].lower()


class TestCreateBook:
    def test_create_minimal(self, client):
        resp = client.post("/books", json={"title": "Dune", "author": "Frank Herbert"})
        assert resp.status_code == 201
        data = resp.json()
        assert data["title"] == "Dune"
        assert data["available_copies"] == data["total_copies"] == 1

    def test_create_full(self, client):
        resp = client.post("/books", json={
            "title": "The Pragmatic Programmer",
            "author": "Andrew Hunt",
            "isbn": "9780135957059",
            "genre": "Technology",
            "description": "A classic.",
            "total_copies": 5,
        })
        assert resp.status_code == 201
        assert resp.json()["available_copies"] == 5

    def test_duplicate_isbn_rejected(self, client, sample_book):
        resp = client.post("/books", json={
            "title": "Another Book",
            "author": "Someone",
            "isbn": sample_book["isbn"],
        })
        assert resp.status_code == 409
        assert "already exists" in resp.json()["detail"]

    def test_empty_title_rejected(self, client):
        resp = client.post("/books", json={"title": "   ", "author": "Author"})
        assert resp.status_code == 422

    def test_empty_author_rejected(self, client):
        resp = client.post("/books", json={"title": "Title", "author": ""})
        assert resp.status_code == 422

    def test_invalid_isbn_rejected(self, client):
        resp = client.post("/books", json={
            "title": "Title", "author": "Author", "isbn": "123"
        })
        assert resp.status_code == 422

    def test_zero_copies_rejected(self, client):
        resp = client.post("/books", json={
            "title": "Title", "author": "Author", "total_copies": 0
        })
        assert resp.status_code == 422


class TestUpdateBook:
    def test_update_title(self, client, sample_book):
        resp = client.put(f"/books/{sample_book['id']}", json={"title": "Clean Code 2nd Ed"})
        assert resp.status_code == 200
        assert resp.json()["title"] == "Clean Code 2nd Ed"

    def test_update_not_found(self, client):
        resp = client.put("/books/9999", json={"title": "X"})
        assert resp.status_code == 404

    def test_increase_total_copies(self, client, sample_book):
        resp = client.put(f"/books/{sample_book['id']}", json={"total_copies": 10})
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_copies"] == 10
        assert data["available_copies"] == 10  # none on loan yet

    def test_reduce_copies_below_loaned_rejected(self, client, sample_book, sample_member):
        # Borrow all 3 copies
        for _ in range(3):
            client.post("/members", json={
                "name": f"Member {_}",
                "email": f"m{_}@x.com",
            })
        members_resp = client.get("/members")
        for m in members_resp.json():
            client.post("/loans/borrow", json={
                "book_id": sample_book["id"],
                "member_id": m["id"],
                "due_date": "2099-01-01T00:00:00Z",
            })

        resp = client.put(f"/books/{sample_book['id']}", json={"total_copies": 1})
        assert resp.status_code == 422


class TestDeleteBook:
    def test_delete_success(self, client, sample_book):
        resp = client.delete(f"/books/{sample_book['id']}")
        assert resp.status_code == 200
        assert "deleted" in resp.json()["message"].lower()
        assert client.get(f"/books/{sample_book['id']}").status_code == 404

    def test_delete_not_found(self, client):
        resp = client.delete("/books/9999")
        assert resp.status_code == 404

    def test_delete_with_active_loan_rejected(self, client, sample_loan, sample_book):
        resp = client.delete(f"/books/{sample_book['id']}")
        assert resp.status_code == 409
        assert "active loans" in resp.json()["detail"].lower()
