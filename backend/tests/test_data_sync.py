import pytest

@pytest.mark.asyncio
async def test_data_export_and_import(client):
    # 1. Register test user
    reg = await client.post("/api/auth/register", json={
        "name": "Sync Master",
        "email": "sync@example.com",
        "password": "syncpassword",
    })
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Create group and expense
    grp = await client.post("/api/groups/", json={"name": "Sync Test Group"}, headers=headers)
    grp_id = grp.json()["id"]

    await client.post("/api/expenses/", json={
        "group_id": grp_id,
        "description": "Museum Tickets",
        "amount": 50.0,
        "currency": "USD",
        "split_type": "EQUAL",
    }, headers=headers)

    # 3. Export data as JSON
    export_res = await client.get("/api/data/export", headers=headers)
    assert export_res.status_code == 200
    data = export_res.json()
    assert "groups" in data
    assert "expenses" in data
    assert len(data["groups"]) >= 1
    assert data["groups"][0]["name"] == "Sync Test Group"

    # 4. Import data into a second user's account
    reg2 = await client.post("/api/auth/register", json={
        "name": "Target User",
        "email": "target@example.com",
        "password": "targetpassword",
    })
    token2 = reg2.json()["access_token"]
    headers2 = {"Authorization": f"Bearer {token2}"}

    import_res = await client.post("/api/data/import", json=data, headers=headers2)
    assert import_res.status_code == 200
    assert "imported_groups" in import_res.json()
