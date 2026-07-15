"""Tests for the /members endpoints."""


class TestListMembers:
    def test_empty_list(self, client):
        resp = client.get("/members")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_returns_created_member(self, client, sample_member):
        resp = client.get("/members")
        assert resp.status_code == 200
        assert len(resp.json()) == 1

    def test_search_by_name(self, client, sample_member):
        resp = client.get("/members", params={"search": "alice"})
        assert resp.status_code == 200
        assert len(resp.json()) == 1

    def test_search_by_email(self, client, sample_member):
        resp = client.get("/members", params={"search": "example.com"})
        assert resp.status_code == 200
        assert len(resp.json()) == 1

    def test_active_only_filter(self, client, sample_member):
        # Deactivate the member
        client.put(f"/members/{sample_member['id']}", json={"is_active": False})
        resp = client.get("/members", params={"active_only": True})
        assert resp.status_code == 200
        assert resp.json() == []


class TestGetMember:
    def test_get_existing(self, client, sample_member):
        resp = client.get(f"/members/{sample_member['id']}")
        assert resp.status_code == 200
        assert resp.json()["email"] == "alice@example.com"

    def test_get_not_found(self, client):
        resp = client.get("/members/9999")
        assert resp.status_code == 404


class TestCreateMember:
    def test_create_minimal(self, client):
        resp = client.post("/members", json={
            "name": "Bob Jones",
            "email": "bob@example.com",
        })
        assert resp.status_code == 201
        assert resp.json()["is_active"] is True

    def test_duplicate_email_rejected(self, client, sample_member):
        resp = client.post("/members", json={
            "name": "Alice Copy",
            "email": "alice@example.com",
        })
        assert resp.status_code == 409
        assert "already exists" in resp.json()["detail"]

    def test_invalid_email_rejected(self, client):
        resp = client.post("/members", json={
            "name": "Bad Email",
            "email": "not-an-email",
        })
        assert resp.status_code == 422

    def test_empty_name_rejected(self, client):
        resp = client.post("/members", json={
            "name": "  ",
            "email": "valid@example.com",
        })
        assert resp.status_code == 422


class TestUpdateMember:
    def test_update_name(self, client, sample_member):
        resp = client.put(f"/members/{sample_member['id']}", json={"name": "Alice Updated"})
        assert resp.status_code == 200
        assert resp.json()["name"] == "Alice Updated"

    def test_deactivate_member(self, client, sample_member):
        resp = client.put(f"/members/{sample_member['id']}", json={"is_active": False})
        assert resp.status_code == 200
        assert resp.json()["is_active"] is False

    def test_update_email_to_existing_rejected(self, client, sample_member):
        # Create a second member
        client.post("/members", json={"name": "Bob", "email": "bob@example.com"})
        resp = client.put(f"/members/{sample_member['id']}", json={"email": "bob@example.com"})
        assert resp.status_code == 409

    def test_update_not_found(self, client):
        resp = client.put("/members/9999", json={"name": "Ghost"})
        assert resp.status_code == 404


class TestDeleteMember:
    def test_delete_success(self, client, sample_member):
        resp = client.delete(f"/members/{sample_member['id']}")
        assert resp.status_code == 200
        assert "deleted" in resp.json()["message"].lower()

    def test_delete_not_found(self, client):
        resp = client.delete("/members/9999")
        assert resp.status_code == 404

    def test_delete_with_active_loan_rejected(self, client, sample_loan, sample_member):
        resp = client.delete(f"/members/{sample_member['id']}")
        assert resp.status_code == 409
        assert "active loans" in resp.json()["detail"].lower()


class TestMemberLoans:
    def test_member_loans_empty(self, client, sample_member):
        resp = client.get(f"/members/{sample_member['id']}/loans")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_member_loans_with_loan(self, client, sample_loan, sample_member):
        resp = client.get(f"/members/{sample_member['id']}/loans")
        assert resp.status_code == 200
        assert len(resp.json()) == 1

    def test_member_loans_active_only(self, client, sample_loan, sample_member):
        resp = client.get(
            f"/members/{sample_member['id']}/loans", params={"active_only": True}
        )
        assert resp.status_code == 200
        assert len(resp.json()) == 1
        assert resp.json()[0]["is_returned"] is False

    def test_member_not_found(self, client):
        resp = client.get("/members/9999/loans")
        assert resp.status_code == 404
