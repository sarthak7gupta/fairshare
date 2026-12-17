from typing import Any, Dict, List, Optional
from app.models import ActivityLog

def generate_expense_diff(
    actor_name: str,
    old_state: Dict[str, Any],
    new_state: Dict[str, Any],
) -> str:
    """
    Generates human-readable summary of differences between old and new state.
    """
    changes: List[str] = []

    if old_state.get("description") != new_state.get("description"):
        changes.append(
            f"renamed '{old_state.get('description')}' to '{new_state.get('description')}'"
        )

    old_amount = old_state.get("amount")
    new_amount = new_state.get("amount")
    currency = new_state.get("currency", "USD")
    if old_amount is not None and new_amount is not None and old_amount != new_amount:
        changes.append(
            f"changed amount from {currency} {old_amount:.2f} to {currency} {new_amount:.2f}"
        )

    if old_state.get("payer_name") != new_state.get("payer_name"):
        changes.append(
            f"changed payer from {old_state.get('payer_name')} to {new_state.get('payer_name')}"
        )

    if old_state.get("split_type") != new_state.get("split_type"):
        changes.append(
            f"changed split mode from {old_state.get('split_type')} to {new_state.get('split_type')}"
        )

    if not changes:
        return f"{actor_name} updated expense details"

    return f"{actor_name} " + ", ".join(changes)

def create_activity_record(
    actor_id: str,
    action: str,
    summary: str,
    affected_user_ids: List[str],
    group_id: Optional[str] = None,
    expense_id: Optional[str] = None,
    settlement_id: Optional[str] = None,
    previous_state: Optional[Dict[str, Any]] = None,
    new_state: Optional[Dict[str, Any]] = None,
) -> ActivityLog:
    return ActivityLog(
        actor_id=actor_id,
        action=action,
        summary=summary,
        affected_user_ids=affected_user_ids,
        group_id=group_id,
        expense_id=expense_id,
        settlement_id=settlement_id,
        previous_state=previous_state,
        new_state=new_state,
    )
