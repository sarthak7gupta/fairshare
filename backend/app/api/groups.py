from datetime import datetime, timezone
from typing import Annotated, List
import csv
import io
import secrets
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import get_current_user
from app.core.fair_use import ensure_user_can_join_another_group
from app.db.session import get_db
from app.models import ActivityLog, Expense, Group, GroupMember, Settlement, User
from app.schemas.group import AddMemberRequest, GroupBudgetOut, GroupBudgetUpdate, GroupCreate, GroupOut
from app.schemas.invite import GroupInvitePreview
from app.schemas.settlement import SimplifiedTransferOut
from app.schemas.user import UserOut
from app.core.p2p_payment import get_user_payment_methods
from app.services.currency import generate_upi_link
from app.services.expense_payers import EXPENSE_BALANCE_LOAD
from app.services.group_balances import simplify_group_debts
from app.services.group_budget import calculate_group_budget_status

router = APIRouter(prefix="/groups", tags=["groups"])

@router.post("/", response_model=GroupOut)
async def create_group(
    req: GroupCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    await ensure_user_can_join_another_group(db, current_user.id)
    group = Group(
        name=req.name,
        currency=req.currency,
        invite_code=secrets.token_urlsafe(12),
        budget_amount=req.budget_amount,
        trip_start_date=req.trip_start_date,
        trip_end_date=req.trip_end_date,
        created_by_id=current_user.id,
    )
    db.add(group)
    await db.flush()

    # Add creator as first member
    member_ids = set(req.initial_member_ids)
    member_ids.add(current_user.id)

    for uid in member_ids:
        # Check user exists
        u = await db.get(User, uid)
        if u:
            gm = GroupMember(group_id=group.id, user_id=uid, odd_cents_count=0)
            db.add(gm)

    # Activity log
    activity = ActivityLog(
        actor_id=current_user.id,
        group_id=group.id,
        action="GROUP_CREATED",
        summary=f"{current_user.name} created group '{group.name}'",
        affected_user_ids=list(member_ids),
    )
    db.add(activity)

    await db.commit()

    # Re-fetch with loaded members
    stmt = (
        select(Group)
        .options(selectinload(Group.members).selectinload(GroupMember.user))
        .where(Group.id == group.id)
    )
    res = await db.execute(stmt)
    return res.scalar_one()

@router.get("/invite/{invite_code}/preview", response_model=GroupInvitePreview)
async def preview_invite(
    invite_code: str,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    stmt = (
        select(Group)
        .options(selectinload(Group.members))
        .where(Group.invite_code == invite_code)
    )
    res = await db.execute(stmt)
    group = res.scalar_one_or_none()
    if not group:
        raise HTTPException(status_code=404, detail="Invalid invite link")
    return GroupInvitePreview(
        name=group.name,
        currency=group.currency,
        member_count=len(group.members),
    )


@router.post("/join/{invite_code}", response_model=GroupOut)
async def join_by_invite(
    invite_code: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    stmt = (
        select(Group)
        .options(selectinload(Group.members).selectinload(GroupMember.user))
        .where(Group.invite_code == invite_code)
    )
    res = await db.execute(stmt)
    group = res.scalar_one_or_none()
    if not group:
        raise HTTPException(status_code=404, detail="Invalid invite link")

    is_member = any(m.user_id == current_user.id for m in group.members)
    if not is_member:
        await ensure_user_can_join_another_group(db, current_user.id)
        gm = GroupMember(group_id=group.id, user_id=current_user.id, odd_cents_count=0)
        db.add(gm)
        db.add(
            ActivityLog(
                actor_id=current_user.id,
                group_id=group.id,
                action="MEMBER_ADDED",
                summary=f"{current_user.name} joined the group via invite link",
                affected_user_ids=[current_user.id],
            )
        )
        await db.commit()
        # reload group
        res = await db.execute(stmt)
        group = res.scalar_one()

    return group


@router.get("/", response_model=List[GroupOut])
async def list_groups(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    stmt = (
        select(Group)
        .join(GroupMember, Group.id == GroupMember.group_id)
        .where(GroupMember.user_id == current_user.id)
        .options(selectinload(Group.members).selectinload(GroupMember.user))
        .order_by(Group.created_at.desc())
    )
    res = await db.execute(stmt)
    return res.scalars().all()

@router.get("/{group_id}", response_model=GroupOut)
async def get_group(
    group_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    stmt = (
        select(Group)
        .options(selectinload(Group.members).selectinload(GroupMember.user))
        .where(Group.id == group_id)
    )
    res = await db.execute(stmt)
    group = res.scalar_one_or_none()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    return group

@router.post("/{group_id}/members", response_model=GroupOut)
async def add_member(
    group_id: str,
    req: AddMemberRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    group = await db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    target_user_id = req.user_id

    if req.ghost_name:
        claim_code = secrets.token_urlsafe(16)
        ghost = User(name=req.ghost_name, is_ghost=True, claim_code=claim_code)
        db.add(ghost)
        await db.flush()
        target_user_id = ghost.id

    if not target_user_id:
        raise HTTPException(status_code=400, detail="Must provide user_id or ghost_name")

    # Check if already member
    check = await db.execute(
        select(GroupMember).where(
            GroupMember.group_id == group_id, GroupMember.user_id == target_user_id
        )
    )
    if check.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="User is already a member of this group")

    # When new member joins, odd_cents_count=0 prioritizes them for next remainders
    gm = GroupMember(group_id=group_id, user_id=target_user_id, odd_cents_count=0)
    db.add(gm)

    target_user = await db.get(User, target_user_id)
    activity = ActivityLog(
        actor_id=current_user.id,
        group_id=group_id,
        action="MEMBER_JOINED",
        summary=f"{current_user.name} added {target_user.name if target_user else 'a member'} to the group",
        affected_user_ids=[target_user_id],
    )
    db.add(activity)

    await db.commit()

    stmt = (
        select(Group)
        .options(selectinload(Group.members).selectinload(GroupMember.user))
        .where(Group.id == group_id)
    )
    res = await db.execute(stmt)
    return res.scalar_one()

@router.get("/{group_id}/simplified-debts", response_model=List[SimplifiedTransferOut])
async def get_group_simplified_debts(
    group_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    group = await db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    # Fetch all active expenses
    exp_stmt = (
        select(Expense)
        .options(*EXPENSE_BALANCE_LOAD, selectinload(Expense.splits))
        .where(Expense.group_id == group_id, Expense.is_deleted == False)
    )
    exp_res = await db.execute(exp_stmt)
    expenses = list(exp_res.scalars().all())

    set_stmt = select(Settlement).where(Settlement.group_id == group_id)
    set_res = await db.execute(set_stmt)
    settlements = list(set_res.scalars().all())

    transfers = simplify_group_debts(expenses, settlements)

    # Fetch users for rich transfer objects
    user_ids = {t.from_user_id for t in transfers} | {t.to_user_id for t in transfers}
    users_stmt = select(User).where(User.id.in_(user_ids)) if user_ids else None
    user_map = {}
    if users_stmt is not None:
        u_res = await db.execute(users_stmt)
        user_map = {u.id: u for u in u_res.scalars().all()}

    output: List[SimplifiedTransferOut] = []
    for t in transfers:
        from_u = user_map.get(t.from_user_id)
        to_u = user_map.get(t.to_user_id)
        if from_u and to_u:
            upi_link = None
            if to_u.upi_id:
                upi_link = generate_upi_link(
                    upi_id=to_u.upi_id,
                    name=to_u.name,
                    amount=t.amount,
                    note=f"Settlement in {group.name}",
                )
            pay_methods = get_user_payment_methods(
                to_u,
                amount=t.amount,
                currency=group.currency,
                note=f"Settlement in {group.name}",
            )
            output.append(
                SimplifiedTransferOut(
                    from_user=UserOut.model_validate(from_u),
                    to_user=UserOut.model_validate(to_u),
                    amount=t.amount,
                    currency=group.currency,
                    upi_link=upi_link,
                    payment_methods=pay_methods,
                )
            )

    return output


@router.get("/{group_id}/budget", response_model=GroupBudgetOut)
async def get_group_budget(
    group_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    group = await db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    # Fetch expenses
    exp_stmt = select(Expense).where(Expense.group_id == group_id, Expense.is_deleted == False)
    exp_res = await db.execute(exp_stmt)
    expenses = list(exp_res.scalars().all())

    return calculate_group_budget_status(group, expenses)


@router.patch("/{group_id}/budget", response_model=GroupBudgetOut)
async def update_group_budget(
    group_id: str,
    req: GroupBudgetUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    group = await db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    if req.budget_amount is not None:
        group.budget_amount = req.budget_amount
    if req.trip_start_date is not None:
        group.trip_start_date = req.trip_start_date
    if req.trip_end_date is not None:
        group.trip_end_date = req.trip_end_date

    await db.commit()
    await db.refresh(group)

    exp_stmt = select(Expense).where(Expense.group_id == group_id, Expense.is_deleted == False)
    exp_res = await db.execute(exp_stmt)
    expenses = list(exp_res.scalars().all())

    return calculate_group_budget_status(group, expenses)


@router.get("/{group_id}/trip-report")
async def get_group_trip_report(
    group_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    group = await db.get(
        Group,
        group_id,
        options=[selectinload(Group.members).selectinload(GroupMember.user)],
    )
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    exp_stmt = (
        select(Expense)
        .options(selectinload(Expense.payers), selectinload(Expense.splits))
        .where(Expense.group_id == group_id, Expense.is_deleted == False)
        .order_by(Expense.date.asc())
    )
    exp_res = await db.execute(exp_stmt)
    expenses = list(exp_res.scalars().all())

    set_stmt = (
        select(Settlement)
        .options(selectinload(Settlement.payer), selectinload(Settlement.receiver))
        .where(Settlement.group_id == group_id)
        .order_by(Settlement.date.asc())
    )
    set_res = await db.execute(set_stmt)
    settlements = list(set_res.scalars().all())

    budget = calculate_group_budget_status(group, expenses)
    transfers = simplify_group_debts(expenses, settlements)

    member_paid: dict[str, float] = {m.user_id: 0.0 for m in group.members}
    member_share: dict[str, float] = {m.user_id: 0.0 for m in group.members}

    for e in expenses:
        if e.payers:
            for p in e.payers:
                member_paid[p.user_id] = round(member_paid.get(p.user_id, 0.0) + p.amount, 2)
        else:
            member_paid[e.payer_id] = round(member_paid.get(e.payer_id, 0.0) + e.amount, 2)
        for s in e.splits:
            member_share[s.user_id] = round(member_share.get(s.user_id, 0.0) + s.amount, 2)

    member_summaries = []
    for m in group.members:
        u = m.user
        paid = member_paid.get(m.user_id, 0.0)
        share = member_share.get(m.user_id, 0.0)
        net = round(paid - share, 2)
        member_summaries.append({
            "user_id": m.user_id,
            "name": u.name if u else "User",
            "email": u.email if u else None,
            "total_paid": paid,
            "total_share": share,
            "net_balance": net,
        })

    cats: dict[str, float] = {}
    for e in expenses:
        c_name = getattr(e, "category", "Other") or "Other"
        cats[c_name] = round(cats.get(c_name, 0.0) + e.amount, 2)

    return {
        "group": {
            "id": group.id,
            "name": group.name,
            "currency": group.currency,
            "trip_start_date": group.trip_start_date.isoformat() if group.trip_start_date else None,
            "trip_end_date": group.trip_end_date.isoformat() if group.trip_end_date else None,
        },
        "budget_status": budget,
        "summary": {
            "total_expenses_count": len(expenses),
            "total_expenses_amount": round(sum(e.amount for e in expenses), 2),
            "total_settlements_count": len(settlements),
            "total_settlements_amount": round(sum(s.amount for s in settlements), 2),
        },
        "members": member_summaries,
        "categories": [{"category": k, "amount": v} for k, v in cats.items()],
        "simplified_transfers": [
            {
                "from_user_id": t.from_user_id,
                "to_user_id": t.to_user_id,
                "amount": t.amount,
                "currency": group.currency,
            }
            for t in transfers
        ],
        "expenses": [
            {
                "id": e.id,
                "date": e.date.isoformat(),
                "description": e.description,
                "amount": e.amount,
                "currency": e.currency,
                "payer_id": e.payer_id,
                "notes": e.notes,
            }
            for e in expenses
        ],
    }


@router.get("/{group_id}/report.csv")
async def export_group_report_csv(
    group_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    group = await db.get(
        Group,
        group_id,
        options=[selectinload(Group.members).selectinload(GroupMember.user)],
    )
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    exp_stmt = (
        select(Expense)
        .options(selectinload(Expense.payers), selectinload(Expense.splits))
        .where(Expense.group_id == group_id, Expense.is_deleted == False)
        .order_by(Expense.date.asc())
    )
    exp_res = await db.execute(exp_stmt)
    expenses = list(exp_res.scalars().all())

    user_map = {m.user_id: (m.user.name if m.user else "User") for m in group.members}

    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow([f"Fairshare Trip & Expense Report - {group.name}"])
    writer.writerow(["Currency", group.currency])
    writer.writerow(["Generated At", datetime.now(timezone.utc).isoformat()])
    writer.writerow([])

    writer.writerow(["ID", "Date", "Description", "Amount", "Currency", "Payer", "Split Type", "Notes"])
    for e in expenses:
        payer_name = user_map.get(e.payer_id, "Someone")
        writer.writerow([
            e.id,
            e.date.isoformat() if e.date else "",
            e.description,
            f"{e.amount:.2f}",
            e.currency,
            payer_name,
            e.split_type,
            e.notes or "",
        ])

    writer.writerow([])
    writer.writerow(["Total Spent", f"{sum(e.amount for e in expenses):.2f}", group.currency])

    csv_content = output.getvalue()
    filename = f"fairshare-report-{group.name.replace(' ', '-').lower()}.csv"

    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
