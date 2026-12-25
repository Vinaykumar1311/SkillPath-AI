from __future__ import annotations

import pytest

from app.services.retry import backoff_delay, call_with_retry, is_transient_error


class TransientError(RuntimeError):
    status_code = 503


class AuthError(RuntimeError):
    status_code = 401


def test_is_transient_error_classification():
    assert is_transient_error(TransientError("503 UNAVAILABLE"))
    assert not is_transient_error(AuthError("401 API_KEY_INVALID"))
    assert not is_transient_error(ValueError("bad request"))


def test_call_with_retry_retries_transient_and_succeeds():
    attempts = {"count": 0}
    delays: list[float] = []

    def flaky():
        attempts["count"] += 1
        if attempts["count"] < 3:
            raise TransientError("503 high demand")
        return "ok"

    assert call_with_retry(flaky, max_attempts=3, sleep=delays.append) == "ok"
    assert attempts["count"] == 3
    assert len(delays) == 2
    assert all(0 <= delay <= 4.0 for delay in delays)


def test_call_with_retry_does_not_retry_permanent_error():
    attempts = {"count": 0}

    def invalid_key():
        attempts["count"] += 1
        raise AuthError("401 API_KEY_INVALID")

    with pytest.raises(AuthError):
        call_with_retry(invalid_key, max_attempts=3, sleep=lambda _: None)
    assert attempts["count"] == 1


def test_backoff_is_bounded_with_jitter():
    delays = [backoff_delay(attempt) for attempt in range(10)]
    assert all(0.0 <= delay <= 4.0 for delay in delays)
    assert len(set(delays)) > 1
