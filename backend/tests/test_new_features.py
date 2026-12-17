from datetime import datetime, timedelta, timezone
import pytest
from httpx import AsyncClient
from app.core.p2p_payment import (
    build_cashapp_url,
    build_paypal_url,
    build_revolut_url,
    build_settlement_reminder_text,
    build_upi_url,
    build_venmo_url,
    get_user_payment_methods,
)
from app.models import Expense, Group, GroupMember, User, utc_now
from app.services.exchange_rates import convert_currency
from app.services.group_budget import calculate_group_budget_status


async def create_authed_user(client: AsyncClient, email: str = "alice@example.com", name: str = "Alice"):
    reg = await client.post("/api/auth/register", json={
        "name": name,
        "email": email,
        "password": "secretpassword",
    })
    token = reg.json()["access_token"]
    user_id = reg.json()["user"]["id"]
    return {"Authorization": f"Bearer {token}"}, user_id


@pytest.mark.asyncio
async def test_p2p_payment_builders():
    upi = build_upi_url("user@okaxis", "Alex", 150.0, "INR", "Dinner")
    assert "upi://pay?" in upi
    assert "pa=user%40okaxis" in upi
    assert "am=150.00" in upi

    venmo = build_venmo_url("@alex_v", 45.0, "Tacos")
    assert "venmo://paycharge?" in venmo["app_url"]
    assert "recipients=alex_v" in venmo["app_url"]
    assert "amount=45.00" in venmo["app_url"]

    cash = build_cashapp_url("$alex_c", 20.0)
    assert cash["app_url"] == "https://cash.app/$alex_c/20.00"

    paypal = build_paypal_url("paypal.me/alex_p", 50.0, "USD")
    assert paypal["app_url"] == "https://paypal.me/alex_p/50.00USD"

    revolut = build_revolut_url("@alex_r", 30.0)
    assert revolut["app_url"] == "https://revolut.me/alex_r/30.00"


@pytest.mark.asyncio
async def test_currency_conversion_and_endpoint(client: AsyncClient):
    rates = {"USD": 1.0, "INR": 80.0, "EUR": 0.8}
    converted, rate = convert_currency(100.0, "USD", "INR", rates)
    assert converted == 8000.0
    assert rate == 80.0

    conv_eur, rate_eur = convert_currency(80.0, "INR", "USD", rates)
    assert conv_eur == 1.0

    res = await client.get("/api/currencies/rates")
    assert res.status_code == 200
    data = res.json()
    assert data["base_currency"] == "USD"
    assert "INR" in data["rates"]

    conv_res = await client.post(
        "/api/currencies/convert",
        json={"amount": 100, "from_currency": "USD", "to_currency": "INR"},
    )
    assert conv_res.status_code == 200
    cdata = conv_res.json()
    assert cdata["converted_amount"] > 0
    assert cdata["rate"] > 0


@pytest.mark.asyncio
async def test_group_budget_and_alert_status():
    now = utc_now()
    grp = Group(
        name="Trip to Goa",
        currency="INR",
        budget_amount=10000.0,
        trip_start_date=now - timedelta(days=2),
        trip_end_date=now + timedelta(days=2),
        created_by_id="u1",
    )
    exp1 = Expense(amount=8000.0, is_deleted=False)
    status = calculate_group_budget_status(grp, [exp1])
    assert status["total_spent"] == 8000.0
    assert status["percentage_used"] == 80.0
    assert status["remaining_budget"] == 2000.0
    assert status["status"] in ("PACING_FAST", "CRITICAL")
    assert "exceeds" in status["alert_message"] or "pace" in status["alert_message"].lower()

    # Over budget test
    exp2 = Expense(amount=3000.0, is_deleted=False)
    status_over = calculate_group_budget_status(grp, [exp1, exp2])
    assert status_over["status"] == "OVER_BUDGET"
    assert "Budget exceeded" in status_over["alert_message"]


@pytest.mark.asyncio
async def test_expense_reactions_and_history(client: AsyncClient):
    auth_headers, uid = await create_authed_user(client, "react@example.com")
    # Create group and expense
    grp_res = await client.post("/api/groups/", json={"name": "Reaction Group"}, headers=auth_headers)
    gid = grp_res.json()["id"]

    exp_res = await client.post(
        "/api/expenses/",
        json={"group_id": gid, "description": "Dinner", "amount": 200.0},
        headers=auth_headers,
    )
    eid = exp_res.json()["id"]

    # Toggle reaction added
    r1 = await client.post(f"/api/expenses/{eid}/reactions", json={"emoji": "👍"}, headers=auth_headers)
    assert r1.status_code == 200
    assert r1.json()["action"] == "added"

    # Toggle reaction removed
    r2 = await client.post(f"/api/expenses/{eid}/reactions", json={"emoji": "👍"}, headers=auth_headers)
    assert r2.status_code == 200
    assert r2.json()["action"] == "removed"

    # Update expense to generate audit diff
    up_res = await client.put(
        f"/api/expenses/{eid}",
        json={"amount": 250.0, "description": "Dinner & Drinks"},
        headers=auth_headers,
    )
    assert up_res.status_code == 200

    # Get history
    hist_res = await client.get(f"/api/expenses/{eid}/history", headers=auth_headers)
    assert hist_res.status_code == 200
    history = hist_res.json()
    assert len(history) >= 1
    assert any(h["action"] == "EXPENSE_UPDATED" for h in history)


@pytest.mark.asyncio
async def test_offline_crdt_sync(client: AsyncClient):
    import uuid
    auth_headers, uid = await create_authed_user(client, "sync@example.com")

    op_id = str(uuid.uuid4())
    eid = str(uuid.uuid4())
    batch = {
        "mutations": [
            {
                "client_operation_id": op_id,
                "entity_type": "expense",
                "operation": "CREATE",
                "entity_id": eid,
                "lamport_ts": 1,
                "timestamp": utc_now().isoformat(),
                "payload": {
                    "description": "Offline Coffee",
                    "amount": 150.0,
                    "currency": "INR",
                },
            }
        ]
    }

    res = await client.post("/api/sync/crdt", json=batch, headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert len(data["results"]) == 1
    assert data["results"][0]["status"] == "APPLIED"

    # Repeating same operation should be idempotent
    res_repeat = await client.post("/api/sync/crdt", json=batch, headers=auth_headers)
    assert res_repeat.status_code == 200
    assert res_repeat.json()["results"][0]["status"] == "ALREADY_APPLIED"


@pytest.mark.asyncio
async def test_quick_add_endpoint(client: AsyncClient):
    auth_headers, uid = await create_authed_user(client, "quick@example.com")

    res = await client.post(
        "/api/quick-add/",
        json={"text": "Late night pizza 500"},
        headers=auth_headers,
    )
    assert res.status_code == 200
    exp = res.json()
    assert exp["amount"] == 500.0
    assert "pizza" in exp["description"].lower()

    schema_res = await client.get("/api/quick-add/gemini-schema")
    assert schema_res.status_code == 200
    assert schema_res.json()["name"] == "quick_add_expense"


@pytest.mark.asyncio
async def test_whatsapp_settlement_reminder(client: AsyncClient):
    auth_headers, uid = await create_authed_user(client, "reminder@example.com")
    # Create ghost friend to remind
    ghost_res = await client.post("/api/ghosts/create", json={"name": "Bob"}, headers=auth_headers)
    assert ghost_res.status_code == 200
    bid = ghost_res.json()["id"]

    res = await client.post(
        "/api/settlements/reminder-whatsapp",
        json={
            "friend_id": bid,
            "amount": 350.0,
            "currency": "INR",
            "group_name": "Flatmates",
        },
        headers=auth_headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert "https://wa.me/?text=" in data["whatsapp_url"]
    assert "Bob" in data["message_text"]
    assert "350.00" in data["message_text"]
    assert "Flatmates" in data["message_text"]
    assert "/pay?" in data["pay_url"]
