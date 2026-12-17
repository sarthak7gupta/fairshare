from dataclasses import dataclass
from typing import Any
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models import Expense, ExpenseSplit, GroupMember, Settlement, User
from app.services.group_balances import simplify_group_debts


@dataclass
class GlobalOptimizedTransfer:
    from_user_id: str
    to_user_id: str
    amount: float
    currency: str = "INR"


async def calculate_global_optimized_debts(
    db: AsyncSession,
    user_id: str,
) -> dict[str, Any]:
    # 1. Fetch all groups user is member of
    gm_stmt = select(GroupMember.group_id).where(GroupMember.user_id == user_id)
    gm_res = await db.execute(gm_stmt)
    group_ids = [r[0] for r in gm_res.all()]

    # 2. Fetch all expenses involving these groups or non-group direct expenses
    exp_stmt = (
        select(Expense)
        .options(selectinload(Expense.splits), selectinload(Expense.payers))
        .where(
            Expense.is_deleted == False,
            (Expense.group_id.in_(group_ids)) | (Expense.group_id == None),
        )
    )
    exp_res = await db.execute(exp_stmt)
    all_expenses = list(exp_res.scalars().all())

    # 3. Fetch all settlements
    set_stmt = (
        select(Settlement)
        .where(
            (Settlement.group_id.in_(group_ids)) | (Settlement.group_id == None),
        )
    )
    set_res = await db.execute(set_stmt)
    all_settlements = list(set_res.scalars().all())

    # Calculate net balance per user per currency
    # user_net[currency][user_id] = net amount
    user_nets: dict[str, dict[str, float]] = {}

    for exp in all_expenses:
        curr = exp.currency or "INR"
        if curr not in user_nets:
            user_nets[curr] = {}

        # Credit payers
        if exp.payers:
            for p in exp.payers:
                user_nets[curr][p.user_id] = round(user_nets[curr].get(p.user_id, 0.0) + p.amount, 2)
        else:
            user_nets[curr][exp.payer_id] = round(user_nets[curr].get(exp.payer_id, 0.0) + exp.amount, 2)

        # Debit participants
        for s in exp.splits:
            user_nets[curr][s.user_id] = round(user_nets[curr].get(s.user_id, 0.0) - s.amount, 2)

    # Adjust for settlements
    for st in all_settlements:
        if (getattr(st, "status", None) or "confirmed") == "pending":
            continue
        curr = st.currency or "INR"
        if curr not in user_nets:
            user_nets[curr] = {}
        # Payer paid, sopayer credit increases, receiver debt increases
        user_nets[curr][st.payer_id] = round(user_nets[curr].get(st.payer_id, 0.0) + st.amount, 2)
        user_nets[curr][st.receiver_id] = round(user_nets[curr].get(st.receiver_id, 0.0) - st.amount, 2)

    # Simplify each currency independently
    optimized_by_currency: dict[str, list[GlobalOptimizedTransfer]] = {}
    total_direct_transfers = 0

    # Also compute baseline direct transfers per group to measure savings
    for gid in group_ids:
        grp_expenses = [e for e in all_expenses if e.group_id == gid]
        grp_settlements = [s for s in all_settlements if s.group_id == gid]
        baseline = simplify_group_debts(grp_expenses, grp_settlements)
        total_direct_transfers += len(baseline)

    for curr, nets in user_nets.items():
        debtors: list[list[Any]] = []  # [user_id, abs_balance]
        creditors: list[list[Any]] = []  # [user_id, balance]

        for uid, bal in nets.items():
            if bal < -0.01:
                debtors.append([uid, abs(bal)])
            elif bal > 0.01:
                creditors.append([uid, bal])

        debtors.sort(key=lambda x: -x[1])
        creditors.sort(key=lambda x: -x[1])

        transfers: list[GlobalOptimizedTransfer] = []
        i = 0
        j = 0
        while i < len(debtors) and j < len(creditors):
            deb_uid, deb_amt = debtors[i]
            cred_uid, cred_amt = creditors[j]
            settle = round(min(deb_amt, cred_amt), 2)

            if settle > 0.01:
                transfers.append(
                    GlobalOptimizedTransfer(
                        from_user_id=deb_uid,
                        to_user_id=cred_uid,
                        amount=settle,
                        currency=curr,
                    )
                )

            debtors[i][1] = round(deb_amt - settle, 2)
            creditors[j][1] = round(cred_amt - settle, 2)

            if debtors[i][1] <= 0.01:
                i += 1
            if creditors[j][1] <= 0.01:
                j += 1

        optimized_by_currency[curr] = transfers

    # Flatten user-specific transfers
    all_optimized: list[GlobalOptimizedTransfer] = []
    for cur_transfers in optimized_by_currency.values():
        all_optimized.extend(cur_transfers)

    user_relevant_transfers = [
        t for t in all_optimized if t.from_user_id == user_id or t.to_user_id == user_id
    ]

    saved_count = max(0, total_direct_transfers - len(all_optimized))

    return {
        "user_id": user_id,
        "optimized_transfers": user_relevant_transfers,
        "all_optimized_transfers": all_optimized,
        "baseline_transfer_count": total_direct_transfers,
        "optimized_transfer_count": len(all_optimized),
        "transfers_saved": saved_count,
    }
