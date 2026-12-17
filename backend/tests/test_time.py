from datetime import datetime
import pytest

from app.core.time import UTC, convert_datetimes_to_client_timezone, to_user_local, to_utc


def test_naive_datetime_assumed_in_user_timezone():
    naive = datetime(2026, 10, 29, 15, 30, 0)
    utc = to_utc(naive, assume_tz="Asia/Kolkata")
    local = to_user_local(utc, "Asia/Kolkata")
    assert local is not None
    assert local.hour == 15
    assert local.minute == 30


def test_aware_utc_converts_to_other_zones():
    naive = datetime(2026, 6, 15, 12, 0, 0)
    utc = to_utc(naive, assume_tz="UTC")
    eastern = to_user_local(utc, "America/New_York")
    assert eastern is not None
    assert "America/New_York" in str(eastern.timezone)


def test_none_uses_now():
    dt = to_utc(None, assume_tz=UTC)
    assert dt.tzinfo is not None


def test_convert_datetimes_to_client_timezone():
    payload = {
        "id": "exp-1",
        "created_at": "2026-10-29T10:00:00Z",
        "nested": {
            "date": "2026-10-29T10:00:00+00:00",
        },
        "non_date": "not-a-date",
        "count": 42,
    }
    converted = convert_datetimes_to_client_timezone(payload, "Asia/Kolkata")
    assert "2026-10-29T15:30:00+05:30" in converted["created_at"]
    assert "2026-10-29T15:30:00+05:30" in converted["nested"]["date"]
    assert converted["non_date"] == "not-a-date"
    assert converted["count"] == 42


@pytest.mark.asyncio
async def test_api_returns_client_timezone(client):
    res_utc = await client.get("/api/health")
    assert res_utc.status_code == 200

    # Register and create expense with specific client timezone
    reg = await client.post(
        "/api/auth/register",
        json={
            "name": "TZ User",
            "username": "tz_user_test",
            "email": "tz_test@example.com",
            "password": "Password1!",
        },
    )
    assert reg.status_code == 200
    token = reg.json()["access_token"]
    headers_kolkata = {
        "Authorization": f"Bearer {token}",
        "X-Client-Timezone": "Asia/Kolkata",
    }

    grp = await client.post("/api/groups/", json={"name": "TZ Group"}, headers=headers_kolkata)
    assert grp.status_code == 200
    grp_body = grp.json()
    # Group created_at should have +05:30 offset
    assert "+05:30" in grp_body["created_at"]

    # Post expense with naive datetime "2026-10-29T15:30:00"
    exp = await client.post(
        "/api/expenses/",
        json={
            "group_id": grp_body["id"],
            "description": "Dinner",
            "amount": 100.0,
            "currency": "INR",
            "split_type": "EQUAL",
            "date": "2026-10-29T15:30:00",
        },
        headers=headers_kolkata,
    )
    assert exp.status_code == 200
    exp_body = exp.json()
    # In response, date should reflect Asia/Kolkata (+05:30)
    assert "15:30:00+05:30" in exp_body["date"]

    # When querying with UTC header, response should return UTC (10:00:00+00:00 or Z)
    headers_utc = {
        "Authorization": f"Bearer {token}",
        "X-Client-Timezone": "UTC",
    }
    exp_utc = await client.get(f"/api/expenses/{exp_body['id']}", headers=headers_utc)
    assert exp_utc.status_code == 200
    exp_utc_body = exp_utc.json()
    assert "10:00:00" in exp_utc_body["date"]
