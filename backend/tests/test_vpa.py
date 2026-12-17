import pytest

from app.core.vpa import normalize_vpa


def test_normalize_vpa_ok():
    assert normalize_vpa("Alice@OkIcici") == "alice@okicici"


def test_normalize_vpa_empty():
    assert normalize_vpa("") is None
    assert normalize_vpa(None) is None


def test_normalize_vpa_bad():
    with pytest.raises(ValueError):
        normalize_vpa("not-a-vpa")
