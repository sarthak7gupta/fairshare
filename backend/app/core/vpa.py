import re

_VPA_RE = re.compile(r"^[a-z0-9._-]{2,256}@[a-z0-9._-]{2,64}$")


def normalize_vpa(vpa: str | None) -> str | None:
    if vpa is None:
        return None
    v = vpa.strip().lower()
    if not v:
        return None
    if not _VPA_RE.match(v):
        raise ValueError("UPI ID should look like name@bank (letters, numbers, dot, hyphen)")
    return v
