import urllib.parse
from typing import Dict

# Common base exchange rates relative to USD for multi-currency conversion
EXCHANGE_RATES_TO_USD: Dict[str, float] = {
    "USD": 1.0,
    "EUR": 1.08,
    "GBP": 1.28,
    "INR": 0.012,
    "CAD": 0.73,
    "AUD": 0.65,
    "JPY": 0.0066,
    "SGD": 0.75,
}

def generate_upi_link(upi_id: str, name: str, amount: float, note: str = "Fairshare settlement") -> str:
    """
    Standard NPCI UPI deep-link format.
    """
    params = {
        "pa": upi_id,
        "pn": name,
        "am": f"{amount:.2f}",
        "cu": "INR",
        "tn": note,
    }
    return f"upi://pay?{urllib.parse.urlencode(params)}"

def convert_currency(amount: float, from_curr: str, to_curr: str) -> float:
    """
    Converts amount between currencies.
    """
    if from_curr == to_curr:
        return amount
    usd_amount = amount * EXCHANGE_RATES_TO_USD.get(from_curr, 1.0)
    to_rate = EXCHANGE_RATES_TO_USD.get(to_curr, 1.0)
    return usd_amount / to_rate
