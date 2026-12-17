import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.services.recurring_scheduler import process_due_recurring_expenses


@pytest.mark.asyncio
async def test_process_due_recurring_empty_db(db_session, monkeypatch):
    """Scheduler tick on empty DB should not raise."""
    monkeypatch.setattr("app.services.recurring_scheduler.AsyncSessionLocal", async_sessionmaker(db_session.bind))
    count = await process_due_recurring_expenses()
    assert count == 0
