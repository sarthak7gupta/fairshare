"""Dashboard API registration."""

import pytest

pytestmark = pytest.mark.integration


async def _register(client, *, username: str, email: str) -> dict:
    res = await client.post(
        "/api/auth/register",
        json={
            "name": "Dash User",
            "username": username,
            "email": email,
            "password": "Password1!",
        },
    )
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.mark.asyncio
async def test_dashboard_summary(client):
    headers = await _register(client, username="dash_user", email="dash@example.com")
    res = await client.get("/api/dashboard/summary", headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert "groups" in body
    assert "overall_net" in body
    assert "friend_nets" in body
