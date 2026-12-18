"""Credits and quota left on the outside services SendMyBeat pays for or draws a daily allowance from.

Shown to admins on the Ops and costs page, so the owner can top a service up before it runs out.

Each service gets one row. Where the service's API reports a balance, the row carries it. Where it
doesn't (OpenAI, Gmail SMTP), the row says so and links to the billing page. YouTube gives no way to
read the remaining Data API quota, so its row uses SendMyBeat's own daily counts.

Nothing here ever returns a key, a key fragment or a raw response body: an error row carries only
the HTTP status, because some APIs echo the request back.
"""

from __future__ import annotations

import asyncio
import logging
import os
import time
from datetime import datetime, timezone
from typing import Any, Mapping

import httpx

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT_SECONDS = 8.0
CACHE_TTL_SECONDS = int(os.environ.get("SERVICE_CREDITS_CACHE_TTL_SECONDS", "300"))

# Below these a row turns "low", so the card shows it in warning colours.
LOW_USD = float(os.environ.get("SERVICE_CREDITS_LOW_USD", "2"))
LOW_EMAILS = int(os.environ.get("SERVICE_CREDITS_LOW_EMAILS", "50"))
LOW_TEXTS = int(os.environ.get("SERVICE_CREDITS_LOW_TEXTS", "20"))
LOW_QUOTA_SHARE = 0.8  # share of a daily allowance used before the row turns "low"

BILLING_URLS = {
    "deepseek": "https://platform.deepseek.com/top_up",
    "grok": "https://console.x.ai/",
    "openai": "https://platform.openai.com/settings/organization/billing/overview",
    "youtube": "https://console.cloud.google.com/apis/api/youtube.googleapis.com/quotas",
    "sendgrid": "https://app.sendgrid.com/settings/billing",
    "textbelt": "https://textbelt.com/purchase/",
    "gmail": "https://support.google.com/a/answer/166852",
}

_cache: dict[str, Any] = {"at": 0.0, "payload": None}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row(service_id: str, name: str, purpose: str, **fields: Any) -> dict:
    row = {
        "id": service_id,
        "name": name,
        "purpose": purpose,
        "status": "ok",  # ok | low | empty | error | unreadable | not_set_up
        "remaining": None,  # short text for the card, e.g. "$4.20" or "312 emails"
        "detail": None,  # one plain sentence under it
        "billing_url": BILLING_URLS.get(service_id),
        "checked_at": _now_iso(),
    }
    row.update(fields)
    return row


def _env(env: Mapping[str, str], *names: str) -> str:
    for name in names:
        value = (env.get(name) or "").strip()
        if value:
            return value
    return ""


def _http_error_row(row: dict, exc: Exception) -> dict:
    if isinstance(exc, httpx.HTTPStatusError):
        code = exc.response.status_code
        if code in (401, 403):
            row["detail"] = f"The service refused the balance check (HTTP {code}). The key may lack permission to read billing."
        else:
            row["detail"] = f"The balance check failed (HTTP {code})."
    elif isinstance(exc, httpx.TimeoutException):
        row["detail"] = "The balance check timed out."
    else:
        row["detail"] = "The balance check couldn't reach the service."
    row["status"] = "error"
    return row


def _money(value: float, currency: str = "USD") -> str:
    if currency == "USD":
        return f"${value:,.2f}"
    return f"{value:,.2f} {currency}"


# --- AI providers -------------------------------------------------------------------------------


async def deepseek_row(client: httpx.AsyncClient, env: Mapping[str, str]) -> dict | None:
    key = _env(env, "DEEPSEEK_API_KEY")
    if not key:
        return None
    row = _row("deepseek", "DeepSeek", "AI for tag runs")
    base = _env(env, "DEEPSEEK_BASE_URL") or "https://api.deepseek.com"
    try:
        response = await client.get(f"{base.rstrip('/')}/user/balance", headers={"Authorization": f"Bearer {key}"})
        response.raise_for_status()
        data = response.json() or {}
    except Exception as exc:
        logger.warning("DeepSeek balance check failed: %s", type(exc).__name__)
        return _http_error_row(row, exc)

    infos = [info for info in (data.get("balance_infos") or []) if isinstance(info, dict)]
    info = next((i for i in infos if i.get("currency") == "USD"), infos[0] if infos else None)
    if not info:
        row.update(status="error", detail="DeepSeek answered without a balance.")
        return row
    currency = str(info.get("currency") or "USD")
    try:
        total = float(info.get("total_balance") or 0)
        granted = float(info.get("granted_balance") or 0)
    except (TypeError, ValueError):
        row.update(status="error", detail="DeepSeek's balance couldn't be read.")
        return row
    row["remaining"] = _money(total, currency)
    row["amount"] = total
    row["currency"] = currency
    detail = "Prepaid balance."
    if granted > 0:
        detail = f"Prepaid balance, including {_money(granted, currency)} of free credit."
    row["detail"] = detail
    if data.get("is_available") is False or total <= 0:
        row.update(status="empty", detail="Out of credit. Tag runs fall back to the backup AI until you top up.")
    elif currency == "USD" and total < LOW_USD:
        row["status"] = "low"
    return row


async def grok_row(client: httpx.AsyncClient, env: Mapping[str, str]) -> dict | None:
    key = _env(env, "GROK_API_KEY", "XAI_API_KEY")
    if not key:
        return None
    row = _row("grok", "Grok (xAI)", "AI for descriptions, titles and backup tag runs")
    base = (_env(env, "GROK_BASE_URL") or "https://api.x.ai/v1").rstrip("/")

    # The regular key can read its own status (blocked keys usually mean no credit left) and team id.
    team_id = _env(env, "XAI_TEAM_ID")
    blocked = False
    try:
        response = await client.get(f"{base}/api-key", headers={"Authorization": f"Bearer {key}"})
        response.raise_for_status()
        info = response.json() or {}
        team_id = team_id or str(info.get("team_id") or "")
        blocked = bool(info.get("team_blocked") or info.get("api_key_blocked") or info.get("api_key_disabled"))
    except Exception as exc:
        logger.warning("xAI key check failed: %s", type(exc).__name__)

    management_key = _env(env, "XAI_MANAGEMENT_KEY")
    if management_key and team_id:
        try:
            response = await client.get(
                f"https://management-api.x.ai/v1/billing/teams/{team_id}/prepaid/balance",
                headers={"Authorization": f"Bearer {management_key}"},
            )
            response.raise_for_status()
            total_cents = float(((response.json() or {}).get("total") or {}).get("val") or 0)
        except Exception as exc:
            logger.warning("xAI balance check failed: %s", type(exc).__name__)
            return _http_error_row(row, exc)
        # xAI keeps prepaid credit as a negative ledger total: -1000 means $10.00 of credit left.
        left = max(0.0, -total_cents) / 100.0
        row["remaining"] = _money(left)
        row["amount"] = left
        row["currency"] = "USD"
        row["detail"] = "Prepaid credit."
        if blocked or left <= 0:
            row.update(status="empty", detail="Out of credit, or the key is blocked.")
        elif left < LOW_USD:
            row["status"] = "low"
        return row

    if blocked:
        row.update(status="empty", remaining="Blocked", detail="xAI has blocked this key, which usually means the credit ran out.")
        return row
    row.update(
        status="unreadable",
        remaining="Key working",
        detail="The regular key can't read the balance. Add XAI_MANAGEMENT_KEY on the server to show it here.",
    )
    return row


def openai_row(env: Mapping[str, str]) -> dict | None:
    if not _env(env, "OPENAI_API_KEY"):
        return None
    return _row(
        "openai",
        "OpenAI",
        "AI (backup and picture checks)",
        status="unreadable",
        detail="OpenAI doesn't let a regular key read the balance. Check it on the billing page.",
    )


# --- YouTube ------------------------------------------------------------------------------------


async def youtube_rows(db: Any, youtube_quota: Any) -> list[dict]:
    if youtube_quota is None:
        return []
    rows = []
    try:
        searches_used = await youtube_quota.searches_used(db)
        uploads_used = await youtube_quota.uploads_used(db)
    except Exception as exc:  # pragma: no cover - the helpers already swallow DB errors
        logger.warning("YouTube quota count failed: %s", exc)
        return [_row("youtube", "YouTube Data API", "Searches and uploads", status="error", detail="Today's counts couldn't be read.")]

    search_cap = int(getattr(youtube_quota, "YOUTUBE_SEARCH_DAILY_CAP", 0) or 0)
    upload_cap = int(getattr(youtube_quota, "YOUTUBE_UPLOAD_DAILY_CAP", 0) or 0)
    for label, used, cap, unit in (
        ("YouTube searches", searches_used, search_cap, "searches"),
        ("YouTube uploads", uploads_used, upload_cap, "uploads"),
    ):
        left = max(0, cap - used)
        row = _row(
            "youtube",
            label,
            "Daily allowance from Google, resets at midnight Pacific",
            remaining=f"{left:,} of {cap:,} {unit}",
            amount=left,
            detail=f"{used:,} used today, by SendMyBeat's own count. Google has no way to read the real number.",
        )
        if cap and left <= 0:
            row["status"] = "empty"
        elif cap and used >= cap * LOW_QUOTA_SHARE:
            row["status"] = "low"
        rows.append(row)
    rows[0]["id"] = "youtube_search"
    rows[1]["id"] = "youtube_upload"
    return rows


# --- Email and texts ----------------------------------------------------------------------------


async def sendgrid_row(client: httpx.AsyncClient, env: Mapping[str, str]) -> dict | None:
    key = _env(env, "SENDGRID_API_KEY")
    if not key:
        return None
    row = _row("sendgrid", "SendGrid", "Email")
    try:
        response = await client.get("https://api.sendgrid.com/v3/user/credits", headers={"Authorization": f"Bearer {key}"})
        response.raise_for_status()
        data = response.json() or {}
    except Exception as exc:
        logger.warning("SendGrid credit check failed: %s", type(exc).__name__)
        return _http_error_row(row, exc)
    remain = int(data.get("remain") or 0)
    total = int(data.get("total") or 0)
    row["remaining"] = f"{remain:,} of {total:,} emails" if total else f"{remain:,} emails"
    row["amount"] = remain
    reset = str(data.get("next_reset") or "").strip()
    row["detail"] = f"Resets {reset}." if reset else "Email credits left this period."
    if remain <= 0:
        row["status"] = "empty"
    elif remain < LOW_EMAILS:
        row["status"] = "low"
    return row


async def textbelt_row(client: httpx.AsyncClient, env: Mapping[str, str]) -> dict | None:
    key = _env(env, "TEXTBELT_API_KEY")
    if not key:
        return None
    row = _row("textbelt", "Textbelt", "Text messages")
    try:
        response = await client.get(f"https://textbelt.com/quota/{key}")
        response.raise_for_status()
        data = response.json() or {}
    except Exception as exc:
        logger.warning("Textbelt quota check failed: %s", type(exc).__name__)
        return _http_error_row(row, exc)
    if not data.get("success", True):
        row.update(status="error", detail="Textbelt didn't recognise the key.")
        return row
    left = int(data.get("quotaRemaining") or 0)
    row["remaining"] = f"{left:,} texts"
    row["amount"] = left
    row["detail"] = "Prepaid text credits."
    if left <= 0:
        row["status"] = "empty"
    elif left < LOW_TEXTS:
        row["status"] = "low"
    return row


def gmail_row(env: Mapping[str, str]) -> dict | None:
    host = _env(env, "SMTP_HOST").lower()
    if not host:
        return None
    name = "Gmail (SMTP)" if "gmail" in host or "google" in host else "Email server (SMTP)"
    detail = (
        "Free, no credits. Gmail allows about 500 emails a day."
        if "gmail" in host or "google" in host
        else "No balance to read over SMTP."
    )
    return _row("gmail", name, "Email", status="unreadable", remaining="Free", detail=detail)


# --- All of it ----------------------------------------------------------------------------------


async def collect(
    db: Any,
    *,
    youtube_quota: Any = None,
    env: Mapping[str, str] | None = None,
    client: httpx.AsyncClient | None = None,
    refresh: bool = False,
) -> dict:
    """Every row, AI first. Cached for CACHE_TTL_SECONDS so reloading the page doesn't hammer the APIs.
    YouTube counts are always read fresh because they're local."""
    env = os.environ if env is None else env
    cached = _cache.get("payload")
    use_cache = env is os.environ and client is None
    external: list[dict]
    checked_at: str
    if use_cache and not refresh and cached and time.monotonic() - _cache["at"] < CACHE_TTL_SECONDS:
        external, checked_at = cached["external"], cached["checked_at"]
    else:
        own_client = client is None
        http = client or httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SECONDS)
        try:
            results = await asyncio.gather(
                deepseek_row(http, env),
                grok_row(http, env),
                sendgrid_row(http, env),
                textbelt_row(http, env),
                return_exceptions=True,
            )
        finally:
            if own_client:
                await http.aclose()
        external = []
        for result in results:
            if isinstance(result, Exception):
                logger.warning("Service credit check crashed: %s", type(result).__name__)
                continue
            if result:
                external.append(result)
        checked_at = _now_iso()
        if use_cache:
            _cache.update(at=time.monotonic(), payload={"external": external, "checked_at": checked_at})

    ai = [r for r in external if r["id"] in ("deepseek", "grok")]
    messaging = [r for r in external if r["id"] in ("sendgrid", "textbelt")]
    rows = ai + [r for r in (openai_row(env),) if r] + await youtube_rows(db, youtube_quota) + messaging + [r for r in (gmail_row(env),) if r]
    return {"services": rows, "checked_at": checked_at, "cache_seconds": CACHE_TTL_SECONDS}
