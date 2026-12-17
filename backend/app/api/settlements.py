from datetime import datetime, timezone
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import get_current_user
from app.core.rate_limit import rate_limit
from app.core.time import to_utc
from app.db.session import get_db
from app.models import ActivityLog, Expense, ExpenseSplit, Settlement, User
from app.schemas.settlement import (
    BatchSettlementCreate,
    BatchSettlementOut,
    OptimizedDebtsGraphOut,
    SettlementCreate,
    SettlementOut,
    SettlementReminderRequest,
    SettlementReminderResponse,
    SimplifiedTransferOut,
)
from app.schemas.user import UserOut
from app.core.p2p_payment import (
    build_settlement_reminder_text,
    get_user_payment_methods,
)
from urllib.parse import quote_plus
from app.services.currency import generate_upi_link
from app.services.global_debt_optimizer import calculate_global_optimized_debts

router = APIRouter(prefix="/settlements", tags=["settlements"])

@router.post("/", response_model=SettlementOut, dependencies=[Depends(rate_limit(max_requests=60, window_seconds=60, key_prefix="settle"))])
async def create_settlement(
    req: SettlementCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    receiver = await db.get(User, req.receiver_id)
    if not receiver:
        raise HTTPException(status_code=404, detail="Receiver user not found")

    settlement = Settlement(
        group_id=req.group_id,
        payer_id=current_user.id,
        receiver_id=req.receiver_id,
        amount=req.amount,
        currency=req.currency,
        date=to_utc(req.date),
        status=req.status or "confirmed",
        notes=req.notes,
    )
    db.add(settlement)
    await db.flush()

    # Activity log
    summary = f"{current_user.name} paid {receiver.name} {settlement.currency} {settlement.amount:.2f}"
    if settlement.notes:
        summary += f" ({settlement.notes})"

    activity = ActivityLog(
        actor_id=current_user.id,
        group_id=req.group_id,
        settlement_id=settlement.id,
        action="SETTLEMENT_RECORDED",
        summary=summary,
        affected_user_ids=[current_user.id, req.receiver_id],
    )
    db.add(activity)

    await db.commit()

    stmt = (
        select(Settlement)
        .options(selectinload(Settlement.payer), selectinload(Settlement.receiver))
        .where(Settlement.id == settlement.id)
    )
    res = await db.execute(stmt)
    st = res.scalar_one()

    upi_qr_url = None
    if receiver.upi_id:
        upi_qr_url = generate_upi_link(
            receiver.upi_id,
            receiver.name,
            st.amount,
            f"Settlement: {st.notes or 'Fairshare'}",
        )

    out = SettlementOut.model_validate(st)
    out.upi_qr_url = upi_qr_url
    return out

@router.post("/{settlement_id}/confirm", response_model=SettlementOut)
async def confirm_settlement(
    settlement_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    stmt = (
        select(Settlement)
        .options(selectinload(Settlement.payer), selectinload(Settlement.receiver))
        .where(Settlement.id == settlement_id)
    )
    res = await db.execute(stmt)
    st = res.scalar_one_or_none()
    if not st:
        raise HTTPException(status_code=404, detail="Settlement not found")
    st.status = "confirmed"
    await db.commit()
    await db.refresh(st)
    res = await db.execute(stmt)
    return res.scalar_one()


@router.get("/", response_model=List[SettlementOut])
async def list_settlements(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    group_id: Optional[str] = None,
):
    stmt = (
        select(Settlement)
        .options(selectinload(Settlement.payer), selectinload(Settlement.receiver))
        .order_by(Settlement.date.desc())
    )
    if group_id:
        stmt = stmt.where(Settlement.group_id == group_id)
    else:
        stmt = stmt.where(
            (Settlement.payer_id == current_user.id)
            | (Settlement.receiver_id == current_user.id)
        )
    res = await db.execute(stmt)
    return res.scalars().all()

@router.get("/friend/{friend_id}/balance")
async def get_friend_balance(
    friend_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    friend = await db.get(User, friend_id)
    if not friend:
        raise HTTPException(status_code=404, detail="Friend not found")

    # Fetch expenses involving both current_user and friend
    stmt = (
        select(Expense)
        .options(selectinload(Expense.splits))
        .where(Expense.is_deleted == False)
    )
    res = await db.execute(stmt)
    all_expenses = res.scalars().all()

    # net_balance > 0 means friend owes current_user
    # net_balance < 0 means current_user owes friend
    net_balance = 0.0

    for exp in all_expenses:
        split_map = {s.user_id: s.amount for s in exp.splits}
        if exp.payer_id == current_user.id and friend_id in split_map:
            net_balance += split_map[friend_id]
        elif exp.payer_id == friend_id and current_user.id in split_map:
            net_balance -= split_map[current_user.id]

    # Adjust for settlements between the two
    set_stmt = select(Settlement).where(
        ((Settlement.payer_id == current_user.id) & (Settlement.receiver_id == friend_id))
        | ((Settlement.payer_id == friend_id) & (Settlement.receiver_id == current_user.id))
    )
    set_res = await db.execute(set_stmt)
    for st in set_res.scalars().all():
        if st.payer_id == current_user.id:
            # Current user paid friend -> lowers what current user owes friend (adds to net_balance)
            net_balance += st.amount
        else:
            # Friend paid current user -> lowers what friend owes current user (subtracts from net_balance)
            net_balance -= st.amount

    upi_link = None
    if net_balance < 0 and friend.upi_id:
        upi_link = generate_upi_link(
            friend.upi_id,
            friend.name,
            abs(net_balance),
            "1:1 Settlement",
        )

    # If current_user owes friend (net_balance < 0), pay to friend
    # If friend owes current_user (net_balance > 0), payment goes to current_user
    payee_user = friend if net_balance < 0 else current_user
    pay_methods = get_user_payment_methods(
        payee_user,
        amount=abs(net_balance),
        currency="INR",
        note="Fairshare settlement",
    )

    return {
        "friend": UserOut.model_validate(friend),
        "net_balance": round(net_balance, 2),
        "status": "owed" if net_balance > 0 else ("owes" if net_balance < 0 else "settled"),
        "upi_link": upi_link,
        "payment_methods": pay_methods,
    }


@router.post("/reminder-whatsapp", response_model=SettlementReminderResponse)
async def generate_settlement_reminder_whatsapp(
    req: SettlementReminderRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    friend = await db.get(User, req.friend_id)
    if not friend:
        raise HTTPException(status_code=404, detail="Friend not found")

    # Payment methods for current_user (the one being owed money)
    methods = get_user_payment_methods(
        current_user,
        amount=req.amount,
        currency=req.currency,
        note=f"Settlement for {req.group_name or 'Fairshare'}",
    )

    base = (req.web_base_url or "https://fairshare.app").rstrip("/")
    pay_params = [
        f"to={quote_plus(current_user.name)}",
        f"amount={req.amount:.2f}",
        f"currency={quote_plus(req.currency)}",
    ]
    if current_user.upi_id:
        pay_params.append(f"upi={quote_plus(current_user.upi_id)}")
    if current_user.venmo_handle:
        pay_params.append(f"venmo={quote_plus(current_user.venmo_handle)}")
    if current_user.cashapp_tag:
        pay_params.append(f"cashapp={quote_plus(current_user.cashapp_tag)}")
    if current_user.paypal_me:
        pay_params.append(f"paypal={quote_plus(current_user.paypal_me)}")
    if current_user.revolut_tag:
        pay_params.append(f"revolut={quote_plus(current_user.revolut_tag)}")

    pay_url = f"{base}/pay?{'&'.join(pay_params)}"

    upi_uri = methods.get("upi", {}).get("deep_link")
    msg = build_settlement_reminder_text(
        debtor_name=friend.name,
        payee_name=current_user.name,
        amount=req.amount,
        currency=req.currency,
        group_name=req.group_name,
        pay_url=pay_url,
        upi_uri=upi_uri,
    )

    wa_url = f"https://wa.me/?text={quote_plus(msg)}"

    return SettlementReminderResponse(
        whatsapp_url=wa_url,
        message_text=msg,
        pay_url=pay_url,
        payment_methods=methods,
    )


@router.post("/batch", response_model=BatchSettlementOut)
async def create_batch_settlement(
    req: BatchSettlementCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    created: list[Settlement] = []

    for s in req.settlements:
        receiver = await db.get(User, s.receiver_id)
        if not receiver:
            continue
        settlement = Settlement(
            group_id=s.group_id,
            payer_id=current_user.id,
            receiver_id=s.receiver_id,
            amount=s.amount,
            currency=s.currency,
            date=to_utc(s.date),
            status=s.status or "confirmed",
            notes=s.notes,
        )
        db.add(settlement)
        created.append(settlement)

    await db.flush()

    for st in created:
        activity = ActivityLog(
            actor_id=current_user.id,
            group_id=st.group_id,
            settlement_id=st.id,
            action="SETTLEMENT_RECORDED",
            summary=f"{current_user.name} settled {st.currency} {st.amount:.2f} (Batch settlement)",
            affected_user_ids=[current_user.id, st.receiver_id],
        )
        db.add(activity)

    await db.commit()

    # Re-fetch with loaded relations
    ids = [st.id for st in created]
    stmt = (
        select(Settlement)
        .options(selectinload(Settlement.payer), selectinload(Settlement.receiver))
        .where(Settlement.id.in_(ids))
    )
    res = await db.execute(stmt)
    full_settlements = list(res.scalars().all())

    return BatchSettlementOut(
        created_count=len(full_settlements),
        settlements=[SettlementOut.model_validate(st) for st in full_settlements],
    )


@router.get("/optimized-graph", response_model=OptimizedDebtsGraphOut)
async def get_optimized_debts_graph(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    result = await calculate_global_optimized_debts(db, current_user.id)
    transfers = result["optimized_transfers"]

    # Load users
    user_ids = {t.from_user_id for t in transfers} | {t.to_user_id for t in transfers}
    users_stmt = select(User).where(User.id.in_(user_ids)) if user_ids else None
    user_map = {}
    if users_stmt is not None:
        u_res = await db.execute(users_stmt)
        user_map = {u.id: u for u in u_res.scalars().all()}

    output_transfers: list[SimplifiedTransferOut] = []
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
                    note="Global debt settlement",
                )
            pay_methods = get_user_payment_methods(
                to_u,
                amount=t.amount,
                currency=t.currency,
                note="Global debt settlement",
            )
            output_transfers.append(
                SimplifiedTransferOut(
                    from_user=UserOut.model_validate(from_u),
                    to_user=UserOut.model_validate(to_u),
                    amount=t.amount,
                    currency=t.currency,
                    upi_link=upi_link,
                    payment_methods=pay_methods,
                )
            )

    return OptimizedDebtsGraphOut(
        user_id=current_user.id,
        baseline_transfer_count=result["baseline_transfer_count"],
        optimized_transfer_count=result["optimized_transfer_count"],
        transfers_saved=result["transfers_saved"],
        transfers=output_transfers,
    )
