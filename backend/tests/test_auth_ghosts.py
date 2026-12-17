import pytest

@pytest.mark.asyncio
async def test_auth_and_ghost_account_claiming(client):
    # 1. Register main user
    reg = await client.post("/api/auth/register", json={
        "name": "Host",
        "email": "host@example.com",
        "password": "password123",
        "upi_id": "host@upi",
    })
    assert reg.status_code == 200
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Host creates a group
    grp_res = await client.post("/api/groups/", json={"name": "Dinner Party"}, headers=headers)
    grp_id = grp_res.json()["id"]

    # 3. Add ghost member "Ghost Bob"
    ghost_res = await client.post("/api/ghosts/create", json={
        "name": "Ghost Bob",
        "group_id": grp_id,
    }, headers=headers)
    assert ghost_res.status_code == 200
    ghost_data = ghost_res.json()
    assert ghost_data["is_ghost"] is True
    claim_code = ghost_data["claim_code"]
    assert claim_code is not None

    # 4. Bob claims the ghost account with the claim code
    claim_res = await client.post("/api/ghosts/claim", json={
        "claim_code": claim_code,
        "email": "bob@example.com",
        "password": "bobnewpassword",
        "name": "Bob Real",
    })
    assert claim_res.status_code == 200
    claim_data = claim_res.json()
    assert claim_data["user"]["is_ghost"] is False
    assert claim_data["user"]["email"] == "bob@example.com"
    assert claim_data["user"]["name"] == "Bob Real"

    # 5. Bob logs in with the new credentials
    login_res = await client.post("/api/auth/login", json={
        "email": "bob@example.com",
        "password": "bobnewpassword",
    })
    assert login_res.status_code == 200
    assert "access_token" in login_res.json()
