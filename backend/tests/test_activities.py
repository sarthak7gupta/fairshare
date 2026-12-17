import pytest
from app.services.activity import generate_expense_diff

def test_generate_expense_diff():
    actor = "Alex"
    old_state = {
        "description": "Dinner",
        "amount": 50.0,
        "currency": "USD",
        "payer_name": "Alex",
        "split_type": "EQUAL",
    }
    new_state = {
        "description": "Dinner & Drinks",
        "amount": 75.0,
        "currency": "USD",
        "payer_name": "Alex",
        "split_type": "EXACT",
    }
    diff = generate_expense_diff(actor, old_state, new_state)
    assert "renamed 'Dinner' to 'Dinner & Drinks'" in diff
    assert "changed amount from USD 50.00 to USD 75.00" in diff
    assert "changed split mode from EQUAL to EXACT" in diff

@pytest.mark.asyncio
async def test_activity_logging_lifecycle(client):
    # Register user
    reg = await client.post("/api/auth/register", json={
        "name": "Alice",
        "email": "alice@example.com",
        "password": "secretpassword",
    })
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create Group
    grp_res = await client.post("/api/groups/", json={"name": "Trip to Paris"}, headers=headers)
    assert grp_res.status_code == 200
    grp_id = grp_res.json()["id"]

    # Check activity feed has GROUP_CREATED
    act_res = await client.get(f"/api/activities/group/{grp_id}", headers=headers)
    assert act_res.status_code == 200
    logs = act_res.json()
    assert len(logs) == 1
    assert logs[0]["action"] == "GROUP_CREATED"
    assert "Alice created group 'Trip to Paris'" in logs[0]["summary"]

    # Create Expense
    exp_res = await client.post("/api/expenses/", json={
        "group_id": grp_id,
        "description": "Louvre Tickets",
        "amount": 60.0,
        "currency": "EUR",
        "split_type": "EQUAL",
    }, headers=headers)
    assert exp_res.status_code == 200
    exp_id = exp_res.json()["id"]

    # Update Expense
    upd_res = await client.put(f"/api/expenses/{exp_id}", json={
        "amount": 70.0,
        "description": "Louvre Tickets & Audio Guide",
    }, headers=headers)
    assert upd_res.status_code == 200

    # Delete Expense
    del_res = await client.delete(f"/api/expenses/{exp_id}", headers=headers)
    assert del_res.status_code == 200

    # Verify activity logs contain all actions in reverse chronological order
    act_res2 = await client.get(f"/api/activities/group/{grp_id}", headers=headers)
    actions = [l["action"] for l in act_res2.json()]
    assert actions == ["EXPENSE_DELETED", "EXPENSE_UPDATED", "EXPENSE_CREATED", "GROUP_CREATED"]
