"""PATCH /auth/me — profile fields synced from clients."""

import pytest

pytestmark = pytest.mark.integration


async def _register(client, *, username: str, email: str) -> dict:
    res = await client.post(
        "/api/auth/register",
        json={
            "name": "Profile User",
            "username": username,
            "email": email,
            "password": "Password1!",
        },
    )
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.mark.asyncio
async def test_patch_me_upi_and_username(client):
    headers = await _register(client, username="profile_one", email="profile_one@example.com")

    me = await client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["username"] == "profile_one"
    assert "timezone" not in me.json()

    patch = await client.patch(
        "/api/auth/me",
        json={"upi_id": "pay@okhdfcbank"},
        headers=headers,
    )
    assert patch.status_code == 200, patch.text
    body = patch.json()
    assert body["upi_id"] == "pay@okhdfcbank"
    assert "timezone" not in body


@pytest.mark.asyncio
async def test_patch_me_username_unique(client):
    h1 = await _register(client, username="taken_user", email="u1@example.com")
    h2 = await _register(client, username="other_user", email="u2@example.com")

    conflict = await client.patch("/api/auth/me", json={"username": "taken_user"}, headers=h2)
    assert conflict.status_code == 400

    ok = await client.patch("/api/auth/me", json={"username": "renamed_ok"}, headers=h2)
    assert ok.status_code == 200
    assert ok.json()["username"] == "renamed_ok"

    self_ok = await client.patch("/api/auth/me", json={"username": "taken_user"}, headers=h1)
    assert self_ok.status_code == 200
