"""Service credits card (services/service_credits.py): each outside service reports its balance where
its API allows, says so where it doesn't, and no row ever carries a key. Runs without the server's
dependencies (httpx is stubbed when it isn't installed)."""

import asyncio
import json
import os
import sys
import types

backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

try:  # pragma: no cover - depends on the environment
    import httpx  # noqa: F401
except ImportError:  # a small stand-in with just what the module touches
    httpx = types.ModuleType("httpx")

    class HTTPStatusError(Exception):
        def __init__(self, message, request=None, response=None):
            super().__init__(message)
            self.response = response

    class TimeoutException(Exception):
        pass

    class AsyncClient:  # never used by these tests: a fake client is always passed in
        def __init__(self, *a, **k):
            raise RuntimeError("tests pass their own client")

    httpx.HTTPStatusError = HTTPStatusError
    httpx.TimeoutException = TimeoutException
    httpx.AsyncClient = AsyncClient
    sys.modules["httpx"] = httpx

from services import service_credits as sc  # noqa: E402


class FakeResponse:
    def __init__(self, status, body):
        self.status_code = status
        self._body = body

    def json(self):
        return self._body

    def raise_for_status(self):
        if self.status_code >= 400:
            raise httpx.HTTPStatusError(f"HTTP {self.status_code}", request=None, response=self)


class FakeClient:
    """Answers by URL prefix; records every call so tests can check what was sent."""

    def __init__(self, routes):
        self.routes = routes
        self.calls = []

    async def get(self, url, headers=None):
        self.calls.append((url, headers or {}))
        for prefix, answer in self.routes.items():
            if url.startswith(prefix):
                if isinstance(answer, Exception):
                    raise answer
                return FakeResponse(*answer)
        return FakeResponse(404, {})


class FakeQuota:
    YOUTUBE_SEARCH_DAILY_CAP = 100
    YOUTUBE_UPLOAD_DAILY_CAP = 100

    def __init__(self, searches=0, uploads=0):
        self.s, self.u = searches, uploads

    async def searches_used(self, db):
        return self.s

    async def uploads_used(self, db):
        return self.u


def run(env, routes=None, quota=None):
    client = FakeClient(routes or {})
    payload = asyncio.run(sc.collect(None, youtube_quota=quota, env=env, client=client))
    return {row["id"]: row for row in payload["services"]}, payload, client


SECRETS = {
    "DEEPSEEK_API_KEY": "sk-deep-SECRET1",
    "GROK_API_KEY": "xai-SECRET2",
    "OPENAI_API_KEY": "sk-open-SECRET3",
    "SENDGRID_API_KEY": "SG.SECRET4",
    "TEXTBELT_API_KEY": "tb-SECRET5",
    "XAI_MANAGEMENT_KEY": "mgmt-SECRET6",
}


def test_nothing_configured_shows_only_youtube():
    rows, payload, client = run({}, quota=FakeQuota(10, 2))
    assert set(rows) == {"youtube_search", "youtube_upload"}
    assert client.calls == []
    assert rows["youtube_search"]["remaining"] == "90 of 100 searches"
    assert rows["youtube_upload"]["remaining"] == "98 of 100 uploads"
    assert rows["youtube_search"]["status"] == "ok"


def test_youtube_low_and_empty():
    rows, _, _ = run({}, quota=FakeQuota(85, 100))
    assert rows["youtube_search"]["status"] == "low"
    assert rows["youtube_upload"]["status"] == "empty"


def test_deepseek_balance_read_and_low():
    env = {"DEEPSEEK_API_KEY": "k"}
    body = {"is_available": True, "balance_infos": [{"currency": "USD", "total_balance": "4.20", "granted_balance": "0.00", "topped_up_balance": "4.20"}]}
    rows, _, client = run(env, {"https://api.deepseek.com/user/balance": (200, body)})
    assert rows["deepseek"]["remaining"] == "$4.20"
    assert rows["deepseek"]["status"] == "ok"
    assert client.calls[0][1]["Authorization"] == "Bearer k"

    body["balance_infos"][0]["total_balance"] = "1.10"
    rows, _, _ = run(env, {"https://api.deepseek.com/user/balance": (200, body)})
    assert rows["deepseek"]["status"] == "low"

    body = {"is_available": False, "balance_infos": [{"currency": "USD", "total_balance": "0.00"}]}
    rows, _, _ = run(env, {"https://api.deepseek.com/user/balance": (200, body)})
    assert rows["deepseek"]["status"] == "empty"


def test_grok_without_management_key_is_unreadable_but_shows_blocked():
    env = {"GROK_API_KEY": "k"}
    rows, _, _ = run(env, {"https://api.x.ai/v1/api-key": (200, {"team_id": "t1", "team_blocked": False})})
    assert rows["grok"]["status"] == "unreadable"
    assert "XAI_MANAGEMENT_KEY" in rows["grok"]["detail"]

    rows, _, _ = run(env, {"https://api.x.ai/v1/api-key": (200, {"team_id": "t1", "team_blocked": True})})
    assert rows["grok"]["status"] == "empty"


def test_grok_with_management_key_reads_prepaid_credit():
    env = {"GROK_API_KEY": "k", "XAI_MANAGEMENT_KEY": "m"}
    routes = {
        "https://api.x.ai/v1/api-key": (200, {"team_id": "team-9"}),
        "https://management-api.x.ai/v1/billing/teams/team-9/prepaid/balance": (200, {"total": {"val": "-1250"}}),
    }
    rows, _, client = run(env, routes)
    assert rows["grok"]["remaining"] == "$12.50"
    assert rows["grok"]["status"] == "ok"
    mgmt_call = [c for c in client.calls if "management-api" in c[0]][0]
    assert mgmt_call[1]["Authorization"] == "Bearer m"


def test_sendgrid_and_textbelt():
    env = {"SENDGRID_API_KEY": "s", "TEXTBELT_API_KEY": "t"}
    routes = {
        "https://api.sendgrid.com/v3/user/credits": (200, {"remain": 30, "total": 100, "next_reset": "2027-01-01"}),
        "https://textbelt.com/quota/": (200, {"success": True, "quotaRemaining": 98}),
    }
    rows, _, _ = run(env, routes)
    assert rows["sendgrid"]["remaining"] == "30 of 100 emails"
    assert rows["sendgrid"]["status"] == "low"
    assert rows["textbelt"]["remaining"] == "98 texts"
    assert rows["textbelt"]["status"] == "ok"


def test_openai_and_gmail_point_to_billing():
    rows, _, _ = run({"OPENAI_API_KEY": "k", "SMTP_HOST": "smtp.gmail.com"})
    assert rows["openai"]["status"] == "unreadable"
    assert rows["openai"]["billing_url"].startswith("https://platform.openai.com/")
    assert rows["gmail"]["remaining"] == "Free"


def test_errors_carry_status_only_and_no_row_leaks_a_key():
    routes = {
        "https://api.deepseek.com/user/balance": (401, {"error": "bad key sk-deep-SECRET1"}),
        "https://api.x.ai/v1/api-key": (200, {"team_id": "t"}),
        "https://management-api.x.ai/": httpx.TimeoutException("timed out for mgmt-SECRET6"),
        "https://api.sendgrid.com/": (403, {"errors": [{"message": "SG.SECRET4 lacks scope"}]}),
        "https://textbelt.com/quota/": (200, {"success": True, "quotaRemaining": 5}),
    }
    rows, payload, _ = run(dict(SECRETS, SMTP_HOST="smtp.gmail.com"), routes, FakeQuota())
    assert rows["deepseek"]["status"] == "error" and "401" in rows["deepseek"]["detail"]
    assert rows["grok"]["status"] == "error" and "timed out" in rows["grok"]["detail"]
    assert rows["sendgrid"]["status"] == "error" and "403" in rows["sendgrid"]["detail"]
    assert rows["textbelt"]["status"] == "low"
    text = json.dumps(payload)
    for secret in SECRETS.values():
        assert secret not in text
    assert "SECRET" not in text


def test_rows_come_in_a_steady_order():
    env = dict(SECRETS, SMTP_HOST="smtp.gmail.com")
    routes = {
        "https://api.deepseek.com/": (200, {"balance_infos": [{"currency": "USD", "total_balance": "9"}]}),
        "https://api.x.ai/": (200, {}),
        "https://management-api.x.ai/": (200, {"total": {"val": "-500"}}),
        "https://api.sendgrid.com/": (200, {"remain": 100, "total": 100}),
        "https://textbelt.com/": (200, {"quotaRemaining": 50}),
    }
    _, payload, _ = run(env, routes, FakeQuota())
    assert [r["id"] for r in payload["services"]] == [
        "deepseek", "grok", "openai", "youtube_search", "youtube_upload", "sendgrid", "textbelt", "gmail",
    ]
