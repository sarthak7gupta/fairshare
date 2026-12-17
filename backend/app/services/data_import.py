from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.fair_use import ensure_user_can_add_transaction, ensure_user_can_join_another_group
from app.models import Expense, ExpenseSplit, Group, GroupMember, Settlement, User
from app.services.group_slug import new_invite_code, unique_group_slug


async def import_user_payload(
    db: AsyncSession,
    current_user: User,
    payload: dict[str, Any],
) -> dict[str, int]:
    groups = payload.get("groups", [])
    expenses = payload.get("expenses", [])
    settlements = payload.get("settlements", [])

    imported_groups_count = 0
    imported_expenses_count = 0

    for g_data in groups:
        existing_g = await db.get(Group, g_data["id"])
        if not existing_g:
            await ensure_user_can_join_another_group(db, current_user.id)

            new_grp = Group(
                id=g_data["id"],
                name=g_data["name"],
                currency=g_data.get("currency", "INR"),
                created_by_id=current_user.id,
            )
            new_grp.slug = await unique_group_slug(db, g_data["name"], exclude_id=g_data["id"])
            new_grp.invite_code = new_invite_code()
            db.add(new_grp)
            await db.flush()

            for m in g_data.get("members", []):
                u = await db.get(User, m["user_id"])
                if not u:
                    u = User(
                        id=m["user_id"],
                        name=m.get("name", m.get("user", {}).get("name", "Imported User")),
                        email=m.get("email"),
                        is_ghost=m.get("is_ghost", True),
                    )
                    db.add(u)
                    await db.flush()

                gm = GroupMember(
                    group_id=new_grp.id,
                    user_id=u.id,
                    odd_cents_count=m.get("odd_cents_count", 0),
                )
                db.add(gm)

            cu_check = await db.execute(
                select(GroupMember).where(
                    GroupMember.group_id == new_grp.id,
                    GroupMember.user_id == current_user.id,
                )
            )
            if not cu_check.scalar_one_or_none():
                db.add(
                    GroupMember(
                        group_id=new_grp.id,
                        user_id=current_user.id,
                        odd_cents_count=0,
                    )
                )

            imported_groups_count += 1

    for e_data in expenses:
        existing_e = await db.get(Expense, e_data["id"])
        if not existing_e:
            group_id = e_data.get("group_id")
            await ensure_user_can_add_transaction(db, current_user.id, group_id)

            payer_id = e_data.get("payer_id") or current_user.id
            if payer_id == "guest-user":
                payer_id = current_user.id
            new_exp = Expense(
                id=e_data["id"],
                group_id=e_data.get("group_id"),
                payer_id=payer_id,
                description=e_data["description"],
                amount=e_data["amount"],
                currency=e_data.get("currency", "INR"),
                split_type=e_data.get("split_type", "EQUAL"),
                split_data=e_data.get("split_data"),
                notes=e_data.get("notes"),
                category=e_data.get("category"),
                is_deleted=e_data.get("is_deleted", False),
            )
            db.add(new_exp)
            await db.flush()

            for sp in e_data.get("splits", []):
                uid = sp["user_id"]
                if uid == "guest-user":
                    uid = current_user.id
                db.add(
                    ExpenseSplit(
                        expense_id=new_exp.id,
                        user_id=uid,
                        amount=sp["amount"],
                    )
                )
            imported_expenses_count += 1

    for s_data in settlements:
        existing_s = await db.get(Settlement, s_data["id"])
        if not existing_s:
            await ensure_user_can_add_transaction(db, current_user.id, s_data.get("group_id"))

            payer_id = s_data["payer_id"]
            if payer_id == "guest-user":
                payer_id = current_user.id
            db.add(
                Settlement(
                    id=s_data["id"],
                    group_id=s_data.get("group_id"),
                    payer_id=payer_id,
                    receiver_id=s_data["receiver_id"],
                    amount=s_data["amount"],
                    currency=s_data.get("currency", "INR"),
                    notes=s_data.get("notes"),
                    status=s_data.get("status", "confirmed"),
                )
            )

    return {
        "imported_groups": imported_groups_count,
        "imported_expenses": imported_expenses_count,
    }
