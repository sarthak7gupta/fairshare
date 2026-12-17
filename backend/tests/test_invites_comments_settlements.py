"""Invite preview/join, expense comments, pending settlement confirm."""

import pytest

pytestmark = pytest.mark.integration


async def _register(client, *, username: str, email: str, name: str = "Test User") -> dict:
    res = await client.post(
        "/api/auth/register",
        json={
            "name": name,
            "username": username,
            "email": email,
            "password": "Password1!",
        },
    )
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_invite_preview_and_join(client):
    host_headers = await _register(client, username="host_inv", email="host_inv@example.com")
    grp = await client.post("/api/groups/", json={"name": "Invite Club"}, headers=host_headers)
    assert grp.status_code == 200
    invite_code = grp.json()["invite_code"]
    assert invite_code

    preview = await client.get(f"/api/groups/invite/{invite_code}/preview")
    assert preview.status_code == 200
    body = preview.json()
    assert body["name"] == "Invite Club"
    assert body["member_count"] >= 1

    guest_headers = await _register(client, username="joiner", email="joiner@example.com")
    join = await client.post(f"/api/groups/join/{invite_code}", headers=guest_headers)
    assert join.status_code == 200
    assert join.json()["name"] == "Invite Club"


@pytest.mark.asyncio
async def test_expense_comments(client):
    headers = await _register(client, username="commenter", email="commenter@example.com")
    grp = await client.post("/api/groups/", json={"name": "Notes"}, headers=headers)
    grp_id = grp.json()["id"]
    host_id = grp.json()["members"][0]["user_id"]

    exp = await client.post(
        "/api/expenses/",
        json={
            "group_id": grp_id,
            "description": "Chai",
            "amount": 40.0,
            "participant_ids": [host_id],
        },
        headers=headers,
    )
    assert exp.status_code == 200
    expense_id = exp.json()["id"]

    post = await client.post(
        f"/api/expenses/{expense_id}/comments",
        json={"body": "Split with office"},
        headers=headers,
    )
    assert post.status_code == 200
    assert post.json()["body"] == "Split with office"

    listed = await client.get(f"/api/expenses/{expense_id}/comments", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) == 1


@pytest.mark.asyncio
async def test_confirm_pending_settlement(client):
    headers = await _register(client, username="settle_host", email="settle_host@example.com")
    grp = await client.post("/api/groups/", json={"name": "Pending Settle"}, headers=headers)
    grp_id = grp.json()["id"]
    host_id = grp.json()["members"][0]["user_id"]

    ghost = await client.post(
        "/api/ghosts/create",
        json={"name": "Ravi", "group_id": grp_id},
        headers=headers,
    )
    ghost_id = ghost.json()["id"]

    await client.post(
        "/api/expenses/",
        json={
            "group_id": grp_id,
            "description": "Lunch",
            "amount": 200.0,
            "payer_id": ghost_id,
            "participant_ids": [host_id, ghost_id],
            "split_type": "EQUAL",
        },
        headers=headers,
    )

    debts_before = await client.get(f"/api/groups/{grp_id}/simplified-debts", headers=headers)
    assert debts_before.status_code == 200
    assert sum(d["amount"] for d in debts_before.json()) > 0

    pending = await client.post(
        "/api/settlements/",
        json={
            "group_id": grp_id,
            "receiver_id": ghost_id,
            "amount": 100.0,
            "currency": "INR",
            "status": "pending",
        },
        headers=headers,
    )
    assert pending.status_code == 200
    st_id = pending.json()["id"]

    debts_mid = await client.get(f"/api/groups/{grp_id}/simplified-debts", headers=headers)
    assert abs(sum(d["amount"] for d in debts_mid.json()) - sum(d["amount"] for d in debts_before.json())) < 0.02

    confirm = await client.post(f"/api/settlements/{st_id}/confirm", headers=headers)
    assert confirm.status_code == 200
    assert confirm.json()["status"] == "confirmed"

    debts_after = await client.get(f"/api/groups/{grp_id}/simplified-debts", headers=headers)
    assert sum(d["amount"] for d in debts_after.json()) < sum(d["amount"] for d in debts_before.json())
