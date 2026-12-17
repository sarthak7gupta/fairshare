import re

PASSWORD_MIN_LENGTH = 8
PASSWORD_REQUIREMENTS_HINT = (
    "At least 8 characters with an uppercase letter, a number, and a special character"
)


def validate_password_strength(password: str) -> str:
    if len(password) < PASSWORD_MIN_LENGTH:
        raise ValueError(PASSWORD_REQUIREMENTS_HINT)
    if not re.search(r"[A-Z]", password):
        raise ValueError(PASSWORD_REQUIREMENTS_HINT)
    if not re.search(r"[0-9]", password):
        raise ValueError(PASSWORD_REQUIREMENTS_HINT)
    if not re.search(r"[^A-Za-z0-9]", password):
        raise ValueError(PASSWORD_REQUIREMENTS_HINT)
    return password
