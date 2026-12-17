import pytest


@pytest.mark.asyncio
async def test_multi_payer_equal_split_balances(client):
    reg = await client.post(
        "/api/auth/register",
        json={
            "name": "Alice",
            "username": "alice_mp",
            "email": "alice_mp@example.com",
            "password": "Secret1!",
        },
    )
    assert reg.status_code == 200
    alice_token = reg.json()["access_token"]
    alice_id = reg.json()["user"]["id"]

    bob = await client.post(
        "/api/auth/register",
        json={
            "name": "Bob",
            "username": "bob_mp",
            "email": "bob_mp@example.com",
            "password": "Secret1!",
        },
    )
    bob_id = bob.json()["user"]["id"]

    grp = await client.post(
        "/api/groups/",
        json={"name": "Trip", "currency": "INR"},
        headers={"Authorization": f"Bearer {alice_token}"},
    )
    group_id = grp.json()["id"]

    await client.post(
        f"/api/groups/{group_id}/members",
        json={"user_id": bob_id},
        headers={"Authorization": f"Bearer {alice_token}"},
    )

    exp = await client.post(
        "/api/expenses/",
        json={
            "group_id": group_id,
            "description": "Hotel",
            "amount": 100.0,
            "currency": "INR",
            "participant_ids": [alice_id, bob_id],
            "split_type": "EQUAL",
            "payer_ids": [alice_id, bob_id],
            "payer_type": "EQUAL",
        },
        headers={"Authorization": f"Bearer {alice_token}"},
    )
    assert exp.status_code == 200
    body = exp.json()
    assert len(body["payers"]) == 2
    assert abs(body["payers"][0]["amount"] + body["payers"][1]["amount"] - 100.0) < 0.02

    debts = await client.get(
        f"/api/groups/{group_id}/simplified-debts",
        headers={"Authorization": f"Bearer {alice_token}"},
    )
    assert debts.status_code == 200
    assert debts.json() == []


@pytest.mark.asyncio
async def test_multi_payer_percentage_split(client):
    reg = await client.post(
        "/api/auth/register",
        json={
            "name": "Alice",
            "username": "alice_pct",
            "email": "alice_pct@example.com",
            "password": "Secret1!",
        },
    )
    alice_token = reg.json()["access_token"]
    alice_id = reg.json()["user"]["id"]

    bob = await client.post(
        "/api/auth/register",
        json={
            "name": "Bob",
            "username": "bob_pct",
            "email": "bob_pct@example.com",
            "password": "Secret1!",
        },
    )
    bob_id = bob.json()["user"]["id"]

    grp = await client.post(
        "/api/groups/",
        json={"name": "Pct trip", "currency": "INR"},
        headers={"Authorization": f"Bearer {alice_token}"},
    )
    group_id = grp.json()["id"]

    await client.post(
        f"/api/groups/{group_id}/members",
        json={"user_id": bob_id},
        headers={"Authorization": f"Bearer {alice_token}"},
    )

    exp = await client.post(
        "/api/expenses/",
        json={
            "group_id": group_id,
            "description": "Taxi",
            "amount": 100.0,
            "currency": "INR",
            "participant_ids": [alice_id, bob_id],
            "split_type": "EQUAL",
            "payer_ids": [alice_id, bob_id],
            "payer_type": "PERCENTAGE",
            "payer_data": {"percentages": {alice_id: 70, bob_id: 30}},
        },
        headers={"Authorization": f"Bearer {alice_token}"},
    )
    assert exp.status_code == 200
    payers = {p["user_id"]: p["amount"] for p in exp.json()["payers"]}
    assert abs(payers[alice_id] - 70.0) < 0.02
    assert abs(payers[bob_id] - 30.0) < 0.02
