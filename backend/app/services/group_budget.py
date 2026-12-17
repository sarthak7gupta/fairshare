from datetime import datetime, timezone
import math
from typing import Any
from app.models import Expense, Group, utc_now


def calculate_group_budget_status(group: Group, expenses: list[Expense]) -> dict[str, Any]:
    active_expenses = [e for e in expenses if not getattr(e, "is_deleted", False)]
    total_spent = round(sum(e.amount for e in active_expenses), 2)
    budget = group.budget_amount

    if budget is None or budget <= 0:
        return {
            "group_id": group.id,
            "currency": group.currency,
            "budget_amount": None,
            "total_spent": total_spent,
            "remaining_budget": None,
            "percentage_used": None,
            "trip_start_date": group.trip_start_date,
            "trip_end_date": group.trip_end_date,
            "total_days": None,
            "days_elapsed": None,
            "days_remaining": None,
            "expected_daily_budget": None,
            "actual_daily_spend": None,
            "projected_total_spend": None,
            "status": "NO_BUDGET",
            "alert_message": None,
        }

    remaining = round(budget - total_spent, 2)
    percentage = round((total_spent / budget) * 100, 1)

    start = group.trip_start_date
    end = group.trip_end_date
    now = utc_now()

    total_days = None
    days_elapsed = None
    days_remaining = None
    expected_daily = None
    actual_daily = None
    projected_total = None
    status = "ON_TRACK"
    alert = None

    if start and end:
        # Trip dates available
        start_d = start.date() if isinstance(start, datetime) else start
        end_d = end.date() if isinstance(end, datetime) else end
        now_d = now.date()

        total_days = max(1, (end_d - start_d).days + 1)
        if now_d < start_d:
            days_elapsed = 0
            days_remaining = total_days
        elif now_d > end_d:
            days_elapsed = total_days
            days_remaining = 0
        else:
            days_elapsed = max(1, (now_d - start_d).days + 1)
            days_remaining = max(0, total_days - days_elapsed)

        expected_daily = round(budget / total_days, 2)
        elapsed_for_calc = max(1, days_elapsed)
        actual_daily = round(total_spent / elapsed_for_calc, 2)
        projected_total = round(actual_daily * total_days, 2)

        if total_spent > budget:
            status = "OVER_BUDGET"
            alert = f"Budget exceeded! Spent {group.currency} {total_spent:.2f} of {group.currency} {budget:.2f}."
        elif days_elapsed / total_days < 0.5 and percentage >= 70:
            status = "CRITICAL"
            alert = f"Critical pace: {percentage:.0f}% of budget used by Day {days_elapsed} of {total_days}!"
        elif actual_daily > expected_daily * 1.25 and percentage >= 50:
            status = "PACING_FAST"
            alert = f"Spending fast: daily pace ({group.currency} {actual_daily:.2f}) exceeds target ({group.currency} {expected_daily:.2f})."
        else:
            status = "ON_TRACK"
            alert = f"On track: {percentage:.0f}% spent, {days_remaining} days remaining."
    else:
        # No trip dates, just simple budget
        if total_spent > budget:
            status = "OVER_BUDGET"
            alert = f"Budget exceeded! Spent {group.currency} {total_spent:.2f} of {group.currency} {budget:.2f}."
        elif percentage >= 85:
            status = "PACING_FAST"
            alert = f"Approaching limit: {percentage:.0f}% of {group.currency} {budget:.2f} budget spent."
        else:
            status = "ON_TRACK"
            alert = f"On track: {percentage:.0f}% of {group.currency} {budget:.2f} budget spent."

    return {
        "group_id": group.id,
        "currency": group.currency,
        "budget_amount": budget,
        "total_spent": total_spent,
        "remaining_budget": remaining,
        "percentage_used": percentage,
        "trip_start_date": group.trip_start_date,
        "trip_end_date": group.trip_end_date,
        "total_days": total_days,
        "days_elapsed": days_elapsed,
        "days_remaining": days_remaining,
        "expected_daily_budget": expected_daily,
        "actual_daily_spend": actual_daily,
        "projected_total_spend": projected_total,
        "status": status,
        "alert_message": alert,
    }
