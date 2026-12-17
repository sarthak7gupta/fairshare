"""API integration tests: multi-step flows through the ASGI app (in-memory DB)."""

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
async def test_group_defaults_to_inr(client):
    headers = await _register(client, username="inr_host", email="inr_host@example.com")
    grp = await client.post("/api/groups/", json={"name": "Flatmates"}, headers=headers)
    assert grp.status_code == 200
    assert grp.json()["currency"] == "INR"


@pytest.mark.asyncio
async def test_expense_settlement_and_simplified_debts(client):
    headers = await _register(client, username="flow_host", email="flow_host@example.com")

    grp_res = await client.post(
        "/api/groups/",
        json={"name": "Dinner Club", "currency": "INR"},
        headers=headers,
    )
    assert grp_res.status_code == 200
    grp_id = grp_res.json()["id"]
    host_id = grp_res.json()["members"][0]["user_id"]

    ghost_res = await client.post(
        "/api/ghosts/create",
        json={"name": "Priya", "group_id": grp_id},
        headers=headers,
    )
    assert ghost_res.status_code == 200
    ghost_id = ghost_res.json()["id"]

    # Ghost paid; host and ghost split equally → host owes ghost half.
    exp_res = await client.post(
        "/api/expenses/",
        json={
            "group_id": grp_id,
            "description": "Team dinner",
            "amount": 900.0,
            "split_type": "EQUAL",
            "payer_id": ghost_id,
            "participant_ids": [host_id, ghost_id],
        },
        headers=headers,
    )
    assert exp_res.status_code == 200
    body = exp_res.json()
    assert body["currency"] == "INR"
    assert body["description"] == "Team dinner"
    assert len(body["splits"]) == 2
    split_total = sum(s["amount"] for s in body["splits"])
    assert abs(split_total - 900.0) < 0.02

    debts_res = await client.get(f"/api/groups/{grp_id}/simplified-debts", headers=headers)
    assert debts_res.status_code == 200
    debts = debts_res.json()
    assert len(debts) >= 1
    assert any(d["from_user"]["id"] == host_id for d in debts)

    host_share = next(s for s in body["splits"] if s["user_id"] == host_id)["amount"]
    settle_res = await client.post(
        "/api/settlements/",
        json={
            "group_id": grp_id,
            "receiver_id": ghost_id,
            "amount": host_share,
            "currency": "INR",
        },
        headers=headers,
    )
    assert settle_res.status_code == 200

    debts_after = await client.get(f"/api/groups/{grp_id}/simplified-debts", headers=headers)
    assert debts_after.status_code == 200
    remaining = debts_after.json()
    total_remaining = sum(d["amount"] for d in remaining)
    assert total_remaining < host_share

    act_res = await client.get(f"/api/activities/group/{grp_id}", headers=headers)
    assert act_res.status_code == 200
    actions = [a["action"] for a in act_res.json()]
    assert "EXPENSE_CREATED" in actions
    assert "SETTLEMENT_RECORDED" in actions
    assert any("Team dinner" in a["summary"] for a in act_res.json())


@pytest.mark.asyncio
async def test_data_export_import_roundtrip(client):
    headers = await _register(client, username="sync_user", email="sync_user@example.com")
    grp_res = await client.post("/api/groups/", json={"name": "Backup Group"}, headers=headers)
    grp_id = grp_res.json()["id"]

    export_res = await client.get("/api/data/export", headers=headers)
    assert export_res.status_code == 200
    payload = export_res.json()
    assert any(g["id"] == grp_id for g in payload.get("groups", []))

    import_res = await client.post("/api/data/import", json=payload, headers=headers)
    assert import_res.status_code == 200

    groups_res = await client.get("/api/groups/", headers=headers)
    assert groups_res.status_code == 200
    assert any(g["name"] == "Backup Group" for g in groups_res.json())
