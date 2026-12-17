from typing import AsyncGenerator

from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    connect_args={"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {},
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

class Base(DeclarativeBase):
    pass

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()

async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        if settings.DATABASE_URL.startswith("sqlite"):
            await _ensure_expense_payer_columns(conn)
            await _ensure_user_profile_columns(conn)
            await _ensure_group_budget_columns(conn)


async def _ensure_expense_payer_columns(conn) -> None:
    def migrate(sync_conn) -> None:
        import uuid

        insp = inspect(sync_conn)
        if "expenses" not in insp.get_table_names():
            return
        cols = {c["name"] for c in insp.get_columns("expenses")}
        if "payer_type" not in cols:
            sync_conn.execute(text("ALTER TABLE expenses ADD COLUMN payer_type VARCHAR(50) DEFAULT 'SINGLE'"))
        if "payer_data" not in cols:
            sync_conn.execute(text("ALTER TABLE expenses ADD COLUMN payer_data JSON"))
        if "expense_payers" not in insp.get_table_names():
            return
        rows = sync_conn.execute(
            text(
                "SELECT e.id, e.payer_id, e.amount FROM expenses e "
                "WHERE NOT EXISTS (SELECT 1 FROM expense_payers ep WHERE ep.expense_id = e.id)"
            )
        ).fetchall()
        for expense_id, payer_id, amount in rows:
            sync_conn.execute(
                text(
                    "INSERT INTO expense_payers (id, expense_id, user_id, amount) "
                    "VALUES (:id, :eid, :uid, :amt)"
                ),
                {"id": str(uuid.uuid4()), "eid": expense_id, "uid": payer_id, "amt": amount},
            )

    await conn.run_sync(migrate)


async def _ensure_user_profile_columns(conn) -> None:
    def migrate(sync_conn) -> None:
        insp = inspect(sync_conn)
        if "users" not in insp.get_table_names():
            return
        cols = {c["name"] for c in insp.get_columns("users")}
        if "username" not in cols:
            sync_conn.execute(text("ALTER TABLE users ADD COLUMN username VARCHAR(32)"))
            sync_conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_username ON users (username)"))
        for col in ["venmo_handle", "cashapp_tag", "paypal_me", "revolut_tag"]:
            if col not in cols:
                sync_conn.execute(text(f"ALTER TABLE users ADD COLUMN {col} VARCHAR(64)"))

    await conn.run_sync(migrate)


async def _ensure_group_budget_columns(conn) -> None:
    def migrate(sync_conn) -> None:
        insp = inspect(sync_conn)
        if "groups" not in insp.get_table_names():
            return
        cols = {c["name"] for c in insp.get_columns("groups")}
        if "budget_amount" not in cols:
            sync_conn.execute(text("ALTER TABLE groups ADD COLUMN budget_amount FLOAT"))
        if "trip_start_date" not in cols:
            sync_conn.execute(text("ALTER TABLE groups ADD COLUMN trip_start_date DATETIME"))
        if "trip_end_date" not in cols:
            sync_conn.execute(text("ALTER TABLE groups ADD COLUMN trip_end_date DATETIME"))

    await conn.run_sync(migrate)
