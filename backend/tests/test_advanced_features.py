import pytest
from httpx import AsyncClient
from app.core.realtime import realtime_manager
from app.models import Expense, Group, GroupMember, Settlement, User, utc_now
from app.services.global_debt_optimizer import calculate_global_optimized_debts


async def create_user(client: AsyncClient, email: str, name: str):
    reg = await client.post("/api/auth/register", json={
        "name": name,
        "email": email,
        "password": "secretpassword",
    })
    token = reg.json()["access_token"]
    user_id = reg.json()["user"]["id"]
    return {"Authorization": f"Bearer {token}"}, user_id


@pytest.mark.asyncio
async def test_realtime_broadcast_and_manager():
    channel = "group:test_123"
    q = await realtime_manager.subscribe(channel)
    assert q is not None

    await realtime_manager.broadcast(channel, "TEST_EVENT", {"foo": "bar"})
    msg = await q.get()
    assert "TEST_EVENT" in msg
    assert "bar" in msg

    await realtime_manager.unsubscribe(channel, q)


@pytest.mark.asyncio
async def test_device_token_registration(client: AsyncClient):
    auth_headers, uid = await create_user(client, "push@example.com", "Push User")

    reg_res = await client.post(
        "/api/notifications/tokens",
        json={"token": "ExponentPushToken[xxxxxxxxxxxx]", "platform": "ios"},
        headers=auth_headers,
    )
    assert reg_res.status_code == 200
    assert reg_res.json()["status"] == "registered"

    # Test notification dispatch endpoint
    test_res = await client.post(
        "/api/notifications/test",
        json={"title": "Test Ping", "body": "Hello"},
        headers=auth_headers,
    )
    assert test_res.status_code == 200
    assert test_res.json()["user_id"] == uid

    # Unregister
    unreg_res = await client.delete(
        "/api/notifications/tokens/ExponentPushToken[xxxxxxxxxxxx]",
        headers=auth_headers,
    )
    assert unreg_res.status_code == 200
    assert unreg_res.json()["status"] == "unregistered"


@pytest.mark.asyncio
async def test_trip_report_and_csv_export(client: AsyncClient):
    auth_headers, uid = await create_user(client, "trip@example.com", "Trip Leader")

    # Create group
    grp_res = await client.post(
        "/api/groups/",
        json={"name": "Ladakh Bike Trip", "currency": "INR", "budget_amount": 50000.0},
        headers=auth_headers,
    )
    gid = grp_res.json()["id"]

    # Add expense
    await client.post(
        "/api/expenses/",
        json={"group_id": gid, "description": "Petrol & Hotel", "amount": 12000.0},
        headers=auth_headers,
    )

    # Fetch trip report JSON
    rep_res = await client.get(f"/api/groups/{gid}/trip-report", headers=auth_headers)
    assert rep_res.status_code == 200
    data = rep_res.json()
    assert data["group"]["name"] == "Ladakh Bike Trip"
    assert data["summary"]["total_expenses_amount"] == 12000.0
    assert len(data["members"]) >= 1

    # Fetch CSV export
    csv_res = await client.get(f"/api/groups/{gid}/report.csv", headers=auth_headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "Petrol & Hotel" in csv_res.text
    assert "12000.00" in csv_res.text


@pytest.mark.asyncio
async def test_batch_settlement_and_optimized_graph(client: AsyncClient):
    auth1, u1 = await create_user(client, "alice_opt@example.com", "Alice")
    auth2, u2 = await create_user(client, "bob_opt@example.com", "Bob")
    auth3, u3 = await create_user(client, "charlie_opt@example.com", "Charlie")

    # Group 1: Alice, Bob
    g1 = await client.post("/api/groups/", json={"name": "Flat", "initial_member_ids": [u2]}, headers=auth1)
    g1_id = g1.json()["id"]

    # Alice pays 600 for Flat (Bob owes 300)
    await client.post(
        "/api/expenses/",
        json={"group_id": g1_id, "description": "Wifi", "amount": 600.0, "participant_ids": [u1, u2]},
        headers=auth1,
    )

    # Group 2: Bob, Charlie
    g2 = await client.post("/api/groups/", json={"name": "Work", "initial_member_ids": [u3]}, headers=auth2)
    g2_id = g2.json()["id"]

    # Bob pays 600 for Work (Charlie owes 300)
    await client.post(
        "/api/expenses/",
        json={"group_id": g2_id, "description": "Lunch", "amount": 600.0, "participant_ids": [u2, u3]},
        headers=auth2,
    )

    # Optimized graph for Bob
    opt_res = await client.get("/api/settlements/optimized-graph", headers=auth2)
    assert opt_res.status_code == 200
    opt_data = opt_res.json()
    assert opt_data["user_id"] == u2

    # Batch settle endpoint
    batch_payload = {
        "settlements": [
            {
                "group_id": g1_id,
                "receiver_id": u1,
                "amount": 300.0,
                "currency": "INR",
                "notes": "Batch test settle",
            }
        ]
    }
    batch_res = await client.post("/api/settlements/batch", json=batch_payload, headers=auth2)
    assert batch_res.status_code == 200
    assert batch_res.json()["created_count"] == 1
