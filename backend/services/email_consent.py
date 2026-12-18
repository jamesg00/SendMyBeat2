"""Whether SendMyBeat may email a producer news and announcements, and the unsubscribe link.

Each user record keeps:
  email_opt_in         True (said yes), False (said no) or missing/None (never asked).
  email_opt_in_at      ISO UTC time the choice was last set.
  email_opt_in_source  Where it was set: "signup", "settings" or "unsubscribe_link".

Only True counts as a yes. Accounts made before the checkbox existed (Dec 9, 2026) were set to
yes on James's word, with source "existing_account" (see EXISTING_ACCOUNTS_FILTER); they can
turn it off in Settings or with the Unsubscribe link in any news email. New sign-ups choose
on the first-run screen, where the box starts unticked.

Account and security emails (password reset, replies to their own contact message) don't need
this: they go to anyone who asked for them. Everything sent to many users at once (Beat of the
Week congrats, feedback asks, announcements) must check it. A one-off script that emails users
should read them with MARKETING_EMAIL_FILTER and add unsubscribe_footer() to each message.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import html
from datetime import datetime, timezone
from typing import Optional
from urllib.parse import quote

# Mongo filter for users who said yes and have an address to send to.
MARKETING_EMAIL_FILTER = {
    "email_opt_in": True,
    "deleted": {"$ne": True},
    "email": {"$regex": "@"},
}

SOURCES = {"signup", "settings", "unsubscribe_link", "existing_account"}

# Accounts from before the checkbox that never made a choice. Leaves alone anyone who chose
# (yes or no) and new accounts still on the first-run screen, who choose there.
EXISTING_ACCOUNTS_FILTER = {
    "email_opt_in": None,  # matches missing or null
    "needs_producer_name": {"$ne": True},
    "deleted": {"$ne": True},
}

_TOKEN_PURPOSE = b"smb-email-unsubscribe-v1"


def can_email(user_doc: Optional[dict]) -> bool:
    """True only when the producer said yes to emails from SendMyBeat."""
    return bool(user_doc) and user_doc.get("email_opt_in") is True and not user_doc.get("deleted")


def consent_fields(opt_in: bool, source: str, now: Optional[datetime] = None) -> dict:
    """The $set for saving a choice."""
    when = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
    return {
        "email_opt_in": bool(opt_in),
        "email_opt_in_at": when.isoformat(),
        "email_opt_in_source": source if source in SOURCES else "settings",
    }


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def _signature(user_id: str, secret: str) -> str:
    key = hashlib.sha256(_TOKEN_PURPOSE + secret.encode("utf-8")).digest()
    return _b64(hmac.new(key, user_id.encode("utf-8"), hashlib.sha256).digest()[:18])


def make_unsubscribe_token(user_id: str, secret: str) -> str:
    """A link token that only lets its holder turn emails off (or back on) for this one account."""
    return f"{_b64(user_id.encode('utf-8'))}.{_signature(user_id, secret)}"


def read_unsubscribe_token(token: Optional[str], secret: str) -> Optional[str]:
    """The user id in a valid token, otherwise None."""
    try:
        encoded, sig = (token or "").strip().split(".", 1)
        user_id = _unb64(encoded).decode("utf-8")
    except Exception:
        return None
    if not user_id or len(user_id) > 128:
        return None
    return user_id if hmac.compare_digest(sig, _signature(user_id, secret)) else None


def unsubscribe_page_url(site_url: str, token: str) -> str:
    """The page people open from the email footer."""
    return f"{(site_url or '').rstrip('/')}/unsubscribe?token={quote(token)}"


def one_click_url(api_url: str, token: str) -> str:
    """The List-Unsubscribe address mail apps POST to (RFC 8058 one-click)."""
    return f"{(api_url or '').rstrip('/')}/api/email/unsubscribe?token={quote(token)}"


def unsubscribe_footer(page_url: str) -> tuple[str, str]:
    """(text, html) lines to put at the end of a news email."""
    text = f"Don't want emails like this? Unsubscribe: {page_url}"
    markup = (
        '<p style="margin:16px 0 0 0;font-size:12px;line-height:18px;color:#9ca3af;">'
        "Don't want emails like this? "
        f'<a href="{html.escape(page_url)}" style="color:#9ca3af;text-decoration:underline;">Unsubscribe</a>.'
        "</p>"
    )
    return text, markup
