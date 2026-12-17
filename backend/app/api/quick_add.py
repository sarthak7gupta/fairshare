import re
from typing import Annotated, Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import Expense, ExpenseSplit, Group, GroupMember, User, utc_now
from app.schemas.expense import ExpenseOut
from app.services.split_calculator import ParticipantCandidate, calculate_splits

router = APIRouter(prefix="/quick-add", tags=["quick-add"])


class QuickAddRequest(BaseModel):
    text: Optional[str] = None
    amount: Optional[float] = None
    description: Optional[str] = None
    group_id: Optional[str] = None
    group_name: Optional[str] = None
    currency: Optional[str] = None


def parse_natural_language_expense(text: str) -> tuple[str, float | None, str | None]:
    # Look for currency symbols or numbers
    # e.g., "Dinner with friends 450", "Uber $24.50", "120 Coffee"
    tokens = text.strip().split()
    amount = None
    currency = None
    desc_words = []

    for token in tokens:
        clean_tok = token.replace(",", "")
        # Check if starts with currency symbol
        curr_match = re.match(r"^([$₹€£]|inr|usd|eur|gbp)?([0-9]+(?:\.[0-9]{1,2})?)$", clean_tok, re.IGNORECASE)
        if curr_match and amount is None:
            sym, num = curr_match.groups()
            amount = float(num)
            if sym:
                sym_upper = sym.upper()
                if sym_upper in ("$", "USD"):
                    currency = "USD"
                elif sym_upper in ("₹", "INR"):
                    currency = "INR"
                elif sym_upper in ("€", "EUR"):
                    currency = "EUR"
                elif sym_upper in ("£", "GBP"):
                    currency = "GBP"
            continue
        desc_words.append(token)

    desc = " ".join(desc_words) or "Quick Expense"
    return desc, amount, currency


@router.post("/", response_model=ExpenseOut)
async def quick_add_expense(
    req: QuickAddRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    desc = req.description
    amount = req.amount
    currency = req.currency

    if req.text:
        parsed_desc, parsed_amt, parsed_curr = parse_natural_language_expense(req.text)
        if not desc:
            desc = parsed_desc
        if amount is None:
            amount = parsed_amt
        if not currency and parsed_curr:
            currency = parsed_curr

    if not desc:
        desc = "Quick Expense"
    if amount is None or amount <= 0:
        raise HTTPException(status_code=400, detail="Amount is required and must be greater than 0")

    # Resolve group
    target_group: Optional[Group] = None
    if req.group_id:
        target_group = await db.get(Group, req.group_id)
    elif req.group_name:
        # Search group name matching user's memberships
        gm_stmt = (
            select(Group)
            .join(GroupMember, Group.id == GroupMember.group_id)
            .where(GroupMember.user_id == current_user.id)
        )
        res = await db.execute(gm_stmt)
        user_groups = res.scalars().all()
        q_name = req.group_name.lower().strip()
        for g in user_groups:
            if q_name in g.name.lower():
                target_group = g
                break
    else:
        # Pick most recent group of user if available
        gm_stmt = (
            select(Group)
            .join(GroupMember, Group.id == GroupMember.group_id)
            .where(GroupMember.user_id == current_user.id)
            .order_by(Group.created_at.desc())
            .limit(1)
        )
        res = await db.execute(gm_stmt)
        target_group = res.scalar_one_or_none()

    curr = currency or (target_group.currency if target_group else "INR")
    gid = target_group.id if target_group else None

    # Fetch members of group to split equally
    member_ids = [current_user.id]
    candidates = [ParticipantCandidate(user_id=current_user.id)]
    if target_group:
        m_stmt = select(GroupMember).where(GroupMember.group_id == target_group.id)
        m_res = await db.execute(m_stmt)
        gms = m_res.scalars().all()
        if gms:
            member_ids = [m.user_id for m in gms]
            candidates = [
                ParticipantCandidate(user_id=m.user_id, odd_cents_count=m.odd_cents_count, joined_at=m.joined_at)
                for m in gms
            ]

    calc = calculate_splits(
        total_amount=amount,
        split_type="EQUAL",
        participants=candidates,
    )

    expense = Expense(
        group_id=gid,
        payer_id=current_user.id,
        payer_type="SINGLE",
        description=desc,
        amount=amount,
        currency=curr,
        split_type="EQUAL",
        date=utc_now(),
    )
    db.add(expense)
    await db.flush()

    for uid, amt in calc.splits.items():
        db.add(ExpenseSplit(expense_id=expense.id, user_id=uid, amount=amt))

    await db.commit()

    # Re-fetch with loaded relations
    refetch = (
        select(Expense)
        .options(
            selectinload(Expense.payer),
            selectinload(Expense.splits).selectinload(ExpenseSplit.user),
            selectinload(Expense.payers),
            selectinload(Expense.reactions),
        )
        .where(Expense.id == expense.id)
    )
    res = await db.execute(refetch)
    return res.scalar_one()


@router.get("/gemini-schema")
async def get_gemini_tool_declaration():
    return {
        "name": "quick_add_expense",
        "description": "Quickly add an expense to Fairshare via voice or natural language. Splits equally across group members.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "text": {
                    "type": "STRING",
                    "description": "Natural language prompt like 'Dinner 450' or 'Uber with Goa Trip 30 USD'",
                },
                "amount": {
                    "type": "NUMBER",
                    "description": "Expense monetary amount",
                },
                "description": {
                    "type": "STRING",
                    "description": "Short description of the expense",
                },
                "group_name": {
                    "type": "STRING",
                    "description": "Target group name to add the expense into",
                },
                "currency": {
                    "type": "STRING",
                    "description": "3-letter currency code, e.g. INR, USD, EUR",
                },
            },
            "required": ["amount", "description"],
        },
    }


@router.get("/shortcuts-spec")
async def get_shortcuts_spec():
    return {
        "ios_siri_url_scheme": "fairshare://quick-add?desc={desc}&amount={amount}&group={group}",
        "android_intent_uri": "fairshare://quick-add?desc={desc}&amount={amount}&group={group}",
        "web_quick_add_url": "/quick-add?desc={desc}&amount={amount}&group={group}",
    }
