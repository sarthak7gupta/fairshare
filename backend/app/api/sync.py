from datetime import datetime, timezone
from typing import Annotated, Any, List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.time import to_utc
from app.db.session import get_db
from app.models import (
    ActivityLog,
    Expense,
    ExpensePayer,
    ExpenseSplit,
    GroupMember,
    Settlement,
    SyncOperation,
    User,
    utc_now,
)
from app.services.split_calculator import ParticipantCandidate, calculate_splits

router = APIRouter(prefix="/sync", tags=["sync"])


class SyncMutationItem(BaseModel):
    client_operation_id: str
    entity_type: str  # "expense" | "settlement"
    operation: str  # "CREATE" | "UPDATE" | "DELETE"
    entity_id: str
    lamport_ts: int = 1
    timestamp: datetime
    payload: dict[str, Any]


class SyncBatchRequest(BaseModel):
    mutations: List[SyncMutationItem]


class SyncMutationResult(BaseModel):
    client_operation_id: str
    entity_id: str
    status: str  # "APPLIED", "ALREADY_APPLIED", "CONFLICT_OVERRIDDEN", "ERROR"
    message: str | None = None


class SyncBatchResponse(BaseModel):
    results: List[SyncMutationResult]
    server_time: datetime


@router.post("/crdt", response_model=SyncBatchResponse)
async def process_crdt_sync_batch(
    req: SyncBatchRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    results: List[SyncMutationResult] = []

    # Process sequentially in transaction
    for mut in req.mutations:
        op_id = mut.client_operation_id
        # Idempotency check
        existing_op = await db.execute(
            select(SyncOperation).where(SyncOperation.client_operation_id == op_id)
        )
        if existing_op.scalar_one_or_none():
            results.append(
                SyncMutationResult(
                    client_operation_id=op_id,
                    entity_id=mut.entity_id,
                    status="ALREADY_APPLIED",
                    message="Operation already synced previously.",
                )
            )
            continue

        mut_ts = to_utc(mut.timestamp)
        status = "APPLIED"
        err_msg = None

        try:
            if mut.entity_type == "expense":
                exp = await db.get(Expense, mut.entity_id)

                if mut.operation == "CREATE":
                    if exp:
                        status = "ALREADY_APPLIED"
                    else:
                        payload = mut.payload
                        p_date = to_utc(payload.get("date")) if payload.get("date") else mut_ts
                        new_exp = Expense(
                            id=mut.entity_id,
                            group_id=payload.get("group_id"),
                            payer_id=payload.get("payer_id") or current_user.id,
                            payer_type=payload.get("payer_type") or "SINGLE",
                            payer_data=payload.get("payer_data"),
                            description=payload.get("description", "Untitled Expense"),
                            amount=float(payload.get("amount", 0.0)),
                            currency=payload.get("currency", "INR"),
                            split_type=payload.get("split_type", "EQUAL"),
                            split_data=payload.get("split_data"),
                            date=p_date,
                            notes=payload.get("notes"),
                            created_at=mut_ts,
                            updated_at=mut_ts,
                        )
                        db.add(new_exp)
                        await db.flush()

                        # Add splits
                        splits = payload.get("splits") or []
                        if splits:
                            for s in splits:
                                db.add(
                                    ExpenseSplit(
                                        expense_id=new_exp.id,
                                        user_id=s.get("user_id"),
                                        amount=float(s.get("amount", 0.0)),
                                    )
                                )
                        else:
                            part_ids = payload.get("participant_ids") or [new_exp.payer_id]
                            candidates = [ParticipantCandidate(user_id=u) for u in part_ids]
                            calc = calculate_splits(
                                total_amount=new_exp.amount,
                                split_type=new_exp.split_type,
                                participants=candidates,
                                split_data=new_exp.split_data,
                            )
                            for uid, amt in calc.splits.items():
                                db.add(ExpenseSplit(expense_id=new_exp.id, user_id=uid, amount=amt))

                elif mut.operation == "UPDATE":
                    if not exp:
                        status = "ERROR"
                        err_msg = "Expense not found"
                    else:
                        # Conflict check via Last-Write-Wins (LWW)
                        exp_updated_at = exp.updated_at if exp.updated_at.tzinfo else exp.updated_at.replace(tzinfo=timezone.utc)
                        if mut_ts < exp_updated_at:
                            status = "CONFLICT_OVERRIDDEN"
                            err_msg = "Server has newer edit, local mutation superseded."
                        else:
                            p = mut.payload
                            if "description" in p:
                                exp.description = p["description"]
                            if "amount" in p:
                                exp.amount = float(p["amount"])
                            if "currency" in p:
                                exp.currency = p["currency"]
                            if "notes" in p:
                                exp.notes = p["notes"]
                            exp.updated_at = mut_ts

                elif mut.operation == "DELETE":
                    if exp:
                        exp.is_deleted = True
                        exp.updated_at = mut_ts
                    else:
                        status = "ALREADY_APPLIED"

            elif mut.entity_type == "settlement":
                st = await db.get(Settlement, mut.entity_id)
                if mut.operation == "CREATE":
                    if st:
                        status = "ALREADY_APPLIED"
                    else:
                        p = mut.payload
                        st_date = to_utc(p.get("date")) if p.get("date") else mut_ts
                        new_st = Settlement(
                            id=mut.entity_id,
                            group_id=p.get("group_id"),
                            payer_id=p.get("payer_id") or current_user.id,
                            receiver_id=p.get("receiver_id"),
                            amount=float(p.get("amount", 0.0)),
                            currency=p.get("currency", "INR"),
                            date=st_date,
                            status=p.get("status", "confirmed"),
                            notes=p.get("notes"),
                            created_at=mut_ts,
                        )
                        db.add(new_st)

            # Record sync operation for idempotency
            op = SyncOperation(
                client_operation_id=op_id,
                user_id=current_user.id,
                entity_type=mut.entity_type,
                operation=mut.operation,
                entity_id=mut.entity_id,
                status=status,
                applied_at=utc_now(),
            )
            db.add(op)
            await db.commit()

            results.append(
                SyncMutationResult(
                    client_operation_id=op_id,
                    entity_id=mut.entity_id,
                    status=status,
                    message=err_msg,
                )
            )

        except Exception as e:
            await db.rollback()
            results.append(
                SyncMutationResult(
                    client_operation_id=op_id,
                    entity_id=mut.entity_id,
                    status="ERROR",
                    message=str(e),
                )
            )

    return SyncBatchResponse(
        results=results,
        server_time=utc_now(),
    )
