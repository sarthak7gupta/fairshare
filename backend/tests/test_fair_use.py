"""Fair-use limit enforcement on authenticated API."""

from unittest.mock import patch

import pytest

pytestmark = pytest.mark.integration


async def _register(client, *, username: str, email: str) -> dict:
    res = await client.post(
        "/api/auth/register",
        json={
            "name": "Limit User",
            "username": username,
            "email": email,
            "password": "Password1!",
        },
    )
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.mark.asyncio
async def test_account_group_fair_use_limit(client):
    headers = await _register(client, username="grp_cap", email="grp_cap@example.com")
    with patch.dict(
        "app.core.fair_use.ACCOUNT_FAIR_USE_LIMITS",
        {"max_groups": 1, "max_transactions_per_scope": 5000},
    ):
        first = await client.post("/api/groups/", json={"name": "One"}, headers=headers)
        assert first.status_code == 200
        second = await client.post("/api/groups/", json={"name": "Two"}, headers=headers)
        assert second.status_code == 403
        assert "Fair-use limit" in second.json()["detail"]


@pytest.mark.asyncio
async def test_account_transaction_fair_use_limit(client):
    headers = await _register(client, username="tx_cap", email="tx_cap@example.com")
    grp = await client.post("/api/groups/", json={"name": "Cap"}, headers=headers)
    assert grp.status_code == 200
    grp_id = grp.json()["id"]
    host_id = grp.json()["members"][0]["user_id"]

    with patch.dict(
        "app.core.fair_use.ACCOUNT_FAIR_USE_LIMITS",
        {"max_groups": 200, "max_transactions_per_scope": 1},
    ):
        ok = await client.post(
            "/api/expenses/",
            json={
                "group_id": grp_id,
                "description": "First",
                "amount": 10.0,
                "split_type": "EQUAL",
                "participant_ids": [host_id],
            },
            headers=headers,
        )
        assert ok.status_code == 200

        blocked = await client.post(
            "/api/expenses/",
            json={
                "group_id": grp_id,
                "description": "Second",
                "amount": 12.0,
                "split_type": "EQUAL",
                "participant_ids": [host_id],
            },
            headers=headers,
        )
        assert blocked.status_code == 403
        assert "Fair-use limit" in blocked.json()["detail"]
