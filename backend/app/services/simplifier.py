from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List

@dataclass
class DebtTransfer:
    from_user_id: str
    to_user_id: str
    amount: float

def round_cents(val: float | Decimal) -> Decimal:
    return Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

def simplify_debts(net_balances: Dict[str, float]) -> List[DebtTransfer]:
    """
    Min-Cash-Flow graph reduction algorithm.
    Takes a dict mapping user_id -> net_balance.
    Positive net_balance means the user is owed money (creditor).
    Negative net_balance means the user owes money (debtor).
    Returns minimal list of DebtTransfer.
    """
    # Convert to cents integer to eliminate floating point issues
    balances: Dict[str, int] = {}
    for user_id, amount in net_balances.items():
        cents = int(round_cents(amount) * 100)
        if cents != 0:
            balances[user_id] = cents

    # Check sum of balances equals 0
    total_cents = sum(balances.values())
    if total_cents != 0:
        # Minor discrepancy due to input rounding: adjust largest magnitude
        largest_key = max(balances.keys(), key=lambda k: abs(balances[k]))
        balances[largest_key] -= total_cents

    debtors: List[List[str | int]] = []  # [user_id, amount_owed] (amount_owed > 0)
    creditors: List[List[str | int]] = []  # [user_id, amount_to_receive] (amount > 0)

    for user_id, b in balances.items():
        if b < 0:
            debtors.append([user_id, -b])
        elif b > 0:
            creditors.append([user_id, b])

    results: List[DebtTransfer] = []

    # Greedy matching of debtors and creditors
    while debtors and creditors:
        # Sort so we match largest debtor with largest creditor
        debtors.sort(key=lambda x: x[1], reverse=True)
        creditors.sort(key=lambda x: x[1], reverse=True)

        debtor = debtors[0]
        creditor = creditors[0]

        settled_cents = min(debtor[1], creditor[1])
        if settled_cents > 0:
            results.append(
                DebtTransfer(
                    from_user_id=str(debtor[0]),
                    to_user_id=str(creditor[0]),
                    amount=float(Decimal(settled_cents) / Decimal(100)),
                )
            )

        debtor[1] -= settled_cents
        creditor[1] -= settled_cents

        if debtor[1] == 0:
            debtors.pop(0)
        if creditor[1] == 0:
            creditors.pop(0)

    return results
