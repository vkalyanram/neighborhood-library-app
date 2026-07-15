"""Tests for the /loans endpoints (borrow, return, list, get)."""


class TestListLoans:
    def test_empty_list(self, client):
        resp = client.get("/loans")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_returns_active_loan(self, client, sample_loan):
        resp = client.get("/loans")
        assert resp.status_code == 200
        assert len(resp.json()) == 1

    def test_active_only_filter(self, client, sample_loan):
        resp = client.get("/loans", params={"active_only": True})
        assert resp.status_code == 200
        assert len(resp.json()) == 1
        assert resp.json()[0]["is_returned"] is False

    def test_overdue_only_no_overdue(self, client, sample_loan):
        # sample_loan has due_date in 2099 — should not appear as overdue
        resp = client.get("/loans", params={"overdue_only": True})
        assert resp.status_code == 200
        assert resp.json() == []


class TestGetLoan:
    def test_get_existing(self, client, sample_loan):
        resp = client.get(f"/loans/{sample_loan['id']}")
        assert resp.status_code == 200
        assert resp.json()["id"] == sample_loan["id"]

    def test_get_not_found(self, client):
        resp = client.get("/loans/9999")
        assert resp.status_code == 404


class TestBorrowBook:
    def test_borrow_success(self, client, sample_book, sample_member):
        resp = client.post("/loans/borrow", json={
            "book_id": sample_book["id"],
            "member_id": sample_member["id"],
            "due_date": "2099-06-01T00:00:00Z",
        })
        assert resp.status_code == 201
        data = resp.json()
        assert data["is_returned"] is False
        assert data["book"]["id"] == sample_book["id"]
        assert data["member"]["id"] == sample_member["id"]

    def test_borrow_decrements_available_copies(self, client, sample_book, sample_member):
        client.post("/loans/borrow", json={
            "book_id": sample_book["id"],
            "member_id": sample_member["id"],
            "due_date": "2099-06-01T00:00:00Z",
        })
        book_resp = client.get(f"/books/{sample_book['id']}")
        assert book_resp.json()["available_copies"] == sample_book["total_copies"] - 1

    def test_borrow_book_not_found(self, client, sample_member):
        resp = client.post("/loans/borrow", json={
            "book_id": 9999,
            "member_id": sample_member["id"],
            "due_date": "2099-06-01T00:00:00Z",
        })
        assert resp.status_code == 404

    def test_borrow_member_not_found(self, client, sample_book):
        resp = client.post("/loans/borrow", json={
            "book_id": sample_book["id"],
            "member_id": 9999,
            "due_date": "2099-06-01T00:00:00Z",
        })
        assert resp.status_code == 404

    def test_borrow_inactive_member_rejected(self, client, sample_book, sample_member):
        client.put(f"/members/{sample_member['id']}", json={"is_active": False})
        resp = client.post("/loans/borrow", json={
            "book_id": sample_book["id"],
            "member_id": sample_member["id"],
            "due_date": "2099-06-01T00:00:00Z",
        })
        assert resp.status_code == 403

    def test_borrow_no_copies_available(self, client, sample_book, sample_member):
        # Borrow all copies (sample_book has 3)
        members = [sample_member]
        for i in range(1, 3):
            r = client.post("/members", json={
                "name": f"Extra {i}",
                "email": f"extra{i}@example.com",
            })
            members.append(r.json())

        for m in members:
            client.post("/loans/borrow", json={
                "book_id": sample_book["id"],
                "member_id": m["id"],
                "due_date": "2099-06-01T00:00:00Z",
            })

        # 4th borrow should fail
        r4 = client.post("/members", json={"name": "4th", "email": "fourth@example.com"})
        resp = client.post("/loans/borrow", json={
            "book_id": sample_book["id"],
            "member_id": r4.json()["id"],
            "due_date": "2099-06-01T00:00:00Z",
        })
        assert resp.status_code == 409
        assert "no copies available" in resp.json()["detail"].lower()

    def test_borrow_duplicate_loan_rejected(self, client, sample_loan, sample_book, sample_member):
        resp = client.post("/loans/borrow", json={
            "book_id": sample_book["id"],
            "member_id": sample_member["id"],
            "due_date": "2099-06-01T00:00:00Z",
        })
        assert resp.status_code == 409
        assert "already has an active loan" in resp.json()["detail"].lower()

    def test_borrow_past_due_date_rejected(self, client, sample_book, sample_member):
        resp = client.post("/loans/borrow", json={
            "book_id": sample_book["id"],
            "member_id": sample_member["id"],
            "due_date": "2000-01-01T00:00:00Z",
        })
        assert resp.status_code == 422


class TestReturnBook:
    def test_return_success(self, client, sample_loan, sample_book):
        resp = client.patch(f"/loans/{sample_loan['id']}/return")
        assert resp.status_code == 200
        data = resp.json()
        assert data["is_returned"] is True
        assert data["returned_at"] is not None

    def test_return_increments_available_copies(self, client, sample_loan, sample_book):
        copies_before = client.get(f"/books/{sample_book['id']}").json()["available_copies"]
        client.patch(f"/loans/{sample_loan['id']}/return")
        copies_after = client.get(f"/books/{sample_book['id']}").json()["available_copies"]
        assert copies_after == copies_before + 1

    def test_return_already_returned_rejected(self, client, sample_loan):
        client.patch(f"/loans/{sample_loan['id']}/return")
        resp = client.patch(f"/loans/{sample_loan['id']}/return")
        assert resp.status_code == 409
        assert "already been returned" in resp.json()["detail"].lower()

    def test_return_not_found(self, client):
        resp = client.patch("/loans/9999/return")
        assert resp.status_code == 404


class TestHealthCheck:
    def test_health(self, client):
        resp = client.get("/")
        assert resp.status_code == 200
        assert resp.json()["status"] == "ok"
