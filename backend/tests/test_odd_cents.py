from datetime import datetime, timedelta, timezone
from app.services.split_calculator import ParticipantCandidate, calculate_splits

def test_odd_cents_rotation_three_participants():
    t0 = datetime.now(timezone.utc)
    p1 = ParticipantCandidate(user_id="user-1", odd_cents_count=0, joined_at=t0)
    p2 = ParticipantCandidate(user_id="user-2", odd_cents_count=0, joined_at=t0 + timedelta(seconds=1))
    p3 = ParticipantCandidate(user_id="user-3", odd_cents_count=0, joined_at=t0 + timedelta(seconds=2))

    # Split 1: $10.00 among 3 -> 3.34, 3.33, 3.33
    res1 = calculate_splits(10.00, "EQUAL", [p1, p2, p3])
    assert res1.splits["user-1"] == 3.34
    assert res1.splits["user-2"] == 3.33
    assert res1.splits["user-3"] == 3.33
    assert res1.incremented_user_ids == ["user-1"]

    # Simulate database update of odd_cents_count
    for uid in res1.incremented_user_ids:
        if uid == p1.user_id:
            p1.odd_cents_count += 1

    # Split 2: $10.00 among 3 -> user-2 gets the odd cent because user-1 has count 1
    res2 = calculate_splits(10.00, "EQUAL", [p1, p2, p3])
    assert res2.splits["user-1"] == 3.33
    assert res2.splits["user-2"] == 3.34
    assert res2.splits["user-3"] == 3.33
    assert res2.incremented_user_ids == ["user-2"]

    for uid in res2.incremented_user_ids:
        if uid == p2.user_id:
            p2.odd_cents_count += 1

    # Split 3: $10.00 among 3 -> user-3 gets the odd cent
    res3 = calculate_splits(10.00, "EQUAL", [p1, p2, p3])
    assert res3.splits["user-1"] == 3.33
    assert res3.splits["user-2"] == 3.33
    assert res3.splits["user-3"] == 3.34
    assert res3.incremented_user_ids == ["user-3"]

def test_odd_cents_new_member_priority():
    t0 = datetime.now(timezone.utc)
    # user-1 and user-2 already absorbed 2 odd cents each
    p1 = ParticipantCandidate(user_id="user-1", odd_cents_count=2, joined_at=t0)
    p2 = ParticipantCandidate(user_id="user-2", odd_cents_count=2, joined_at=t0 + timedelta(seconds=1))
    # user-3 just joined (odd_cents_count = 0)
    p3 = ParticipantCandidate(user_id="user-3", odd_cents_count=0, joined_at=t0 + timedelta(seconds=10))

    res = calculate_splits(10.00, "EQUAL", [p1, p2, p3])
    # user-3 should be first in line to absorb the odd cent
    assert res.splits["user-3"] == 3.34
    assert res.splits["user-1"] == 3.33
    assert res.splits["user-2"] == 3.33
    assert res.incremented_user_ids == ["user-3"]
