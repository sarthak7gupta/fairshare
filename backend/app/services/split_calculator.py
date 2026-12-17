from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional

@dataclass
class ParticipantCandidate:
    user_id: str
    odd_cents_count: int = 0
    joined_at: Optional[datetime] = None

@dataclass
class SplitCalculationResult:
    splits: Dict[str, float]  # user_id -> amount
    incremented_user_ids: List[str]  # users who received +1 cent in equal split

def to_cents(amount: float | Decimal) -> int:
    return int(Decimal(str(amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) * 100)

def from_cents(cents: int) -> float:
    return float(Decimal(cents) / Decimal(100))

def calculate_splits(
    total_amount: float,
    split_type: str,
    participants: List[ParticipantCandidate],
    split_data: Optional[dict] = None,
) -> SplitCalculationResult:
    """
    Computes split amounts for all participants based on split_type.
    split_type: EQUAL, EXACT, SHARES, PERCENTAGE, ADJUSTMENT
    """
    n = len(participants)
    if n == 0:
        raise ValueError("At least one participant is required")

    total_cents = to_cents(total_amount)
    if total_cents <= 0:
        raise ValueError("Total amount must be greater than zero")

    user_ids = [p.user_id for p in participants]
    split_data = split_data or {}

    if split_type == "EQUAL":
        base_cents = total_cents // n
        remainder = total_cents % n

        # Sort candidates by odd_cents_count ASC, then joined_at ASC
        sorted_candidates = sorted(
            participants,
            key=lambda p: (p.odd_cents_count, p.joined_at or datetime.min),
        )

        splits: Dict[str, int] = {p.user_id: base_cents for p in participants}
        incremented: List[str] = []

        for i in range(remainder):
            candidate = sorted_candidates[i]
            splits[candidate.user_id] += 1
            incremented.append(candidate.user_id)

        return SplitCalculationResult(
            splits={uid: from_cents(cents) for uid, cents in splits.items()},
            incremented_user_ids=incremented,
        )

    elif split_type == "EXACT":
        exact_amounts = split_data.get("exact", {})
        splits_cents: Dict[str, int] = {}
        sum_cents = 0

        for uid in user_ids:
            if uid not in exact_amounts:
                raise ValueError(f"Missing exact amount for user {uid}")
            c = to_cents(exact_amounts[uid])
            splits_cents[uid] = c
            sum_cents += c

        if sum_cents != total_cents:
            diff = (total_cents - sum_cents) / 100
            raise ValueError(
                f"Sum of exact amounts (${sum_cents/100:.2f}) does not match total (${total_cents/100:.2f}), diff: ${diff:.2f}"
            )

        return SplitCalculationResult(
            splits={uid: from_cents(cents) for uid, cents in splits_cents.items()},
            incremented_user_ids=[],
        )

    elif split_type == "SHARES":
        shares = split_data.get("shares", {})
        total_shares = 0
        for uid in user_ids:
            s = shares.get(uid, 1)
            if s <= 0:
                raise ValueError(f"Share count for user {uid} must be positive")
            total_shares += s

        splits_cents = {}
        remainders = []
        allocated_cents = 0

        for uid in user_ids:
            s = shares.get(uid, 1)
            raw = (total_cents * s) / total_shares
            base = int(raw)
            rem = raw - base
            splits_cents[uid] = base
            allocated_cents += base
            remainders.append((rem, uid))

        diff = total_cents - allocated_cents
        # Give remaining cents to highest fractional remainders
        remainders.sort(key=lambda x: x[0], reverse=True)
        for i in range(diff):
            splits_cents[remainders[i][1]] += 1

        return SplitCalculationResult(
            splits={uid: from_cents(cents) for uid, cents in splits_cents.items()},
            incremented_user_ids=[],
        )

    elif split_type == "PERCENTAGE":
        percentages = split_data.get("percentages", {})
        total_pct = sum(Decimal(str(percentages.get(uid, 0))) for uid in user_ids)
        if abs(total_pct - Decimal("100")) > Decimal("0.01"):
            raise ValueError(f"Percentages must sum to 100%, current sum: {total_pct}%")

        splits_cents = {}
        remainders = []
        allocated_cents = 0

        for uid in user_ids:
            pct = Decimal(str(percentages.get(uid, 0)))
            raw = (Decimal(total_cents) * pct) / Decimal("100")
            base = int(raw)
            rem = float(raw - base)
            splits_cents[uid] = base
            allocated_cents += base
            remainders.append((rem, uid))

        diff = total_cents - allocated_cents
        remainders.sort(key=lambda x: x[0], reverse=True)
        for i in range(diff):
            splits_cents[remainders[i][1]] += 1

        return SplitCalculationResult(
            splits={uid: from_cents(cents) for uid, cents in splits_cents.items()},
            incremented_user_ids=[],
        )

    elif split_type == "ADJUSTMENT":
        # Adjustments: base equal split for remainder, plus specific +/- offsets
        adjustments = split_data.get("adjustments", {})
        total_adj_cents = sum(to_cents(adjustments.get(uid, 0)) for uid in user_ids)
        base_pool = total_cents - total_adj_cents
        if base_pool < 0:
            raise ValueError("Adjustments exceed total amount")

        base_cents = base_pool // n
        remainder = base_pool % n

        # Distribute base remainder using odd_cents_count
        sorted_candidates = sorted(
            participants,
            key=lambda p: (p.odd_cents_count, p.joined_at or datetime.min),
        )

        splits_cents = {}
        incremented = []
        for p in participants:
            adj = to_cents(adjustments.get(p.user_id, 0))
            splits_cents[p.user_id] = base_cents + adj

        for i in range(remainder):
            cand = sorted_candidates[i]
            splits_cents[cand.user_id] += 1
            incremented.append(cand.user_id)

        return SplitCalculationResult(
            splits={uid: from_cents(cents) for uid, cents in splits_cents.items()},
            incremented_user_ids=incremented,
        )

    else:
        raise ValueError(f"Unknown split type: {split_type}")
