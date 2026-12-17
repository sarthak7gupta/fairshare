from typing import Any
from urllib.parse import quote_plus

def clean_handle(handle: str | None, prefix: str = "") -> str | None:
    if not handle:
        return None
    val = handle.strip()
    if prefix and val.startswith(prefix):
        val = val[len(prefix):]
    return val.strip() or None


def build_upi_url(
    upi_id: str,
    name: str = "Fairshare User",
    amount: float | None = None,
    currency: str = "INR",
    note: str = "Fairshare Settlement",
) -> str:
    params = [
        f"pa={quote_plus(upi_id.strip())}",
        f"pn={quote_plus(name.strip())}",
        f"tn={quote_plus(note.strip())}",
        f"cu={quote_plus(currency.strip().upper())}",
    ]
    if amount is not None and amount > 0:
        params.append(f"am={amount:.2f}")
    return f"upi://pay?{'&'.join(params)}"


def build_venmo_url(handle: str, amount: float | None = None, note: str = "Fairshare settlement") -> dict[str, str]:
    clean = clean_handle(handle, prefix="@")
    if not clean:
        return {}
    amt_str = f"&amount={amount:.2f}" if amount and amount > 0 else ""
    note_str = f"&note={quote_plus(note)}" if note else ""
    return {
        "app_url": f"venmo://paycharge?txn=pay&recipients={clean}{amt_str}{note_str}",
        "web_url": f"https://venmo.com/{clean}",
    }


def build_cashapp_url(cashtag: str, amount: float | None = None) -> dict[str, str]:
    clean = clean_handle(cashtag, prefix="$")
    if not clean:
        return {}
    amt_str = f"/{amount:.2f}" if amount and amount > 0 else ""
    url = f"https://cash.app/${clean}{amt_str}"
    return {
        "app_url": url,
        "web_url": url,
    }


def build_paypal_url(paypal_me: str, amount: float | None = None, currency: str = "USD") -> dict[str, str]:
    clean = clean_handle(paypal_me)
    if not clean:
        return {}
    if clean.startswith("https://paypal.me/"):
        clean = clean.replace("https://paypal.me/", "")
    elif clean.startswith("paypal.me/"):
        clean = clean.replace("paypal.me/", "")
    clean = clean.strip("/")
    amt_str = f"/{amount:.2f}{currency.upper()}" if amount and amount > 0 else ""
    url = f"https://paypal.me/{clean}{amt_str}"
    return {
        "app_url": url,
        "web_url": url,
    }


def build_revolut_url(tag: str, amount: float | None = None) -> dict[str, str]:
    clean = clean_handle(tag, prefix="@")
    if not clean:
        return {}
    if clean.startswith("https://revolut.me/"):
        clean = clean.replace("https://revolut.me/", "")
    elif clean.startswith("revolut.me/"):
        clean = clean.replace("revolut.me/", "")
    clean = clean.strip("/")
    amt_str = f"/{amount:.2f}" if amount and amount > 0 else ""
    url = f"https://revolut.me/{clean}{amt_str}"
    return {
        "app_url": url,
        "web_url": url,
    }


def get_user_payment_methods(user: Any, amount: float | None = None, currency: str = "INR", note: str = "Fairshare settlement") -> dict[str, Any]:
    methods: dict[str, Any] = {}

    upi_id = getattr(user, "upi_id", None)
    name = getattr(user, "name", "Friend")
    if upi_id:
        methods["upi"] = {
            "id": upi_id,
            "deep_link": build_upi_url(upi_id, name, amount, currency, note),
        }

    venmo = getattr(user, "venmo_handle", None)
    if venmo:
        links = build_venmo_url(venmo, amount, note)
        if links:
            methods["venmo"] = {
                "handle": venmo,
                **links,
            }

    cashapp = getattr(user, "cashapp_tag", None)
    if cashapp:
        links = build_cashapp_url(cashapp, amount)
        if links:
            methods["cashapp"] = {
                "tag": cashapp,
                **links,
            }

    paypal = getattr(user, "paypal_me", None)
    if paypal:
        links = build_paypal_url(paypal, amount, currency)
        if links:
            methods["paypal"] = {
                "handle": paypal,
                **links,
            }

    revolut = getattr(user, "revolut_tag", None)
    if revolut:
        links = build_revolut_url(revolut, amount)
        if links:
            methods["revolut"] = {
                "tag": revolut,
                **links,
            }

    return methods


def build_settlement_reminder_text(
    debtor_name: str,
    payee_name: str,
    amount: float,
    currency: str = "INR",
    group_name: str | None = None,
    pay_url: str | None = None,
    upi_uri: str | None = None,
) -> str:
    group_part = f" for '{group_name}'" if group_name else ""
    lines = [
        f"Hi {debtor_name}! Friendly reminder to settle up {currency} {amount:.2f}{group_part} with {payee_name}.",
    ]
    if pay_url:
        lines.append(f"\n👉 Pay instantly via UPI, Venmo, Cash App or PayPal here:\n{pay_url}")
    elif upi_uri:
        lines.append(f"\n👉 Direct UPI link: {upi_uri}")
    lines.append("\nTracked on Fairshare ⚡")
    return "\n".join(lines)
