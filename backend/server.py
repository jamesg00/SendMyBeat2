from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File, Form, Request, Response, Query
from fastapi.responses import FileResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import DuplicateKeyError
import os
import logging
import asyncio
import random
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, field_validator, model_validator
from typing import Annotated, List, Optional, Dict, Any, Literal
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.hash import bcrypt
from openai import AsyncOpenAI
from authlib.integrations.starlette_client import OAuth, OAuthError
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request as GoogleRequest
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload
import json
from fractions import Fraction
from functools import lru_cache
import base64
import shutil
import stripe
import requests
import re
import subprocess
import threading
from collections.abc import Callable
import html
import hashlib
import secrets
import time
from urllib.parse import unquote, urlencode, urlparse, urljoin
from itsdangerous import URLSafeSerializer, BadSignature
import socket
import ipaddress
from cryptography.fernet import Fernet, InvalidToken as FernetInvalidToken
from io import BytesIO
from PIL import Image, ImageEnhance, ImageFilter, ImageOps
from zoneinfo import ZoneInfo
try:
    from backend.storage import media_storage
    from backend.services.channel_insights import explain_insights
    from backend.services.background_jobs import BackgroundJobService
    from backend.services.spotlight_service import SpotlightService, strip_private_profile_fields
    from backend.services import tag_metrics as tag_metrics_service  # noqa: F401
    from backend.services import tag_mix as tag_mix_service  # noqa: F401
    from backend.services import tag_autocomplete as tag_autocomplete_service  # noqa: F401
    from backend.services import tag_outcomes as tag_outcomes_service  # noqa: F401
    from backend.services import tag_titles as tag_titles_service  # noqa: F401
    from backend.services import watermark as watermark_service
    from backend.services import youtube_quota as youtube_quota_service  # noqa: F401
    from backend.services import free_uploader as free_uploader_service  # noqa: F401
    from backend.services import free_tag_runs as free_tag_runs_service  # noqa: F401
    from backend.services import seo_trending as seo_trending_service  # noqa: F401
    from backend.services import description_builder as description_builder_service  # noqa: F401
    from backend.services import publish_extras as publish_extras_service  # noqa: F401
    from backend.services import thumbnail_legibility as thumbnail_legibility_service  # noqa: F401
    from backend.services import pros as pros_service  # noqa: F401
    from backend.services import watchdog as watchdog_service  # noqa: F401
    from backend.services import rewards as rewards_service  # noqa: F401
    from backend.services import gift_plan as gift_plan_service  # noqa: F401
    from backend.services import underground as underground_service  # noqa: F401
    from backend.services import banner_crop as banner_crop_service
    from backend.services import producer_page as producer_page_service
    from backend.services import beat_of_week as beat_of_week_service
    from backend.services import email_consent as email_consent_service
    from backend.services import growth_metrics as growth_metrics_service  # noqa: F401
    from backend.services import last_seen as last_seen_service
    from backend.services import service_credits as service_credits_service
    from backend.models_spotlight import (
        ProducerProfile,
        ProducerProfileUpdate,
        SpotlightResponse,
        BeatOfWeekRequest,
        UndergroundClaimRequest,
        UndergroundClaimReview,
        UndergroundProfileCreate,
        UndergroundProfileUpdate,
        underground_slugify,
        VerificationApplicationRequest,
        VerificationReviewRequest,
    )
except ImportError:
    from storage import media_storage
    from services.channel_insights import explain_insights
    from services.background_jobs import BackgroundJobService
    from services.spotlight_service import SpotlightService, strip_private_profile_fields
    from services import tag_metrics as tag_metrics_service
    from services import tag_mix as tag_mix_service
    from services import tag_autocomplete as tag_autocomplete_service
    from services import tag_outcomes as tag_outcomes_service
    from services import tag_titles as tag_titles_service
    from services import watermark as watermark_service
    from services import youtube_quota as youtube_quota_service
    from services import free_uploader as free_uploader_service
    from services import free_tag_runs as free_tag_runs_service
    from services import seo_trending as seo_trending_service
    from services import description_builder as description_builder_service
    from services import publish_extras as publish_extras_service
    from services import thumbnail_legibility as thumbnail_legibility_service
    from services import pros as pros_service
    from services import watchdog as watchdog_service
    from services import rewards as rewards_service
    from services import gift_plan as gift_plan_service
    from services import underground as underground_service  # noqa: F401
    from services import banner_crop as banner_crop_service
    from services import producer_page as producer_page_service
    from services import beat_of_week as beat_of_week_service
    from services import email_consent as email_consent_service
    from services import growth_metrics as growth_metrics_service
    from services import last_seen as last_seen_service
    from services import service_credits as service_credits_service
    from models_spotlight import (
        ProducerProfile,
        ProducerProfileUpdate,
        SpotlightResponse,
        BeatOfWeekRequest,
        UndergroundClaimRequest,
        UndergroundClaimReview,
        UndergroundProfileCreate,
        UndergroundProfileUpdate,
        underground_slugify,
        VerificationApplicationRequest,
        VerificationReviewRequest,
    )

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Configure Stripe (must be after load_dotenv)
stripe.api_key = os.environ.get('STRIPE_SECRET_KEY')

# MongoDB connection
# Prefer self-hosted compatibility by accepting common env var names.
mongo_url = (
    os.environ.get("MONGO_URL")
    or os.environ.get("MONGODB_URI")
    or os.environ.get("DATABASE_URL")
)
if not mongo_url:
    raise RuntimeError("Missing MongoDB URL. Set MONGO_URL (or MONGODB_URI / DATABASE_URL).")

db_name = os.environ.get("DB_NAME", "sendmybeat")
client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=5000)
db = client[db_name]

# JWT Configuration
JWT_SECRET = os.environ['JWT_SECRET_KEY']
JWT_ALGORITHM = os.environ['JWT_ALGORITHM']
JWT_EXPIRATION = int(os.environ['JWT_EXPIRATION_MINUTES'])

# Reminder configuration
REMINDER_SECRET = os.environ.get('REMINDER_SECRET', JWT_SECRET)
BACKEND_URL = os.environ.get('BACKEND_URL', 'https://api.sendmybeat.com')
FRONTEND_URL = os.environ.get("FRONTEND_URL", "https://www.sendmybeat.com")
CREATOR_USER_ID = os.environ.get("CREATOR_USER_ID", "").strip()
CREATOR_USERNAME = os.environ.get("CREATOR_USERNAME", "deadat18").strip().lower()
# Only used to log the ids of former username-based admins; admin access is by ADMIN_USER_IDS.
ADMIN_USERNAMES = {
    value.strip().lower()
    for value in os.environ.get("ADMIN_USERNAMES", "deadat18").split(",")
    if value.strip()
}
ADMIN_USER_IDS = {
    value.strip()
    for value in os.environ.get("ADMIN_USER_IDS", "").split(",")
    if value.strip()
}
SENDGRID_API_KEY = os.environ.get('SENDGRID_API_KEY')
SENDGRID_FROM_EMAIL = os.environ.get('SENDGRID_FROM_EMAIL')
# Free email sending (password resets): any SMTP server, e.g. a Gmail account with an app password
# (smtp.gmail.com, port 587). Used before SendGrid when set.
SMTP_HOST = os.environ.get("SMTP_HOST", "").strip()
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587") or 587)
SMTP_USER = os.environ.get("SMTP_USER", "").strip()
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "")
SMTP_FROM = os.environ.get("SMTP_FROM", "").strip() or SMTP_USER
PASSWORD_RESET_TTL_MINUTES = int(os.environ.get("PASSWORD_RESET_TTL_MINUTES", "60"))
VERIFICATION_REVIEW_EMAIL = os.environ.get("VERIFICATION_REVIEW_EMAIL", "jamesbeatsmanagement1234@gmail.com").strip()
# Public Contact page + form: same mailbox Beat of the Week "reply to this email" reaches when
# SMTP_FROM / SendGrid From is set. Override with CONTACT_EMAIL if you want a different inbox.
CONTACT_EMAIL = (
    os.environ.get("CONTACT_EMAIL", "").strip()
    or SMTP_FROM
    or (SENDGRID_FROM_EMAIL or "").strip()
    or VERIFICATION_REVIEW_EMAIL
)
TEXTBELT_API_KEY = os.environ.get('TEXTBELT_API_KEY')
REMINDER_SERIALIZER = URLSafeSerializer(REMINDER_SECRET)
MAX_AUDIO_UPLOAD_BYTES = 200 * 1024 * 1024
MAX_IMAGE_UPLOAD_BYTES = 20 * 1024 * 1024
# Thumbnail checks carry the image as base64 inside the job document, and Mongo caps a
# document at 16MB, so these stay smaller than ordinary image uploads.
MAX_THUMBNAIL_CHECK_BYTES = 10 * 1024 * 1024
MAX_VIDEO_VISUAL_BYTES = 200 * 1024 * 1024  # baked visualizer WebM/MP4 loops
AUTH_RATE_LIMIT_WINDOW_SECONDS = 300
AUTH_RATE_LIMIT_ATTEMPTS = 10
# Per account, whatever IP the attempts come from.
AUTH_USER_RATE_LIMIT_ATTEMPTS = 20
AUTH_USER_RATE_LIMIT_WINDOW_SECONDS = 900
HEARTBEAT_INTERVAL_SECONDS = int(os.environ.get("JOB_HEARTBEAT_INTERVAL_SECONDS", "15"))
JOB_WORKER_HEARTBEAT_DEAD_SECONDS = int(
    os.environ.get(
        "JOB_WORKER_HEARTBEAT_DEAD_SECONDS",
        str(max(HEARTBEAT_INTERVAL_SECONDS * 6, 90)),
    )
)
YOUTUBE_TOKEN_ENCRYPTION_KEY = (
    os.environ.get("YOUTUBE_TOKEN_ENCRYPTION_KEY")
    or os.environ.get("APP_ENCRYPTION_KEY")
    or ""
).strip()
STRIPE_WEBHOOK_SECRET = (os.environ.get("STRIPE_WEBHOOK_SECRET") or "").strip()

# Google OAuth Configuration
GOOGLE_CLIENT_ID = os.environ.get('GOOGLE_CLIENT_ID', 'your_google_client_id_here')
GOOGLE_CLIENT_SECRET = os.environ.get('GOOGLE_CLIENT_SECRET', 'your_google_client_secret_here')

# Security
security = HTTPBearer()
_rate_limit_buckets: dict[str, list[float]] = {}
_action_rate_limit_buckets: dict[str, list[float]] = {}


def build_cors_origins() -> list[str]:
    raw = (os.environ.get("CORS_ORIGINS") or "").strip()
    defaults = [
        "https://www.sendmybeat.com",
        "https://sendmybeat.com",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]
    if not raw:
        return defaults
    if raw == "*":
        return ["*"]
    parsed = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return parsed


CORS_ORIGINS = build_cors_origins()


def _client_ip(request: Request) -> str:
    """The caller's address for rate limiting.

    Forwarding headers are only believed when the connection itself comes from our reverse
    proxy (a private/loopback address, e.g. Caddy or the Docker network). Even then only the
    rightmost X-Forwarded-For entry is used: the proxy appends the address it saw, while
    everything to its left was sent by the client and can be forged.
    """
    peer = request.client.host if request.client else ""
    try:
        from_proxy = bool(peer) and (ipaddress.ip_address(peer).is_private or ipaddress.ip_address(peer).is_loopback)
    except ValueError:
        from_proxy = False
    if from_proxy:
        hops = [h.strip() for h in request.headers.get("x-forwarded-for", "").split(",") if h.strip()]
        if hops:
            return hops[-1]
        real_ip = request.headers.get("x-real-ip", "").strip()
        if real_ip:
            return real_ip
    return peer or "unknown"


def _get_request_timezone(request: Request | None) -> timezone | ZoneInfo:
    raw = (request.headers.get("x-timezone") if request else "") or ""
    tz_name = raw.strip()
    if tz_name:
        try:
            return ZoneInfo(tz_name)
        except Exception:
            logging.warning(f"Invalid x-timezone header received: {tz_name}")
    return timezone.utc


def _get_request_day_bounds(request: Request | None) -> dict[str, Any]:
    tzinfo = _get_request_timezone(request)
    now_local = datetime.now(tzinfo)
    local_today = now_local.date()
    start_local = datetime.combine(local_today, datetime.min.time(), tzinfo=tzinfo)
    end_local = start_local + timedelta(days=1)
    return {
        "timezone": tzinfo,
        "today": local_today.isoformat(),
        "start_utc_iso": start_local.astimezone(timezone.utc).isoformat(),
        "end_utc_iso": end_local.astimezone(timezone.utc).isoformat(),
    }


def _check_rate_limit(bucket_key: str, limit: int, window_seconds: int) -> None:
    now_ts = datetime.now(timezone.utc).timestamp()
    hits = [ts for ts in _rate_limit_buckets.get(bucket_key, []) if now_ts - ts < window_seconds]
    if len(hits) >= limit:
        raise HTTPException(status_code=429, detail="Too many requests. Please wait and try again.")
    hits.append(now_ts)
    _rate_limit_buckets[bucket_key] = hits


async def _check_rate_limit_persistent(bucket_key: str, limit: int, window_seconds: int) -> None:
    _check_rate_limit(bucket_key, limit, window_seconds)
    if not _is_production_like():
        return
    from pymongo import ReturnDocument

    now = datetime.now(timezone.utc)
    window_start = (now - timedelta(seconds=window_seconds)).isoformat()
    # Start a fresh window when the stored one has run out (one conditional write, so racing
    # requests can't both reset it)...
    await db.security_rate_limits.update_one(
        {"key": bucket_key, "window_started_at": {"$lt": window_start}},
        {"$set": {"count": 0, "window_started_at": now.isoformat()}},
    )
    # ...then count this request atomically. Every caller gets its own number back.
    doc = await db.security_rate_limits.find_one_and_update(
        {"key": bucket_key},
        {
            "$inc": {"count": 1},
            "$set": {"updated_at": now.isoformat()},
            "$setOnInsert": {"key": bucket_key, "window_started_at": now.isoformat()},
        },
        upsert=True,
        return_document=ReturnDocument.AFTER,
        projection={"_id": 0, "count": 1},
    )
    if int((doc or {}).get("count") or 0) > limit:
        raise HTTPException(status_code=429, detail="Too many requests. Please wait and try again.")


def _is_production_like() -> bool:
    environment = (os.environ.get("ENVIRONMENT") or os.environ.get("APP_ENV") or "").strip().lower()
    if environment in {"prod", "production", "staging"}:
        return True
    if environment in {"dev", "development", "local", "test"}:
        return False

    frontend_host = (FRONTEND_URL or "").strip().lower()
    backend_host = (BACKEND_URL or "").strip().lower()
    local_hosts = ("localhost", "127.0.0.1")
    if any(host in frontend_host for host in local_hosts) or any(host in backend_host for host in local_hosts):
        return False
    return True


def _validate_security_configuration() -> None:
    weak_values = {
        "JWT_SECRET_KEY": JWT_SECRET,
        "SESSION_SECRET_KEY": os.environ.get("SESSION_SECRET_KEY", ""),
    }
    placeholders = {
        "your-session-secret-key",
        "replace_with_secure_random_value",
        "changeme",
        "change-me",
        "secret",
    }
    for key, value in weak_values.items():
        normalized = (value or "").strip().lower()
        if len(value or "") < 16 or normalized in placeholders:
            raise RuntimeError(f"Insecure {key} configured. Set a strong random secret before running this backend.")
    if _is_production_like() and not YOUTUBE_TOKEN_ENCRYPTION_KEY:
        raise RuntimeError("APP_ENCRYPTION_KEY (or YOUTUBE_TOKEN_ENCRYPTION_KEY) is required in production-like environments.")
    if _is_production_like() and "*" in CORS_ORIGINS:
        raise RuntimeError("CORS_ORIGINS=* is not allowed when allow_credentials=True. Configure explicit frontend origins.")


def _own_hosts() -> set[str]:
    hosts = {urlparse(u).hostname for u in (FRONTEND_URL, BACKEND_URL, *CORS_ORIGINS) if u and u != "*"}
    return {h.lower() for h in hosts if h}


def _safe_return_url(url: Optional[str], fallback: str) -> str:
    """A Stripe success/cancel/return URL: https on one of our own hosts (or localhost in dev)."""
    parsed = urlparse((url or "").strip())
    host = (parsed.hostname or "").lower()
    if not url or len(url) > 2000 or any(c in url for c in "\r\n"):
        return fallback
    if parsed.scheme == "https" and host in _own_hosts():
        return url
    if not _is_production_like() and parsed.scheme in {"http", "https"} and host in {"localhost", "127.0.0.1"}:
        return url
    return fallback


def _validate_public_url(target_url: str) -> str:
    parsed = urlparse((target_url or "").strip())
    if parsed.scheme not in {"http", "https"}:
        raise HTTPException(status_code=400, detail="URL must start with http:// or https://")
    if not parsed.hostname:
        raise HTTPException(status_code=400, detail="URL must include a hostname.")

    try:
        addr_info = socket.getaddrinfo(parsed.hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror:
        raise HTTPException(status_code=400, detail="Could not resolve remote host.")

    for _, _, _, _, sockaddr in addr_info:
        ip_obj = ipaddress.ip_address(sockaddr[0])
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
            or ip_obj.is_unspecified
        ):
            raise HTTPException(status_code=400, detail="URL points to a private or unsupported network address.")

    return parsed.geturl()


def _get_token_cipher(require_key: bool = False) -> Fernet | None:
    if not YOUTUBE_TOKEN_ENCRYPTION_KEY:
        if require_key:
            raise RuntimeError("Missing YOUTUBE_TOKEN_ENCRYPTION_KEY / APP_ENCRYPTION_KEY for YouTube token encryption.")
        return None
    try:
        return Fernet(YOUTUBE_TOKEN_ENCRYPTION_KEY.encode("utf-8"))
    except Exception as exc:
        raise RuntimeError("Invalid YOUTUBE_TOKEN_ENCRYPTION_KEY / APP_ENCRYPTION_KEY. Must be a valid Fernet key.") from exc


def _encrypt_secret_value(value: str | None) -> str | None:
    if not value:
        return None
    cipher = _get_token_cipher(require_key=True)
    return cipher.encrypt(value.encode("utf-8")).decode("utf-8")


def _decrypt_secret_value(value: str | None) -> str | None:
    if not value:
        return None
    cipher = _get_token_cipher(require_key=True)
    try:
        return cipher.decrypt(value.encode("utf-8")).decode("utf-8")
    except FernetInvalidToken as exc:
        raise RuntimeError("Failed to decrypt stored YouTube token. Check encryption key configuration.") from exc


def _get_connection_token(connection: dict, field_name: str) -> str | None:
    encrypted_field = connection.get(f"{field_name}_encrypted")
    if encrypted_field:
        return _decrypt_secret_value(encrypted_field)
    return connection.get(field_name)


def _build_google_credentials_from_connection(connection: dict, scopes: Optional[list[str]] = None) -> Credentials:
    return Credentials(
        token=_get_connection_token(connection, "access_token"),
        refresh_token=_get_connection_token(connection, "refresh_token"),
        token_uri="https://oauth2.googleapis.com/token",
        client_id=GOOGLE_CLIENT_ID,
        client_secret=GOOGLE_CLIENT_SECRET,
        scopes=scopes,
    )

# Create the main app without a prefix
app = FastAPI()


def _watchdog_token_payload(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except Exception:
        return None


def _watchdog_is_admin_token(token: str) -> bool:
    # Signature check only, no database call: this runs only for requests from blocked addresses.
    payload = _watchdog_token_payload(token)
    return bool(payload) and _is_admin_user({"id": payload.get("sub")})


def _watchdog_identify_token(token: str) -> Optional[tuple[str, str]]:
    payload = _watchdog_token_payload(token)
    if not payload or not payload.get("sub"):
        return None
    return str(payload.get("sub")), str(payload.get("username") or "")


# Flags attack-looking requests and enforces the admin's blocklist (services/watchdog.py).
watchdog = watchdog_service.Watchdog(
    is_admin_token=_watchdog_is_admin_token,
    identify_token=_watchdog_identify_token,
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    return response

# Add session middleware for OAuth
app.add_middleware(
    SessionMiddleware,
    secret_key=os.environ.get('SESSION_SECRET_KEY', 'your-session-secret-key'),
    same_site="lax",
    https_only=_is_production_like(),
)

# OAuth setup
oauth = OAuth()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ============ Cost Tracking Constants ============
HOSTING_COST = float(os.environ.get("HOSTING_COST_USD", 12.00))
# Grok-2 pricing (approximate): $2.00/M input, $10.00/M output
GROK_INPUT_COST = 2.0 / 1_000_000
GROK_OUTPUT_COST = 10.0 / 1_000_000
# Free accounts get a one-time starter allowance, no card needed. It never resets: once it's
# used, generating and uploading need a monthly plan.
FREE_DAILY_AI_CREDITS = int(os.environ.get("FREE_DAILY_AI_CREDITS", "0"))
FREE_DAILY_UPLOAD_CREDITS = int(os.environ.get("FREE_DAILY_UPLOAD_CREDITS", "0"))
FREE_STARTER_AI_CREDITS = int(os.environ.get("FREE_STARTER_AI_CREDITS", "3"))
# Free accounts get this many tag generations every day (reset at midnight UTC), so signing up
# always beats staying logged out (3 a day). Upload Studio uploads stay one-time starter credits.
FREE_ACCOUNT_DAILY_AI_CREDITS = int(os.environ.get("FREE_ACCOUNT_DAILY_AI_CREDITS", "5"))
FREE_STARTER_UPLOAD_CREDITS = int(os.environ.get("FREE_STARTER_UPLOAD_CREDITS", "3"))
# The card-up-front Stripe trial. Off by default: the free starter credits replace it.
TRIAL_ENABLED = os.environ.get("TRIAL_ENABLED", "false").strip().lower() in {"1", "true", "yes"}
# The free trial: 3 days on Plus with 3 generations and 3 uploads a day, then $5/month.
TRIAL_DAYS = int(os.environ.get("TRIAL_DAYS", "3"))
TRIAL_DAILY_AI_CREDITS = int(os.environ.get("TRIAL_DAILY_AI_CREDITS", "3"))
TRIAL_DAILY_UPLOAD_CREDITS = int(os.environ.get("TRIAL_DAILY_UPLOAD_CREDITS", "3"))
# Plans from plan_version 2 on (Plus $5, Pro $10). People subscribed before keep their old limits.
PLUS_V2_MONTHLY_AI_CREDITS = int(os.environ.get("PLUS_V2_MONTHLY_AI_CREDITS", "50"))
PLUS_V2_MONTHLY_UPLOAD_CREDITS = int(os.environ.get("PLUS_V2_MONTHLY_UPLOAD_CREDITS", "50"))
PRO_V2_MONTHLY_AI_CREDITS = int(os.environ.get("PRO_V2_MONTHLY_AI_CREDITS", "100"))
PRO_V2_MONTHLY_UPLOAD_CREDITS = int(os.environ.get("PRO_V2_MONTHLY_UPLOAD_CREDITS", "100"))
PLAN_VERSION = 2
# Prices, used to create the Stripe prices when no STRIPE_PRICE_ID_*_V2 is set.
PLUS_PRICE_CENTS = 500
PRO_PRICE_CENTS = 1000
FOUNDING_PRICE_CENTS = 4000  # Pro for a year
FOUNDING_MEMBER_LIMIT = int(os.environ.get("FOUNDING_MEMBER_LIMIT", "50"))
TIP_AMOUNTS_CENTS = (300, 500, 1000)
# Plus runs one background job at a time; Pro gets the job queue.
BASIC_MAX_ACTIVE_JOBS = 1
# Short AI checks that run beside other jobs instead of waiting their turn: they finish in
# seconds, and producers without Pro could be refused a check while an upload was running.
QUICK_JOB_TYPES = frozenset({"thumbnail_check"})
# Each check is one AI call. Room for re-checking after every title or picture change, still
# a brake on scripts.
THUMBNAIL_CHECK_LIMIT_PER_10_MIN = 25
PLUS_MONTHLY_AI_CREDITS = int(os.environ.get("PLUS_MONTHLY_AI_CREDITS", "150"))
PLUS_MONTHLY_UPLOAD_CREDITS = int(os.environ.get("PLUS_MONTHLY_UPLOAD_CREDITS", "60"))
PLUS_MONTHLY_LLM_COST_CAP_USD = float(os.environ.get("PLUS_MONTHLY_LLM_COST_CAP_USD", "2.50"))
PLUS_NET_REVENUE_USD = float(os.environ.get("PLUS_NET_REVENUE_USD", "4.56"))
MAX_MONTHLY_AI_CREDITS = int(os.environ.get("MAX_MONTHLY_AI_CREDITS", "500"))
MAX_MONTHLY_UPLOAD_CREDITS = int(os.environ.get("MAX_MONTHLY_UPLOAD_CREDITS", "150"))
MAX_MONTHLY_LLM_COST_CAP_USD = float(os.environ.get("MAX_MONTHLY_LLM_COST_CAP_USD", "7.50"))
MAX_NET_REVENUE_USD = float(os.environ.get("MAX_NET_REVENUE_USD", "10.95"))

# ============ LLM Helper ============
_llm_clients: dict[tuple, AsyncOpenAI] = {}
_upload_job_worker_task: asyncio.Task | None = None
_job_worker_tasks: list[asyncio.Task] = []
_job_watchdog_task: asyncio.Task | None = None
_spotlight_refresh_task: asyncio.Task | None = None
_trending_refresh_task: asyncio.Task | None = None
_tag_outcome_task: asyncio.Task | None = None
UPLOAD_JOB_POLL_INTERVAL_SECONDS = int(os.environ.get("UPLOAD_JOB_POLL_INTERVAL_SECONDS", "2"))
UPLOAD_JOB_STALE_AFTER_SECONDS = int(os.environ.get("UPLOAD_JOB_STALE_AFTER_SECONDS", "1800"))
JOB_WATCHDOG_INTERVAL_SECONDS = int(os.environ.get("JOB_WATCHDOG_INTERVAL_SECONDS", "60"))
JOB_STAGE_TIMEOUT_SECONDS = int(os.environ.get("JOB_STAGE_TIMEOUT_SECONDS", "300"))
JOB_FFMPEG_STAGE_TIMEOUT_SECONDS = int(os.environ.get("JOB_FFMPEG_STAGE_TIMEOUT_SECONDS", "720"))
JOB_GIF_TRANSCODE_STAGE_TIMEOUT_SECONDS = int(os.environ.get("JOB_GIF_TRANSCODE_STAGE_TIMEOUT_SECONDS", "360"))
JOB_YOUTUBE_STAGE_TIMEOUT_SECONDS = int(os.environ.get("JOB_YOUTUBE_STAGE_TIMEOUT_SECONDS", "900"))
YOUTUBE_CHUNK_TIMEOUT_SECONDS = int(os.environ.get("YOUTUBE_CHUNK_TIMEOUT_SECONDS", "120"))
UPLOAD_JOB_WORKER_ID = f"upload-worker-{uuid.uuid4().hex[:10]}"
YOUTUBE_RENDER_TIMEOUT_SECONDS = int(os.environ.get("YOUTUBE_RENDER_TIMEOUT_SECONDS", "600"))
YOUTUBE_RENDER_TIMEOUT_MAX_SECONDS = int(os.environ.get("YOUTUBE_RENDER_TIMEOUT_MAX_SECONDS", "900"))
STATIC_STILL_ENCODE_FPS = 2
YOUTUBE_RENDER_PRESET = str(os.environ.get("YOUTUBE_RENDER_PRESET", "veryfast")).strip() or "veryfast"
YOUTUBE_RENDER_CRF = str(os.environ.get("YOUTUBE_RENDER_CRF", "26")).strip() or "26"
# Settings when re-encoding an already-finished browser visualizer just to add the watermark
# (only when the browser couldn't draw it in itself). veryfast is ~1.7x quicker than fast on the
# 2 vCPU server; CRF 20 keeps it sharp because YouTube re-encodes it anyway.
YOUTUBE_RENDER_VIDEO_PRESET = str(os.environ.get("YOUTUBE_RENDER_VIDEO_PRESET", "veryfast")).strip() or "veryfast"
YOUTUBE_RENDER_VIDEO_CRF = str(os.environ.get("YOUTUBE_RENDER_VIDEO_CRF", "20")).strip() or "20"
YOUTUBE_RENDER_MAX_HEIGHT = int(os.environ.get("YOUTUBE_RENDER_MAX_HEIGHT", "1080") or "1080")
YOUTUBE_RENDER_FPS_ALLOWED = frozenset({2, 30, 60})
# Legacy env/docs used 24 or 15; map to nearest allowed preset.
YOUTUBE_RENDER_FPS_LEGACY_ALIASES: dict[int, int] = {24: 30, 15: 30}


def _coerce_render_fps_default(raw: Any) -> int:
    try:
        value = int(float(str(raw).strip()))
    except (TypeError, ValueError):
        value = 2
    value = YOUTUBE_RENDER_FPS_LEGACY_ALIASES.get(value, value)
    if value in YOUTUBE_RENDER_FPS_ALLOWED:
        return value
    logging.warning(
        "YOUTUBE_RENDER_FPS=%r is not in %s; using 2.",
        raw,
        sorted(YOUTUBE_RENDER_FPS_ALLOWED),
    )
    return 2


YOUTUBE_RENDER_FPS_DEFAULT = _coerce_render_fps_default(os.environ.get("YOUTUBE_RENDER_FPS", "2"))
YOUTUBE_MAX_AUDIO_DURATION_SECONDS = int(os.environ.get("YOUTUBE_MAX_AUDIO_DURATION_SECONDS", str(15 * 60)))
# Upload Studio's 30 fps choice should keep GIF motion near the preview. Cap at 30 so a 60 fps
# pick doesn't encode a full-beat looped GIF at 60 (heavy GIFs still drop further below).
GIF_TRANSCODE_MAX_FPS = int(os.environ.get("GIF_TRANSCODE_MAX_FPS", "30"))
GIF_TRANSCODE_TIMEOUT_SECONDS = int(os.environ.get("GIF_TRANSCODE_TIMEOUT_SECONDS", "300"))
GIF_TRANSCODE_MAX_HEIGHT = int(os.environ.get("GIF_TRANSCODE_MAX_HEIGHT", "720") or "720")
GIF_TRANSCODE_PRESET = str(os.environ.get("GIF_TRANSCODE_PRESET", "ultrafast")).strip() or "ultrafast"
GIF_TRANSCODE_CRF = str(os.environ.get("GIF_TRANSCODE_CRF", "28")).strip() or "28"
GIF_TRANSCODE_HEAVY_FRAME_THRESHOLD = int(os.environ.get("GIF_TRANSCODE_HEAVY_FRAME_THRESHOLD", "450"))
GIF_TRANSCODE_HEAVY_BYTES_THRESHOLD = int(os.environ.get("GIF_TRANSCODE_HEAVY_BYTES_THRESHOLD", str(8 * 1024 * 1024)))
GIF_CACHE_VERSION = 2
# FFmpeg runs at a lower CPU priority so the API (same process, same box) stays responsive while
# a video encodes. Renders still use every core when the machine is idle; they just yield when a
# request needs the CPU. 0 turns it off. FFMPEG_THREADS caps encoder threads ("0" = auto/all cores).
FFMPEG_NICE = int(os.environ.get("FFMPEG_NICE", "10") or "0")
FFMPEG_THREADS = str(os.environ.get("FFMPEG_THREADS", "0")).strip() or "0"
YOUTUBE_ENCODE_PROGRESS_INTERVAL_SECONDS = float(
    os.environ.get("YOUTUBE_ENCODE_PROGRESS_INTERVAL_SECONDS", "2")
)
JOB_PROGRESS_ENCODE_MIN = 41
JOB_PROGRESS_ENCODE_MAX = 64
JOB_PROGRESS_GIF_MIN = 42
JOB_PROGRESS_GIF_MAX = 44
VISUAL_UPLOAD_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".webm", ".mp4", ".mov", ".m4v"]
VIDEO_VISUAL_EXTENSIONS = {".gif", ".webm", ".mp4", ".mov", ".m4v"}
# Jobs that run FFmpeg; they get their own worker lane (see _start_background_job_workers).
MEDIA_JOB_TYPES = frozenset({"youtube_upload"})
# Media lane slots. A youtube_upload job renders (CPU) and then uploads (network). Two slots let
# one job upload while the next one renders; FFMPEG_RENDER_CONCURRENCY still caps how many
# encodes run at once, so a 2 vCPU / 2 GB box never runs two FFmpeg processes (~300 MB each).
MEDIA_JOB_WORKER_CONCURRENCY = int(os.environ.get("MEDIA_JOB_WORKER_CONCURRENCY", "2"))
FFMPEG_RENDER_CONCURRENCY = max(1, int(os.environ.get("FFMPEG_RENDER_CONCURRENCY", "1") or "1"))
# Light jobs (tags, analysis, plan steps) mostly wait on LLM and web calls, so more of them can
# run side by side on a small box. With 3, a burst of users queued behind each other and the
# website stopped waiting after a few minutes.
LIGHT_JOB_WORKER_CONCURRENCY = int(os.environ.get("LIGHT_JOB_WORKER_CONCURRENCY", "8"))
# asyncio.to_thread shares one thread pool. Python's default is cpu_count + 4 (6 threads on a
# 2 vCPU box), and a render, an upload chunk, every web lookup in a tag run and every bcrypt
# login all wait for one of those threads. The threads mostly sit on I/O, so a bigger pool is cheap.
ASYNC_THREAD_POOL_SIZE = max(8, int(os.environ.get("ASYNC_THREAD_POOL_SIZE", "32") or "32"))
# YouTube resumable upload chunk size (a multiple of 256 KB). -1 sent the whole file as one
# request, so YOUTUBE_CHUNK_TIMEOUT_SECONDS applied to the whole upload and progress never moved.
YOUTUBE_UPLOAD_CHUNK_BYTES = int(os.environ.get("YOUTUBE_UPLOAD_CHUNK_BYTES", str(8 * 1024 * 1024)))
YOUTUBE_DAILY_UPLOADS_USED_MESSAGE = (
    "SendMyBeat has used today's YouTube upload allowance. Uploads open again after midnight Pacific time."
)
PRIORITIZE_YOUTUBE_UPLOAD_JOBS = str(os.environ.get("PRIORITIZE_YOUTUBE_UPLOAD_JOBS", "true")).strip().lower() not in {"0", "false", "no"}
SPOTLIGHT_REFRESH_INTERVAL_SECONDS = int(os.environ.get("SPOTLIGHT_REFRESH_INTERVAL_SECONDS", "1800"))
METADATA_CACHE_TTL_SECONDS = int(os.environ.get("METADATA_CACHE_TTL_SECONDS", "86400"))
IMAGE_SEARCH_CACHE_TTL_SECONDS = int(os.environ.get("IMAGE_SEARCH_CACHE_TTL_SECONDS", "21600"))
CHANNEL_ANALYTICS_CACHE_TTL_SECONDS = int(os.environ.get("CHANNEL_ANALYTICS_CACHE_TTL_SECONDS", "21600"))
CHANNEL_ANALYTICS_RECENT_VIDEOS = 10
OPS_DEFAULT_MAX_QUEUED_JOBS = int(os.environ.get("OPS_DEFAULT_MAX_QUEUED_JOBS", "60"))
OPS_DEFAULT_MAX_PROCESSING_JOBS = int(os.environ.get("OPS_DEFAULT_MAX_PROCESSING_JOBS", "8"))
OPS_DEFAULT_MAX_USER_ACTIVE_JOBS = int(os.environ.get("OPS_DEFAULT_MAX_USER_ACTIVE_JOBS", "4"))
OPS_HEALTH_WARN_QUEUE_DEPTH = int(os.environ.get("OPS_HEALTH_WARN_QUEUE_DEPTH", "25"))
OPS_HEALTH_FAIL_QUEUE_DEPTH = int(os.environ.get("OPS_HEALTH_FAIL_QUEUE_DEPTH", "80"))
OPS_FAIL_OPEN_HEALTH_SECONDS = int(os.environ.get("OPS_FAIL_OPEN_HEALTH_SECONDS", "120"))


async def track_llm_usage(user_id: str | None, usage_type: str, prompt_tokens: int, completion_tokens: int):
    cost = (prompt_tokens * GROK_INPUT_COST) + (completion_tokens * GROK_OUTPUT_COST)

    log = {
        "user_id": user_id or "system",
        "usage_type": usage_type,
        "tokens_in": prompt_tokens,
        "tokens_out": completion_tokens,
        "cost": cost,
        "timestamp": datetime.now(timezone.utc)
    }

    try:
        await db.usage_logs.insert_one(log)
    except Exception as e:
        logging.error(f"Failed to log usage: {str(e)}")


def _get_llm_settings(provider_override: str | None = None, model_override: str | None = None) -> dict:
    # Default to Grok to save costs
    provider = (provider_override or os.environ.get("LLM_PROVIDER", "grok")).lower()

    api_key = None
    base_url = None
    model = None

    if provider == "grok":
        api_key = os.environ.get("GROK_API_KEY") or os.environ.get("XAI_API_KEY")
        base_url = os.environ.get("GROK_BASE_URL", "https://api.x.ai/v1")
        model = model_override or os.environ.get("GROK_MODEL") or os.environ.get("LLM_MODEL", "grok-2-latest")
    elif provider == "openai":
        api_key = os.environ.get("OPENAI_API_KEY")
        base_url = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1")
        model = model_override or os.environ.get("OPENAI_MODEL") or os.environ.get("LLM_MODEL", "gpt-4o")
    elif provider == "deepseek":
        # OpenAI-compatible API. DEEPSEEK_MODEL picks the model; check the id in DeepSeek's docs.
        api_key = os.environ.get("DEEPSEEK_API_KEY")
        base_url = os.environ.get("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
        model = model_override or os.environ.get("DEEPSEEK_MODEL", "deepseek-flash")

    # Fallback to Grok defaults if provider is unknown or keys missing (attempt to use Grok env vars)
    if not api_key and provider != "grok":
         # If OpenAI requested but no key, try Grok
         provider = "grok"
         api_key = os.environ.get("GROK_API_KEY")
         base_url = "https://api.x.ai/v1"
         model = "grok-2-latest"

    if not api_key:
        # Don't crash immediately, let the client fail naturally or return a mock in development?
        # Better to raise error so they know to configure it
        if provider == "grok":
            raise RuntimeError("Missing GROK_API_KEY. Please set it in backend/.env")
        else:
            raise RuntimeError(f"Missing API key for LLM_PROVIDER={provider}")

    return {"provider": provider, "api_key": api_key, "base_url": base_url, "model": model}


def _get_llm_client(provider_override: str | None = None, model_override: str | None = None):
    # One client per provider, so tag calls on one provider and other calls on another don't keep
    # rebuilding each other's client.
    settings = _get_llm_settings(provider_override=provider_override, model_override=model_override)
    config_key = (settings["provider"], settings["base_url"], settings["api_key"])
    client = _llm_clients.get(config_key)
    if client is None:
        client = AsyncOpenAI(api_key=settings["api_key"], base_url=settings["base_url"])
        _llm_clients[config_key] = client
    return client, settings


TAG_LLM_PROVIDERS = ("openai", "grok", "deepseek")


def _llm_extra_body(settings: dict) -> dict | None:
    """Provider-specific request fields. DeepSeek thinks before answering by default, which is
    slow and bills the thinking as output; tag picking and scoring don't need it.
    DEEPSEEK_THINKING=enabled turns it back on."""
    if settings.get("provider") == "deepseek":
        thinking = (os.environ.get("DEEPSEEK_THINKING") or "disabled").strip().lower()
        return {"thinking": {"type": "enabled" if thinking == "enabled" else "disabled"}}
    return None


def _resolve_tag_llm_providers(requested: str | None) -> tuple[str | None, str | None]:
    """Which provider writes and scores tags, and which one takes over if it fails.
    TAG_LLM_PROVIDER wins when set (the server owner's choice beats the app's default "grok");
    otherwise DeepSeek is used once DEEPSEEK_API_KEY is set. TAG_LLM_FALLBACK_PROVIDER
    (default grok) is tried if the first call errors."""
    primary = (os.environ.get("TAG_LLM_PROVIDER") or "").strip().lower() or None
    if primary not in TAG_LLM_PROVIDERS:
        primary = None
    if primary is None and os.environ.get("DEEPSEEK_API_KEY"):
        primary = "deepseek"
    if primary is None:
        primary = requested
    fallback = (os.environ.get("TAG_LLM_FALLBACK_PROVIDER") or "grok").strip().lower()
    if fallback not in TAG_LLM_PROVIDERS or fallback == (primary or os.environ.get("LLM_PROVIDER", "grok")).lower():
        fallback = None
    return primary, fallback


def _get_vision_model_for_provider(provider_name: str) -> str:
    provider = (provider_name or os.environ.get("LLM_PROVIDER", "grok")).lower()
    if provider == "grok":
        return (
            os.environ.get("GROK_VISION_MODEL")
            or os.environ.get("GROK_MODEL_VISION")
            or os.environ.get("GROK_MODEL")
            or os.environ.get("LLM_MODEL")
            or "grok-2-latest"
        )
    if provider == "openai":
        return (
            os.environ.get("OPENAI_VISION_MODEL")
            or os.environ.get("OPENAI_MODEL_VISION")
            or os.environ.get("OPENAI_MODEL")
            or "gpt-4o"
        )
    return os.environ.get("LLM_VISION_MODEL") or os.environ.get("LLM_MODEL", "gpt-4o")


def _parse_llm_json_response(raw_text: str) -> dict:
    text = (raw_text or "").strip()
    if not text:
        raise ValueError("Empty model response")

    # 1) Best case: already valid JSON
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except Exception:
        pass

    # 2) JSON in markdown fence
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text, re.IGNORECASE)
    if fenced:
        candidate = fenced.group(1).strip()
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return parsed
        except Exception:
            pass

    # 3) First JSON object in free-form text
    first_brace = text.find("{")
    last_brace = text.rfind("}")
    if first_brace != -1 and last_brace != -1 and last_brace > first_brace:
        candidate = text[first_brace:last_brace + 1]
        # Mild cleanup for common LLM issue: trailing commas in objects/arrays
        candidate = re.sub(r",\s*([}\]])", r"\1", candidate)
        parsed = json.loads(candidate)
        if isinstance(parsed, dict):
            return parsed

    raise ValueError("No JSON object found in model response")


def _clean_artist_candidate(text: str) -> str:
    candidate = re.sub(r"\s+", " ", (text or "").strip())
    candidate = re.sub(r"[^a-zA-Z0-9&' .-]", "", candidate).strip(" -")
    if len(candidate) < 2:
        return ""
    return candidate


def _extract_artist_queries(title: str, tags: list[str]) -> list[str]:
    candidates: list[str] = []
    pool = [title or ""] + (tags or [])
    stop_words = {
        "type", "beat", "instrumental", "prod", "producer", "free", "download",
        "trap", "drill", "rage", "phonk", "melodic", "dark", "hard", "viral",
        "2022", "2023", "2024", "2025", "2026"
    }

    for raw in pool:
        s = (raw or "").lower().strip()
        if not s:
            continue

        # e.g. "lil uzi vert type beat", "drake x future type beat", "ken carson - type beat"
        if "type beat" in s:
            left = s.split("type beat")[0]
            left = re.sub(r"\b(inspired|style|vibe|free|hard|dark|melodic|rage|trap|drill|phonk)\b", "", left)
            parts = re.split(r"\s+x\s+|,|/|&| feat\.?| ft\.? ", left)
            for part in parts:
                c = _clean_artist_candidate(part.title())
                if c:
                    candidates.append(c)
            continue

        # e.g. "lil uzi vert beat", "drake instrumental", "future x metro"
        if re.search(r"\b(beat|instrumental)\b", s):
            left = re.split(r"\b(beat|instrumental)\b", s, maxsplit=1)[0]
            parts = re.split(r"\s+x\s+|,|/|&| feat\.?| ft\.? ", left)
            for part in parts:
                c = _clean_artist_candidate(part.title())
                if c:
                    candidates.append(c)
            continue

        # Tag fallback: keep likely name tokens only
        words = [w for w in re.split(r"\s+", s) if w and w not in stop_words and not w.isdigit()]
        if 1 <= len(words) <= 4:
            c = _clean_artist_candidate(" ".join(words).title())
            if c:
                candidates.append(c)

    # Fallback to first words of title if no type-beat pattern
    if not candidates:
        title_words = [w for w in re.split(r"\s+", (title or "").strip()) if w]
        fallback = _clean_artist_candidate(" ".join(title_words[:3]).title())
        if fallback:
            candidates.append(fallback)

    deduped: list[str] = []
    seen = set()
    for c in candidates:
        key = c.lower()
        if key in seen:
            continue
        seen.add(key)
        deduped.append(c)
    return deduped[:3]


def _normalize_visual_file_ext(file_ext: str | None, detected_ext: str | None = None) -> str:
    ext = (detected_ext or file_ext or "").lower()
    if ext == ".jpeg":
        ext = ".jpg"
    if ext not in VISUAL_UPLOAD_EXTENSIONS:
        ext = ".jpg"
    return ext


def _media_kind_for_visual_ext(ext: str) -> str:
    return "video" if ext in VIDEO_VISUAL_EXTENSIONS else "image"


def _store_uploaded_image_bytes(
    *,
    current_user_id: str,
    image_bytes: bytes,
    file_ext: str,
    original_filename: str,
    detected_ext: str | None = None,
    content_type: str | None = None,
) -> dict:
    file_id = str(uuid.uuid4())
    ext = _normalize_visual_file_ext(file_ext, detected_ext)
    storage_meta = media_storage.save_bytes(data=image_bytes, file_id=file_id, file_ext=ext)
    media_kind = _media_kind_for_visual_ext(ext)
    upload_doc = {
        "id": file_id,
        "user_id": current_user_id,
        "original_filename": original_filename,
        "stored_filename": storage_meta["stored_filename"],
        "file_type": "image",
        "media_kind": media_kind,
        "content_type": (content_type or "").strip().lower() or None,
        "file_path": storage_meta["file_path"],
        "storage_backend": storage_meta["storage_backend"],
        "storage_key": storage_meta["storage_key"],
        "file_size": storage_meta["file_size"],
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
    }
    return {"file_id": file_id, "filename": original_filename, "upload_doc": upload_doc}


def _file_sha256_hex(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        while True:
            chunk = handle.read(1024 * 1024)
            if not chunk:
                break
            digest.update(chunk)
    return digest.hexdigest()


def _sniff_visual_format_path(path: Path) -> str | None:
    try:
        with open(path, "rb") as handle:
            return _sniff_visual_format(handle.read(8192))
    except OSError:
        return None


def _is_gif_visual_upload(upload_doc: dict | None, path: Path | None = None) -> bool:
    if not upload_doc:
        return False
    content_type = str(upload_doc.get("content_type") or upload_doc.get("mime_type") or "").strip().lower()
    if content_type == "image/gif":
        return True
    if media_storage.get_suffix(upload_doc) == ".gif":
        return True
    if path is not None and _sniff_visual_format_path(path) == ".gif":
        return True
    return False


def _visual_kind_from_upload(upload_doc: dict | None, path: Path | None = None) -> str:
    if not upload_doc:
        return "image"
    if _is_gif_visual_upload(upload_doc, path):
        return "video"
    content_type = str(upload_doc.get("content_type") or upload_doc.get("mime_type") or "").strip().lower()
    explicit = str(upload_doc.get("media_kind") or "").strip().lower()
    path_suffix = media_storage.get_suffix(upload_doc)
    if path is not None:
        sniffed = _sniff_visual_format_path(path)
        if sniffed == ".gif":
            return "video"
        if sniffed in {".webm", ".mp4", ".mov", ".m4v"}:
            return "video"
    if explicit in {"image", "video"}:
        return explicit
    return "video" if path_suffix in VIDEO_VISUAL_EXTENSIONS else "image"


def _derived_gif_mp4_storage_key(upload_id: str) -> str:
    return f"{upload_id}.derived.mp4"


def _resolve_gif_mux_fps(user_render_fps: int) -> int:
    """GIF final mux fps — capped so we never encode 30/60fps for full beat length."""
    return max(2, min(int(user_render_fps), GIF_TRANSCODE_MAX_FPS))


# Frame rates the free uploader offers for a GIF; 15 is the default (Studio can go up to 30).
FREE_UPLOADER_GIF_FPS_CHOICES = (10, 15)
FREE_UPLOADER_GIF_FPS_DEFAULT = 15


def _parse_free_uploader_gif_fps(raw: Any) -> int:
    """The GIF frame rate picked on the free uploader. Anything else falls back to the default."""
    try:
        value = int(float(str(raw).strip()))
    except (TypeError, ValueError):
        return FREE_UPLOADER_GIF_FPS_DEFAULT
    return value if value in FREE_UPLOADER_GIF_FPS_CHOICES else FREE_UPLOADER_GIF_FPS_DEFAULT


def _gif_target_fps(payload: dict[str, Any], user_render_fps: int) -> int:
    """The fps a GIF should play at. The free uploader sends gif_fps (its render fps is the 2 fps
    still default, which would cut a GIF to 2 frames a second); Upload Studio uses its render fps."""
    gif_fps = payload.get("gif_fps")
    if gif_fps is not None:
        try:
            return max(2, min(int(gif_fps), GIF_TRANSCODE_MAX_FPS))
        except (TypeError, ValueError):
            pass
    return int(user_render_fps)


def _gif_cache_signature(*, source_sha256: str, cache_fps: int, max_height: int) -> str:
    return f"v{GIF_CACHE_VERSION}:{source_sha256}:{cache_fps}:{max_height}"


def _probe_gif_metadata(path: Path) -> dict[str, Any]:
    ffprobe_bin = _resolve_ffprobe_binary()
    command = [
        ffprobe_bin,
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height,nb_frames,duration,r_frame_rate",
        "-of",
        "json",
        str(path),
    ]
    try:
        completed = subprocess.run(command, capture_output=True, text=True, timeout=15, check=False)
    except subprocess.TimeoutExpired:
        return {}
    if completed.returncode != 0:
        return {}
    try:
        payload = json.loads(completed.stdout or "{}")
    except json.JSONDecodeError:
        return {}
    streams = payload.get("streams") or []
    if not streams:
        return {}
    stream = streams[0] if isinstance(streams, list) else {}
    nb_frames_raw = stream.get("nb_frames")
    try:
        nb_frames = int(nb_frames_raw) if nb_frames_raw not in (None, "", "N/A") else 0
    except (TypeError, ValueError):
        nb_frames = 0
    try:
        duration = float(stream.get("duration") or 0)
    except (TypeError, ValueError):
        duration = 0.0
    try:
        width = int(stream.get("width") or 0)
        height = int(stream.get("height") or 0)
    except (TypeError, ValueError):
        width = 0
        height = 0
    return {
        "width": width,
        "height": height,
        "nb_frames": nb_frames,
        "duration": duration,
    }


def _resolve_gif_transcode_settings(
    *,
    source_path: Path,
    user_render_fps: int,
) -> dict[str, int]:
    cache_fps = _resolve_gif_mux_fps(user_render_fps)
    max_height = GIF_TRANSCODE_MAX_HEIGHT
    try:
        file_size = source_path.stat().st_size
    except OSError:
        file_size = 0
    meta = _probe_gif_metadata(source_path)
    nb_frames = int(meta.get("nb_frames") or 0)
    heavy = (
        file_size >= GIF_TRANSCODE_HEAVY_BYTES_THRESHOLD
        or nb_frames >= GIF_TRANSCODE_HEAVY_FRAME_THRESHOLD
    )
    wide = max(int(meta.get("width") or 0), int(meta.get("height") or 0)) > 960
    if heavy or wide:
        max_height = min(max_height, 480)
    if heavy:
        # Long or very large GIFs: fewer frames keeps the one-time conversion inside its timeout.
        # A wide GIF only gets the smaller frame; its frame count is what costs time, not its size.
        cache_fps = min(cache_fps, 10)
    return {"cache_fps": cache_fps, "max_height": max_height, "nb_frames": nb_frames, "file_size": file_size}


def _insert_ffmpeg_progress_flags(command: list[str]) -> list[str]:
    full_cmd = list(command)
    try:
        insert_at = full_cmd.index("-y") + 1
    except ValueError:
        insert_at = min(2, len(full_cmd))
    full_cmd[insert_at:insert_at] = ["-progress", "pipe:1", "-nostats"]
    return full_cmd


def _with_ffmpeg_priority(command: list[str]) -> list[str]:
    """Prefix the command with `nice -n FFMPEG_NICE` when available (Linux/macOS)."""
    if FFMPEG_NICE <= 0 or os.name != "posix":
        return command
    nice_bin = shutil.which("nice")
    if not nice_bin:
        return command
    return [nice_bin, "-n", str(min(19, FFMPEG_NICE)), *command]


def _run_ffmpeg_command_with_progress(
    command: list[str],
    *,
    duration_seconds: float,
    on_progress: Callable[[float], None] | None = None,
    timeout: int,
) -> subprocess.CompletedProcess:
    safe_duration = max(0.5, float(duration_seconds or 0.5))
    full_cmd = _with_ffmpeg_priority(_insert_ffmpeg_progress_flags(command))
    proc = subprocess.Popen(
        full_cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
    )
    stderr_chunks: list[str] = []

    def _drain_stderr() -> None:
        if proc.stderr is not None:
            stderr_chunks.append(proc.stderr.read())

    stderr_thread = threading.Thread(target=_drain_stderr, daemon=True)
    stderr_thread.start()
    deadline = time.perf_counter() + timeout
    stdout_parts: list[str] = []
    out_time_us = 0

    try:
        if proc.stdout is not None:
            while True:
                if time.perf_counter() > deadline:
                    proc.kill()
                    proc.wait(timeout=5)
                    raise subprocess.TimeoutExpired(full_cmd, timeout)
                line = proc.stdout.readline()
                if not line:
                    if proc.poll() is not None:
                        break
                    continue
                stdout_parts.append(line)
                stripped = line.strip()
                if stripped.startswith("out_time_us="):
                    try:
                        out_time_us = int(stripped.split("=", 1)[1])
                    except ValueError:
                        out_time_us = 0
                    if on_progress:
                        ratio = min(1.0, (out_time_us / 1_000_000.0) / safe_duration)
                        on_progress(ratio)
                elif stripped == "progress=end" and on_progress:
                    on_progress(1.0)
        return_code = proc.wait(timeout=max(1, int(deadline - time.perf_counter())))
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait(timeout=5)
        raise
    finally:
        stderr_thread.join(timeout=5)

    if return_code == 0 and on_progress:
        on_progress(1.0)

    stderr = "".join(stderr_chunks)
    return subprocess.CompletedProcess(full_cmd, return_code, "".join(stdout_parts), stderr)


def _throttled_encode_progress_callback(
    on_progress: Callable[[float], None] | None,
    *,
    min_interval_seconds: float = YOUTUBE_ENCODE_PROGRESS_INTERVAL_SECONDS,
) -> Callable[[float], None] | None:
    if on_progress is None:
        return None
    state = {"last_at": 0.0}

    def _wrapped(ratio: float) -> None:
        now = time.perf_counter()
        clamped = max(0.0, min(1.0, float(ratio)))
        if clamped < 0.99 and (now - state["last_at"]) < min_interval_seconds:
            return
        state["last_at"] = now
        on_progress(clamped)

    return _wrapped


def _make_job_encode_progress_callback(
    job_id: str,
    loop: asyncio.AbstractEventLoop,
    *,
    progress_min: int,
    progress_max: int,
    message_prefix: str,
) -> Callable[[float], None]:
    def _report(ratio: float) -> None:
        clamped = max(0.0, min(1.0, float(ratio)))
        encode_pct = int(clamped * 100)
        job_progress = progress_min + int(clamped * max(0, progress_max - progress_min))
        _agent_debug_log(
            "H2",
            "server.py:_make_job_encode_progress_callback",
            "encode progress tick",
            {
                "job_id": job_id,
                "ratio": round(clamped, 3),
                "job_progress": job_progress,
                "encode_pct": encode_pct,
            },
        )
        _schedule_upload_job_update(
            loop,
            _update_upload_job(
                job_id,
                progress=job_progress,
                message=f"{message_prefix} {encode_pct}%",
                extra_updates={
                    "encode_progress": encode_pct,
                    "last_heartbeat_at": _safe_iso_now(),
                },
            ),
            context=f"encode_progress job={job_id}",
        )

    return _throttled_encode_progress_callback(_report)


def _transcode_gif_to_h264_mp4(
    *,
    source_path: Path,
    output_path: Path,
    max_height: int,
    fps: int,
    duration_seconds: float | None = None,
    on_progress: Callable[[float], None] | None = None,
) -> None:
    ffmpeg_bin = _resolve_ffmpeg_binary()
    # Single playthrough of the GIF animation (ignore_loop 1). ignore_loop 0 honors Netscape
    # loop=0 (infinite) and can make FFmpeg decode until timeout on heavy GIFs.
    vf = (
        f"scale='min({max_height},iw)':'min({max_height},ih)':"
        "force_original_aspect_ratio=decrease:flags=fast_bilinear,"
        "pad=ceil(iw/2)*2:ceil(ih/2)*2,"
        f"fps={fps},format=yuv420p"
    )
    command = [
        ffmpeg_bin,
        "-nostdin",
        "-y",
        "-loglevel",
        "error",
        "-threads",
        FFMPEG_THREADS,
        "-ignore_loop",
        "1",
        "-i",
        str(source_path),
        "-vf",
        vf,
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        GIF_TRANSCODE_PRESET,
        "-crf",
        GIF_TRANSCODE_CRF,
        "-movflags",
        "+faststart",
        str(output_path),
    ]
    logging.info(
        "GIF transcode starting source=%s output=%s max_height=%s fps=%s timeout=%ss",
        str(source_path),
        str(output_path),
        max_height,
        fps,
        GIF_TRANSCODE_TIMEOUT_SECONDS,
    )
    estimate_seconds = max(1.0, float(duration_seconds or 5.0))
    progress_cb = _throttled_encode_progress_callback(on_progress)
    try:
        completed = _run_ffmpeg_command_with_progress(
            command,
            duration_seconds=estimate_seconds,
            on_progress=progress_cb,
            timeout=GIF_TRANSCODE_TIMEOUT_SECONDS,
        )
    except subprocess.TimeoutExpired as exc:
        stderr_preview = (getattr(exc, "stderr", None) or getattr(exc, "stdout", None) or "").strip()
        logging.error(
            "GIF transcode timed out after %ss source=%s stderr=%s",
            GIF_TRANSCODE_TIMEOUT_SECONDS,
            str(source_path),
            stderr_preview[:800],
        )
        raise HTTPException(
            status_code=500,
            detail=(
                f"GIF conversion timed out after {GIF_TRANSCODE_TIMEOUT_SECONDS} seconds. "
                "Try a smaller GIF, use 2 fps for a static-style upload, or shorten the animation."
            ),
        )
    if completed.returncode != 0:
        raise HTTPException(
            status_code=500,
            detail=f"GIF conversion failed: {(completed.stderr or completed.stdout or 'FFmpeg failed').strip()[:500]}",
        )
    if not output_path.exists() or output_path.stat().st_size <= 0:
        raise HTTPException(status_code=500, detail="GIF conversion produced an empty video.")


async def _get_or_create_gif_mp4_cache(
    image_upload: dict,
    image_path: Path,
    *,
    user_render_fps: int,
    on_gif_encode_progress: Callable[[float], None] | None = None,
) -> tuple[Path, int]:
    """Transcode animated GIF to a loopable H.264 MP4 once; cache path in Mongo + disk."""
    upload_id = str(image_upload.get("id") or "").strip()
    if not upload_id:
        raise HTTPException(status_code=400, detail="Missing image upload id.")

    transcode_settings = await asyncio.to_thread(
        _resolve_gif_transcode_settings,
        source_path=image_path,
        user_render_fps=user_render_fps,
    )
    cache_fps = int(transcode_settings["cache_fps"])
    max_height = int(transcode_settings["max_height"])

    source_sha256 = await asyncio.to_thread(_file_sha256_hex, image_path)
    signature = _gif_cache_signature(
        source_sha256=source_sha256,
        cache_fps=cache_fps,
        max_height=max_height,
    )
    doc = await db.uploads.find_one({"id": upload_id}, {"_id": 0, "derived_video": 1})
    derived = (doc or {}).get("derived_video") if isinstance((doc or {}).get("derived_video"), dict) else {}
    storage_key = str(derived.get("storage_key") or _derived_gif_mp4_storage_key(upload_id))
    if derived.get("cache_signature") == signature and hasattr(media_storage, "root_dir"):
        cached_path = media_storage.root_dir / storage_key
        if cached_path.exists() and cached_path.stat().st_size > 0:
            return cached_path, cache_fps

    if not hasattr(media_storage, "root_dir"):
        raise HTTPException(status_code=500, detail="GIF cache requires local media storage.")
    cache_path = media_storage.root_dir / storage_key
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    meta = _probe_gif_metadata(image_path)
    gif_duration = float(meta.get("duration") or 0)
    nb_frames = int(transcode_settings.get("nb_frames") or 0)
    if gif_duration <= 0 and nb_frames > 0 and cache_fps > 0:
        gif_duration = nb_frames / float(cache_fps)
    gif_duration = max(1.0, min(gif_duration or 8.0, 120.0))

    temp_path = media_storage.create_temp_path(".mp4")
    try:
        await asyncio.to_thread(
            _transcode_gif_to_h264_mp4,
            source_path=image_path,
            output_path=temp_path,
            max_height=max_height,
            fps=cache_fps,
            duration_seconds=gif_duration,
            on_progress=on_gif_encode_progress,
        )
        shutil.move(str(temp_path), str(cache_path))
    except Exception:
        try:
            temp_path.unlink(missing_ok=True)
        except Exception:
            pass
        raise
    finally:
        try:
            if temp_path.exists():
                temp_path.unlink(missing_ok=True)
        except Exception:
            pass

    await db.uploads.update_one(
        {"id": upload_id},
        {
            "$set": {
                "derived_video": {
                    "storage_key": storage_key,
                    "source_sha256": source_sha256,
                    "cache_signature": signature,
                    "cache_version": GIF_CACHE_VERSION,
                    "fps": cache_fps,
                    "user_render_fps": int(user_render_fps),
                    "max_height": max_height,
                    "nb_frames": transcode_settings.get("nb_frames"),
                    "file_size": transcode_settings.get("file_size"),
                    "codec": "libx264",
                    "preset": GIF_TRANSCODE_PRESET,
                    "created_at": _safe_iso_now(),
                },
                "media_kind": "video",
            }
        },
    )
    logging.info(
        "GIF cache created for upload=%s path=%s size=%sB fps=%s max_height=%s",
        upload_id,
        str(cache_path),
        cache_path.stat().st_size if cache_path.exists() else 0,
        cache_fps,
        max_height,
    )
    return cache_path, cache_fps


def _append_ffmpeg_visual_input(
    command: list[str],
    *,
    visual_path: Path,
    visual_kind: str,
    render_fps: str,
    loop_video: bool,
) -> None:
    if loop_video:
        command.extend(["-stream_loop", "-1", "-i", str(visual_path)])
        return
    if visual_kind == "video":
        command.extend(["-i", str(visual_path)])
        return
    command.extend(["-f", "image2", "-loop", "1", "-framerate", render_fps, "-i", str(visual_path)])


def _sniff_audio_format(sample: bytes) -> str | None:
    blob = bytes(sample or b"")
    if not blob:
        return None
    if blob.startswith(b"ID3") or blob[:2] == b"\xff\xfb":
        return ".mp3"
    if blob.startswith(b"RIFF") and blob[8:12] == b"WAVE":
        return ".wav"
    if blob.startswith(b"fLaC"):
        return ".flac"
    if blob.startswith(b"OggS"):
        return ".ogg"
    if len(blob) >= 12 and blob[4:8] == b"ftyp":
        major_brand = blob[8:12]
        if major_brand in {b"M4A ", b"isom", b"mp42", b"mp41", b"M4B "}:
            return ".m4a"
    return None


def _sniff_visual_format(sample: bytes) -> str | None:
    blob = bytes(sample or b"")
    if not blob:
        return None
    if blob.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if blob.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if blob[:4] == b"RIFF" and blob[8:12] == b"WEBP":
        return ".webp"
    if blob.startswith(b"GIF87a") or blob.startswith(b"GIF89a"):
        return ".gif"
    if blob[:4] == b"\x1a\x45\xdf\xa3":
        return ".webm"
    if len(blob) >= 12 and blob[4:8] == b"ftyp":
        major_brand = blob[8:12]
        if major_brand in {b"qt  "}:
            return ".mov"
        if major_brand in {b"isom", b"iso2", b"mp41", b"mp42", b"avc1", b"M4V "}:
            return ".mp4"
    return None


def _assert_content_type_matches(file: UploadFile, *, expected_prefixes: tuple[str, ...]) -> None:
    content_type = str(file.content_type or "").strip().lower()
    if not content_type or content_type == "application/octet-stream":
        return
    if any(content_type.startswith(prefix) for prefix in expected_prefixes):
        return
    raise HTTPException(status_code=400, detail=f"Invalid content type '{content_type}' for this upload.")


def _assert_extension_matches_signature(*, file_ext: str, detected_ext: str, allowed_extensions: list[str], detail_message: str) -> None:
    ext = (file_ext or "").lower()
    if ext not in allowed_extensions:
        raise HTTPException(status_code=400, detail=detail_message)

    compatible_extensions = {
        ".jpg": {".jpg", ".jpeg"},
        ".jpeg": {".jpg", ".jpeg"},
        ".mp4": {".mp4", ".m4v"},
        ".m4v": {".mp4", ".m4v"},
    }
    allowed_matches = compatible_extensions.get(detected_ext, {detected_ext})
    if ext not in allowed_matches:
        raise HTTPException(status_code=400, detail=f"File extension does not match uploaded file contents ({detected_ext}).")


async def llm_chat(
    system_message: str,
    user_message: str,
    temperature: float = 0.7,
    max_tokens: int | None = None,
    provider: str | None = None,
    model: str | None = None,
    user_id: str | None = None,  # For cost tracking
    fallback_provider: str | None = None,
) -> str:
    messages = [
        {"role": "system", "content": system_message},
        {"role": "user", "content": user_message},
    ]
    try:
        client, settings = _get_llm_client(provider_override=provider, model_override=model)
        response = await client.chat.completions.create(
            model=settings["model"],
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            extra_body=_llm_extra_body(settings),
        )
    except Exception as exc:
        if not fallback_provider or fallback_provider == (provider or "").lower():
            raise
        logging.warning("LLM call on %s failed (%s); retrying on %s", provider, exc, fallback_provider)
        client, settings = _get_llm_client(provider_override=fallback_provider)
        response = await client.chat.completions.create(
            model=settings["model"],
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            extra_body=_llm_extra_body(settings),
        )

    # Track usage
    if response.usage:
        await track_llm_usage(
            user_id=user_id,
            usage_type="chat",
            prompt_tokens=response.usage.prompt_tokens,
            completion_tokens=response.usage.completion_tokens
        )

    return (response.choices[0].message.content or "").strip()


async def llm_chat_with_image(
    system_message: str,
    user_message: str,
    image_bytes: bytes,
    image_mime: str,
    temperature: float = 0.5,
    max_tokens: int | None = None,
    provider: str | None = None,
    model: str | None = None,
    user_id: str | None = None,  # For cost tracking
) -> str:
    selected_provider = (provider or os.environ.get("LLM_PROVIDER", "grok")).lower()
    selected_model = model or _get_vision_model_for_provider(selected_provider)
    client, settings = _get_llm_client(provider_override=selected_provider, model_override=selected_model)
    image_b64 = base64.b64encode(image_bytes).decode("utf-8")
    image_url = f"data:{image_mime};base64,{image_b64}"
    payload_messages = [
        {"role": "system", "content": system_message},
        {
            "role": "user",
            "content": [
                {"type": "text", "text": user_message},
                {"type": "image_url", "image_url": {"url": image_url}},
            ],
        },
    ]

    async def _send_request(active_client, active_settings):
        return await active_client.chat.completions.create(
            model=active_settings["model"],
            messages=payload_messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    try:
        response = await _send_request(client, settings)
    except Exception as first_error:
        err_text = str(first_error).lower()
        image_not_supported = (
            "image inputs are not supported" in err_text
            or "does not support image" in err_text
            or "images are not supported" in err_text
            or "invalid request content" in err_text
        )
        model_not_found = (
            "model not found" in err_text
            or "invalid model" in err_text
            or "unknown model" in err_text
            or "client specified an invalid argument" in err_text
        )
        can_fallback_to_openai = (
            selected_provider != "openai" and bool(os.environ.get("OPENAI_API_KEY"))
        )
        should_fallback_to_openai = can_fallback_to_openai and (
            image_not_supported or model_not_found
        )
        if should_fallback_to_openai:
            fallback_model = _get_vision_model_for_provider("openai")
            client, settings = _get_llm_client(
                provider_override="openai",
                model_override=fallback_model
            )
            response = await _send_request(client, settings)
        else:
            raise

    # Track usage
    if response.usage:
        await track_llm_usage(
            user_id=user_id,
            usage_type="vision",
            prompt_tokens=response.usage.prompt_tokens,
            completion_tokens=response.usage.completion_tokens
        )

    return (response.choices[0].message.content or "").strip()


# ============ Models ============
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    is_admin: bool = False
    email: Optional[str] = None
    phone: Optional[str] = None
    reminder_email_enabled: bool = False
    reminder_sms_enabled: bool = False
    reminder_time: str = "12:00"
    reminder_tz: str = "America/Los_Angeles"
    reminder_last_sent: Optional[str] = None
    # New accounts get a placeholder username and pick their producer name on their first visit.
    needs_producer_name: bool = False
    # False for Google-only accounts (Settings asks them to type DELETE instead of a password).
    has_password: bool = True
    # Whether SendMyBeat may email them news (Beat of the Week, announcements). None = never asked,
    # which counts as no. Account emails like password reset don't depend on it.
    email_opt_in: Optional[bool] = None
    email_opt_in_at: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

def _normalize_email(value: Optional[str]) -> Optional[str]:
    """Lowercased, checked email address, or None for blank. Raises ValueError if it's not an address."""
    raw = (value or "").strip()
    if not raw:
        return None
    if len(raw) > 254:
        raise ValueError("That email address is too long.")
    from email_validator import validate_email, EmailNotValidError
    try:
        return validate_email(raw, check_deliverability=False).normalized.lower()
    except EmailNotValidError:
        raise ValueError("Enter a valid email address.")


def _normalize_username(value: Optional[str]) -> str:
    """The username format: lowercase a-z, 0-9, _ . - with no spaces, 3 to 32 characters."""
    normalized = re.sub(r"\s+", "", (value or "").strip().lower())
    if not re.fullmatch(r"[a-z0-9_.-]{3,32}", normalized):
        raise ValueError("Username must be 3-32 chars and use only letters, numbers, ., _, or -.")
    return normalized


def _validate_new_password(value: str) -> str:
    raw = value or ""
    if len(raw) < 8 or len(raw) > 128:
        raise ValueError("Password must be between 8 and 128 characters.")
    if raw.strip() != raw:
        raise ValueError("Password cannot start or end with spaces.")
    return raw


class UserRegister(BaseModel):
    # The website signs up with email and password only; the producer name is picked in the app.
    # Older mobile builds still send a username, and for them the email stays optional.
    username: Optional[str] = None
    password: str
    email: Optional[str] = None

    @field_validator("email")
    @classmethod
    def validate_email_field(cls, value: Optional[str]) -> Optional[str]:
        return _normalize_email(value)

    @field_validator("username")
    @classmethod
    def validate_username(cls, value: Optional[str]) -> Optional[str]:
        if value is None or not value.strip():
            return None
        return _normalize_username(value)

    @model_validator(mode="after")
    def require_email_or_username(self):
        if not self.username and not self.email:
            raise ValueError("Enter your email address.")
        return self

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return _validate_new_password(value)

class UserLogin(BaseModel):
    username: str
    password: str

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        normalized = re.sub(r"\s+", "", (value or "").strip().lower())
        if not normalized:
            raise ValueError("Username is required.")
        return normalized

class ProducerNameRequest(BaseModel):
    name: str = Field(..., max_length=64)
    # The first-run screen's "Email me SendMyBeat news" checkbox (unticked by default).
    # Older app builds don't send it, which leaves the choice unasked.
    email_opt_in: Optional[bool] = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        normalized = re.sub(r"\s+", "", (value or "").strip().lower())
        if not re.fullmatch(r"[a-z0-9_.-]{3,32}", normalized):
            raise ValueError("Use 3 to 32 letters, numbers, dots, dashes or underscores.")
        return normalized


class DeleteAccountRequest(BaseModel):
    # Accounts with a password type it again; everyone types DELETE.
    password: Optional[str] = Field(None, max_length=256)
    confirm: str = Field(..., max_length=32)


class ForgotPasswordRequest(BaseModel):
    # A username or the email on the account.
    identifier: str = Field(..., min_length=1, max_length=254)

class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=20, max_length=200)
    password: str

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return _validate_new_password(value)

class AccountEmailRequest(BaseModel):
    email: Optional[str] = None

    @field_validator("email")
    @classmethod
    def validate_email_field(cls, value: Optional[str]) -> Optional[str]:
        return _normalize_email(value)

class EmailPreferencesRequest(BaseModel):
    email_opt_in: bool


class ReminderSettingsRequest(BaseModel):
    email_enabled: bool = False
    sms_enabled: bool = False
    email: Optional[str] = None
    phone: Optional[str] = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: User

class Description(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    title: str
    content: str
    is_ai_generated: bool = False
    source: Optional[str] = None  # template, generated or ai
    run_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Size caps on what people send: AI and YouTube work scales with these.
ShortText = Annotated[str, Field(max_length=120)]
TagText = Annotated[str, Field(max_length=100)]


class DescriptionCreate(BaseModel):
    title: str = Field(max_length=200)
    content: str = Field(max_length=10000)
    is_ai_generated: bool = False
    source: Optional[Literal["template", "generated", "ai"]] = None
    run_id: Optional[str] = Field(default=None, max_length=64)


class ChapterIn(BaseModel):
    t: float = Field(ge=0, le=36000)
    label: str = Field(max_length=100)


class DescriptionGenerateRequest(BaseModel):
    tag_id: str = Field(max_length=64)
    beat_name: str = Field(default="", max_length=120)
    template_id: Optional[str] = Field(default=None, max_length=64)
    include_chapters: bool = True
    chapters: List[ChapterIn] = Field(default_factory=list, max_length=30)
    bpm: Optional[float] = Field(default=None, ge=20, le=400)
    key: Optional[str] = Field(default=None, max_length=24)
    buy_link: Optional[str] = Field(default=None, max_length=300)

class DescriptionUpdate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    content: Optional[str] = Field(default=None, max_length=10000)

class TagGenerationRequest(BaseModel):
    query: str = Field(max_length=120)
    custom_tags: Optional[List[TagText]] = Field(default_factory=list, max_length=60)  # User's custom tags
    llm_provider: Optional[str] = Field(default=None, max_length=20)  # "openai" or "grok"

class TagHistorySaveRequest(BaseModel):
    query: str = Field(max_length=120)
    tags: List[TagText] = Field(max_length=300)

class TagHistoryUpdateRequest(BaseModel):
    tags: List[TagText] = Field(max_length=300)
    excluded_tags: Optional[List[TagText]] = Field(default_factory=list, max_length=300)
    added_tags: Optional[List[TagText]] = Field(default_factory=list, max_length=300)

class TagJoinRequest(BaseModel):
    queries: List[ShortText] = Field(max_length=3)
    candidate_tags: List[TagText] = Field(max_length=600)
    max_tags: int = Field(default=120, ge=1, le=120)
    llm_provider: Optional[str] = None  # "openai" or "grok"
    enrich_from_sources: bool = True

class TagJoinResponse(BaseModel):
    tags: List[str]


class ProducerImageCleanupResponse(BaseModel):
    scanned_profiles: int
    updated_profiles: int
    failed_profiles: int
    avatars_recompressed: int
    banners_recompressed: int
    legacy_avatars_replaced: int
    avatar_bytes_saved: int
    banner_bytes_saved: int

class TagGenerationResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    query: str
    tags: List[str]
    scored_tags: List[Dict[str, Any]] = Field(default_factory=list)
    excluded_tags: Optional[List[str]] = None
    feedback_summary: Dict[str, int] = Field(default_factory=dict)
    quality_rating: Optional[Literal["good", "fair", "bad"]] = None
    quality_rated_at: Optional[str] = None
    debug: Optional[Dict[str, Any]] = None
    # Set when the run is a copy of a ready-made template (an artist or style slug).
    template_slug: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class TagQualityRequest(BaseModel):
    rating: Literal["good", "fair", "bad"]


class TagDebugResponse(BaseModel):
    id: str
    query: str
    debug: Dict[str, Any]

class YouTubeUploadRequest(BaseModel):
    title: str
    description_id: str
    tags_id: Optional[str] = None
    privacy_status: str = "public"  # public, unlisted, private


class UploadJobResponse(BaseModel):
    id: str
    type: str
    user_id: str
    status: Literal["queued", "processing", "succeeded", "failed"]
    progress: int = 0
    message: str = ""
    result: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    created_at: str
    updated_at: str

class YouTubeConnectionStatus(BaseModel):
    connected: bool
    email: Optional[str] = None
    profile_picture: Optional[str] = None
    name: Optional[str] = None
    playlists_allowed: bool = False
    custom_thumbnails_allowed: Optional[bool] = None  # None until the first try
    upload_allowed: bool = True  # False when Google's grant has no upload access
    stats_allowed: bool = True  # False when the grant can't read the channel (asked for when needed)

class YouTubeAnalyticsResponse(BaseModel):
    channel_name: str
    subscriber_count: int
    total_views: int
    total_videos: int
    recent_videos: List[dict]
    insights: dict  # Contains what_works, needs_improvement, recommendations, growth_strategy

class BeatAnalysisRequest(BaseModel):
    title: str
    tags: List[str]
    description: str = ""
    channel_name: str = ""
    subscriber_count: int = 0
    total_videos: int = 0
    recent_avg_views: int = 0

class BeatAnalysisResponse(BaseModel):
    overall_score: int  # 0-100
    title_score: int
    tags_score: int
    seo_score: int
    strengths: List[str]
    weaknesses: List[str]
    suggestions: List[str]
    predicted_performance: str  # "Poor", "Average", "Good", "Excellent"
    competition_level: Optional[str] = None
    title_diagnosis: Optional[str] = None
    small_channel_strategy: Optional[str] = None
    packaging_priority: Optional[str] = None
    better_title_angles: List[str] = Field(default_factory=list)
    tag_strategy: Optional[str] = None
    channel_stage: Optional[str] = None
    channel_fit: Optional[str] = None

class BeatFixRequest(BaseModel):
    title: str
    tags: List[str]
    description: str = ""
    analysis: BeatAnalysisResponse

class BeatFixResponse(BaseModel):
    title: str
    tags: List[str]
    description: str
    applied_fixes: dict
    notes: Optional[str] = None

class ThumbnailCheckResponse(BaseModel):
    small_size: Optional[Dict[str, Any]] = None  # pixel checks at phone search size, see thumbnail_legibility
    score: int  # 0-100 overall thumbnail quality
    verdict: str
    strengths: List[str]
    issues: List[str]
    suggestions: List[str]
    text_overlay_suggestion: str
    branding_suggestion: str
    ctr_risk: Optional[str] = None
    packaging_priority: Optional[str] = None
    hook_alignment: Optional[str] = None

class GrowthStreak(BaseModel):
    user_id: str
    current_streak: int = 0
    longest_streak: int = 0
    total_days_completed: int = 0
    challenge_start_date: Optional[str] = None
    last_checkin_date: Optional[str] = None
    badges_earned: List[str] = []
    calendar: dict = {}  # date: {status: str, activity: str}

class CheckinResponse(BaseModel):
    success: bool
    message: str
    current_streak: int
    total_days: int
    badge_unlocked: Optional[str] = None

class SubscriptionStatus(BaseModel):
    is_subscribed: bool
    plan: Literal["free", "plus", "max", "pro"]
    daily_credits_remaining: int
    daily_credits_total: int
    upload_credits_remaining: int
    upload_credits_total: int
    resets_at: Optional[str] = None
    monthly_llm_cost_usd: Optional[float] = None
    cost_guardrail_hit: Optional[bool] = None
    # In the free trial: credits are daily (TRIAL_DAILY_*) until trial_ends_at.
    trial: bool = False
    trial_available: bool = False
    trial_ends_at: Optional[str] = None
    # Pro features: copying a pro's style, pro breakdowns, channel analytics, the job queue.
    pro_access: bool = False
    founding_member: bool = False
    founding_spots_left: Optional[int] = None
    plan_version: int = 1
    # "starter" = a free account (daily generations, one-time uploads), "daily" = the trial, "monthly" = a paid plan,
    # "reward" = free Plus from a reward (daily credits, no billing).
    counter: Optional[str] = None
    # Free Plus from a reward (launch week or a 7-day streak). No Stripe subscription behind it.
    reward_plus: bool = False
    reward_kind: Optional[Literal["launch_week", "streak", "beat_battle", "admin"]] = None
    reward_ends_at: Optional[str] = None
    # "plus", or "max" (Pro) for a gifted Pro week such as the beat battle prize.
    reward_plan: Optional[str] = None
    # A time-limited Pro gift from an admin (services/gift_plan.py): "max" while it runs, and when it
    # ends by itself. Not a subscription; billing never sees it.
    gift_plan: Optional[str] = None
    gift_expires_at: Optional[str] = None
    # Days in a row with a tag generation or upload, and the run that earns a free Plus day.
    streak_days: int = 0
    streak_goal: int = 7
    streak_today: bool = False
    streak_reward_available: bool = False

class CheckoutSessionRequest(BaseModel):
    success_url: str = Field(max_length=2000)
    cancel_url: str = Field(max_length=2000)
    # plus = $5/month, max = Pro $10/month, founding = Pro for a year ($40, first 50 people).
    plan: Literal["plus", "max", "founding"] = "plus"
    # Start with the free trial (Plus only, once per account).
    trial: bool = False

class TipRequest(BaseModel):
    amount_cents: int
    success_url: str = Field(max_length=2000)
    cancel_url: str = Field(max_length=2000)

class ThemeGenerateRequest(BaseModel):
    prompt: str = Field(default="", max_length=500)
    mode: str = Field(default="auto", max_length=10)  # "light" | "dark" | "auto"

class ThemeGenerateResponse(BaseModel):
    theme_name: str
    description: str
    variables: Dict[str, str]


class OpsControlsUpdateRequest(BaseModel):
    overload_mode_enabled: Optional[bool] = None
    global_disable_new_heavy_jobs: Optional[bool] = None
    max_queued_jobs: Optional[int] = None
    max_processing_jobs: Optional[int] = None
    max_user_active_jobs: Optional[int] = None
    disabled_features: Optional[Dict[str, bool]] = None
    queue_job_types_when_busy: Optional[Dict[str, bool]] = None
    overload_message: Optional[str] = None


class AdminClearJobsRequest(BaseModel):
    job_type: Optional[str] = "youtube_upload"
    statuses: Optional[List[str]] = None
    user_id: Optional[str] = None


class AdminUsersQuery(BaseModel):
    search: Optional[str] = None
    page: int = 1
    page_size: int = 25


THEME_ALLOWED_VARIABLES = {
    "--bg-primary",
    "--bg-secondary",
    "--bg-tertiary",
    "--text-primary",
    "--text-secondary",
    "--accent-primary",
    "--accent-secondary",
    "--border-color",
    "--card-bg",
    "--shadow",
    "--glow",
}


def _extract_json_object(text: str) -> dict:
    if not text:
        raise ValueError("Empty LLM response")

    candidate = text.strip()

    if "```json" in candidate:
        start = candidate.find("```json") + 7
        end = candidate.find("```", start)
        if end != -1:
            candidate = candidate[start:end].strip()
    elif "```" in candidate:
        start = candidate.find("```") + 3
        end = candidate.find("```", start)
        if end != -1:
            candidate = candidate[start:end].strip()

    if not candidate.startswith("{"):
        match = re.search(r"\{[\s\S]*\}", candidate)
        if match:
            candidate = match.group(0)

    return json.loads(candidate)


def _is_safe_css_value(value: str) -> bool:
    value = (value or "").strip()
    if not value or len(value) > 120:
        return False
    if any(token in value for token in ["{", "}", ";", "@import", "url(", "<", ">"]):
        return False
    return True


def _sanitize_theme_variables(raw_variables: Any) -> Dict[str, str]:
    if not isinstance(raw_variables, dict):
        return {}

    safe: Dict[str, str] = {}
    for key, value in raw_variables.items():
        if key not in THEME_ALLOWED_VARIABLES:
            continue
        if not isinstance(value, str):
            continue
        if not _is_safe_css_value(value):
            continue
        safe[key] = value.strip()
    return safe


def _dedupe_generated_image_results(results: list[dict], k: int, excluded_urls: set[str] | None = None) -> list[dict]:
    deduped: list[dict] = []
    seen = set()
    excluded_urls = excluded_urls or set()
    for item in results:
        url = (item.get("image_url") or "").strip()
        if not url or url in seen or url in excluded_urls:
            continue
        seen.add(url)
        deduped.append(item)
        if len(deduped) >= k:
            break
    return deduped


def _rank_generated_image_result(item: dict) -> tuple:
    source = str(item.get("source") or "").strip().lower()
    query_used = str(item.get("query_used") or "").strip().lower()
    image_url = str(item.get("image_url") or "").strip().lower()
    credit_name = str(item.get("credit_name") or "").strip().lower()
    artist_name = str(item.get("artist") or "").strip().lower()

    base_query = str(item.get("base_query") or "").strip().lower()
    search_mode = str(item.get("search_mode") or "project").strip().lower()
    exact_query_bonus = 0 if (base_query and base_query in query_used) else 1
    artist_exact_bonus = 0 if (base_query and base_query == artist_name) else 1
    portrait_query = any(term in query_used for term in ["portrait", "press photo"])
    cover_query = any(term in query_used for term in ["cover art", "album cover", "album artwork", "type beat cover art"])

    source_rank = {
        "youtube-thumbnails": 0,
        "itunes": 0,
        "serpapi-google-images": 1,
        "pexels": 1,
        "pixabay": 2,
        "bing-images": 3,
        "deezer": 4,
    }.get(source, 5)

    if search_mode == "artist":
        intent_rank = 0 if portrait_query else 1 if artist_exact_bonus == 0 else 2 if cover_query else 3
    else:
        intent_rank = 0 if exact_query_bonus == 0 and cover_query else 1 if exact_query_bonus == 0 else 2 if cover_query else 3

    portrait_penalty = 1 if portrait_query and search_mode != "artist" else 0
    placeholder_penalty = 1 if (
        "placeholder" in image_url
        or "default" in image_url
        or "avatar" in image_url
        or "blank-profile-picture" in image_url
        or "default_profile" in image_url
        or credit_name in {"", "unknown"}
    ) else 0
    spammy_art_penalty = 1 if (
        "produced by" in image_url
        or "type-beat" in image_url
        or "beatstars" in image_url
        or "traktrain" in image_url
    ) else 0
    deezer_artist_penalty = 1 if source == "deezer" else 0

    return (intent_rank, source_rank, placeholder_penalty, spammy_art_penalty, deezer_artist_penalty, portrait_penalty, image_url)


# ============ Subscription Helper Functions ============
def _current_month_key() -> str:
    now = datetime.now(timezone.utc)
    return f"{now.year:04d}-{now.month:02d}"


async def _get_user_monthly_llm_cost(user_id: str) -> float:
    now = datetime.now(timezone.utc)
    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    try:
        result = await db.usage_logs.aggregate([
            {"$match": {"user_id": user_id, "timestamp": {"$gte": start}}},
            {"$group": {"_id": None, "total_cost": {"$sum": "$cost"}}}
        ]).to_list(1)
    except (AttributeError, TypeError):
        return 0.0
    if not result:
        return 0.0
    return float(result[0].get("total_cost") or 0.0)


def _get_paid_plan_limits(plan: str, version: int = PLAN_VERSION) -> dict[str, float | int] | None:
    # Every Plus and Pro subscriber is on the current limits, including people who subscribed
    # before the new pricing (they keep the price they pay). `version` only matters for callers
    # that ask for the old limits explicitly.
    normalized = (plan or "").strip().lower()
    if version >= PLAN_VERSION and normalized in {"plus", "max"}:
        pro = normalized == "max"
        return {
            "ai_credits": PRO_V2_MONTHLY_AI_CREDITS if pro else PLUS_V2_MONTHLY_AI_CREDITS,
            "upload_credits": PRO_V2_MONTHLY_UPLOAD_CREDITS if pro else PLUS_V2_MONTHLY_UPLOAD_CREDITS,
            "llm_cost_cap_usd": MAX_MONTHLY_LLM_COST_CAP_USD if pro else PLUS_MONTHLY_LLM_COST_CAP_USD,
            "estimated_net_revenue_usd": MAX_NET_REVENUE_USD if pro else PLUS_NET_REVENUE_USD,
        }
    if normalized == "plus":
        return {
            "ai_credits": PLUS_MONTHLY_AI_CREDITS,
            "upload_credits": PLUS_MONTHLY_UPLOAD_CREDITS,
            "llm_cost_cap_usd": PLUS_MONTHLY_LLM_COST_CAP_USD,
            "estimated_net_revenue_usd": PLUS_NET_REVENUE_USD,
        }
    if normalized == "max":
        return {
            "ai_credits": MAX_MONTHLY_AI_CREDITS,
            "upload_credits": MAX_MONTHLY_UPLOAD_CREDITS,
            "llm_cost_cap_usd": MAX_MONTHLY_LLM_COST_CAP_USD,
            "estimated_net_revenue_usd": MAX_NET_REVENUE_USD,
        }
    return None


def _is_paid_subscription_status(status: str) -> bool:
    normalized = (status or "").strip().lower()
    return normalized in {"active", "trialing", "past_due"}


def _plan_from_price_ids(price_ids: set[str]) -> str:
    plus_price_id = (os.environ.get("STRIPE_PRICE_ID_PLUS") or os.environ.get("STRIPE_PRICE_ID") or "").strip()
    max_price_id = (os.environ.get("STRIPE_PRICE_ID_MAX") or "").strip()
    pro_ids = {(os.environ.get(k) or "").strip() for k in ("STRIPE_PRICE_ID_PRO_V2", "STRIPE_PRICE_ID_FOUNDING")} - {""}
    if max_price_id and max_price_id in price_ids or pro_ids & price_ids:
        return "max"
    if plus_price_id and plus_price_id in price_ids:
        return "plus"
    return "plus"


def _plan_from_subscription(subscription: dict) -> str:
    """The plan a Stripe subscription is for: from its metadata (set at checkout), else its prices."""
    meta_plan = str(((subscription.get("metadata") or {}).get("plan")) or "").strip().lower()
    if meta_plan == "founding":
        return "max"
    if meta_plan in {"plus", "max"}:
        return meta_plan
    price_ids = {
        str(((item.get("price") or {}).get("id")) or "").strip()
        for item in (((subscription.get("items") or {}).get("data")) or [])
    }
    return _plan_from_price_ids(price_ids - {""})


def _subscription_user_fields(subscription: dict) -> dict:
    """What a Stripe subscription says about the user: plan, status, version, trial, founding."""
    meta = subscription.get("metadata") or {}
    fields: dict[str, Any] = {
        "subscription_status": str(subscription.get("status") or "active").strip().lower(),
        "subscription_plan": _plan_from_subscription(subscription),
    }
    if str(meta.get("plan_version") or "").isdigit():
        fields["plan_version"] = int(meta["plan_version"])
    if str(meta.get("plan") or "").lower() == "founding":
        fields["founding_member"] = True
    trial_end = subscription.get("trial_end")
    if trial_end:
        fields["trial_ends_at"] = datetime.fromtimestamp(int(trial_end), tz=timezone.utc).isoformat()
        fields["trial_used"] = True
    return fields


def _resolve_subscription_plan(user_doc: dict) -> str:
    if not user_doc:
        return "free"
    plan = (user_doc.get("subscription_plan") or "").strip().lower()
    subscription_status = str(user_doc.get("subscription_status") or "").strip().lower()
    has_billing_link = bool(user_doc.get("stripe_subscription_id") or user_doc.get("stripe_customer_id"))

    if plan == "pro":
        plan = "plus"

    if plan in {"plus", "max"} and _is_paid_subscription_status(subscription_status):
        return plan
    if plan in {"plus", "max"} and has_billing_link and subscription_status not in {"cancelled", "canceled", "incomplete_expired"}:
        return plan
    if _is_paid_subscription_status(subscription_status) and has_billing_link:
        return "plus"
    return "free"


def _pick_best_stripe_subscription(subscriptions: list[dict]) -> dict | None:
    if not subscriptions:
        return None

    status_rank = {
        "active": 0,
        "trialing": 1,
        "past_due": 2,
        "unpaid": 3,
        "incomplete": 4,
        "canceled": 5,
        "cancelled": 5,
        "incomplete_expired": 6,
    }

    def sort_key(sub: dict) -> tuple[int, float]:
        status = str(sub.get("status") or "").strip().lower()
        created = float(sub.get("created") or 0)
        return (status_rank.get(status, 50), -created)

    ordered = sorted(subscriptions, key=sort_key)
    return ordered[0] if ordered else None


async def _sync_user_subscription_from_stripe(user_doc: dict) -> dict:
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")

    customer_id = str(user_doc.get("stripe_customer_id") or "").strip()
    subscription_id = str(user_doc.get("stripe_subscription_id") or "").strip()
    email = str(user_doc.get("email") or "").strip()

    if not customer_id and email:
        try:
            customers = stripe.Customer.list(email=email, limit=10)
            matched_customer = next(
                (
                    customer for customer in (customers.data or [])
                    if str(customer.get("email") or "").strip().lower() == email.lower()
                ),
                None,
            )
            if matched_customer:
                customer_id = str(matched_customer.get("id") or "").strip()
        except Exception as exc:
            logging.error(f"Stripe customer lookup failed for user {user_doc.get('id')}: {exc}")

    subscriptions: list[dict] = []
    if subscription_id:
        try:
            subscription = stripe.Subscription.retrieve(subscription_id)
            if subscription:
                subscriptions.append(subscription)
                if not customer_id:
                    customer_id = str(subscription.get("customer") or "").strip()
        except Exception as exc:
            logging.warning(f"Stripe subscription retrieve failed for {subscription_id}: {exc}")

    if customer_id:
        try:
            subscription_list = stripe.Subscription.list(customer=customer_id, status="all", limit=10)
            subscriptions.extend(subscription_list.data or [])
        except Exception as exc:
            logging.error(f"Stripe subscription list failed for customer {customer_id}: {exc}")

    deduped_subscriptions: list[dict] = []
    seen_sub_ids: set[str] = set()
    for subscription in subscriptions:
        sub_id = str(subscription.get("id") or "").strip()
        if not sub_id or sub_id in seen_sub_ids:
            continue
        seen_sub_ids.add(sub_id)
        deduped_subscriptions.append(subscription)

    best_subscription = _pick_best_stripe_subscription(
        [s for s in deduped_subscriptions if not _is_reward_subscription(s)]
    )
    updates: dict[str, Any] = {}
    if customer_id:
        updates["stripe_customer_id"] = customer_id

    if best_subscription:
        best_status = str(best_subscription.get("status") or "").strip().lower()
        updates.update({
            **_subscription_user_fields(best_subscription),
            "stripe_subscription_id": str(best_subscription.get("id") or "").strip() or None,
            "subscription_status": best_status or "active",
        })
    elif customer_id:
        updates.update({
            "subscription_status": "cancelled",
            "subscription_plan": "free",
            "stripe_subscription_id": None,
        })

    if updates:
        await db.users.update_one({"id": user_doc["id"]}, {"$set": updates})

    refreshed = await db.users.find_one({"id": user_doc["id"]})
    return refreshed or user_doc


async def _ensure_plus_usage_month(user_id: str, user_doc: dict) -> dict:
    current_month = _current_month_key()
    stored_month = (user_doc.get("plus_usage_month") or "").strip()
    if stored_month == current_month:
        return user_doc
    await db.users.update_one(
        {"id": user_id},
        {"$set": {
            "plus_usage_month": current_month,
            "plus_monthly_ai_used": 0,
            "plus_monthly_upload_used": 0,
        }}
    )
    user_doc["plus_usage_month"] = current_month
    user_doc["plus_monthly_ai_used"] = 0
    user_doc["plus_monthly_upload_used"] = 0
    return user_doc


async def _daily_usage(user_id: str, user_doc: dict) -> tuple[int, int, str]:
    """Today's generations and uploads (reset at midnight UTC), and when they reset."""
    today = datetime.now(timezone.utc).date()
    usage_date = user_doc.get('daily_usage_date')
    if usage_date:
        if isinstance(usage_date, str):
            usage_date = datetime.fromisoformat(usage_date).date()
        elif isinstance(usage_date, datetime):
            usage_date = usage_date.date()
    if not usage_date or usage_date < today:
        await db.users.update_one(
            {"id": user_id},
            {"$set": {"daily_usage_count": 0, "daily_upload_count": 0, "daily_usage_date": today.isoformat()}},
        )
        credits_used, uploads_used = 0, 0
    else:
        credits_used = int(user_doc.get('daily_usage_count') or 0)
        uploads_used = int(user_doc.get('daily_upload_count') or 0)
    tomorrow = today + timedelta(days=1)
    resets_at = datetime.combine(tomorrow, datetime.min.time(), tzinfo=timezone.utc).isoformat()
    return credits_used, uploads_used, resets_at


def _reward_status_fields(user_doc: dict, real_plan: str) -> dict:
    """Reward Plus and streak fields for the status. Rewards only ever apply on top of Free."""
    reward = rewards_service.active_reward(user_doc) if real_plan == "free" else None
    streak = rewards_service.streak_state(user_doc)
    return {
        "reward_plus": bool(reward),
        "reward_kind": reward["kind"] if reward else None,
        "reward_ends_at": reward["ends_at"] if reward else None,
        "reward_plan": reward["plan"] if reward else None,
        "streak_days": streak["days"],
        "streak_goal": rewards_service.STREAK_GOAL_DAYS,
        "streak_today": streak["today"],
        "streak_reward_available": rewards_service.STREAK_REWARD_ENABLED and real_plan == "free",
    }


async def _record_reward_activity(user_id: str) -> None:
    """A tag generation or upload happened: count today toward the streak, and on every
    STREAK_GOAL_DAYS-th day in a row give a free Plus day to users on Free. Never raises."""
    try:
        days = await rewards_service.record_activity(db, user_id)
        if not rewards_service.streak_reward_due(days):
            return
        user_doc = await db.users.find_one({"id": user_id})
        if not user_doc or _resolve_subscription_plan(user_doc) != "free":
            return
        await rewards_service.grant_plus(
            db, user_id, kind=rewards_service.STREAK,
            duration=timedelta(hours=rewards_service.STREAK_REWARD_HOURS),
        )
        _spawn_reward_stripe_sync(user_id)
    except Exception as exc:
        logging.error(f"Streak reward failed for user {user_id}: {exc}")


# Free rewards (launch week, streak days, beat battle and admin gifts) also show in Stripe: each one
# is a trialing subscription on the user's Stripe customer, ending when the reward ends. It has no
# card, so Stripe cancels it at the end of the trial and nobody is ever charged. The app still
# reads the reward from the user doc; these subscriptions are tagged free_reward=1 and are never
# taken as the user's paid plan (webhooks and the Stripe sync skip them).
REWARD_STRIPE_MIRROR = os.environ.get("REWARD_STRIPE_MIRROR", "true").strip().lower() in {"1", "true", "yes"}
_REWARD_SUB_LIVE = {"trialing", "active", "past_due", "incomplete", "unpaid"}
_reward_sync_tasks: set = set()


def _is_reward_subscription(subscription: Optional[dict]) -> bool:
    return str(((subscription or {}).get("metadata") or {}).get("free_reward") or "") == "1"


async def _ensure_stripe_customer(user_doc: dict) -> Optional[str]:
    customer_id = str(user_doc.get("stripe_customer_id") or "").strip()
    if customer_id:
        return customer_id
    customer = await asyncio.to_thread(
        stripe.Customer.create,
        email=user_doc.get("email") or None,
        name=user_doc.get("producer_name") or user_doc.get("username") or None,
        metadata={"user_id": str(user_doc["id"])},
        idempotency_key=f"reward-customer-{user_doc['id']}",
    )
    customer_id = str(customer["id"])
    await db.users.update_one({"id": user_doc["id"]}, {"$set": {"stripe_customer_id": customer_id}})
    return customer_id


async def _cancel_reward_stripe_subscription(user_id: str) -> None:
    """End the user's reward subscription in Stripe now (they started paying, took the reward
    back, or deleted their account). Never raises."""
    try:
        user_doc = await db.users.find_one({"id": user_id}, {"_id": 0, "reward_stripe_subscription_id": 1})
        sub_id = str((user_doc or {}).get("reward_stripe_subscription_id") or "").strip()
        if not sub_id or not stripe.api_key:
            return
        try:
            subscription = await asyncio.to_thread(stripe.Subscription.retrieve, sub_id)
            if subscription.get("status") in _REWARD_SUB_LIVE:
                await asyncio.to_thread(stripe.Subscription.cancel, sub_id)
        except stripe.error.InvalidRequestError:
            pass  # Already gone.
        await db.users.update_one({"id": user_id}, {"$unset": {"reward_stripe_subscription_id": ""}})
    except Exception as exc:
        logging.error(f"Could not cancel reward subscription for user {user_id}: {exc}")


async def _sync_reward_to_stripe(user_id: str) -> None:
    """Make Stripe match the user's free reward: a trialing subscription to Plus (or Pro) that
    ends when the reward ends, or none. Only for users on Free. Never raises."""
    if not REWARD_STRIPE_MIRROR or not stripe.api_key:
        return
    try:
        user_doc = await db.users.find_one({"id": user_id, "deleted": {"$ne": True}})
        if not user_doc:
            return
        reward = rewards_service.active_reward(user_doc)
        if not reward or _resolve_subscription_plan(user_doc) != "free":
            await _cancel_reward_stripe_subscription(user_id)
            return
        ends_at = datetime.fromisoformat(reward["ends_at"])
        if ends_at.tzinfo is None:
            ends_at = ends_at.replace(tzinfo=timezone.utc)
        trial_end = int(ends_at.timestamp())
        if trial_end - int(datetime.now(timezone.utc).timestamp()) < 120:
            return  # Ends in a moment anyway.
        plan = reward["plan"]
        price_id = await _stripe_price_id(plan)
        metadata = {
            "user_id": str(user_id), "free_reward": "1", "reward": str(reward["kind"]),
            "plan": plan, "plan_version": str(PLAN_VERSION),
        }
        sub_id = str(user_doc.get("reward_stripe_subscription_id") or "").strip()
        if sub_id:
            try:
                subscription = await asyncio.to_thread(stripe.Subscription.retrieve, sub_id)
            except stripe.error.InvalidRequestError:
                subscription = None
            if subscription and subscription.get("status") == "trialing":
                changes: dict[str, Any] = {"trial_end": trial_end, "metadata": metadata, "proration_behavior": "none"}
                item = subscription["items"]["data"][0]
                if str((item.get("price") or {}).get("id") or "") != price_id:
                    changes["items"] = [{"id": item["id"], "price": price_id}]
                await asyncio.to_thread(stripe.Subscription.modify, sub_id, **changes)
                return
        customer_id = await _ensure_stripe_customer(user_doc)
        label = "Pro" if plan == "max" else "Plus"
        subscription = await asyncio.to_thread(
            stripe.Subscription.create,
            customer=customer_id,
            items=[{"price": price_id}],
            trial_end=trial_end,
            trial_settings={"end_behavior": {"missing_payment_method": "cancel"}},
            metadata=metadata,
            description=f"Free {label} reward ({str(reward['kind']).replace('_', ' ')}), no charge",
            idempotency_key=f"reward-sub-{user_id}-{trial_end}",
        )
        await db.users.update_one({"id": user_id}, {"$set": {"reward_stripe_subscription_id": str(subscription["id"])}})
    except Exception as exc:
        logging.error(f"Could not show the reward in Stripe for user {user_id}: {exc}")


def _spawn_reward_stripe_sync(user_id: str) -> None:
    """Run _sync_reward_to_stripe in the background, so a signup or tag run doesn't wait on Stripe."""
    if not REWARD_STRIPE_MIRROR:
        return
    task = asyncio.create_task(_sync_reward_to_stripe(user_id))
    _reward_sync_tasks.add(task)
    task.add_done_callback(_reward_sync_tasks.discard)


async def _backfill_reward_stripe_subscriptions() -> None:
    """At startup: rewards that are running but not in Stripe yet (granted before this existed,
    or Stripe was down) get their Stripe subscription. Never raises."""
    if not REWARD_STRIPE_MIRROR or not stripe.api_key:
        return
    try:
        now_iso = datetime.now(timezone.utc).isoformat()
        cursor = db.users.find(
            {"reward_plus_until": {"$gt": now_iso}, "reward_stripe_subscription_id": {"$exists": False},
             "deleted": {"$ne": True}},
            {"_id": 0, "id": 1},
        ).limit(500)
        async for doc in cursor:
            await _sync_reward_to_stripe(doc["id"])
    except Exception as exc:
        logging.error(f"Reward Stripe backfill failed: {exc}")


async def get_user_subscription_status(user_id: str) -> dict:
    """The user's plan and credits. `counter` says which usage fields their credits come from:
    "monthly" for paid plans, "daily" for the free trial, "starter" for free accounts (daily
    generations plus one-time upload credits)."""
    user_doc = await db.users.find_one({"id": user_id})

    if not user_doc:
        return {
            "is_subscribed": False,
            "credits_remaining": 0,
            "credits_total": FREE_DAILY_AI_CREDITS,
            "upload_credits_remaining": 0,
            "upload_credits_total": FREE_DAILY_UPLOAD_CREDITS,
            "plan": "free",
            "counter": "daily",
            "trial": False,
            "trial_available": False,
            "pro_access": False,
            "monthly_llm_cost_usd": 0.0,
            "cost_guardrail_hit": False,
        }

    # `plan` is the real (paid) plan, from the subscription fields only. A running Pro gift
    # (services/gift_plan.py) raises what the user gets to Pro until gift_plan_expires_at, checked
    # here on every read, so it ends by itself. A paying Pro user is unaffected.
    plan = _resolve_subscription_plan(user_doc)
    gift = gift_plan_service.active_gift(user_doc)
    if gift and gift_plan_service.effective_plan(plan, user_doc) == plan:
        gift = None  # Already on that plan or higher (a paying Pro user).
    gifted_plan = gift["plan"] if gift else None
    version = int(user_doc.get("plan_version") or 1)
    trialing = plan in {"plus", "max"} and str(user_doc.get("subscription_status") or "").lower() == "trialing"
    common = {
        "plan_version": version,
        "founding_member": bool(user_doc.get("founding_member")),
        "trial_ends_at": user_doc.get("trial_ends_at") if trialing else None,
        # Pro features (copying a pro's style, pro breakdowns, channel analytics, the job queue):
        # the $10 plan, a running Pro gift, and admins (by user id) so they can test them.
        # Credits still follow the plan.
        "pro_access": plan == "max" or gifted_plan == "max" or _is_admin_user(user_doc),
        "trial_available": TRIAL_ENABLED and plan == "free" and not user_doc.get("trial_used"),
        "gift_plan": gifted_plan,
        "gift_expires_at": gift["expires_at"] if gift else None,
        **_reward_status_fields(user_doc, plan),
    }

    if plan == "free" and (common.get("reward_plus") or gift):
        # Free Plus from a reward, or a Pro gift: plan features with daily credits. Never changes
        # what a paying user pays, and ends on its own when reward_ends_at / gift_expires_at passes.
        credits_used, uploads_used, resets_at = await _daily_usage(user_id, user_doc)
        # A gifted Pro week (the beat battle prize, or an admin Pro gift) gets Pro features and more daily room.
        gifted_pro = gifted_plan == "max" or common.get("reward_plan") == "max"
        ai_total = rewards_service.REWARD_PRO_DAILY_AI_CREDITS if gifted_pro else rewards_service.REWARD_DAILY_AI_CREDITS
        upload_total = rewards_service.REWARD_PRO_DAILY_UPLOAD_CREDITS if gifted_pro else rewards_service.REWARD_DAILY_UPLOAD_CREDITS
        return {
            **common,
            "is_subscribed": True,
            "plan": "max" if gifted_pro else "plus",
            "pro_access": bool(gifted_pro or common.get("pro_access")),
            "counter": "reward",
            "trial": False,
            "trial_available": False,
            "credits_remaining": max(0, ai_total - credits_used),
            "credits_total": ai_total,
            "upload_credits_remaining": max(0, upload_total - uploads_used),
            "upload_credits_total": upload_total,
            "resets_at": resets_at,
            "monthly_llm_cost_usd": await _get_user_monthly_llm_cost(user_id),
            "cost_guardrail_hit": False,
        }

    if trialing:
        credits_used, uploads_used, resets_at = await _daily_usage(user_id, user_doc)
        return {
            **common,
            "is_subscribed": True,
            "plan": gifted_plan or plan,
            "counter": "daily",
            "trial": True,
            "credits_remaining": max(0, TRIAL_DAILY_AI_CREDITS - credits_used),
            "credits_total": TRIAL_DAILY_AI_CREDITS,
            "upload_credits_remaining": max(0, TRIAL_DAILY_UPLOAD_CREDITS - uploads_used),
            "upload_credits_total": TRIAL_DAILY_UPLOAD_CREDITS,
            "resets_at": resets_at,
            "monthly_llm_cost_usd": await _get_user_monthly_llm_cost(user_id),
            "cost_guardrail_hit": False,
        }

    if plan in {"plus", "max"}:
        user_doc = await _ensure_plus_usage_month(user_id, user_doc)
        ai_used = int(user_doc.get("plus_monthly_ai_used") or 0)
        upload_used = int(user_doc.get("plus_monthly_upload_used") or 0)
        # A paying Plus user with a running Pro gift gets Pro's monthly room until the gift ends.
        limits = _get_paid_plan_limits(gifted_plan or plan) or {}
        llm_cost = await _get_user_monthly_llm_cost(user_id)
        cost_guardrail_hit = llm_cost >= float(limits.get("llm_cost_cap_usd") or 0.0)
        return {
            **common,
            "is_subscribed": True,
            "plan": gifted_plan or plan,
            "counter": "monthly",
            "trial": False,
            "credits_remaining": max(0, int(limits.get("ai_credits") or 0) - ai_used),
            "credits_total": int(limits.get("ai_credits") or 0),
            "upload_credits_remaining": max(0, int(limits.get("upload_credits") or 0) - upload_used),
            "upload_credits_total": int(limits.get("upload_credits") or 0),
            "resets_at": None,
            "monthly_llm_cost_usd": round(llm_cost, 4),
            "cost_guardrail_hit": cost_guardrail_hit,
        }

    # Free: daily generations (reset at midnight UTC) and one-time starter upload credits.
    credits_used, _, resets_at = await _daily_usage(user_id, user_doc)
    uploads_used = int(user_doc.get("free_upload_used") or 0)
    return {
        **common,
        "is_subscribed": False,
        "plan": "free",
        "counter": "starter",
        "trial": False,
        "credits_remaining": max(0, FREE_ACCOUNT_DAILY_AI_CREDITS - credits_used),
        "credits_total": FREE_ACCOUNT_DAILY_AI_CREDITS,
        "upload_credits_remaining": max(0, FREE_STARTER_UPLOAD_CREDITS - uploads_used),
        "upload_credits_total": FREE_STARTER_UPLOAD_CREDITS,
        "resets_at": resets_at,
        "monthly_llm_cost_usd": await _get_user_monthly_llm_cost(user_id),
        "cost_guardrail_hit": False,
    }

def _usage_fields(status: dict) -> tuple[str, str]:
    """(AI field, upload field) a user's credits are counted in."""
    counter = status.get("counter") or ("monthly" if status.get("plan") in {"plus", "max"} else "daily")
    if counter == "monthly":
        return "plus_monthly_ai_used", "plus_monthly_upload_used"
    if counter == "starter":
        return "daily_usage_count", "free_upload_used"
    return "daily_usage_count", "daily_upload_count"


def _paywall_detail(status: dict, what: str) -> dict:
    """The 402 body when credits run out. `code` tells the apps which screen to show."""
    if status.get("plan") == "free":
        if status.get("trial_available"):
            message = f"Start your {TRIAL_DAYS}-day free trial to use {what}."
        elif what != "uploads" and int(status.get("credits_total") or 0) > 0:
            # Every AI feature shares the free account's daily credits.
            message = (f"You've used today's {int(status.get('credits_total') or 0)} free credits. "
                       "You get more tomorrow, or pick a plan to keep going now.")
            return {"message": message, "code": "needs_plan", "resets_at": status.get("resets_at")}
        elif int(status.get("credits_total") or 0) > 0 or int(status.get("upload_credits_total") or 0) > 0:
            message = f"You've used your free {what}. Pick a plan to keep going."
        else:
            message = f"Pick a plan to use {what}."
        return {"message": message, "code": "needs_plan"}
    if status.get("reward_plus") or status.get("counter") == "reward":
        label = "Pro" if status.get("plan") == "max" else "Plus"
        return {"message": f"You've used today's free {label} {what}. More tomorrow, or pick a plan to keep going now.",
                "code": "needs_plan", "resets_at": status.get("resets_at")}
    if status.get("trial"):
        return {"message": f"You've used today's trial {what}. More tomorrow, or start your plan now.", "code": "trial_limit", "resets_at": status.get("resets_at")}
    if status.get("cost_guardrail_hit"):
        if status.get("plan") == "plus":
            return {"message": "You've reached this month's fair-use limit on Plus. Pro has more room.", "code": "needs_pro"}
        return {"message": "You've reached this month's fair-use limit. Contact support if you need more.", "code": "limit"}
    if status.get("plan") == "plus":
        return {"message": f"You've used this month's {what}. Pro has twice as many.", "code": "needs_pro"}
    return {"message": f"You've used this month's {what}. They reset next month.", "code": "limit"}


async def check_and_use_credit(user_id: str, consume: bool = True) -> bool:
    """Check if user has credits and optionally use one. Returns True if allowed."""
    status = await get_user_subscription_status(user_id)
    if status['plan'] == "pro":  # unlimited (set by hand)
        return True
    if status.get("cost_guardrail_hit") or status['credits_remaining'] <= 0:
        return False
    if consume:
        await db.users.update_one({"id": user_id}, {"$inc": {_usage_fields(status)[0]: 1}})
    return True


async def consume_credit(user_id: str) -> None:
    """No-op, kept for existing callers: AI credits are now taken up front by ensure_has_credit
    (one atomic update per queued job) and given back by refund_credit if the job fails."""
    return None


async def _reserve_ai_credit(user_id: str) -> bool:
    """Take one AI credit in a single conditional update, so parallel requests can't all pass
    a check and then spend credits that aren't there."""
    status = await get_user_subscription_status(user_id)  # also resets the daily/monthly counters
    if status.get("plan") == "pro":
        return True
    if status.get("cost_guardrail_hit"):
        return False
    default_limit = FREE_ACCOUNT_DAILY_AI_CREDITS if status.get("plan") == "free" else 0
    field, limit = _usage_fields(status)[0], int(status.get("credits_total", default_limit) or 0)
    if limit <= 0:
        return False
    result = await db.users.update_one(
        {"id": user_id, "$or": [{field: {"$lt": limit}}, {field: {"$exists": False}}]},
        {"$inc": {field: 1}},
    )
    return int(getattr(result, "modified_count", 0) or 0) == 1


async def refund_credit(user_id: str) -> None:
    """Give back a credit taken by ensure_has_credit when the work didn't happen."""
    status = await get_user_subscription_status(user_id)
    if status.get("plan") == "pro":
        return
    field = _usage_fields(status)[0]
    await db.users.update_one({"id": user_id, field: {"$gt": 0}}, {"$inc": {field: -1}})


async def _refund_job_credit(job: dict) -> None:
    if (job.get("payload") or {}).get("credit_reserved") and job.get("user_id"):
        try:
            await refund_credit(str(job["user_id"]))
        except Exception as exc:
            logging.error(f"Could not refund credit for job {job.get('id')}: {exc}")


async def _queue_paid_job(*, current_user: dict, job_type: str, payload: dict, message: str, feature_name: str) -> dict:
    """Take a credit, then queue the job; give the credit back if queueing fails."""
    await ensure_has_credit(current_user["id"], feature_name)
    try:
        return await _create_background_job(
            current_user=current_user,
            job_type=job_type,
            payload={**payload, "credit_reserved": True},
            message=message,
        )
    except Exception:
        await refund_credit(current_user["id"])
        raise

async def check_and_use_upload_credit(user_id: str) -> bool:
    """Check if user has upload credits and use one. Returns True if successful."""
    status = await get_user_subscription_status(user_id)
    if status['plan'] == "pro":
        return True
    if status['upload_credits_remaining'] <= 0:
        return False
    await db.users.update_one({"id": user_id}, {"$inc": {_usage_fields(status)[1]: 1}})
    return True

async def ensure_has_upload_credit(user_id: str) -> None:
    status = await get_user_subscription_status(user_id)
    if status.get("upload_credits_remaining", 0) > 0:
        return
    raise HTTPException(status_code=402, detail=_paywall_detail(status, "uploads"))

async def consume_upload_credit(user_id: str) -> None:
    status = await get_user_subscription_status(user_id)
    if status["plan"] == "pro":
        return
    await db.users.update_one({"id": user_id}, {"$inc": {_usage_fields(status)[1]: 1}})

async def ensure_has_credit(user_id: str, feature_name: str = "generations") -> None:
    """
    Take one credit, or raise HTTPException(402) if none are left.
    The credit is spent now; call refund_credit() if the work then doesn't happen.
    """
    if not await _reserve_ai_credit(user_id):
        status = await get_user_subscription_status(user_id)
        raise HTTPException(status_code=402, detail=_paywall_detail(status, feature_name))


# ============ Auth Helper Functions ============
def create_access_token(user_id: str, username: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRATION)
    to_encode = {"sub": user_id, "username": username, "exp": expire}
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return encoded_jwt


async def _ensure_producer_profile(user_id: str, username: str) -> None:
    """Auto-enroll user into Producer Spotlight profile table if missing."""
    existing = await db.producer_profiles.find_one({"user_id": user_id})
    if existing:
        return
    now = datetime.now(timezone.utc)
    profile = ProducerProfile(
        user_id=user_id,
        username=username or "producer",
        created_at=now,
        updated_at=now,
    )
    await db.producer_profiles.insert_one(profile.model_dump())


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("sub")
        username = payload.get("username")
        if user_id is None or username is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        existing_user = await db.users.find_one(
            {"id": user_id, "deleted": {"$ne": True}},
            {"_id": 0, "id": 1, "username": 1, **last_seen_service.SEEN_FIELDS},
        )
        if not existing_user:
            raise HTTPException(status_code=401, detail="User no longer exists.")
        # First signed-in request of the Pacific day: save last_seen_at / active_days (once a day).
        await last_seen_service.record_seen(db, existing_user)
        return {"id": user_id, "username": username}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def _is_admin_user(user: dict) -> bool:
    # By id only: usernames can be registered by anyone (e.g. after an account is deleted).
    user_id = str(user.get("id") or "").strip()
    return bool(user_id) and user_id in ADMIN_USER_IDS


async def _log_admin_id_hint() -> None:
    """ADMIN_USERNAMES no longer grants admin. Log those users' ids so they can be moved to ADMIN_USER_IDS."""
    if ADMIN_USER_IDS or not ADMIN_USERNAMES:
        return
    try:
        rows = await db.users.find({"username": {"$in": list(ADMIN_USERNAMES)}}, {"_id": 0, "id": 1, "username": 1}).to_list(20)
    except Exception:
        rows = []
    found = ", ".join(f"{r.get('username')}={r.get('id')}" for r in rows) or "none found"
    logging.warning(f"ADMIN_USER_IDS is empty, so nobody is admin. Set ADMIN_USER_IDS in backend/.env. Ids for ADMIN_USERNAMES: {found}")


def _can_view_tag_debug(user: dict) -> bool:
    return _is_admin_user(user)


def _sanitize_tag_generation_doc(doc: Optional[dict], current_user: dict) -> Optional[dict]:
    if not doc:
        return doc
    sanitized = dict(doc)
    if not _can_view_tag_debug(current_user):
        sanitized["debug"] = None
    # Runs saved before score labels existed get them on the way out.
    sanitized["scored_tags"] = [
        entry if not isinstance(entry, dict) or "signals" in entry
        else {**entry, "signals": tag_metrics_service.tag_signals(entry.get("breakdown"))}
        for entry in (sanitized.get("scored_tags") or [])
    ]
    return sanitized


async def _rescore_tags(
    *,
    tags: list[str],
    query: str,
    existing_scored: list[dict[str, Any]] | None = None,
    kept_counts: dict[str, int] | None = None,
    removed_counts: dict[str, int] | None = None,
) -> list[dict[str, Any]]:
    """Scores for a saved tag list, in its order. Tags already scored keep their score; new ones
    are scored on autocomplete demand and relevance (no YouTube API quota)."""
    known = {
        _tag_exact_key(entry.get("tag", "")): entry
        for entry in (existing_scored or [])
        if isinstance(entry, dict) and entry.get("tag")
    }
    new_tags = [tag for tag in tags if _tag_exact_key(tag) not in known]
    if new_tags:
        artist_name = _normalize_artist_query(query)
        beat_tokens = {token for token in _tag_exact_key(query).split() if token and token not in _TAG_NOISE_WORDS}
        try:
            fresh, _ = await tag_metrics_service.score_tags_with_youtube_proxy(
                youtube=None,
                db=db,
                tags_with_sources=[(tag, "custom") for tag in new_tags],
                query=query,
                artist_name=artist_name,
                beat_tokens=beat_tokens,
                relevance_scorer=_score_tag_candidate,
                kept_counts=kept_counts,
                removed_counts=removed_counts,
                demand_lookup=tag_autocomplete_service.autocomplete_demand,
                track_record=await tag_outcomes_service.load_track_record(db, new_tags),
            )
        except Exception as exc:
            logging.warning(f"Rescoring tags failed, using relevance only: {exc}")
            fresh = _score_tag_list(
                tags=new_tags, query=query, artist_name=artist_name, beat_tokens=beat_tokens,
                kept_counts=kept_counts, removed_counts=removed_counts,
            )
        for entry in fresh:
            known[_tag_exact_key(entry.get("tag", ""))] = entry
    return [known[_tag_exact_key(tag)] for tag in tags if _tag_exact_key(tag) in known]


async def _ensure_pro_user(current_user: dict, feature_name: str = "This feature") -> None:
    """Any plan (including the free trial)."""
    sub_status = await get_user_subscription_status(current_user["id"])
    if sub_status.get("plan") not in {"plus", "max"}:
        raise HTTPException(
            status_code=402,
            detail={"message": f"{feature_name} needs a plan.", "code": "needs_plan"},
        )


async def _ensure_pro_access(current_user: dict, feature_name: str = "This feature") -> None:
    """Pro features ($10 plan): copying a pro's style, pro breakdowns, channel analytics."""
    sub_status = await get_user_subscription_status(current_user["id"])
    if not sub_status.get("pro_access"):
        raise HTTPException(status_code=402, detail={"message": f"{feature_name} is part of Pro.", "code": "needs_pro"})


def _safe_iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _stable_json_dumps(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True)


def _build_ai_cache_key(*, namespace: str, user_id: str, payload: dict[str, Any]) -> str:
    payload_hash = hashlib.sha256(_stable_json_dumps(payload).encode("utf-8")).hexdigest()
    return f"{namespace}:v1:{user_id}:{payload_hash}"


def _cache_expiry_iso(ttl_seconds: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(seconds=max(60, int(ttl_seconds)))).isoformat()


async def _get_cached_ai_payload(cache_key: str) -> Optional[dict[str, Any]]:
    now = _safe_iso_now()
    doc = await db.ai_response_cache.find_one(
        {
            "key": cache_key,
            "expires_at": {"$gt": now},
        },
        {"_id": 0, "payload": 1},
    )
    payload = doc.get("payload") if doc else None
    return payload if isinstance(payload, dict) else None


async def _set_cached_ai_payload(
    *,
    cache_key: str,
    cache_type: str,
    user_id: str,
    payload: dict[str, Any],
    ttl_seconds: int,
) -> None:
    now = _safe_iso_now()
    await db.ai_response_cache.update_one(
        {"key": cache_key},
        {
            "$set": {
                "key": cache_key,
                "type": cache_type,
                "user_id": user_id,
                "payload": payload,
                "updated_at": now,
                "expires_at": _cache_expiry_iso(ttl_seconds),
            },
            "$setOnInsert": {
                "created_at": now,
            },
        },
        upsert=True,
    )


async def _find_active_background_job(*, current_user: dict, job_type: str, cache_key: str) -> Optional[dict]:
    try:
        return await db.upload_jobs.find_one(
            {
                "user_id": current_user["id"],
                "type": job_type,
                "status": {"$in": ["queued", "processing"]},
                "payload.cache_key": cache_key,
            },
            {"_id": 0},
            sort=[("created_at", -1)],
        )
    except (AttributeError, TypeError):
        return None


def _default_ops_controls() -> dict[str, Any]:
    return {
        "overload_mode_enabled": False,
        "global_disable_new_heavy_jobs": False,
        "max_queued_jobs": OPS_DEFAULT_MAX_QUEUED_JOBS,
        "max_processing_jobs": OPS_DEFAULT_MAX_PROCESSING_JOBS,
        "max_user_active_jobs": OPS_DEFAULT_MAX_USER_ACTIVE_JOBS,
        "disabled_features": {
            "youtube_upload": False,
            "channel_analytics": False,
            "thumbnail_check": False,
            "tag_generation": False,
            "tag_join": False,
            "beat_analysis": False,
            "beat_fix": False,
        },
        "queue_job_types_when_busy": {
            "youtube_upload": True,
            "channel_analytics": True,
            "thumbnail_check": True,
            "tag_generation": True,
            "tag_join": True,
            "beat_analysis": True,
            "beat_fix": True,
        },
        "overload_message": "Capacity is busy right now. Your request may be queued or temporarily unavailable.",
        "updated_at": None,
    }


def _merge_ops_controls(raw: Optional[dict]) -> dict[str, Any]:
    merged = _default_ops_controls()
    if not isinstance(raw, dict):
        return merged
    for key in ["overload_mode_enabled", "global_disable_new_heavy_jobs", "overload_message"]:
        if key in raw:
            merged[key] = raw[key]
    for key in ["max_queued_jobs", "max_processing_jobs", "max_user_active_jobs"]:
        if isinstance(raw.get(key), int) and raw.get(key) > 0:
            merged[key] = int(raw[key])
    if isinstance(raw.get("disabled_features"), dict):
        merged["disabled_features"].update({k: bool(v) for k, v in raw["disabled_features"].items()})
    if isinstance(raw.get("queue_job_types_when_busy"), dict):
        merged["queue_job_types_when_busy"].update({k: bool(v) for k, v in raw["queue_job_types_when_busy"].items()})
    merged["updated_at"] = raw.get("updated_at")
    return merged


async def _get_ops_controls() -> dict[str, Any]:
    try:
        doc = await db.system_settings.find_one({"key": "ops_controls"}, {"_id": 0, "value": 1, "updated_at": 1})
    except (AttributeError, TypeError):
        return _default_ops_controls()
    value = dict(doc.get("value") or {}) if doc else {}
    if doc and doc.get("updated_at") and "updated_at" not in value:
        value["updated_at"] = doc.get("updated_at")
    return _merge_ops_controls(value)


async def _set_ops_controls(update_request: OpsControlsUpdateRequest) -> dict[str, Any]:
    existing = await _get_ops_controls()
    next_value = _merge_ops_controls(existing)
    payload = update_request.model_dump(exclude_none=True)
    for key, value in payload.items():
        if key in {"disabled_features", "queue_job_types_when_busy"} and isinstance(value, dict):
            next_value[key].update({k: bool(v) for k, v in value.items()})
        else:
            next_value[key] = value
    next_value["updated_at"] = _safe_iso_now()
    await db.system_settings.update_one(
        {"key": "ops_controls"},
        {"$set": {"key": "ops_controls", "value": next_value, "updated_at": next_value["updated_at"]}},
        upsert=True,
    )
    return next_value


async def _get_background_job_stats() -> dict[str, Any]:
    pipeline = [
        {"$group": {"_id": "$status", "count": {"$sum": 1}}},
    ]
    try:
        rows = await db.upload_jobs.aggregate(pipeline).to_list(None)
        failed_recent = await db.upload_jobs.count_documents(
            {
                "status": "failed",
                "updated_at": {"$gte": (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()},
            }
        )
        oldest_queued = await db.upload_jobs.find_one(
            {"status": "queued"},
            {"_id": 0, "created_at": 1, "type": 1},
            sort=[("created_at", 1)],
        )
    except (AttributeError, TypeError):
        rows = []
        failed_recent = 0
        oldest_queued = None
    counts = {str(row.get("_id") or ""): int(row.get("count") or 0) for row in rows}
    queued = counts.get("queued", 0)
    processing = counts.get("processing", 0)
    return {
        "queued": queued,
        "processing": processing,
        "succeeded": counts.get("succeeded", 0),
        "failed": counts.get("failed", 0),
        "failed_last_hour": int(failed_recent),
        "oldest_queued_job": oldest_queued,
    }


async def _build_health_snapshot() -> dict[str, Any]:
    now = _safe_iso_now()
    controls = await _get_ops_controls()
    job_stats = await _get_background_job_stats()
    db_ok = True
    db_error = None
    try:
        await db.command("ping")
    except Exception as exc:
        db_ok = False
        db_error = str(exc)

    queue_depth = int(job_stats.get("queued") or 0)
    processing = int(job_stats.get("processing") or 0)
    status = "healthy"
    readiness = True
    warnings: list[str] = []

    if not db_ok:
        status = "unhealthy"
        readiness = False
        warnings.append("Database ping failed.")
    elif queue_depth >= OPS_HEALTH_FAIL_QUEUE_DEPTH:
        status = "degraded"
        readiness = False
        warnings.append("Queued jobs exceeded fail threshold.")
    elif queue_depth >= OPS_HEALTH_WARN_QUEUE_DEPTH or processing >= controls["max_processing_jobs"]:
        status = "degraded"
        warnings.append("Background job load is elevated.")

    if controls.get("overload_mode_enabled"):
        warnings.append("Manual overload mode is enabled.")

    return {
        "status": status,
        "ready": readiness,
        "timestamp": now,
        "db": {"ok": db_ok, "error": db_error},
        "jobs": job_stats,
        "controls": controls,
        "warnings": warnings,
    }


def _prune_action_bucket(bucket_key: str, *, window_seconds: int) -> list[float]:
    now_ts = datetime.now(timezone.utc).timestamp()
    window_start = now_ts - window_seconds
    timestamps = [ts for ts in _action_rate_limit_buckets.get(bucket_key, []) if ts >= window_start]
    _action_rate_limit_buckets[bucket_key] = timestamps
    return timestamps


def _enforce_upload_rate_limit(user_id: str) -> None:
    """File uploads take disk space: at most 30 every 10 minutes per account."""
    _enforce_action_rate_limit(
        f"file_upload:{user_id}", limit=30, window_seconds=600,
        detail_message="Too many uploads. Please wait a few minutes.",
    )


def _enforce_action_rate_limit(bucket_key: str, *, limit: int, window_seconds: int, detail_message: str) -> None:
    timestamps = _prune_action_bucket(bucket_key, window_seconds=window_seconds)
    if len(timestamps) >= limit:
        raise HTTPException(status_code=429, detail=detail_message)
    timestamps.append(datetime.now(timezone.utc).timestamp())
    _action_rate_limit_buckets[bucket_key] = timestamps


_QUEUE_LOAD_CACHE_SECONDS = 5.0
_queue_load_cache: dict[str, Any] = {"at": 0.0, "value": None}


async def _get_queue_load() -> dict[str, int]:
    """Queued/processing counts for the overload check on every job submit.

    Two indexed counts, cached for a few seconds. The admin dashboard still uses
    _get_background_job_stats, which groups every job ever stored and is too slow to run on
    each request once the jobs collection is large.
    """
    now = time.monotonic()
    cached = _queue_load_cache.get("value")
    if cached is not None and (now - float(_queue_load_cache.get("at") or 0.0)) < _QUEUE_LOAD_CACHE_SECONDS:
        return cached
    try:
        queued, processing = await asyncio.gather(
            db.upload_jobs.count_documents({"status": "queued"}),
            db.upload_jobs.count_documents({"status": "processing"}),
        )
    except (AttributeError, TypeError):
        queued, processing = 0, 0
    value = {"queued": int(queued or 0), "processing": int(processing or 0)}
    _queue_load_cache["at"] = now
    _queue_load_cache["value"] = value
    return value


async def _guard_heavy_feature(
    *,
    current_user: dict,
    feature_key: str,
    job_type: str | None = None,
    queue_allowed_when_busy: bool = True,
) -> None:
    controls = await _get_ops_controls()
    disabled_features = controls.get("disabled_features") or {}
    if disabled_features.get(feature_key):
        raise HTTPException(status_code=503, detail={"message": f"{feature_key.replace('_', ' ').title()} is temporarily disabled.", "code": "feature_disabled"})

    if controls.get("global_disable_new_heavy_jobs") and job_type:
        raise HTTPException(status_code=503, detail={"message": controls.get("overload_message"), "code": "heavy_jobs_disabled"})

    job_stats = await _get_queue_load()
    if job_type in QUICK_JOB_TYPES:
        # A quick check runs beside whatever else the producer has going (an upload, a tag
        # run). It only waits for an earlier check of the same kind, so checks can't pile up.
        try:
            same_kind_active = await db.upload_jobs.count_documents(
                {
                    "user_id": current_user["id"],
                    "type": job_type,
                    "status": {"$in": ["queued", "processing"]},
                }
            )
        except (AttributeError, TypeError):
            same_kind_active = 0
        if same_kind_active >= 1:
            raise HTTPException(
                status_code=429,
                detail={"message": "Your last check is still running. It'll be done in a moment.", "code": "check_already_running"},
            )
    elif job_type:
        try:
            user_active_jobs = await db.upload_jobs.count_documents(
                {
                    "user_id": current_user["id"],
                    "status": {"$in": ["queued", "processing"]},
                    # Quick checks don't count toward the one-job-at-a-time rule.
                    "type": {"$nin": sorted(QUICK_JOB_TYPES)},
                }
            )
        except (AttributeError, TypeError):
            user_active_jobs = 0
        max_jobs = int(controls.get("max_user_active_jobs") or OPS_DEFAULT_MAX_USER_ACTIVE_JOBS)
        if user_active_jobs >= max_jobs:
            raise HTTPException(status_code=429, detail={"message": "You already have too many active jobs running. Wait for one to finish.", "code": "too_many_active_jobs"})
        if user_active_jobs >= BASIC_MAX_ACTIVE_JOBS and not (await get_user_subscription_status(current_user["id"])).get("pro_access"):
            raise HTTPException(
                status_code=429,
                detail={"message": "One job runs at a time on your plan; Pro queues them. Wait for this one to finish.", "code": "needs_pro"},
            )

    queue_too_busy = int(job_stats.get("queued") or 0) >= int(controls.get("max_queued_jobs") or OPS_DEFAULT_MAX_QUEUED_JOBS)
    processing_too_busy = int(job_stats.get("processing") or 0) >= int(controls.get("max_processing_jobs") or OPS_DEFAULT_MAX_PROCESSING_JOBS)
    if queue_too_busy or processing_too_busy or controls.get("overload_mode_enabled"):
        if job_type and queue_allowed_when_busy and controls.get("queue_job_types_when_busy", {}).get(job_type, True):
            return
        raise HTTPException(
            status_code=503,
            detail={
                "message": controls.get("overload_message"),
                "code": "capacity_busy",
                "queued_jobs": job_stats.get("queued"),
                "processing_jobs": job_stats.get("processing"),
            },
        )


def _merge_typed_and_run_tags(typed_tags: list[str] | None, run_tags: list[str] | None) -> list[str]:
    """Typed tags first, then a tag run's, without repeats (any case), within the tag limits."""
    merged: list[str] = []
    seen: set[str] = set()
    for tag in [*(typed_tags or []), *(run_tags or [])]:
        if not isinstance(tag, str):
            continue
        key = " ".join(tag.strip().lower().split())
        if not key or key in seen:
            continue
        seen.add(key)
        merged.append(tag)
    return _clean_youtube_tags(merged)


def _clean_youtube_tags(raw_tags: list[str] | None) -> list[str]:
    tags: list[str] = []
    total_chars = 0
    for tag in raw_tags or []:
        cleaned_tag = str(tag or "").strip().replace('"', '').replace("'", '')
        if not cleaned_tag or len(cleaned_tag) > 30:
            continue
        tag_length = len(cleaned_tag) + 2
        if total_chars + tag_length > 450:
            break
        tags.append(cleaned_tag)
        total_chars += tag_length
    return tags


def _normalize_render_fps(render_fps: Any) -> int:
    if render_fps is None or (isinstance(render_fps, str) and not str(render_fps).strip()):
        return YOUTUBE_RENDER_FPS_DEFAULT
    try:
        value = int(float(str(render_fps).strip()))
    except (TypeError, ValueError):
        return YOUTUBE_RENDER_FPS_DEFAULT
    value = YOUTUBE_RENDER_FPS_LEGACY_ALIASES.get(value, value)
    if value not in YOUTUBE_RENDER_FPS_ALLOWED:
        allowed = ", ".join(str(item) for item in sorted(YOUTUBE_RENDER_FPS_ALLOWED))
        raise HTTPException(status_code=400, detail=f"render_fps must be one of: {allowed}.")
    return value


def _resolve_payload_render_fps(payload: dict[str, Any]) -> int:
    return _normalize_render_fps(payload.get("render_fps", YOUTUBE_RENDER_FPS_DEFAULT))


def _resolve_ffmpeg_mux_fps(payload: dict[str, Any]) -> int:
    """FFmpeg output fps. GIF jobs set mux_fps (10–15); static stills always encode at 2."""
    mux = payload.get("mux_fps")
    if mux is not None:
        try:
            value = int(mux)
        except (TypeError, ValueError):
            value = None
        if value is not None and 2 <= value <= 60:
            return value
    return _resolve_payload_render_fps(payload)


def _safe_visualizer_hex_color(value: Any, fallback: str = "ffffff") -> str:
    raw = str(value or "").strip().lstrip("#")
    return raw.lower() if re.fullmatch(r"[0-9a-fA-F]{6}", raw or "") else fallback


def _normalize_visualizer_payload(enabled: Any, settings_raw: Any) -> dict[str, Any]:
    # Upload Studio visualizers are rendered in the browser and uploaded as a baked
    # visual loop. The backend must not synthesize a different FFmpeg waveform.
    enabled_bool = str(enabled).strip().lower() in {"1", "true", "yes", "on"}
    if isinstance(enabled, bool):
        enabled_bool = enabled
    settings: dict[str, Any] = {}
    if isinstance(settings_raw, dict):
        settings = settings_raw
    elif isinstance(settings_raw, str) and settings_raw.strip():
        try:
            parsed = json.loads(settings_raw)
            if isinstance(parsed, dict):
                settings = parsed
        except json.JSONDecodeError:
            settings = {}
    mode = str(settings.get("mode") or "circle").strip().lower()
    if mode not in {"circle", "monstercat"}:
        mode = "circle"
    try:
        intensity = float(settings.get("intensity", 1.0))
    except (TypeError, ValueError):
        intensity = 1.0
    intensity = max(0.25, min(2.0, intensity))
    try:
        background_opacity = float(settings.get("backgroundOpacity", 1.0))
    except (TypeError, ValueError):
        background_opacity = 1.0
    background_opacity = max(0.1, min(1.0, background_opacity))
    return {
        "enabled": False,
        "requested": enabled_bool,
        "mode": mode,
        "spectrum_color": _safe_visualizer_hex_color(settings.get("spectrumColor")),
        "intensity": intensity,
        "opacity": max(0.2, min(0.95, 0.34 + (intensity * 0.28))),
        "cover_opacity": background_opacity,
    }


def _apply_render_mux_fps(
    render_payload: dict[str, Any],
    *,
    user_render_fps: int,
    static_still: bool,
    is_gif_visual: bool,
    gif_mux_fps: int | None,
) -> bool:
    """Set mux_fps on render_payload when needed. Returns True if static still was capped to 2fps."""
    if is_gif_visual and gif_mux_fps is not None:
        render_payload["mux_fps"] = gif_mux_fps
        return False
    if static_still and user_render_fps > STATIC_STILL_ENCODE_FPS:
        render_payload["mux_fps"] = STATIC_STILL_ENCODE_FPS
        return True
    return False


def _youtube_render_timeout_seconds(audio_duration_seconds: float, mux_fps: int) -> int:
    """Scale subprocess timeout with track length and mux rate (small VPS-safe estimate)."""
    duration = max(1.0, float(audio_duration_seconds or 1.0))
    fps = max(1, int(mux_fps or 2))
    floor = max(120, YOUTUBE_RENDER_TIMEOUT_SECONDS)
    ceiling = max(floor, YOUTUBE_RENDER_TIMEOUT_MAX_SECONDS)
    estimate = int(duration * fps * 0.1) + 90
    return max(floor, min(estimate, ceiling))


def _log_youtube_render_timeout_configuration() -> None:
    logger.info(
        "YouTube render timeouts: YOUTUBE_RENDER_TIMEOUT_SECONDS=%s "
        "YOUTUBE_RENDER_TIMEOUT_MAX_SECONDS=%s JOB_FFMPEG_STAGE_TIMEOUT_SECONDS=%s "
        "GIF_TRANSCODE_TIMEOUT_SECONDS=%s JOB_WORKER_HEARTBEAT_DEAD_SECONDS=%s",
        YOUTUBE_RENDER_TIMEOUT_SECONDS,
        YOUTUBE_RENDER_TIMEOUT_MAX_SECONDS,
        JOB_FFMPEG_STAGE_TIMEOUT_SECONDS,
        GIF_TRANSCODE_TIMEOUT_SECONDS,
        JOB_WORKER_HEARTBEAT_DEAD_SECONDS,
    )
    if YOUTUBE_RENDER_TIMEOUT_SECONDS < 600:
        logger.warning(
            "YOUTUBE_RENDER_TIMEOUT_SECONDS=%s is below 600; long static/GIF encodes may fail "
            "before JOB_FFMPEG_STAGE_TIMEOUT_SECONDS. Set YOUTUBE_RENDER_TIMEOUT_SECONDS=600 in production.",
            YOUTUBE_RENDER_TIMEOUT_SECONDS,
        )


IMAGE_SCALE_MIN = 0.05
IMAGE_SCALE_MAX = 5.0


def _normalize_upload_render_settings(
    aspect_ratio: str,
    image_scale: float,
    image_scale_x: float | None,
    image_scale_y: float | None,
    image_pos_x: float,
    image_pos_y: float,
    image_rotation: float,
    background_color: str,
    render_fps: Any = None,
    image_flip_h: bool = False,
    image_flip_v: bool = False,
    image_pos_mode: str = "art",
) -> dict[str, Any]:
    safe_aspect_ratio = (aspect_ratio or "16:9").strip()
    aspect_map = {
        "16:9": (1920, 1080),
        "1:1": (1080, 1080),
        "9:16": (1080, 1920),
        "4:5": (1080, 1350),
    }
    if safe_aspect_ratio not in aspect_map:
        raise HTTPException(status_code=400, detail="Invalid aspect_ratio. Use 16:9, 1:1, 9:16, or 4:5.")

    scale_x = image_scale_x if image_scale_x is not None else image_scale
    scale_y = image_scale_y if image_scale_y is not None else image_scale
    # Free transform lets you stretch and squash each axis, so the range is wide.
    if not IMAGE_SCALE_MIN <= scale_x <= IMAGE_SCALE_MAX:
        raise HTTPException(status_code=400, detail=f"image_scale_x must be between {IMAGE_SCALE_MIN} and {IMAGE_SCALE_MAX}.")
    if not IMAGE_SCALE_MIN <= scale_y <= IMAGE_SCALE_MAX:
        raise HTTPException(status_code=400, detail=f"image_scale_y must be between {IMAGE_SCALE_MIN} and {IMAGE_SCALE_MAX}.")
    # "frame": position is the image centre's offset from the frame centre, in half-frames (what the
    # editor shows). "art" is the older meaning (in half the image's own size), kept for old clients.
    safe_pos_mode = "frame" if str(image_pos_mode or "").strip().lower() == "frame" else "art"
    pos_limit = 2.0 if safe_pos_mode == "frame" else 1.0
    if not -pos_limit <= image_pos_x <= pos_limit:
        raise HTTPException(status_code=400, detail=f"image_pos_x must be between -{pos_limit:g} and {pos_limit:g}.")
    if not -pos_limit <= image_pos_y <= pos_limit:
        raise HTTPException(status_code=400, detail=f"image_pos_y must be between -{pos_limit:g} and {pos_limit:g}.")
    if not -180.0 <= image_rotation <= 180.0:
        raise HTTPException(status_code=400, detail="image_rotation must be between -180 and 180 degrees.")

    safe_background_color = (background_color or "black").strip().lower()
    if safe_background_color.startswith("scene:"):
        # Animated scenes are baked into the visual in the browser; render on plain black.
        safe_background_color = "black"
    if safe_background_color in ("blur", "blurred", "image"):
        safe_background_mode = "blurred"
        safe_background_color = "black"
    elif safe_background_color in ("black", "white"):
        safe_background_mode = safe_background_color
    else:
        raise HTTPException(status_code=400, detail="background_color must be black, white, or blurred.")

    return {
        "aspect_ratio": safe_aspect_ratio,
        "target_w": aspect_map[safe_aspect_ratio][0],
        "target_h": aspect_map[safe_aspect_ratio][1],
        "image_scale": float(image_scale),
        "image_scale_x": float(scale_x),
        "image_scale_y": float(scale_y),
        "image_pos_x": float(image_pos_x),
        "image_pos_y": float(image_pos_y),
        "image_rotation": float(image_rotation),
        "image_flip_h": bool(image_flip_h),
        "image_flip_v": bool(image_flip_v),
        "image_pos_mode": safe_pos_mode,
        "background_color": safe_background_color,
        "background_mode": safe_background_mode,
        "render_fps": _normalize_render_fps(render_fps),
    }


def _sanitize_upload_job_doc(doc: Optional[dict]) -> Optional[dict]:
    return background_job_service.sanitize_job_doc(doc)


async def _update_upload_job(
    job_id: str,
    *,
    status: str | None = None,
    progress: int | None = None,
    message: str | None = None,
    result: dict | None = None,
    error: str | None = None,
    extra_updates: dict[str, Any] | None = None,
) -> None:
    await background_job_service.update_job(
        job_id,
        status=status,
        progress=progress,
        message=message,
        result=result,
        error=error,
        extra_updates=extra_updates,
    )
    if status in {"succeeded", "failed"}:
        asyncio.create_task(_notify_job_finished(job_id, status))


# Phone notifications when a job finishes, so you can leave the app while it works. Sent through
# Expo's push service to every device you've signed in on; the app hides them while it's open.
EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
JOB_NOTIFICATIONS = {
    "tag_generation": ("Your tags are ready", "Tag generation failed"),
    "tag_join": ("Your tags are merged", "Merging tags failed"),
    "youtube_upload": ("Your beat is on YouTube", "Your YouTube upload failed"),
    "channel_analytics": ("Your channel analysis is ready", "Channel analysis failed"),
    "beat_analysis": ("Your beat analysis is ready", "Beat analysis failed"),
    "beat_fix": ("Your beat fixes are ready", "Beat fixes failed"),
    "thumbnail_check": ("Your thumbnail check is ready", "Thumbnail check failed"),
    "plan_assist": ("Your plan draft is ready", "The plan agent couldn't finish"),
}


def _job_notification(job: dict, status: str) -> tuple[str, str]:
    done, failed = JOB_NOTIFICATIONS.get(job.get("type") or "", ("Your job is done", "Your job failed"))
    # Error details can mention internals and show on a lock screen; keep them in the app.
    return (done, "Tap to open SendMyBeat.") if status == "succeeded" else (failed, "Tap to see what happened.")


async def _notify_job_finished(job_id: str, status: str) -> None:
    try:
        job = await _get_background_job(job_id)
        if not job or not job.get("user_id"):
            return
        tokens = [d["token"] async for d in db.push_tokens.find({"user_id": job["user_id"]}, {"token": 1})]
        if not tokens:
            return
        title, body = _job_notification(job, status)
        messages = [
            {"to": t, "title": title, "body": body, "sound": "default",
             "data": {"job_id": job_id, "type": job.get("type"), "status": status}}
            for t in tokens
        ]
        res = await asyncio.to_thread(requests.post, EXPO_PUSH_URL, json=messages, timeout=10)
        # Forget devices Expo says are gone (app deleted, notifications turned off for good).
        for token, ticket in zip(tokens, (res.json() or {}).get("data") or []):
            if (ticket.get("details") or {}).get("error") == "DeviceNotRegistered":
                await db.push_tokens.delete_one({"token": token})
    except Exception as exc:
        logging.warning("Job notification failed for %s: %s", job_id, exc)


class JobCancelledError(Exception):
    pass


async def _get_background_job(job_id: str) -> dict | None:
    return await background_job_service.get_job(job_id)


async def _touch_upload_job_heartbeat(
    job_id: str,
    *,
    message: str | None = None,
    progress: int | None = None,
) -> None:
    await background_job_service.touch_heartbeat(
        job_id,
        message=message,
        progress=progress,
    )


def _job_cancel_error_code(cancelled_by: Optional[str]) -> str:
    """USER_CANCELLED when the job's owner pressed Cancel, ADMIN_CANCELLED for an admin clear or
    an older job that has no record of who asked."""
    return "USER_CANCELLED" if str(cancelled_by or "").strip().lower() == "user" else "ADMIN_CANCELLED"


async def _assert_job_not_cancel_requested(job_id: str, *, stage: str) -> None:
    job_doc = await _get_background_job(job_id)
    if job_doc and job_doc.get("cancel_requested"):
        raise JobCancelledError(f"Job was cancelled during stage '{stage}'.")


async def _job_heartbeat_loop(job_id: str) -> None:
    """Refresh last_heartbeat_at without clobbering stage-specific progress/message."""
    while True:
        job_doc = await _get_background_job(job_id)
        if not job_doc or job_doc.get("status") != "processing":
            break
        stage = str(job_doc.get("stage") or "").strip()
        hb_progress = int(job_doc.get("progress") or 0)
        await _touch_upload_job_heartbeat(
            job_id,
            message=str(job_doc.get("message") or "Processing..."),
            progress=hb_progress,
        )
        _agent_debug_log(
            "H3",
            "server.py:_job_heartbeat_loop",
            "heartbeat mirrored job state",
            {
                "job_id": job_id,
                "stage": stage or "unknown",
                "progress": hb_progress,
                "encode_progress": job_doc.get("encode_progress"),
            },
        )
        logger.info(
            "Job heartbeat job=%s stage=%s progress=%s message=%r",
            job_id,
            stage or "unknown",
            int(job_doc.get("progress") or 0),
            str(job_doc.get("message") or "")[:120],
        )
        await asyncio.sleep(HEARTBEAT_INTERVAL_SECONDS)


async def _job_watchdog_loop() -> None:
    stage_timeouts = {
        "gif_transcode": JOB_GIF_TRANSCODE_STAGE_TIMEOUT_SECONDS,
        "ffmpeg_render": JOB_FFMPEG_STAGE_TIMEOUT_SECONDS,
        "youtube_upload": JOB_YOUTUBE_STAGE_TIMEOUT_SECONDS,
    }
    while True:
        try:
            result = await background_job_service.run_watchdog_pass(
                default_timeout_seconds=JOB_STAGE_TIMEOUT_SECONDS,
                stage_timeouts=stage_timeouts,
                worker_dead_seconds=JOB_WORKER_HEARTBEAT_DEAD_SECONDS,
            )
            if result.get("requeued") or result.get("failed"):
                logger.warning(
                    "Job watchdog acted on stale jobs: requeued=%s failed=%s",
                    result.get("requeued", 0),
                    result.get("failed", 0),
                )
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.error("Background job watchdog error: %s", str(exc))
        await asyncio.sleep(JOB_WATCHDOG_INTERVAL_SECONDS)


async def _claim_next_background_job() -> dict | None:
    return await background_job_service.claim_next_job()


async def _requeue_stale_background_jobs() -> None:
    await background_job_service.requeue_stale_jobs()


async def _process_background_job(job: dict) -> None:
    await background_job_service.process_job(job)


async def _background_job_worker_loop() -> None:
    await background_job_service.worker_loop()


_render_slots: asyncio.Semaphore | None = None


def _get_render_slots() -> asyncio.Semaphore:
    """Caps concurrent FFmpeg renders across media lane slots (see FFMPEG_RENDER_CONCURRENCY)."""
    global _render_slots
    if _render_slots is None:
        _render_slots = asyncio.Semaphore(FFMPEG_RENDER_CONCURRENCY)
    return _render_slots


def _configure_thread_pool() -> None:
    from concurrent.futures import ThreadPoolExecutor

    asyncio.get_running_loop().set_default_executor(
        ThreadPoolExecutor(max_workers=ASYNC_THREAD_POOL_SIZE, thread_name_prefix="smb-io")
    )


async def _youtube_upload_slots_full() -> bool:
    """True when queued uploads already cover what is left of today's YouTube upload allowance."""
    left = await youtube_quota_service.uploads_left(db)
    if left <= 0:
        return True
    try:
        queued = await db.upload_jobs.count_documents({"status": "queued", "type": "youtube_upload"})
    except (AttributeError, TypeError):
        queued = 0
    return int(queued or 0) >= left


def _start_background_job_workers() -> list[asyncio.Task]:
    """Two lanes over the same Mongo queue.

    - media lane: CPU-heavy jobs (FFmpeg render + YouTube upload), MEDIA_JOB_WORKER_CONCURRENCY
      at a time (default 1, so a small box never runs two encodes at once).
    - light lane: everything else (LLM and API calls that mostly wait on the network),
      LIGHT_JOB_WORKER_CONCURRENCY at a time (default 3).

    Before this, one loop ran every job in turn, so a 10-minute render + upload made every
    other user's tag generation wait behind it.
    """
    tasks: list[asyncio.Task] = []
    for index in range(max(1, MEDIA_JOB_WORKER_CONCURRENCY)):
        tasks.append(asyncio.create_task(
            background_job_service.worker_loop(job_types=MEDIA_JOB_TYPES, lane=f"media-{index}")
        ))
    for index in range(max(1, LIGHT_JOB_WORKER_CONCURRENCY)):
        tasks.append(asyncio.create_task(
            background_job_service.worker_loop(exclude_types=MEDIA_JOB_TYPES, lane=f"light-{index}")
        ))
    return tasks


async def _background_job_watchdog_loop() -> None:
    await _job_watchdog_loop()


async def _create_background_job(
    *,
    current_user: dict,
    job_type: str,
    payload: dict[str, Any],
    message: str = "Queued for background processing.",
) -> dict:
    return await background_job_service.create_job(
        current_user=current_user,
        job_type=job_type,
        payload=payload,
        priority=0 if PRIORITIZE_YOUTUBE_UPLOAD_JOBS and job_type == "youtube_upload" else 1,
        message=message,
    )


def _resolve_ffmpeg_binary() -> str:
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise HTTPException(status_code=500, detail="FFmpeg is not installed on the server.")
    return ffmpeg_bin


def _resolve_ffprobe_binary() -> str:
    ffprobe_bin = shutil.which("ffprobe")
    if not ffprobe_bin:
        raise HTTPException(status_code=500, detail="ffprobe is not installed on the server.")
    return ffprobe_bin


def _escape_ffmpeg_text(value: str) -> str:
    text = str(value or "")
    text = text.replace("\\", "\\\\")
    text = text.replace(":", r"\:")
    text = text.replace("'", r"\'")
    text = text.replace("%", r"\%")
    text = text.replace(",", r"\,")
    text = text.replace("[", r"\[")
    text = text.replace("]", r"\]")
    return text


YOUTUBE_WATERMARK_TEXT = watermark_service.WATERMARK_TEXT
YOUTUBE_WATERMARK_FONT_FILE = watermark_service.WATERMARK_FONT_FILE
# Upload Studio's scrolling watermark needs enough frames/sec so the line doesn't look steppy
# (15 fps jumps ~5px/frame at the default scroll speed). 30 matches the Medium render preset.
# The free MP3→YouTube watermark is still (no scroll), so it skips this bump.
YOUTUBE_WATERMARK_SCROLL_FPS = max(2, min(60, int(os.environ.get("YOUTUBE_WATERMARK_SCROLL_FPS", "30") or "30")))


def _youtube_watermark_geometry(target_w: int, target_h: int) -> dict[str, Any]:
    return watermark_service.watermark_geometry(
        target_w, target_h, font_file=YOUTUBE_WATERMARK_FONT_FILE, text=YOUTUBE_WATERMARK_TEXT,
    )


def _watermark_scrolls(payload: dict[str, Any] | None = None) -> bool:
    """Upload Studio scrolls the watermark line. The free MP3→YouTube tool, and a quick upload
    whose visual is a still image (set at render time as watermark_still), keep it still."""
    payload = payload or {}
    return not (bool(payload.get("free_uploader")) or bool(payload.get("watermark_still")))


def _build_youtube_watermark_graph(
    *,
    input_label: str,
    output_label: str,
    target_w: int,
    target_h: int,
    fps: int,
    scroll: bool = True,
) -> str:
    """Bold white "Upload your beats online: https://sendmybeat.com" in a dark box at the top left.

    Upload Studio scrolls the line inside the box (same geometry as the browser bake).
    The free MP3→YouTube tool keeps the box but leaves the text still.
    """
    geometry = _youtube_watermark_geometry(target_w, target_h)
    box = geometry["box"]
    pad = int(geometry["pad"])
    text = _escape_ffmpeg_text(YOUTUBE_WATERMARK_TEXT)
    font = f"fontfile={YOUTUBE_WATERMARK_FONT_FILE}:" if Path(YOUTUBE_WATERMARK_FONT_FILE).exists() else ""
    font_size = int(geometry["font_size"])
    if scroll:
        speed = int(geometry["speed"])
        period = int(geometry["period"])
        scroll_x = f"{pad}-mod(t*{speed},{period})"
        draw = (
            f"drawtext={font}text='{text}':fontcolor=white:fontsize={font_size}:x='{scroll_x}':y={pad},"
            f"drawtext={font}text='{text}':fontcolor=white:fontsize={font_size}:x='{scroll_x}+{period}':y={pad}"
        )
    else:
        draw = f"drawtext={font}text='{text}':fontcolor=white:fontsize={font_size}:x={pad}:y={pad}"
    return (
        f"color=c=black@{watermark_service.WATERMARK_BOX_OPACITY}:s={box['w']}x{box['h']}:r={fps},format=rgba,{draw}[wmbox];"
        f"[{input_label}][wmbox]overlay=x={box['x']}:y={box['y']}:shortest=1[{output_label}]"
    )


def _apply_watermark_scroll_fps(render_payload: dict[str, Any]) -> bool:
    """Raise encode fps for scrolling watermarks. Still free-uploader watermarks skip this."""
    if render_payload.get("remove_watermark") or not _watermark_scrolls(render_payload):
        return False
    if _resolve_ffmpeg_mux_fps(render_payload) >= YOUTUBE_WATERMARK_SCROLL_FPS:
        return False
    render_payload["mux_fps"] = YOUTUBE_WATERMARK_SCROLL_FPS
    return True


def _probe_image_dimensions(image_path: Path) -> tuple[int | None, int | None]:
    try:
        with Image.open(image_path) as image:
            image = ImageOps.exif_transpose(image)
            return int(image.width), int(image.height)
    except Exception:
        return None, None


def _create_preblurred_background_image(image_path: Path, *, target_w: int, target_h: int) -> Path:
    output_path = media_storage.create_temp_path(".jpg")
    with Image.open(image_path) as image:
        image = ImageOps.exif_transpose(image).convert("RGB")
        image_ratio = image.width / float(image.height)
        target_ratio = target_w / float(target_h)
        if image_ratio > target_ratio:
            next_h = target_h
            next_w = max(target_w, int(round(image_ratio * target_h)))
        else:
            next_w = target_w
            next_h = max(target_h, int(round(target_w / image_ratio)))

        # Cover-fit the source, crop to the render frame, then blur once.
        image = image.resize((next_w, next_h), Image.Resampling.LANCZOS)
        left = max(0, (next_w - target_w) // 2)
        top = max(0, (next_h - target_h) // 2)
        image = image.crop((left, top, left + target_w, top + target_h))
        image = image.filter(ImageFilter.GaussianBlur(radius=18))
        image = ImageEnhance.Brightness(image).enhance(0.82)
        image.save(output_path, "JPEG", quality=85, optimize=True)
    return output_path


def _resolve_youtube_render_dimensions(payload: dict[str, Any]) -> tuple[int, int]:
    target_w = int(payload["target_w"])
    target_h = int(payload["target_h"])
    if YOUTUBE_RENDER_MAX_HEIGHT > 0 and target_h > YOUTUBE_RENDER_MAX_HEIGHT:
        scale_ratio = YOUTUBE_RENDER_MAX_HEIGHT / float(target_h)
        target_h = YOUTUBE_RENDER_MAX_HEIGHT
        target_w = max(2, int(round(target_w * scale_ratio / 2.0) * 2))
    return target_w, target_h


def _build_render_filter(payload: dict[str, Any]) -> str:
    target_w, target_h = _resolve_youtube_render_dimensions(payload)
    render_fps = _resolve_ffmpeg_mux_fps(payload)
    if payload.get("_video_matches_output"):
        # The video already contains the complete frame; only the watermark changes pixels.
        return _build_youtube_watermark_graph(
            input_label="0:v", output_label="vout", target_w=target_w,
            target_h=target_h, fps=render_fps, scroll=_watermark_scrolls(payload),
        )
    scale_x = float(payload["image_scale_x"])
    scale_y = float(payload["image_scale_y"])
    pos_x = float(payload["image_pos_x"])
    pos_y = float(payload["image_pos_y"])
    rotation_degrees = float(payload["image_rotation"])
    background_color = str(payload["background_color"])
    background_mode = str(payload.get("background_mode") or background_color or "black")
    rotation_radians = rotation_degrees * 3.141592653589793 / 180.0
    source_w = payload.get("source_image_w")
    source_h = payload.get("source_image_h")
    source_ratio = (float(source_w) / float(source_h)) if source_w and source_h else None
    target_ratio = target_w / float(target_h)
    aspect_matches_frame = bool(source_ratio and abs(source_ratio - target_ratio) <= 0.015)

    # Browser preview uses object-contain first, then user transform.
    # The renderer must do the same: fit the artwork into the frame before applying scale/position.
    flips = ("hflip," if payload.get("image_flip_h") else "") + ("vflip," if payload.get("image_flip_v") else "")
    foreground_chain = (
        f"scale={target_w}:{target_h}:force_original_aspect_ratio=decrease,"
        # Even sizes, never below 2px; "\\," escapes the comma inside the ffmpeg expression.
        f"scale=max(2\\,trunc(iw*{scale_x:.4f}/2)*2):max(2\\,trunc(ih*{scale_y:.4f}/2)*2),{flips}setsar=1"
    )
    if abs(rotation_degrees) < 0.01:
        artwork_chain = f"{foreground_chain}[art]"
    else:
        artwork_chain = (
            f"{foreground_chain},"
            f"rotate={rotation_radians:.8f}:c=none:ow=rotw(iw):oh=roth(ih)[art]"
        )

    if payload.get("image_pos_mode") == "frame":
        # Centre of the (rotated) artwork sits pos * half-frame away from the frame centre.
        overlay_x = f"(W-w)/2+({pos_x:.4f}*W*0.5)"
        overlay_y = f"(H-h)/2+({pos_y:.4f}*H*0.5)"
    else:
        overlay_x = f"(W-w)/2+({pos_x:.4f}*w*0.5)"
        overlay_y = f"(H-h)/2+({pos_y:.4f}*h*0.5)"

    if payload.get("blurred_background_input"):
        filter_chain = (
            f"[0:v]scale={target_w}:{target_h},setsar=1[bg];"
            f"[1:v]{artwork_chain};"
            f"[bg][art]overlay=x='{overlay_x}':y='{overlay_y}':shortest=1[composite]"
        )
    elif background_mode != "blurred" or aspect_matches_frame:
        # True 16:9 art should fill a 16:9 video without black padding.
        filter_chain = (
            f"color=c={background_color}:s={target_w}x{target_h}:r={render_fps}[bg];"
            f"[0:v]{artwork_chain};"
            f"[bg][art]overlay=x='{overlay_x}':y='{overlay_y}':shortest=1[composite]"
        )
    else:
        # Pre-blur should have run in Python; never use per-frame gblur (can stall for minutes).
        filter_chain = (
            f"color=c={background_color}:s={target_w}x{target_h}:r={render_fps}[bg];"
            f"[0:v]{artwork_chain};"
            f"[bg][art]overlay=x='{overlay_x}':y='{overlay_y}':shortest=1[composite]"
        )

    # Do not add FFmpeg showwaves here. If a visualizer is selected, the frontend
    # uploads the exact preview render as a video visual input.
    composite_label = "composite"

    if not payload.get("remove_watermark"):
        filter_chain += ";" + _build_youtube_watermark_graph(
            input_label=composite_label,
            output_label="vout",
            target_w=target_w,
            target_h=target_h,
            fps=render_fps,
            scroll=_watermark_scrolls(payload),
        )
    else:
        filter_chain += f";[{composite_label}]null[vout]"
    return filter_chain


def _probe_audio_codec(audio_path: Path) -> str:
    """The first audio stream's codec name (e.g. "mp3"), or "" when it can't be read."""
    try:
        completed = subprocess.run(
            [_resolve_ffprobe_binary(), "-v", "error", "-select_streams", "a:0",
             "-show_entries", "stream=codec_name", "-of", "default=noprint_wrappers=1:nokey=1", str(audio_path)],
            capture_output=True, text=True, timeout=5, check=False,
        )
    except Exception:
        return ""
    if completed.returncode != 0:
        return ""
    return (completed.stdout or "").strip().splitlines()[0].strip().lower() if (completed.stdout or "").strip() else ""


# Audio codecs an MP4 can carry as-is, so a still-image render can copy the beat instead of
# re-encoding it (most of a still render's time). YouTube takes MP3 and AAC in MP4.
MP4_COPYABLE_AUDIO_CODECS = frozenset({"mp3", "aac"})


def _probe_audio_duration_seconds(audio_path: Path) -> float:
    ffprobe_bin = _resolve_ffprobe_binary()
    command = [
        ffprobe_bin,
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    try:
        completed = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=2,
            check=False,
        )
    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=400, detail="Audio probe timed out before rendering.")
    if completed.returncode != 0:
        raise HTTPException(status_code=400, detail="Audio file could not be read for rendering.")
    try:
        duration_seconds = float((completed.stdout or "").strip())
    except ValueError:
        raise HTTPException(status_code=400, detail="Audio duration could not be determined.")
    if duration_seconds <= 0:
        raise HTTPException(status_code=400, detail="Audio file appears to be empty or invalid.")
    return duration_seconds


def _stream_has_rotation(stream: dict[str, Any]) -> bool:
    if stream.get("tags", {}).get("rotate"):
        return True
    for item in stream.get("side_data_list") or []:
        if not isinstance(item, dict):
            continue
        if item.get("rotation") not in (None, 0, 0.0, "0"):
            return True
    return False


VIDEO_PASSTHROUGH_FPS_TOLERANCE = 0.002
VIDEO_PASSTHROUGH_DURATION_SLACK_SECONDS = 0.5


def _video_matches_output(video_path: Path, payload: dict[str, Any], duration: float) -> bool:
    """Conservatively verify a finished video, rather than trusting a browser flag or filename."""
    neutral = {"image_scale_x": 1, "image_scale_y": 1, "image_pos_x": 0,
               "image_pos_y": 0, "image_rotation": 0}
    if any(float(payload.get(key, default)) != default for key, default in neutral.items()):
        return False
    if payload.get("image_flip_h") or payload.get("image_flip_v") or payload.get("blurred_background_input"):
        return False
    try:
        probe = subprocess.run(
            [_resolve_ffprobe_binary(), "-v", "error", "-select_streams", "v:0",
             "-show_streams", "-of", "json", str(video_path)],
            capture_output=True, text=True, timeout=10, check=False,
        )
        if probe.returncode != 0:
            return False
        stream = json.loads(probe.stdout)["streams"][0]
        width, height = _resolve_youtube_render_dimensions(payload)
        fps = _resolve_ffmpeg_mux_fps(payload)
        # Browser encoders often omit field_order or report "unknown"; only reject interlaced.
        field_order = stream.get("field_order")
        # Browser muxers store frame times in their own timescale, so the frame rate can read as
        # 59.99 or 60.01, and a beat's probed length includes encoder padding the browser's
        # decoded length leaves out (an MP3 reads ~0.03 s longer). Allow for both.
        return (
            stream.get("codec_name") == "h264"
            and stream.get("pix_fmt") == "yuv420p"
            and (stream.get("width"), stream.get("height")) == (width, height)
            and stream.get("sample_aspect_ratio") in (None, "N/A", "1:1")
            and field_order in (None, "progressive", "unknown")
            and abs(float(Fraction(stream["avg_frame_rate"])) - fps) <= fps * VIDEO_PASSTHROUGH_FPS_TOLERANCE
            and abs(float(Fraction(stream["r_frame_rate"])) - fps) <= fps * VIDEO_PASSTHROUGH_FPS_TOLERANCE
            and abs(float(stream["start_time"])) < 0.05
            and float(stream["duration"]) >= duration - VIDEO_PASSTHROUGH_DURATION_SLACK_SECONDS
            and not _stream_has_rotation(stream)
        )
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, IndexError, TypeError, ZeroDivisionError):
        # Unknown or unsupported metadata takes the existing encode path.
        return False


async def _render_youtube_video(
    *,
    audio_upload: dict,
    image_upload: dict,
    payload: dict[str, Any],
    job_id: str | None = None,
) -> Path:
    ffmpeg_bin = _resolve_ffmpeg_binary()
    output_path = media_storage.create_temp_path(".mp4")
    blurred_bg_path: Path | None = None

    encode_progress_cb: Callable[[float], None] | None = None
    gif_progress_cb: Callable[[float], None] | None = None
    if job_id:
        loop = asyncio.get_running_loop()
        encode_progress_cb = _make_job_encode_progress_callback(
            job_id,
            loop,
            progress_min=JOB_PROGRESS_ENCODE_MIN,
            progress_max=JOB_PROGRESS_ENCODE_MAX,
            message_prefix="Encoding video...",
        )
        gif_progress_cb = _make_job_encode_progress_callback(
            job_id,
            loop,
            progress_min=JOB_PROGRESS_GIF_MIN,
            progress_max=JOB_PROGRESS_GIF_MAX,
            message_prefix="Converting GIF...",
        )

    try:
        async with media_storage.local_path_for_processing(image_upload) as image_path:
            async with media_storage.local_path_for_processing(audio_upload) as audio_path:
                if not image_path.exists() or not audio_path.exists():
                    raise HTTPException(status_code=400, detail="Referenced upload files are missing on disk.")

                user_render_fps = _resolve_payload_render_fps(payload)
                is_gif_visual = _is_gif_visual_upload(image_upload, image_path)
                visual_kind = _visual_kind_from_upload(image_upload, image_path)
                visual_source_path = image_path
                loop_video = visual_kind == "video"
                gif_mux_fps: int | None = None
                if is_gif_visual:
                    if job_id:
                        await _update_upload_job(
                            job_id,
                            progress=42,
                            message="Converting GIF animation...",
                            extra_updates={
                                "stage": "gif_transcode",
                                "last_heartbeat_at": _safe_iso_now(),
                            },
                        )
                    visual_source_path, gif_mux_fps = await _get_or_create_gif_mp4_cache(
                        image_upload,
                        image_path,
                        user_render_fps=_gif_target_fps(payload, user_render_fps),
                        on_gif_encode_progress=gif_progress_cb,
                    )
                    if job_id:
                        await _update_upload_job(
                            job_id,
                            progress=45,
                            message="GIF converted. Rendering video...",
                            extra_updates={
                                "stage": "ffmpeg_render",
                                "last_heartbeat_at": _safe_iso_now(),
                            },
                        )
                    visual_kind = "video"
                    loop_video = True

                audio_duration_seconds = await asyncio.to_thread(_probe_audio_duration_seconds, audio_path)
                if audio_duration_seconds > YOUTUBE_MAX_AUDIO_DURATION_SECONDS:
                    max_minutes = round(YOUTUBE_MAX_AUDIO_DURATION_SECONDS / 60, 1)
                    raise HTTPException(
                        status_code=400,
                        detail=f"Audio is too long to render. Max supported duration is {max_minutes} minutes.",
                    )

                source_image_w, source_image_h = await asyncio.to_thread(
                    _probe_image_dimensions,
                    visual_source_path if is_gif_visual else image_path,
                )
                target_w, target_h = _resolve_youtube_render_dimensions(payload)
                aspect_matches_frame = bool(
                    source_image_w
                    and source_image_h
                    and abs((source_image_w / float(source_image_h)) - (target_w / float(target_h))) <= 0.015
                )
                background_mode = str(payload.get("background_mode") or payload.get("background_color") or "black")

                if (
                    not is_gif_visual
                    and source_image_w
                    and source_image_h
                    and not aspect_matches_frame
                    and background_mode == "blurred"
                ):
                    blurred_bg_path = await asyncio.to_thread(
                        _create_preblurred_background_image,
                        image_path,
                        target_w=target_w,
                        target_h=target_h,
                    )

                render_payload = {
                    **payload,
                    "source_image_w": source_image_w,
                    "source_image_h": source_image_h,
                    "blurred_background_input": bool(blurred_bg_path),
                }
                visualizer_payload = render_payload.get("visualizer") if isinstance(render_payload.get("visualizer"), dict) else {}
                visualizer_enabled = bool(visualizer_payload.get("enabled"))
                static_still = visual_kind == "image" and not is_gif_visual and not visualizer_enabled
                if static_still and render_payload.get("quick_upload"):
                    # Quick upload of a still image: keep the watermark still so the render stays fast.
                    render_payload["watermark_still"] = True
                static_encode_capped = _apply_render_mux_fps(
                    render_payload,
                    user_render_fps=user_render_fps,
                    static_still=static_still,
                    is_gif_visual=is_gif_visual and not visualizer_enabled,
                    gif_mux_fps=gif_mux_fps if not visualizer_enabled else None,
                )
                if _apply_watermark_scroll_fps(render_payload):
                    static_encode_capped = False
                mux_fps = _resolve_ffmpeg_mux_fps(render_payload)
                render_fps_value = str(mux_fps)
                render_timeout_seconds = _youtube_render_timeout_seconds(
                    audio_duration_seconds,
                    mux_fps,
                )

                video_matches_output = False
                if visual_kind == "video" and not is_gif_visual:
                    video_matches_output = await asyncio.to_thread(
                        _video_matches_output, visual_source_path, render_payload, audio_duration_seconds,
                    )
                watermark_baked = False
                watermark_check: dict[str, Any] | None = None
                if video_matches_output and not render_payload.get("remove_watermark"):
                    # The browser draws the watermark into visualizer videos. When it's there,
                    # copy the video instead of re-encoding every frame just to draw it again.
                    watermark_baked, watermark_check = await asyncio.to_thread(
                        watermark_service.verify_baked_watermark,
                        visual_source_path,
                        _youtube_watermark_geometry(target_w, target_h),
                        fps=mux_fps,
                        duration_seconds=audio_duration_seconds,
                        ffmpeg_bin=ffmpeg_bin,
                        font_file=YOUTUBE_WATERMARK_FONT_FILE,
                    )
                    logging.info("Baked watermark check job=%s ok=%s detail=%s", job_id, watermark_baked, watermark_check)
                copy_video = video_matches_output and (bool(render_payload.get("remove_watermark")) or watermark_baked)
                render_payload["_video_matches_output"] = video_matches_output
                if video_matches_output:
                    loop_video = False
                if copy_video and job_id:
                    encode_progress_cb = _make_job_encode_progress_callback(
                        job_id, asyncio.get_running_loop(),
                        progress_min=JOB_PROGRESS_ENCODE_MIN, progress_max=JOB_PROGRESS_ENCODE_MAX,
                        message_prefix="Adding audio to rendered video...",
                    )
                logging.info("Video processing mode=%s audio=%s image=%s",
                             "copy" if copy_video else "watermark_only" if video_matches_output else "full_encode",
                             audio_upload.get("id"), image_upload.get("id"))

                command = [ffmpeg_bin, "-nostdin", "-y", "-loglevel", "error"]
                if blurred_bg_path:
                    command.extend(["-f", "image2", "-loop", "1", "-framerate", render_fps_value, "-i", str(blurred_bg_path)])
                    _append_ffmpeg_visual_input(
                        command,
                        visual_path=visual_source_path,
                        visual_kind=visual_kind,
                        render_fps=render_fps_value,
                        loop_video=loop_video,
                    )
                    audio_input_index = 2
                else:
                    _append_ffmpeg_visual_input(
                        command,
                        visual_path=visual_source_path,
                        visual_kind=visual_kind,
                        render_fps=render_fps_value,
                        loop_video=loop_video,
                    )
                    audio_input_index = 1

                render_payload["audio_input_index"] = audio_input_index
                # Finished browser videos keep sharper settings; artwork/GIF paths stay on the
                # cheaper defaults so long still/GIF jobs do not time out on small hosts.
                # Image-only fast paths (free uploader, quick upload card) copy an MP3/AAC beat as-is:
                # no quality loss, and the render finishes several times faster.
                copy_audio = False
                if static_still and (render_payload.get("free_uploader") or render_payload.get("quick_upload")):
                    copy_audio = (await asyncio.to_thread(_probe_audio_codec, audio_path)) in MP4_COPYABLE_AUDIO_CODECS
                audio_options = ["-c:a", "copy"] if copy_audio else ["-c:a", "aac", "-b:a", "192k"]
                encode_preset = YOUTUBE_RENDER_VIDEO_PRESET if video_matches_output else YOUTUBE_RENDER_PRESET
                encode_crf = YOUTUBE_RENDER_VIDEO_CRF if video_matches_output else YOUTUBE_RENDER_CRF
                video_options = ["-map", "0:v:0", "-c:v", "copy"] if copy_video else [
                    "-filter_complex", _build_render_filter(render_payload), "-map", "[vout]",
                    "-c:v", "libx264", "-preset", encode_preset,
                    "-crf", encode_crf, "-pix_fmt", "yuv420p",
                    "-threads", FFMPEG_THREADS, "-r", render_fps_value,
                ]

                command.extend(
                    [
                        "-i",
                        str(audio_path),
                        *video_options,
                        "-map",
                        f"{audio_input_index}:a",
                        *audio_options,
                        "-movflags",
                        "+faststart",
                        "-t",
                        f"{audio_duration_seconds:.3f}",
                        # A copied video can end a few frames before the beat's padded length;
                        # keep every bit of audio rather than cutting it to the video.
                        *([] if copy_video else ["-shortest"]),
                    ]
                )
                if visual_kind != "video":
                    command.extend(["-tune", "stillimage"])
                command.append(str(output_path))

                if job_id:
                    encode_message = "Encoding video... 0%"
                    if copy_video:
                        encode_message = "Adding audio to rendered video... 0%"
                    if static_encode_capped:
                        encode_message = (
                            f"Encoding still cover at {mux_fps} fps "
                            f"(UI {user_render_fps} fps — same look, faster)… 0%"
                        )
                    await _update_upload_job(
                        job_id,
                        progress=JOB_PROGRESS_ENCODE_MIN,
                        message=encode_message,
                        extra_updates={
                            "encode_progress": 0,
                            "render_timeout_seconds": render_timeout_seconds,
                            "encode_mux_fps": mux_fps,
                            "user_render_fps": user_render_fps,
                            "static_encode_capped": static_encode_capped,
                            "last_heartbeat_at": _safe_iso_now(),
                        },
                    )

                logging.info(
                    "Starting FFmpeg render for youtube_upload audio=%s image=%s visual_kind=%s is_gif=%s "
                    "static_capped=%s user_fps=%s mux_fps=%s audio_duration=%.2fs output=%sx%s "
                    "timeout=%ss preset=%s output=%s",
                    audio_upload.get("id"),
                    image_upload.get("id"),
                    visual_kind,
                    is_gif_visual,
                    static_encode_capped,
                    user_render_fps,
                    mux_fps,
                    audio_duration_seconds,
                    target_w,
                    target_h,
                    render_timeout_seconds,
                    YOUTUBE_RENDER_PRESET,
                    str(output_path),
                )

                _agent_debug_log(
                    "H4",
                    "server.py:_render_youtube_video",
                    "ffmpeg encode starting",
                    {
                        "job_id": job_id,
                        "mux_fps": mux_fps,
                        "static_encode_capped": static_encode_capped,
                        "audio_duration_seconds": round(audio_duration_seconds, 2),
                        "render_timeout_seconds": render_timeout_seconds,
                    },
                )
                render_started_at = time.perf_counter()
                try:
                    completed = await asyncio.to_thread(
                        _run_ffmpeg_command_with_progress,
                        command,
                        duration_seconds=audio_duration_seconds,
                        on_progress=encode_progress_cb,
                        timeout=render_timeout_seconds,
                    )
                except subprocess.TimeoutExpired as exc:
                    try:
                        output_path.unlink(missing_ok=True)
                    except Exception:
                        pass
                    stderr_preview = (
                        getattr(exc, "stderr", None) or getattr(exc, "stdout", None) or ""
                    ).strip()
                    logging.error(
                        "FFmpeg render timed out after %ss for audio=%s image=%s stderr=%s",
                        render_timeout_seconds,
                        audio_upload.get("id"),
                        image_upload.get("id"),
                        stderr_preview[:800],
                    )
                    raise HTTPException(
                        status_code=500,
                        detail=(
                            f"Video creation timed out after {render_timeout_seconds} seconds. "
                            "Try 2 fps for static cover art, a shorter beat, or a smaller GIF."
                        ),
                    )
                render_duration_seconds = time.perf_counter() - render_started_at
                _agent_debug_log(
                    "H4",
                    "server.py:_render_youtube_video",
                    "ffmpeg encode finished",
                    {
                        "job_id": job_id,
                        "returncode": completed.returncode,
                        "render_duration_seconds": round(render_duration_seconds, 2),
                    },
                )

                if completed.returncode != 0:
                    try:
                        output_path.unlink(missing_ok=True)
                    except Exception:
                        pass
                    logging.error(
                        "FFmpeg render failed for audio=%s image=%s returncode=%s stderr=%s",
                        audio_upload.get("id"),
                        image_upload.get("id"),
                        completed.returncode,
                        ((completed.stderr or completed.stdout or "FFmpeg failed").strip())[:1200],
                    )
                    raise HTTPException(
                        status_code=500,
                        detail=f"Video creation failed: {(completed.stderr or completed.stdout or 'FFmpeg failed').strip()}",
                    )

                output_size_bytes = output_path.stat().st_size if output_path.exists() else 0
                media_debug = {
                    "source_image_width": source_image_w,
                    "source_image_height": source_image_h,
                    "source_audio_duration_seconds": round(audio_duration_seconds, 3),
                    "generated_video_path": str(output_path),
                    "generated_video_size_bytes": int(output_size_bytes),
                    "output_width": target_w,
                    "output_height": target_h,
                    "fps": mux_fps,
                    "render_fps": user_render_fps,
                    "mux_fps": mux_fps,
                    "video_codec": "copy" if copy_video else "libx264",
                    "video_stream_copied": copy_video,
                    "video_layout_skipped": video_matches_output,
                    "watermark_baked": watermark_baked,
                    **({"watermark_check": watermark_check} if watermark_check else {}),
                    "audio_codec": "copy" if copy_audio else "aac",
                    "preset": None if copy_video else encode_preset,
                    "crf": None if copy_video else encode_crf,
                    "render_duration_seconds": round(render_duration_seconds, 3),
                    "layout_mode": (
                        "fill_frame"
                        if aspect_matches_frame
                        else "blurred_background_contain"
                        if background_mode == "blurred"
                        else "flat_background_contain"
                    ),
                    "preblurred_background": bool(blurred_bg_path),
                    "visual_kind": visual_kind,
                    "is_gif_visual": is_gif_visual,
                    "gif_cached_mp4": is_gif_visual,
                    "visual_source_path": str(visual_source_path),
                    "user_render_fps": user_render_fps,
                    "encode_mux_fps": mux_fps,
                    "static_encode_capped": static_encode_capped,
                    "render_timeout_seconds": render_timeout_seconds,
                    **({"gif_mux_fps": gif_mux_fps} if is_gif_visual and gif_mux_fps is not None else {}),
                }
                payload["_media_debug"] = media_debug
                logging.info(
                    "FFmpeg render finished for youtube_upload audio=%s image=%s output=%s size=%sB duration=%.3fs layout=%s",
                    audio_upload.get("id"),
                    image_upload.get("id"),
                    str(output_path),
                    output_size_bytes,
                    render_duration_seconds,
                    media_debug["layout_mode"],
                )
                return output_path
    finally:
        try:
            if blurred_bg_path:
                blurred_bg_path.unlink(missing_ok=True)
        except Exception:
            pass


# Premium visualizers (paid plans: plus, and max which the app calls Pro). The browser bakes the video, so the server checks the style it declares.
# Sphere, Wake, Lattice, Dust and Silk replaced Turntable, Waterfall, Groove, Analyzer Dots and Terrain Sun; the old names stay premium because an older app still declares them.
PREMIUM_VISUALIZER_MODES = frozenset({
    "ridgeline", "ring-ridges", "dust", "dot-record", "dot-rings", "jelly-dots", "jelly",
    "wake", "dot-terrain", "terrain", "lattice", "sphere", "silk",
    "waterfall", "turntable", "groove", "analyzer-dots", "terrain-sun",
    # Contour, the text style (added; it replaced nothing). Its text, font and fill are drawn in the browser and never sent here.
    "contour",
})


# Plans that may turn the watermark off (remove_watermark), and so get no watermark on free uploads.
WATERMARK_REMOVAL_PLANS = frozenset({"plus", "max"})
# The free uploader takes a still image or a GIF, never a video clip.
FREE_UPLOADER_VISUAL_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png", ".webp", ".gif"})
# The dashboard's quick upload takes a still picture only, so it stays fast. GIFs and clips go
# through the moving upload (Upload Studio), which encodes them properly.
QUICK_UPLOAD_VISUAL_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png", ".webp"})
QUICK_UPLOAD_STILL_ONLY_MESSAGE = (
    "Quick upload takes a JPG, PNG or WEBP picture. Use the moving video upload for GIFs."
)


def _free_uploader_visual_ext(upload_doc: dict | None) -> str:
    """The stored visual's extension. The stored name uses the sniffed format, so it beats the
    original filename."""
    doc = upload_doc or {}
    for field in ("stored_filename", "storage_key", "file_path", "original_filename"):
        suffix = Path(str(doc.get(field) or "")).suffix.lower()
        if suffix:
            return suffix
    return ""


async def _build_youtube_upload_job_payload(
    *,
    current_user: dict,
    title: str,
    description_id: str,
    tags_id: str | None,
    privacy_status: str,
    audio_file_id: str,
    image_file_id: str,
    description_override: str | None,
    aspect_ratio: str,
    image_scale: float,
    image_scale_x: float | None,
    image_scale_y: float | None,
    image_pos_x: float,
    image_pos_y: float,
    image_rotation: float,
    background_color: str,
    remove_watermark: bool,
    render_fps: int = YOUTUBE_RENDER_FPS_DEFAULT,
    visualizer_enabled: bool = False,
    visualizer_settings_json: str | None = None,
    image_flip_h: bool = False,
    image_flip_v: bool = False,
    image_pos_mode: str = "art",
    visualizer_style: str | None = None,
    publish_at: str | None = None,
    playlist_mode: str | None = None,
    thumbnail_file_id: str | None = None,
    default_language: str | None = None,
    tags: list[str] | None = None,
    free_uploader: bool = False,
    tag_set: str | None = None,
    gif_fps: Any = None,
    quick_upload: bool = False,
) -> dict[str, Any]:
    """Validate an upload request and build the job payload.

    free_uploader=True is the free "upload MP3 to YouTube" tool: no upload credit is needed, the
    tags come in directly (`tags`), the description may be empty, the visual must be a still image
    or a GIF, the visualizer and publish extras are off, and the watermark follows the plan.

    quick_upload=True is the dashboard's quick upload card on the credit path: the description may
    be empty, and a still image keeps the watermark still (fast render). It still takes a credit.
    """
    free_uploader = bool(free_uploader)
    quick_upload = bool(quick_upload) and not free_uploader
    connection = await db.youtube_connections.find_one(
        {"user_id": current_user["id"]}, {"_id": 0, "scopes": 1}
    )
    if connection and _youtube_upload_scope_missing(connection.get("scopes")):
        raise HTTPException(status_code=400, detail=YOUTUBE_UPLOAD_SCOPE_MISSING_MESSAGE)
    safe_title = str(title or "").strip()
    if not safe_title:
        raise HTTPException(status_code=400, detail="Title is required.")

    safe_privacy_status = str(privacy_status or "public").strip().lower()
    if safe_privacy_status not in {"public", "private", "unlisted"}:
        raise HTTPException(status_code=400, detail="privacy_status must be public, private, or unlisted.")

    # Publish extras: schedule, playlist, language. Bad values are refused here, before any work.
    # Only text counts: a direct call can pass FastAPI's Form(None) placeholder.
    publish_at, playlist_mode, thumbnail_file_id, default_language = (
        value if isinstance(value, str) else None
        for value in (publish_at, playlist_mode, thumbnail_file_id, default_language)
    )
    try:
        safe_publish_at = publish_extras_service.parse_publish_at(publish_at)
        safe_playlist_mode = publish_extras_service.parse_playlist_mode(playlist_mode)
        safe_language = publish_extras_service.parse_language(default_language)
    except publish_extras_service.PublishOptionError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if free_uploader:
        # Nothing the free tool doesn't offer can ride along on a direct call.
        publish_at = playlist_mode = thumbnail_file_id = default_language = None
        visualizer_enabled = False
        visualizer_settings_json = None
        visualizer_style = None
        safe_publish_at, safe_playlist_mode, safe_language = None, "none", None

    sub_status = await get_user_subscription_status(current_user["id"])
    # The watermark stays on unless the uploader switches it off, which only Plus and Max may do
    # (the free uploader included).
    if remove_watermark and sub_status.get("plan") not in WATERMARK_REMOVAL_PLANS:
        raise HTTPException(
            status_code=402,
            detail={
                "message": "Watermark removal requires a Plus or Max plan.",
                "feature": "remove_watermark",
            },
        )
    if str(visualizer_style or "").strip().lower() in PREMIUM_VISUALIZER_MODES and sub_status.get("plan") not in {"plus", "pro", "max"}:
        raise HTTPException(
            status_code=402,
            detail={
                "message": "Premium visualizers need a Plus or Pro plan.",
                "feature": "premium_visualizer",
                "code": "needs_plan",
            },
        )

    connection = await db.youtube_connections.find_one(
        {"user_id": current_user["id"]}, {"_id": 0, "user_id": 1, "custom_thumbnails_allowed": 1}
    )
    if not connection:
        raise HTTPException(status_code=400, detail="YouTube account not connected")

    safe_thumbnail_file_id = str(thumbnail_file_id or "").strip()
    if safe_thumbnail_file_id:
        if connection.get("custom_thumbnails_allowed") is False:
            raise HTTPException(status_code=400, detail="Your channel can't use custom thumbnails yet. Verify it on YouTube, then reconnect.")
        thumb_upload = await db.uploads.find_one(
            {"id": safe_thumbnail_file_id, "user_id": current_user["id"], "file_type": "image"}, {"_id": 0, "id": 1}
        )
        if not thumb_upload:
            raise HTTPException(status_code=404, detail="Referenced thumbnail image not found.")

    safe_description_override = str(description_override or "").strip()
    description_doc = None
    if safe_description_override or free_uploader or (quick_upload and not str(description_id or "").strip()):
        description_content = safe_description_override
    else:
        safe_description_id = str(description_id or "").strip()
        if not safe_description_id:
            raise HTTPException(status_code=400, detail="description_id is required when no description override is provided.")
        description_doc = await db.descriptions.find_one(
            {"id": safe_description_id, "user_id": current_user["id"]},
            {"_id": 0},
        )
        if not description_doc:
            raise HTTPException(status_code=404, detail="Referenced description not found.")
        description_content = str(description_doc.get("content") or "").strip()

    if not description_content and not free_uploader and not quick_upload:
        raise HTTPException(status_code=400, detail="Description content cannot be empty.")

    safe_audio_file_id = str(audio_file_id or "").strip()
    safe_image_file_id = str(image_file_id or "").strip()
    if not safe_audio_file_id or not safe_image_file_id:
        raise HTTPException(status_code=400, detail="audio_file_id and image_file_id are required.")

    audio_upload = await db.uploads.find_one(
        {"id": safe_audio_file_id, "user_id": current_user["id"], "file_type": "audio"},
        {"_id": 0},
    )
    if not audio_upload:
        raise HTTPException(status_code=404, detail="Referenced audio file not found.")

    image_upload = await db.uploads.find_one(
        {"id": safe_image_file_id, "user_id": current_user["id"], "file_type": "image"},
        {"_id": 0},
    )
    if not image_upload:
        raise HTTPException(status_code=404, detail="Referenced image file not found.")
    if free_uploader and _free_uploader_visual_ext(image_upload) not in FREE_UPLOADER_VISUAL_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Use a JPG, PNG or WEBP image, or a GIF. Video files can't be used with the free uploader.",
        )
    if quick_upload and (
        _is_gif_visual_upload(image_upload)
        or _free_uploader_visual_ext(image_upload) not in QUICK_UPLOAD_VISUAL_EXTENSIONS
    ):
        raise HTTPException(status_code=400, detail=QUICK_UPLOAD_STILL_ONLY_MESSAGE)

    tags_doc = None
    clean_tags: list[str] = []
    typed_tags: list[str] = []
    safe_tags_id = str(tags_id or "").strip()
    if safe_tags_id:
        tags_doc = await db.tag_generations.find_one(
            {"id": safe_tags_id, "user_id": current_user["id"]},
            {"_id": 0},
        )
        if not tags_doc:
            raise HTTPException(status_code=404, detail="Referenced tag generation not found.")
        # Tags typed by hand go in front of the run's, so they're the ones kept if space runs out.
        typed_tags = _clean_youtube_tags([tag for tag in (tags or []) if isinstance(tag, str)])
        clean_tags = _merge_typed_and_run_tags(typed_tags, tags_doc.get("tags"))
    elif tags is not None:
        clean_tags = _clean_youtube_tags([tag for tag in tags if isinstance(tag, str)])
        typed_tags = clean_tags

    render_settings = _normalize_upload_render_settings(
        aspect_ratio=aspect_ratio,
        image_scale=image_scale,
        image_scale_x=image_scale_x,
        image_scale_y=image_scale_y,
        image_pos_x=image_pos_x,
        image_pos_y=image_pos_y,
        image_rotation=image_rotation,
        background_color=background_color,
        render_fps=render_fps,
        image_flip_h=image_flip_h,
        image_flip_v=image_flip_v,
        image_pos_mode=image_pos_mode,
    )
    visualizer_payload = _normalize_visualizer_payload(visualizer_enabled, visualizer_settings_json)

    if not free_uploader:
        await ensure_has_upload_credit(current_user["id"])

    resolved_description_id = str(
        (description_doc.get("id") if isinstance(description_doc, dict) else description_id) or ""
    ).strip()

    free_fields: dict[str, Any] = {}
    if free_uploader:
        safe_tag_set = str(tag_set or "").strip()[:80] if isinstance(tag_set, str) else ""
        free_fields = {
            "free_uploader": True,
            "tag_set": safe_tag_set or None,
            # Only matters when the visual is a GIF; stills still encode as before.
            "gif_fps": _parse_free_uploader_gif_fps(gif_fps),
        }
    elif quick_upload:
        free_fields = {"quick_upload": True}

    return {
        "title": safe_title,
        "description_id": resolved_description_id,
        "description": description_content,
        "tags_id": safe_tags_id,
        "tags": clean_tags,
        "typed_tags": typed_tags,
        "privacy_status": safe_privacy_status,
        "audio_file_id": safe_audio_file_id,
        "image_file_id": safe_image_file_id,
        "remove_watermark": bool(remove_watermark),
        "visualizer": visualizer_payload,
        "publish_at": safe_publish_at,
        "playlist_mode": safe_playlist_mode,
        "thumbnail_file_id": safe_thumbnail_file_id or None,
        "default_language": safe_language,
        **free_fields,
        **render_settings,
    }


async def _create_youtube_upload_job(*, current_user: dict, payload: dict[str, Any]) -> dict:
    return await _create_background_job(
        current_user=current_user,
        job_type="youtube_upload",
        payload=payload,
        message="Queued YouTube upload job.",
    )


async def _find_active_youtube_upload_job(*, current_user: dict) -> Optional[dict]:
    try:
        return await db.upload_jobs.find_one(
            {
                "user_id": current_user["id"],
                "type": "youtube_upload",
                "status": {"$in": ["queued", "processing"]},
            },
            {"_id": 0},
            sort=[("created_at", -1)],
        )
    except (AttributeError, TypeError):
        return None


def _format_job_error_message(exc: BaseException) -> str:
    if isinstance(exc, HTTPException):
        detail = exc.detail
        if isinstance(detail, dict):
            message = detail.get("message") or detail.get("detail")
            if message:
                return str(message)
            return json.dumps(detail, default=str, ensure_ascii=True)
        return str(detail)
    return str(exc) or exc.__class__.__name__


async def _youtube_resumable_upload(request, *, on_chunk_status=None) -> dict:
    """Run YouTube resumable upload with per-chunk and overall timeouts."""
    response = None
    upload_started_at = time.perf_counter()
    while response is None:
        if (time.perf_counter() - upload_started_at) > JOB_YOUTUBE_STAGE_TIMEOUT_SECONDS:
            raise TimeoutError(
                f"YouTube upload exceeded {JOB_YOUTUBE_STAGE_TIMEOUT_SECONDS} seconds."
            )
        status, response = await asyncio.wait_for(
            asyncio.to_thread(request.next_chunk),
            timeout=YOUTUBE_CHUNK_TIMEOUT_SECONDS,
        )
        if status is not None and on_chunk_status is not None:
            await on_chunk_status(status)
    return response


async def _execute_youtube_upload_job(job: dict) -> dict:
    job_id = str(job.get("id") or "")
    user_id = str(job.get("user_id") or "")
    payload = job.get("payload") or {}
    logger.info(
        "YouTube upload job executing id=%s user_id=%s render_fps=%s",
        job_id,
        user_id,
        payload.get("render_fps"),
    )

    title = str(payload.get("title") or "").strip()
    if not title:
        raise HTTPException(status_code=400, detail="Missing job title.")

    audio_file_id = str(payload.get("audio_file_id") or "").strip()
    image_file_id = str(payload.get("image_file_id") or "").strip()
    if not audio_file_id or not image_file_id:
        raise HTTPException(status_code=400, detail="Missing job file references.")

    audio_upload = await db.uploads.find_one(
        {"id": audio_file_id, "user_id": user_id, "file_type": "audio"},
        {"_id": 0},
    )
    if not audio_upload:
        raise HTTPException(status_code=404, detail="Audio upload not found.")

    image_upload = await db.uploads.find_one(
        {"id": image_file_id, "user_id": user_id, "file_type": "image"},
        {"_id": 0},
    )
    if not image_upload:
        raise HTTPException(status_code=404, detail="Image upload not found.")

    await _assert_job_not_cancel_requested(job_id, stage="validate")
    await _update_upload_job(
        job_id,
        progress=20,
        message="Refreshing YouTube connection...",
        extra_updates={"stage": "oauth_refresh", "last_heartbeat_at": _safe_iso_now()},
    )
    credentials = await refresh_youtube_token(user_id)

    await _assert_job_not_cancel_requested(job_id, stage="oauth_refresh")
    free_upload = bool(payload.get("free_uploader"))
    if not free_upload:  # free uploader jobs never use upload credits
        await ensure_has_upload_credit(user_id)
    # Reserve one of today's YouTube uploads before spending CPU on the render. It is given back
    # if the job fails before the video starts going to YouTube.
    upload_quota_day = youtube_quota_service.quota_day()
    if not await youtube_quota_service.try_use_upload(db):
        raise HTTPException(status_code=429, detail=YOUTUBE_DAILY_UPLOADS_USED_MESSAGE)
    await _update_upload_job(
        job_id,
        progress=JOB_PROGRESS_ENCODE_MIN,
        message="Preparing video encode...",
        extra_updates={
            "stage": "ffmpeg_render",
            "encode_progress": 0,
            "last_heartbeat_at": _safe_iso_now(),
        },
    )
    _agent_debug_log(
        "H1",
        "server.py:_execute_youtube_upload_job",
        "entered ffmpeg_render stage",
        {"job_id": job_id, "progress": JOB_PROGRESS_ENCODE_MIN, "render_fps": payload.get("render_fps")},
    )
    heartbeat_task = asyncio.create_task(_job_heartbeat_loop(job_id))
    try:
        render_slots = _get_render_slots()
        if render_slots.locked():
            await _update_upload_job(
                job_id,
                message="Waiting for a free render slot...",
                extra_updates={"last_heartbeat_at": _safe_iso_now()},
            )
        async with render_slots:
            await _assert_job_not_cancel_requested(job_id, stage="ffmpeg_render")
            rendered_video_path = await _render_youtube_video(
                audio_upload=audio_upload,
                image_upload=image_upload,
                payload=payload,
                job_id=job_id,
            )
    except BaseException:
        await youtube_quota_service.release_upload(db, upload_quota_day)
        raise
    finally:
        heartbeat_task.cancel()
        try:
            await heartbeat_task
        except asyncio.CancelledError:
            pass

    media_debug = payload.get("_media_debug") if isinstance(payload.get("_media_debug"), dict) else {}
    logging.info(
        "FFmpeg render complete for job=%s; starting YouTube upload (media_debug=%s)",
        job_id,
        json.dumps(media_debug, default=str, ensure_ascii=True) if media_debug else "{}",
    )
    await _update_upload_job(
        job_id,
        progress=65,
        message="Video rendered. Starting YouTube upload...",
        extra_updates={
            "encode_progress": 100,
            "last_heartbeat_at": _safe_iso_now(),
            **({"media_debug": media_debug} if media_debug else {}),
        },
    )

    youtube_insert_started = False
    try:
        await _assert_job_not_cancel_requested(job_id, stage="ffmpeg_render")
        await _update_upload_job(
            job_id,
            progress=70,
            message="Uploading to YouTube...",
            extra_updates={"stage": "youtube_upload", "last_heartbeat_at": _safe_iso_now()},
        )
        # The title, description and tags can be edited while the video renders. Read them again
        # now: the edit route refuses once the stage is youtube_upload, so nothing lands after this.
        payload = await _latest_upload_job_details(job_id, payload)
        title = str(payload.get("title") or "").strip() or title
        logging.info("YouTube API upload started for job=%s title=%r", job_id, title)
        youtube = await asyncio.to_thread(build, "youtube", "v3", credentials=credentials)
        upload_body = publish_extras_service.build_upload_body({**payload, "title": title})
        media_upload = MediaFileUpload(str(rendered_video_path), chunksize=YOUTUBE_UPLOAD_CHUNK_BYTES, resumable=True, mimetype="video/mp4")
        request = youtube.videos().insert(
            part="snippet,status",
            body=upload_body,
            media_body=media_upload,
        )

        upload_started_at = time.perf_counter()
        upload_heartbeat_task = asyncio.create_task(_job_heartbeat_loop(job_id))
        async def _report_youtube_chunk_progress(status) -> None:
            await _assert_job_not_cancel_requested(job_id, stage="youtube_upload")
            chunk_progress = 70 + int(float(status.progress()) * 25)
            await _update_upload_job(
                job_id,
                progress=min(95, chunk_progress),
                message="Uploading to YouTube...",
                extra_updates={"last_heartbeat_at": _safe_iso_now()},
            )

        try:
            youtube_insert_started = True
            response = await _youtube_resumable_upload(
                request,
                on_chunk_status=_report_youtube_chunk_progress,
            )
        finally:
            upload_heartbeat_task.cancel()
            try:
                await upload_heartbeat_task
            except asyncio.CancelledError:
                pass
        youtube_upload_duration_seconds = time.perf_counter() - upload_started_at

        video_id = str((response or {}).get("id") or "").strip()
        if not video_id:
            raise HTTPException(status_code=500, detail="YouTube did not return a video ID.")

        video_url = f"https://www.youtube.com/watch?v={video_id}"
        # The video is on YouTube: from here a failure must not give the free slot back.
        job["_youtube_video_id"] = video_id
        if not free_upload:
            await consume_upload_credit(user_id)
        await _record_upload_outcome(user_id=user_id, video_id=video_id, payload=payload)
        await _record_reward_activity(user_id)
        extras = await _run_publish_extras(youtube, job_id=job_id, user_id=user_id, video_id=video_id, payload=payload)
        media_debug = {
            **media_debug,
            "youtube_upload_duration_seconds": round(youtube_upload_duration_seconds, 3),
            "upload_status": "succeeded",
        }
        await _update_upload_job(
            job_id,
            progress=96,
            message="YouTube upload finished.",
            extra_updates={
                "stage": "cleanup",
                "last_heartbeat_at": _safe_iso_now(),
                "media_debug": media_debug,
            },
        )
        logging.info(
            "YouTube upload finished for job=%s video_id=%s upload_duration=%.3fs render_debug=%s",
            job_id,
            video_id,
            youtube_upload_duration_seconds,
            json.dumps(media_debug, default=str, ensure_ascii=True),
        )
        scheduled_for = extras.get("scheduled_for")
        return {
            "success": True,
            "video_id": video_id,
            "video_url": video_url,
            "message": "Video uploaded and scheduled. It stays private until YouTube makes it public at the time you picked." if scheduled_for else "Video uploaded successfully!",
            "media_debug": media_debug,
            "playlist_id": extras.get("playlist_id"),
            "thumbnail_set": bool(extras.get("thumbnail_set")),
            "scheduled_for": scheduled_for,
            "warnings": extras.get("warnings") or [],
        }
    except BaseException:
        if not youtube_insert_started:
            await youtube_quota_service.release_upload(db, upload_quota_day)
        raise
    finally:
        try:
            rendered_video_path.unlink(missing_ok=True)
        except Exception:
            pass


# What can still change on an upload job while it renders, and the stages where it no longer can.
UPLOAD_JOB_EDITABLE_FIELDS = ("title", "description", "tags_id", "tags")
UPLOAD_JOB_DETAILS_LOCKED_STAGES = ("youtube_upload", "cleanup")
UPLOAD_JOB_TITLE_LIMIT = 100  # YouTube's title limit, same as Upload Studio's
UPLOAD_JOB_DETAILS_SENT_MESSAGE = "The video is already going to YouTube, so the details can't change now."


async def _latest_upload_job_details(job_id: str, payload: dict) -> dict:
    """The payload with the newest title, description and tags saved on the job. Nothing else changes."""
    try:
        fresh = await db.upload_jobs.find_one({"id": job_id}, {"_id": 0, "payload": 1})
    except (AttributeError, TypeError):
        fresh = None
    except Exception as exc:  # the upload goes on with the details it started with
        logging.warning("Could not re-read the details of upload job %s: %s", job_id, exc)
        fresh = None
    fresh_payload = fresh.get("payload") if isinstance(fresh, dict) else None
    if not isinstance(fresh_payload, dict):
        return payload
    merged = dict(payload)
    for key in UPLOAD_JOB_EDITABLE_FIELDS:
        if key in fresh_payload:
            merged[key] = fresh_payload[key]
    return merged


async def _run_publish_extras(youtube, *, job_id: str, user_id: str, video_id: str, payload: dict) -> dict:
    """Thumbnail and playlist after the video is on YouTube. Failures become warnings, never a failed upload."""
    if not payload.get("thumbnail_file_id") and str(payload.get("playlist_mode") or "none") == "none":
        return {"scheduled_for": payload.get("publish_at"), "warnings": []}
    try:
        await _update_upload_job(
            job_id, progress=96, message="Adding the thumbnail and playlist...", extra_updates={"last_heartbeat_at": _safe_iso_now()}
        )
        connection = await db.youtube_connections.find_one({"user_id": user_id}, {"_id": 0, "scopes": 1}) or {}
        artist = ""
        run_id = str(payload.get("tags_id") or "").strip()
        if run_id:
            run = await db.tag_generations.find_one({"id": run_id, "user_id": user_id}, {"_id": 0, "query": 1})
            artist = _normalize_artist_query((run or {}).get("query", ""))

        async def load_thumbnail() -> Optional[bytes]:
            upload = await db.uploads.find_one({"id": payload.get("thumbnail_file_id"), "user_id": user_id, "file_type": "image"})
            if not upload or not media_storage.exists(upload):
                return None
            return await asyncio.to_thread(media_storage.read_bytes, upload)

        def media_factory(data: bytes):
            from googleapiclient.http import MediaIoBaseUpload

            return MediaIoBaseUpload(BytesIO(data), mimetype="image/jpeg", resumable=False)

        extras = await publish_extras_service.apply_publish_extras(
            youtube,
            video_id=video_id,
            payload=payload,
            artist=artist,
            scopes=connection.get("scopes"),
            load_thumbnail=load_thumbnail,
            media_factory=media_factory,
        )
        if extras.get("thumbnails_not_allowed"):
            await db.youtube_connections.update_one({"user_id": user_id}, {"$set": {"custom_thumbnails_allowed": False}})
        elif extras.get("thumbnail_set"):
            await db.youtube_connections.update_one({"user_id": user_id}, {"$set": {"custom_thumbnails_allowed": True}})
        return extras
    except Exception as exc:  # never fail an upload that reached YouTube
        logging.warning(f"Publish extras failed for {video_id}: {exc}")
        return {"scheduled_for": payload.get("publish_at"), "warnings": ["The video is up, but the thumbnail or playlist step didn't finish."]}


async def _record_upload_outcome(*, user_id: str, video_id: str, payload: dict) -> None:
    """Remember which tags went out with this video, so their views can teach tag scoring."""
    try:
        tags = [tag for tag in (payload.get("tags") or []) if isinstance(tag, str)]
        run_id = str(payload.get("tags_id") or "") or None
        buckets: dict[str, str] = {}
        if run_id:
            run = await db.tag_generations.find_one({"id": run_id, "user_id": user_id}, {"_id": 0, "query": 1})
            artist = _normalize_artist_query((run or {}).get("query", ""))
            buckets = {" ".join(tag.lower().split()): tag_metrics_service.tag_bucket(tag, artist) for tag in tags}
        await tag_outcomes_service.record_upload(db, user_id=user_id, video_id=video_id, tags=tags, run_id=run_id, buckets=buckets)
    except Exception as exc:  # never fail an upload over this
        logging.warning(f"Could not record upload outcome for {video_id}: {exc}")


def _outcome_youtube_client():
    key = os.environ.get("YOUTUBE_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    return build("youtube", "v3", developerKey=key, cache_discovery=False) if key else None


async def _release_free_upload_for_job(job: dict) -> None:
    """Give a failed or cancelled free uploader job's daily slot back, once.

    Not when the video already reached YouTube. The job doc's free_upload_released flag makes a
    second call (or a second worker) a no-op.
    """
    payload = job.get("payload") or {}
    if not payload.get("free_uploader") or job.get("_youtube_video_id"):
        return
    try:
        result = await db.upload_jobs.update_one(
            {"id": job.get("id"), "free_upload_released": {"$ne": True}},
            {"$set": {"free_upload_released": True}},
        )
        if not int(getattr(result, "modified_count", 0) or 0):
            return
        await free_uploader_service.release_free_upload(
            db, str(job.get("user_id") or ""), payload.get("free_upload_day") or None
        )
    except Exception as exc:
        logging.warning("Could not give back the free upload for job %s: %s", job.get("id"), exc)


async def _process_youtube_upload_job(job: dict) -> None:
    job_id = job["id"]
    try:
        result = await _execute_youtube_upload_job(job)
        await _update_upload_job(
            job_id,
            status="succeeded",
            progress=100,
            message="YouTube upload complete.",
            result=result,
            error=None,
            extra_updates={
                "completed_at": _safe_iso_now(),
                "worker_id": UPLOAD_JOB_WORKER_ID,
                "stage": "cleanup",
                "last_heartbeat_at": _safe_iso_now(),
                "error_code": None,
                "failed_stage": None,
            },
        )
    except JobCancelledError as exc:
        await _release_free_upload_for_job(job)
        cancelled_doc = await _get_background_job(job_id) or {}
        # Who asked: the owner's Cancel button stamps "user"; admin clears stamp "admin".
        cancelled_by = str(cancelled_doc.get("cancel_requested_by") or "").strip().lower()
        await _update_upload_job(
            job_id,
            status="cancelled",
            progress=100,
            message="YouTube upload cancelled by the user." if cancelled_by == "user" else "YouTube upload cancelled.",
            error=str(exc),
            extra_updates={
                "failed_at": _safe_iso_now(),
                "worker_id": UPLOAD_JOB_WORKER_ID,
                "error_code": _job_cancel_error_code(cancelled_by),
                "failed_stage": str(cancelled_doc.get("stage") or "unknown"),
                "last_heartbeat_at": _safe_iso_now(),
            },
        )
    except Exception as exc:
        error_message = _format_job_error_message(exc)
        logging.exception("YouTube upload job %s failed: %s", job_id, error_message)
        failed_stage = str((await _get_background_job(job_id) or {}).get("stage") or "unknown")
        error_code = "YOUTUBE_UPLOAD_FAILED"
        lowered = error_message.lower()
        if isinstance(exc, TimeoutError) or "timed out" in lowered:
            if failed_stage == "youtube_upload" or "youtube upload exceeded" in lowered:
                error_code = "YOUTUBE_UPLOAD_TIMEOUT"
                failed_stage = "youtube_upload"
            else:
                error_code = "FFMPEG_TIMEOUT"
                failed_stage = "ffmpeg_render"
        elif "ffmpeg" in lowered or failed_stage == "ffmpeg_render":
            error_code = "FFMPEG_RENDER_FAILED"
            failed_stage = "ffmpeg_render"
        elif _is_youtube_scope_error(error_message):
            error_code = "YOUTUBE_PERMISSION_MISSING"
            error_message = YOUTUBE_UPLOAD_SCOPE_MISSING_MESSAGE
        elif "youtube" in lowered or failed_stage == "youtube_upload":
            error_code = "YOUTUBE_UPLOAD"
        await _release_free_upload_for_job(job)
        await _update_upload_job(
            job_id,
            status="failed",
            progress=100,
            message="YouTube upload failed.",
            error=error_message,
            extra_updates={
                "failed_at": _safe_iso_now(),
                "worker_id": UPLOAD_JOB_WORKER_ID,
                "error_code": error_code,
                "failed_stage": failed_stage,
                "last_heartbeat_at": _safe_iso_now(),
            },
        )


async def _build_channel_analytics_job_payload(current_user: dict) -> dict[str, Any]:
    await _ensure_pro_access(current_user, "Channel analytics")

    connection = await db.youtube_connections.find_one({"user_id": current_user['id']})
    if not connection:
        raise HTTPException(status_code=400, detail="YouTube account not connected")
    if _youtube_stats_scope_missing(connection.get("scopes")):
        raise HTTPException(
            status_code=400,
            detail={"message": YOUTUBE_STATS_SCOPE_MISSING_MESSAGE, "code": YOUTUBE_STATS_PERMISSION_CODE},
        )

    cache_key = _build_ai_cache_key(
        namespace="channel_analytics",
        user_id=current_user["id"],
        payload={"kind": "youtube_channel_overview_v3"},
    )

    return {
        "cache_key": cache_key,
    }


async def _execute_channel_analytics_job(job: dict) -> dict:
    user_id = str(job.get("user_id") or "")
    payload = job.get("payload") or {}
    cache_key = str(payload.get("cache_key") or "").strip()

    await _update_upload_job(job["id"], progress=10, message="Loading YouTube channel data...")
    connection = await db.youtube_connections.find_one({"user_id": user_id})
    if not connection:
        raise HTTPException(status_code=400, detail="YouTube account not connected")

    creds = _build_google_credentials_from_connection(connection, scopes=[
        'https://www.googleapis.com/auth/youtube.upload',
        'https://www.googleapis.com/auth/youtube.readonly',
    ])

    if creds.expired and creds.refresh_token:
        await asyncio.to_thread(creds.refresh, GoogleRequest())
        await db.youtube_connections.update_one(
            {"user_id": user_id},
            {"$set": {
                "access_token": None,
                "access_token_encrypted": _encrypt_secret_value(creds.token),
                "token_expiry": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
            }}
        )

    # The Google client is synchronous; run it in a thread so other requests keep moving.
    youtube = await asyncio.to_thread(build, 'youtube', 'v3', credentials=creds)
    channels_response = await asyncio.to_thread(
        youtube.channels().list(part='statistics,snippet,contentDetails', mine=True).execute
    )
    if not channels_response.get('items'):
        raise HTTPException(status_code=404, detail="No channel found")

    channel = channels_response['items'][0]
    channel_stats = channel['statistics']
    channel_snippet = channel['snippet']

    uploads_playlist_id = channel.get('contentDetails', {}).get('relatedPlaylists', {}).get('uploads', '')
    # Only the latest uploads, and mostly their titles: fast to fetch, fast for the model, and it is
    # where a producer can still change something (retitle, re-angle the next upload).
    video_ids = await asyncio.to_thread(_recent_upload_ids, youtube, uploads_playlist_id, CHANNEL_ANALYTICS_RECENT_VIDEOS)

    recent_videos = []
    if video_ids:
        videos_response = await asyncio.to_thread(
            youtube.videos().list(part='snippet,statistics', id=','.join(video_ids)).execute
        )
        for video in videos_response.get('items', []):
            video_stats = video['statistics']
            recent_videos.append({
                'id': video['id'],
                'title': str(video['snippet']['title'])[:120],
                'views': int(video_stats.get('viewCount', 0)),
                'likes': int(video_stats.get('likeCount', 0)),
                'comments': int(video_stats.get('commentCount', 0)),
                'published_at': video['snippet']['publishedAt']
            })
    recent_videos.sort(key=lambda v: v['published_at'], reverse=True)

    total_views = sum(v['views'] for v in recent_videos)
    total_likes = sum(v['likes'] for v in recent_videos)
    avg_views = total_views / len(recent_videos) if recent_videos else 0
    engagement_rate = (total_likes / total_views * 100) if total_views > 0 else 0
    video_summary_lines = [
        f"{i}. \"{video['title']}\" | {video['views']} views | {video['likes']} likes | {video['published_at'][:10]}"
        for i, video in enumerate(recent_videos, start=1)
    ]
    recent_video_summary = "\n".join(video_summary_lines) if video_summary_lines else "- No recent uploads found"

    analysis_prompt = f"""Review a beat producer's latest {len(recent_videos)} YouTube uploads, newest first, and explain what in the TITLES is winning or losing attention.

CHANNEL: {channel_stats.get('subscriberCount', '0')} subscribers, {channel_stats.get('videoCount', '0')} videos.
Average views across these uploads: {avg_views:.0f}. Like rate: {engagement_rate:.2f}%.

LATEST UPLOADS:
{recent_video_summary}

Compare titles of the uploads above average with those below it: artist names used, "type beat" wording, year, mood words, length, formatting.

Respond with ONLY valid JSON, no markdown, in this exact shape.

Every tip in the lists below is an object with three parts, written for a producer who is new to YouTube:
- "point": the tip itself in under 8 words.
- "detail": one or two plain sentences (under 40 words) on what it means and why it matters for THIS channel. Name the uploads or view counts above that show it, for example "your 3 titles with FREE averaged 210 views, the rest 60". Explain any jargon (SEO, CTR, search terms) in plain words.
- "example": a concrete example (under 25 words): a rewritten title from the list above, an exact wording to use, or the exact steps.

{{
  "channel_health_score": "X/100 - one short reason",
  "title_patterns": {{
    "winning": "What the best performing titles have in common, under 20 words",
    "losing": "What the weakest titles have in common, under 20 words"
  }},
  "video_reviews": [
    {{"index": 1, "verdict": "strong or weak", "reason": "Why this title did or did not get views", "fix": "What to change, empty if strong", "better_title": "A rewritten title, empty if strong"}}
  ],
  "what_works": [{{"point": "...", "detail": "...", "example": "..."}}, {{"point": "...", "detail": "...", "example": "..."}}],
  "critical_issues": [{{"point": "...", "detail": "...", "example": "..."}}, {{"point": "...", "detail": "...", "example": "..."}}],
  "immediate_actions": [{{"point": "...", "detail": "...", "example": "..."}}, {{"point": "...", "detail": "...", "example": "..."}}, {{"point": "...", "detail": "...", "example": "..."}}],
  "seo_optimization": [{{"point": "Title tip", "detail": "...", "example": "..."}}, {{"point": "Tag tip", "detail": "...", "example": "..."}}],
  "content_strategy": [{{"point": "Next upload idea", "detail": "...", "example": "..."}}, {{"point": "Upload frequency", "detail": "...", "example": "..."}}],
  "discoverability_tactics": [{{"point": "...", "detail": "...", "example": "..."}}, {{"point": "...", "detail": "...", "example": "..."}}],
  "growth_roadmap": "Two sentences: the next milestone and what to track weekly.",
  "internet_money_lessons": [{{"point": "A lesson from successful producers", "detail": "...", "example": "..."}}]
}}

Keep video_reviews strings under 20 words. Include one video_reviews entry per upload listed, using its number as index. Be specific to these titles, not generic.
"""

    await _update_upload_job(job["id"], progress=55, message="Generating AI channel insights...")
    response = await llm_chat(
        system_message="You are a YouTube growth consultant for beat producers. You judge video titles against their view counts and give short, specific, honest fixes.",
        user_message=analysis_prompt,
        temperature=0.4,
    )

    try:
        response_text = response.strip()
        if '```json' in response_text:
            start = response_text.find('```json') + 7
            end = response_text.find('```', start)
            response_text = response_text[start:end].strip()
        elif '```' in response_text:
            start = response_text.find('```') + 3
            end = response_text.find('```', start)
            response_text = response_text[start:end].strip()
        insights = json.loads(response_text)
    except Exception as e:
        logging.error(f"Failed to parse analytics response: {str(e)}")
        logging.error(f"Response preview: {response[:500]}")
        insights = {
            "channel_health_score": "75/100 - Analysis complete but response format needs adjustment",
            "what_works": [
                "Your channel is being analyzed",
                "Data has been collected successfully",
                "AI insights are being generated",
                "Check back in a moment for full details"
            ],
            "critical_issues": [
                "AI response formatting issue detected",
                "We're working on parsing the detailed analysis",
                "Your data is safe and analysis is complete",
                "Try again in a moment for full insights"
            ],
            "seo_optimization": [
                "Loading SEO recommendations...",
                "Analysis in progress",
                "Please try again"
            ],
            "content_strategy": [
                "Loading content strategy...",
                "Analysis in progress",
                "Please try again"
            ],
            "immediate_actions": [
                "Action 1: Try analyzing again for full insights",
                "Action 2: Your data has been successfully collected",
                "Action 3: AI is processing your channel information",
                "Action 4: Full detailed analysis coming soon",
                "Action 5: Continue creating content while we optimize"
            ],
            "discoverability_tactics": [
                "Loading discoverability tactics...",
                "Analysis in progress",
                "Please try again"
            ],
            "growth_roadmap": "Your comprehensive growth roadmap is being generated. The AI has analyzed your channel but encountered a formatting issue. Please try the analysis again in a moment for your full personalized roadmap including specific steps to grow from your current position to 10K and beyond.",
            "internet_money_lessons": [
                "Loading Internet Money lessons...",
                "Analysis in progress",
                "Please try again"
            ]
        }

    # Headlines stay plain strings for older app builds; the explanations go under "explained".
    insights = explain_insights(insights)

    await consume_credit(user_id)
    result = YouTubeAnalyticsResponse(
        channel_name=channel_snippet['title'],
        subscriber_count=int(channel_stats.get('subscriberCount', 0)),
        total_views=int(channel_stats.get('viewCount', 0)),
        total_videos=int(channel_stats.get('videoCount', 0)),
        recent_videos=recent_videos,
        insights=insights
    ).model_dump()

    if cache_key:
        await _set_cached_ai_payload(
            cache_key=cache_key,
            cache_type="channel_analytics",
            user_id=user_id,
            payload=result,
            ttl_seconds=CHANNEL_ANALYTICS_CACHE_TTL_SECONDS,
        )

    return result


def _recent_upload_ids(youtube, uploads_playlist_id: str, max_results: int) -> list[str]:
    """Newest video ids from the channel's uploads playlist.

    playlistItems.list costs 1 quota unit; search.list(forMine=True) costs 100 and has its own
    "Search Queries per day" cap, which channel analytics kept running into.
    """
    if not uploads_playlist_id:
        return []
    response = youtube.playlistItems().list(
        part="contentDetails",
        playlistId=uploads_playlist_id,
        maxResults=max_results,
    ).execute()
    return [
        item["contentDetails"]["videoId"]
        for item in response.get("items", [])
        if item.get("contentDetails", {}).get("videoId")
    ]


def _friendly_youtube_error(exc: Exception) -> str:
    """A message safe to show users instead of Google's raw error (which names our project)."""
    if isinstance(exc, HttpError):
        status = getattr(getattr(exc, "resp", None), "status", None)
        text = str(exc)
        if status in (403, 429) and ("quota" in text.lower() or "rateLimitExceeded" in text):
            return "YouTube's daily limit for SendMyBeat was reached. Try again tomorrow."
        if status in (401, 403):
            return "YouTube didn't allow this request. Reconnect YouTube on sendmybeat.com and try again."
        return "YouTube is not responding right now. Try again in a few minutes."
    if isinstance(exc, HTTPException):
        return str(exc.detail)
    return str(exc)


async def _process_channel_analytics_job(job: dict) -> None:
    job_id = job["id"]
    try:
        result = await _execute_channel_analytics_job(job)
        await _update_upload_job(job_id, status="succeeded", progress=100, message="Channel analysis complete.", result=result, error=None, extra_updates={"completed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})
    except Exception as exc:
        await _refund_job_credit(job)
        logging.error(f"Channel analytics job {job_id} failed: {exc}")
        error_message = _friendly_youtube_error(exc)
        await _update_upload_job(job_id, status="failed", progress=100, message="Channel analysis failed.", error=error_message, extra_updates={"failed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})


def _competition_level_from_title(title: str, artist_queries: list[str]) -> str:
    title_lc = (title or "").lower()
    artist_count = len([artist for artist in artist_queries if artist])
    specificity_hits = sum(
        1
        for token in re.split(r"\s+", title_lc)
        if token and token not in _TAG_NOISE_WORDS and len(token) >= 5
    )
    if artist_count >= 2 and specificity_hits <= 6:
        return "High"
    if "type beat" in title_lc and specificity_hits <= 4:
        return "High"
    if specificity_hits >= 8:
        return "Medium"
    return "Medium"


def _suggest_title_angles(title: str, tags: list[str]) -> list[str]:
    artists = _extract_artist_queries(title, tags)
    primary_artist = artists[0] if artists else "artist"
    secondary_artist = artists[1] if len(artists) > 1 else "adjacent artist"
    ideas = [
        f"{primary_artist} type beat | darker long-tail phrase with one strong mood word",
        f"{primary_artist} x {secondary_artist} type beat | search-friendly crossover angle",
        f"{primary_artist} type beat - project or era inspired title instead of a generic year tag",
    ]
    deduped: list[str] = []
    seen = set()
    for idea in ideas:
        key = idea.lower()
        if key in seen:
            continue
        seen.add(key)
        deduped.append(idea)
    return deduped[:3]


def _channel_stage_from_context(subscriber_count: int, total_videos: int, recent_avg_views: int) -> str:
    subs = max(0, int(subscriber_count or 0))
    videos = max(0, int(total_videos or 0))
    avg_views = max(0, int(recent_avg_views or 0))
    if subs >= 50000 or avg_views >= 5000:
        return "Established"
    if subs >= 5000 or avg_views >= 800:
        return "Emerging"
    if videos >= 30 and (subs >= 1000 or avg_views >= 250):
        return "Emerging"
    return "Growing"


def _augment_beat_analysis(*, request: BeatAnalysisRequest, analysis: dict[str, Any]) -> dict[str, Any]:
    title = str(request.title or "").strip()
    tags = [str(tag).strip() for tag in (request.tags or []) if str(tag).strip()]
    artists = _extract_artist_queries(title, tags)
    competition_level = _competition_level_from_title(title, artists)
    better_title_angles = _suggest_title_angles(title, tags)
    channel_stage = _channel_stage_from_context(
        int(request.subscriber_count or 0),
        int(request.total_videos or 0),
        int(request.recent_avg_views or 0),
    )

    title_lc = title.lower()
    long_tail_signals = sum(
        1 for token in re.split(r"\s+", title_lc)
        if token and token not in _TAG_NOISE_WORDS and len(token) >= 5
    )
    title_diagnosis = (
        "Title is readable, but it is still competing in a crowded artist lane. Add one stronger mood, era, or crossover angle."
        if competition_level == "High"
        else "Title has some useful specificity. Keep the artist lane clear and avoid bloating it with extra filler words."
    )
    if "free" in title_lc and long_tail_signals <= 5:
        title_diagnosis = "Leading with 'free' can weaken the click unless the rest of the title is unusually sharp."

    small_channel_strategy = "For smaller channels, avoid chasing the broadest artist phrase alone. Target one artist lane plus one specific mood, era, or crossover that is easier to win."
    if channel_stage == "Emerging":
        small_channel_strategy = "You have some signal already. Keep the artist lane recognizable, but tighten the angle so the title and thumbnail feel like one specific promise."
    elif channel_stage == "Established":
        small_channel_strategy = "You can take a slightly broader angle than a tiny channel, but the title still needs a distinct mood or project-era hook to earn clicks."
    elif competition_level != "High":
        small_channel_strategy = "This angle is more reachable than a broad generic phrase. Keep tags and thumbnail tightly matched to the exact lane."

    packaging_priority = (
        "Packaging is the bottleneck. Tighten the title angle and thumbnail hook before uploading."
        if int(analysis.get("title_score") or 0) < 78
        else "Thumbnail and first-click clarity matter more than adding more tags now."
    )
    tag_strategy = (
        "Use fewer but sharper tags: core artist intent, one crossover lane, 2-3 mood/subgenre terms, and a handful of song or era references."
    )
    if channel_stage == "Established":
        tag_strategy = "You can support the main phrase with a few broader discovery tags, but keep most tags tightly tied to the title promise and listener intent."
    elif channel_stage == "Emerging":
        tag_strategy = "Stay disciplined: one clear artist lane, one crossover if it truly fits, and only a few mood/subgenre tags that reinforce the same click promise."

    channel_fit = (
        "This title lane is realistic for a growing producer."
        if competition_level != "High" or channel_stage in {"Emerging", "Established"}
        else "This lane is probably too crowded for a smaller channel unless the thumbnail and beat are unusually strong."
    )
    if channel_stage == "Established" and competition_level == "High":
        channel_fit = "The lane is crowded, but your channel has more room to compete if the packaging is sharp."

    merged = dict(analysis)
    merged["competition_level"] = competition_level
    merged["title_diagnosis"] = title_diagnosis
    merged["small_channel_strategy"] = small_channel_strategy
    merged["packaging_priority"] = packaging_priority
    merged["better_title_angles"] = better_title_angles
    merged["tag_strategy"] = tag_strategy
    merged["channel_stage"] = channel_stage
    merged["channel_fit"] = channel_fit
    return merged


def _augment_thumbnail_analysis(*, title: str, analysis: dict[str, Any]) -> dict[str, Any]:
    title_lc = (title or "").lower()
    score = int(analysis.get("score") or 0)
    ctr_risk = "High" if score < 65 else ("Medium" if score < 80 else "Low")
    hook_alignment = (
        "Thumbnail needs to instantly match the promise of the title and artist lane."
        if "type beat" in title_lc
        else "Thumbnail needs a clearer, faster hook that matches the exact upload promise."
    )
    packaging_priority = (
        "Fix the first-click problem before worrying about more tags."
        if ctr_risk in {"High", "Medium"}
        else "Packaging is serviceable. Keep the thumbnail simple and title-aligned."
    )
    merged = dict(analysis)
    merged["ctr_risk"] = ctr_risk
    merged["hook_alignment"] = hook_alignment
    merged["packaging_priority"] = packaging_priority
    return merged


async def _execute_beat_analysis_job(job: dict) -> dict:
    payload = job.get("payload") or {}
    user_id = str(job.get("user_id") or "")
    request = BeatAnalysisRequest(**payload)
    analysis_prompt = f"""You are a YouTube packaging strategist for type beat producers.
Do NOT act like a generic SEO writer. Judge whether this upload angle is actually realistic for a smaller producer trying to get clicks and search traffic.

CHANNEL CONTEXT:
- Channel name: {request.channel_name or "Unknown"}
- Subscribers: {int(request.subscriber_count or 0)}
- Total videos: {int(request.total_videos or 0)}
- Recent average views: {int(request.recent_avg_views or 0)}

TITLE: {request.title}

TAGS ({len(request.tags)} total): {", ".join(request.tags[:50])}

DESCRIPTION: {request.description if request.description else "No description provided"}

Analyze and provide ONLY valid JSON in this format:
{{
  "overall_score": 85,
  "title_score": 90,
  "tags_score": 80,
  "seo_score": 85,
  "strengths": [
    "Strength 1",
    "Strength 2",
    "Strength 3"
  ],
  "weaknesses": [
    "Weakness 1",
    "Weakness 2"
  ],
  "suggestions": [
    "Specific actionable suggestion 1",
    "Specific actionable suggestion 2",
    "Specific actionable suggestion 3"
  ],
  "predicted_performance": "Good",
  "competition_level": "High",
  "channel_stage": "Growing",
  "channel_fit": "is this title lane realistic for this channel right now",
  "title_diagnosis": "short diagnosis of whether the title angle is too broad, realistic, or weak",
  "small_channel_strategy": "what a small producer should do differently here",
  "packaging_priority": "the single most important next fix before upload",
  "better_title_angles": [
    "Alternative title angle 1",
    "Alternative title angle 2",
    "Alternative title angle 3"
  ],
  "tag_strategy": "brief note about how tight or bloated the tag set is"
}}

SCORING CRITERIA:
- Title Score (0-100): Is it searchable? Does it include artist name? Type beat format?
- Tags Score (0-100): Relevance and intent matter more than volume. Penalize tag stuffing or off-genre tags.
- SEO Score (0-100): Overall searchability and discoverability
- Overall Score: Average of all scores

PREDICTED PERFORMANCE: "Poor" (0-40), "Average" (41-65), "Good" (66-85), "Excellent" (86-100)
COMPETITION LEVEL: "Low", "Medium", or "High"

Rules:
- Be honest, not flattering.
- Assume the channel is still growing unless the metadata is unusually sharp.
- If channel context is provided, tailor the advice to that stage instead of giving generic advice.
- If the title is broad, generic, or trapped in a crowded artist lane, say that directly.
- If tags look stuffed or irrelevant, explicitly say so and recommend a smaller, high-intent set (20-40).
- "better_title_angles" should give more winnable alternatives, not random rewrites.
- "packaging_priority" should be one decisive bottleneck, not a vague summary."""

    response = await llm_chat(
        system_message="You are a YouTube SEO expert who helps beat producers optimize their uploads for maximum discoverability. You provide specific, actionable feedback.",
        user_message=analysis_prompt,
    )

    try:
        response_text = response.strip()
        if '```json' in response_text:
            start = response_text.find('```json') + 7
            end = response_text.find('```', start)
            response_text = response_text[start:end].strip()
        elif '```' in response_text:
            start = response_text.find('```') + 3
            end = response_text.find('```', start)
            response_text = response_text[start:end].strip()
        analysis = _parse_llm_json_response(response_text)
        analysis = _augment_beat_analysis(request=request, analysis=analysis)
        await consume_credit(user_id)
        return BeatAnalysisResponse(**analysis).model_dump()
    except Exception as e:
        logging.error(f"Failed to parse beat analysis: {str(e)}")
        await consume_credit(user_id)
        fallback = BeatAnalysisResponse(
            overall_score=70,
            title_score=70,
            tags_score=70,
            seo_score=70,
            strengths=["Title looks good", "Tags are present"],
            weaknesses=["Analysis formatting issue"],
            suggestions=["Try analyzing again", "Ensure title includes artist name", "Add more specific tags"],
            predicted_performance="Average"
        ).model_dump()
        return _augment_beat_analysis(request=request, analysis=fallback)


async def _process_beat_analysis_job(job: dict) -> None:
    job_id = job["id"]
    try:
        await _update_upload_job(job_id, progress=55, message="Analyzing beat metadata...")
        result = await _execute_beat_analysis_job(job)
        await _update_upload_job(job_id, status="succeeded", progress=100, message="Beat analysis complete.", result=result, error=None, extra_updates={"completed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})
    except Exception as exc:
        await _refund_job_credit(job)
        error_message = str(exc)
        logging.error(f"Beat analysis job {job_id} failed: {error_message}")
        await _update_upload_job(job_id, status="failed", progress=100, message="Beat analysis failed.", error=error_message, extra_updates={"failed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})


async def _execute_beat_fix_job(job: dict) -> dict:
    payload = job.get("payload") or {}
    user_id = str(job.get("user_id") or "")
    request = BeatFixRequest(**payload)
    analysis = request.analysis
    issues_text = " ".join(analysis.weaknesses + analysis.suggestions).lower()

    needs_title = analysis.title_score < 70 or "title" in issues_text
    needs_tags = analysis.tags_score < 70 or "tag" in issues_text
    needs_description = (not request.description.strip()) or ("description" in issues_text) or ("seo" in issues_text)

    if not any([needs_title, needs_tags, needs_description]):
        return BeatFixResponse(
            title=request.title,
            tags=request.tags[:120],
            description=request.description,
            applied_fixes={"title": False, "tags": False, "description": False},
            notes="No critical issues detected. No fixes applied."
        ).model_dump()

    fix_prompt = f"""You are a YouTube beat upload editor. Apply fixes ONLY to areas flagged below.

Inputs:
TITLE: {request.title}
TAGS ({len(request.tags)}): {", ".join(request.tags)}
DESCRIPTION: {request.description if request.description else "No description provided"}

Analysis feedback:
Weaknesses: {analysis.weaknesses}
Suggestions: {analysis.suggestions}

Fix flags:
- title: {"YES" if needs_title else "NO"}
- tags: {"YES" if needs_tags else "NO"}
- description: {"YES" if needs_description else "NO"}

Rules:
1) If a fix flag is NO, return the original value unchanged for that field.
2) Tags must be high-intent, relevant, and NOT stuffed. Max 120 tags. Keep order sensible.
3) Title should be YouTube-searchable with the artist x artist type beat format when relevant.
4) Description must sound like a real producer upload (not an AI response). Keep the user's vibe.
5) If description is fixed, add a short pricing line if missing (e.g., "Lease: $20 | Trackout: $50 | Unlimited: $100").
6) Keep any contact/social links present in the original description.
7) Return STRICT JSON only.

Return JSON schema:
{{
  "title": "string",
  "tags": ["tag1", "tag2"],
  "description": "string",
  "applied_fixes": {{
    "title": true/false,
    "tags": true/false,
    "description": true/false
  }},
  "notes": "short summary"
}}
"""

    try:
        response = await llm_chat(
            system_message="You refine beat uploads for YouTube. Be concise, practical, and keep the creator's style.",
            user_message=fix_prompt,
        )

        response_text = response.strip()
        if '```json' in response_text:
            start = response_text.find('```json') + 7
            end = response_text.find('```', start)
            response_text = response_text[start:end].strip()
        elif '```' in response_text:
            start = response_text.find('```') + 3
            end = response_text.find('```', start)
            response_text = response_text[start:end].strip()

        fixed = json.loads(response_text)
        tags = fixed.get("tags", request.tags)
        if not isinstance(tags, list):
            tags = request.tags
        tags = tags[:120]

        result = BeatFixResponse(
            title=fixed.get("title", request.title),
            tags=tags,
            description=fixed.get("description", request.description),
            applied_fixes=fixed.get("applied_fixes", {
                "title": needs_title,
                "tags": needs_tags,
                "description": needs_description
            }),
            notes=fixed.get("notes")
        )
        await consume_credit(user_id)
        return result.model_dump()
    except Exception as e:
        logging.error(f"Failed to apply beat fixes: {str(e)}")
        await consume_credit(user_id)
        return BeatFixResponse(
            title=request.title,
            tags=request.tags[:120],
            description=request.description,
            applied_fixes={"title": False, "tags": False, "description": False},
            notes="Failed to apply fixes. Please try again."
        ).model_dump()


async def _process_beat_fix_job(job: dict) -> None:
    job_id = job["id"]
    try:
        await _update_upload_job(job_id, progress=55, message="Applying beat fixes...")
        result = await _execute_beat_fix_job(job)
        await _update_upload_job(job_id, status="succeeded", progress=100, message="Beat fixes complete.", result=result, error=None, extra_updates={"completed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})
    except Exception as exc:
        await _refund_job_credit(job)
        error_message = str(exc)
        logging.error(f"Beat fix job {job_id} failed: {error_message}")
        await _update_upload_job(job_id, status="failed", progress=100, message="Beat fix failed.", error=error_message, extra_updates={"failed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})


async def _execute_thumbnail_check_job(job: dict) -> dict:
    payload = job.get("payload") or {}
    user_id = str(job.get("user_id") or "")
    image_bytes: bytes | None = None
    image_mime = "image/jpeg"
    image_file_id = str(payload.get("image_file_id") or "").strip()

    if image_file_id:
        upload = await db.uploads.find_one({"id": image_file_id, "user_id": user_id, "file_type": "image"})
        if not upload:
            raise HTTPException(status_code=404, detail="Referenced image file not found.")
        if _visual_kind_from_upload(upload) == "video":
            raise HTTPException(status_code=400, detail="Thumbnail check only supports still images right now. Use a JPG, PNG, or WEBP.")
        if not media_storage.exists(upload):
            raise HTTPException(status_code=404, detail="Referenced image file is missing on server.")
        image_bytes = await asyncio.to_thread(media_storage.read_bytes, upload)
        ext = media_storage.get_suffix(upload)
        image_mime = ".png" == ext and "image/png" or (".webp" == ext and "image/webp" or "image/jpeg")
    else:
        image_b64 = str(payload.get("image_bytes_b64") or "")
        if image_b64:
            image_bytes = base64.b64decode(image_b64)
            image_mime = str(payload.get("image_mime") or "image/jpeg")

    if not image_bytes:
        raise HTTPException(status_code=400, detail="No image provided for thumbnail check.")

    title = str(payload.get("title") or "")
    tags = str(payload.get("tags") or "")
    description = str(payload.get("description") or "")
    llm_provider = payload.get("llm_provider")

    analysis_prompt = f"""You are a YouTube beat-thumbnail specialist and active internet-money style producer in LA (~10k subs).
Your job is to improve CTR and retention for TYPE BEAT uploads using a single static image.

Context:
- Video title: "{title}"
- Tags: "{tags}"
- Description (optional): "{description}"

Analyze like a producer who uploads daily and optimizes thumbnails for YouTube search + suggested.
Focus on:
1) Mobile legibility and instant clarity (1-second glance test)
2) Contrast, focal point, and visual hierarchy
3) Relevance to the artist/type beat vibe in the title
4) Simple, repeatable branding (corner badge, color system)
5) Whether text (if any) is minimal, bold, and useful

Avoid irrelevant advice (e.g., motion). Assume the thumbnail is a static image.
Be practical and specific to beat uploads.

Return STRICT JSON with this exact schema:
{{
  "score": 0-100,
  "verdict": "one short sentence",
  "strengths": ["..."],
  "issues": ["..."],
  "suggestions": ["..."],
  "text_overlay_suggestion": "short text idea for the thumbnail",
  "branding_suggestion": "one short branding tweak",
  "ctr_risk": "Low, Medium, or High",
  "packaging_priority": "the most important next thumbnail fix",
  "hook_alignment": "how well the thumbnail matches the title promise"
}}
"""

    response_text = await llm_chat_with_image(
        system_message="You are a ruthless but helpful beat-thumbnail critic. Be concise, actionable, and focused on CTR for type beat uploads.",
        user_message=analysis_prompt,
        image_bytes=image_bytes,
        image_mime=image_mime,
        provider=llm_provider,
        max_tokens=600,
    )

    try:
        try:
            analysis = _parse_llm_json_response(response_text)
        except Exception:
            repair_prompt = f"""Convert the following thumbnail analysis into STRICT JSON only.
Do not add commentary. Return exactly one JSON object with this schema:
{{
  "score": 0-100,
  "verdict": "one short sentence",
  "strengths": ["..."],
  "issues": ["..."],
  "suggestions": ["..."],
  "text_overlay_suggestion": "short text idea for the thumbnail",
  "branding_suggestion": "one short branding tweak",
  "ctr_risk": "Low, Medium, or High",
  "packaging_priority": "the most important next thumbnail fix",
  "hook_alignment": "how well the thumbnail matches the title promise"
}}

If a field is missing, infer a safe value.

RAW INPUT:
{response_text}
"""
            normalized_text = await llm_chat(
                system_message="You convert LLM outputs into strict valid JSON objects.",
                user_message=repair_prompt,
                temperature=0.0,
                max_tokens=500,
                provider=(llm_provider or ("openai" if os.environ.get("OPENAI_API_KEY") else None)),
                user_id=user_id,
            )
            analysis = _parse_llm_json_response(normalized_text)
        analysis = _augment_thumbnail_analysis(title=title, analysis=analysis)
        analysis["small_size"] = await _thumbnail_small_size(image_bytes)
        return ThumbnailCheckResponse(**analysis).model_dump()
    except Exception as e:
        logging.error(f"Failed to parse thumbnail analysis: {str(e)} | raw_response={response_text[:1200]}")
        fallback = ThumbnailCheckResponse(
            score=55,
            verdict="Thumbnail analysis completed but formatting failed.",
            strengths=["Clear subject or artwork present"],
            issues=["Unable to parse detailed feedback"],
            suggestions=["Try again for full details", "Increase contrast and simplify text"],
            text_overlay_suggestion="FUTURE x UZI TYPE BEAT",
            branding_suggestion="Add a consistent corner badge with your logo",
        ).model_dump()
        fallback["small_size"] = await _thumbnail_small_size(image_bytes)
        return _augment_thumbnail_analysis(title=title, analysis=fallback)


async def _thumbnail_small_size(image_bytes: bytes) -> Optional[dict]:
    try:
        return await asyncio.to_thread(thumbnail_legibility_service.small_size_check, image_bytes)
    except Exception as exc:  # the AI review still stands without it
        logging.warning(f"Small-size thumbnail check failed: {exc}")
        return None


async def _process_thumbnail_check_job(job: dict) -> None:
    job_id = job["id"]
    try:
        await _update_upload_job(job_id, progress=55, message="Analyzing thumbnail...")
        result = await _execute_thumbnail_check_job(job)
        await _update_upload_job(job_id, status="succeeded", progress=100, message="Thumbnail analysis complete.", result=result, error=None, extra_updates={"completed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})
    except Exception as exc:
        error_message = str(exc)
        logging.error(f"Thumbnail check job {job_id} failed: {error_message}")
        await _update_upload_job(job_id, status="failed", progress=100, message="Thumbnail analysis failed.", error=error_message, extra_updates={"failed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})


async def _execute_tag_generation_job(job: dict) -> dict:
    payload = job.get("payload") or {}
    user_id = str(job.get("user_id") or "")
    current_user = {"id": user_id, "_execute_inline": True}
    user_doc = await db.users.find_one({"id": user_id}, {"_id": 0, "username": 1})
    if user_doc and user_doc.get("username"):
        current_user["username"] = user_doc["username"]
    request = TagGenerationRequest(
        query=str(payload.get("query") or ""),
        custom_tags=[tag for tag in (payload.get("custom_tags") or []) if isinstance(tag, str)],
        llm_provider=payload.get("llm_provider"),
    )
    result = await generate_tags(request, current_user)
    if hasattr(result, "model_dump"):
        return result.model_dump()
    return result


async def _process_tag_generation_job(job: dict) -> None:
    job_id = job["id"]
    try:
        await _update_upload_job(job_id, progress=20, message="Gathering tag source signals...")
        result = await _execute_tag_generation_job(job)
        await _update_upload_job(job_id, status="succeeded", progress=100, message="Tag generation complete.", result=result, error=None, extra_updates={"completed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})
    except Exception as exc:
        await _refund_job_credit(job)
        error_message = str(exc)
        logging.error(f"Tag generation job {job_id} failed: {error_message}")
        await _update_upload_job(job_id, status="failed", progress=100, message="Tag generation failed.", error=error_message, extra_updates={"failed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})


async def _execute_tag_join_job(job: dict) -> dict:
    payload = job.get("payload") or {}
    current_user = {"id": str(job.get("user_id") or ""), "_execute_inline": True}
    request = TagJoinRequest(
        queries=[query for query in (payload.get("queries") or []) if isinstance(query, str)],
        candidate_tags=[tag for tag in (payload.get("candidate_tags") or []) if isinstance(tag, str)],
        max_tags=int(payload.get("max_tags") or 120),
        llm_provider=payload.get("llm_provider"),
        enrich_from_sources=bool(payload.get("enrich_from_sources", True)),
    )
    result = await join_tags_ai(request, current_user)
    if hasattr(result, "model_dump"):
        return result.model_dump()
    return result


async def _process_tag_join_job(job: dict) -> None:
    job_id = job["id"]
    try:
        await _update_upload_job(job_id, progress=20, message="Merging tag source candidates...")
        result = await _execute_tag_join_job(job)
        await _update_upload_job(job_id, status="succeeded", progress=100, message="Tag join complete.", result=result, error=None, extra_updates={"completed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})
    except Exception as exc:
        await _refund_job_credit(job)
        error_message = str(exc)
        logging.error(f"Tag join job {job_id} failed: {error_message}")
        await _update_upload_job(job_id, status="failed", progress=100, message="Tag join failed.", error=error_message, extra_updates={"failed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})


async def _estimate_best_upload_hour_utc(user_id: str) -> int:
    """
    Estimate best publish hour from the user's recent YouTube uploads.
    Falls back to 18 UTC if unavailable.
    """
    try:
        credentials = await refresh_youtube_token(user_id)
        youtube = build("youtube", "v3", credentials=credentials)
        channels_response = youtube.channels().list(part="contentDetails", mine=True).execute()
        channel_items = channels_response.get("items") or [{}]
        uploads_playlist_id = channel_items[0].get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads", "")
        video_ids = _recent_upload_ids(youtube, uploads_playlist_id, 25)
        if not video_ids:
            return 18

        videos_response = youtube.videos().list(
            part="snippet,statistics",
            id=",".join(video_ids)
        ).execute()

        buckets: dict[int, float] = {}
        for item in videos_response.get("items", []):
            published_at = (item.get("snippet", {}) or {}).get("publishedAt", "")
            if not published_at:
                continue
            dt = datetime.fromisoformat(published_at.replace("Z", "+00:00"))
            hour = dt.hour
            views = float((item.get("statistics", {}) or {}).get("viewCount", 0) or 0)
            buckets[hour] = buckets.get(hour, 0.0) + max(1.0, views)

        if not buckets:
            return 18
        return max(buckets.items(), key=lambda pair: pair[1])[0]
    except Exception:
        return 18


def _normalize_tag_list(raw_tags: list[str] | None, limit: int = 40) -> list[str]:
    tags = raw_tags or []
    cleaned: list[str] = []
    seen = set()
    for tag in tags:
        value = _clean_tag_text(str(tag or ""))
        if not value:
            continue
        key = value.lower()
        if key in seen:
            continue
        seen.add(key)
        cleaned.append(value)
        if len(cleaned) >= limit:
            break
    return cleaned


def _send_email_notification(
    to_email: str,
    subject: str,
    message: str,
    html_body: Optional[str] = None,
    reply_to: Optional[str] = None,
    unsubscribe_url: Optional[str] = None,
) -> bool:
    if not SENDGRID_API_KEY or not SENDGRID_FROM_EMAIL or not to_email:
        return False
    content = [{"type": "text/plain", "value": message}]
    if html_body:
        content.append({"type": "text/html", "value": html_body})
    payload: dict[str, Any] = {
        "personalizations": [{"to": [{"email": to_email}]}],
        "from": {"email": SENDGRID_FROM_EMAIL, "name": "SendMyBeat"},
        "subject": subject,
        "content": content,
    }
    if reply_to:
        payload["reply_to"] = {"email": reply_to}
    if unsubscribe_url:
        payload["headers"] = {
            "List-Unsubscribe": f"<{unsubscribe_url}>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        }
    try:
        resp = requests.post(
            "https://api.sendgrid.com/v3/mail/send",
            headers={
                "Authorization": f"Bearer {SENDGRID_API_KEY}",
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=12,
        )
        return resp.status_code < 400
    except Exception:
        return False


def _send_smtp_email(
    to_email: str,
    subject: str,
    message: str,
    html_body: Optional[str] = None,
    reply_to: Optional[str] = None,
    unsubscribe_url: Optional[str] = None,
) -> bool:
    """Send an email (plain text, plus an HTML version when given) through the configured SMTP
    server. Blocking; call via asyncio.to_thread. Same path Beat of the Week congrats use."""
    if not SMTP_HOST or not SMTP_FROM or not to_email:
        return False
    import smtplib
    import ssl
    from email.message import EmailMessage
    from email.utils import formataddr

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr(("SendMyBeat", SMTP_FROM))
    msg["To"] = to_email
    if reply_to:
        msg["Reply-To"] = reply_to
    if unsubscribe_url:
        # Gmail and Apple Mail show their own Unsubscribe button for this (one-click, RFC 8058).
        msg["List-Unsubscribe"] = f"<{unsubscribe_url}>"
        msg["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
    msg.set_content(message)
    if html_body:
        msg.add_alternative(html_body, subtype="html")
    try:
        context = ssl.create_default_context()
        if SMTP_PORT == 465:
            with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, context=context, timeout=15) as server:
                if SMTP_USER:
                    server.login(SMTP_USER, SMTP_PASSWORD)
                server.send_message(msg)
        else:
            with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as server:
                server.starttls(context=context)
                if SMTP_USER:
                    server.login(SMTP_USER, SMTP_PASSWORD)
                server.send_message(msg)
        return True
    except Exception as exc:
        logging.error(f"SMTP email failed: {type(exc).__name__}")
        return False


def _email_sending_configured() -> bool:
    return bool((SMTP_HOST and SMTP_FROM) or (SENDGRID_API_KEY and SENDGRID_FROM_EMAIL))


async def _send_account_email(
    to_email: str,
    subject: str,
    message: str,
    html_body: Optional[str] = None,
    reply_to: Optional[str] = None,
    unsubscribe_url: Optional[str] = None,
) -> bool:
    """SMTP first (free), then SendGrid if that's set up instead. Used by Beat of the Week and Contact.
    News emails pass unsubscribe_url (the one-click address); account emails like resets don't."""
    if SMTP_HOST and await asyncio.to_thread(
        _send_smtp_email, to_email, subject, message, html_body, reply_to, unsubscribe_url
    ):
        return True
    return await asyncio.to_thread(
        _send_email_notification, to_email, subject, message, html_body, reply_to, unsubscribe_url
    )


def _password_reset_token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _send_sms_notification(to_phone: str, message: str) -> bool:
    if not TEXTBELT_API_KEY or not to_phone:
        return False
    try:
        resp = requests.post(
            "https://textbelt.com/text",
            data={"phone": to_phone, "message": message, "key": TEXTBELT_API_KEY},
            timeout=12,
        )
        return resp.status_code < 400
    except Exception:
        return False


def _send_verification_application_email(
    *,
    current_user: dict,
    user_doc: dict,
    username: str,
    request: VerificationApplicationRequest,
    submitted_at: datetime,
) -> bool:
    subject = f"SendMyBeat verification request - {username}"
    account_email = (user_doc.get("email") or "").strip() or "No account email on file"
    stage_name = (request.stage_name or "").strip() or "Not provided"
    main_platform_url = (request.main_platform_url or "").strip() or "Not provided"
    notable_work = (request.notable_work or "").strip() or "Not provided"
    reason = (request.reason or "").strip() or "Not provided"
    message = (
        "A producer submitted a verification request.\n\n"
        f"Username: {username}\n"
        f"User ID: {current_user.get('id')}\n"
        f"Account Email: {account_email}\n"
        f"Stage Name: {stage_name}\n"
        f"Main Platform URL: {main_platform_url}\n"
        f"Notable Work: {notable_work}\n"
        f"Reason: {reason}\n"
        f"Submitted At: {submitted_at.isoformat()}\n"
    )
    return _send_email_notification(VERIFICATION_REVIEW_EMAIL, subject, message)


# ============ Auth Routes ============
@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserRegister, request: Request):
    await _check_rate_limit_persistent(f"auth:register:{_client_ip(request)}", AUTH_RATE_LIMIT_ATTEMPTS, AUTH_RATE_LIMIT_WINDOW_SECONDS)
    if user_data.email and await _email_in_use(user_data.email):
        raise HTTPException(status_code=400, detail="An account with that email already exists. Log in, or reset your password.")
    if user_data.username and await db.users.find_one({"username": user_data.username}, {"_id": 0, "id": 1}):
        raise HTTPException(status_code=400, detail="Username already exists")

    # bcrypt is deliberately slow; run it off the event loop so other requests keep moving.
    hashed_password = await asyncio.to_thread(bcrypt.hash, user_data.password)

    # Signing up with just an email: a placeholder username until they pick a producer name. Not made
    # from the email, since usernames show on public Spotlight profiles.
    picks_name_later = not user_data.username
    base = user_data.username or f"producer{secrets.randbelow(900000) + 100000}"
    user = None
    for _ in range(3):
        username = await _unique_username(base) if picks_name_later else base
        candidate = User(username=username, is_admin=False, email=user_data.email, needs_producer_name=picks_name_later)
        user_doc = candidate.model_dump()
        user_doc['password_hash'] = hashed_password
        user_doc['created_at'] = user_doc['created_at'].isoformat()
        try:
            await db.users.insert_one(user_doc)
            user = candidate
            break
        except DuplicateKeyError:
            # Another signup took this username first; the unique index stopped this one.
            if not picks_name_later:
                raise HTTPException(status_code=400, detail="Username already exists")
    if user is None:
        raise HTTPException(status_code=409, detail="Couldn't create your account. Try again.")
    if await rewards_service.maybe_grant_launch_week(db, user_doc):
        _spawn_reward_stripe_sync(user_doc["id"])
    await _ensure_producer_profile(user.id, user.username)
    
    # Generate token
    access_token = create_access_token(user.id, user.username)
    
    return TokenResponse(access_token=access_token, user=user)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(user_data: UserLogin, request: Request):
    await _check_rate_limit_persistent(f"auth:login:{_client_ip(request)}", AUTH_RATE_LIMIT_ATTEMPTS, AUTH_RATE_LIMIT_WINDOW_SECONDS)
    await _check_rate_limit_persistent(f"auth:login-user:{user_data.username}", AUTH_USER_RATE_LIMIT_ATTEMPTS, AUTH_USER_RATE_LIMIT_WINDOW_SECONDS)
    # "username" is a username or, for accounts made with an email, the email address.
    if "@" in user_data.username:
        matches = await db.users.find(
            {"email": user_data.username, "deleted": {"$ne": True}}, {"_id": 0, "id": 1}
        ).to_list(2)
        user_doc = None
        if len(matches) == 1:
            user_doc = await db.users.find_one({"id": matches[0]["id"]})
    else:
        user_doc = await db.users.find_one({"username": user_data.username, "deleted": {"$ne": True}})
    if not user_doc:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Verify password
    password_hash = user_doc.get('password_hash')
    if not password_hash or not await asyncio.to_thread(bcrypt.verify, user_data.password, password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Generate token
    access_token = create_access_token(user_doc['id'], user_doc['username'])
    await _ensure_producer_profile(user_doc['id'], user_doc['username'])
    
    user = User(
        id=user_doc['id'],
        username=user_doc['username'],
        is_admin=_is_admin_user(user_doc),
        email=user_doc.get('email'),
        needs_producer_name=bool(user_doc.get('needs_producer_name')),
        email_opt_in=user_doc.get('email_opt_in'),
        email_opt_in_at=user_doc.get('email_opt_in_at'),
        created_at=datetime.fromisoformat(user_doc['created_at']) if isinstance(user_doc['created_at'], str) else user_doc['created_at']
    )
    
    return TokenResponse(access_token=access_token, user=user)


async def _email_in_use(email: str) -> bool:
    """Whether a live account already has this email, as its sign-up email or its Google email."""
    pattern = {"$regex": f"^{re.escape(email)}$", "$options": "i"}
    return bool(await db.users.find_one(
        {"$or": [{"email": pattern}, {"google_email": pattern}], "deleted": {"$ne": True}},
        {"_id": 0, "id": 1},
    ))


@api_router.post("/auth/producer-name", response_model=TokenResponse)
async def set_producer_name(body: ProducerNameRequest, current_user: dict = Depends(get_current_user)):
    """A new account's first step: swap the placeholder username for the producer name they pick."""
    await _check_rate_limit_persistent(f"auth:producer-name:{current_user['id']}", 20, 600)
    user_doc = await db.users.find_one({"id": current_user["id"], "deleted": {"$ne": True}}, {"_id": 0, "password_hash": 0})
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")
    if not user_doc.get("needs_producer_name"):
        raise HTTPException(status_code=409, detail="Your producer name is already set.")
    name = body.name
    if name != user_doc.get("username"):
        if await db.users.find_one({"username": name}, {"_id": 0, "id": 1}):
            raise HTTPException(status_code=400, detail="That name is taken. Try another.")
        try:
            result = await db.users.update_one(
                {"id": user_doc["id"], "needs_producer_name": True},
                {"$set": {"username": name, "needs_producer_name": False}},
            )
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="That name is taken. Try another.")
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="Your producer name is already set.")
        await db.producer_profiles.update_one(
            {"user_id": user_doc["id"]},
            {"$set": {"username": name, "updated_at": datetime.now(timezone.utc)}},
        )
    else:
        await db.users.update_one({"id": user_doc["id"]}, {"$set": {"needs_producer_name": False}})
    if body.email_opt_in is not None:
        consent = email_consent_service.consent_fields(body.email_opt_in, "signup")
        await db.users.update_one({"id": user_doc["id"]}, {"$set": consent})
        user_doc.update(consent)
    await _ensure_producer_profile(user_doc["id"], name)

    created_at = user_doc.get("created_at")
    user_doc.update({"username": name, "needs_producer_name": False, "is_admin": _is_admin_user(user_doc)})
    user_doc["created_at"] = datetime.fromisoformat(created_at) if isinstance(created_at, str) else (created_at or datetime.now(timezone.utc))
    user = User(**user_doc)
    return TokenResponse(access_token=create_access_token(user.id, user.username), user=user)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: dict = Depends(get_current_user)):
    user_doc = await db.users.find_one(
        {"id": current_user['id'], "deleted": {"$ne": True}},
        {"_id": 0},
    )
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")
    user_doc["has_password"] = bool(user_doc.pop("password_hash", None))
    
    if isinstance(user_doc['created_at'], str):
        user_doc['created_at'] = datetime.fromisoformat(user_doc['created_at'])
    user_doc["is_admin"] = _is_admin_user(user_doc)

    return User(**user_doc)


_LIVE_SUBSCRIPTION_STATUSES = {"active", "trialing", "past_due", "unpaid", "incomplete"}


@api_router.post("/auth/delete-account")
async def delete_my_account(body: DeleteAccountRequest, current_user: dict = Depends(get_current_user)):
    """Delete your own account: cancels a paid plan right away, removes your profile and YouTube link."""
    user_id = current_user["id"]
    await _check_rate_limit_persistent(f"auth:delete:{user_id}", 5, 900)
    if (body.confirm or "").strip().upper() != "DELETE":
        raise HTTPException(status_code=400, detail="Type DELETE to confirm.")

    user_doc = await db.users.find_one({"id": user_id, "deleted": {"$ne": True}})
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")
    if _is_admin_user(user_doc):
        raise HTTPException(status_code=400, detail="Admin accounts can't be deleted from here.")

    password_hash = user_doc.get("password_hash")
    if password_hash:
        if not body.password or not await asyncio.to_thread(bcrypt.verify, body.password, password_hash):
            raise HTTPException(status_code=401, detail="That password isn't right.")

    await _cancel_reward_stripe_subscription(user_id)
    # Stop billing before the account goes, so nobody pays for an account that no longer exists.
    subscription_id = str(user_doc.get("stripe_subscription_id") or "").strip()
    if subscription_id and stripe.api_key:
        try:
            subscription = await asyncio.to_thread(stripe.Subscription.retrieve, subscription_id)
            if subscription.get("status") in _LIVE_SUBSCRIPTION_STATUSES:
                await asyncio.to_thread(stripe.Subscription.cancel, subscription_id)
        except stripe.error.InvalidRequestError as exc:
            logging.warning(f"Delete account: subscription {subscription_id} not found or already ended: {exc}")
        except Exception as exc:
            logging.error(f"Delete account: could not cancel subscription {subscription_id}: {exc}")
            raise HTTPException(
                status_code=502,
                detail="We couldn't cancel your plan just now, so your account wasn't deleted. Try again in a minute.",
            )

    await db.youtube_connections.delete_many({"user_id": user_id})
    cleared = await _clear_user_spotlight_records(user_id)
    result = await db.users.delete_one({"id": user_id})
    logging.info(f"User {user_id} deleted their own account; cleared {cleared}")
    return {"success": True, "deleted": bool(getattr(result, "deleted_count", 0))}


_FORGOT_PASSWORD_REPLY = {
    "success": True,
    "message": "If that account has an email on file, a reset link is on its way. Check your inbox and spam folder.",
}


@api_router.post("/auth/forgot-password")
async def forgot_password(body: ForgotPasswordRequest, request: Request):
    """Email a one-hour reset link. Always gives the same answer, so it can't be used to find accounts."""
    await _check_rate_limit_persistent(f"auth:forgot:{_client_ip(request)}", 5, 900)
    identifier = re.sub(r"\s+", "", body.identifier.strip().lower())
    if "@" in identifier:
        try:
            email = _normalize_email(identifier)
        except ValueError:
            return _FORGOT_PASSWORD_REPLY
        users = await db.users.find(
            {"email": email, "deleted": {"$ne": True}}, {"_id": 0, "id": 1, "username": 1, "email": 1}
        ).to_list(5)
    else:
        user_doc = await db.users.find_one(
            {"username": identifier, "deleted": {"$ne": True}}, {"_id": 0, "id": 1, "username": 1, "email": 1}
        )
        users = [user_doc] if user_doc and user_doc.get("email") else []
    if not users:
        return _FORGOT_PASSWORD_REPLY
    if not _email_sending_configured():
        logging.warning("Password reset asked for, but no email sending is configured (SMTP_HOST or SendGrid).")
        return _FORGOT_PASSWORD_REPLY

    expires_at = datetime.now(timezone.utc) + timedelta(minutes=PASSWORD_RESET_TTL_MINUTES)
    links = []
    for user_doc in users:
        # One email per address per 15 minutes, whatever IP asks.
        try:
            await _check_rate_limit_persistent(f"auth:forgot-user:{user_doc['id']}", 3, 900)
        except HTTPException:
            continue
        token = secrets.token_urlsafe(32)
        await db.users.update_one(
            {"id": user_doc["id"]},
            {"$set": {
                "password_reset_token_hash": _password_reset_token_hash(token),
                "password_reset_expires_at": expires_at.isoformat(),
            }},
        )
        links.append((user_doc["username"], f"{FRONTEND_URL.rstrip('/')}/reset-password?token={token}"))
    if not links:
        return _FORGOT_PASSWORD_REPLY

    lines = [f"Username: {username}\nReset link: {link}" for username, link in links]
    message = (
        "Someone asked to reset the password for your SendMyBeat account.\n\n"
        + "\n\n".join(lines)
        + f"\n\nThe link works once and expires in {PASSWORD_RESET_TTL_MINUTES} minutes. "
        "If you didn't ask for this, you can ignore this email; your password stays the same.\n"
    )
    sent = await _send_account_email(users[0]["email"], "Reset your SendMyBeat password", message)
    if not sent:
        logging.error("Password reset email could not be sent.")
    return _FORGOT_PASSWORD_REPLY


@api_router.post("/auth/reset-password", response_model=TokenResponse)
async def reset_password(body: ResetPasswordRequest, request: Request):
    """Set a new password from an emailed link, and sign in."""
    await _check_rate_limit_persistent(f"auth:reset:{_client_ip(request)}", AUTH_RATE_LIMIT_ATTEMPTS, AUTH_RATE_LIMIT_WINDOW_SECONDS)
    token_hash = _password_reset_token_hash(body.token.strip())
    now_iso = datetime.now(timezone.utc).isoformat()
    user_doc = await db.users.find_one({
        "password_reset_token_hash": token_hash,
        "password_reset_expires_at": {"$gt": now_iso},
        "deleted": {"$ne": True},
    })
    if not user_doc:
        raise HTTPException(status_code=400, detail="This reset link has expired or was already used. Ask for a new one.")
    hashed_password = await asyncio.to_thread(bcrypt.hash, body.password)
    # Clear the token in the same conditional write, so a link only works once.
    result = await db.users.update_one(
        {"id": user_doc["id"], "password_reset_token_hash": token_hash},
        {
            "$set": {"password_hash": hashed_password, "password_changed_at": now_iso},
            "$unset": {"password_reset_token_hash": "", "password_reset_expires_at": ""},
        },
    )
    if int(getattr(result, "modified_count", 0) or 0) != 1:
        raise HTTPException(status_code=400, detail="This reset link has expired or was already used. Ask for a new one.")
    await _ensure_producer_profile(user_doc["id"], user_doc["username"])
    created_at = user_doc.get("created_at")
    user = User(
        id=user_doc["id"],
        username=user_doc["username"],
        is_admin=_is_admin_user(user_doc),
        email=user_doc.get("email"),
        needs_producer_name=bool(user_doc.get("needs_producer_name")),
        created_at=datetime.fromisoformat(created_at) if isinstance(created_at, str) else (created_at or datetime.now(timezone.utc)),
    )
    return TokenResponse(access_token=create_access_token(user_doc["id"], user_doc["username"]), user=user)


@api_router.put("/auth/email")
async def update_account_email(body: AccountEmailRequest, current_user: dict = Depends(get_current_user)):
    """Add, change or remove the email used for password resets."""
    _enforce_action_rate_limit(
        f"account_email:{current_user['id']}", limit=10, window_seconds=3600,
        detail_message="Too many email changes. Try again in a bit.",
    )
    if body.email:
        await db.users.update_one({"id": current_user["id"]}, {"$set": {"email": body.email}})
    else:
        await db.users.update_one({"id": current_user["id"]}, {"$unset": {"email": ""}})
    return {"success": True, "email": body.email}


@api_router.put("/auth/email-preferences")
async def update_email_preferences(body: EmailPreferencesRequest, current_user: dict = Depends(get_current_user)):
    """Settings: turn emails from SendMyBeat (Beat of the Week, news) on or off."""
    _enforce_action_rate_limit(
        f"email_prefs:{current_user['id']}", limit=30, window_seconds=3600,
        detail_message="Too many changes. Try again in a bit.",
    )
    consent = email_consent_service.consent_fields(body.email_opt_in, "settings")
    await db.users.update_one({"id": current_user["id"]}, {"$set": consent})
    return {"success": True, "email_opt_in": consent["email_opt_in"], "email_opt_in_at": consent["email_opt_in_at"]}


def _email_unsubscribe_links(user_id: str) -> dict:
    """The footer link (a page on the site) and the one-click address mail apps use."""
    token = email_consent_service.make_unsubscribe_token(user_id, JWT_SECRET)
    return {
        "page": email_consent_service.unsubscribe_page_url(FRONTEND_URL, token),
        "one_click": email_consent_service.one_click_url(BACKEND_URL, token),
    }


async def _set_email_choice_from_link(token: str, opt_in: bool, request: Request) -> dict:
    await _check_rate_limit_persistent(f"email:unsubscribe:{_client_ip(request)}", 30, 3600)
    user_id = email_consent_service.read_unsubscribe_token(token, JWT_SECRET)
    if not user_id:
        raise HTTPException(status_code=400, detail="This link doesn't work. Change your email choice in Settings instead.")
    result = await db.users.update_one(
        {"id": user_id, "deleted": {"$ne": True}},
        {"$set": email_consent_service.consent_fields(opt_in, "unsubscribe_link")},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="That account doesn't exist anymore.")
    return {"success": True, "email_opt_in": opt_in}


@api_router.post("/email/unsubscribe")
async def email_unsubscribe(request: Request, token: str = Query(..., max_length=300)):
    """The Unsubscribe link in emails (and mail apps' one-click unsubscribe). No sign-in needed:
    the signed token only turns this one account's emails off."""
    return await _set_email_choice_from_link(token, False, request)


@api_router.post("/email/resubscribe")
async def email_resubscribe(request: Request, token: str = Query(..., max_length=300)):
    """"Changed your mind?" on the unsubscribe page: turns emails back on with the same link."""
    return await _set_email_choice_from_link(token, True, request)

@api_router.post("/theme/generate", response_model=ThemeGenerateResponse)
async def generate_theme(request: ThemeGenerateRequest, current_user: dict = Depends(get_current_user)):
    status = await get_user_subscription_status(current_user['id'])
    if not status.get("is_subscribed"):
        raise HTTPException(
            status_code=402,
            detail="AI Theme Generator is a Pro feature. Upgrade to Pro to generate custom AI themes."
        )

    _enforce_action_rate_limit(
        f"theme_generate:{current_user['id']}", limit=10, window_seconds=3600,
        detail_message="You've made a lot of themes. Try again in a bit.",
    )
    mode = (request.mode or "auto").strip().lower()
    if mode not in {"auto", "light", "dark"}:
        mode = "auto"

    user_prompt = (request.prompt or "").strip()
    if not user_prompt:
        user_prompt = "Create a premium producer dashboard theme that feels modern, bold, and readable."

    system_message = (
        "You design website color themes. "
        "Return only JSON with keys: theme_name, description, variables. "
        "variables must include only these CSS variables: "
        "--bg-primary, --bg-secondary, --bg-tertiary, --text-primary, --text-secondary, "
        "--accent-primary, --accent-secondary, --border-color, --card-bg, --shadow, --glow. "
        "Use valid CSS color values only (hex, rgb/rgba, hsl/hsla). No prose."
    )

    llm_input = (
        f"Mode preference: {mode}\n"
        f"Prompt: {user_prompt}\n"
        "Output example:\n"
        "{\n"
        "  \"theme_name\": \"Ocean Pulse\",\n"
        "  \"description\": \"Deep blue neon producer UI\",\n"
        "  \"variables\": {\n"
        "    \"--bg-primary\": \"#0b1220\",\n"
        "    \"--bg-secondary\": \"#111a2d\",\n"
        "    \"--bg-tertiary\": \"#16233c\",\n"
        "    \"--text-primary\": \"#e5f0ff\",\n"
        "    \"--text-secondary\": \"#9ec5ff\",\n"
        "    \"--accent-primary\": \"#3b82f6\",\n"
        "    \"--accent-secondary\": \"#60a5fa\",\n"
        "    \"--border-color\": \"rgba(96, 165, 250, 0.35)\",\n"
        "    \"--card-bg\": \"rgba(14, 23, 40, 0.75)\",\n"
        "    \"--shadow\": \"rgba(5, 9, 20, 0.45)\",\n"
        "    \"--glow\": \"rgba(59, 130, 246, 0.35)\"\n"
        "  }\n"
        "}"
    )

    try:
        response_text = await llm_chat(
            system_message=system_message,
            user_message=llm_input,
            temperature=0.85,
            max_tokens=500,
            user_id=current_user.get("id"),
        )
        parsed = _extract_json_object(response_text)
        variables = _sanitize_theme_variables(parsed.get("variables"))
        if len(variables) < 6:
            raise ValueError("Insufficient theme variables returned by LLM")

        return ThemeGenerateResponse(
            theme_name=str(parsed.get("theme_name") or "AI Theme").strip()[:60],
            description=str(parsed.get("description") or "Generated with Grok").strip()[:180],
            variables=variables,
        )
    except Exception as exc:
        logging.error(f"Failed to generate AI theme: {str(exc)}")
        raise HTTPException(status_code=500, detail="Failed to generate AI theme")


# ============ YouTube OAuth Routes ============
YOUTUBE_OAUTH_STATE_TTL = timedelta(minutes=15)


async def _new_youtube_oauth_state(user_id: str, requested_scope: str | None = None) -> str:
    state = secrets.token_urlsafe(32)
    await db.users.update_one(
        {"id": user_id},
        {"$set": {
            "youtube_oauth_state_hash": hashlib.sha256(state.encode()).hexdigest(),
            "youtube_oauth_state_expires": (datetime.now(timezone.utc) + YOUTUBE_OAUTH_STATE_TTL).isoformat(),
            # What this link asked Google for, so the callback can check it was granted.
            "youtube_oauth_requested_scope": requested_scope,
        }},
    )
    return state


async def _use_youtube_oauth_state(user_id: str, state: str) -> Optional[dict]:
    """The user's state record, once, for the state this user was given (None otherwise); it's
    cleared so it can't be replayed. Holds youtube_oauth_requested_scope when the link set one."""
    if not state:
        return None
    doc = await db.users.find_one_and_update(
        {
            "id": user_id,
            "youtube_oauth_state_hash": hashlib.sha256(state.encode()).hexdigest(),
            "youtube_oauth_state_expires": {"$gt": datetime.now(timezone.utc).isoformat()},
        },
        {"$unset": {"youtube_oauth_state_hash": "", "youtube_oauth_state_expires": "", "youtube_oauth_requested_scope": ""}},
        projection={"_id": 0, "id": 1, "youtube_oauth_requested_scope": 1},
    )
    return doc or None


YOUTUBE_PLAYLIST_SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl"
YOUTUBE_UPLOAD_SCOPE = "https://www.googleapis.com/auth/youtube.upload"
YOUTUBE_READONLY_SCOPE = "https://www.googleapis.com/auth/youtube.readonly"
YOUTUBE_FULL_SCOPE = "https://www.googleapis.com/auth/youtube"
# Scopes that allow videos.insert, and scopes that allow reading the producer's own channel.
YOUTUBE_UPLOAD_CAPABLE_SCOPES = frozenset({YOUTUBE_UPLOAD_SCOPE, YOUTUBE_FULL_SCOPE, YOUTUBE_PLAYLIST_SCOPE})
YOUTUBE_STATS_CAPABLE_SCOPES = frozenset({YOUTUBE_READONLY_SCOPE, YOUTUBE_FULL_SCOPE, YOUTUBE_PLAYLIST_SCOPE})
YOUTUBE_STATS_SCOPE_MISSING_MESSAGE = (
    "To read your channel stats, SendMyBeat needs one more permission from Google. "
    "Tap Allow and it takes one click."
)
YOUTUBE_STATS_PERMISSION_CODE = "youtube_stats_permission"
# Shown when Google gave us a YouTube connection without upload access (the producer unticked it).
YOUTUBE_UPLOAD_SCOPE_MISSING_MESSAGE = (
    "SendMyBeat doesn't have permission to upload to your YouTube channel yet. Tap Connect "
    "YouTube and press Allow on Google's screen."
)


def _youtube_upload_scope_missing(scopes: Any) -> bool:
    """True only when the saved grant is known and has no upload access.

    Connections saved before scopes were recorded have no list; those are left alone, since
    many of them upload fine.
    """
    if scopes is None:
        return False
    if isinstance(scopes, str):
        scopes = scopes.split()
    return not (set(scopes or []) & YOUTUBE_UPLOAD_CAPABLE_SCOPES)


def _youtube_stats_scope_missing(scopes: Any) -> bool:
    """True only when the saved grant is known and can't read the producer's own channel."""
    if scopes is None:
        return False
    if isinstance(scopes, str):
        scopes = scopes.split()
    return not (set(scopes or []) & YOUTUBE_STATS_CAPABLE_SCOPES)


def _youtube_connect_scope(*, playlists: bool = False, stats: bool = False) -> str:
    """The one scope a Connect YouTube link asks for.

    Google shows tick boxes, which people untick, whenever a screen asks for more than one
    permission or mixes sign-in with YouTube. One scope per screen gives a plain Allow button.
    Uploads ask for youtube.upload; channel stats ask for youtube.readonly when first needed;
    playlists ask for youtube.force-ssl, which also covers uploads and stats.
    """
    if playlists:
        return YOUTUBE_PLAYLIST_SCOPE
    if stats:
        return YOUTUBE_READONLY_SCOPE
    return YOUTUBE_UPLOAD_SCOPE


def _is_youtube_scope_error(message: str) -> bool:
    lowered = (message or "").lower()
    return "insufficientpermissions" in lowered or "insufficient authentication scopes" in lowered


@api_router.get("/youtube/auth-url")
async def get_youtube_auth_url(playlists: bool = False, stats: bool = False, current_user: dict = Depends(get_current_user)):
    """Get the Google OAuth URL for YouTube access"""
    if GOOGLE_CLIENT_ID == 'your_google_client_id_here':
        raise HTTPException(
            status_code=400,
            detail="Google OAuth not configured. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env"
        )
    
    # One permission per screen, so Google shows a plain Allow button with nothing to untick.
    # include_granted_scopes keeps everything granted before (sign-in, earlier YouTube permissions).
    requested_scope = _youtube_connect_scope(playlists=playlists, stats=stats)
    params = {
        'client_id': GOOGLE_CLIENT_ID,
        'redirect_uri': f"{FRONTEND_URL}/youtube-callback",
        'response_type': 'code',
        'scope': requested_scope,
        'include_granted_scopes': 'true',
        'access_type': 'offline',
        'prompt': 'consent',
        'state': await _new_youtube_oauth_state(current_user['id'], requested_scope),
    }
    
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"
    return {"auth_url": auth_url}

async def _save_youtube_connection(user_id: str, tokens: dict, user_info: dict) -> None:
    """Store a Google account's YouTube tokens (encrypted) for this user."""
    token_expiry = datetime.now(timezone.utc) + timedelta(hours=1)
    await db.youtube_connections.update_one(
        {"user_id": user_id},
        {
            "$set": {
                "user_id": user_id,
                "google_email": user_info.get('email'),
                "profile_picture": user_info.get('picture'),
                "name": user_info.get('name'),
                "access_token": None,
                "refresh_token": None,
                "access_token_encrypted": _encrypt_secret_value(tokens['access_token']),
                "refresh_token_encrypted": _encrypt_secret_value(tokens.get('refresh_token')),
                "token_expiry": token_expiry.isoformat(),
                "connected_at": datetime.now(timezone.utc).isoformat(),
                "scopes": str(tokens.get("scope") or "").split(),
            }
        },
        upsert=True
    )


@api_router.post("/youtube/connect")
async def connect_youtube(
    code: str = Form(..., max_length=2000),
    state: str = Form("", max_length=200),
    current_user: dict = Depends(get_current_user),
    request: Request = None,
):
    """Exchange authorization code for tokens and store them"""
    if request is not None:
        await _check_rate_limit_persistent(f"youtube:connect:{current_user['id']}:{_client_ip(request)}", 12, 600)
    state_doc = await _use_youtube_oauth_state(current_user["id"], state)
    if not state_doc:
        raise HTTPException(status_code=400, detail="This YouTube link expired or wasn't started here. Try connecting again.")
    requested_scope = str(state_doc.get("youtube_oauth_requested_scope") or YOUTUBE_UPLOAD_SCOPE)
    try:
        # Exchange code for tokens manually to avoid scope validation issues
        token_url = "https://oauth2.googleapis.com/token"
        data = {
            "code": code,
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "redirect_uri": f"{FRONTEND_URL}/youtube-callback",
            "grant_type": "authorization_code"
        }
        
        token_response = await asyncio.to_thread(requests.post, token_url, data=data, timeout=15)
        if token_response.status_code != 200:
            raise Exception(f"Token exchange failed: {token_response.text}")
        
        tokens = token_response.json()
        
        # Create credentials from tokens
        credentials = Credentials(
            token=tokens['access_token'],
            refresh_token=tokens.get('refresh_token'),
            token_uri="https://oauth2.googleapis.com/token",
            client_id=GOOGLE_CLIENT_ID,
            client_secret=GOOGLE_CLIENT_SECRET
        )
        
        granted = str(tokens.get("scope") or "").split()
        if requested_scope == YOUTUBE_READONLY_SCOPE:
            missing_message = YOUTUBE_STATS_SCOPE_MISSING_MESSAGE if _youtube_stats_scope_missing(granted) else None
        elif requested_scope == YOUTUBE_PLAYLIST_SCOPE:
            missing_message = None if YOUTUBE_PLAYLIST_SCOPE in granted else YOUTUBE_UPLOAD_SCOPE_MISSING_MESSAGE
        else:
            missing_message = YOUTUBE_UPLOAD_SCOPE_MISSING_MESSAGE if _youtube_upload_scope_missing(granted) else None
        if missing_message:
            # Without the permission this link asked for, the feature would fail later (an upload
            # at the very end, after the render), so the connection isn't saved.
            logging.warning("YouTube connect without %s for user_id=%s", requested_scope, current_user['id'])
            raise HTTPException(status_code=400, detail=missing_message)

        # Name and email for the YouTube card. They come from the sign-in permissions, which
        # include_granted_scopes carries over for Google accounts; an email account may not have
        # them, and that's fine.
        try:
            oauth2_service = await asyncio.to_thread(build, 'oauth2', 'v2', credentials=credentials)
            user_info = await asyncio.to_thread(oauth2_service.userinfo().get().execute)
        except Exception as exc:
            logging.info("YouTube connect: no Google profile for user_id=%s (%s)", current_user['id'], exc)
            user_info = {}

        await _save_youtube_connection(current_user['id'], tokens, user_info)

        return {
            "success": True, 
            "email": user_info.get('email'),
            "profile_picture": user_info.get('picture'),
            "name": user_info.get('name')
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"YouTube connection error: {str(e)}")
        raise HTTPException(status_code=400, detail="Failed to connect YouTube account. Please try again.")

# ============ Google sign-in ============
# "Continue with Google" signs in (or signs up) and connects YouTube in one consent screen.
# It reuses the YouTube redirect page; the state starts with GOOGLE_SIGNIN_STATE_PREFIX so that
# page knows to sign in rather than link YouTube to an account that's already signed in.
GOOGLE_SIGNIN_STATE_PREFIX = "signin."
# Sign-in asks only for sign-in permissions, so Google shows no tick boxes. YouTube is a separate
# one-permission screen afterwards (see _youtube_connect_scope).
GOOGLE_SIGNIN_SCOPES = (
    "openid",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
)


class GoogleSignInRequest(BaseModel):
    code: str = Field(max_length=2000)
    state: str = Field(max_length=200)


async def _new_google_signin_state() -> str:
    state = GOOGLE_SIGNIN_STATE_PREFIX + secrets.token_urlsafe(32)
    await db.oauth_states.insert_one({
        "state_hash": hashlib.sha256(state.encode()).hexdigest(),
        "kind": "google_signin",
        "expires_at": (datetime.now(timezone.utc) + YOUTUBE_OAUTH_STATE_TTL).isoformat(),
    })
    return state


async def _use_google_signin_state(state: str) -> bool:
    """True once for a state this server issued in the last few minutes."""
    if not state or not state.startswith(GOOGLE_SIGNIN_STATE_PREFIX):
        return False
    doc = await db.oauth_states.find_one_and_delete({
        "state_hash": hashlib.sha256(state.encode()).hexdigest(),
        "kind": "google_signin",
        "expires_at": {"$gt": datetime.now(timezone.utc).isoformat()},
    })
    return bool(doc)


def _username_base_from_google(user_info: dict) -> str:
    """A username in the register form's format (a-z, 0-9, _ . -, 3 to 32) from a Google name or email."""
    raw = (user_info.get("name") or (user_info.get("email") or "").split("@")[0] or "producer").lower()
    base = re.sub(r"[^a-z0-9_.-]", "", re.sub(r"\s+", "", raw))[:24]
    return base if len(base) >= 3 else f"producer{base}"


async def _unique_username(base: str) -> str:
    candidate = base
    for _ in range(20):
        if not await db.users.find_one({"username": candidate}, {"_id": 0, "id": 1}):
            return candidate
        candidate = f"{base}{secrets.randbelow(9000) + 1000}"
    return f"{base}{secrets.token_hex(3)}"


async def _find_or_create_google_user(user_info: dict) -> dict:
    google_sub = str(user_info.get("id") or user_info.get("sub") or "").strip()
    email = (user_info.get("email") or "").strip().lower()
    if not google_sub:
        raise HTTPException(status_code=400, detail="Google didn't return an account id. Try again.")
    user_doc = await db.users.find_one({"google_sub": google_sub, "deleted": {"$ne": True}})
    if user_doc:
        return user_doc
    # An existing account that already connected this Google account for YouTube: sign into it.
    if email and user_info.get("verified_email", True):
        linked = await db.youtube_connections.find(
            {"google_email": {"$regex": f"^{re.escape(email)}$", "$options": "i"}},
            {"_id": 0, "user_id": 1},
        ).to_list(5)
        linked_ids = {row.get("user_id") for row in linked if row.get("user_id")}
        if len(linked_ids) == 1:
            user_doc = await db.users.find_one({"id": next(iter(linked_ids)), "deleted": {"$ne": True}})
            if user_doc:
                await db.users.update_one({"id": user_doc["id"]}, {"$set": {"google_sub": google_sub}})
                return {**user_doc, "google_sub": google_sub}
    # A new account.
    base = _username_base_from_google(user_info)
    for _ in range(3):
        user = User(username=await _unique_username(base), is_admin=False, email=email or None, needs_producer_name=True)
        user_doc = user.model_dump()
        user_doc["created_at"] = user_doc["created_at"].isoformat()
        user_doc.update({"auth_provider": "google", "google_sub": google_sub, "google_email": email or None})
        try:
            await db.users.insert_one(user_doc)
        except DuplicateKeyError:
            continue
        if await rewards_service.maybe_grant_launch_week(db, user_doc):
            _spawn_reward_stripe_sync(user_doc["id"])
        return user_doc
    raise HTTPException(status_code=409, detail="Couldn't create your account. Try again.")


async def _link_google_profile(user_doc: dict, user_info: dict) -> None:
    """Make sure the Spotlight profile exists and has a picture, then find the YouTube channel."""
    await _ensure_producer_profile(user_doc["id"], user_doc.get("username") or "producer")
    picture = user_info.get("picture")
    if picture:
        await db.producer_profiles.update_one(
            {"user_id": user_doc["id"], "$or": [{"avatar_url": None}, {"avatar_url": ""}, {"avatar_url": {"$exists": False}}]},
            {"$set": {"avatar_url": picture, "updated_at": datetime.now(timezone.utc)}},
        )
    try:
        await _ensure_producer_youtube_channel_id(user_doc["id"])
    except Exception as exc:
        logging.warning(f"Could not look up the YouTube channel after Google sign-in: {exc}")


@api_router.get("/auth/google/url")
async def get_google_signin_url(request: Request):
    if GOOGLE_CLIENT_ID == 'your_google_client_id_here':
        raise HTTPException(status_code=400, detail="Google sign-in isn't set up.")
    await _check_rate_limit_persistent(f"auth:google-url:{_client_ip(request)}", 30, 600)
    params = {
        'client_id': GOOGLE_CLIENT_ID,
        'redirect_uri': f"{FRONTEND_URL}/youtube-callback",
        'response_type': 'code',
        'scope': " ".join(GOOGLE_SIGNIN_SCOPES),
        'include_granted_scopes': 'true',
        'access_type': 'offline',
        'prompt': 'consent select_account',
        'state': await _new_google_signin_state(),
    }
    return {"auth_url": f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"}


@api_router.post("/auth/google", response_model=TokenResponse)
async def google_signin(body: GoogleSignInRequest, request: Request):
    await _check_rate_limit_persistent(f"auth:google:{_client_ip(request)}", AUTH_RATE_LIMIT_ATTEMPTS, AUTH_RATE_LIMIT_WINDOW_SECONDS)
    if not await _use_google_signin_state(body.state):
        raise HTTPException(status_code=400, detail="This sign-in link expired. Try Continue with Google again.")
    token_response = await asyncio.to_thread(
        requests.post,
        "https://oauth2.googleapis.com/token",
        data={
            "code": body.code,
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "redirect_uri": f"{FRONTEND_URL}/youtube-callback",
            "grant_type": "authorization_code",
        },
        timeout=15,
    )
    if token_response.status_code != 200:
        logging.error(f"Google sign-in token exchange failed: {token_response.status_code}")
        raise HTTPException(status_code=400, detail="Google sign-in failed. Try again.")
    tokens = token_response.json()
    try:
        credentials = Credentials(
            token=tokens['access_token'],
            refresh_token=tokens.get('refresh_token'),
            token_uri="https://oauth2.googleapis.com/token",
            client_id=GOOGLE_CLIENT_ID,
            client_secret=GOOGLE_CLIENT_SECRET,
        )
        oauth2_service = await asyncio.to_thread(build, 'oauth2', 'v2', credentials=credentials)
        user_info = await asyncio.to_thread(oauth2_service.userinfo().get().execute)
    except Exception as exc:
        logging.error(f"Google sign-in profile lookup failed: {exc}")
        raise HTTPException(status_code=400, detail="Google sign-in failed. Try again.")

    user_doc = await _find_or_create_google_user(user_info)
    granted = set(str(tokens.get("scope") or "").split())
    # A returning producer may already have granted YouTube uploads (include_granted_scopes brings
    # it back); connect YouTube only when upload access is in the grant.
    if not _youtube_upload_scope_missing(granted):
        await _save_youtube_connection(user_doc["id"], tokens, user_info)
    await _link_google_profile(user_doc, user_info)

    created_at = user_doc.get("created_at")
    user = User(
        id=user_doc["id"],
        username=user_doc["username"],
        is_admin=_is_admin_user(user_doc),
        email=user_doc.get("email"),
        needs_producer_name=bool(user_doc.get("needs_producer_name")),
        created_at=datetime.fromisoformat(created_at) if isinstance(created_at, str) else (created_at or datetime.now(timezone.utc)),
    )
    return TokenResponse(access_token=create_access_token(user_doc["id"], user_doc["username"]), user=user)


@api_router.get("/youtube/status", response_model=YouTubeConnectionStatus)
async def get_youtube_status(current_user: dict = Depends(get_current_user)):
    """Check if user has connected their YouTube account"""
    connection = await db.youtube_connections.find_one({"user_id": current_user['id']})
    
    if connection:
        upload_allowed = not _youtube_upload_scope_missing(connection.get('scopes'))
        return YouTubeConnectionStatus(
            # "connected" means ready to upload: without that permission the app shows Connect,
            # which asks Google for it.
            connected=upload_allowed,
            email=connection.get('google_email'),
            profile_picture=connection.get('profile_picture'),
            name=connection.get('name'),
            playlists_allowed=publish_extras_service.has_playlist_scope(connection.get('scopes')),
            custom_thumbnails_allowed=connection.get('custom_thumbnails_allowed'),
            upload_allowed=upload_allowed,
            stats_allowed=not _youtube_stats_scope_missing(connection.get('scopes')),
        )
    return YouTubeConnectionStatus(connected=False, upload_allowed=False, stats_allowed=False)

@api_router.delete("/youtube/disconnect")
async def disconnect_youtube(current_user: dict = Depends(get_current_user)):
    """Disconnect YouTube account"""
    await db.youtube_connections.delete_one({"user_id": current_user['id']})
    return {"success": True, "message": "YouTube account disconnected"}

@api_router.post("/youtube/analytics")
async def get_youtube_analytics(current_user: dict = Depends(get_current_user)):
    """Create a background job for channel analytics."""
    try:
        await _guard_heavy_feature(current_user=current_user, feature_key="channel_analytics", job_type="channel_analytics")
        _enforce_action_rate_limit(
            f"channel_analytics:{current_user['id']}",
            limit=4,
            window_seconds=300,
            detail_message="Too many channel analytics requests. Try again in a few minutes.",
        )
        payload = await _build_channel_analytics_job_payload(current_user)
        cache_key = str(payload.get("cache_key") or "").strip()
        if cache_key:
            cached = await _get_cached_ai_payload(cache_key)
            if cached:
                return {"success": True, "queued": False, "cached": True, "result": cached}
            active_job = await _find_active_background_job(current_user=current_user, job_type="channel_analytics", cache_key=cache_key)
            if active_job:
                return {"success": True, "queued": True, "message": "Channel analysis already in progress.", "job": _sanitize_upload_job_doc(active_job)}
        job_doc = await _queue_paid_job(
            current_user=current_user,
            job_type="channel_analytics",
            payload=payload,
            message="Queued channel analytics job.",
            feature_name="analytics",
        )
        return {"success": True, "queued": True, "message": "Channel analysis queued.", "job": _sanitize_upload_job_doc(job_doc)}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"YouTube analytics queueing error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to analyze channel. Please try again.")




# ============ Grow in 120 Routes ============
@api_router.post("/growth/start")
async def start_growth_challenge(request: Request, current_user: dict = Depends(get_current_user)):
    """Start the 120-day growth challenge"""
    try:
        # Check if user already has an active challenge
        existing = await db.growth_streaks.find_one({"user_id": current_user['id']})
        
        if existing:
            return {
                "success": False,
                "message": "You're already in the challenge!",
                "current_streak": existing.get('current_streak', 0)
            }
        
        # Create new challenge
        today = _get_request_day_bounds(request)["today"]
        growth_data = {
            "user_id": current_user['id'],
            "current_streak": 0,
            "longest_streak": 0,
            "total_days_completed": 0,
            "challenge_start_date": today,
            "last_checkin_date": None,
            "badges_earned": [],
            "calendar": {},
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.growth_streaks.insert_one(growth_data)
        
        return {
            "success": True,
            "message": "Welcome to Grow in 120! Your journey starts today 🔥",
            "current_streak": 0
        }
        
    except Exception as e:
        logging.error(f"Error starting growth challenge: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to start growth challenge. Please try again.")

@api_router.post("/growth/checkin", response_model=CheckinResponse)
async def daily_checkin(request: Request, current_user: dict = Depends(get_current_user)):
    """Manual daily check-in - requires user to have completed work today"""
    try:
        day_bounds = _get_request_day_bounds(request)
        today = day_bounds["today"]
        start_utc_iso = day_bounds["start_utc_iso"]
        end_utc_iso = day_bounds["end_utc_iso"]
        
        # Check for tag generation today
        tag_today = await db.tag_generations.find_one({
            "user_id": current_user['id'],
            "created_at": {"$gte": start_utc_iso, "$lt": end_utc_iso}
        })
        
        # Check for description activity today
        desc_today = await db.descriptions.find_one({
            "user_id": current_user['id'],
            "$or": [
                {"created_at": {"$gte": start_utc_iso, "$lt": end_utc_iso}},
                {"updated_at": {"$gte": start_utc_iso, "$lt": end_utc_iso}}
            ]
        })

        upload_today = await db.upload_jobs.find_one({
            "user_id": current_user['id'],
            "type": "youtube_upload",
            "status": "succeeded",
            "$or": [
                {"completed_at": {"$gte": start_utc_iso, "$lt": end_utc_iso}},
                {"updated_at": {"$gte": start_utc_iso, "$lt": end_utc_iso}},
            ],
        })
        
        # If no work done, reject check-in
        if not tag_today and not desc_today and not upload_today:
            return CheckinResponse(
                success=False,
                message="⚠️ You must generate tags, create a description, or upload to YouTube before checking in!",
                current_streak=0,
                total_days=0
            )
        
        # Get or create growth streak
        growth = await db.growth_streaks.find_one({"user_id": current_user['id']})
        
        if not growth:
            # Auto-start challenge on first checkin
            growth = {
                "user_id": current_user['id'],
                "current_streak": 0,
                "longest_streak": 0,
                "total_days_completed": 0,
                "challenge_start_date": today,
                "last_checkin_date": None,
                "badges_earned": [],
                "calendar": {}
            }
            await db.growth_streaks.insert_one(growth)
        
        # Check if already checked in today
        if growth.get('last_checkin_date') == today:
            return CheckinResponse(
                success=False,
                message="You've already checked in today! Come back tomorrow 🔥",
                current_streak=growth.get('current_streak', 0),
                total_days=growth.get('total_days_completed', 0)
            )
        
        # Calculate streak
        last_checkin = growth.get('last_checkin_date')
        current_streak = growth.get('current_streak', 0)
        
        if last_checkin:
            last_date = datetime.fromisoformat(last_checkin).date()
            today_date = datetime.fromisoformat(today).date()
            days_diff = (today_date - last_date).days
            
            if days_diff == 1:
                # Consecutive day - increment streak
                current_streak += 1
            elif days_diff > 1:
                # Missed days - reset streak
                current_streak = 1
        else:
            # First checkin
            current_streak = 1
        
        # Update totals
        total_days = growth.get('total_days_completed', 0) + 1
        longest_streak = max(growth.get('longest_streak', 0), current_streak)
        
        # Update calendar with activity
        calendar = growth.get('calendar', {})
        
        # Determine activity type based on what was done today
        activity_done = "manual_checkin"  # default
        
        # Check what activity was actually done
        if tag_today:
            activity_done = "tag_generation"
        elif desc_today:
            activity_done = "description_work"
        elif upload_today:
            activity_done = "youtube_upload"
        
        calendar[today] = {
            "status": "completed",
            "activity": activity_done
        }
        
        # Check for badge unlocks
        badge_unlocked = None
        badges = growth.get('badges_earned', [])
        
        milestone_badges = {
            7: "🔥 Week Warrior",
            30: "💪 30-Day Champion",
            60: "⭐ Halfway Hero",
            90: "🚀 90-Day Legend",
            120: "👑 Elite Producer"
        }
        
        for days, badge in milestone_badges.items():
            if total_days >= days and badge not in badges:
                badges.append(badge)
                badge_unlocked = badge
                break
        
        # Update database
        await db.growth_streaks.update_one(
            {"user_id": current_user['id']},
            {"$set": {
                "current_streak": current_streak,
                "longest_streak": longest_streak,
                "total_days_completed": total_days,
                "last_checkin_date": today,
                "badges_earned": badges,
                "calendar": calendar
            }}
        )
        
        message = f"Day {total_days} complete! 🔥 {current_streak}-day streak!"
        if badge_unlocked:
            message += f" Badge unlocked: {badge_unlocked}"
        
        return CheckinResponse(
            success=True,
            message=message,
            current_streak=current_streak,
            total_days=total_days,
            badge_unlocked=badge_unlocked
        )
        
    except Exception as e:
        logging.error(f"Error with daily checkin: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to process daily check-in. Please try again.")

@api_router.get("/growth/status", response_model=GrowthStreak)
async def get_growth_status(current_user: dict = Depends(get_current_user)):
    """Get user's growth challenge status"""
    try:
        growth = await db.growth_streaks.find_one(
            {"user_id": current_user['id']},
            {"_id": 0}
        )
        
        if not growth:
            # Return default/empty state
            return GrowthStreak(
                user_id=current_user['id'],
                current_streak=0,
                longest_streak=0,
                total_days_completed=0,
                challenge_start_date=None,
                last_checkin_date=None,
                badges_earned=[],
                calendar={}
            )
        
        return GrowthStreak(**growth)
        
    except Exception as e:
        logging.error(f"Error fetching growth status: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to fetch growth status. Please try again.")

@api_router.get("/growth/calendar")
async def get_growth_calendar(request: Request, current_user: dict = Depends(get_current_user)):
    """Get 120-day calendar view"""
    try:
        growth = await db.growth_streaks.find_one({"user_id": current_user['id']})
        
        if not growth or not growth.get('challenge_start_date'):
            return {
                "calendar": {},
                "days_remaining": 120,
                "progress_percentage": 0
            }
        
        start_date = datetime.fromisoformat(growth['challenge_start_date']).date()
        today = datetime.fromisoformat(_get_request_day_bounds(request)["today"]).date()
        calendar = growth.get('calendar', {})
        
        # Generate full 120-day calendar
        full_calendar = {}
        for i in range(120):
            date = (start_date + timedelta(days=i)).isoformat()
            date_obj = datetime.fromisoformat(date).date()
            
            if date in calendar:
                full_calendar[date] = calendar[date]
            elif date_obj < today:
                full_calendar[date] = 'missed'
            elif date_obj == today:
                full_calendar[date] = 'today'
            else:
                full_calendar[date] = 'future'
        
        total_days = growth.get('total_days_completed', 0)
        days_remaining = max(0, 120 - total_days)
        progress_percentage = min(100, (total_days / 120) * 100)
        
        return {
            "calendar": full_calendar,
            "days_remaining": days_remaining,
            "progress_percentage": progress_percentage,
            "start_date": start_date.isoformat()
        }
        
    except Exception as e:
        logging.error(f"Error fetching calendar: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to fetch growth calendar. Please try again.")


# ============ Subscription Routes ============
async def _founding_spots_left() -> int:
    try:
        taken = await db.users.count_documents({"founding_member": True})
    except (AttributeError, TypeError):
        taken = 0
    return max(0, FOUNDING_MEMBER_LIMIT - int(taken or 0))


async def _subscription_response(status: dict) -> SubscriptionStatus:
    return SubscriptionStatus(
        is_subscribed=status['is_subscribed'],
        plan=status['plan'],
        daily_credits_remaining=status['credits_remaining'],
        daily_credits_total=status['credits_total'],
        upload_credits_remaining=status['upload_credits_remaining'],
        upload_credits_total=status['upload_credits_total'],
        resets_at=status.get('resets_at'),
        monthly_llm_cost_usd=status.get("monthly_llm_cost_usd"),
        cost_guardrail_hit=status.get("cost_guardrail_hit"),
        trial=bool(status.get("trial")),
        trial_available=bool(status.get("trial_available")),
        trial_ends_at=status.get("trial_ends_at"),
        pro_access=bool(status.get("pro_access")),
        founding_member=bool(status.get("founding_member")),
        founding_spots_left=await _founding_spots_left(),
        plan_version=int(status.get("plan_version") or 1),
        counter=status.get("counter"),
        reward_plus=bool(status.get("reward_plus")),
        reward_kind=status.get("reward_kind"),
        reward_ends_at=status.get("reward_ends_at"),
        reward_plan=status.get("reward_plan"),
        gift_plan=status.get("gift_plan"),
        gift_expires_at=status.get("gift_expires_at"),
        streak_days=int(status.get("streak_days") or 0),
        streak_goal=int(status.get("streak_goal") or rewards_service.STREAK_GOAL_DAYS),
        streak_today=bool(status.get("streak_today")),
        streak_reward_available=bool(status.get("streak_reward_available")),
    )


# ============ Subscription Routes ============
@api_router.get("/subscription/status", response_model=SubscriptionStatus)
async def get_subscription_status(current_user: dict = Depends(get_current_user)):
    """Get user's subscription and credit status"""
    return await _subscription_response(await get_user_subscription_status(current_user['id']))


_PRICE_SPECS = {
    "plus": {"env": "STRIPE_PRICE_ID_PLUS_V2", "name": "SendMyBeat Plus", "cents": PLUS_PRICE_CENTS, "interval": "month"},
    "max": {"env": "STRIPE_PRICE_ID_PRO_V2", "name": "SendMyBeat Pro", "cents": PRO_PRICE_CENTS, "interval": "month"},
    "founding": {"env": "STRIPE_PRICE_ID_FOUNDING", "name": "SendMyBeat Pro, founding member (1 year)", "cents": FOUNDING_PRICE_CENTS, "interval": "year"},
}


async def _stripe_price_id(plan: str) -> str:
    """The Stripe price for a plan: from env if set, else created once in Stripe and remembered."""
    spec = _PRICE_SPECS[plan]
    from_env = (os.environ.get(spec["env"]) or "").strip()
    if from_env:
        return from_env
    key = f"stripe_price_{plan}_{spec['cents']}"
    saved = await db.app_settings.find_one({"key": key})
    if saved and saved.get("value"):
        return str(saved["value"])
    price = await asyncio.to_thread(
        stripe.Price.create,
        currency="usd",
        unit_amount=spec["cents"],
        recurring={"interval": spec["interval"]},
        product_data={"name": spec["name"]},
    )
    await db.app_settings.update_one({"key": key}, {"$set": {"key": key, "value": price["id"]}}, upsert=True)
    return str(price["id"])


@api_router.post("/subscription/create-checkout")
async def create_checkout_session(request: CheckoutSessionRequest, current_user: dict = Depends(get_current_user)):
    """Start a plan: a Stripe Checkout page, or, if you already have a subscription, a switch of
    that subscription to the new plan (no second subscription)."""
    _enforce_action_rate_limit(
        f"checkout:{current_user['id']}", limit=10, window_seconds=600,
        detail_message="Too many checkout attempts. Please wait a few minutes.",
    )
    plan = request.plan
    user_doc = await db.users.find_one({"id": current_user["id"]}) or {}
    if plan == "founding" and not user_doc.get("founding_member") and await _founding_spots_left() <= 0:
        raise HTTPException(status_code=409, detail={"message": "All founding member spots are taken.", "code": "founding_full"})
    metadata = {"user_id": current_user["id"], "plan": plan, "plan_version": str(PLAN_VERSION)}

    try:
        price_id = await _stripe_price_id(plan)
        current = _resolve_subscription_plan(user_doc)
        subscription_id = user_doc.get("stripe_subscription_id")
        if current in {"plus", "max"} and subscription_id:
            # Switch the plan they have. Moving up from the trial ends the trial and bills now.
            subscription = await asyncio.to_thread(stripe.Subscription.retrieve, subscription_id)
            item_id = subscription["items"]["data"][0]["id"]
            changes: dict[str, Any] = {
                "items": [{"id": item_id, "price": price_id}],
                "metadata": metadata,
                "proration_behavior": "create_prorations",
            }
            if subscription.get("status") == "trialing" and plan != "plus":
                changes["trial_end"] = "now"
            updated = await asyncio.to_thread(stripe.Subscription.modify, subscription_id, **changes)
            await db.users.update_one({"id": current_user["id"]}, {"$set": _subscription_user_fields(updated)})
            return {"switched": True}

        previous_session = user_doc.get("pending_checkout_session_id")
        if previous_session:
            try:
                await asyncio.to_thread(stripe.checkout.Session.expire, previous_session)
            except Exception:
                pass  # Already finished or expired.
        trial = TRIAL_ENABLED and request.trial and plan == "plus" and not user_doc.get("trial_used")
        subscription_data: dict[str, Any] = {"metadata": {**metadata, "trial": "1" if trial else "0"}}
        if trial:
            subscription_data["trial_period_days"] = TRIAL_DAYS
        checkout_session = await asyncio.to_thread(
            stripe.checkout.Session.create,
            customer=user_doc.get("stripe_customer_id") or None,
            customer_email=None if user_doc.get("stripe_customer_id") else current_user.get('email'),
            client_reference_id=current_user['id'],
            line_items=[{'price': price_id, 'quantity': 1}],
            mode='subscription',
            subscription_data=subscription_data,
            success_url=_safe_return_url(request.success_url, f"{FRONTEND_URL}/dashboard?upgraded=true"),
            cancel_url=_safe_return_url(request.cancel_url, f"{FRONTEND_URL}/dashboard"),
            metadata={**metadata, "trial": "1" if trial else "0"},
        )
        # Only one open checkout at a time: two finished in parallel would leave two
        # subscriptions billing (and could start the trial twice).
        await db.users.update_one({"id": current_user["id"]}, {"$set": {"pending_checkout_session_id": checkout_session.id}})
        return {"checkout_url": checkout_session.url}

    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Stripe checkout error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create checkout session. Please try again.")


@api_router.post("/support/tip")
async def create_tip_checkout(request: TipRequest, current_user: dict = Depends(get_current_user)):
    """A one-time tip through Stripe Checkout. It doesn't change your plan."""
    if request.amount_cents not in TIP_AMOUNTS_CENTS:
        raise HTTPException(status_code=400, detail="Pick one of the tip amounts.")
    _enforce_action_rate_limit(
        f"tip:{current_user['id']}", limit=10, window_seconds=600,
        detail_message="Too many attempts. Please wait a few minutes.",
    )
    try:
        session = await asyncio.to_thread(
            stripe.checkout.Session.create,
            mode="payment",
            customer_email=current_user.get("email"),
            client_reference_id=current_user["id"],
            line_items=[{
                "price_data": {"currency": "usd", "unit_amount": request.amount_cents, "product_data": {"name": "Tip for SendMyBeat"}},
                "quantity": 1,
            }],
            success_url=_safe_return_url(request.success_url, f"{FRONTEND_URL}/dashboard"),
            cancel_url=_safe_return_url(request.cancel_url, f"{FRONTEND_URL}/dashboard"),
            metadata={"kind": "tip", "user_id": current_user["id"]},
        )
        return {"checkout_url": session.url}
    except Exception as e:
        logging.error(f"Stripe tip checkout error: {str(e)}")
        raise HTTPException(status_code=500, detail="Couldn't open the tip page. Please try again.")


# Where Stripe sends the app back after checkout: a redirect into the app, which closes the
# in-app browser. Only the app's own link schemes are allowed, so this can't redirect elsewhere.
_APP_RETURN_SCHEMES = ("sendmybeat://", "exp://", "exps://")


@api_router.get("/billing/return")
async def billing_return(to: str = "", status: str = "done"):
    from fastapi.responses import RedirectResponse

    if not to.startswith(_APP_RETURN_SCHEMES) or any(c in to for c in "\r\n"):
        return RedirectResponse(os.environ.get("FRONTEND_URL", "https://www.sendmybeat.com"), status_code=302)
    sep = "&" if "?" in to else "?"
    return RedirectResponse(f"{to}{sep}{urlencode({'status': status[:20]})}", status_code=302)


@api_router.post("/subscription/webhook")
async def stripe_webhook(request: Request):
    """Handle Stripe webhooks"""
    if _is_production_like() and not STRIPE_WEBHOOK_SECRET:
        raise HTTPException(status_code=503, detail="Stripe webhook secret is not configured.")
    payload = await request.body()
    sig_header = request.headers.get('stripe-signature')
    
    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, STRIPE_WEBHOOK_SECRET
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid payload")
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid signature")
    
    # Handle the event
    if event['type'] == 'checkout.session.completed':
        session = event['data']['object']
        metadata = session.get('metadata') or {}
        user_id = session.get('client_reference_id') or metadata.get('user_id')

        if session.get('mode') == 'payment' or metadata.get('kind') == 'tip':
            # A tip: say thanks in the logs and keep a record; plans are untouched.
            await db.tips.insert_one({
                "user_id": user_id,
                "amount_cents": session.get('amount_total'),
                "stripe_session_id": session.get('id'),
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
            logging.info(f"Tip received from user {user_id}")
        elif user_id:
            plan = (metadata.get('plan') or "plus").strip().lower()
            trial = metadata.get('trial') == "1"
            fields: dict[str, Any] = {
                "stripe_customer_id": session.get('customer'),
                "stripe_subscription_id": session.get('subscription'),
                "subscription_status": "trialing" if trial else "active",
                "subscription_plan": "max" if plan == "founding" else (plan if plan in {"plus", "max"} else "plus"),
                "subscribed_at": datetime.now(timezone.utc).isoformat(),
            }
            if str(metadata.get('plan_version') or "").isdigit():
                fields["plan_version"] = int(metadata['plan_version'])
            if plan == "founding":
                fields["founding_member"] = True
            if trial:
                fields["trial_used"] = True
                fields["trial_ends_at"] = (datetime.now(timezone.utc) + timedelta(days=TRIAL_DAYS)).isoformat()
                if await _card_already_trialed(session.get('subscription'), user_id):
                    # This card already had a trial on another account: start billing now.
                    fields["subscription_status"] = "active"
                    fields.pop("trial_ends_at", None)
            fields["pending_checkout_session_id"] = None
            await db.users.update_one({"id": user_id}, {"$set": fields})
            logging.info(f"Subscription activated for user {user_id}")
            # They pay now, so their free reward subscription in Stripe isn't needed any more.
            await _cancel_reward_stripe_subscription(user_id)

    elif event['type'] in ('customer.subscription.updated', 'customer.subscription.deleted') and _is_reward_subscription(event['data']['object']):
        # A free reward subscription: never the user's paid plan. When it ends, forget it.
        subscription = event['data']['object']
        if event['type'] == 'customer.subscription.deleted' or subscription.get('status') not in _REWARD_SUB_LIVE:
            await db.users.update_one(
                {"reward_stripe_subscription_id": subscription.get('id')},
                {"$unset": {"reward_stripe_subscription_id": ""}},
            )

    elif event['type'] == 'customer.subscription.updated':
        subscription = event['data']['object']
        customer_id = subscription['customer']
        user_doc = await db.users.find_one({"stripe_customer_id": customer_id})
        if user_doc and _is_current_subscription(user_doc, subscription):
            await db.users.update_one({"id": user_doc['id']}, {"$set": _subscription_user_fields(subscription)})

    elif event['type'] == 'customer.subscription.deleted':
        subscription = event['data']['object']
        customer_id = subscription['customer']
        
        # Find user by customer ID
        user_doc = await db.users.find_one({"stripe_customer_id": customer_id})
        if user_doc and _is_current_subscription(user_doc, subscription):
            await db.users.update_one(
                {"id": user_doc['id']},
                {"$set": {
                    "subscription_status": "cancelled",
                    "stripe_subscription_id": None,
                    "subscription_plan": "free",
                }}
            )
    
    return {"status": "success"}

def _is_current_subscription(user_doc: dict, subscription: dict) -> bool:
    """Events for an old subscription (say, one replaced earlier) mustn't change the current plan."""
    current = user_doc.get("stripe_subscription_id")
    return not current or current == subscription.get("id")


async def _card_already_trialed(subscription_id: Optional[str], user_id: str) -> bool:
    """Remember which card started a trial. True if another account already used this card for
    one; that subscription then skips the trial and bills now."""
    if not subscription_id:
        return False
    try:
        sub = await asyncio.to_thread(stripe.Subscription.retrieve, subscription_id, expand=["default_payment_method"])
        fingerprint = (((sub.get("default_payment_method") or {}).get("card") or {}).get("fingerprint"))
        if not fingerprint:
            return False
        claimed = await db.trial_cards.find_one_and_update(
            {"fingerprint": fingerprint},
            {"$setOnInsert": {"fingerprint": fingerprint, "user_id": user_id, "created_at": datetime.now(timezone.utc).isoformat()}},
            upsert=True,
            projection={"_id": 0, "user_id": 1},
        )
        if not claimed or claimed.get("user_id") == user_id:
            return False
        await asyncio.to_thread(stripe.Subscription.modify, subscription_id, trial_end="now")
        logging.info(f"Trial skipped for user {user_id}: card already used for a trial")
        return True
    except Exception as exc:
        logging.warning(f"Trial card check failed for {subscription_id}: {exc}")
        return False


@api_router.get("/subscription/config")
async def get_subscription_config():
    """Get Stripe configuration for frontend"""
    return {
        "publishable_key": os.environ.get('STRIPE_PUBLISHABLE_KEY'),
        "price_id_plus": os.environ.get("STRIPE_PRICE_ID_PLUS") or os.environ.get("STRIPE_PRICE_ID"),
        "price_id_max": os.environ.get("STRIPE_PRICE_ID_MAX"),
        # What the apps show on the paywall.
        "plans": [
            {"id": "plus", "name": "Plus", "price_cents": PLUS_PRICE_CENTS, "interval": "month",
             "generations": PLUS_V2_MONTHLY_AI_CREDITS, "uploads": PLUS_V2_MONTHLY_UPLOAD_CREDITS},
            {"id": "max", "name": "Pro", "price_cents": PRO_PRICE_CENTS, "interval": "month",
             "generations": PRO_V2_MONTHLY_AI_CREDITS, "uploads": PRO_V2_MONTHLY_UPLOAD_CREDITS},
        ],
        "trial": {"days": TRIAL_DAYS, "daily_generations": TRIAL_DAILY_AI_CREDITS, "daily_uploads": TRIAL_DAILY_UPLOAD_CREDITS},
        "trial_enabled": TRIAL_ENABLED,
        # Free accounts, no card needed: generations every day, upload credits once.
        "free": {"generations": FREE_ACCOUNT_DAILY_AI_CREDITS, "generations_period": "day",
                 "uploads": FREE_STARTER_UPLOAD_CREDITS, "uploads_period": "once"},
        "founding": {"price_cents": FOUNDING_PRICE_CENTS, "interval": "year", "limit": FOUNDING_MEMBER_LIMIT},
        "tip_amounts_cents": list(TIP_AMOUNTS_CENTS),
    }

@api_router.post("/subscription/portal")
async def create_customer_portal_session(return_url: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """Create Stripe Customer Portal session for subscription management"""
    try:
        user_doc = await db.users.find_one({"id": current_user['id']})

        if not user_doc or not user_doc.get('stripe_customer_id'):
            raise HTTPException(status_code=400, detail="No active subscription found")

        # Create portal session (the app passes its /billing/return link to come back to it)
        portal_session = stripe.billing_portal.Session.create(
            customer=user_doc['stripe_customer_id'],
            return_url=_safe_return_url(return_url, f"{FRONTEND_URL}/dashboard"),
        )
        
        return {"url": portal_session.url}
        
    except Exception as e:
        logging.error(f"Portal session error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to open billing portal. Please try again.")


class PushTokenRequest(BaseModel):
    token: str = Field(min_length=10, max_length=200, pattern=r"^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$")
    platform: Optional[str] = Field(default=None, max_length=20)


@api_router.post("/notifications/token")
async def register_push_token(req: PushTokenRequest, current_user: dict = Depends(get_current_user)):
    """This device wants a notification when your jobs finish. A token belongs to one account."""
    _enforce_action_rate_limit(
        f"push_token:{current_user['id']}", limit=20, window_seconds=3600,
        detail_message="Too many requests. Please wait a bit.",
    )
    await db.push_tokens.update_one(
        {"token": req.token},
        {"$set": {"token": req.token, "user_id": current_user["id"], "platform": req.platform, "updated_at": _safe_iso_now()}},
        upsert=True,
    )
    # Keep the 10 most recent devices per account.
    stale = await db.push_tokens.find({"user_id": current_user["id"]}, {"_id": 0, "token": 1}).sort("updated_at", -1).skip(10).to_list(100)
    if stale:
        await db.push_tokens.delete_many({"token": {"$in": [d["token"] for d in stale]}})
    return {"ok": True}


@api_router.delete("/notifications/token")
async def remove_push_token(req: PushTokenRequest, current_user: dict = Depends(get_current_user)):
    await db.push_tokens.delete_one({"token": req.token, "user_id": current_user["id"]})
    return {"ok": True}


@api_router.post("/subscription/sync", response_model=SubscriptionStatus)
async def sync_subscription_status(current_user: dict = Depends(get_current_user)):
    """Force-refresh a user's subscription state from Stripe."""
    try:
        user_doc = await db.users.find_one({"id": current_user["id"]})
        if not user_doc:
            raise HTTPException(status_code=404, detail="User not found")

        refreshed_user = await _sync_user_subscription_from_stripe(user_doc)
        return await _subscription_response(await get_user_subscription_status(refreshed_user["id"]))
    except HTTPException:
        raise
    except Exception as exc:
        logging.error(f"Subscription sync failed for user {current_user.get('id')}: {exc}")
        raise HTTPException(status_code=500, detail="Failed to sync subscription status")


# ============ Tag Generation Routes ============
_TAG_NOISE_WORDS = {
    "type", "beat", "beats", "instrumental", "instrumentals", "style",
    "prod", "producer", "free", "download", "copyright", "no", "official",
    "audio", "video", "lyrics", "remix",
}

_LOW_INTENT_EXACT_TAGS = {
    "beat", "beats", "music", "instrumental music", "vibe", "vibes",
    "chill beat", "rap beat", "trap beat",
}

_GENERIC_BEAT_MODIFIERS = {
    "vibe", "energy", "flow", "sound", "street", "club", "wavy",
    "banger", "hard", "emotional", "melodic", "dark", "sad", "hype",
    "inspired", "style", "producer", "trap", "rap", "hip", "hop",
    "southern", "atlanta", "fast", "slow", "unique", "experimental",
    "bouncy", "tempo", "rage",
}


def _clean_tag_text(value: str) -> str:
    clean = html.unescape((value or "").replace("\\u0026", "&").replace("\\u0039", "'"))
    clean = clean.strip().strip(",").strip('"').strip("'")
    clean = re.sub(r"&#\d+;|&[a-zA-Z]+;", " ", clean)
    clean = re.sub(r"[^\w\s&'/-]", " ", clean, flags=re.UNICODE)
    clean = re.sub(r"\b\d{1,2}\b(?=\s*type beat\b)", " ", clean, flags=re.IGNORECASE)
    clean = re.sub(r"\s+", " ", clean)
    return clean.strip(" -_/,'\"")


def _normalize_artist_query(query: str) -> str:
    text = (query or "").lower()
    text = re.sub(r"\b(type beat|type|beat|style|instrumental)\b", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _text_mentions_artist(text: str, artist_name: str) -> bool:
    artist_key = _tag_exact_key(artist_name)
    text_key = _tag_exact_key(text)
    if not artist_key or not text_key:
        return False
    return re.search(rf"(?<![a-z0-9]){re.escape(artist_key)}(?![a-z0-9])", text_key) is not None


def _dedupe_text_items(values: list[str], limit: int = 10) -> list[str]:
    results: list[str] = []
    seen: set[str] = set()
    for raw in values:
        clean = re.sub(r"\s+", " ", str(raw or "").strip())
        if not clean:
            continue
        key = clean.lower()
        if key in seen:
            continue
        seen.add(key)
        results.append(clean)
        if len(results) >= limit:
            break
    return results


def _fetch_artist_context_from_youtube_api(youtube: Any, artist_name: str) -> dict[str, Any]:
    artist_query = (artist_name or "").strip()
    empty_context = {
        "artist_name": artist_query,
        "channel_found": False,
        "channel_title": None,
        "top_video_titles": [],
        "type_beat_search_results": [],
        "is_likely_underground": True,
    }
    if not artist_query:
        return empty_context

    def _safe_execute(request_builder: Any) -> dict[str, Any]:
        try:
            payload = request_builder.execute()
            return payload if isinstance(payload, dict) else {}
        except Exception:
            return {}

    # Two searches (200 units). The artist's channel is read from the top videos' channel names
    # rather than a separate channel search.
    top_video_payload = _safe_execute(
        youtube.search().list(
            q=f'"{artist_query}"',
            part="snippet",
            type="video",
            videoCategoryId="10",
            order="viewCount",
            maxResults=10,
        )
    )
    top_video_titles = _dedupe_text_items(
        [
            (item.get("snippet") or {}).get("title", "")
            for item in (top_video_payload.get("items", []) or [])
            if _text_mentions_artist((item.get("snippet") or {}).get("title", ""), artist_query)
            or _text_mentions_artist((item.get("snippet") or {}).get("channelTitle", ""), artist_query)
        ],
        limit=10,
    )
    channel_title = next(
        (
            (item.get("snippet") or {}).get("channelTitle")
            for item in (top_video_payload.get("items", []) or [])
            if _text_mentions_artist((item.get("snippet") or {}).get("channelTitle", ""), artist_query)
        ),
        None,
    )

    type_beat_payload = _safe_execute(
        youtube.search().list(
            q=f'"{artist_query}" type beat',
            part="snippet",
            type="video",
            order="relevance",
            maxResults=10,
        )
    )
    type_beat_titles = _dedupe_text_items(
        [
            (item.get("snippet") or {}).get("title", "")
            for item in (type_beat_payload.get("items", []) or [])
            if _text_mentions_artist((item.get("snippet") or {}).get("title", ""), artist_query)
            or _text_mentions_artist((item.get("snippet") or {}).get("channelTitle", ""), artist_query)
        ],
        limit=10,
    )

    signal_count = len(top_video_titles) + len(type_beat_titles)
    return {
        "artist_name": artist_query,
        "channel_found": bool(channel_title),
        "channel_title": channel_title,
        "top_video_titles": top_video_titles,
        "type_beat_search_results": type_beat_titles,
        "is_likely_underground": signal_count < 6,
        # Raw "<artist> type beat" results, reused as competition data for that tag.
        "type_beat_total_results": int((type_beat_payload.get("pageInfo") or {}).get("totalResults") or 0),
        "type_beat_top_titles": [
            (item.get("snippet") or {}).get("title", "") for item in (type_beat_payload.get("items", []) or [])
        ][:5],
    }


ARTIST_CONTEXT_CACHE_TTL_SECONDS = 7 * 24 * 3600
# The artist lookup makes two searches (the artist's videos and "<artist> type beat").
ARTIST_CONTEXT_SEARCH_COST = 2 * tag_metrics_service.SEARCH_CALL


async def _artist_context_with_cache(youtube: Any, artist_name: str, quota_budget: list[int]) -> dict[str, Any]:
    """Artist context from YouTube, shared by every user for a week so repeat artists cost no quota."""
    key = _normalize_query_key(artist_name)
    cached = await db.artist_context_cache.find_one({"artist_key": key}, {"_id": 0})
    if cached and isinstance(cached.get("context"), dict):
        fetched = cached.get("fetched_at")
        if isinstance(fetched, datetime):
            if fetched.tzinfo is None:
                fetched = fetched.replace(tzinfo=timezone.utc)
            if (datetime.now(timezone.utc) - fetched).total_seconds() <= ARTIST_CONTEXT_CACHE_TTL_SECONDS:
                return cached["context"]
    if quota_budget[0] < ARTIST_CONTEXT_SEARCH_COST:
        raise RuntimeError("No YouTube quota left in this generation's budget for the artist lookup")
    if not await youtube_quota_service.try_use_searches(db, ARTIST_CONTEXT_SEARCH_COST):
        raise RuntimeError("SendMyBeat's YouTube searches for today are used up; using the web fallback")
    context = await asyncio.to_thread(_fetch_artist_context_from_youtube_api, youtube, artist_name)
    quota_budget[0] -= ARTIST_CONTEXT_SEARCH_COST
    if context.get("top_video_titles") or context.get("type_beat_search_results"):
        await db.artist_context_cache.update_one(
            {"artist_key": key},
            {"$set": {"artist_key": key, "context": context, "fetched_at": datetime.now(timezone.utc)}},
            upsert=True,
        )
    return context


def _fetch_artist_context_no_api(artist_name: str) -> dict[str, Any]:
    artist_query = (artist_name or "").strip()
    if not artist_query:
        return {
            "artist_name": "",
            "channel_found": False,
            "channel_title": None,
            "top_video_titles": [],
            "type_beat_search_results": [],
            "is_likely_underground": True,
        }

    youtube_seeds = _fetch_youtube_track_seeds_no_api(artist_query)
    type_beat_results = [
        tag for tag in _fetch_youtube_typebeat_tags_no_api(artist_query, limit=10)
        if _text_mentions_artist(tag, artist_query)
    ]
    signal_count = len(youtube_seeds) + len(type_beat_results)
    return {
        "artist_name": artist_query,
        "channel_found": False,
        "channel_title": None,
        "top_video_titles": _dedupe_text_items(youtube_seeds, limit=10),
        "type_beat_search_results": _dedupe_text_items(type_beat_results, limit=10),
        "is_likely_underground": signal_count < 6,
    }


def _tag_exact_key(tag: str) -> str:
    key = (tag or "").lower()
    key = re.sub(r"[^a-z0-9\s]", " ", key)
    key = re.sub(r"\s+", " ", key).strip()
    return key


_SEMANTIC_DROP_WORDS = {
    "prod", "producer", "download", "copyright", "no", "official", "audio", "video", "lyrics",
}
_SEMANTIC_SAME_WORDS = {"beats": "beat", "instrumentals": "instrumental", "style": "type"}


def _tag_semantic_key(tag: str) -> str:
    """Tags that are the same search said another way: word order, a plural, another year.
    "drake type beat 2026" = "drake type beat 2025" and "free drake type beat" = "drake type
    beat free", but "drake type beat", "free drake type beat" and "drake instrumental" stay
    apart: they're different searches. (This used to drop type/beat/free/instrumental and the
    year, so every one of the artist's variants collapsed into one tag.)"""
    key = _tag_exact_key(tag)
    if not key:
        return ""
    tokens = []
    for token in key.split():
        if re.fullmatch(r"20\d{2}", token):
            token = "{year}"
        token = _SEMANTIC_SAME_WORDS.get(token, token)
        if token in _SEMANTIC_DROP_WORDS:
            continue
        tokens.append(token)
    return " ".join(sorted(set(tokens))) or key


def _is_low_intent_tag(tag: str) -> bool:
    key = _tag_exact_key(tag)
    if not key:
        return True
    if key in _LOW_INTENT_EXACT_TAGS:
        return True
    if len(key) < 3 or len(key) > 72:
        return True
    return False


def _append_unique_tags(base_tags: list[str], extra_tags: list[str], max_tags: int) -> list[str]:
    final_tags = list(base_tags)
    seen_exact = {_tag_exact_key(tag) for tag in final_tags}
    seen_semantic = {_tag_semantic_key(tag) for tag in final_tags}

    for raw in extra_tags:
        clean = _clean_tag_text(raw)
        if not clean or _is_low_intent_tag(clean):
            continue

        exact_key = _tag_exact_key(clean)
        semantic_key = _tag_semantic_key(clean)
        if not exact_key or exact_key in seen_exact:
            continue
        if semantic_key and semantic_key in seen_semantic:
            continue

        seen_exact.add(exact_key)
        if semantic_key:
            seen_semantic.add(semantic_key)
        final_tags.append(clean)

        if len(final_tags) >= max_tags:
            break

    return final_tags


def _normalize_query_key(query: str) -> str:
    return re.sub(r"\s+", " ", (query or "").strip().lower())


def _normalize_excluded_tags(raw_tags: list[str] | None, limit: int = 120) -> list[str]:
    return _normalize_tag_list(raw_tags, limit=limit)


def _build_tag_feedback_maps(prior_generations: list[dict[str, Any]]) -> tuple[dict[str, int], dict[str, int]]:
    kept_counts: dict[str, int] = {}
    removed_counts: dict[str, int] = {}

    for doc in prior_generations:
        for tag in (doc.get("tags") or []):
            key = _tag_exact_key(str(tag or ""))
            if key:
                kept_counts[key] = kept_counts.get(key, 0) + 1
        for tag in (doc.get("excluded_tags") or []):
            key = _tag_exact_key(str(tag or ""))
            if key:
                removed_counts[key] = removed_counts.get(key, 0) + 1

    return kept_counts, removed_counts


def _score_tag_candidate(
    *,
    tag: str,
    query: str,
    artist_name: str,
    beat_tokens: set[str],
    source: str,
    kept_count: int = 0,
    removed_count: int = 0,
) -> dict[str, Any]:
    exact = _tag_exact_key(tag)
    words = [word for word in exact.split() if word]
    query_key = _tag_exact_key(query)
    artist_key = _tag_exact_key(artist_name)
    query_tokens = {token for token in query_key.split() if token}

    # "type beat" is not worth points of its own: it used to add about 18, so every list filled
    # up with "<anything> type beat". A tag earns relevance by naming the artist, matching the
    # query, or matching the beat's sound and lane (beat_tokens: the query's words plus the
    # artist's styles and close artists when the site knows them).
    content_words = [word for word in words if word not in _TAG_NOISE_WORDS]
    relevance = 40
    if artist_key and artist_key in exact:
        relevance += 20
    overlap = len(query_tokens.intersection(content_words))
    relevance += min(18, overlap * 6)
    lane_matches = sum(1 for word in content_words if word in beat_tokens and word not in query_tokens)
    relevance += min(16, lane_matches * 8)

    intent = 46
    if words and words[-1] in {"beat", "beats", "instrumental"}:
        intent += 6
    if len(words) >= 3:
        intent += 4

    specificity = 42
    if 2 <= len(words) <= 4:
        specificity += 18
    elif len(words) >= 5:
        specificity += 12
    if any(token in beat_tokens for token in words):
        specificity += 10

    clarity = 76
    if re.search(r"\b[a-z0-9]+ x [a-z0-9]+\b", exact):
        clarity += 4
    if re.search(r"\btype beat\b.*\btype beat\b", exact):
        clarity -= 20
    if re.search(r"\s{2,}", tag):
        clarity -= 10

    feedback_boost = min(12, kept_count * 3)
    feedback_penalty = min(20, removed_count * 5)

    generic_penalty = 0
    if _is_low_intent_tag(tag):
        generic_penalty += 18
    off_lane = [token for token in words if token in _GENERIC_BEAT_MODIFIERS and token not in beat_tokens]
    if off_lane and not (artist_key and artist_key in exact):
        generic_penalty += 8
    if len(words) == 1 and exact != artist_key and exact not in beat_tokens:
        generic_penalty += 10

    source_bonus = {
        "youtube": 8,
        "youtube_titles": 8,
        "youtube_tracks": 8,
        "spotify": 6,
        "spotify_tracks": 6,
        "soundcloud": 5,
        "soundcloud_tracks": 5,
        # The artist's biggest songs, researched from public charts ("sicko mode type beat").
        "top_songs": 9,
        "custom": 4,
        "artist_nest": 7,
        "curated": 10,
        "artist_core": 7,
        "artist_plain": 6,
        "related": 5,
        "style": 5,
        "llm": 2,
    }.get(source, 1)

    raw_score = (
        relevance
        + intent
        + specificity
        + clarity
        + feedback_boost
        + source_bonus
        - feedback_penalty
        - generic_penalty
    )
    # Centered so a well-fitting tag lands around 85-95 and a loose one well below. (raw / 2.1 put
    # almost every tag at the 100 cap, so relevance told tags apart only through penalties.)
    score = max(1, min(100, round((raw_score - 60) / 2.2)))

    if removed_count > kept_count and removed_count > 0:
        reason = "Previously removed by the user, so this tag is deprioritized."
    elif artist_key and artist_key in exact and "type beat" in exact:
        reason = "Strong direct artist-intent tag with clear type-beat search value."
    elif any(token in beat_tokens for token in words):
        reason = "Good niche fit for the beat lane and likely useful as a discovery tag."
    elif generic_penalty > 0:
        reason = "Somewhat generic compared to stronger niche tags."
    else:
        reason = "Relevant tag, but not as targeted as the highest-intent search terms."

    return {
        "tag": tag,
        "score": score,
        "breakdown": {
            "relevance": max(0, min(100, relevance)),
            "intent": max(0, min(100, intent)),
            "specificity": max(0, min(100, specificity)),
            "clarity": max(0, min(100, clarity)),
            "feedback_boost": feedback_boost,
            "feedback_penalty": feedback_penalty,
            "generic_penalty": generic_penalty,
            "source_bonus": source_bonus,
        },
        "source": source,
        "reason": reason,
        "feedback_counts": {
            "kept": kept_count,
            "removed": removed_count,
        },
    }


def _score_tag_list(
    *,
    tags: list[str],
    query: str,
    artist_name: str,
    beat_tokens: set[str],
    source_map: dict[str, str] | None = None,
    kept_counts: dict[str, int] | None = None,
    removed_counts: dict[str, int] | None = None,
) -> list[dict[str, Any]]:
    scored = []
    source_map = source_map or {}
    kept_counts = kept_counts or {}
    removed_counts = removed_counts or {}

    for tag in tags:
        key = _tag_exact_key(tag)
        scored.append(
            _score_tag_candidate(
                tag=tag,
                query=query,
                artist_name=artist_name,
                beat_tokens=beat_tokens,
                source=source_map.get(key, "llm"),
                kept_count=kept_counts.get(key, 0),
                removed_count=removed_counts.get(key, 0),
            )
        )

    return sorted(scored, key=lambda item: (-int(item.get("score", 0)), item.get("tag", "")))


def _is_generic_artist_modifier_tag(tag: str, artist_name: str, seed_tokens: set[str]) -> bool:
    key = _tag_exact_key(tag)
    if not key:
        return True

    tokens = key.split()
    if len(tokens) < 3:
        return False

    artist_parts = [p for p in _tag_exact_key(artist_name).split() if p]
    if artist_parts and not all(part in tokens for part in artist_parts):
        return False

    # If tag includes any known song/project token, keep it.
    if seed_tokens and any(token in seed_tokens for token in tokens):
        return False

    protected_tokens = {"type", "x", "and"}
    modifier_tokens = [
        token for token in tokens
        if token in _GENERIC_BEAT_MODIFIERS and token not in protected_tokens and token not in seed_tokens
    ]
    # One sound word is a real search ("ken carson rage type beat", "drake dark type beat");
    # stacked ones are filler ("drake dark emotional hard type beat").
    if len(modifier_tokens) < 2:
        return False

    # Drop artist + generic modifier + beat style patterns.
    if "beat" not in tokens:
        return False
    if modifier_tokens:
        return True
    return False


def _extract_song_seed(title: str, artist_name: str = "") -> str:
    seed = html.unescape((title or "").replace("\\u0026", "&").replace("\\u0039", "'"))
    seed = re.split(r'[\(\[\|]', seed)[0].strip()
    seed = re.sub(r'\s+', ' ', seed)
    if not seed:
        return ""

    if artist_name:
        artist_prefix = re.compile(rf'^\s*{re.escape(artist_name)}\s*[-:]\s*', re.IGNORECASE)
        seed = artist_prefix.sub("", seed).strip()

    if not seed or len(seed) > 55:
        return ""
    lowered_seed = seed.lower()
    non_music_headline_terms = {
        "pays", "fan", "fans", "tuition", "college", "student", "students",
        "interview", "reaction", "reactions", "reacts", "news", "shorts",
        "podcast", "vlog", "documentary", "arrested", "arrest", "girlfriend",
        "boyfriend", "dating", "explains", "explained", "talks", "talking",
        "argument", "beef", "beefs", "exposes", "exposed", "prank",
    }
    if any(term in lowered_seed for term in non_music_headline_terms):
        return ""
    if "type beat" in seed.lower():
        return ""
    return seed


def _fetch_spotify_track_seeds(artist_name: str) -> list[str]:
    client_id = os.environ.get("SPOTIFY_CLIENT_ID")
    client_secret = os.environ.get("SPOTIFY_CLIENT_SECRET")
    if not artist_name or not client_id or not client_secret:
        return []

    try:
        token_response = requests.post(
            "https://accounts.spotify.com/api/token",
            data={"grant_type": "client_credentials"},
            auth=(client_id, client_secret),
            timeout=8,
        )
        token_response.raise_for_status()
        access_token = token_response.json().get("access_token")
        if not access_token:
            return []

        headers = {"Authorization": f"Bearer {access_token}"}

        artist_search = requests.get(
            "https://api.spotify.com/v1/search",
            params={"q": artist_name, "type": "artist", "limit": 1},
            headers=headers,
            timeout=8,
        )
        artist_search.raise_for_status()
        artists = (((artist_search.json() or {}).get("artists") or {}).get("items") or [])
        if not artists:
            return []

        artist_id = artists[0].get("id")
        if not artist_id:
            return []

        top_tracks = requests.get(
            f"https://api.spotify.com/v1/artists/{artist_id}/top-tracks",
            params={"market": "US"},
            headers=headers,
            timeout=8,
        )
        top_tracks.raise_for_status()
        tracks = (top_tracks.json() or {}).get("tracks") or []

        seeds: list[str] = []
        for track in tracks[:10]:
            name = (track or {}).get("name", "")
            seed = _extract_song_seed(name, artist_name)
            if seed:
                seeds.append(seed)
        return seeds
    except Exception as e:
        logging.warning(f"Spotify enrichment failed: {str(e)}")
        return []


def _fetch_soundcloud_track_seeds(artist_name: str) -> list[str]:
    client_id = os.environ.get("SOUNDCLOUD_CLIENT_ID")
    if not artist_name or not client_id:
        return []

    try:
        response = requests.get(
            "https://api-v2.soundcloud.com/search/tracks",
            params={
                "q": artist_name,
                "client_id": client_id,
                "limit": 12,
            },
            timeout=8,
        )
        response.raise_for_status()
        collection = (response.json() or {}).get("collection") or []

        seeds: list[str] = []
        for item in collection[:12]:
            title = (item or {}).get("title", "")
            seed = _extract_song_seed(title, artist_name)
            if seed:
                seeds.append(seed)
        return seeds
    except Exception as e:
        logging.warning(f"SoundCloud enrichment failed: {str(e)}")
        return []


def _fetch_youtube_track_seeds_no_api(artist_name: str) -> list[str]:
    if not artist_name:
        return []

    try:
        response = requests.get(
            "https://www.youtube.com/results",
            params={"search_query": f"{artist_name} official audio"},
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                              "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
            },
            timeout=10,
        )
        response.raise_for_status()
        text = response.text

        # Parse common YouTube title patterns from initial page payload.
        raw_titles = re.findall(r'"title"\s*:\s*\{\s*"runs"\s*:\s*\[\s*\{\s*"text"\s*:\s*"([^"]+)"', text)
        if not raw_titles:
            raw_titles = re.findall(r'"title"\s*:\s*\{\s*"simpleText"\s*:\s*"([^"]+)"', text)

        seeds: list[str] = []
        seen: set[str] = set()
        for raw in raw_titles[:60]:
            title = html.unescape(raw.replace("\\u0026", "&"))
            seed = _extract_song_seed(title, artist_name)
            if not seed:
                continue
            key = seed.lower()
            if key in seen:
                continue
            seen.add(key)
            seeds.append(seed)
            if len(seeds) >= 12:
                break
        return seeds
    except Exception as e:
        logging.warning(f"YouTube no-key enrichment failed: {str(e)}")
        return []


def _extract_typebeat_title_candidate(title: str, query: str) -> str:
    clean = html.unescape((title or "").replace("\\u0026", "&"))
    clean = re.sub(r"\[[^\]]*\]|\([^\)]*\)", " ", clean)
    clean = re.split(r"\||•|prod\.? by|producer:", clean, maxsplit=1, flags=re.IGNORECASE)[0]
    # 'Drake Type Beat - "Gone"': what follows the dash or sits in quotes is the producer's own
    # name for the beat, which nobody searches.
    clean = re.split(r"\s[-–—]\s|[\"“”]", clean, maxsplit=1)[0]
    clean = re.sub(r"\b(official|audio|video|lyrics|free for profit|free)\b", " ", clean, flags=re.IGNORECASE)
    clean = re.sub(r"\b20\d{2}\b", " ", clean)
    clean = re.sub(r"\s+", " ", clean).strip(" -_,")
    if not clean:
        return ""

    lowered = clean.lower()
    query_key = _normalize_artist_query(query)
    if "type beat" not in lowered:
        if query_key and query_key not in lowered:
            return ""
        clean = f"{clean} type beat"
    clean = _clean_tag_text(clean)
    if len(clean) > 72:
        return ""
    return clean


def _fetch_youtube_typebeat_tags_no_api(query: str, limit: int = 18) -> list[str]:
    if not query:
        return []

    try:
        response = requests.get(
            "https://www.youtube.com/results",
            params={"search_query": f"{query} type beat"},
            headers={
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
                )
            },
            timeout=10,
        )
        response.raise_for_status()
        text = response.text

        raw_titles = re.findall(r'"title"\s*:\s*\{\s*"runs"\s*:\s*\[\s*\{\s*"text"\s*:\s*"([^"]+)"', text)
        if not raw_titles:
            raw_titles = re.findall(r'"title"\s*:\s*\{\s*"simpleText"\s*:\s*"([^"]+)"', text)

        candidates: list[str] = []
        for raw_title in raw_titles[:80]:
            candidate = _extract_typebeat_title_candidate(raw_title, query)
            if candidate:
                candidates.append(candidate)
            if len(candidates) >= limit * 3:
                break
        return _append_unique_tags([], candidates, max_tags=limit)
    except Exception as exc:
        logging.warning(f"YouTube type-beat scrape failed for '{query}': {str(exc)}")
        return []


def _build_tag_generation_prompt(
    *,
    request_query: str,
    artist_name: str,
    target_count: int,
    candidate_tags_text: str,
    artist_context: dict[str, Any],
    profile: dict[str, Any] | None = None,
) -> str:
    channel_info = (
        f"Their YouTube channel appears to be '{artist_context.get('channel_title')}'."
        if artist_context.get("channel_found") and artist_context.get("channel_title")
        else "No clearly matching major YouTube channel was confirmed from the search context."
    )
    top_videos = "\n".join(artist_context.get("top_video_titles") or []) or "No trusted video titles found."
    type_beat_results = "\n".join(artist_context.get("type_beat_search_results") or []) or "No trusted type beat search results found."
    underground_note = ""
    if artist_context.get("is_likely_underground") and not profile:
        underground_note = f"""
IMPORTANT: "{artist_name}" appears to be underground, emerging, or sparsely documented.
- Do NOT default to mainstream artists with similar names.
- Do NOT generate tags for unrelated artists if the name is ambiguous.
- If search context is limited, stay anchored to the exact artist string "{artist_name}" and the niche signals below.
- Prefer real niche search intent over generic broad genre filler.
"""
    profile_note = ""
    if profile:
        profile_note = f"""
WHAT WE KNOW ABOUT THIS {"STYLE" if profile.get("kind") == "style" else "ARTIST"} (checked by hand):
- Styles: {", ".join(profile.get("styles") or []) or "n/a"}
- Close artists buyers pair them with: {", ".join(profile.get("related") or []) or "n/a"}
- Spellings people use: {", ".join(profile.get("aliases") or []) or "none"}
- Sound words in this query: {", ".join(profile.get("descriptors") or []) or "none"}
"""
    type_beat_cap = tag_metrics_service.TYPE_BEAT_MAX

    return f"""You are an expert YouTube SEO specialist for beat producers.

Create ONE refined YouTube tag set for: "{request_query}".

HOW YOUTUBE USES TAGS (keep this in mind):
- Tags play a small role next to the title and description; they help most with spellings and
  close variations. A short, varied, relevant list beats 50 near-identical "... type beat" tags.
- YouTube allows 500 characters in total. Repeating "type beat" on every tag wastes them.

ARTIST GROUNDING:
Artist name: {artist_name}
{channel_info}
{underground_note}{profile_note}
REAL SEARCH CONTEXT:
Most trusted video/title signals:
{top_videos}

What appears for "{artist_name} type beat":
{type_beat_results}

Pre-qualified candidates (scored on YouTube search demand; prefer these):
{candidate_tags_text}

RETURN about {target_count} tags in this mix:
- "{artist_name} type beat" first, then 3-5 strong variants of it ("free ...", the year, an album or era, a pairing like "{artist_name} x <close artist> type beat").
- The artist WITHOUT "type beat": "{artist_name}", "{artist_name} instrumental", "{artist_name} beat".
- 3-6 close artists in the same lane: their bare names or "<name> instrumental", at most one as "<name> type beat".
  Each close artist appears in ONE tag only, and never two other artists in the same tag.
- 4-6 sound tags WITHOUT the word "type": genre, mood and subgenre, like "dark trap beat", "rnb instrumental", "melodic rap beat".
- At most 3 song or album names with "type beat", only ones from the trusted context above.

STRICT RULES:
1) At most {type_beat_cap} of the tags you return may contain "type beat". Most tags should NOT.
2) NO generic filler like "music", "vibe", "instrumental music", "chill beat".
3) NO near-duplicates or word-order swaps of the same tag.
4) Keep most tags 1-4 words. Never paste a video title, a producer's beat name, brackets or quotes.
5) Do NOT invent song names, collaborators or projects that the context doesn't support. If the artist is ambiguous, stay on the exact artist string.
6) Skip "free download", "no copyright", "fl studio", "logic pro", "ableton".
7) Score relevance: for EVERY pre-qualified candidate and every tag you return, give 0-100 for how well it fits THIS beat and artist
   (100 = exactly what a listener searching for this beat types; 50 = loosely related; 0 = wrong artist, wrong sound or filler).
   Judge fit only, not popularity; search demand is measured separately.
8) Return STRICT JSON only in this schema:
{{"tags":["tag1","tag2","tag3"],"relevance":{{"tag1":92,"tag2":75,"some rejected candidate":20}}}}
"""


def _build_join_query_candidates(queries: list[str]) -> list[str]:
    normalized_queries = [
        _clean_tag_text(_normalize_artist_query(query))
        for query in queries
        if _clean_tag_text(_normalize_artist_query(query))
    ]
    unique_queries = _append_unique_tags([], [f"{query} type beat" for query in normalized_queries], max_tags=18)
    combos: list[str] = []
    for query in normalized_queries:
        combos.extend([
            f"{query} type beat",
            f"{query} type beat 2026",
            f"{query} style type beat",
        ])
    if len(normalized_queries) >= 2:
        for idx in range(len(normalized_queries)):
            for jdx in range(idx + 1, len(normalized_queries)):
                left = normalized_queries[idx]
                right = normalized_queries[jdx]
                combos.extend([
                    f"{left} x {right} type beat",
                    f"{left} and {right} type beat",
                    f"{left} {right} type beat",
                ])
    return _append_unique_tags(unique_queries, combos, max_tags=36)


async def _collect_join_source_candidates(queries: list[str]) -> tuple[list[str], dict[str, str], dict[str, str]]:
    candidate_pool: list[str] = []
    candidate_source_map: dict[str, str] = {}
    source_debug: dict[str, str] = {}

    query_seed_tags = _build_join_query_candidates(queries)
    for tag in query_seed_tags:
        candidate_pool.append(tag)
        key = _tag_exact_key(tag)
        if key and key not in candidate_source_map:
            candidate_source_map[key] = "query_combo"

    artist_queries = [
        _clean_tag_text(_normalize_artist_query(query))
        for query in queries
        if _clean_tag_text(_normalize_artist_query(query))
    ]

    async def gather_for_query(query: str) -> tuple[list[str], list[str], list[str], list[str]]:
        youtube_titles_task = asyncio.to_thread(_fetch_youtube_typebeat_tags_no_api, query, 18)
        youtube_seed_task = asyncio.to_thread(_fetch_youtube_track_seeds_no_api, query)
        spotify_seed_task = asyncio.to_thread(_fetch_spotify_track_seeds, query)
        soundcloud_seed_task = asyncio.to_thread(_fetch_soundcloud_track_seeds, query)
        return await asyncio.gather(
            youtube_titles_task,
            youtube_seed_task,
            spotify_seed_task,
            soundcloud_seed_task,
        )

    per_query_results = await asyncio.gather(*(gather_for_query(query) for query in artist_queries)) if artist_queries else []
    for artist_query, result in zip(artist_queries, per_query_results):
        youtube_title_tags, youtube_seeds, spotify_seeds, soundcloud_seeds = result
        source_debug[f"{artist_query}:youtube_titles"] = "ok" if youtube_title_tags else "empty"
        source_debug[f"{artist_query}:youtube_tracks"] = "ok" if youtube_seeds else "empty"
        source_debug[f"{artist_query}:spotify"] = "ok" if spotify_seeds else "empty"
        source_debug[f"{artist_query}:soundcloud"] = "ok" if soundcloud_seeds else "empty"

        source_groups = [
            ("youtube_titles", youtube_title_tags[:18]),
            ("youtube_tracks", [f"{seed} type beat" for seed in youtube_seeds[:12]]),
            ("spotify_tracks", [f"{seed} type beat" for seed in spotify_seeds[:10]]),
            ("soundcloud_tracks", [f"{seed} type beat" for seed in soundcloud_seeds[:10]]),
        ]
        for source_name, tags in source_groups:
            for tag in tags:
                candidate_pool.append(tag)
                key = _tag_exact_key(tag)
                if key and key not in candidate_source_map:
                    candidate_source_map[key] = source_name

    return _append_unique_tags([], candidate_pool, max_tags=120), candidate_source_map, source_debug


def _parse_llm_json_tags(response_text: str) -> list[str]:
    clean = (response_text or "").strip()
    if "```json" in clean:
        start = clean.find("```json") + 7
        end = clean.find("```", start)
        clean = clean[start:end].strip()
    elif "```" in clean:
        start = clean.find("```") + 3
        end = clean.find("```", start)
        clean = clean[start:end].strip()

    parsed = json.loads(clean)
    tags = parsed.get("tags", []) if isinstance(parsed, dict) else []
    return [tag for tag in tags if isinstance(tag, str)]


# Relevance (0-100) a tag needs to fill out a short list without proven search demand.
TAG_TOP_UP_MIN_RELEVANCE = 60
# Points a tag the model picked gets when the final set is chosen.
LLM_PICK_SELECTION_BONUS = 4
# The artist page's strongest researched tags (tag_mix.researched_rank) get this lead when the set is chosen.
RESEARCHED_TAG_SELECTION_BONUS = 3
# The artist's 3 biggest songs ("sicko mode type beat") get the same lead, like the landing page examples.
TOP_SONG_SELECTION_BONUS = 3
TOP_SONGS_IN_SET = 3


def _tag_anchor(query: str, artist_name: str) -> str:
    """The tag that goes first: the search itself ("dark ken carson type beat") when it is a type
    beat search for this artist, else "<artist> type beat"."""
    exact = tag_mix_service.normalize(query)
    if exact.endswith("type beat") and f" {artist_name} " in f" {exact} ":
        return exact
    return f"{artist_name} type beat"


@api_router.post("/tags/generate")
async def generate_tags(request: TagGenerationRequest, current_user: dict = Depends(get_current_user)):
    if not current_user.get("_execute_inline"):
        await _guard_heavy_feature(current_user=current_user, feature_key="tag_generation", job_type="tag_generation")
        _enforce_action_rate_limit(
            f"tag_generation:{current_user['id']}",
            limit=10,
            window_seconds=600,
            detail_message="Too many tag generation requests. Please wait a few minutes.",
        )
        payload = {
            "query": request.query,
            "custom_tags": [tag for tag in (request.custom_tags or []) if isinstance(tag, str) and tag.strip()],
            "llm_provider": request.llm_provider,
        }
        cache_key = _build_ai_cache_key(namespace="tag_generation_job", user_id=current_user["id"], payload=payload)
        active_job = await _find_active_background_job(current_user=current_user, job_type="tag_generation", cache_key=cache_key)
        if active_job:
            return {"success": True, "queued": True, "message": "Tag generation already in progress.", "job": _sanitize_upload_job_doc(active_job)}
        payload["cache_key"] = cache_key
        job_doc = await _queue_paid_job(
            current_user=current_user,
            job_type="tag_generation",
            payload=payload,
            feature_name="generations",
            message="Queued tag generation.",
        )
        return {"success": True, "queued": True, "message": "Tag generation queued.", "job": _sanitize_upload_job_doc(job_doc)}
    try:
        if not current_user.get("_execute_inline"):
            await ensure_has_credit(current_user['id'], "generations")

        query_key = _normalize_query_key(request.query)
        prior_generations = await db.tag_generations.find(
            {"user_id": current_user["id"], "query_key": query_key},
            {"_id": 0, "tags": 1, "excluded_tags": 1},
        ).to_list(50)
        excluded_tag_keys = {
            _tag_exact_key(tag)
            for doc in prior_generations
            for tag in (doc.get("excluded_tags") or [])
            if _tag_exact_key(tag)
        }
        kept_tag_counts, removed_tag_counts = _build_tag_feedback_maps(prior_generations)
        
        # Extract artist name from query (e.g., "drake type beat" -> "drake"). Sound words around a
        # known artist ("dark drake type beat") describe the beat, not the artist.
        artist_name, tag_profile = tag_mix_service.resolve_artist(_normalize_artist_query(request.query))
        
        # Search YouTube for artist context with exact-name grounding
        youtube_type_beat_tags: list[str] = []
        artist_context = {
            "artist_name": artist_name,
            "channel_found": False,
            "channel_title": None,
            "top_video_titles": [],
            "type_beat_search_results": [],
            "is_likely_underground": True,
        }
        source_status = {
            "youtube": "missing",
            "spotify": "missing",
            "soundcloud": "missing",
        }
        youtube = None
        stage_started = time.monotonic()
        timings_ms: dict[str, int] = {}

        def mark_stage(name: str) -> None:
            nonlocal stage_started
            now = time.monotonic()
            timings_ms[name] = int((now - stage_started) * 1000)
            stage_started = now

        run_started = stage_started
        # Spotify and SoundCloud don't depend on the YouTube lookup, so they run alongside it.
        seeds_task = asyncio.gather(
            asyncio.to_thread(_fetch_spotify_track_seeds, artist_name),
            asyncio.to_thread(_fetch_soundcloud_track_seeds, artist_name),
        )
        # YouTube searches this generation may make, shared by the artist lookup and tag scoring.
        quota_budget = [tag_metrics_service.TAG_SEARCH_CALL_BUDGET]
        searches_left_today = await youtube_quota_service.tag_searches_left(db)
        if searches_left_today <= 0:
            # Near the project's daily search cap: score demand from autocomplete and competition
            # from the cache only, and look the artist up on the web instead of the API.
            quota_budget = [0]
        source_status["youtube_quota"] = "autocomplete_only" if searches_left_today <= 0 else "ok"
        try:
            # Get user's YouTube credentials if available for search
            user = await db.users.find_one({"id": current_user['id']})
            if user and user.get('youtube_token'):
                credentials_dict = user['youtube_token']
                credentials = Credentials(**credentials_dict)
                youtube = await asyncio.to_thread(build, 'youtube', 'v3', credentials=credentials)
                source_status["youtube"] = "youtube_oauth"
            else:
                youtube_api_key = os.environ.get("YOUTUBE_API_KEY") or os.environ.get("GOOGLE_API_KEY")
                if not youtube_api_key:
                    raise RuntimeError("Missing YOUTUBE_API_KEY/GOOGLE_API_KEY")
                youtube = await asyncio.to_thread(build, 'youtube', 'v3', developerKey=youtube_api_key)
                source_status["youtube"] = "youtube_api_key"

            artist_context = await _artist_context_with_cache(youtube, artist_name, quota_budget)
            if artist_context.get("type_beat_total_results"):
                # The "<artist> type beat" search doubles as competition data for that tag.
                await tag_metrics_service.set_cached_tag_metrics(
                    db,
                    tag_metrics_service.normalize_tag_key(f"{artist_name} type beat"),
                    {
                        "tag": f"{artist_name} type beat",
                        "total_results": artist_context["type_beat_total_results"],
                        "median_views": 0,
                        "top_titles": artist_context.get("type_beat_top_titles") or [],
                        "exact_title_matches": sum(
                            1
                            for title in artist_context.get("type_beat_top_titles") or []
                            if tag_metrics_service.normalize_tag_key(f"{artist_name} type beat")
                            in tag_metrics_service.normalize_tag_key(title)
                        ),
                        "searched": True,
                    },
                )
            source_status["youtube_context"] = "context_found" if (
                artist_context.get("top_video_titles") or artist_context.get("type_beat_search_results")
            ) else "context_empty"

            for title in artist_context.get("top_video_titles", []):
                song_seed = _extract_song_seed(title, artist_name)
                if not song_seed:
                    continue
                youtube_type_beat_tags.append(f"{song_seed} type beat")

            for title in artist_context.get("type_beat_search_results", []):
                candidate = _extract_typebeat_title_candidate(title, artist_name)
                if candidate:
                    youtube_type_beat_tags.append(candidate)

            youtube_type_beat_tags = _append_unique_tags([], youtube_type_beat_tags, max_tags=28)
            logging.info(
                f"Found {len(youtube_type_beat_tags)} grounded YouTube tag variations for {artist_name}"
            )
        except Exception as e:
            logging.warning(f"YouTube search for popular songs failed: {str(e)}")
            artist_context = await asyncio.to_thread(_fetch_artist_context_no_api, artist_name)
            fallback_youtube_tags: list[str] = []
            for title in artist_context.get("top_video_titles", []):
                seed = _extract_song_seed(title, artist_name)
                if seed:
                    fallback_youtube_tags.append(f"{seed} type beat")
            fallback_youtube_tags.extend(artist_context.get("type_beat_search_results", []))
            youtube_type_beat_tags = _append_unique_tags([], fallback_youtube_tags, max_tags=28)
            source_status["youtube"] = "youtube_web_fallback" if youtube_type_beat_tags else "youtube_failed"
            source_status["youtube_context"] = "fallback_context_found" if (
                artist_context.get("top_video_titles") or artist_context.get("type_beat_search_results")
            ) else "fallback_context_empty"

        mark_stage("artist_context")
        spotify_seeds, soundcloud_seeds = await seeds_task
        mark_stage("spotify_soundcloud_wait")

        spotify_type_beat_tags = [f"{seed} type beat" for seed in spotify_seeds]
        soundcloud_type_beat_tags = [f"{seed} type beat" for seed in soundcloud_seeds]
        source_status["spotify"] = "spotify_ok" if spotify_type_beat_tags else "spotify_missing_or_failed"
        source_status["soundcloud"] = "soundcloud_ok" if soundcloud_type_beat_tags else "soundcloud_missing_or_failed"

        top_song_type_beat_tags = tag_mix_service.top_song_tags(tag_profile)
        source_status["top_songs"] = len(top_song_type_beat_tags)
        top_song_keys = {_tag_exact_key(tag) for tag in top_song_type_beat_tags[:TOP_SONGS_IN_SET]}

        source_seed_tokens: set[str] = set(tag_mix_service.curated_tokens(tag_profile))
        source_seed_tokens.update(tag_mix_service.lane_tokens(tag_profile, request.query, artist_name))
        for seed in [*youtube_type_beat_tags, *spotify_type_beat_tags, *soundcloud_type_beat_tags]:
            for token in _tag_exact_key(seed).split():
                if token in _TAG_NOISE_WORDS or len(token) <= 2:
                    continue
                source_seed_tokens.add(token)
        
        llm_provider = request.llm_provider.lower() if request.llm_provider else None
        if llm_provider not in (None, *TAG_LLM_PROVIDERS):
            raise HTTPException(status_code=400, detail="Invalid llm_provider. Use 'openai', 'grok' or 'deepseek'.")
        llm_provider, llm_fallback_provider = _resolve_tag_llm_providers(llm_provider)
        if current_user.get("_guest"):
            # The free tag page runs on Grok only, so DeepSeek is kept for signed-in users.
            llm_provider, llm_fallback_provider = FREE_TAG_LLM_PROVIDER, None
        source_status["llm"] = {"provider": llm_provider or os.environ.get("LLM_PROVIDER", "grok"), "fallback": llm_fallback_provider}

        beat_tokens = {
            token
            for token in _tag_exact_key(request.query).split()
            if token and token not in _TAG_NOISE_WORDS
        }
        beat_tokens.update(tag_mix_service.lane_tokens(tag_profile, request.query, artist_name))
        min_publish_score = tag_metrics_service.TAG_MIN_PUBLISH_SCORE
        max_publish_tags = tag_metrics_service.TAG_MAX_PUBLISH_COUNT

        # About what fits in 500 characters, with some to spare: asking for 50+ invited filler.
        target_count = 30
        custom_input_tags = [tag.strip() for tag in (request.custom_tags or []) if tag and tag.strip()]
        candidate_pool: list[str] = []
        candidate_source_map: dict[str, str] = {}
        # Beyond "<song> type beat": the artist's researched tags, name, instrumentals, styles and
        # close artists (services/tag_mix.py).
        mix_candidates = tag_mix_service.build_mix_candidates(artist_name, request.query, profile=tag_profile)
        source_status["artist_profile"] = (tag_profile or {}).get("slug") or "unknown"
        researched_rank = tag_mix_service.researched_rank(tag_profile)

        for source_name, tags in [
            ("custom", custom_input_tags[:40]),
            ("top_songs", top_song_type_beat_tags[:8]),
            *[(source, [tag]) for tag, source in mix_candidates],
            ("youtube", youtube_type_beat_tags[:12]),
            ("spotify", spotify_type_beat_tags[:8]),
            ("soundcloud", soundcloud_type_beat_tags[:8]),
        ]:
            for tag in tags:
                candidate_pool.append(tag)
                key = _tag_exact_key(tag)
                if key and key not in candidate_source_map:
                    candidate_source_map[key] = source_name

        serp_titles = list(artist_context.get("type_beat_search_results") or []) + list(
            artist_context.get("top_video_titles") or []
        )
        for nest_tag in tag_metrics_service.build_artist_nest_candidates(artist_name, serp_titles):
            candidate_pool.append(nest_tag)
            key = _tag_exact_key(nest_tag)
            if key and key not in candidate_source_map:
                candidate_source_map[key] = "artist_nest"

        unique_candidate_pool = _append_unique_tags([], candidate_pool, max_tags=140)
        tags_with_sources = [
            (tag, candidate_source_map.get(_tag_exact_key(tag), "candidate"))
            for tag in unique_candidate_pool
        ]

        track_record = await tag_outcomes_service.load_track_record(db, [tag for tag, _ in tags_with_sources])
        pre_scored_all, tag_metrics_stats = await tag_metrics_service.score_tags_with_youtube_proxy(
            youtube=youtube,
            db=db,
            tags_with_sources=tags_with_sources,
            query=request.query,
            artist_name=artist_name,
            beat_tokens=beat_tokens,
            relevance_scorer=_score_tag_candidate,
            kept_counts=kept_tag_counts,
            removed_counts=removed_tag_counts,
            source_map=candidate_source_map,
            min_score=min_publish_score,
            quota_budget=quota_budget,
            demand_lookup=tag_autocomplete_service.autocomplete_demand,
            track_record=track_record,
        )
        qualified_tags, qualified_scored, effective_min_score = tag_metrics_service.filter_scored_tags_by_threshold(
            pre_scored_all,
            min_score=min_publish_score,
        )
        mark_stage("score_candidates")

        # Misspelled artist names ("kencarson type beat"): demand from autocomplete only, no search.
        misspelling_entries: list[dict[str, Any]] = []
        misspelling_candidates = [
            tag for tag in tag_metrics_service.misspelling_tags(artist_name)
            if _tag_exact_key(tag) not in excluded_tag_keys
        ]
        if misspelling_candidates:
            try:
                misspelling_scored, _ = await tag_metrics_service.score_tags_with_youtube_proxy(
                    youtube=None,
                    db=db,
                    tags_with_sources=[(tag, "misspelling") for tag in misspelling_candidates],
                    query=request.query,
                    artist_name=artist_name,
                    beat_tokens=beat_tokens,
                    relevance_scorer=_score_tag_candidate,
                    min_score=0,
                    demand_lookup=tag_autocomplete_service.autocomplete_demand,
                )
                misspelling_entries = sorted(
                    (
                        entry for entry in misspelling_scored
                        if (entry.get("breakdown") or {}).get("demand_source") == "autocomplete"
                        and float((entry.get("breakdown") or {}).get("demand") or 0) >= tag_metrics_service.MISSPELLING_MIN_DEMAND
                    ),
                    key=lambda entry: -float((entry.get("breakdown") or {}).get("demand") or 0),
                )
            except Exception as exc:
                logging.warning("Misspelling demand lookup failed: %s", exc)
        source_status["misspellings"] = {"proposed": len(misspelling_candidates), "searched_by_people": len(misspelling_entries)}
        mark_stage("misspellings")
        tag_metrics_stats["dropped_low_score"] = max(0, len(pre_scored_all) - len(qualified_scored))
        tag_metrics_stats["effective_min_score"] = effective_min_score
        tag_metrics_stats["qualified_candidates"] = len(qualified_scored)
        source_status["tag_metrics"] = tag_metrics_stats

        scored_by_key = {
            tag_metrics_service.normalize_tag_key(entry.get("tag", "")): entry
            for entry in pre_scored_all
            if entry.get("tag")
        }

        qualified_for_prompt = qualified_tags[:60] if qualified_tags else [
            str(entry.get("tag") or "")
            for entry in pre_scored_all[:30]
            if entry.get("tag")
        ]
        candidate_tags_text = ", ".join(qualified_for_prompt) if qualified_for_prompt else "None"
        prompt = _build_tag_generation_prompt(
            request_query=request.query,
            artist_name=artist_name,
            target_count=target_count,
            candidate_tags_text=candidate_tags_text,
            artist_context=artist_context,
            profile=tag_profile,
        )

        response = await llm_chat(
            system_message=(
                "You are an expert YouTube SEO specialist for beat producers. "
                "Build a varied, relevant tag set, mostly from the pre-qualified candidates. Return strict JSON."
            ),
            user_message=prompt,
            provider=llm_provider,
            fallback_provider=llm_fallback_provider,
        )

        mark_stage("llm")
        tags_text = response.strip()
        if "```json" in tags_text:
            start = tags_text.find("```json") + 7
            end = tags_text.find("```", start)
            tags_text = tags_text[start:end].strip()
        elif "```" in tags_text:
            start = tags_text.find("```") + 3
            end = tags_text.find("```", start)
            tags_text = tags_text[start:end].strip()

        parsed_tags: list[str] = []
        llm_relevance: dict[str, float] = {}
        try:
            parsed = json.loads(tags_text)
            if isinstance(parsed, dict) and isinstance(parsed.get("tags"), list):
                parsed_tags = [tag for tag in parsed["tags"] if isinstance(tag, str)]
            llm_relevance = tag_metrics_service.parse_llm_relevance(parsed)
        except Exception:
            parsed_tags = [tag.strip() for tag in tags_text.split(",") if tag.strip()]

        final_tags: list[str] = []
        selected_tags_debug: list[dict[str, str]] = []
        dropped_debug: list[dict[str, str]] = []
        seen_exact: set[str] = set()
        seen_semantic: set[str] = set()

        def try_push_tag(raw_tag: str, source: str, accepted_reason: str, max_tags: int, min_score: int | None = None) -> None:
            if len(final_tags) >= max_tags:
                if len(dropped_debug) < 80:
                    dropped_debug.append({"tag": raw_tag, "reason": "limit_reached"})
                return

            clean = _clean_tag_text(raw_tag)
            if not clean:
                return

            if _is_low_intent_tag(clean):
                if len(dropped_debug) < 80:
                    dropped_debug.append({"tag": clean, "reason": "low_intent"})
                return

            if _is_generic_artist_modifier_tag(clean, artist_name, source_seed_tokens):
                if len(dropped_debug) < 80:
                    dropped_debug.append({"tag": clean, "reason": "generic_artist_modifier"})
                return

            exact_key = _tag_exact_key(clean)
            semantic_key = _tag_semantic_key(clean)
            if not exact_key:
                return
            if exact_key in excluded_tag_keys:
                if len(dropped_debug) < 80:
                    dropped_debug.append({"tag": clean, "reason": "user_removed_previously"})
                return
            if exact_key in seen_exact:
                if len(dropped_debug) < 80:
                    dropped_debug.append({"tag": clean, "reason": "duplicate_exact"})
                return
            if semantic_key and semantic_key in seen_semantic:
                if len(dropped_debug) < 80:
                    dropped_debug.append({"tag": clean, "reason": "duplicate_semantic"})
                return

            score_entry = scored_by_key.get(exact_key)
            composite_score = int((score_entry or {}).get("score") or 0)
            if composite_score < (effective_min_score if min_score is None else min_score):
                if len(dropped_debug) < 80:
                    dropped_debug.append(
                        {
                            "tag": clean,
                            "reason": f"below_publish_score_{composite_score}",
                        }
                    )
                return

            seen_exact.add(exact_key)
            if semantic_key:
                seen_semantic.add(semantic_key)
            final_tags.append(clean)
            selected_tags_debug.append(
                {
                    "tag": clean,
                    "source": source,
                    "reason": accepted_reason,
                    "composite_score": composite_score,
                }
            )

        llm_clean: list[str] = []
        for tag in parsed_tags:
            clean = _clean_tag_text(tag)
            if clean and not _is_low_intent_tag(clean):
                llm_clean.append(clean)

        # Most of the model's tags are candidates already scored above; only its new ones need
        # demand and competition looked up (this second pass used to redo every tag).
        llm_new = list(dict.fromkeys(
            tag for tag in llm_clean if tag_metrics_service.normalize_tag_key(tag) not in scored_by_key
        ))
        source_status.setdefault("llm", {})["new_tags_scored"] = len(llm_new)
        if llm_new:
            llm_scored, llm_metrics_stats = await tag_metrics_service.score_tags_with_youtube_proxy(
                youtube=youtube,
                db=db,
                tags_with_sources=[(tag, "llm") for tag in llm_new],
                query=request.query,
                artist_name=artist_name,
                beat_tokens=beat_tokens,
                relevance_scorer=_score_tag_candidate,
                kept_counts=kept_tag_counts,
                removed_counts=removed_tag_counts,
                source_map=candidate_source_map,
                min_score=effective_min_score,
                quota_budget=quota_budget,
                demand_lookup=tag_autocomplete_service.autocomplete_demand,
                track_record=await tag_outcomes_service.load_track_record(db, llm_new),
            )
            tag_metrics_stats["api_calls"] = int(tag_metrics_stats.get("api_calls") or 0) + int(
                llm_metrics_stats.get("api_calls") or 0
            )
            tag_metrics_stats["cache_hits"] = int(tag_metrics_stats.get("cache_hits") or 0) + int(
                llm_metrics_stats.get("cache_hits") or 0
            )
            for entry in llm_scored:
                key = tag_metrics_service.normalize_tag_key(entry.get("tag", ""))
                if key:
                    scored_by_key[key] = entry

        mark_stage("score_llm_tags")
        # The model's own relevance judgement replaces most of the keyword-rule relevance, so a
        # popular but wrong-fit tag drops in the ranking (or below the publish score) and a
        # well-fitting one rises. Tags it didn't score keep their keyword-rule score.
        llm_scored_count = 0
        if llm_relevance:
            for key, entry in list(scored_by_key.items()):
                judged = llm_relevance.get(tag_metrics_service.normalize_tag_key(entry.get("tag", "")))
                if judged is None:
                    continue
                scored_by_key[key] = tag_metrics_service.apply_llm_relevance(entry, judged)
                llm_scored_count += 1
        source_status.setdefault("llm", {})["relevance_scored"] = llm_scored_count

        for tag in llm_clean:
            exact_key = _tag_exact_key(tag)
            matched_source = candidate_source_map.get(exact_key, "llm")
            accepted_reason = "llm_matched_source" if matched_source != "llm" else "llm_high_intent"
            try_push_tag(tag, matched_source, accepted_reason, max_tags=max_publish_tags)

        llm_selected_count = len(final_tags)
        llm_picked_keys = {_tag_exact_key(tag) for tag in final_tags}

        # The model's picks lead, but the final set is chosen from them plus every other
        # candidate that still clears the publish score once the model's relevance is blended in.
        # Otherwise a reply of 30 "... type beat" tags left nothing else to balance the list with.
        for tag in qualified_tags:
            source = candidate_source_map.get(_tag_exact_key(tag), "qualified_seed")
            try_push_tag(tag, source, "qualified_seed_fallback", max_tags=max_publish_tags)

        # Still short (e.g. an underground artist few people search yet): top up with the most
        # relevant remaining tags. They score lower, so they rank after the proven ones.
        if len(final_tags) < tag_metrics_service.TAG_MIN_PACK_SIZE:
            leftovers = sorted(
                (
                    entry for entry in scored_by_key.values()
                    if float((entry.get("breakdown") or {}).get("relevance") or 0) >= TAG_TOP_UP_MIN_RELEVANCE
                ),
                key=lambda entry: -int(entry.get("score") or 0),
            )
            for entry in leftovers:
                tag = str(entry.get("tag") or "")
                source = candidate_source_map.get(_tag_exact_key(tag), str(entry.get("source") or "llm"))
                try_push_tag(tag, source, "relevant_top_up", max_tags=max_publish_tags, min_score=0)
                if len(final_tags) >= tag_metrics_service.TAG_MIN_PACK_SIZE:
                    break

        def rank_final_tag(tag: str) -> tuple:
            exact = _tag_exact_key(tag)
            entry = scored_by_key.get(exact)
            return (-int((entry or {}).get("score") or 0), exact)

        final_tags = sorted(final_tags, key=rank_final_tag)
        final_tags = final_tags[:max_publish_tags]
        # Pick the set that best fills YouTube's 500 characters: the best tags first, then a mix of
        # core, crossover, sound and long-tail tags without near-repeats. Never over the limit.
        for entry in misspelling_entries:
            scored_by_key[_tag_exact_key(entry.get("tag", ""))] = entry
        final_tags = tag_metrics_service.select_tag_set(
            [
                {
                    "tag": tag,
                    "score": ((scored_by_key.get(_tag_exact_key(tag)) or {}).get("score") or 0)
                    + (LLM_PICK_SELECTION_BONUS if _tag_exact_key(tag) in llm_picked_keys else 0)
                    + (RESEARCHED_TAG_SELECTION_BONUS if researched_rank.get(tag_mix_service.normalize(tag), 99) < tag_mix_service.RESEARCHED_TOP else 0)
                    + (TOP_SONG_SELECTION_BONUS if _tag_exact_key(tag) in top_song_keys else 0),
                    "source": candidate_source_map.get(_tag_exact_key(tag), "llm"),
                }
                for tag in final_tags
            ],
            artist_name=artist_name,
            misspellings=misspelling_entries,
            anchor=_tag_anchor(request.query, artist_name),
            # One tag per close artist, so a Che run doesn't read like an OsamaSon run. Styles
            # ("rage type beat") are about other artists, so they keep them all.
            other_artists=None if (tag_profile or {}).get("kind") == "style" else tag_mix_service.other_artist_names(artist_name, tag_profile),
        )
        kept_keys = {_tag_exact_key(tag) for tag in final_tags}
        selected_tags_debug = [entry for entry in selected_tags_debug if _tag_exact_key(entry.get("tag", "")) in kept_keys]
        mark_stage("select")
        timings_ms["total"] = int((time.monotonic() - run_started) * 1000)
        source_status["timings_ms"] = timings_ms
        logging.info("Tag run timings for %r (guest=%s): %s", request.query, bool(current_user.get("_guest")), timings_ms)

        source_counts = {
            "youtube_seed_tags": len(youtube_type_beat_tags),
            "spotify_seed_tags": len(spotify_type_beat_tags),
            "soundcloud_seed_tags": len(soundcloud_type_beat_tags),
            "top_song_tags": len(top_song_type_beat_tags),
            "custom_input_tags": len(custom_input_tags),
            "qualified_candidates": len(qualified_scored),
            "llm_raw_tags": len(parsed_tags),
            "llm_selected_tags": llm_selected_count,
            "final_tags": len(final_tags),
            "min_publish_score": effective_min_score,
        }

        debug_info = {
            "query": request.query,
            "artist_seed": artist_name,
            "artist_context": artist_context,
            "source_status": source_status,
            "source_counts": source_counts,
            "tag_metrics": tag_metrics_stats,
            "top_up_used": False,
            "excluded_tags_applied": sorted(excluded_tag_keys),
            "selected_tags": selected_tags_debug,
            "dropped_tags": dropped_debug,
        }

        scored_tags = [
            {**scored_by_key[_tag_exact_key(tag)], "bucket": tag_metrics_service.tag_bucket(tag, artist_name)}
            for tag in final_tags
            if _tag_exact_key(tag) in scored_by_key
        ]
        feedback_summary = {
            "prior_kept_signals": sum(kept_tag_counts.values()),
            "prior_removed_signals": sum(removed_tag_counts.values()),
            "generation_count": len(prior_generations),
        }

        logging.info(
            f"Generated refined tags: {len(final_tags)} final, "
            f"{len(unique_candidate_pool)} candidates considered"
        )
        
        # Save to database
        tag_gen = TagGenerationResponse(
            user_id=current_user['id'],
            query=request.query,
            tags=final_tags,
            scored_tags=scored_tags,
            excluded_tags=[],
            feedback_summary=feedback_summary,
            debug=debug_info if _can_view_tag_debug(current_user) else None,
        )
        
        tag_doc = tag_gen.model_dump()
        tag_doc["query_key"] = query_key
        tag_doc['created_at'] = tag_doc['created_at'].isoformat()
        
        if current_user.get("_guest"):
            # The free tag page: nothing to save to a history, streak or credit balance.
            return tag_gen

        await db.tag_generations.insert_one(tag_doc)
        await _record_reward_activity(current_user['id'])
        
        # Auto check-in for Grow in 120 (same logic as upload)
        try:
            today = datetime.now(timezone.utc).date().isoformat()
            growth = await db.growth_streaks.find_one({"user_id": current_user['id']})
            
            if growth and growth.get('last_checkin_date') != today:
                last_checkin = growth.get('last_checkin_date')
                current_streak = growth.get('current_streak', 0)
                
                if last_checkin:
                    last_date = datetime.fromisoformat(last_checkin).date()
                    today_date = datetime.fromisoformat(today).date()
                    days_diff = (today_date - last_date).days
                    
                    if days_diff == 1:
                        current_streak += 1
                    elif days_diff > 1:
                        current_streak = 1
                else:
                    current_streak = 1
                
                total_days = growth.get('total_days_completed', 0) + 1
                longest_streak = max(growth.get('longest_streak', 0), current_streak)
                calendar = growth.get('calendar', {})
                calendar[today] = {
                    "status": "completed",
                    "activity": "tag_generation"
                }
                
                await db.growth_streaks.update_one(
                    {"user_id": current_user['id']},
                    {"$set": {
                        "current_streak": current_streak,
                        "longest_streak": longest_streak,
                        "total_days_completed": total_days,
                        "last_checkin_date": today,
                        "calendar": calendar
                    }}
                )
                logging.info(f"Auto check-in on tag generation for user {current_user['id']}")
        except Exception as e:
            logging.error(f"Auto checkin on tags failed: {str(e)}")
        
        await consume_credit(current_user['id'])
        return tag_gen
        
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error generating tags: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to generate tags. Please try again.")

# ============ Free tag generator (no account) ============
# A few runs per visitor per day (FREE_TAG_RUNS_PER_DAY, Pacific day), judged by both their
# network address and a random id the page keeps in the browser, so clearing one of them isn't
# enough to go again. After that, the page asks them to come back tomorrow or sign up. A daily cap
# across everyone protects the YouTube search quota. Counting lives in services/free_tag_runs.py.
FREE_TAG_DAILY_CAP = int(os.environ.get("FREE_TAG_DAILY_CAP", "150"))
FREE_TAG_RUNS_PER_DAY = max(1, int(os.environ.get("FREE_TAG_RUNS_PER_DAY", "3")))
# Which model writes free (no-account) tag runs. Grok, so the free page doesn't spend DeepSeek tokens.
FREE_TAG_LLM_PROVIDER = (os.environ.get("FREE_TAG_LLM_PROVIDER") or "grok").strip().lower()


class FreeTagRequest(BaseModel):
    query: str = Field(min_length=2, max_length=120)
    visitor_id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")


def _free_tag_keys(request: Request, visitor_id: str) -> list[str]:
    def _hash(value: str) -> str:
        return hashlib.sha256(f"{JWT_SECRET}:free-tags:{value}".encode()).hexdigest()
    return [f"ip:{_hash(_client_ip(request))}", f"visitor:{_hash(visitor_id)}"]


FREE_TAGS_USED_MESSAGE = (
    "You've used today's {n} free tag runs. Come back tomorrow for more, "
    "or sign up free to get 5 generations every day."
)


def _free_tags_used_error() -> HTTPException:
    return HTTPException(status_code=402, detail={
        "code": "free_tags_used",
        "message": FREE_TAGS_USED_MESSAGE.format(n=FREE_TAG_RUNS_PER_DAY),
        "runs_left": 0,
        "runs_per_day": FREE_TAG_RUNS_PER_DAY,
        "resets_at": _next_pacific_midnight_iso(),
    })


def _next_pacific_midnight_iso(now: Optional[datetime] = None) -> str:
    """When the free tag runs come back: the next midnight Pacific (the quota day)."""
    now = now or datetime.now(timezone.utc)
    try:
        pacific = ZoneInfo("America/Los_Angeles")
    except Exception:
        pacific = timezone(timedelta(hours=-8))
    local = now.astimezone(pacific)
    next_day = local.date() + timedelta(days=1)
    midnight = datetime(next_day.year, next_day.month, next_day.day, tzinfo=pacific)
    return midnight.astimezone(timezone.utc).isoformat()


@api_router.get("/promotions")
async def get_promotions():
    """The free Plus offers, for the landing, pricing and dashboard pages. No sign-in needed."""
    spots_left = 0
    try:
        spots_left = await rewards_service.launch_week_spots_left(db)
    except Exception as exc:
        logging.error(f"Launch week spots lookup failed: {exc}")
    return {
        "launch_week": {
            "enabled": bool(rewards_service.LAUNCH_WEEK_ENABLED and rewards_service.LAUNCH_WEEK_SPOTS > 0),
            "spots_total": rewards_service.LAUNCH_WEEK_SPOTS,
            "spots_left": spots_left,
            "days": rewards_service.LAUNCH_WEEK_DAYS,
        },
        "streak": {
            "enabled": bool(rewards_service.STREAK_REWARD_ENABLED),
            "goal_days": rewards_service.STREAK_GOAL_DAYS,
            "reward_hours": rewards_service.STREAK_REWARD_HOURS,
        },
    }


@api_router.get("/free-tags/status")
async def free_tag_status(request: Request, visitor_id: str = ""):
    """How many free runs this visitor has left today. `used` (no runs left) is kept for older pages."""
    visitor_id = visitor_id[:64]
    keys = _free_tag_keys(request, visitor_id) if visitor_id else _free_tag_keys(request, "")[:1]
    try:
        used_today = await free_tag_runs_service.runs_used_today(db, keys)
    except Exception as exc:
        logging.warning(f"Free tag status read failed: {exc}")
        used_today = 0
    runs_left = max(0, FREE_TAG_RUNS_PER_DAY - used_today)
    return {
        "used": runs_left == 0,
        "runs_left": runs_left,
        "runs_per_day": FREE_TAG_RUNS_PER_DAY,
        "resets_at": _next_pacific_midnight_iso(),
    }


@api_router.post("/free-tags")
async def free_tag_generate(body: FreeTagRequest, request: Request):
    await _check_rate_limit_persistent(f"free-tags:{_client_ip(request)}", 5, 3600)
    keys = _free_tag_keys(request, body.visitor_id)
    # Reserve the run before generating, so two tabs can't both take the last one.
    outcome, day = await free_tag_runs_service.try_reserve_run(
        db, keys, per_day=FREE_TAG_RUNS_PER_DAY, site_cap=FREE_TAG_DAILY_CAP
    )
    if outcome == free_tag_runs_service.USED_UP:
        raise _free_tags_used_error()
    if outcome == free_tag_runs_service.BUSY:
        raise HTTPException(status_code=429, detail={
            "code": "free_tags_busy",
            "message": "The free tag generator is busy today. Sign up for free to generate tags now.",
        })
    if outcome != free_tag_runs_service.RESERVED:
        raise HTTPException(status_code=503, detail={
            "code": "free_tags_unavailable",
            "message": "The free tag generator is unavailable right now. Try again in a minute, or sign up free.",
        })
    guest = {"id": f"guest:{keys[1][-16:]}", "_execute_inline": True, "_guest": True}
    cached = await _free_tag_cached_result(body.query)
    if cached is not None:
        query_text, tags, scored_tags = cached["query"], cached["tags"], cached["scored_tags"]
    else:
        try:
            result = await generate_tags(TagGenerationRequest(query=body.query), current_user=guest)
        except BaseException:
            # A failed (or cancelled) run doesn't count against them.
            await free_tag_runs_service.release_run(db, keys, day)
            raise
        query_text, tags, scored_tags = result.query, result.tags, result.scored_tags
        await _store_free_tag_result(body.query, query_text, tags, scored_tags)
    try:
        runs_left = max(0, FREE_TAG_RUNS_PER_DAY - await free_tag_runs_service.runs_used_today(db, keys))
    except Exception:
        runs_left = None
    return {
        "query": query_text,
        "tags": tags,
        "scored_tags": scored_tags,
        "runs_left": runs_left,
        "runs_per_day": FREE_TAG_RUNS_PER_DAY,
    }


# The free page's results are the same for everyone who types the same search (a guest has no
# history or removed tags), so one run serves the next visitors for a while: instant for them,
# and no extra Grok tokens or YouTube searches. It still counts as one of their runs.
FREE_TAG_RESULT_CACHE_SECONDS = int(os.environ.get("FREE_TAG_RESULT_CACHE_SECONDS", str(12 * 3600)))


async def _free_tag_cached_result(query: str) -> Optional[dict]:
    if FREE_TAG_RESULT_CACHE_SECONDS <= 0:
        return None
    try:
        doc = await db.free_tag_result_cache.find_one({"query_key": _normalize_query_key(query)}, {"_id": 0})
    except Exception as exc:
        logging.warning(f"Free tag cache read failed: {exc}")
        return None
    if not doc or not isinstance(doc.get("tags"), list) or not doc["tags"]:
        return None
    stored = doc.get("stored_at")
    if not isinstance(stored, datetime):
        return None
    if stored.tzinfo is None:
        stored = stored.replace(tzinfo=timezone.utc)
    if (datetime.now(timezone.utc) - stored).total_seconds() > FREE_TAG_RESULT_CACHE_SECONDS:
        return None
    return {"query": doc.get("query") or query, "tags": doc["tags"], "scored_tags": doc.get("scored_tags") or []}


async def _store_free_tag_result(query: str, query_text: str, tags: list, scored_tags: list) -> None:
    if FREE_TAG_RESULT_CACHE_SECONDS <= 0 or not tags:
        return
    try:
        await db.free_tag_result_cache.update_one(
            {"query_key": _normalize_query_key(query)},
            {"$set": {
                "query_key": _normalize_query_key(query),
                "query": query_text,
                "tags": list(tags),
                "scored_tags": list(scored_tags or []),
                "stored_at": datetime.now(timezone.utc),
            }},
            upsert=True,
        )
    except Exception as exc:
        logging.warning(f"Free tag cache write failed: {exc}")


SEO_SEARCHES_IP_LIMIT_PER_HOUR = int(os.environ.get("SEO_SEARCHES_IP_LIMIT_PER_HOUR", "60"))
# Uncached YouTube autocomplete lookups the public endpoint may make per day, for everyone.
SEO_SEARCHES_DAILY_FETCH_CAP = int(os.environ.get("SEO_SEARCHES_DAILY_FETCH_CAP", "500"))


async def _seo_searches_may_fetch() -> bool:
    try:
        await _check_rate_limit_persistent("seo-searches:upstream", SEO_SEARCHES_DAILY_FETCH_CAP, 86400)
    except HTTPException:
        return False
    return True


@api_router.get("/seo/searches")
async def seo_searches(request: Request, response: Response, q: str = ""):
    """Public: what YouTube suggests for a phrase (e.g. "drake type beat"), for the SEO tag pages.

    Served from the shared autocomplete cache (refreshed weekly). Upstream failures return an
    empty list, never an error, so the page just hides the section.
    """
    phrase = tag_autocomplete_service.normalize_search_phrase(q)
    if phrase is None:
        raise HTTPException(status_code=400, detail="Use 2-60 letters, numbers, spaces or & ' . -")
    await _check_rate_limit_persistent(f"seo-searches:{_client_ip(request)}", SEO_SEARCHES_IP_LIMIT_PER_HOUR, 3600)
    try:
        result = await tag_autocomplete_service.cached_suggestions(db, phrase, may_fetch=_seo_searches_may_fetch)
    except Exception as exc:
        logging.warning(f"SEO searches lookup failed for {phrase!r}: {exc}")
        result = {"query": phrase, "suggestions": [], "updated_at": None}
    if result.get("suggestions"):
        response.headers["Cache-Control"] = "public, max-age=3600"
    return {"query": result["query"], "suggestions": result["suggestions"], "updated_at": result.get("updated_at")}


@api_router.get("/seo/trending")
async def seo_trending(request: Request, response: Response):
    """Public: type beat artists rising this week, from the autocomplete demand the tag engine
    collects (see services/seo_trending.py). Served from a stored snapshot that a background
    refresh rebuilds every TRENDING_REFRESH_SECONDS (default 12h); a request never calls YouTube."""
    await _check_rate_limit_persistent(f"seo-trending:{_client_ip(request)}", SEO_SEARCHES_IP_LIMIT_PER_HOUR, 3600)
    try:
        payload = await seo_trending_service.current_payload(db)
    except Exception as exc:
        logging.warning(f"SEO trending lookup failed: {exc}")
        payload = seo_trending_service.empty_payload()
    response.headers["Cache-Control"] = "public, max-age=1800" if payload.get("artists") else "no-store"
    return payload


@api_router.get("/tags/history", response_model=List[TagGenerationResponse])
async def get_tag_history(current_user: dict = Depends(get_current_user)):
    tag_docs = await db.tag_generations.find(
        {"user_id": current_user['id']},
        {"_id": 0}
    ).sort("created_at", -1).limit(100).to_list(100)
    
    for doc in tag_docs:
        if isinstance(doc['created_at'], str):
            doc['created_at'] = datetime.fromisoformat(doc['created_at'])

    return [TagGenerationResponse(**_sanitize_tag_generation_doc(doc, current_user)) for doc in tag_docs]


@api_router.get("/tags/debug/{tag_id}", response_model=TagDebugResponse)
async def get_tag_debug(tag_id: str, current_user: dict = Depends(get_current_user)):
    if not _can_view_tag_debug(current_user):
        raise HTTPException(status_code=403, detail="Tag debug is only available to admin users.")
    doc = await db.tag_generations.find_one(
        {"id": tag_id, "user_id": current_user["id"]},
        {"_id": 0, "id": 1, "query": 1, "debug": 1},
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Tag generation not found.")
    if not isinstance(doc.get("debug"), dict):
        raise HTTPException(status_code=404, detail="No debug data available for this generation.")

    return TagDebugResponse(
        id=doc["id"],
        query=doc.get("query", ""),
        debug=doc["debug"],
    )

@api_router.post("/tags/history", response_model=TagGenerationResponse)
async def save_tag_history(request: TagHistorySaveRequest, current_user: dict = Depends(get_current_user)):
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Query is required")
    if not request.tags:
        raise HTTPException(status_code=400, detail="Tags are required")

    seen = set()
    unique_tags = []
    for tag in request.tags:
        tag_clean = tag.strip()
        if not tag_clean:
            continue
        tag_key = tag_clean.lower()
        if tag_key in seen:
            continue
        seen.add(tag_key)
        unique_tags.append(tag_clean)

    if len(unique_tags) > 120:
        raise HTTPException(status_code=400, detail="Tag limit exceeded (max 120)")

    scored_tags = await _rescore_tags(tags=unique_tags, query=request.query.strip())

    tag_gen = TagGenerationResponse(
        user_id=current_user['id'],
        query=request.query.strip(),
        tags=unique_tags,
        scored_tags=scored_tags,
        excluded_tags=[],
        feedback_summary={"accepted_count": len(unique_tags), "removed_count": 0, "added_count": 0, "edited_count": 0},
    )

    tag_doc = tag_gen.model_dump()
    tag_doc["query_key"] = _normalize_query_key(request.query)
    tag_doc['created_at'] = tag_doc['created_at'].isoformat()
    await db.tag_generations.insert_one(tag_doc)
    return TagGenerationResponse(**_sanitize_tag_generation_doc(tag_gen.model_dump(), current_user))


@api_router.patch("/tags/history/{tag_id}", response_model=TagGenerationResponse)
async def update_tag_history(tag_id: str, request: TagHistoryUpdateRequest, current_user: dict = Depends(get_current_user)):
    if not request.tags:
        raise HTTPException(status_code=400, detail="Tags are required")

    existing = await db.tag_generations.find_one({"id": tag_id, "user_id": current_user["id"]}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Tag generation not found")

    unique_tags = _normalize_tag_list(request.tags, limit=120)
    if not unique_tags:
        raise HTTPException(status_code=400, detail="Tags are required")
    used_chars = tag_metrics_service.youtube_tags_char_count(unique_tags)
    if used_chars > tag_metrics_service.YOUTUBE_TAGS_CHAR_LIMIT:
        raise HTTPException(
            status_code=400,
            detail=f"These tags use {used_chars} of YouTube's {tag_metrics_service.YOUTUBE_TAGS_CHAR_LIMIT} characters. Remove some and save again.",
        )

    excluded_existing = _normalize_excluded_tags(existing.get("excluded_tags"), limit=120)
    excluded_added = _normalize_excluded_tags(request.excluded_tags, limit=120)
    excluded_all = _append_unique_tags(excluded_existing, excluded_added, max_tags=120)

    existing_tag_keys = {_tag_exact_key(tag) for tag in existing.get("tags", []) if _tag_exact_key(tag)}
    new_tag_keys = {_tag_exact_key(tag) for tag in unique_tags if _tag_exact_key(tag)}
    removed_from_existing = [
        tag for tag in (existing.get("tags") or [])
        if _tag_exact_key(tag) and _tag_exact_key(tag) not in new_tag_keys
    ]
    added_tags = _normalize_tag_list(request.added_tags, limit=120)
    added_tag_keys = {_tag_exact_key(tag) for tag in added_tags if _tag_exact_key(tag)}
    added_from_existing = [
        tag for tag in unique_tags
        if _tag_exact_key(tag) and _tag_exact_key(tag) not in existing_tag_keys
    ]
    edited_count = max(0, len(added_from_existing) - len(added_tag_keys))
    excluded_all = _append_unique_tags(excluded_all, removed_from_existing, max_tags=120)

    feedback_summary = existing.get("feedback_summary") if isinstance(existing.get("feedback_summary"), dict) else {}
    next_feedback_summary = {
        "accepted_count": int(feedback_summary.get("accepted_count") or 0) + len(unique_tags),
        "removed_count": int(feedback_summary.get("removed_count") or 0) + len(removed_from_existing),
        "added_count": int(feedback_summary.get("added_count") or 0) + len(added_from_existing),
        "edited_count": int(feedback_summary.get("edited_count") or 0) + edited_count,
    }

    try:
        prior_generations = await db.tag_generations.find(
            {"user_id": current_user["id"], "query_key": existing.get("query_key") or _normalize_query_key(existing.get("query", ""))},
            {"_id": 0, "tags": 1, "excluded_tags": 1},
        ).to_list(50)
    except (AttributeError, TypeError):
        prior_generations = []
    kept_tag_counts, removed_tag_counts = _build_tag_feedback_maps(prior_generations)
    scored_tags = await _rescore_tags(
        tags=unique_tags,
        query=existing.get("query", ""),
        existing_scored=existing.get("scored_tags"),
        kept_counts=kept_tag_counts,
        removed_counts=removed_tag_counts,
    )

    await db.tag_generations.update_one(
        {"id": tag_id, "user_id": current_user["id"]},
        {
            "$set": {
                "tags": unique_tags,
                "scored_tags": scored_tags,
                "excluded_tags": excluded_all,
                "feedback_summary": next_feedback_summary,
            }
        },
    )

    updated = await db.tag_generations.find_one({"id": tag_id, "user_id": current_user["id"]}, {"_id": 0})
    if updated and isinstance(updated.get("created_at"), str):
        updated["created_at"] = datetime.fromisoformat(updated["created_at"])
    return TagGenerationResponse(**_sanitize_tag_generation_doc(updated, current_user))


@api_router.post("/tags/history/{tag_id}/quality", response_model=TagGenerationResponse)
async def rate_tag_quality(tag_id: str, request: TagQualityRequest, current_user: dict = Depends(get_current_user)):
    """Every signed-in user can mark a tag run Good / Fair / Bad. Admins read the mix on /admin/growth."""
    _enforce_action_rate_limit(
        f"tag_quality:{current_user['id']}",
        limit=30,
        window_seconds=600,
        detail_message="Thanks — that's enough ratings for now. Try again in a bit.",
    )
    existing = await db.tag_generations.find_one(
        {"id": tag_id, "user_id": current_user["id"]},
        {"_id": 0, "id": 1, "query": 1},
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Tag generation not found")
    rated_at = _safe_iso_now()
    await db.tag_generations.update_one(
        {"id": tag_id, "user_id": current_user["id"]},
        {
            "$set": {
                "quality_rating": request.rating,
                "quality_rated_at": rated_at,
                "quality_user_id": current_user["id"],
            }
        },
    )
    # Mirror Fair/Bad into the admin inbox so Ops can skim quality without leaving Inbox.
    if request.rating in ("fair", "bad"):
        feedback_id = f"tag-quality:{tag_id}"
        kind = "bug" if request.rating == "bad" else "idea"
        query = str(existing.get("query") or "").strip()
        doc = {
            "id": feedback_id,
            "user_id": current_user["id"],
            "username": current_user.get("username"),
            "kind": kind,
            "source": "tag_quality",
            "rating": request.rating,
            "tag_id": tag_id,
            "message": f"Tag run rated {request.rating.upper()}" + (f"\nQuery: {query}" if query else ""),
            "screen": "Tag generator",
            "platform": "web",
            "status": "new",
            "created_at": rated_at,
        }
        await db.feedback.update_one({"_id": feedback_id}, {"$setOnInsert": doc}, upsert=True)

    updated = await db.tag_generations.find_one({"id": tag_id, "user_id": current_user["id"]}, {"_id": 0})
    if updated and isinstance(updated.get("created_at"), str):
        updated["created_at"] = datetime.fromisoformat(updated["created_at"])
    return TagGenerationResponse(**_sanitize_tag_generation_doc(updated, current_user))


async def _title_run_context(tag_id: str, user_id: str) -> tuple[str, list[dict[str, Any]]]:
    """The artist and scored tags of one of the user's tag runs, for title ideas and checks."""
    run = await db.tag_generations.find_one(
        {"id": tag_id, "user_id": user_id}, {"_id": 0, "query": 1, "tags": 1, "scored_tags": 1}
    )
    if not run:
        raise HTTPException(status_code=404, detail="Tag generation not found")
    scored = run.get("scored_tags") or [{"tag": tag, "score": 0} for tag in run.get("tags") or []]
    return _normalize_artist_query(run.get("query", "")), scored


@api_router.get("/tags/history/{tag_id}/titles")
async def suggest_titles_for_run(
    tag_id: str,
    beat_name: str = "",
    title: str = "",
    current_user: dict = Depends(get_current_user),
):
    """Video title ideas from this run's best keywords (no AI credit, no YouTube quota).
    With `title`, also returns the checks for that title."""
    artist, scored = await _title_run_context(tag_id, current_user["id"])
    titles = tag_titles_service.suggest_titles(artist=artist, scored_tags=scored, beat_name=beat_name[:60])
    response: dict[str, Any] = {"titles": titles}
    if title.strip():
        result = tag_titles_service.score_title(
            title[:200],
            artist=artist,
            top_keyword=tag_titles_service.top_sound_keyword(artist=artist, scored_tags=scored),
        )
        response["score"] = result["score"]
        response["checks"] = result["checks"]
    return response


class TitleScoreRequest(BaseModel):
    title: str = Field(..., max_length=300)
    tag_id: Optional[str] = None


@api_router.post("/titles/score")
async def score_video_title(request: TitleScoreRequest, current_user: dict = Depends(get_current_user)):
    """Score a title and list what to fix. A pure check: no credit, no YouTube quota.
    With `tag_id`, the checks use that run's artist and top sound keyword."""
    _enforce_action_rate_limit(
        f"title_score:{current_user['id']}",
        limit=120,
        window_seconds=60,
        detail_message="Too many title checks. Try again in a minute.",
    )
    artist, top_keyword = "", ""
    if request.tag_id:
        artist, scored = await _title_run_context(request.tag_id, current_user["id"])
        top_keyword = tag_titles_service.top_sound_keyword(artist=artist, scored_tags=scored)
    result = tag_titles_service.score_title(request.title, artist=artist, top_keyword=top_keyword)
    return {"score": result["score"], "checks": result["checks"]}


@api_router.delete("/tags/history/{tag_id}")
async def delete_tag_history(tag_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.tag_generations.delete_one({"id": tag_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Tag generation not found")
    return {"message": "Tag generation deleted successfully"}


TAG_TEMPLATE_NOT_FOUND = "That tag template doesn't exist."


@api_router.get("/tags/templates")
async def get_tag_templates(current_user: dict = Depends(get_current_user)):
    """Ready-made tag sets (one per artist and style from the tag set pages) for Upload Studio."""
    year = tag_mix_service.current_year()
    return {"year": year, "templates": tag_mix_service.tag_templates(year)}


@api_router.post("/tags/templates/{slug}", response_model=TagGenerationResponse)
async def use_tag_template(slug: str, current_user: dict = Depends(get_current_user)):
    """Copy a template into the user's tag runs so an upload can use it like any other run.

    Costs no tag run. Picking the same template again returns the copy already saved, as long
    as its tags are unchanged; an edited copy stays the user's and a fresh copy is made.
    """
    template = tag_mix_service.tag_template(slug)
    if not template:
        raise HTTPException(status_code=404, detail=TAG_TEMPLATE_NOT_FOUND)
    tags = template["tags"]
    existing = await db.tag_generations.find(
        {"user_id": current_user["id"], "template_slug": template["slug"]},
        {"_id": 0},
    ).sort("created_at", -1).limit(10).to_list(10)
    for doc in existing:
        if list(doc.get("tags") or []) == tags:
            if isinstance(doc.get("created_at"), str):
                doc["created_at"] = datetime.fromisoformat(doc["created_at"])
            return TagGenerationResponse(**_sanitize_tag_generation_doc(doc, current_user))

    _enforce_action_rate_limit(
        f"tag_template:{current_user['id']}",
        limit=30,
        window_seconds=900,
        detail_message="Too many templates picked at once. Please wait a few minutes and try again.",
    )
    query = f"{template['name'].lower()} type beat"
    scored_tags = await _rescore_tags(tags=tags, query=query)
    tag_gen = TagGenerationResponse(
        user_id=current_user["id"],
        query=query,
        tags=tags,
        scored_tags=scored_tags,
        excluded_tags=[],
        feedback_summary={"accepted_count": len(tags), "removed_count": 0, "added_count": 0, "edited_count": 0},
        template_slug=template["slug"],
    )
    tag_doc = tag_gen.model_dump()
    tag_doc["query_key"] = _normalize_query_key(query)
    tag_doc["created_at"] = tag_doc["created_at"].isoformat()
    await db.tag_generations.insert_one(tag_doc)
    return TagGenerationResponse(**_sanitize_tag_generation_doc(tag_gen.model_dump(), current_user))


@api_router.post("/tags/join-ai")
async def join_tags_ai(request: TagJoinRequest, current_user: dict = Depends(get_current_user)):
    if not request.queries or len(request.queries) < 2:
        raise HTTPException(status_code=400, detail="At least two tag queries are required.")
    if len(request.queries) > 3:
        raise HTTPException(status_code=400, detail="You can join up to 3 tag generations at once.")
    if not request.candidate_tags:
        raise HTTPException(status_code=400, detail="Candidate tags are required.")
    await _ensure_pro_user(current_user, "Tag join")

    if not current_user.get("_execute_inline"):
        await _guard_heavy_feature(current_user=current_user, feature_key="tag_join", job_type="tag_join")
        _enforce_action_rate_limit(
            f"tag_join:{current_user['id']}",
            limit=8,
            window_seconds=600,
            detail_message="Too many tag join requests. Please wait a few minutes.",
        )
        payload = {
            "queries": request.queries,
            "candidate_tags": request.candidate_tags,
            "max_tags": request.max_tags,
            "llm_provider": request.llm_provider,
            "enrich_from_sources": request.enrich_from_sources,
        }
        cache_key = _build_ai_cache_key(namespace="tag_join_job", user_id=current_user["id"], payload=payload)
        active_job = await _find_active_background_job(current_user=current_user, job_type="tag_join", cache_key=cache_key)
        if active_job:
            return {"success": True, "queued": True, "message": "Tag join already in progress.", "job": _sanitize_upload_job_doc(active_job)}
        payload["cache_key"] = cache_key
        job_doc = await _queue_paid_job(
            current_user=current_user,
            job_type="tag_join",
            payload=payload,
            feature_name="generations",
            message="Queued tag join.",
        )
        return {"success": True, "queued": True, "message": "Tag join queued.", "job": _sanitize_upload_job_doc(job_doc)}

    if not current_user.get("_execute_inline"):
        await ensure_has_credit(current_user['id'], "generations")

    max_tags = max(10, min(120, request.max_tags or 120))
    llm_provider = request.llm_provider.lower() if request.llm_provider else None
    if llm_provider not in (None, *TAG_LLM_PROVIDERS):
        raise HTTPException(status_code=400, detail="Invalid llm_provider. Use 'openai', 'grok' or 'deepseek'.")
    llm_provider, llm_fallback_provider = _resolve_tag_llm_providers(llm_provider)

    query_keys = [_normalize_query_key(query) for query in request.queries]
    prior_generations = await db.tag_generations.find(
        {"user_id": current_user["id"], "query_key": {"$in": query_keys}},
        {"_id": 0, "excluded_tags": 1},
    ).to_list(150)
    excluded_tag_keys = {
        _tag_exact_key(tag)
        for doc in prior_generations
        for tag in (doc.get("excluded_tags") or [])
        if _tag_exact_key(tag)
    }

    query_summary = " x ".join([_clean_tag_text(_normalize_artist_query(query)) or query for query in request.queries])
    candidate_tags = [t.strip() for t in request.candidate_tags if t and t.strip()]
    user_candidates = _append_unique_tags([], candidate_tags, max_tags=max_tags)
    source_candidates: list[str] = []
    source_map: dict[str, str] = {}
    source_debug: dict[str, str] = {}
    if request.enrich_from_sources:
        source_candidates, source_map, source_debug = await _collect_join_source_candidates(request.queries)

    candidate_pool = _append_unique_tags([], source_candidates + user_candidates, max_tags=120)
    candidate_source_map: dict[str, str] = {}
    for tag in source_candidates:
        key = _tag_exact_key(tag)
        if key and key not in candidate_source_map:
            candidate_source_map[key] = source_map.get(key, "source")
    for tag in user_candidates:
        key = _tag_exact_key(tag)
        if key and key not in candidate_source_map:
            candidate_source_map[key] = "user_candidate"

    seed_tokens: set[str] = set()
    for tag in source_candidates:
        for token in _tag_exact_key(tag).split():
            if token in _TAG_NOISE_WORDS or len(token) <= 2:
                continue
            seed_tokens.add(token)

    target_output = min(max_tags, 75)
    prompt = f"""You are building a certified YouTube growth tag set for producers.
We are combining multiple artist lanes into ONE high-intent tag algorithm.

Artists / lanes:
{chr(10).join(f"- {query}" for query in request.queries)}

Mission:
- Maximize discoverability for a crossover "{query_summary} type beat".
- Prefer tags people actually search on YouTube.
- Use song/project/era/title references from the source candidates when they are strong.

Rules:
1) Return about {target_output} tags, never more than {max_tags}.
2) Prioritize the strongest source-derived tags first: YouTube type-beat titles, song/title seeds, crossover artist tags, then user candidates.
3) Include at least 12 source-derived tags if enough quality source candidates exist.
4) Avoid weak filler like "vibe", "music", "instrumental music", "type beat instrumental", "hard beat", "fire beat".
5) Avoid near-duplicates and wording swaps with the same search meaning.
6) Keep the final set balanced:
   - core artist intent
   - crossover artist intent
   - song / project / era influence
   - subgenre / mood / tempo
   - a few strong long-tail searches
7) You may synthesize better tags beyond the provided candidates, but only when they are clearly stronger and highly relevant.
8) Return STRICT JSON only:
{{"tags":["tag1","tag2","tag3"]}}

Candidate pool:
{", ".join(candidate_pool[:120])}
"""

    response = await llm_chat(
        system_message="You are an elite YouTube SEO system for producers. Build a high-intent final tag list only. Return strict JSON.",
        user_message=prompt,
        provider=llm_provider,
        fallback_provider=llm_fallback_provider,
    )

    try:
        ai_tags = _parse_llm_json_tags(response)

        final_tags: list[str] = []
        final_exact_keys: set[str] = set()
        seen_exact: set[str] = set()
        seen_semantic: set[str] = set()

        def try_push_tag(raw_tag: str) -> None:
            if len(final_tags) >= max_tags:
                return
            clean = _clean_tag_text(raw_tag)
            if not clean or _is_low_intent_tag(clean):
                return
            exact_key = _tag_exact_key(clean)
            semantic_key = _tag_semantic_key(clean)
            if not exact_key or exact_key in excluded_tag_keys:
                return
            if semantic_key and semantic_key in seen_semantic:
                return
            if _is_generic_artist_modifier_tag(clean, query_summary, seed_tokens):
                return
            seen_exact.add(exact_key)
            final_exact_keys.add(exact_key)
            if semantic_key:
                seen_semantic.add(semantic_key)
            final_tags.append(clean)

        for tag in ai_tags:
            try_push_tag(tag)

        source_hits = 0
        for tag in source_candidates:
            exact_key = _tag_exact_key(tag)
            if exact_key in final_exact_keys:
                if exact_key and candidate_source_map.get(exact_key, "").startswith(("youtube", "spotify", "soundcloud", "top_songs")):
                    source_hits += 1
                continue
            if source_hits >= 18 and len(final_tags) >= target_output:
                break
            before_count = len(final_tags)
            try_push_tag(tag)
            if len(final_tags) > before_count and candidate_source_map.get(exact_key, "").startswith(("youtube", "spotify", "soundcloud", "top_songs")):
                source_hits += 1

        for tag in user_candidates:
            if len(final_tags) >= max(50, min(target_output, max_tags)):
                break
            try_push_tag(tag)

        for tag in candidate_pool:
            if len(final_tags) >= max(50, min(target_output, max_tags)):
                break
            try_push_tag(tag)

        if not final_tags:
            raise ValueError("No tags returned from AI")

        await consume_credit(current_user['id'])
        return TagJoinResponse(tags=tag_metrics_service.fit_tags_to_char_limit(final_tags))
    except Exception as e:
        logging.error(
            f"Failed to parse AI joined tags: {str(e)} | "
            f"queries={request.queries} | source_debug={source_debug}"
        )
        raise HTTPException(status_code=500, detail="Failed to join tags with AI.")


# ============ Description Routes ============
@api_router.post("/descriptions", response_model=Description)
async def create_description(desc_data: DescriptionCreate, current_user: dict = Depends(get_current_user)):
    description = Description(
        user_id=current_user['id'],
        title=desc_data.title,
        content=desc_data.content,
        is_ai_generated=desc_data.is_ai_generated,
        source=desc_data.source or ("ai" if desc_data.is_ai_generated else "template"),
        run_id=desc_data.run_id,
    )
    
    desc_doc = description.model_dump()
    desc_doc['created_at'] = desc_doc['created_at'].isoformat()
    desc_doc['updated_at'] = desc_doc['updated_at'].isoformat()
    
    await db.descriptions.insert_one(desc_doc)
    
    return description

STORE_LINK_KEYS = ("beatstars", "traktrain", "airbit", "store", "website", "linktree")


def _display_artist(query: str) -> str:
    """'ken carson (dark) type beat' -> 'Ken Carson': the artist as people write it in a description."""
    text = re.sub(r"\([^)]*\)", " ", str(query or ""))
    text = re.sub(r"\b(type beat|type|beat|style|instrumental)\b", " ", text, flags=re.I)
    text = " ".join(text.split())
    return text.title() if text == text.lower() else text


@api_router.post("/descriptions/generate")
async def generate_description(request: DescriptionGenerateRequest, current_user: dict = Depends(get_current_user)):
    """Build a description from a tag run. Deterministic: no credit, no AI, no YouTube quota. Not saved."""
    _enforce_action_rate_limit(
        f"description_generate:{current_user['id']}",
        limit=60,
        window_seconds=60,
        detail_message="Too many description builds. Try again in a minute.",
    )
    run = await db.tag_generations.find_one(
        {"id": request.tag_id, "user_id": current_user["id"]}, {"_id": 0, "query": 1, "tags": 1, "scored_tags": 1}
    )
    if not run:
        raise HTTPException(status_code=404, detail="Tag run not found.")
    artist = _normalize_artist_query(run.get("query", ""))
    scored = run.get("scored_tags") or []
    top_keyword = tag_titles_service.top_sound_keyword(artist=artist, scored_tags=scored)

    template_text = ""
    if request.template_id:
        template = await db.descriptions.find_one(
            {"id": request.template_id, "user_id": current_user["id"]}, {"_id": 0, "content": 1}
        )
        if not template:
            raise HTTPException(status_code=404, detail="Description template not found.")
        template_text = str(template.get("content") or "")

    buy_link = str(request.buy_link or "").strip()
    if not buy_link:
        profile = await db.producer_profiles.find_one({"user_id": current_user["id"]}, {"_id": 0, "social_links": 1, "store_url": 1}) or {}
        links = profile.get("social_links") or {}
        buy_link = str(profile.get("store_url") or next((links.get(k) for k in STORE_LINK_KEYS if links.get(k)), "") or "").strip()
    if buy_link and not re.match(r"^https?://", buy_link, re.I):
        buy_link = ""

    return description_builder_service.build_description(
        artist=_display_artist(run.get("query", "")),
        beat_name=request.beat_name,
        tags=run.get("tags") or [],
        top_keyword=top_keyword,
        buy_link=buy_link,
        bpm=request.bpm,
        key=request.key or "",
        chapters=[chapter.model_dump() for chapter in request.chapters],
        include_chapters=request.include_chapters,
        template_text=template_text,
    )


@api_router.get("/descriptions", response_model=List[Description])
async def get_descriptions(current_user: dict = Depends(get_current_user)):
    desc_docs = await db.descriptions.find(
        {"user_id": current_user['id']},
        {"_id": 0}
    ).sort("created_at", -1).to_list(1000)
    
    for doc in desc_docs:
        if isinstance(doc['created_at'], str):
            doc['created_at'] = datetime.fromisoformat(doc['created_at'])
        if isinstance(doc['updated_at'], str):
            doc['updated_at'] = datetime.fromisoformat(doc['updated_at'])
    
    return [Description(**doc) for doc in desc_docs]

@api_router.put("/descriptions/{description_id}", response_model=Description)
async def update_description(
    description_id: str,
    desc_data: DescriptionUpdate,
    current_user: dict = Depends(get_current_user)
):
    # Find description
    desc_doc = await db.descriptions.find_one({
        "id": description_id,
        "user_id": current_user['id']
    })
    
    if not desc_doc:
        raise HTTPException(status_code=404, detail="Description not found")
    
    # Update fields
    update_data = {}
    if desc_data.title is not None:
        update_data['title'] = desc_data.title
    if desc_data.content is not None:
        update_data['content'] = desc_data.content
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.descriptions.update_one(
        {"id": description_id},
        {"$set": update_data}
    )
    
    # Get updated description
    updated_doc = await db.descriptions.find_one({"id": description_id}, {"_id": 0})
    
    if isinstance(updated_doc['created_at'], str):
        updated_doc['created_at'] = datetime.fromisoformat(updated_doc['created_at'])
    if isinstance(updated_doc['updated_at'], str):
        updated_doc['updated_at'] = datetime.fromisoformat(updated_doc['updated_at'])
    
    return Description(**updated_doc)

@api_router.delete("/descriptions/{description_id}")
async def delete_description(description_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.descriptions.delete_one({
        "id": description_id,
        "user_id": current_user['id']
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Description not found")
    
    return {"message": "Description deleted successfully"}

# ============ File Upload Routes ============
@api_router.post("/upload/audio")
async def upload_audio(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """Upload audio file (MP3, WAV, etc.)"""
    _enforce_upload_rate_limit(current_user["id"])
    try:
        if not file or not file.filename:
            raise HTTPException(status_code=400, detail="No audio file provided.")

        # Validate file type - audio only
        allowed_extensions = ['.mp3', '.wav', '.m4a', '.flac', '.ogg']
        file_ext = Path(file.filename).suffix.lower()
        _assert_content_type_matches(file, expected_prefixes=("audio/",))
        sample = await file.read(8192)
        await file.seek(0)
        detected_ext = _sniff_audio_format(sample)
        if not detected_ext:
            raise HTTPException(status_code=400, detail="Uploaded audio contents are invalid or unsupported.")
        _assert_extension_matches_signature(
            file_ext=file_ext,
            detected_ext=detected_ext,
            allowed_extensions=allowed_extensions,
            detail_message="Invalid audio file format. Use MP3, WAV, M4A, FLAC, or OGG",
        )
        
        file_id = str(uuid.uuid4())
        storage_meta = await media_storage.save_upload_file(
            upload_file=file,
            file_id=file_id,
            file_ext=file_ext,
            max_bytes=MAX_AUDIO_UPLOAD_BYTES,
        )
        
        # Save metadata to database
        upload_doc = {
            "id": file_id,
            "user_id": current_user['id'],
            "original_filename": file.filename,
            "stored_filename": storage_meta["stored_filename"],
            "file_type": "audio",
            "file_path": storage_meta["file_path"],
            "storage_backend": storage_meta["storage_backend"],
            "storage_key": storage_meta["storage_key"],
            "file_size": storage_meta["file_size"],
            "uploaded_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.uploads.insert_one(upload_doc)
        
        return {"file_id": file_id, "filename": file.filename}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Audio upload error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to upload audio. Please try again.")

@api_router.post("/upload/image")
async def upload_image(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """Upload image or short visual file (JPG, PNG, WEBP, GIF, WEBM, MP4, MOV)."""
    _enforce_upload_rate_limit(current_user["id"])
    try:
        if not file or not file.filename:
            raise HTTPException(status_code=400, detail="No image file provided.")

        # Validate file type
        allowed_extensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.webm', '.mp4', '.mov', '.m4v']
        video_visual_extensions = {'.webm', '.mp4', '.mov', '.m4v'}
        file_ext = Path(file.filename).suffix.lower()
        _assert_content_type_matches(file, expected_prefixes=("image/", "video/"))

        effective_max = MAX_VIDEO_VISUAL_BYTES if file_ext in video_visual_extensions else MAX_IMAGE_UPLOAD_BYTES
        image_bytes = await file.read(effective_max + 1)
        if not image_bytes:
            raise HTTPException(status_code=400, detail="Empty image file.")
        if len(image_bytes) > effective_max:
            size_label = "200MB" if file_ext in video_visual_extensions else f"{MAX_IMAGE_UPLOAD_BYTES // (1024 * 1024)}MB"
            raise HTTPException(status_code=400, detail=f"File is too large. Max size is {size_label}.")
        detected_ext = _sniff_visual_format(image_bytes[:8192])
        if not detected_ext:
            raise HTTPException(status_code=400, detail="Uploaded visual contents are invalid or unsupported.")
        _assert_extension_matches_signature(
            file_ext=file_ext,
            detected_ext=detected_ext,
            allowed_extensions=allowed_extensions,
            detail_message="Invalid visual format. Allowed: JPG, PNG, WEBP, GIF, WEBM, MP4, MOV",
        )

        stored = _store_uploaded_image_bytes(
            current_user_id=current_user["id"],
            image_bytes=image_bytes,
            file_ext=file_ext,
            detected_ext=detected_ext,
            content_type=str(file.content_type or "").strip().lower() or None,
            original_filename=file.filename,
        )
        upload_doc = stored["upload_doc"]
        await db.uploads.insert_one(upload_doc)

        return {
            "file_id": stored["file_id"],
            "filename": stored["filename"],
            "media_kind": upload_doc.get("media_kind"),
            "content_type": upload_doc.get("content_type"),
            "storage_key": upload_doc.get("storage_key"),
        }
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Image upload error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to upload image. Please try again.")


@api_router.get("/uploads/my-files")
async def get_my_uploads(current_user: dict = Depends(get_current_user)):
    """Get user's uploaded files"""
    uploads = await db.uploads.find(
        {"user_id": current_user['id']},
        {"_id": 0}
    ).sort("uploaded_at", -1).to_list(100)
    
    return uploads


# ============ YouTube Helper Functions ============
async def refresh_youtube_token(user_id: str) -> Credentials:
    """Refresh YouTube access token if expired"""
    connection = await db.youtube_connections.find_one({"user_id": user_id})
    if not connection:
        raise HTTPException(status_code=400, detail="YouTube account not connected")
    
    # Parse token expiry - handle both string and datetime formats
    token_expiry = None
    if connection.get('token_expiry'):
        if isinstance(connection['token_expiry'], str):
            token_expiry_str = connection['token_expiry'].replace('Z', '+00:00')
            try:
                token_expiry = datetime.fromisoformat(token_expiry_str)
            except:
                # If parsing fails, set to None (will refresh token)
                token_expiry = None
        elif isinstance(connection['token_expiry'], datetime):
            token_expiry = connection['token_expiry']
        
        # Ensure timezone-aware (convert naive to UTC)
        if token_expiry and token_expiry.tzinfo is None:
            token_expiry = token_expiry.replace(tzinfo=timezone.utc)
    
    # Create credentials WITHOUT expiry to avoid comparison issues
    # We'll manually check expiry ourselves
    credentials = _build_google_credentials_from_connection(connection)
    
    # Manually check if we should refresh (token older than 50 minutes)
    should_refresh = False
    if token_expiry:
        now_utc = datetime.now(timezone.utc)
        time_until_expiry = token_expiry - now_utc
        # Refresh if less than 10 minutes remaining
        should_refresh = time_until_expiry.total_seconds() < 600
    else:
        # No expiry info, assume we should refresh
        should_refresh = True
    
    if should_refresh:
        logging.info(f"Refreshing YouTube token for user {user_id}")
        
        # Refresh the token (a blocking HTTP call to Google; keep it off the event loop)
        await asyncio.to_thread(credentials.refresh, GoogleRequest())
        
        # Update database with new token
        await db.youtube_connections.update_one(
            {"user_id": user_id},
            {
                "$set": {
                    "access_token": None,
                    "access_token_encrypted": _encrypt_secret_value(credentials.token),
                    "token_expiry": credentials.expiry.isoformat() if credentials.expiry else None,
                    "last_refreshed": datetime.now(timezone.utc).isoformat()
                }
            }
        )
        logging.info(f"Token refreshed successfully for user {user_id}")
    
    return credentials


# ============ Beat Analyzer Route ============
@api_router.post("/beat/analyze")
async def analyze_beat(request: BeatAnalysisRequest, current_user: dict = Depends(get_current_user)):
    """Create a background job for beat analysis."""
    try:
        await _ensure_pro_user(current_user, "Beat analysis")
        await _guard_heavy_feature(current_user=current_user, feature_key="beat_analysis", job_type="beat_analysis")
        _enforce_action_rate_limit(
            f"beat_analysis:{current_user['id']}",
            limit=8,
            window_seconds=600,
            detail_message="Too many beat analysis requests. Please wait a few minutes.",
        )
        job_doc = await _queue_paid_job(
            current_user=current_user,
            job_type="beat_analysis",
            payload=request.model_dump(),
            message="Queued beat analysis job.",
            feature_name="beat analyses",
        )
        return {"success": True, "queued": True, "message": "Beat analysis queued.", "job": _sanitize_upload_job_doc(job_doc)}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Beat analysis queueing error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to queue beat analysis. Please try again.")


# ============ Producer Spotlight Routes ============
SPOTLIGHT_PROFILE_PROJECTION = {
    "_id": 0,
    "user_id": 1,
    "username": 1,
    "avatar_url": 1,
    "bio": 1,
    "top_beat_url": 1,
    "top_beat": 1,
    "social_links": 1,
    "tags": 1,
    "verification_status": 1,
    "likes": 1,
    "views": 1,
    "app_likes": 1,
    "followers": 1,
    "banner_url": 1,
    "featured": 1,
    "created_at": 1,
    "updated_at": 1,
}
SPOTLIGHT_ALL_PRODUCERS_LIMIT = 120
DEFAULT_SPOTLIGHT_AVATAR_URL = (
    "data:image/svg+xml;utf8,%0A%20%20%20%20%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20240%20240%22%20fill%3D%22none%22%3E%0A%20%20%20%20%20%20%3Cdefs%3E%0A%20%20%20%20%20%20%20%20%3CradialGradient%20id%3D%22bgGlow%22%20cx%3D%2250%25%22%20cy%3D%2246%25%22%20r%3D%2254%25%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232d7dff%22%20stop-opacity%3D%220.95%22%20/%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%2272%25%22%20stop-color%3D%22%232d7dff%22%20stop-opacity%3D%220.12%22%20/%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%232d7dff%22%20stop-opacity%3D%220%22%20/%3E%0A%20%20%20%20%20%20%20%20%3C/radialGradient%3E%0A%20%20%20%20%20%20%20%20%3ClinearGradient%20id%3D%22headFill%22%20x1%3D%2250%25%22%20y1%3D%2214%25%22%20x2%3D%2250%25%22%20y2%3D%22100%25%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23c5ebff%22%20/%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%2258%25%22%20stop-color%3D%22%234fa7ff%22%20/%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%237cecff%22%20/%3E%0A%20%20%20%20%20%20%20%20%3C/linearGradient%3E%0A%20%20%20%20%20%20%20%20%3ClinearGradient%20id%3D%22bodyFill%22%20x1%3D%2250%25%22%20y1%3D%2210%25%22%20x2%3D%2250%25%22%20y2%3D%22100%25%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23c5ebff%22%20/%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%2248%25%22%20stop-color%3D%22%234fa7ff%22%20/%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%237cecff%22%20/%3E%0A%20%20%20%20%20%20%20%20%3C/linearGradient%3E%0A%20%20%20%20%20%20%20%20%3ClinearGradient%20id%3D%22gloss%22%20x1%3D%2218%25%22%20y1%3D%2216%25%22%20x2%3D%2278%25%22%20y2%3D%2278%25%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23ffffff%22%20stop-opacity%3D%220.88%22%20/%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23ffffff%22%20stop-opacity%3D%220%22%20/%3E%0A%20%20%20%20%20%20%20%20%3C/linearGradient%3E%0A%20%20%20%20%20%20%3C/defs%3E%0A%20%20%20%20%20%20%3Crect%20width%3D%22240%22%20height%3D%22240%22%20fill%3D%22url(%23bgGlow)%22%20/%3E%0A%20%20%20%20%20%20%3Cg%20filter%3D%22drop-shadow(0%200%2016px%20%232d7dff)%22%3E%0A%20%20%20%20%20%20%20%20%3Ccircle%20cx%3D%22120%22%20cy%3D%2260%22%20r%3D%2234%22%20fill%3D%22url(%23headFill)%22%20stroke%3D%22%230b42d9%22%20stroke-width%3D%224%22%20/%3E%0A%20%20%20%20%20%20%20%20%3Cpath%20d%3D%22M61%20190c0-42%2026-72%2059-72s59%2030%2059%2072c0%208-6%2014-14%2016-17%205-33%208-45%208s-28-3-45-8c-8-2-14-8-14-16Z%22%20fill%3D%22url(%23bodyFill)%22%20stroke%3D%22%230b42d9%22%20stroke-width%3D%224%22%20stroke-linejoin%3D%22round%22%20/%3E%0A%20%20%20%20%20%20%20%20%3Cellipse%20cx%3D%22120%22%20cy%3D%22118%22%20rx%3D%2242%22%20ry%3D%2212%22%20fill%3D%22%230b42d9%22%20opacity%3D%220.16%22%20/%3E%0A%20%20%20%20%20%20%20%20%3Cellipse%20cx%3D%22120%22%20cy%3D%2242%22%20rx%3D%2220%22%20ry%3D%2210%22%20fill%3D%22url(%23gloss)%22%20opacity%3D%220.7%22%20/%3E%0A%20%20%20%20%20%20%20%20%3Cellipse%20cx%3D%2288%22%20cy%3D%22150%22%20rx%3D%2218%22%20ry%3D%2256%22%20fill%3D%22url(%23gloss)%22%20opacity%3D%220.3%22%20transform%3D%22rotate(8%2088%20150)%22%20/%3E%0A%20%20%20%20%20%20%20%20%3Cellipse%20cx%3D%22152%22%20cy%3D%22150%22%20rx%3D%2218%22%20ry%3D%2256%22%20fill%3D%22url(%23gloss)%22%20opacity%3D%220.3%22%20transform%3D%22rotate(-8%20152%20150)%22%20/%3E%0A%20%20%20%20%20%20%3C/g%3E%0A%20%20%20%20%3C/svg%3E%0A%20%20"
)


def _spotlight_role_tag(profile_doc: dict, user_doc: dict) -> str:
    username = (profile_doc.get("username") or user_doc.get("username") or "").strip()
    username_lc = username.lower()
    is_creator = (
        (CREATOR_USER_ID and profile_doc.get("user_id") == CREATOR_USER_ID)
        or (CREATOR_USERNAME and username_lc == CREATOR_USERNAME)
    )
    if is_creator:
        return "Creator"
    if profile_doc.get("verification_status") == "approved":
        return "Verified"
    if user_doc.get("stripe_subscription_id") and user_doc.get("subscription_status") == "active":
        return "Pro"
    return "Newbie"


def _is_legacy_spotlight_avatar_url(value: str) -> bool:
    raw = (value or "").strip().lower()
    return "api.dicebear.com" in raw or "dicebear.com" in raw


def _normalize_spotlight_avatar_url(value: str | None) -> str:
    raw = (value or "").strip()
    if not raw or _is_legacy_spotlight_avatar_url(raw):
        return DEFAULT_SPOTLIGHT_AVATAR_URL
    return raw


async def _build_spotlight_profiles(profile_docs: list[dict], growth_by_user: dict[str, dict]) -> list[ProducerProfile]:
    if not profile_docs:
        return []

    user_ids = [doc.get("user_id") for doc in profile_docs if doc.get("user_id")]
    user_rows = await db.users.find(
        {"id": {"$in": user_ids}, "deleted": {"$ne": True}},
        {"_id": 0, "id": 1, "username": 1, "stripe_subscription_id": 1, "subscription_status": 1},
    ).to_list(len(user_ids) or 1)
    user_by_id = {row.get("id"): row for row in user_rows}
    connected_rows = await db.youtube_connections.find(
        {"user_id": {"$in": user_ids}},
        {"_id": 0, "user_id": 1},
    ).to_list(len(user_ids) or 1)
    connected_user_ids = {row.get("user_id") for row in connected_rows if row.get("user_id")}

    profiles: list[ProducerProfile] = []
    for profile_doc in profile_docs:
        user_doc = user_by_id.get(profile_doc.get("user_id"), {})
        if not user_doc:
            continue
        is_google_connected = profile_doc.get("user_id") in connected_user_ids
        payload = dict(profile_doc)
        payload["username"] = (payload.get("username") or user_doc.get("username") or "producer").strip()
        payload["avatar_url"] = _normalize_spotlight_avatar_url(payload.get("avatar_url"))
        payload["role_tag"] = _spotlight_role_tag(profile_doc, user_doc)
        payload["verification_status"] = payload.get("verification_status") or "none"
        payload["google_connected"] = is_google_connected
        payload["spotlight_eligible"] = True
        profile = ProducerProfile(**payload)
        profiles.append(_attach_growth_to_profile(profile, growth_by_user))
    return profiles


async def _refresh_spotlight_metrics_for_profiles(profile_docs: list[dict]) -> None:
    if not profile_docs:
        return

    semaphore = asyncio.Semaphore(4)

    async def refresh_one(profile_doc: dict) -> None:
        youtube_url = ((profile_doc.get("social_links") or {}).get("youtube") or "").strip()
        if not youtube_url:
            return
        async with semaphore:
            top_beats, channel_perf = await asyncio.to_thread(_fetch_channel_latest_uploads, youtube_url, 5)
        next_views = int(channel_perf.get("total_views") or 0)
        next_likes = sum(int(beat.get("likes") or 0) for beat in top_beats)
        if next_views <= 0 and next_likes <= 0:
            return
        await db.producer_profiles.update_one(
            {"user_id": profile_doc.get("user_id")},
            {"$set": {
                "views": next_views,
                "likes": next_likes,
                "updated_at": datetime.now(timezone.utc),
            }},
        )
        profile_doc["views"] = next_views
        profile_doc["likes"] = next_likes


def _image_data_url_from_bytes(
    image_bytes: bytes,
    *,
    max_dimensions: tuple[int, int],
    fit: Literal["cover", "contain"] = "contain",
    quality: int = 82,
) -> str:
    try:
        image = Image.open(BytesIO(image_bytes))
        image = ImageOps.exif_transpose(image)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid image file.") from exc

    if fit == "cover":
        image = ImageOps.fit(image, max_dimensions, method=Image.Resampling.LANCZOS)
    else:
        image.thumbnail(max_dimensions, Image.Resampling.LANCZOS)

    if image.mode not in ("RGB", "RGBA"):
        image = image.convert("RGBA" if "A" in image.getbands() else "RGB")

    output = BytesIO()
    image.save(output, format="WEBP", quality=quality, method=6)
    return f"data:image/webp;base64,{base64.b64encode(output.getvalue()).decode('utf-8')}"


def _decode_image_data_url(data_url: str) -> bytes:
    raw = (data_url or "").strip()
    if not raw.startswith("data:image/") or ";base64," not in raw:
        raise ValueError("Not a supported image data URL.")
    encoded = raw.split(";base64,", 1)[1]
    return base64.b64decode(encoded)


async def _spotlight_google_status(user_id: str) -> tuple[bool, bool]:
    if not user_id:
        return False, False
    connection = await db.youtube_connections.find_one(
        {"user_id": user_id},
        {"_id": 0, "user_id": 1},
    )
    connected = bool(connection)
    return connected, True


async def _profile_with_role_tag(profile_doc: dict) -> ProducerProfile:
    user_doc = await db.users.find_one({"id": profile_doc.get("user_id"), "deleted": {"$ne": True}}) or {}
    if not user_doc:
        raise HTTPException(status_code=404, detail="Producer profile not found.")
    username = (profile_doc.get("username") or user_doc.get("username") or "").strip()
    google_connected, spotlight_eligible = await _spotlight_google_status(profile_doc.get("user_id"))

    payload = dict(profile_doc)
    payload["username"] = username or profile_doc.get("username") or "producer"
    payload["avatar_url"] = _normalize_spotlight_avatar_url(payload.get("avatar_url"))
    payload["role_tag"] = _spotlight_role_tag(profile_doc, user_doc)
    if not payload.get("verification_status"):
        payload["verification_status"] = "none"
    payload["google_connected"] = google_connected
    payload["spotlight_eligible"] = spotlight_eligible
    return ProducerProfile(**payload)


def _attach_growth_to_profile(profile: ProducerProfile, growth_by_user: dict[str, dict]) -> ProducerProfile:
    growth = growth_by_user.get(profile.user_id, {}) if profile and profile.user_id else {}
    current_streak = int(growth.get("current_streak") or 0)
    longest_streak = int(growth.get("longest_streak") or 0)
    total_days_completed = int(growth.get("total_days_completed") or 0)
    # Featured / Beat of the Week hosts get a meaningful tier bump so they sit higher on cards.
    spotlight_score = min(
        999,
        int(profile.views or 0) // 200
        + int(profile.likes or 0) // 25
        + (current_streak * 5)
        + (longest_streak * 2)
        + (total_days_completed * 3)
        + (120 if profile.featured else 0)
        + (40 if profile.verification_status == "approved" else 0)
    )
    if spotlight_score >= 550:
        spotlight_tier = "Diamond"
    elif spotlight_score >= 320:
        spotlight_tier = "Platinum"
    elif spotlight_score >= 180:
        spotlight_tier = "Gold"
    elif spotlight_score >= 80:
        spotlight_tier = "Silver"
    else:
        spotlight_tier = "Bronze"

    return profile.model_copy(update={
        "current_streak": current_streak,
        "longest_streak": longest_streak,
        "total_days_completed": total_days_completed,
        "spotlight_score": spotlight_score,
        "spotlight_tier": spotlight_tier,
    })


def _extract_youtube_channel_hints(url: str) -> dict:
    raw = (url or "").strip()
    if not raw:
        return {}
    try:
        from urllib.parse import urlparse, parse_qs
        if not re.match(r"^https?://", raw, re.IGNORECASE):
            raw = f"https://{raw}"
        parsed = urlparse(raw)
        path = parsed.path or ""
        query = parse_qs(parsed.query or "")

        # /channel/UC...
        m_channel = re.search(r"/channel/(UC[\w-]{10,})", path, re.IGNORECASE)
        if m_channel:
            return {"channel_id": m_channel.group(1)}

        # /@handle
        m_handle = re.search(r"/@([A-Za-z0-9._-]+)", path)
        if m_handle:
            return {"handle": m_handle.group(1)}

        # /user/name or /c/name
        m_user = re.search(r"/(?:user|c)/([A-Za-z0-9._-]+)", path)
        if m_user:
            return {"legacy_name": m_user.group(1)}

        # video link with v=
        v = (query.get("v") or [None])[0]
        if v:
            return {"video_id": v}
    except Exception:
        return {}
    return {}


def _youtube_get_channel_id_from_hints(hints: dict, api_key: str) -> str | None:
    if not api_key:
        return None
    if hints.get("channel_id"):
        return hints["channel_id"]

    try:
        if hints.get("video_id"):
            r = requests.get(
                "https://www.googleapis.com/youtube/v3/videos",
                params={"part": "snippet", "id": hints["video_id"], "key": api_key},
                timeout=12,
            )
            if r.status_code < 400:
                items = r.json().get("items", [])
                if items:
                    return items[0].get("snippet", {}).get("channelId")

        lookups = []
        if hints.get("handle"):
            lookups.append({"forHandle": f"@{hints['handle']}"})
        if hints.get("legacy_name"):
            lookups.append({"forUsername": hints["legacy_name"]})
            lookups.append({"forHandle": f"@{hints['legacy_name']}"})
        for lookup in lookups:
            r = requests.get(
                "https://www.googleapis.com/youtube/v3/channels",
                params={"part": "id", **lookup, "key": api_key},
                timeout=12,
            )
            if r.status_code < 400:
                items = r.json().get("items", [])
                if items:
                    return items[0].get("id")
    except Exception:
        return None
    return None


def _fetch_channel_latest_uploads(youtube_url: str, top_k: int = 5) -> tuple[list[dict], dict]:
    """A channel's newest uploads (newest first) and its totals.

    Uses channels.list + playlistItems.list + videos.list (1 quota unit each) instead of
    search.list, which costs 100 and has its own daily cap.
    """
    api_key = os.environ.get("YOUTUBE_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        return [], {}
    hints = _extract_youtube_channel_hints(youtube_url)
    channel_id = _youtube_get_channel_id_from_hints(hints, api_key)
    if not channel_id:
        return [], {}

    performance = {}
    uploads_playlist_id = ""
    try:
        ch = requests.get(
            "https://www.googleapis.com/youtube/v3/channels",
            params={"part": "statistics,snippet,contentDetails", "id": channel_id, "key": api_key},
            timeout=12,
        )
        if ch.status_code < 400:
            items = ch.json().get("items", [])
            if items:
                stats = items[0].get("statistics", {})
                performance = {
                    "subscriber_count": int(stats.get("subscriberCount", 0) or 0),
                    "total_views": int(stats.get("viewCount", 0) or 0),
                    "total_videos": int(stats.get("videoCount", 0) or 0),
                    # The channel's public name, for the producer page (never the Google account's name).
                    "title": str((items[0].get("snippet") or {}).get("title") or "")[:100],
                }
                uploads_playlist_id = items[0].get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads", "")
    except Exception:
        performance = {}

    if not uploads_playlist_id:
        return [], performance

    try:
        pl = requests.get(
            "https://www.googleapis.com/youtube/v3/playlistItems",
            params={"part": "contentDetails", "playlistId": uploads_playlist_id, "maxResults": max(1, min(top_k, 50)), "key": api_key},
            timeout=15,
        )
        if pl.status_code >= 400:
            return [], performance
        video_ids = [
            i.get("contentDetails", {}).get("videoId")
            for i in pl.json().get("items", [])
            if i.get("contentDetails", {}).get("videoId")
        ]
        if not video_ids:
            return [], performance

        v = requests.get(
            "https://www.googleapis.com/youtube/v3/videos",
            params={
                "part": "snippet,statistics",
                "id": ",".join(video_ids[:50]),
                "maxResults": 50,
                "key": api_key,
            },
            timeout=15,
        )
        if v.status_code >= 400:
            return [], performance

        beats = []
        for item in v.json().get("items", []):
            vid = item.get("id")
            sn = item.get("snippet", {})
            st = item.get("statistics", {})
            title = sn.get("title") or "Untitled"
            thumbs = sn.get("thumbnails") or {}
            beats.append({
                "title": title,
                "url": f"https://www.youtube.com/watch?v={vid}" if vid else None,
                "views": int(st.get("viewCount", 0) or 0),
                "likes": int(st.get("likeCount", 0) or 0),
                "published_at": sn.get("publishedAt"),
                "thumbnail": (thumbs.get("medium") or thumbs.get("default") or {}).get("url"),
            })
        beats = sorted(beats, key=lambda b: b.get("published_at") or "", reverse=True)
        return beats[:max(1, top_k)], performance
    except Exception:
        return [], performance


def _serialize_for_cache(value: Any) -> Any:
    return spotlight_service.serialize_for_cache(value)


async def _compute_spotlight_payload() -> dict[str, Any]:
    return await spotlight_service.compute_spotlight_payload()


async def _compute_producer_stats_payload(user_id: str) -> dict[str, Any]:
    try:
        return await spotlight_service.compute_producer_stats_payload(user_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


async def _spotlight_payload_only_has_active_users(payload: dict[str, Any]) -> bool:
    user_ids: set[str] = set()
    for section in SPOTLIGHT_SECTIONS:
        for item in payload.get(section) or []:
            user_id = str((item or {}).get("user_id") or "").strip()
            if user_id:
                user_ids.add(user_id)
    if not user_ids:
        return True
    active_count = await db.users.count_documents({"id": {"$in": list(user_ids)}, "deleted": {"$ne": True}})
    return active_count == len(user_ids)


SPOTLIGHT_SECTIONS = ("featured_producers", "trending_producers", "new_producers", "all_producers")


async def _patch_spotlight_cache_profile(user_id: str) -> None:
    """Copy a producer's edited profile into the cached Spotlight payload in place.

    Rebuilding the cache runs the metrics refresh (YouTube calls for every producer), so edits
    only rewrite that producer's entries; counts and ranking catch up on the next rebuild.
    """
    try:
        cached = await db.spotlight_cache.find_one({"key": "global"}, {"_id": 0, "payload": 1})
        payload = (cached or {}).get("payload")
        if not isinstance(payload, dict):
            return
        sections = [
            section for section in SPOTLIGHT_SECTIONS
            if any((item or {}).get("user_id") == user_id for item in payload.get(section) or [])
        ]
        if not sections:
            return
        doc = await db.producer_profiles.find_one({"user_id": user_id}, SPOTLIGHT_PROFILE_PROJECTION)
        if not doc:
            return
        fields = {key: value for key, value in doc.items() if key in SPOTLIGHT_PROFILE_PROJECTION and key not in ("_id", "user_id")}
        if not (fields.get("username") or "").strip():
            fields.pop("username", None)  # the cached entry already has the account's name
        fields["avatar_url"] = _normalize_spotlight_avatar_url(fields.get("avatar_url"))
        fields["verification_status"] = fields.get("verification_status") or "none"
        fields = _serialize_for_cache(fields)
        await db.spotlight_cache.update_one(
            {"key": "global"},
            {"$set": {f"payload.{section}.$[p].{key}": value for section in sections for key, value in fields.items()}},
            array_filters=[{"p.user_id": user_id}],
        )
    except Exception as exc:  # never fail the edit itself over the cache
        logging.warning(f"Spotlight cache patch failed for {user_id}: {exc}")


async def _refresh_spotlight_caches_once() -> dict[str, Any]:
    return await spotlight_service.refresh_caches_once()


async def _spotlight_refresh_loop() -> None:
    await spotlight_service.refresh_loop()


@api_router.get("/producers/spotlight", response_model=SpotlightResponse)
async def get_producer_spotlight(response: Response):
    """Get featured, trending, and new producers for the spotlight page."""
    # Profile edits patch the cache right away; don't let phones or proxies hold an older copy.
    response.headers["Cache-Control"] = "no-store"
    result = await _spotlight_response_without_underground()
    # Underground profiles sit at the top. They're read separately so admin edits show right away.
    try:
        result.underground_producers = await _underground_cards()
    except Exception as exc:
        logging.warning(f"Underground list failed: {exc}")
    try:
        result.beat_of_week = await _current_beat_of_week()
    except Exception as exc:
        logging.warning(f"Beat of the Week failed: {exc}")
    return result


async def _spotlight_response_without_underground() -> SpotlightResponse:
    cached = await _fresh_spotlight_payload()
    if cached is not None:
        return SpotlightResponse(**cached)
    async with _spotlight_rebuild_lock:
        cached = await _fresh_spotlight_payload()  # rebuilt by another request while we waited
        if cached is not None:
            return SpotlightResponse(**cached)
        payload = _serialize_for_cache(await _compute_spotlight_payload())
        await db.spotlight_cache.update_one(
            {"key": "global"},
            {"$set": {"key": "global", "payload": payload, "payload_built_at": datetime.now(timezone.utc)}},
            upsert=True,
        )
        return SpotlightResponse(**payload)


# The list is rebuilt from the database (no YouTube calls) at most this often, so new producers and
# new pictures show up on a pull to refresh. View/like metrics still refresh on the slower loop.
SPOTLIGHT_PAYLOAD_MAX_AGE_SECONDS = int(os.environ.get("SPOTLIGHT_PAYLOAD_MAX_AGE_SECONDS", "60"))
_spotlight_rebuild_lock = asyncio.Lock()


def _as_utc(value: Any) -> Optional[datetime]:
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    if not isinstance(value, datetime):
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


async def _fresh_spotlight_payload() -> Optional[dict]:
    """The cached Spotlight list if it was built within the last minute and lists no deleted users."""
    cached = await db.spotlight_cache.find_one(
        {"key": "global"}, {"_id": 0, "payload": 1, "payload_built_at": 1, "updated_at": 1}
    )
    if not cached or not isinstance(cached.get("payload"), dict):
        return None
    built = _as_utc(cached.get("payload_built_at")) or _as_utc(cached.get("updated_at"))
    if not built or (datetime.now(timezone.utc) - built).total_seconds() > SPOTLIGHT_PAYLOAD_MAX_AGE_SECONDS:
        return None
    if not await _spotlight_payload_only_has_active_users(cached["payload"]):
        return None
    return cached["payload"]

@api_router.get("/producers/me", response_model=ProducerProfile)
async def get_my_producer_profile(current_user: dict = Depends(get_current_user)):
    """Get current user's producer profile"""
    profile = await db.producer_profiles.find_one({"user_id": current_user['id']})

    if not profile:
        # Create default profile if not exists
        user = await db.users.find_one({"id": current_user['id']})
        profile = ProducerProfile(
            user_id=current_user['id'],
            username=user['username']
        )
        await db.producer_profiles.insert_one(profile.model_dump())
        return await _profile_with_role_tag(profile.model_dump())

    normalized_avatar = _normalize_spotlight_avatar_url(profile.get("avatar_url"))
    if normalized_avatar != (profile.get("avatar_url") or ""):
        profile["avatar_url"] = normalized_avatar
        await db.producer_profiles.update_one(
            {"user_id": current_user["id"]},
            {"$set": {"avatar_url": normalized_avatar, "updated_at": datetime.now(timezone.utc)}},
        )

    return await _profile_with_role_tag(profile)


@api_router.get("/producers/{user_id}/stats")
async def get_producer_stats(user_id: str, request: Request):
    """Detailed spotlight card stats for modal view."""
    _enforce_action_rate_limit(
        f"producer_stats:{_client_ip(request)}", limit=120, window_seconds=600,
        detail_message="Too many requests. Please wait a moment.",
    )
    user_doc = await db.users.find_one({"id": user_id, "deleted": {"$ne": True}}, {"_id": 0, "id": 1})
    if not user_doc:
        raise HTTPException(status_code=404, detail="Producer profile not found.")
    return await _producer_stats_payload_cached(user_id)


async def _producer_stats_payload_cached(user_id: str) -> dict:
    cached = await db.producer_stats_cache.find_one({"user_id": user_id}, {"_id": 0, "payload": 1})
    if cached and isinstance(cached.get("payload"), dict) and "email" not in ((cached["payload"].get("channel") or {})):
        # Payloads cached before the fix still hold the verification application; strip them on the way out.
        return strip_private_profile_fields(cached["payload"])

    await _ensure_producer_youtube_channel_id(user_id)
    payload = await _compute_producer_stats_payload(user_id)
    return strip_private_profile_fields(_serialize_for_cache(payload))


async def _find_page_producer(handle: str) -> Optional[dict]:
    """The account a /producer/<name> address points at: the exact producer name first, then the same
    name in any case when only one account has it, then an account id. Accounts still on a name
    they haven't picked yet (Google sign-ups) get no page."""
    handle = producer_page_service.clean_handle(handle)
    if not handle:
        return None
    fields = {"_id": 0, "id": 1, "username": 1, "created_at": 1, "needs_producer_name": 1}
    active = {"deleted": {"$ne": True}}
    user_doc = await db.users.find_one({"username": handle, **active}, fields)
    if not user_doc:
        rows = await db.users.find(
            {"username": producer_page_service.case_insensitive_query(handle), **active}, fields
        ).to_list(2)
        user_doc = rows[0] if len(rows) == 1 else None
    if not user_doc:
        user_doc = await db.users.find_one({"id": handle, **active}, fields)
    if not user_doc or user_doc.get("needs_producer_name"):
        return None
    return user_doc


@api_router.get("/producers/page/{handle}")
async def get_producer_page(handle: str, request: Request, response: Response):
    """A producer's public page: their Spotlight profile, rank and, with a YouTube channel, its public
    numbers, recent uploads and daily totals for a graph. Works signed out; nothing private."""
    _enforce_action_rate_limit(
        f"producer_page:{_client_ip(request)}", limit=120, window_seconds=600,
        detail_message="Too many requests. Please wait a moment.",
    )
    user_doc = await _find_page_producer(handle)
    profile_doc = await db.producer_profiles.find_one({"user_id": user_doc["id"]}, {"_id": 0}) if user_doc else None
    if not user_doc or not profile_doc:
        raise HTTPException(status_code=404, detail="Producer not found.")
    user_id = user_doc["id"]

    growth = await db.growth_streaks.find_one({"user_id": user_id}, {"_id": 0}) or {}
    built = await _build_spotlight_profiles([profile_doc], {user_id: growth})
    card = built[0].model_dump() if built else {}
    profile = {**profile_doc, **card, "social_links": profile_doc.get("social_links") or {}}

    try:
        stats_payload = await _producer_stats_payload_cached(user_id)
    except HTTPException:
        stats_payload = None
    except Exception as exc:
        logging.warning(f"Producer page stats failed for {user_id}: {exc}")
        stats_payload = None
    history = await db[producer_page_service.HISTORY].find(
        {"user_id": user_id}, {"_id": 0, "day": 1, "subscribers": 1, "views": 1, "videos": 1}
    ).sort("day", -1).to_list(producer_page_service.HISTORY_DAYS)
    cached = await db.spotlight_cache.find_one({"key": "global"}, {"_id": 0, "payload.all_producers.user_id": 1})
    rank = producer_page_service.spotlight_rank((cached or {}).get("payload"), user_id)
    claimed = await db[underground_service.PROFILES].find_one(
        {"claimed_by": user_id, "hidden": {"$ne": True}}, {"_id": 0, "slug": 1}
    )
    response.headers["Cache-Control"] = "no-store"
    return producer_page_service.build_page(
        profile=profile,
        stats_payload=stats_payload,
        history=history,
        member_since=user_doc.get("created_at"),
        rank=rank,
        underground_slug=(claimed or {}).get("slug"),
    )

@api_router.put("/producers/me", response_model=ProducerProfile)
async def update_my_producer_profile(
    update_data: ProducerProfileUpdate,
    current_user: dict = Depends(get_current_user)
):
    """Update current user's producer profile"""
    # Build update dict
    update_fields = {}
    if update_data.bio is not None:
        update_fields['bio'] = update_data.bio
    if update_data.avatar_url is not None:
        update_fields['avatar_url'] = update_data.avatar_url
    if update_data.banner_url is not None:
        update_fields['banner_url'] = update_data.banner_url
    if update_data.social_links is not None:
        update_fields['social_links'] = update_data.social_links
    if update_data.tags is not None:
        update_fields['tags'] = update_data.tags

    update_fields['updated_at'] = datetime.now(timezone.utc)

    # Update DB
    await db.producer_profiles.update_one(
        {"user_id": current_user['id']},
        {"$set": update_fields},
        upsert=True
    )

    if update_data.top_beat_url is not None:
        await _apply_top_beat_url_from_profile_form(current_user['id'], update_data.top_beat_url)

    await db.producer_stats_cache.delete_many({"user_id": current_user['id']})
    await _patch_spotlight_cache_profile(current_user['id'])

    # Return updated
    updated = await db.producer_profiles.find_one({"user_id": current_user['id']})
    return await _profile_with_role_tag(updated)


# --- Spotlight likes and follows --------------------------------------------------------------
# One document per (user, producer) pair; the producer's counter only moves when a pair is
# actually created or removed, so repeated taps can't inflate it.

SOCIAL_RELATIONS = {
    "like": {"collection": "producer_likes", "counter": "app_likes", "state": "liked", "count": "app_likes"},
    "follow": {"collection": "producer_follows", "counter": "followers", "state": "following", "count": "followers"},
}


async def _set_producer_relation(*, kind: str, actor_id: str, producer_id: str, on: bool) -> dict:
    spec = SOCIAL_RELATIONS[kind]
    if producer_id == actor_id:
        raise HTTPException(status_code=400, detail=f"You can't {kind} yourself.")
    _enforce_action_rate_limit(
        f"spotlight_{kind}:{actor_id}",
        limit=60,
        window_seconds=60,
        detail_message="Slow down a little and try again.",
    )
    profile = await db.producer_profiles.find_one({"user_id": producer_id}, {"_id": 0, "user_id": 1})
    if not profile or not await db.users.find_one({"id": producer_id, "deleted": {"$ne": True}}, {"_id": 0, "id": 1}):
        raise HTTPException(status_code=404, detail="Producer not found.")

    collection = db[spec["collection"]]
    pair = {"user_id": actor_id, "producer_id": producer_id}
    counter = spec["counter"]
    if on:
        try:
            result = await collection.update_one(pair, {"$setOnInsert": {**pair, "created_at": datetime.now(timezone.utc)}}, upsert=True)
        except DuplicateKeyError:
            # A parallel tap inserted the pair first and already moved the counter.
            result = None
        if getattr(result, "upserted_id", None) is not None:
            await db.producer_profiles.update_one({"user_id": producer_id}, {"$inc": {counter: 1}})
    else:
        result = await collection.delete_one(pair)
        if getattr(result, "deleted_count", 0):
            await db.producer_profiles.update_one({"user_id": producer_id, counter: {"$gt": 0}}, {"$inc": {counter: -1}})

    await db.producer_stats_cache.delete_many({"user_id": producer_id})
    updated = await db.producer_profiles.find_one({"user_id": producer_id}, {"_id": 0, counter: 1}) or {}
    return {spec["state"]: on, spec["count"]: int(updated.get(counter) or 0)}


@api_router.get("/producers/me/social")
async def get_my_spotlight_social(current_user: dict = Depends(get_current_user)):
    """Producer ids the current user has liked and follows, for the Spotlight buttons."""
    liked = await db.producer_likes.find({"user_id": current_user["id"]}, {"_id": 0, "producer_id": 1}).to_list(1000)
    following = await db.producer_follows.find({"user_id": current_user["id"]}, {"_id": 0, "producer_id": 1}).to_list(1000)
    return {
        "liked": [row["producer_id"] for row in liked if row.get("producer_id")],
        "following": [row["producer_id"] for row in following if row.get("producer_id")],
    }


@api_router.post("/producers/{producer_id}/like")
async def like_producer(producer_id: str, current_user: dict = Depends(get_current_user)):
    return await _set_producer_relation(kind="like", actor_id=current_user["id"], producer_id=producer_id, on=True)


@api_router.delete("/producers/{producer_id}/like")
async def unlike_producer(producer_id: str, current_user: dict = Depends(get_current_user)):
    return await _set_producer_relation(kind="like", actor_id=current_user["id"], producer_id=producer_id, on=False)


@api_router.post("/producers/{producer_id}/follow")
async def follow_producer(producer_id: str, current_user: dict = Depends(get_current_user)):
    return await _set_producer_relation(kind="follow", actor_id=current_user["id"], producer_id=producer_id, on=True)


@api_router.delete("/producers/{producer_id}/follow")
async def unfollow_producer(producer_id: str, current_user: dict = Depends(get_current_user)):
    return await _set_producer_relation(kind="follow", actor_id=current_user["id"], producer_id=producer_id, on=False)


async def _ensure_producer_youtube_channel_id(user_id: str) -> None:
    """Remember the channel id of a producer who connected YouTube, so their profile can show
    latest uploads without them pasting a channel link. One channels.list(mine) call, once."""
    profile = await db.producer_profiles.find_one(
        {"user_id": user_id}, {"_id": 0, "social_links": 1, "youtube_channel_id": 1, "youtube_channel_lookup_at": 1}
    )
    if not profile or profile.get("youtube_channel_id"):
        return
    if ((profile.get("social_links") or {}).get("youtube") or "").strip():
        return
    # This runs from a public endpoint: try at most once a day per producer, success or not.
    last_try = profile.get("youtube_channel_lookup_at")
    if isinstance(last_try, datetime):
        if last_try.tzinfo is None:
            last_try = last_try.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) - last_try < timedelta(hours=24):
            return
    if not await db.youtube_connections.find_one({"user_id": user_id}, {"_id": 0, "user_id": 1}):
        return
    await db.producer_profiles.update_one(
        {"user_id": user_id}, {"$set": {"youtube_channel_lookup_at": datetime.now(timezone.utc)}}
    )
    try:
        credentials = await refresh_youtube_token(user_id)
        youtube = build("youtube", "v3", credentials=credentials)
        response = await asyncio.to_thread(lambda: youtube.channels().list(part="id", mine=True).execute())
        channel_id = ((response.get("items") or [{}])[0]).get("id")
    except Exception as exc:
        logging.warning(f"Could not resolve YouTube channel for {user_id}: {exc}")
        return
    if channel_id:
        await db.producer_profiles.update_one({"user_id": user_id}, {"$set": {"youtube_channel_id": channel_id}})


# --- Top beat: a YouTube video or an uploaded audio file -----------------------------------

TOP_BEAT_MAX_BYTES = 25 * 1024 * 1024
TOP_BEAT_AUDIO_TYPES = {".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".ogg": "audio/ogg", ".flac": "audio/flac"}
_YOUTUBE_VIDEO_ID = re.compile(r"(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})")


class TopBeatLinkRequest(BaseModel):
    url: str
    title: Optional[str] = None


def _youtube_video_id(url: str) -> str | None:
    match = _YOUTUBE_VIDEO_ID.search((url or "").strip())
    return match.group(1) if match else None


def _youtube_video_title(video_id: str) -> str | None:
    api_key = os.environ.get("YOUTUBE_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        return None
    try:
        r = requests.get(
            "https://www.googleapis.com/youtube/v3/videos",
            params={"part": "snippet", "id": video_id, "key": api_key},
            timeout=10,
        )
        items = r.json().get("items", []) if r.status_code < 400 else []
        return (items[0].get("snippet", {}).get("title") if items else None) or None
    except Exception:
        return None


async def _delete_top_beat_file(user_id: str, file_id: str | None) -> None:
    if not file_id:
        return
    upload_doc = await db.uploads.find_one({"id": file_id, "user_id": user_id, "file_type": "top_beat"})
    if upload_doc:
        try:
            media_storage.delete(upload_doc)
        except Exception as exc:
            logging.warning(f"Could not delete top beat file {file_id}: {exc}")
        await db.uploads.delete_one({"id": file_id})


async def _swap_top_beat(user_id: str, top_beat: dict | None) -> None:
    """Set the profile's top beat in one atomic write, then delete the audio file it replaced.

    Two uploads racing each read back a different previous value, so every replaced file is
    cleaned up exactly once and none is left orphaned.
    """
    from pymongo import ReturnDocument

    previous = await db.producer_profiles.find_one_and_update(
        {"user_id": user_id},
        {"$set": {
            "top_beat": top_beat,
            "top_beat_url": (top_beat or {}).get("url") or "",
            "updated_at": datetime.now(timezone.utc),
        }},
        projection={"_id": 0, "top_beat": 1},
        upsert=True,
        return_document=ReturnDocument.BEFORE,
    )
    old = (previous or {}).get("top_beat") or {}
    if old.get("kind") == "audio" and old.get("file_id") != (top_beat or {}).get("file_id"):
        await _delete_top_beat_file(user_id, old.get("file_id"))
    await db.producer_stats_cache.delete_many({"user_id": user_id})
    await _patch_spotlight_cache_profile(user_id)


async def _apply_top_beat_url_from_profile_form(user_id: str, url: str) -> None:
    """The website's profile form sends top_beat_url on every save; only act when it changed."""
    profile = await db.producer_profiles.find_one({"user_id": user_id}, {"_id": 0, "top_beat": 1, "top_beat_url": 1}) or {}
    current = ((profile.get("top_beat") or {}).get("url") or profile.get("top_beat_url") or "").strip()
    if url == current:
        return
    if not url:
        await _swap_top_beat(user_id, None)
        return
    video_id = _youtube_video_id(url)
    if video_id:
        top_beat = {
            "kind": "youtube",
            "video_id": video_id,
            "url": f"https://www.youtube.com/watch?v={video_id}",
            "thumbnail": f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
            "title": await asyncio.to_thread(_youtube_video_title, video_id) or "Top beat",
        }
    else:
        # Any other https page (BeatStars, SoundCloud…) is shown as a link to open.
        top_beat = {"kind": "link", "url": url, "title": "Top beat"}
    top_beat["updated_at"] = datetime.now(timezone.utc).isoformat()
    await _swap_top_beat(user_id, top_beat)


@api_router.put("/producers/top-beat")
async def set_top_beat_link(request: TopBeatLinkRequest, current_user: dict = Depends(get_current_user)):
    """Set the profile's top beat to a YouTube video."""
    _enforce_action_rate_limit(
        f"top_beat_link:{current_user['id']}",
        limit=10,
        window_seconds=600,
        detail_message="You've changed your top beat a lot. Try again in a few minutes.",
    )
    video_id = _youtube_video_id(request.url)
    if not video_id:
        raise HTTPException(status_code=400, detail="Paste a YouTube video link (youtube.com/watch?v=… or youtu.be/…).")
    title = (request.title or "").strip()[:100] or await asyncio.to_thread(_youtube_video_title, video_id) or "Top beat"
    top_beat = {
        "kind": "youtube",
        "video_id": video_id,
        "url": f"https://www.youtube.com/watch?v={video_id}",
        "thumbnail": f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
        "title": title,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await _swap_top_beat(current_user["id"], top_beat)
    return {"top_beat": top_beat}


@api_router.post("/producers/top-beat/audio")
async def upload_top_beat_audio(
    file: UploadFile = File(...),
    title: str = Form(""),
    current_user: dict = Depends(get_current_user),
):
    """Upload an audio file as the profile's top beat; anyone viewing the profile can play it."""
    if not file or not file.filename:
        raise HTTPException(status_code=400, detail="No audio file provided.")
    file_ext = Path(file.filename).suffix.lower()
    _assert_content_type_matches(file, expected_prefixes=("audio/",))
    sample = await file.read(8192)
    await file.seek(0)
    detected_ext = _sniff_audio_format(sample)
    if not detected_ext:
        raise HTTPException(status_code=400, detail="Uploaded audio contents are invalid or unsupported.")
    _assert_extension_matches_signature(
        file_ext=file_ext,
        detected_ext=detected_ext,
        allowed_extensions=list(TOP_BEAT_AUDIO_TYPES),
        detail_message="Use an MP3, M4A, WAV, OGG or FLAC file.",
    )

    user_id = current_user["id"]
    _enforce_action_rate_limit(
        f"top_beat_upload:{user_id}",
        limit=10,
        window_seconds=600,
        detail_message="You've uploaded a lot of top beats. Try again in a few minutes.",
    )
    file_id = str(uuid.uuid4())
    storage_meta = await media_storage.save_upload_file(
        upload_file=file, file_id=file_id, file_ext=file_ext, max_bytes=TOP_BEAT_MAX_BYTES
    )
    upload_doc = {
        "id": file_id,
        "user_id": user_id,
        "original_filename": file.filename,
        "stored_filename": storage_meta["stored_filename"],
        "file_type": "top_beat",
        "file_path": storage_meta["file_path"],
        "storage_backend": storage_meta["storage_backend"],
        "storage_key": storage_meta["storage_key"],
        "file_size": storage_meta["file_size"],
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
    }
    top_beat = {
        "kind": "audio",
        "file_id": file_id,
        # The version suffix makes players fetch the new file instead of a cached old one.
        "url": f"{BACKEND_URL}/api/producers/{user_id}/top-beat/audio?v={file_id[:8]}",
        "title": (title or "").strip()[:100] or unquote(Path(file.filename).stem)[:100],
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        await db.uploads.insert_one(upload_doc)
        await _swap_top_beat(user_id, top_beat)
    except Exception:
        # Don't leave a file nobody points to.
        try:
            media_storage.delete(upload_doc)
        except Exception:
            pass
        await db.uploads.delete_one({"id": file_id})
        raise
    return {"top_beat": top_beat}


@api_router.delete("/producers/top-beat")
async def clear_top_beat(current_user: dict = Depends(get_current_user)):
    await _swap_top_beat(current_user["id"], None)
    return {"top_beat": None}


def _parse_byte_range(range_header: str | None, size: int) -> tuple[int, int] | None | str:
    """(start, end) for a single "bytes=" range, None for no/unsupported range, "invalid" for 416."""
    match = re.match(r"bytes=(\d*)-(\d*)$", (range_header or "").strip())
    if not match or not any(match.groups()):
        return None
    start_raw, end_raw = match.groups()
    if start_raw == "":
        start, end = max(0, size - int(end_raw)), size - 1
    else:
        start = int(start_raw)
        end = min(int(end_raw), size - 1) if end_raw else size - 1
    if start >= size or start > end:
        return "invalid"
    return start, end


_AUDIO_CHUNK = 256 * 1024


async def _iter_file_range(path: Path, start: int, end: int):
    """Yield bytes start..end (inclusive) in small chunks, so memory stays flat however big the range."""
    fh = await asyncio.to_thread(open, path, "rb")
    try:
        await asyncio.to_thread(fh.seek, start)
        remaining = end - start + 1
        while remaining > 0:
            chunk = await asyncio.to_thread(fh.read, min(_AUDIO_CHUNK, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk
    finally:
        await asyncio.to_thread(fh.close)


async def _audio_file_response(path: Path, media_type: str, range_header: str | None, *, head: bool = False, cache_control: str = "public, max-age=3600"):
    """Serve audio the way iPhone players expect: every byte range they ask for, in full
    (a short answer to "bytes=0-" leaves AVPlayer loading forever), streamed from disk."""
    from fastapi.responses import Response, StreamingResponse

    size = path.stat().st_size
    headers = {"Accept-Ranges": "bytes", "Cache-Control": cache_control}
    byte_range = _parse_byte_range(range_header, size)
    if byte_range == "invalid":
        return Response(status_code=416, headers={**headers, "Content-Range": f"bytes */{size}"})
    if byte_range is None:
        start, end, status = 0, size - 1, 200
    else:
        (start, end), status = byte_range, 206
        headers["Content-Range"] = f"bytes {start}-{end}/{size}"
    headers["Content-Length"] = str(end - start + 1)
    if head:
        return Response(status_code=status, media_type=media_type, headers=headers)
    return StreamingResponse(_iter_file_range(path, start, end), status_code=status, media_type=media_type, headers=headers)


@api_router.api_route("/producers/{user_id}/top-beat/audio", methods=["GET", "HEAD"])
async def stream_top_beat_audio(user_id: str, request: Request):
    _enforce_action_rate_limit(
        f"top_beat_stream:{_client_ip(request)}",
        limit=300,
        window_seconds=60,
        detail_message="Too many requests. Try again in a minute.",
    )
    profile = await db.producer_profiles.find_one({"user_id": user_id}, {"_id": 0, "top_beat": 1}) or {}
    top_beat = profile.get("top_beat") or {}
    if top_beat.get("kind") != "audio" or not top_beat.get("file_id"):
        raise HTTPException(status_code=404, detail="No uploaded top beat.")
    upload_doc = await db.uploads.find_one({"id": top_beat["file_id"], "user_id": user_id, "file_type": "top_beat"})
    if not upload_doc or not media_storage.exists(upload_doc):
        raise HTTPException(status_code=404, detail="Top beat file is missing.")
    suffix = media_storage.get_suffix(upload_doc).lower()
    # The link carries ?v=<file id> and changes when the beat is replaced, so browsers and CDNs
    # can keep the file instead of pulling it from storage on every play.
    version = (getattr(request, "query_params", None) or {}).get("v") or ""
    cache_control = (
        "public, max-age=2592000, immutable"
        if version and str(top_beat["file_id"]).startswith(version)
        else "public, max-age=3600"
    )
    async with media_storage.local_path_for_processing(upload_doc) as path:
        return await _audio_file_response(
            path,
            TOP_BEAT_AUDIO_TYPES.get(suffix, "audio/mpeg"),
            request.headers.get("range"),
            head=getattr(request, "method", "GET") == "HEAD",
            cache_control=cache_control,
        )


@api_router.post("/producers/avatar")
async def upload_producer_avatar(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    """Upload a profile avatar and return a data URL that can be saved in profile."""
    allowed_types = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Invalid image type. Use JPG, PNG, or WEBP.")

    # Read up to 2MB + 1 byte to check size limit efficiently
    MAX_SIZE = 2 * 1024 * 1024
    image_bytes = await file.read(MAX_SIZE + 1)

    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty image file.")

    if len(image_bytes) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="Image too large. Max size is 2MB.")

    avatar_data_url = _image_data_url_from_bytes(
        image_bytes,
        max_dimensions=(256, 256),
        fit="cover",
        quality=80,
    )

    await db.producer_profiles.update_one(
        {"user_id": current_user["id"]},
        {"$set": {"avatar_url": avatar_data_url, "updated_at": datetime.now(timezone.utc)}},
        upsert=True
    )

    await db.producer_stats_cache.delete_many({"user_id": current_user["id"]})
    await _patch_spotlight_cache_profile(current_user["id"])
    return {"avatar_url": avatar_data_url}


BANNER_MAX_BYTES = 10 * 1024 * 1024


def _banner_url_from_bytes(image_bytes: bytes, crop: Optional[tuple[float, float, float, float]]) -> str:
    """The part of the photo the producer picked as a 4:1 banner, or the old shrink-to-fit
    when no crop was sent (app builds from before the banner cropper)."""
    if crop is None:
        return _image_data_url_from_bytes(image_bytes, max_dimensions=(1440, 360), fit="contain", quality=78)
    try:
        return banner_crop_service.cropped_banner_data_url(image_bytes, crop)
    except banner_crop_service.BannerCropError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


def _banner_crop_from_form(
    crop_x: Optional[float], crop_y: Optional[float], crop_w: Optional[float], crop_h: Optional[float]
) -> Optional[tuple[float, float, float, float]]:
    try:
        return banner_crop_service.parse_crop(crop_x, crop_y, crop_w, crop_h)
    except banner_crop_service.BannerCropError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@api_router.post("/producers/banner")
async def upload_producer_banner(
    file: UploadFile = File(...),
    crop_x: Optional[float] = Form(None),
    crop_y: Optional[float] = Form(None),
    crop_w: Optional[float] = Form(None),
    crop_h: Optional[float] = Form(None),
    current_user: dict = Depends(get_current_user)
):
    """Upload a profile banner and return a data URL that can be saved in profile.

    crop_x/crop_y/crop_w/crop_h are the part of the photo the producer picked in the banner
    cropper, as fractions of the upright photo."""
    allowed_types = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Invalid image type. Use JPG, PNG, or WEBP.")
    crop = _banner_crop_from_form(crop_x, crop_y, crop_w, crop_h)

    image_bytes = await file.read(BANNER_MAX_BYTES + 1)
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty image file.")
    if len(image_bytes) > BANNER_MAX_BYTES:
        raise HTTPException(status_code=400, detail="Image too large. Max size is 10MB.")

    banner_data_url = _banner_url_from_bytes(image_bytes, crop)
    await db.producer_profiles.update_one(
        {"user_id": current_user["id"]},
        {"$set": {"banner_url": banner_data_url, "updated_at": datetime.now(timezone.utc)}},
        upsert=True
    )
    await db.producer_stats_cache.delete_many({"user_id": current_user["id"]})
    await _patch_spotlight_cache_profile(current_user["id"])
    return {"banner_url": banner_data_url}


@api_router.post("/admin/producers/cleanup-images", response_model=ProducerImageCleanupResponse)
async def cleanup_producer_images(current_user: dict = Depends(get_current_user)):
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access required.")

    profiles = await db.producer_profiles.find(
        {
            "$or": [
                {"avatar_url": {"$regex": r"^data:image/"}},
                {"banner_url": {"$regex": r"^data:image/"}},
            ]
        },
        {"_id": 0, "user_id": 1, "avatar_url": 1, "banner_url": 1},
    ).to_list(5000)

    stats = {
        "scanned_profiles": len(profiles),
        "updated_profiles": 0,
        "failed_profiles": 0,
        "avatars_recompressed": 0,
        "banners_recompressed": 0,
        "legacy_avatars_replaced": 0,
        "avatar_bytes_saved": 0,
        "banner_bytes_saved": 0,
    }

    for profile in profiles:
        updates: dict[str, Any] = {}
        try:
            avatar_url = str(profile.get("avatar_url") or "").strip()
            if _is_legacy_spotlight_avatar_url(avatar_url):
                updates["avatar_url"] = DEFAULT_SPOTLIGHT_AVATAR_URL
                stats["legacy_avatars_replaced"] += 1
            elif avatar_url.startswith("data:image/"):
                original_size = len(avatar_url.encode("utf-8"))
                avatar_bytes = _decode_image_data_url(avatar_url)
                recompressed_avatar = _image_data_url_from_bytes(
                    avatar_bytes,
                    max_dimensions=(256, 256),
                    fit="cover",
                    quality=80,
                )
                updates["avatar_url"] = recompressed_avatar
                stats["avatars_recompressed"] += 1
                stats["avatar_bytes_saved"] += max(0, original_size - len(recompressed_avatar.encode("utf-8")))

            banner_url = str(profile.get("banner_url") or "").strip()
            if banner_url.startswith("data:image/"):
                original_size = len(banner_url.encode("utf-8"))
                banner_bytes = _decode_image_data_url(banner_url)
                recompressed_banner = _image_data_url_from_bytes(
                    banner_bytes,
                    max_dimensions=(1440, 360),
                    fit="contain",
                    quality=78,
                )
                updates["banner_url"] = recompressed_banner
                stats["banners_recompressed"] += 1
                stats["banner_bytes_saved"] += max(0, original_size - len(recompressed_banner.encode("utf-8")))

            if updates:
                updates["updated_at"] = datetime.now(timezone.utc)
                await db.producer_profiles.update_one(
                    {"user_id": profile.get("user_id")},
                    {"$set": updates},
                )
                stats["updated_profiles"] += 1
        except Exception as exc:
            stats["failed_profiles"] += 1
            logging.warning(f"Producer image cleanup failed for {profile.get('user_id')}: {str(exc)}")

    return ProducerImageCleanupResponse(**stats)


@api_router.post("/producers/verification/apply", response_model=ProducerProfile)
async def apply_for_verification(
    request: VerificationApplicationRequest,
    current_user: dict = Depends(get_current_user)
):
    """Submit verification application. Pro does not auto-grant verification."""
    reason = (request.reason or "").strip()
    if len(reason) < 20:
        raise HTTPException(status_code=400, detail="Please provide a longer verification reason (20+ chars).")

    existing = await db.producer_profiles.find_one({"user_id": current_user["id"]}) or {}
    if existing.get("verification_status") == "approved":
        raise HTTPException(status_code=400, detail="You are already verified.")
    if existing.get("verification_status") == "pending":
        raise HTTPException(status_code=400, detail="Verification application already pending review.")

    user_doc = await db.users.find_one({"id": current_user["id"]}) or {}
    now = datetime.now(timezone.utc)
    username = existing.get("username") or user_doc.get("username") or current_user.get("username") or "producer"

    update_fields = {
        "username": username,
        "verification_status": "pending",
        "verification_note": "Application submitted and awaiting review.",
        "verification_applied_at": now,
        "updated_at": now,
        "verification_application": {
            "stage_name": (request.stage_name or "").strip(),
            "main_platform_url": (request.main_platform_url or "").strip(),
            "notable_work": (request.notable_work or "").strip(),
            "reason": reason,
            "pro_id": request.pro_id if request.pro_id in pros_service.BY_ID else None,
            "submitted_at": now,
        },
    }
    email_sent = _send_verification_application_email(
        current_user=current_user,
        user_doc=user_doc,
        username=username,
        request=request,
        submitted_at=now,
    )
    update_fields["verification_review_email"] = VERIFICATION_REVIEW_EMAIL
    update_fields["verification_email_sent"] = email_sent
    if not email_sent:
        update_fields["verification_note"] = "Application submitted and awaiting review. Review email delivery failed."

    await db.producer_profiles.update_one(
        {"user_id": current_user["id"]},
        {"$set": update_fields, "$setOnInsert": {"user_id": current_user["id"], "created_at": now}},
        upsert=True,
    )

    updated = await db.producer_profiles.find_one({"user_id": current_user["id"]})
    return await _profile_with_role_tag(updated)


@api_router.post("/producers/verification/review", response_model=ProducerProfile)
async def review_verification_application(
    request: VerificationReviewRequest,
    current_user: dict = Depends(get_current_user)
):
    """Admin-only endpoint to approve or reject verification."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Only admins can review verification applications.")

    action = (request.action or "").strip().lower()
    if action not in {"approve", "reject"}:
        raise HTTPException(status_code=400, detail="Action must be 'approve' or 'reject'.")

    profile = await db.producer_profiles.find_one({"user_id": request.user_id})
    if not profile:
        raise HTTPException(status_code=404, detail="Producer profile not found.")

    now = datetime.now(timezone.utc)
    update_fields = {
        "verification_status": "approved" if action == "approve" else "rejected",
        "verification_note": (request.note or "").strip() or ("Approved by admin" if action == "approve" else "Rejected by admin"),
        "updated_at": now,
    }
    if action == "approve":
        update_fields["verified_at"] = now

    await db.producer_profiles.update_one({"user_id": request.user_id}, {"$set": update_fields})
    # Approving a claim links the Pros profile to this producer's SendMyBeat profile.
    pro_id = (profile.get("verification_application") or {}).get("pro_id")
    if action == "approve" and pro_id in pros_service.BY_ID:
        await db[pros_service.OVERRIDES].update_one(
            {"pro_id": pro_id},
            {"$set": {"pro_id": pro_id, "claimed_by": request.user_id, "updated_at": now}},
            upsert=True,
        )
    updated = await db.producer_profiles.find_one({"user_id": request.user_id})
    return await _profile_with_role_tag(updated)


VERIFICATION_LIST_STATUSES = {"pending", "approved", "rejected"}


async def _verification_applications(status: str) -> list[dict]:
    """Verification requests by status. Pending ones come oldest first, the rest newest first."""
    if status == "all":
        query: dict[str, Any] = {"verification_status": {"$in": sorted(VERIFICATION_LIST_STATUSES)}}
    elif status in VERIFICATION_LIST_STATUSES:
        query = {"verification_status": status}
    else:
        raise HTTPException(status_code=400, detail="Status must be pending, approved, rejected or all.")
    if status != "pending":
        # Past decisions only for profiles that actually applied (not ones approved some other way).
        query["verification_application"] = {"$exists": True}
    projection = {
        "_id": 0, "user_id": 1, "username": 1, "avatar_url": 1, "verification_status": 1,
        "verification_note": 1, "verification_applied_at": 1, "verified_at": 1, "updated_at": 1,
        "verification_application": 1,
    }
    direction = 1 if status == "pending" else -1
    docs = await db.producer_profiles.find(query, projection).sort("verification_applied_at", direction).to_list(200)
    for doc in docs:
        for key in ("verification_applied_at", "verified_at", "updated_at"):
            if isinstance(doc.get(key), datetime):
                doc[key] = doc[key].isoformat()
        application = doc.get("verification_application") or {}
        if isinstance(application.get("submitted_at"), datetime):
            application["submitted_at"] = application["submitted_at"].isoformat()
        pro = pros_service.BY_ID.get(application.get("pro_id"))
        doc["pro_name"] = pro["name"] if pro else None
    return docs


@api_router.get("/producers/verification/pending")
async def list_verification_applications(current_user: dict = Depends(get_current_user)):
    """Admin-only: verification requests waiting for review, oldest first."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Only admins can review verification applications.")
    return {"applications": await _verification_applications("pending")}


@api_router.get("/admin/verification")
async def admin_list_verification(status: str = "pending", current_user: dict = Depends(get_current_user)):
    """Admins: verification requests by status (pending, approved, rejected or all)."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Only admins can review verification applications.")
    return {"applications": await _verification_applications(status)}

# ============ Underground producers ============
# Profiles the admin makes for producers he found. They show at the top of Spotlight with a
# verified check; the real producer claims theirs and the admin approves the claim.

UNDERGROUND_CACHE_SECONDS = 30
_underground_cards_cache: dict[str, Any] = {"at": 0.0, "cards": None}


def _invalidate_underground_cache() -> None:
    _underground_cards_cache["cards"] = None


def _require_admin(current_user: dict) -> None:
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access required.")


async def _underground_owner_profiles(docs: list[dict]) -> dict[str, dict]:
    """Claimed owners' own Spotlight profiles, for owners whose accounts still exist."""
    owner_ids = [d["claimed_by"] for d in docs if d.get("claimed_by")]
    if not owner_ids:
        return {}
    users = await db.users.find(
        {"id": {"$in": owner_ids}, "deleted": {"$ne": True}}, {"_id": 0, "id": 1, "username": 1}
    ).to_list(len(owner_ids))
    live = {u["id"]: u for u in users}
    profiles = await db.producer_profiles.find(
        {"user_id": {"$in": list(live)}}, {"_id": 0, **{k: 1 for k in SPOTLIGHT_PROFILE_PROJECTION if k != "_id"}}
    ).to_list(len(live) or 1)
    out = {}
    for profile in profiles:
        user = live.get(profile.get("user_id")) or {}
        profile["username"] = profile.get("username") or user.get("username")
        out[profile["user_id"]] = profile
    for user_id, user in live.items():
        out.setdefault(user_id, {"user_id": user_id, "username": user.get("username")})
    return out


async def _underground_card_models(docs: list[dict]) -> list[ProducerProfile]:
    owners = await _underground_owner_profiles(docs)
    cards = []
    for doc in sorted(docs, key=underground_service.sort_key):
        owner = owners.get(doc.get("claimed_by")) if doc.get("claimed_by") else None
        payload = underground_service.card(doc, owner)
        payload["avatar_url"] = _normalize_spotlight_avatar_url(payload.get("avatar_url"))
        payload = {k: v for k, v in payload.items() if v is not None}
        cards.append(ProducerProfile(**payload))
    return cards


async def _underground_cards() -> list[ProducerProfile]:
    """Visible Underground profiles in the admin's order, cached briefly (Spotlight loads them on every visit)."""
    now = time.monotonic()
    cached = _underground_cards_cache.get("cards")
    if cached is not None and now - _underground_cards_cache["at"] < UNDERGROUND_CACHE_SECONDS:
        return cached
    docs = await db[underground_service.PROFILES].find({"hidden": {"$ne": True}}, {"_id": 0}).to_list(100)
    cards = await _underground_card_models(docs)
    _underground_cards_cache.update({"at": now, "cards": cards})
    return cards


async def _underground_by_slug(slug: str) -> dict:
    doc = await db[underground_service.PROFILES].find_one(
        {"slug": (slug or "").strip().lower(), "hidden": {"$ne": True}}, {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="That producer page doesn't exist.")
    return doc


@api_router.get("/underground")
async def list_underground_producers():
    return {"producers": [card.model_dump(mode="json") for card in await _underground_cards()]}


@api_router.get("/underground/{slug}")
async def get_underground_producer(slug: str):
    doc = await _underground_by_slug(slug)
    cards = await _underground_card_models([doc])
    return {"profile": cards[0].model_dump(mode="json")}


@api_router.get("/underground/{slug}/claim")
async def get_my_underground_claim(slug: str, current_user: dict = Depends(get_current_user)):
    doc = await _underground_by_slug(slug)
    claim = await db[underground_service.CLAIMS].find_one(
        {"profile_id": doc["id"], "user_id": current_user["id"]}, {"_id": 0}, sort=[("created_at", -1)]
    )
    return {
        "claim": underground_service.public_claim(claim),
        "owns": doc.get("claimed_by") == current_user["id"],
    }


@api_router.post("/underground/{slug}/claim")
async def claim_underground_producer(
    slug: str, request: UndergroundClaimRequest, current_user: dict = Depends(get_current_user)
):
    """A producer asks to own the Underground profile made for them. The admin reviews every claim."""
    _enforce_action_rate_limit(
        f"underground_claim:{current_user['id']}", limit=5, window_seconds=3600,
        detail_message="Too many claim requests. Please try again later.",
    )
    doc = await _underground_by_slug(slug)
    if doc.get("claimed_by") == current_user["id"]:
        raise HTTPException(status_code=409, detail="This profile is already yours.")
    if doc.get("claimed_by"):
        raise HTTPException(status_code=409, detail="This profile has already been claimed.")
    owns_other = await db[underground_service.PROFILES].find_one({"claimed_by": current_user["id"]}, {"_id": 0, "id": 1})
    if owns_other:
        raise HTTPException(status_code=409, detail="Your account already owns an Underground profile.")
    pending = await db[underground_service.CLAIMS].find_one(
        {"profile_id": doc["id"], "user_id": current_user["id"], "status": "pending"}, {"_id": 0}
    )
    if pending:
        return {"claim": underground_service.public_claim(pending)}
    claim = {
        "id": uuid.uuid4().hex,
        "profile_id": doc["id"],
        "slug": doc.get("slug"),
        "user_id": current_user["id"],
        "username": current_user.get("username"),
        "message": request.message,
        "proof_url": request.proof_url,
        "status": "pending",
        "note": None,
        "created_at": datetime.now(timezone.utc),
    }
    await db[underground_service.CLAIMS].insert_one(dict(claim))
    return {"claim": underground_service.public_claim(claim)}


async def _admin_underground_view(doc: dict) -> dict:
    owner_name = None
    if doc.get("claimed_by"):
        owner = await db.users.find_one({"id": doc["claimed_by"]}, {"_id": 0, "username": 1})
        owner_name = (owner or {}).get("username")
    pending = await db[underground_service.CLAIMS].count_documents({"profile_id": doc["id"], "status": "pending"})
    return underground_service.admin_view(doc, claimed_by_username=owner_name, pending_claims=pending)


async def _unique_underground_slug(wanted: str, *, exclude_id: Optional[str] = None) -> str:
    base = underground_slugify(wanted) or "producer"
    for n in range(0, 50):
        candidate = base if n == 0 else f"{base[:36]}-{n + 1}"
        query: dict[str, Any] = {"slug": candidate}
        if exclude_id:
            query["id"] = {"$ne": exclude_id}
        if not await db[underground_service.PROFILES].find_one(query, {"_id": 0, "id": 1}):
            return candidate
    return f"{base[:30]}-{uuid.uuid4().hex[:6]}"


def _underground_fields(request: UndergroundProfileUpdate) -> dict:
    fields = request.model_dump(exclude_unset=True, exclude={"slug"})
    if "samples" in fields and fields["samples"] is not None:
        fields["samples"] = [{"title": s["title"] or "Beat", "url": s["url"]} for s in fields["samples"]]
    return {k: v for k, v in fields.items() if v is not None}


@api_router.get("/admin/underground")
async def admin_list_underground(current_user: dict = Depends(get_current_user)):
    _require_admin(current_user)
    docs = await db[underground_service.PROFILES].find({}, {"_id": 0}).to_list(500)
    docs.sort(key=underground_service.sort_key)
    owner_ids = [d["claimed_by"] for d in docs if d.get("claimed_by")]
    owners = {
        u["id"]: u.get("username")
        for u in await db.users.find({"id": {"$in": owner_ids}}, {"_id": 0, "id": 1, "username": 1}).to_list(len(owner_ids) or 1)
    } if owner_ids else {}
    pending_rows = await db[underground_service.CLAIMS].find({"status": "pending"}, {"_id": 0, "profile_id": 1}).to_list(1000)
    pending_by_profile: dict[str, int] = {}
    for row in pending_rows:
        pending_by_profile[row.get("profile_id")] = pending_by_profile.get(row.get("profile_id"), 0) + 1
    return {
        "profiles": [
            underground_service.admin_view(
                d, claimed_by_username=owners.get(d.get("claimed_by")), pending_claims=pending_by_profile.get(d["id"], 0)
            )
            for d in docs
        ],
        "claims_pending": len(pending_rows),
    }


@api_router.post("/admin/underground")
async def admin_create_underground(request: UndergroundProfileCreate, current_user: dict = Depends(get_current_user)):
    _require_admin(current_user)
    now = datetime.now(timezone.utc)
    doc = {
        "id": uuid.uuid4().hex,
        "slug": await _unique_underground_slug(request.slug or request.username),
        "avatar_url": "", "banner_url": "", "bio": "", "social_links": {}, "tags": [],
        "top_beat_url": "", "samples": [], "hidden": False, "position": 0,
        **_underground_fields(request),
        "claimed_by": None,
        "created_by": current_user["id"],
        "created_at": now,
        "updated_at": now,
    }
    await db[underground_service.PROFILES].insert_one(dict(doc))
    _invalidate_underground_cache()
    return await _admin_underground_view(doc)


@api_router.patch("/admin/underground/{profile_id}")
async def admin_update_underground(
    profile_id: str, request: UndergroundProfileUpdate, current_user: dict = Depends(get_current_user)
):
    _require_admin(current_user)
    doc = await db[underground_service.PROFILES].find_one({"id": profile_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Profile not found.")
    fields = _underground_fields(request)
    if doc.get("claimed_by"):
        blocked = set(fields) - underground_service.CLAIMED_ADMIN_FIELDS
        if blocked or request.slug is not None:
            raise HTTPException(status_code=409, detail="This producer claimed their profile, so they edit it now. You can still hide it or move it.")
    if request.slug is not None and request.slug != doc.get("slug"):
        fields["slug"] = await _unique_underground_slug(request.slug or fields.get("username") or doc.get("username"), exclude_id=profile_id)
    fields["updated_at"] = datetime.now(timezone.utc)
    await db[underground_service.PROFILES].update_one({"id": profile_id}, {"$set": fields})
    doc.update(fields)
    _invalidate_underground_cache()
    return await _admin_underground_view(doc)


@api_router.delete("/admin/underground/{profile_id}")
async def admin_delete_underground(profile_id: str, current_user: dict = Depends(get_current_user)):
    _require_admin(current_user)
    result = await db[underground_service.PROFILES].delete_one({"id": profile_id})
    if not getattr(result, "deleted_count", 0):
        raise HTTPException(status_code=404, detail="Profile not found.")
    await db[underground_service.CLAIMS].delete_many({"profile_id": profile_id, "status": "pending"})
    _invalidate_underground_cache()
    return {"ok": True}


@api_router.post("/admin/underground/image")
async def admin_underground_image(
    file: UploadFile = File(...),
    kind: str = Form("avatar"),
    crop_x: Optional[float] = Form(None),
    crop_y: Optional[float] = Form(None),
    crop_w: Optional[float] = Form(None),
    crop_h: Optional[float] = Form(None),
    current_user: dict = Depends(get_current_user),
):
    """Shrink a picture for an Underground profile and return it as a data URL (saved with the profile).
    A banner can carry the crop picked in the banner cropper."""
    _require_admin(current_user)
    if kind not in {"avatar", "banner"}:
        raise HTTPException(status_code=400, detail="kind must be avatar or banner.")
    if file.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=400, detail="Invalid image type. Use JPG, PNG, or WEBP.")
    crop = _banner_crop_from_form(crop_x, crop_y, crop_w, crop_h) if kind == "banner" else None
    max_size = BANNER_MAX_BYTES if kind == "banner" else 4 * 1024 * 1024
    image_bytes = await file.read(max_size + 1)
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty image file.")
    if len(image_bytes) > max_size:
        raise HTTPException(status_code=400, detail=f"Image too large. Max size is {max_size // (1024 * 1024)}MB.")
    if kind == "avatar":
        url = _image_data_url_from_bytes(image_bytes, max_dimensions=(256, 256), fit="cover", quality=80)
    else:
        url = _banner_url_from_bytes(image_bytes, crop)
    return {"url": url}


@api_router.get("/admin/underground/claims")
async def admin_list_underground_claims(status: str = "pending", current_user: dict = Depends(get_current_user)):
    _require_admin(current_user)
    if status == "all":
        query: dict[str, Any] = {}
    elif status in underground_service.CLAIM_STATUSES:
        query = {"status": status}
    else:
        raise HTTPException(status_code=400, detail="Status must be pending, approved, rejected or all.")
    direction = 1 if status == "pending" else -1
    claims = await db[underground_service.CLAIMS].find(query, {"_id": 0}).sort("created_at", direction).to_list(200)
    profile_ids = list({c.get("profile_id") for c in claims})
    user_ids = list({c.get("user_id") for c in claims})
    profiles = {
        p["id"]: p for p in await db[underground_service.PROFILES].find(
            {"id": {"$in": profile_ids}}, {"_id": 0, "id": 1, "slug": 1, "username": 1, "avatar_url": 1}
        ).to_list(len(profile_ids) or 1)
    } if profile_ids else {}
    users = {
        u["id"]: u for u in await db.users.find(
            {"id": {"$in": user_ids}}, {"_id": 0, "id": 1, "username": 1, "email": 1}
        ).to_list(len(user_ids) or 1)
    } if user_ids else {}
    return {
        "claims": [
            underground_service.admin_claim(c, profile=profiles.get(c.get("profile_id")), user=users.get(c.get("user_id")))
            for c in claims
        ]
    }


@api_router.post("/admin/underground/claims/{claim_id}/review")
async def admin_review_underground_claim(
    claim_id: str, request: UndergroundClaimReview, current_user: dict = Depends(get_current_user)
):
    """Approve or reject a claim. Approving links the profile to the producer's account."""
    _require_admin(current_user)
    action = (request.action or "").strip().lower()
    if action not in {"approve", "reject"}:
        raise HTTPException(status_code=400, detail="Action must be 'approve' or 'reject'.")
    claim = await db[underground_service.CLAIMS].find_one({"id": claim_id}, {"_id": 0})
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")
    if claim.get("status") != "pending":
        raise HTTPException(status_code=409, detail="This claim was already reviewed.")
    now = datetime.now(timezone.utc)
    note = (request.note or "").strip() or None
    user_id = claim.get("user_id")

    if action == "approve":
        doc = await db[underground_service.PROFILES].find_one({"id": claim.get("profile_id")}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="That profile was deleted.")
        if doc.get("claimed_by") and doc["claimed_by"] != user_id:
            raise HTTPException(status_code=409, detail="This profile was already claimed by someone else.")
        user_doc = await db.users.find_one({"id": user_id, "deleted": {"$ne": True}}, {"_id": 0, "id": 1, "username": 1})
        if not user_doc:
            raise HTTPException(status_code=409, detail="That account no longer exists.")
        owns_other = await db[underground_service.PROFILES].find_one(
            {"claimed_by": user_id, "id": {"$ne": doc["id"]}}, {"_id": 0, "id": 1}
        )
        if owns_other:
            raise HTTPException(status_code=409, detail="That account already owns another Underground profile.")
        # Only link it if nobody else got there first.
        linked = await db[underground_service.PROFILES].update_one(
            {"id": doc["id"], "$or": [{"claimed_by": None}, {"claimed_by": {"$exists": False}}, {"claimed_by": user_id}]},
            {"$set": {"claimed_by": user_id, "claimed_at": now, "updated_at": now}},
        )
        if not getattr(linked, "matched_count", 0):
            raise HTTPException(status_code=409, detail="This profile was already claimed by someone else.")
        own = await db.producer_profiles.find_one({"user_id": user_id}, {"_id": 0}) or {}
        updates = underground_service.claim_profile_updates(doc, own)
        updates.update({
            "verification_status": "approved",
            "verification_note": "Claimed their Underground profile.",
            "verified_at": now,
            "underground_slug": doc.get("slug"),
            "updated_at": now,
        })
        await db.producer_profiles.update_one(
            {"user_id": user_id},
            {"$set": updates, "$setOnInsert": {"user_id": user_id, "username": user_doc.get("username"), "created_at": now}},
            upsert=True,
        )
        top_beat_url = underground_service.needs_top_beat(doc, own)
        if top_beat_url:
            try:
                await _apply_top_beat_url_from_profile_form(user_id, top_beat_url)
            except Exception as exc:
                logging.warning(f"Underground claim top beat copy failed for {user_id}: {exc}")
        await db[underground_service.CLAIMS].update_many(
            {"profile_id": doc["id"], "status": "pending", "id": {"$ne": claim_id}},
            {"$set": {"status": "rejected", "note": "Another claim for this profile was approved.", "reviewed_at": now}},
        )
        await db.producer_stats_cache.delete_many({"user_id": user_id})
        await _patch_spotlight_cache_profile(user_id)

    await db[underground_service.CLAIMS].update_one(
        {"id": claim_id},
        {"$set": {"status": "approved" if action == "approve" else "rejected", "note": note,
                  "reviewed_at": now, "reviewed_by": current_user["id"]}},
    )
    _invalidate_underground_cache()
    claim.update({"status": "approved" if action == "approve" else "rejected", "note": note, "reviewed_at": now})
    return {"claim": underground_service.public_claim(claim)}


# ============ Feedback: bug reports and feature ideas ============

class LaunchFeedbackRequest(BaseModel):
    worked: str = Field(default="", max_length=1000)
    improve: str = Field(default="", max_length=1000)
    broken: str = Field(default="", max_length=1000)


async def _launch_feedback_user(current_user: dict) -> dict:
    user = await db.users.find_one({"id": current_user["id"]})
    if not user or not user.get("launch_week_granted_at"):
        raise HTTPException(status_code=403, detail="This survey is for launch-week recipients.")
    return user


@api_router.get("/feedback/launch-week")
async def launch_feedback_status(current_user: dict = Depends(get_current_user)):
    user = await db.users.find_one({"id": current_user["id"]}) or {}
    if not user.get("launch_week_granted_at") or user.get("launch_feedback_dismissed"):
        return {"eligible": False}
    granted = rewards_service._parse_time(user.get("launch_week_granted_at"))
    # Give new signups a day to try the product before asking for an opinion.
    if not granted or datetime.now(timezone.utc) - granted < timedelta(days=1):
        return {"eligible": False}
    sent = await db.feedback.find_one({"_id": f"launch-week:{current_user['id']}"}, {"_id": 1})
    return {"eligible": not bool(sent)}


@api_router.post("/feedback/launch-week/dismiss")
async def dismiss_launch_feedback(current_user: dict = Depends(get_current_user)):
    await _launch_feedback_user(current_user)
    await db.users.update_one({"id": current_user["id"]}, {"$set": {"launch_feedback_dismissed": True}})
    return {"ok": True}


@api_router.post("/feedback/launch-week")
async def send_launch_feedback(req: LaunchFeedbackRequest, current_user: dict = Depends(get_current_user)):
    user = await _launch_feedback_user(current_user)
    answers = {key: getattr(req, key).strip() for key in ("worked", "improve", "broken")}
    if len("".join(answers.values())) < 5:
        raise HTTPException(status_code=422, detail="Please share at least five characters of feedback.")
    _enforce_action_rate_limit(f"feedback:{current_user['id']}", limit=10, window_seconds=3600,
                               detail_message="Thanks, that's plenty for now. Try again in a bit.")
    feedback_id = f"launch-week:{current_user['id']}"
    labels = {"worked": "What worked well", "improve": "What could be better", "broken": "What broke or needs fixing"}
    doc = {
        "id": feedback_id, "user_id": current_user["id"], "username": user.get("username"),
        "kind": "bug" if answers["broken"] else "idea", "source": "launch_week",
        "answers": answers, "message": "\n\n".join(f"{labels[k]}:\n{v}" for k, v in answers.items() if v),
        "screen": "Free Plus week feedback", "platform": "web", "status": "new", "created_at": _safe_iso_now(),
    }
    # Mongo's unique _id makes retries and submissions from multiple tabs idempotent.
    await db.feedback.update_one({"_id": feedback_id}, {"$setOnInsert": doc}, upsert=True)
    return {"ok": True, "id": feedback_id}


class FeedbackRequest(BaseModel):
    kind: Literal["bug", "idea"]
    message: str = Field(min_length=5, max_length=4000)
    # Where it happened, filled in by the app (a screen name, not a URL).
    screen: Optional[str] = Field(default=None, max_length=80)
    app_version: Optional[str] = Field(default=None, max_length=40)
    platform: Optional[str] = Field(default=None, max_length=20)
    device: Optional[str] = Field(default=None, max_length=120)


class ContactRequest(BaseModel):
    """Public Contact form — delivered with the same SMTP/SendGrid path as Beat of the Week."""
    name: str = Field(min_length=1, max_length=80)
    email: str = Field(min_length=3, max_length=254)
    message: str = Field(min_length=10, max_length=4000)


class FeedbackUpdateRequest(BaseModel):
    status: Literal["new", "planned", "fixed", "closed"]


@api_router.post("/feedback")
async def send_feedback(req: FeedbackRequest, current_user: dict = Depends(get_current_user)):
    """Report a bug or suggest a feature. Admins read them in the app."""
    _enforce_action_rate_limit(
        f"feedback:{current_user['id']}", limit=10, window_seconds=3600,
        detail_message="Thanks, that's plenty for now. Try again in a bit.",
    )
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "username": current_user.get("username"),
        "kind": req.kind,
        "message": req.message.strip(),
        "screen": (req.screen or "").strip() or None,
        "app_version": req.app_version,
        "platform": req.platform,
        "device": req.device,
        "status": "new",
        "created_at": _safe_iso_now(),
    }
    await db.feedback.insert_one(doc)
    return {"ok": True, "id": doc["id"]}


@api_router.get("/contact")
async def contact_info():
    """Public Contact page: the inbox Beat of the Week replies land in, and whether the form can send."""
    email = (CONTACT_EMAIL or "").strip()
    return {
        "email": email if "@" in email else None,
        "form_enabled": _email_sending_configured() and "@" in email,
    }


@api_router.post("/contact")
async def send_contact(req: ContactRequest, request: Request):
    """Public Contact form. Uses the same SMTP/SendGrid sender as Beat of the Week congrats emails."""
    await _check_rate_limit_persistent(f"contact:{_client_ip(request)}", 5, 3600)
    to_email = (CONTACT_EMAIL or "").strip()
    if not to_email or "@" not in to_email:
        raise HTTPException(status_code=503, detail="Contact email isn't set up yet. Try again later.")
    if not _email_sending_configured():
        raise HTTPException(status_code=503, detail="Email sending isn't set up on the server yet.")
    try:
        from_email = _normalize_email(req.email)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if not from_email:
        raise HTTPException(status_code=422, detail="Enter a valid email address.")
    name = " ".join((req.name or "").split()).strip() or "Visitor"
    body = (req.message or "").strip()
    subject = f"SendMyBeat contact: {name}"
    text = (
        f"Name: {name}\n"
        f"Reply-to: {from_email}\n"
        f"\n{body}\n"
    )
    sent = await _send_account_email(to_email, subject, text, reply_to=from_email)
    if not sent:
        raise HTTPException(status_code=502, detail="Couldn't send that message. Email us directly or try again later.")
    return {"ok": True}


@api_router.get("/feedback/mine")
async def my_feedback(current_user: dict = Depends(get_current_user)):
    """What you've sent and where it stands."""
    docs = await db.feedback.find(
        {"user_id": current_user["id"]},
        {"_id": 0, "id": 1, "kind": 1, "message": 1, "status": 1, "created_at": 1},
    ).sort("created_at", -1).to_list(50)
    return {"items": docs}


@api_router.get("/admin/feedback")
async def list_feedback(status: str = "open", kind: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """Admins: bug reports and ideas, newest first. `open` means new or planned; `kind` is bug or idea."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Only admins can read feedback.")
    query: dict[str, Any] = {}
    if status == "open":
        query["status"] = {"$in": ["new", "planned"]}
    elif status in {"new", "planned", "fixed", "closed"}:
        query["status"] = status
    if kind in {"bug", "idea"}:
        query["kind"] = kind
    docs = await db.feedback.find(query, {"_id": 0}).sort("created_at", -1).to_list(200)
    return {"items": docs}


@api_router.get("/admin/inbox/summary")
async def admin_inbox_summary(current_user: dict = Depends(get_current_user)):
    """Admins: how many bug reports, ideas and verification requests are waiting, for the tab counts."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access required.")
    open_statuses = {"$in": ["new", "planned"]}
    bugs_new, bugs_open, ideas_new, ideas_open, verification_pending = await asyncio.gather(
        db.feedback.count_documents({"kind": "bug", "status": "new"}),
        db.feedback.count_documents({"kind": "bug", "status": open_statuses}),
        db.feedback.count_documents({"kind": "idea", "status": "new"}),
        db.feedback.count_documents({"kind": "idea", "status": open_statuses}),
        db.producer_profiles.count_documents({"verification_status": "pending"}),
    )
    underground_pending = await db[underground_service.CLAIMS].count_documents({"status": "pending"})
    return {
        "bugs": {"new": bugs_new, "open": bugs_open},
        "ideas": {"new": ideas_new, "open": ideas_open},
        "verification": {"pending": verification_pending},
        "underground": {"pending": underground_pending},
    }


@api_router.patch("/admin/feedback/{feedback_id}")
async def update_feedback(feedback_id: str, req: FeedbackUpdateRequest, current_user: dict = Depends(get_current_user)):
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Only admins can update feedback.")
    result = await db.feedback.update_one(
        {"id": feedback_id},
        {"$set": {"status": req.status, "updated_at": _safe_iso_now(), "updated_by": current_user["id"]}},
    )
    if not getattr(result, "matched_count", 0):
        raise HTTPException(status_code=404, detail="Feedback not found.")
    return {"ok": True}


# ============ Beat Fixes Route ============
@api_router.post("/beat/fix")
async def fix_beat(request: BeatFixRequest, current_user: dict = Depends(get_current_user)):
    """Create a background job for beat fixes."""
    try:
        await _ensure_pro_user(current_user, "Beat fix")
        await _guard_heavy_feature(current_user=current_user, feature_key="beat_fix", job_type="beat_fix")
        _enforce_action_rate_limit(
            f"beat_fix:{current_user['id']}",
            limit=8,
            window_seconds=600,
            detail_message="Too many beat fix requests. Please wait a few minutes.",
        )
        job_doc = await _queue_paid_job(
            current_user=current_user,
            job_type="beat_fix",
            payload=request.model_dump(),
            message="Queued beat fix job.",
            feature_name="fixes",
        )
        return {"success": True, "queued": True, "message": "Beat fix queued.", "job": _sanitize_upload_job_doc(job_doc)}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Beat fix queueing error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to queue beat fix. Please try again.")


# ============ Thumbnail Checker Route ============
@api_router.post("/beat/thumbnail-check")
async def check_thumbnail(
    request: Request,
    file: UploadFile | None = File(default=None),
    image_file_id: str = Form(""),
    title: str = Form(""),
    tags: str = Form(""),
    description: str = Form(""),
    llm_provider: Optional[str] = Form(None),
    current_user: dict = Depends(get_current_user),
):
    """Create a background job for thumbnail checking."""
    try:
        await _guard_heavy_feature(current_user=current_user, feature_key="thumbnail_check", job_type="thumbnail_check")
        _enforce_action_rate_limit(
            f"thumbnail_check:{current_user['id']}",
            limit=THUMBNAIL_CHECK_LIMIT_PER_10_MIN,
            window_seconds=600,
            detail_message="You've checked a lot of thumbnails. Please wait a few minutes.",
        )

        if not title.strip() or not tags.strip() or not description.strip():
            raise HTTPException(
                status_code=400,
                detail="Title, tags, and description are required for thumbnail checks."
            )

        image_bytes_b64 = ""
        image_mime = "image/jpeg"
        safe_image_file_id = image_file_id.strip()

        if file is not None and getattr(file, "filename", None):
            allowed_types = {"image/jpeg", "image/png", "image/webp"}
            if file.content_type not in allowed_types:
                raise HTTPException(status_code=400, detail="Invalid image type. Use JPG, PNG, or WEBP.")
            image_bytes = await file.read(MAX_THUMBNAIL_CHECK_BYTES + 1)
            if not image_bytes:
                raise HTTPException(status_code=400, detail="No image provided for thumbnail check.")
            if len(image_bytes) > MAX_THUMBNAIL_CHECK_BYTES:
                raise HTTPException(
                    status_code=400,
                    detail=f"Image is too large. Max size is {MAX_THUMBNAIL_CHECK_BYTES // (1024 * 1024)}MB.",
                )
            image_bytes_b64 = base64.b64encode(image_bytes).decode("utf-8")
            image_mime = file.content_type or image_mime
        elif safe_image_file_id:
            upload = await db.uploads.find_one({"id": safe_image_file_id, "user_id": current_user["id"], "file_type": "image"})
            if not upload:
                raise HTTPException(status_code=404, detail="Referenced image file not found.")
        else:
            raise HTTPException(status_code=400, detail="No image provided for thumbnail check.")

        payload = {
            "image_file_id": safe_image_file_id,
            "image_bytes_b64": image_bytes_b64,
            "image_mime": image_mime,
            "title": title,
            "tags": tags,
            "description": description,
            "llm_provider": llm_provider,
        }
        job_doc = await _create_background_job(
            current_user=current_user,
            job_type="thumbnail_check",
            payload=payload,
            message="Queued thumbnail analysis job.",
        )
        return {"success": True, "queued": True, "message": "Thumbnail check queued.", "job": _sanitize_upload_job_doc(job_doc)}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Thumbnail check queueing error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to queue thumbnail check. Please try again.")


@lru_cache(maxsize=16)
def _youtube_watermark_spec_cached(width: int, height: int) -> dict[str, Any]:
    return watermark_service.watermark_spec(
        width, height, font_file=YOUTUBE_WATERMARK_FONT_FILE, text=YOUTUBE_WATERMARK_TEXT,
    )


@api_router.get("/youtube/watermark-spec")
async def youtube_watermark_spec(width: int, height: int):
    """Watermark geometry and text picture for one output size, for the browser to draw into
    visualizer videos (then the server can copy the video instead of re-encoding it)."""
    if not (16 <= width <= 4096 and 16 <= height <= 4096):
        raise HTTPException(status_code=400, detail="width and height must be between 16 and 4096.")
    # Geometry for the size the server will actually output. When the server scales the video
    # (YOUTUBE_RENDER_MAX_HEIGHT), the sizes differ and the browser leaves the watermark to it.
    out_w, out_h = _resolve_youtube_render_dimensions({"target_w": int(width), "target_h": int(height)})
    spec = await asyncio.to_thread(_youtube_watermark_spec_cached, out_w, out_h)
    return {"spec": spec}


# ============ YouTube Upload Routes ============
@api_router.post("/youtube/upload")
async def upload_to_youtube(
    title: str = Form(...),
    description_id: Optional[str] = Form(None),
    tags_id: str = Form(None),
    tags: Optional[str] = Form(None),
    quick_upload: bool = Form(False),
    privacy_status: str = Form("public"),
    audio_file_id: str = Form(...),
    image_file_id: str = Form(...),
    description_override: Optional[str] = Form(None),
    aspect_ratio: str = Form("16:9"),
    image_scale: float = Form(1.0),
    image_scale_x: Optional[float] = Form(None),
    image_scale_y: Optional[float] = Form(None),
    image_pos_x: float = Form(0.0),
    image_pos_y: float = Form(0.0),
    image_rotation: float = Form(0.0),
    background_color: str = Form("black"),
    remove_watermark: bool = Form(False),
    render_fps: str = Form(str(YOUTUBE_RENDER_FPS_DEFAULT)),
    visualizer_enabled: bool = Form(False),
    visualizer_settings: Optional[str] = Form(None),
    image_flip_h: bool = Form(False),
    image_flip_v: bool = Form(False),
    image_pos_mode: str = Form("art"),
    visualizer_style: Optional[str] = Form(None),
    publish_at: Optional[str] = Form(None),
    playlist_mode: Optional[str] = Form(None),
    thumbnail_file_id: Optional[str] = Form(None),
    default_language: Optional[str] = Form(None),
    current_user: dict = Depends(get_current_user)
):
    """Create a persisted YouTube upload job and return immediately."""
    try:
        safe_render_fps = _normalize_render_fps(render_fps)
        await _guard_heavy_feature(current_user=current_user, feature_key="youtube_upload", job_type="youtube_upload")
        _enforce_action_rate_limit(
            f"youtube_upload:{current_user['id']}",
            limit=6,
            window_seconds=900,
            detail_message="Too many YouTube upload requests. Please wait a bit before starting another one.",
        )
        active_job = await _find_active_youtube_upload_job(current_user=current_user)
        if active_job:
            return {
                "success": True,
                "queued": True,
                "message": "A YouTube upload is already running. Waiting for the existing job to finish.",
                "job": _sanitize_upload_job_doc(active_job),
            }
        if await _youtube_upload_slots_full():
            raise HTTPException(status_code=429, detail=YOUTUBE_DAILY_UPLOADS_USED_MESSAGE)
        logging.info(f"Queueing YouTube upload for user {current_user['id']}")
        payload = await _build_youtube_upload_job_payload(
            current_user=current_user,
            title=title,
            description_id=description_id or "",
            tags_id=tags_id,
            privacy_status=privacy_status,
            audio_file_id=audio_file_id,
            image_file_id=image_file_id,
            description_override=description_override,
            aspect_ratio=aspect_ratio,
            image_scale=image_scale,
            image_scale_x=image_scale_x,
            image_scale_y=image_scale_y,
            image_pos_x=image_pos_x,
            image_pos_y=image_pos_y,
            image_rotation=image_rotation,
            background_color=background_color,
            remove_watermark=remove_watermark,
            render_fps=safe_render_fps,
            visualizer_enabled=visualizer_enabled,
            visualizer_settings_json=visualizer_settings,
            image_flip_h=image_flip_h,
            image_flip_v=image_flip_v,
            image_pos_mode=image_pos_mode,
            visualizer_style=visualizer_style,
            publish_at=publish_at,
            playlist_mode=playlist_mode,
            thumbnail_file_id=thumbnail_file_id,
            default_language=default_language,
            # Typed tags (JSON array). With a saved tag run picked too, they go in front of its tags.
            tags=_parse_free_uploader_tags(tags) or None,
            quick_upload=quick_upload,
        )
        job_doc = await _create_youtube_upload_job(current_user=current_user, payload=payload)
        logger.info(
            "YouTube upload job queued id=%s user_id=%s render_fps=%s",
            job_doc.get("id"),
            current_user["id"],
            safe_render_fps,
        )
        return {
            "success": True,
            "queued": True,
            "message": "Upload queued. Rendering and YouTube upload will continue in the background.",
            "job": _sanitize_upload_job_doc(job_doc),
        }
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"YouTube upload queueing error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to queue YouTube upload. Please try again.")


@api_router.get("/youtube/upload-jobs/{job_id}")
async def get_youtube_upload_job(job_id: str, current_user: dict = Depends(get_current_user)):
    job = await db.upload_jobs.find_one({"id": job_id, "user_id": current_user["id"], "type": "youtube_upload"})
    if not job:
        raise HTTPException(status_code=404, detail="Upload job not found")
    return {"success": True, "job": _sanitize_upload_job_doc(job)}


class UploadJobDetailsUpdate(BaseModel):
    """Title, description and tags of an upload job that hasn't reached YouTube. A field left out is kept."""
    title: Optional[str] = Field(default=None, max_length=1000)
    # The full description text, same as the upload route's description_override.
    description: Optional[str] = Field(default=None, max_length=20000)
    # A tag run id; an empty string clears the tags.
    tags_id: Optional[str] = Field(default=None, max_length=200)


def _upload_job_details(payload: dict) -> dict:
    return {
        "title": payload.get("title") or "",
        "description": payload.get("description") or "",
        "tags_id": payload.get("tags_id") or "",
        "tags": [tag for tag in (payload.get("tags") or []) if isinstance(tag, str)],
    }


def _upload_job_details_editable(job: dict) -> bool:
    return (
        job.get("status") in {"queued", "processing"}
        and job.get("stage") not in UPLOAD_JOB_DETAILS_LOCKED_STAGES
        and not job.get("cancel_requested")
    )


@api_router.patch("/youtube/upload-jobs/{job_id}/details")
async def update_youtube_upload_job_details(
    job_id: str,
    request: UploadJobDetailsUpdate,
    current_user: dict = Depends(get_current_user),
):
    """Change the title, description or tags while the video renders, until it starts going to YouTube."""
    owner_query = {"id": job_id, "user_id": current_user["id"], "type": "youtube_upload"}
    job = await db.upload_jobs.find_one(owner_query, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Upload job not found")
    if not _upload_job_details_editable(job):
        raise HTTPException(status_code=409, detail=UPLOAD_JOB_DETAILS_SENT_MESSAGE)

    payload = job.get("payload") or {}
    sent = request.model_fields_set
    updates: dict[str, Any] = {}
    if "title" in sent and request.title is not None:
        safe_title = request.title.strip()
        if not safe_title:
            raise HTTPException(status_code=400, detail="Title is required.")
        if len(safe_title) > UPLOAD_JOB_TITLE_LIMIT:
            raise HTTPException(status_code=400, detail=f"Title can be at most {UPLOAD_JOB_TITLE_LIMIT} characters.")
        updates["payload.title"] = safe_title
    if "description" in sent and request.description is not None:
        safe_description = request.description.strip()
        if not safe_description and not payload.get("free_uploader") and not payload.get("quick_upload"):
            raise HTTPException(status_code=400, detail="Description content cannot be empty.")
        updates["payload.description"] = safe_description
    if "tags_id" in sent and request.tags_id is not None:
        safe_tags_id = request.tags_id.strip()
        clean_tags: list[str] = []
        if safe_tags_id:
            tags_doc = await db.tag_generations.find_one(
                {"id": safe_tags_id, "user_id": current_user["id"]},
                {"_id": 0},
            )
            if not tags_doc:
                raise HTTPException(status_code=404, detail="Referenced tag generation not found.")
            clean_tags = _merge_typed_and_run_tags(payload.get("typed_tags"), tags_doc.get("tags"))
        else:
            clean_tags = _clean_youtube_tags(payload.get("typed_tags"))
        updates["payload.tags_id"] = safe_tags_id
        updates["payload.tags"] = clean_tags

    if not updates:
        return {"success": True, "job": _sanitize_upload_job_doc(job), "details": _upload_job_details(payload)}

    now = _safe_iso_now()
    updates["details_updated_at"] = now
    updates["updated_at"] = now
    # One write, and only while the job still hasn't started going to YouTube. The worker flips the
    # stage to youtube_upload before it reads the details, so an edit either lands before that read
    # or is refused here.
    result = await db.upload_jobs.update_one(
        {
            **owner_query,
            "status": {"$in": ["queued", "processing"]},
            "stage": {"$nin": list(UPLOAD_JOB_DETAILS_LOCKED_STAGES)},
            "cancel_requested": {"$ne": True},
        },
        {"$set": updates},
    )
    if not int(getattr(result, "matched_count", 0) or 0):
        raise HTTPException(status_code=409, detail=UPLOAD_JOB_DETAILS_SENT_MESSAGE)

    updated = await db.upload_jobs.find_one(owner_query, {"_id": 0}) or job
    return {
        "success": True,
        "job": _sanitize_upload_job_doc(updated),
        "details": _upload_job_details(updated.get("payload") or {}),
    }


@api_router.get("/youtube/upload-jobs")
async def list_youtube_upload_jobs(limit: int = 10, current_user: dict = Depends(get_current_user)):
    safe_limit = max(1, min(int(limit or 10), 50))
    jobs = await db.upload_jobs.find(
        {"user_id": current_user["id"], "type": "youtube_upload"},
        {"_id": 0},
    ).sort("created_at", -1).limit(safe_limit).to_list(safe_limit)
    return {
        "success": True,
        "jobs": [_sanitize_upload_job_doc(job) for job in jobs],
    }


# ---- Free "upload MP3 to YouTube" tool ----------------------------------------------------
# Audio + a still image or GIF -> a 16:9 video on the producer's own channel. No upload credits;
# capped per account and site-wide each Pacific day (services/free_uploader.py).

FREE_UPLOADER_TITLE_MAX = 100
FREE_UPLOADER_DESCRIPTION_MAX = 5000
FREE_UPLOADER_TAGS_MAX = 100


def _free_uploader_user_cap_message(limit: int) -> str:
    noun = "upload" if limit == 1 else "uploads"
    return (
        f"You've used today's {limit} free {noun}. More open after midnight Pacific time, "
        "or upload now from the SendMyBeat Upload Studio with your upload credits."
    )


def _strip_youtube_angle_brackets(text: str) -> str:
    """YouTube refuses titles and descriptions with < or >."""
    return str(text or "").replace("<", "").replace(">", "")


def _parse_free_uploader_tags(raw: Any) -> list[str]:
    if not isinstance(raw, str) or not raw.strip():
        return []
    try:
        parsed = json.loads(raw)
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="tags must be a JSON array of strings.")
    if not isinstance(parsed, list) or not all(isinstance(tag, str) for tag in parsed):
        raise HTTPException(status_code=400, detail="tags must be a JSON array of strings.")
    return parsed[:FREE_UPLOADER_TAGS_MAX]


@api_router.get("/free-upload/status")
async def free_upload_status(current_user: dict = Depends(get_current_user)):
    """What the free uploader can do for this account today."""
    user_id = current_user["id"]
    limit = free_uploader_service.FREE_UPLOADER_DAILY_PER_USER
    used = await free_uploader_service.used_today(db, user_id)
    sub_status = await get_user_subscription_status(user_id)
    connection = await db.youtube_connections.find_one({"user_id": user_id}, {"_id": 0, "user_id": 1, "scopes": 1})
    if connection and _youtube_upload_scope_missing(connection.get("scopes")):
        connection = None  # Connected without upload permission: Connect asks for it.
    slots_full = await free_uploader_service.global_slots_full(db) or await _youtube_upload_slots_full()
    return {
        "daily_limit": limit,
        "used_today": used,
        "left_today": max(0, limit - used),
        "watermark": sub_status.get("plan") not in WATERMARK_REMOVAL_PLANS,
        "youtube_connected": bool(connection),
        "slots_full": bool(slots_full),
    }


@api_router.post("/free-upload/youtube")
async def free_upload_to_youtube(
    title: str = Form(""),
    description: Optional[str] = Form(None),
    tags: Optional[str] = Form(None),
    tag_set: Optional[str] = Form(None),
    privacy_status: str = Form("public"),
    audio_file_id: str = Form(""),
    image_file_id: str = Form(""),
    gif_fps: Optional[str] = Form(None),
    remove_watermark: bool = Form(False),
    current_user: dict = Depends(get_current_user),
):
    """Queue a free upload: audio + image/GIF to the producer's channel, no credits needed.
    remove_watermark is the uploader's switch; only Plus and Max may turn it on."""
    user_id = current_user["id"]
    reserved_day: str | None = None
    try:
        await _guard_heavy_feature(current_user=current_user, feature_key="youtube_upload", job_type="youtube_upload")
        _enforce_action_rate_limit(
            f"youtube_upload:{user_id}",
            limit=6,
            window_seconds=900,
            detail_message="Too many YouTube upload requests. Please wait a bit before starting another one.",
        )

        safe_title = _strip_youtube_angle_brackets(title if isinstance(title, str) else "").strip()
        if not safe_title:
            raise HTTPException(status_code=400, detail="Title is required.")
        if len(safe_title) > FREE_UPLOADER_TITLE_MAX:
            raise HTTPException(status_code=400, detail=f"Title must be {FREE_UPLOADER_TITLE_MAX} characters or fewer.")
        safe_description = _strip_youtube_angle_brackets(description if isinstance(description, str) else "").strip()
        if len(safe_description) > FREE_UPLOADER_DESCRIPTION_MAX:
            raise HTTPException(
                status_code=400, detail=f"Description must be {FREE_UPLOADER_DESCRIPTION_MAX} characters or fewer."
            )
        tag_list = _parse_free_uploader_tags(tags)

        if await _find_active_youtube_upload_job(current_user=current_user):
            raise HTTPException(status_code=429, detail="A YouTube upload is already running. Wait for it to finish.")
        limit = free_uploader_service.FREE_UPLOADER_DAILY_PER_USER
        if await free_uploader_service.used_today(db, user_id) >= limit:
            raise HTTPException(status_code=429, detail=_free_uploader_user_cap_message(limit))
        if await free_uploader_service.global_slots_full(db) or await _youtube_upload_slots_full():
            raise HTTPException(status_code=429, detail=YOUTUBE_DAILY_UPLOADS_USED_MESSAGE)

        # Validate everything (YouTube connection, files, visual type) before taking a slot.
        payload = await _build_youtube_upload_job_payload(
            current_user=current_user,
            title=safe_title,
            description_id="",
            tags_id=None,
            privacy_status=privacy_status,
            audio_file_id=audio_file_id,
            image_file_id=image_file_id,
            description_override=safe_description,
            aspect_ratio="16:9",
            image_scale=1.0,
            image_scale_x=None,
            image_scale_y=None,
            image_pos_x=0.0,
            image_pos_y=0.0,
            image_rotation=0.0,
            background_color="black",
            remove_watermark=remove_watermark is True,  # a direct call's Form default counts as off
            render_fps=YOUTUBE_RENDER_FPS_DEFAULT,
            visualizer_enabled=False,
            tags=tag_list,
            free_uploader=True,
            tag_set=tag_set,
            gif_fps=gif_fps,
        )

        now = datetime.now(timezone.utc)
        outcome = await free_uploader_service.try_use_free_upload(db, user_id, now)
        if outcome == free_uploader_service.USER_CAP:
            raise HTTPException(status_code=429, detail=_free_uploader_user_cap_message(limit))
        if outcome == free_uploader_service.GLOBAL_CAP:
            raise HTTPException(status_code=429, detail=YOUTUBE_DAILY_UPLOADS_USED_MESSAGE)
        if outcome != free_uploader_service.RESERVED:
            raise HTTPException(status_code=503, detail="Free uploads are unavailable right now. Please try again in a minute.")
        reserved_day = youtube_quota_service.quota_day(now)
        payload["free_upload_day"] = reserved_day

        job_doc = await _create_youtube_upload_job(current_user=current_user, payload=payload)
        reserved_day = None  # the job owns the slot now; a failed job gives it back
        used = await free_uploader_service.used_today(db, user_id, now)
        logger.info("Free YouTube upload job queued id=%s user_id=%s tag_set=%s", job_doc.get("id"), user_id, payload.get("tag_set"))
        return {
            "success": True,
            "job_id": job_doc.get("id"),
            "job": _sanitize_upload_job_doc(job_doc),
            "left_today": max(0, limit - used),
        }
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Free YouTube upload queueing error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to queue YouTube upload. Please try again.")
    finally:
        if reserved_day:
            await free_uploader_service.release_free_upload(db, user_id, reserved_day)


# ---- Pros: producers who made it on YouTube, and plans to copy their moves -------------------


class StylePlanRequest(BaseModel):
    moves: List[str] = Field(default_factory=list, max_length=12)


class StylePlanStepUpdate(BaseModel):
    done: bool


class PlanAssistRequest(BaseModel):
    # The description Upload Studio is using: a saved one by id, or a starter template's text.
    description_id: Optional[str] = Field(default=None, max_length=64)
    description: Optional[str] = Field(default=None, max_length=5000)


class ProOverrideUpdate(BaseModel):
    """Admin only. Empty string clears a field; a field left out is kept."""
    photo: Optional[str] = Field(default=None, max_length=1000)
    photo_credit: Optional[str] = Field(default=None, max_length=120)
    channel_id: Optional[str] = Field(default=None, max_length=40)


async def _my_uploads(user_id: str) -> list[dict]:
    """Your finished SendMyBeat uploads (title + when), newest first; no YouTube quota."""
    jobs = await db.upload_jobs.find(
        {"user_id": user_id, "type": "youtube_upload", "status": "succeeded"},
        {"_id": 0, "payload.title": 1, "completed_at": 1, "created_at": 1},
    ).sort("created_at", -1).to_list(50)
    return [
        {"title": (job.get("payload") or {}).get("title") or "", "published_at": job.get("completed_at") or job.get("created_at")}
        for job in jobs
    ]


async def _pro_channels() -> dict[str, dict]:
    """Channel data for every pro. The first visit fills it; after that it refreshes in the background daily."""
    channels = await pros_service.channels_by_pro(db)
    if len(channels) < len(pros_service.PROS):
        await pros_service.refresh_channels(db, _outcome_youtube_client())
        return await pros_service.channels_by_pro(db)
    wrong = [pro["id"] for pro in pros_service.PROS if pros_service.wrong_channel(pro, channels.get(pro["id"]))]
    if wrong:
        # A channel was re-pinned since the cache filled (e.g. Nick Mira's own channel): show it now.
        for pro_id in wrong:
            await pros_service.refresh_channels(db, _outcome_youtube_client(), force=True, only=pro_id)
        return await pros_service.channels_by_pro(db)
    if any(pros_service.is_stale(channel) for channel in channels.values()):
        asyncio.create_task(pros_service.refresh_channels(db, _outcome_youtube_client()))
    return channels


async def _has_pro_access(user_id: str) -> bool:
    return bool((await get_user_subscription_status(user_id)).get("pro_access"))


# What a pro's page shows without Pro: who they are and why they blew up. Their story, moves,
# uploads and channel stay behind the paywall.
_PRO_TEASER_FIELDS = ("id", "name", "group", "tagline", "sound", "photo", "photo_credit", "photo_source", "cover", "verified", "claimed_by", "why")


def _pro_teaser(full: dict) -> dict:
    return {
        **{key: full.get(key) for key in _PRO_TEASER_FIELDS},
        "subscribers": None,
        "total_views": None,
        "channel_url": None,
        "channel_title": None,
        "banner": None,
        "match": None,
        "story": [],
        "notable": [],
        "moves": [],
        "sources": [],
        "latest_uploads": [],
        "patterns": None,
        "breakdown": None,
        "locked": True,
    }


async def _plan_with_progress(user_id: str) -> Optional[dict]:
    plan = await db[pros_service.PLANS].find_one({"user_id": user_id}, {"_id": 0})
    if not plan:
        return None
    return _serialize_for_cache(pros_service.plan_progress(plan, await _my_uploads(user_id)))


@api_router.get("/pros")
async def list_pros(current_user: dict = Depends(get_current_user)):
    channels = await _pro_channels()
    overrides = await pros_service.overrides_by_pro(db)
    if not await _has_pro_access(current_user["id"]):
        # Without Pro the gallery is a preview: names, pictures and why they blew up.
        return {
            "pros": [
                _pro_teaser({**pros_service.card(pro, channels.get(pro["id"]), overrides.get(pro["id"])), "why": pro.get("why")})
                for pro in pros_service.PROS
            ],
            "locked": True,
        }
    you = pros_service.title_patterns(await _my_uploads(current_user["id"]))
    cards = []
    for pro in pros_service.PROS:
        channel = channels.get(pro["id"]) or {}
        them = pros_service.title_patterns(channel.get("uploads") or [])
        cards.append({
            **pros_service.card(pro, channel, overrides.get(pro["id"])),
            "why": pro.get("why"),
            "match": pros_service.style_match(pro, them, you)["match"],
        })
    return {"pros": cards}


@api_router.get("/pros/plan")
async def get_style_plan(current_user: dict = Depends(get_current_user)):
    # A plan stays saved if your Pro lapses, but you only see and work on it with Pro.
    if not await _has_pro_access(current_user["id"]):
        return {"plan": None, "locked": True}
    return {"plan": await _plan_with_progress(current_user["id"])}


@api_router.patch("/pros/plan/steps/{step_id}")
async def update_style_plan_step(step_id: str, request: StylePlanStepUpdate, current_user: dict = Depends(get_current_user)):
    await _ensure_pro_access(current_user, "Your style plan")
    result = await db[pros_service.PLANS].update_one(
        {"user_id": current_user["id"], "steps": {"$elemMatch": {"id": step_id, "kind": "manual"}}},
        {"$set": {"steps.$.done": request.done}},
    )
    if not getattr(result, "matched_count", 0):
        raise HTTPException(status_code=404, detail="That step isn't in your plan, or it ticks itself from your uploads.")
    return {"plan": await _plan_with_progress(current_user["id"])}


@api_router.delete("/pros/plan")
async def end_style_plan(current_user: dict = Depends(get_current_user)):
    await db[pros_service.PLANS].delete_many({"user_id": current_user["id"]})
    return {"plan": None}


@api_router.get("/pros/{pro_id}")
async def get_pro(pro_id: str, current_user: dict = Depends(get_current_user)):
    pro = pros_service.BY_ID.get(pro_id)
    if not pro:
        raise HTTPException(status_code=404, detail="Producer not found")
    channels = await _pro_channels()
    override = await db[pros_service.OVERRIDES].find_one({"pro_id": pro_id}, {"_id": 0})
    result = pros_service.detail(pro, channels.get(pro_id), override)
    # Pro pages are part of Pro: without it you get a preview (who they are, why they blew up).
    if not await _has_pro_access(current_user["id"]):
        return _pro_teaser(result)
    return result


@api_router.get("/pros/{pro_id}/analyze")
async def analyze_pro(pro_id: str, current_user: dict = Depends(get_current_user)):
    """Their title and upload patterns (latest 50 uploads) beside yours (your SendMyBeat uploads)."""
    if pro_id not in pros_service.BY_ID:
        raise HTTPException(status_code=404, detail="Producer not found")
    await _ensure_pro_access(current_user, "Comparing your uploads with a pro's")
    channel = (await _pro_channels()).get(pro_id) or {}
    them = pros_service.title_patterns(channel.get("uploads") or [])
    you = pros_service.title_patterns(await _my_uploads(current_user["id"]))
    return {"them": them, "you": you, **pros_service.style_match(pros_service.BY_ID[pro_id], them, you)}


_CHANNEL_ID = re.compile(r"^UC[\w-]{22}$")


@api_router.patch("/admin/pros/{pro_id}")
async def update_pro_override(pro_id: str, request: ProOverrideUpdate, current_user: dict = Depends(get_current_user)):
    """Set a producer's press photo (used with permission) and credit, or pin their YouTube channel."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Only admins can edit producers.")
    if pro_id not in pros_service.BY_ID:
        raise HTTPException(status_code=404, detail="Producer not found")
    changes: dict = {}
    if request.photo is not None:
        photo = request.photo.strip()
        if photo and urlparse(photo).scheme != "https":
            raise HTTPException(status_code=400, detail="The photo needs an https:// link.")
        changes["photo"] = photo or None
    if request.photo_credit is not None:
        changes["photo_credit"] = request.photo_credit.strip() or None
    if request.channel_id is not None:
        channel_id = request.channel_id.strip()
        if channel_id and not _CHANNEL_ID.match(channel_id):
            raise HTTPException(status_code=400, detail="A channel id starts with UC and has 24 characters.")
        changes["channel_id"] = channel_id or None
    if changes:
        await db[pros_service.OVERRIDES].update_one({"pro_id": pro_id}, {"$set": {"pro_id": pro_id, **changes}}, upsert=True)
    if "channel_id" in changes:
        await pros_service.refresh_channels(db, _outcome_youtube_client(), force=True, only=pro_id)
    channels = await pros_service.channels_by_pro(db)
    override = await db[pros_service.OVERRIDES].find_one({"pro_id": pro_id}, {"_id": 0})
    return pros_service.card(pros_service.BY_ID[pro_id], channels.get(pro_id), override)


@api_router.post("/pros/plan/steps/{step_id}/assist")
async def assist_style_plan_step(step_id: str, request: Optional[PlanAssistRequest] = None, current_user: dict = Depends(get_current_user)):
    """Have the plan agent do a step as a background job (1 AI credit, refunded if it fails). A
    description step is applied for you (the old text comes back so you can undo it); titles and
    messages come back as drafts."""
    plan = await db[pros_service.PLANS].find_one({"user_id": current_user["id"]}, {"_id": 0})
    step = next((s for s in (plan or {}).get("steps") or [] if s.get("id") == step_id), None)
    if not step:
        raise HTTPException(status_code=404, detail="That step isn't in your plan.")
    mode = pros_service.assist_mode(step)
    if not mode:
        raise HTTPException(status_code=400, detail="This step ticks itself off from your uploads; there's nothing to draft.")
    await _ensure_pro_access(current_user, "The plan agent")
    await _guard_heavy_feature(current_user=current_user, feature_key="plan_assist", job_type="plan_assist")
    _enforce_action_rate_limit(
        f"plan_assist:{current_user['id']}",
        limit=10,
        window_seconds=600,
        detail_message="The plan agent needs a short break. Try again in a few minutes.",
    )
    cache_key = f"plan_assist:{current_user['id']}:{step_id}"
    active = await _find_active_background_job(current_user=current_user, job_type="plan_assist", cache_key=cache_key)
    if active:
        return {"success": True, "queued": True, "job": _sanitize_upload_job_doc(active)}
    job_doc = await _queue_paid_job(
        current_user=current_user,
        job_type="plan_assist",
        payload={
            "step_id": step_id,
            "mode": mode,
            "cache_key": cache_key,
            "description_id": request.description_id if request else None,
            "description": request.description if request else None,
        },
        message="Queued the plan agent.",
        feature_name="plan help",
    )
    return {"success": True, "queued": True, "job": _sanitize_upload_job_doc(job_doc)}


async def _execute_plan_assist_job(job: dict) -> dict:
    user_id = str(job.get("user_id") or "")
    payload = job.get("payload") or {}
    plan = await db[pros_service.PLANS].find_one({"user_id": user_id}, {"_id": 0})
    step = next((s for s in (plan or {}).get("steps") or [] if s.get("id") == payload.get("step_id")), None)
    pro = pros_service.BY_ID.get((plan or {}).get("pro_id"))
    if not step or not pro:
        raise ValueError("That plan step is gone. Start the plan again.")
    mode = payload.get("mode") or pros_service.assist_mode(step) or "help"

    await _update_upload_job(job["id"], progress=25, message=f"Reading {pro['name']}'s titles and yours...")
    channel = (await pros_service.channels_by_pro(db)).get(pro["id"]) or {}
    their_titles = [u.get("title") or "" for u in (channel.get("uploads") or [])[:8]]
    your_titles = [u["title"] for u in await _my_uploads(user_id) if u.get("title")][:8]
    searches = await db.tag_generations.find({"user_id": user_id}, {"_id": 0, "query": 1}).sort("created_at", -1).to_list(6)
    description_doc = await _plan_description(user_id, payload.get("description_id"))

    system, prompt = pros_service.assist_prompt(
        mode,
        step,
        pro,
        their_titles=their_titles,
        your_titles=your_titles,
        your_searches=[s.get("query") for s in searches if s.get("query")],
        description=(description_doc or {}).get("content") or payload.get("description") or "",
    )
    await _update_upload_job(job["id"], progress=55, message="The agent is drafting it...")
    raw = await llm_chat(system_message=system, user_message=prompt, temperature=0.6)
    result = pros_service.parse_assist(mode, _parse_llm_json_response(raw))
    result["step_id"] = step["id"]
    if mode == "description":
        await _update_upload_job(job["id"], progress=85, message="Saving it to your description...")
        result.update(await _apply_plan_description(user_id, description_doc, result))
        if step.get("kind") == "manual":
            await db[pros_service.PLANS].update_one(
                {"user_id": user_id, "steps": {"$elemMatch": {"id": step["id"], "kind": "manual"}}},
                {"$set": {"steps.$.done": True}},
            )
    return result


async def _plan_description(user_id: str, description_id: Optional[str]) -> Optional[dict]:
    """The description the agent should change: the one you picked, else your newest."""
    fields = {"_id": 0, "id": 1, "title": 1, "content": 1}
    if description_id:
        doc = await db.descriptions.find_one({"id": description_id, "user_id": user_id}, fields)
        if doc:
            return doc
    return await db.descriptions.find_one({"user_id": user_id}, fields, sort=[("created_at", -1)])


async def _apply_plan_description(user_id: str, description_doc: Optional[dict], result: dict) -> dict:
    """Write the agent's description so you don't have to: your description is updated in place
    (its old text is returned for undo), or a new one is saved if you had none."""
    now = _safe_iso_now()
    if description_doc:
        await db.descriptions.update_one(
            {"id": description_doc["id"], "user_id": user_id},
            {"$set": {"content": result["content"], "updated_at": now}},
        )
        return {
            "applied": True,
            "description_id": description_doc["id"],
            "title": description_doc.get("title") or result["title"],
            "previous_content": description_doc.get("content") or "",
        }
    description = Description(user_id=user_id, title=result["title"], content=result["content"], is_ai_generated=True)
    doc = description.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    doc["updated_at"] = doc["updated_at"].isoformat()
    await db.descriptions.insert_one(doc)
    return {"applied": True, "description_id": description.id, "created": True}


async def _process_plan_assist_job(job: dict) -> None:
    job_id = job["id"]
    try:
        result = await _execute_plan_assist_job(job)
        await _update_upload_job(job_id, status="succeeded", progress=100, message="Draft ready.", result=result, error=None, extra_updates={"completed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})
    except Exception as exc:
        await _refund_job_credit(job)
        logging.error(f"Plan assist job {job_id} failed: {exc}")
        error_message = str(exc) if isinstance(exc, ValueError) else "The plan agent couldn't finish. Your credit was returned."
        await _update_upload_job(job_id, status="failed", progress=100, message="The plan agent failed.", error=error_message, extra_updates={"failed_at": _safe_iso_now(), "worker_id": UPLOAD_JOB_WORKER_ID})


@api_router.post("/pros/{pro_id}/plan")
async def create_style_plan(pro_id: str, request: StylePlanRequest, current_user: dict = Depends(get_current_user)):
    """Start a plan from the moves you picked; it replaces any plan you had."""
    if pro_id not in pros_service.BY_ID:
        raise HTTPException(status_code=404, detail="Producer not found")
    await _ensure_pro_access(current_user, "Copying a pro's style")
    _enforce_action_rate_limit(
        f"style_plan:{current_user['id']}",
        limit=10,
        window_seconds=600,
        detail_message="Too many new plans. Please wait a few minutes.",
    )
    plan = pros_service.build_plan(pro_id, request.moves, user_id=current_user["id"])
    await db[pros_service.PLANS].replace_one({"user_id": current_user["id"]}, plan, upsert=True)
    return {"plan": await _plan_with_progress(current_user["id"])}


@api_router.get("/jobs/{job_id}")
async def get_background_job(job_id: str, current_user: dict = Depends(get_current_user)):
    job = await db.upload_jobs.find_one({"id": job_id, "user_id": current_user["id"]}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"success": True, "job": _sanitize_upload_job_doc(job)}


FINISHED_JOB_STATUSES = {"succeeded", "failed", "cancelled"}


@api_router.post("/jobs/{job_id}/cancel")
async def cancel_my_job(job_id: str, current_user: dict = Depends(get_current_user)):
    """Stop one of your own jobs. A queued job is cancelled right away (and its credit returned); a
    running one stops at its next checkpoint. Upload credits are only spent once a video is live."""
    _enforce_action_rate_limit(
        f"job_cancel:{current_user['id']}",
        limit=20,
        window_seconds=60,
        detail_message="Too many cancel requests. Please wait a moment.",
    )
    job = await db.upload_jobs.find_one({"id": job_id, "user_id": current_user["id"]}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.get("status") in FINISHED_JOB_STATUSES:
        return {"success": True, "cancelled": False, "job": _sanitize_upload_job_doc(job)}

    now = _safe_iso_now()
    # Only flip a job that is still queued, so a worker that just picked it up isn't overwritten.
    queued = await db.upload_jobs.update_one(
        {"id": job_id, "user_id": current_user["id"], "status": "queued"},
        {"$set": {
            "status": "cancelled",
            "progress": 100,
            "message": "Cancelled.",
            "cancel_requested": True,
            "cancel_requested_by": "user",
            "error_code": "USER_CANCELLED",
            "failed_at": now,
            "updated_at": now,
        }},
    )
    if getattr(queued, "modified_count", 0):
        await _refund_job_credit(job)
        await _release_free_upload_for_job(job)
    else:
        await db.upload_jobs.update_one(
            {"id": job_id, "user_id": current_user["id"]},
            {"$set": {"cancel_requested": True, "cancel_requested_by": "user", "message": "Cancelling…", "updated_at": now}},
        )
    updated = await db.upload_jobs.find_one({"id": job_id, "user_id": current_user["id"]}, {"_id": 0}) or job
    return {"success": True, "cancelled": True, "job": _sanitize_upload_job_doc(updated)}


def _public_health_view(snapshot: dict[str, Any]) -> dict[str, Any]:
    """What anyone on the internet may see. The raw database error (which can name hosts) and the
    job queue and ops controls stay on the admin ops page."""
    db_state = snapshot.get("db") if isinstance(snapshot.get("db"), dict) else {}
    if db_state.get("error"):
        logging.warning(f"Health check database error: {db_state.get('error')}")
    return {
        "status": snapshot.get("status"),
        "ready": snapshot.get("ready"),
        "timestamp": snapshot.get("timestamp"),
        "db": {"ok": bool(db_state.get("ok"))},
    }


@api_router.get("/health")
async def get_health():
    snapshot = await _build_health_snapshot()
    return _public_health_view(snapshot)


@api_router.get("/health/ready")
async def get_health_ready():
    snapshot = _public_health_view(await _build_health_snapshot())
    if not snapshot.get("ready"):
        raise HTTPException(status_code=503, detail=snapshot)
    return snapshot


# ============ Admin Routes ============
async def _clear_user_spotlight_records(user_id: str) -> dict[str, int]:
    profile_result = await db.producer_profiles.delete_many({"user_id": user_id})
    stats_result = await db.producer_stats_cache.delete_many({"user_id": user_id})
    cache_result = await db.spotlight_cache.delete_many({})
    # A deleted account no longer owns its Underground profile; it goes back to what the admin entered.
    try:
        await db[underground_service.CLAIMS].delete_many({"user_id": user_id, "status": "pending"})
        await db[underground_service.PROFILES].update_many(
            {"claimed_by": user_id}, {"$set": {"claimed_by": None, "claimed_at": None}}
        )
        _invalidate_underground_cache()
    except Exception as exc:
        logging.warning(f"Underground release failed for {user_id}: {exc}")
    return {
        "producer_profiles": int(getattr(profile_result, "deleted_count", 0) or 0),
        "producer_stats_cache": int(getattr(stats_result, "deleted_count", 0) or 0),
        "spotlight_cache": int(getattr(cache_result, "deleted_count", 0) or 0),
    }


def _serialize_admin_user(user_doc: dict, youtube_by_user: dict[str, dict]) -> dict:
    user_id = user_doc.get("id")
    youtube_doc = youtube_by_user.get(user_id) or {}
    email = (
        user_doc.get("email")
        or user_doc.get("google_email")
        or youtube_doc.get("google_email")
        or ""
    )
    auth_provider = (
        user_doc.get("auth_provider")
        or user_doc.get("provider")
        or ("password" if user_doc.get("password_hash") else "unknown")
    )
    deleted = bool(user_doc.get("deleted"))
    return {
        "id": user_id,
        "username": user_doc.get("username") or "",
        "email": email,
        "created_at": user_doc.get("created_at"),
        "auth_provider": auth_provider,
        "status": "disabled" if deleted else "active",
        "deleted": deleted,
        "deleted_at": user_doc.get("deleted_at"),
        "deleted_by": user_doc.get("deleted_by"),
    }


def _admin_reward_fields(user_doc: dict) -> dict:
    """The free Plus or Pro an account has right now (launch week, streak or a gift), for the admin list."""
    reward = rewards_service.active_reward(user_doc)
    return {
        "reward_plan": reward["plan"] if reward else None,
        "reward_kind": reward["kind"] if reward else None,
        "reward_ends_at": reward["ends_at"] if reward else None,
        "pays": _resolve_subscription_plan(user_doc) != "free",
        "gift_expires_at": (gift_plan_service.active_gift(user_doc) or {}).get("expires_at"),
    }


# Beat of the Week: the admin picks one producer and one of their YouTube videos. Spotlight shows it
# at the top with a shout-out, and the producer gets a congrats email.

BEAT_OF_WEEK_CACHE_SECONDS = 30
_beat_of_week_cache: dict[str, Any] = {"at": 0.0, "value": None, "loaded": False}


def _invalidate_beat_of_week_cache() -> None:
    _beat_of_week_cache["loaded"] = False


async def _beat_of_week_producer(user_id: str) -> Optional[dict]:
    """The producer's live name and picture, or None when their account is gone."""
    user = await db.users.find_one({"id": user_id, "deleted": {"$ne": True}}, {"_id": 0, "id": 1, "username": 1})
    if not user:
        return None
    profile = await db.producer_profiles.find_one(
        {"user_id": user_id}, {"_id": 0, "username": 1, "avatar_url": 1, "social_links": 1, "top_beat": 1, "top_beat_url": 1}
    ) or {}
    return {
        "user_id": user_id,
        "username": profile.get("username") or user.get("username") or "producer",
        "avatar_url": _normalize_spotlight_avatar_url(profile.get("avatar_url")) or None,
        "social_links": profile.get("social_links") or {},
        "top_beat_url": (profile.get("top_beat") or {}).get("url") or profile.get("top_beat_url") or "",
    }


async def _current_beat_of_week() -> Optional[dict]:
    now = time.monotonic()
    if _beat_of_week_cache["loaded"] and now - _beat_of_week_cache["at"] < BEAT_OF_WEEK_CACHE_SECONDS:
        return _beat_of_week_cache["value"]
    doc = await db[beat_of_week_service.COLLECTION].find_one(
        {"ended_at": None}, {"_id": 0}, sort=[("created_at", -1)]
    )
    value = None
    if doc:
        producer = await _beat_of_week_producer(doc.get("user_id") or "")
        if producer:
            value = beat_of_week_service.public_view(doc, producer)
    _beat_of_week_cache.update({"at": now, "value": value, "loaded": True})
    return value


async def _beat_of_week_recipient(user_id: str) -> Optional[str]:
    """Where the congrats email goes: the account email, else the Google email they connected."""
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "email": 1})
    email = ((user or {}).get("email") or "").strip()
    if not email:
        connection = await db.youtube_connections.find_one({"user_id": user_id}, {"_id": 0, "google_email": 1})
        email = ((connection or {}).get("google_email") or "").strip()
    return email if "@" in email else None


async def _user_said_yes_to_email(user_id: str) -> bool:
    """Whether this producer said yes to emails from SendMyBeat (unasked counts as no)."""
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "email_opt_in": 1, "deleted": 1})
    return email_consent_service.can_email(user)


async def _beat_of_week_email(request: BeatOfWeekRequest) -> tuple[dict, dict]:
    producer = await _beat_of_week_producer(request.user_id)
    if not producer:
        raise HTTPException(status_code=404, detail="That producer's account doesn't exist anymore.")
    email = beat_of_week_service.congrats_email(
        username=producer["username"],
        video_id=beat_of_week_service.youtube_video_id(request.youtube_url),
        title=beat_of_week_service.clean_text(request.title, beat_of_week_service.TITLE_MAX),
        note=beat_of_week_service.clean_text(request.note, beat_of_week_service.NOTE_MAX),
        site_url=FRONTEND_URL,
        unsubscribe_url=_email_unsubscribe_links(request.user_id)["page"],
    )
    return producer, email


@api_router.get("/beat-of-week")
async def get_beat_of_week():
    return {"beat_of_week": await _current_beat_of_week()}


@api_router.get("/admin/beat-of-week")
async def admin_get_beat_of_week(current_user: dict = Depends(get_current_user)):
    _require_admin(current_user)
    docs = await db[beat_of_week_service.COLLECTION].find({}, {"_id": 0}).sort("created_at", -1).to_list(12)
    current = next((d for d in docs if not d.get("ended_at")), None)
    return {
        "current": beat_of_week_service.admin_view(current) if current else None,
        "history": [beat_of_week_service.admin_view(d) for d in docs],
        "email_configured": _email_sending_configured(),
    }


@api_router.get("/admin/beat-of-week/producers")
async def admin_beat_of_week_producers(search: str = "", current_user: dict = Depends(get_current_user)):
    """Producers to pick from: SendMyBeat accounts whose name matches, with their YouTube links."""
    _require_admin(current_user)
    text = (search or "").strip()[:60]
    query: dict[str, Any] = {"deleted": {"$ne": True}}
    if text:
        query["username"] = {"$regex": re.escape(text), "$options": "i"}
    users = await db.users.find(query, {"_id": 0, "id": 1, "username": 1, "email": 1, "email_opt_in": 1}).sort("created_at", -1).to_list(12)
    ids = [u["id"] for u in users if u.get("id")]
    profiles = {
        p["user_id"]: p
        for p in await db.producer_profiles.find(
            {"user_id": {"$in": ids}},
            {"_id": 0, "user_id": 1, "username": 1, "avatar_url": 1, "social_links": 1, "top_beat": 1, "top_beat_url": 1},
        ).to_list(len(ids) or 1)
    }
    out = []
    for user in users:
        profile = profiles.get(user["id"]) or {}
        top_beat = (profile.get("top_beat") or {}).get("url") or profile.get("top_beat_url") or ""
        recipient = await _beat_of_week_recipient(user["id"])
        out.append({
            "user_id": user["id"],
            "username": profile.get("username") or user.get("username") or "producer",
            "avatar_url": _normalize_spotlight_avatar_url(profile.get("avatar_url")) or None,
            "youtube_channel": (profile.get("social_links") or {}).get("youtube") or None,
            # Their top beat, when it's a YouTube video, so the admin can use it with one tap.
            "top_beat_youtube": top_beat if beat_of_week_service.youtube_video_id(top_beat) else None,
            "email": beat_of_week_service.mask_email(recipient),
            # Beat of the Week congrats only go to producers who said yes to emails.
            "email_opt_in": email_consent_service.can_email(user),
        })
    return {"producers": out}


@api_router.post("/admin/beat-of-week/preview")
async def admin_preview_beat_of_week(request: BeatOfWeekRequest, current_user: dict = Depends(get_current_user)):
    _require_admin(current_user)
    _, email = await _beat_of_week_email(request)
    recipient = await _beat_of_week_recipient(request.user_id)
    return {
        "subject": email["subject"],
        "html": email["html"],
        "to": beat_of_week_service.mask_email(recipient),
        "email_opt_in": await _user_said_yes_to_email(request.user_id),
    }


@api_router.post("/admin/beat-of-week")
async def admin_set_beat_of_week(request: BeatOfWeekRequest, current_user: dict = Depends(get_current_user)):
    """Make this the Beat of the Week (the one before it ends) and, if asked, email the producer."""
    _require_admin(current_user)
    producer, email = await _beat_of_week_email(request)
    now = datetime.now(timezone.utc)
    collection = db[beat_of_week_service.COLLECTION]
    await collection.update_many({"ended_at": None}, {"$set": {"ended_at": now}})
    doc = {
        "id": uuid.uuid4().hex,
        "user_id": request.user_id,
        "username": producer["username"],
        "video_id": beat_of_week_service.youtube_video_id(request.youtube_url),
        "title": beat_of_week_service.clean_text(request.title, beat_of_week_service.TITLE_MAX),
        "note": beat_of_week_service.clean_text(request.note, beat_of_week_service.NOTE_MAX),
        "created_by": current_user["id"],
        "created_at": now,
        "ended_at": None,
        "email_status": "skipped",
        "email_to": None,
    }
    if request.send_email:
        recipient = await _beat_of_week_recipient(request.user_id)
        if not recipient:
            doc["email_status"] = "no_email"
        elif not await _user_said_yes_to_email(request.user_id):
            doc["email_status"] = "not_opted_in"
        elif not _email_sending_configured():
            doc["email_status"] = "not_configured"
        else:
            sent = await _send_account_email(
                recipient, email["subject"], email["text"], email["html"],
                unsubscribe_url=_email_unsubscribe_links(request.user_id)["one_click"],
            )
            doc["email_status"] = "sent" if sent else "failed"
            doc["email_to"] = beat_of_week_service.mask_email(recipient)
    await collection.insert_one(dict(doc))
    _invalidate_beat_of_week_cache()
    return {"feature": beat_of_week_service.admin_view(doc), "email_status": doc["email_status"]}


@api_router.delete("/admin/beat-of-week")
async def admin_end_beat_of_week(current_user: dict = Depends(get_current_user)):
    """Take the current Beat of the Week off Spotlight."""
    _require_admin(current_user)
    result = await db[beat_of_week_service.COLLECTION].update_many(
        {"ended_at": None}, {"$set": {"ended_at": datetime.now(timezone.utc)}}
    )
    _invalidate_beat_of_week_cache()
    return {"ended": result.modified_count}


@api_router.get("/admin/users")
async def get_admin_users(
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 25,
    current_user: dict = Depends(get_current_user),
):
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")

    safe_page = max(1, int(page or 1))
    safe_page_size = min(100, max(1, int(page_size or 25)))
    filter_doc: dict[str, Any] = {}
    safe_search = str(search or "").strip()
    if safe_search:
        pattern = {"$regex": re.escape(safe_search), "$options": "i"}
        youtube_matches = await db.youtube_connections.find(
            {"google_email": pattern},
            {"_id": 0, "user_id": 1},
        ).to_list(100)
        youtube_user_ids = [row.get("user_id") for row in youtube_matches if row.get("user_id")]
        filter_doc["$or"] = [
            {"username": pattern},
            {"email": pattern},
            {"id": pattern},
        ]
        if youtube_user_ids:
            filter_doc["$or"].append({"id": {"$in": youtube_user_ids}})

    total = await db.users.count_documents(filter_doc)
    users = await db.users.find(
        filter_doc,
        {
            "_id": 0,
            "id": 1,
            "username": 1,
            "email": 1,
            "google_email": 1,
            "created_at": 1,
            "auth_provider": 1,
            "provider": 1,
            "password_hash": 1,
            "deleted": 1,
            "deleted_at": 1,
            "deleted_by": 1,
            "reward_plus_until": 1,
            "reward_plus_kind": 1,
            "reward_plan": 1,
            "gift_plan": 1,
            "gift_plan_expires_at": 1,
            "subscription_plan": 1,
            "subscription_status": 1,
            "stripe_subscription_id": 1,
            "stripe_customer_id": 1,
        },
    ).sort("created_at", -1).skip((safe_page - 1) * safe_page_size).limit(safe_page_size).to_list(safe_page_size)

    user_ids = [user.get("id") for user in users if user.get("id")]
    youtube_rows = await db.youtube_connections.find(
        {"user_id": {"$in": user_ids}},
        {"_id": 0, "user_id": 1, "google_email": 1},
    ).to_list(len(user_ids) or 1)
    youtube_by_user = {row.get("user_id"): row for row in youtube_rows if row.get("user_id")}
    profile_rows = await db.producer_profiles.find(
        {"user_id": {"$in": user_ids}},
        {"_id": 0, "user_id": 1, "featured": 1},
    ).to_list(len(user_ids) or 1)
    profiles_by_user = {row.get("user_id"): row for row in profile_rows if row.get("user_id")}

    def serialize(user: dict) -> dict:
        profile = profiles_by_user.get(user.get("id"))
        return {
            **_serialize_admin_user(user, youtube_by_user),
            **_admin_reward_fields(user),
            "has_profile": profile is not None,
            "spotlight_featured": bool((profile or {}).get("featured")),
        }

    return {
        "success": True,
        "users": [serialize(user) for user in users],
        "pagination": {
            "page": safe_page,
            "page_size": safe_page_size,
            "total": int(total),
            "total_pages": max(1, (int(total) + safe_page_size - 1) // safe_page_size),
        },
    }


@api_router.post("/admin/users/{user_id}/disable")
async def disable_admin_user(user_id: str, current_user: dict = Depends(get_current_user)):
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")

    safe_user_id = str(user_id or "").strip()
    if not safe_user_id:
        raise HTTPException(status_code=400, detail="User id is required.")
    if safe_user_id == current_user.get("id"):
        raise HTTPException(status_code=400, detail="Admins cannot disable their own account.")

    existing_user = await db.users.find_one({"id": safe_user_id}, {"_id": 0, "id": 1, "username": 1, "deleted": 1})
    if not existing_user:
        raise HTTPException(status_code=404, detail="User not found.")

    now = _safe_iso_now()
    result = await db.users.update_one(
        {"id": safe_user_id},
        {
            "$set": {
                "deleted": True,
                "deleted_at": now,
                "deleted_by": current_user.get("id"),
                "disabled_at": now,
                "disabled_by": current_user.get("id"),
                "updated_at": now,
            }
        },
    )
    cleared = await _clear_user_spotlight_records(safe_user_id)
    return {
        "success": True,
        "user_id": safe_user_id,
        "disabled": bool(getattr(result, "modified_count", 0) or existing_user.get("deleted")),
        "cleared": cleared,
    }


@api_router.delete("/admin/users/{user_id}")
async def delete_admin_user(user_id: str, current_user: dict = Depends(get_current_user)):
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")

    safe_user_id = str(user_id or "").strip()
    if not safe_user_id:
        raise HTTPException(status_code=400, detail="User id is required.")
    if safe_user_id == current_user.get("id"):
        raise HTTPException(status_code=400, detail="Admins cannot delete their own account.")

    existing_user = await db.users.find_one({"id": safe_user_id}, {"_id": 0, "id": 1, "username": 1})
    if not existing_user:
        raise HTTPException(status_code=404, detail="User not found.")

    result = await db.users.delete_one({"id": safe_user_id})
    cleared = await _clear_user_spotlight_records(safe_user_id)
    return {
        "success": True,
        "user_id": safe_user_id,
        "deleted": bool(getattr(result, "deleted_count", 0)),
        "cleared": cleared,
    }


class AdminGiftPlanRequest(BaseModel):
    # "max" is the plan the app calls Pro. "none" ends a running gift or reward now.
    plan: Literal["plus", "max", "none"]
    days: int = Field(default=7, ge=0, le=365)
    reason: Literal["beat_battle", "admin"] = "beat_battle"


@api_router.post("/admin/users/{user_id}/gift-plan")
async def admin_gift_plan(user_id: str, request: AdminGiftPlanRequest, current_user: dict = Depends(get_current_user)):
    """Admin: give Plus or Pro free for some days (the beat battle prize). Uses the same free Plus
    reward as launch week and streaks (services/rewards.py), so it ends on its own and never bills."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")
    safe_user_id = str(user_id or "").strip()
    user_doc = await db.users.find_one({"id": safe_user_id, "deleted": {"$ne": True}})
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found.")
    if request.plan == "none":
        await rewards_service.end_reward(db, safe_user_id)
        await _cancel_reward_stripe_subscription(safe_user_id)
        return {"success": True, "user_id": safe_user_id, "reward_plan": None, "reward_ends_at": None}
    if _resolve_subscription_plan(user_doc) != "free":
        raise HTTPException(status_code=409, detail="They already pay for a plan, and gifts only apply to free accounts.")
    if request.days < 1:
        raise HTTPException(status_code=400, detail="Give at least 1 day.")
    until = await rewards_service.grant_plus(
        db, safe_user_id, kind=request.reason, duration=timedelta(days=request.days), plan=request.plan,
    )
    await _sync_reward_to_stripe(safe_user_id)
    refreshed = await db.users.find_one({"id": safe_user_id}) or {}
    reward = rewards_service.active_reward(refreshed) or {}
    return {"success": True, "user_id": safe_user_id, "reward_plan": reward.get("plan") or request.plan, "reward_ends_at": until}


class AdminGiftProRequest(BaseModel):
    user_ids: List[str] = Field(min_length=1, max_length=gift_plan_service.MAX_GIFT_USERS_PER_REQUEST)
    days: int = Field(default=gift_plan_service.DEFAULT_GIFT_DAYS, ge=1, le=gift_plan_service.MAX_GIFT_DAYS)
    reason: str = Field(default="", max_length=200)


@api_router.post("/admin/gift-pro")
async def admin_gift_pro(request: AdminGiftProRequest, current_user: dict = Depends(get_current_user)):
    """Admin: give Pro free to some users for `days` (default 7, at most 31). It ends by itself:
    the plan is worked out from gift_plan_expires_at on every read (services/gift_plan.py). Works for
    free and paying Plus users; paying Pro users are unaffected. Only gift_* fields are written, never
    the subscription or Stripe fields, so nothing is billed. An existing longer gift is never shortened."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")
    user_ids = gift_plan_service.clean_user_ids(request.user_ids)
    if not user_ids:
        raise HTTPException(status_code=400, detail="Give at least one user id.")
    reason = str(request.reason or "").strip()
    results = []
    for user_id in user_ids:
        try:
            row = await gift_plan_service.grant_gift(
                db, user_id, days=request.days, reason=reason, granted_by=str(current_user.get("id") or ""),
            )
            if row.get("status") != "not_found":
                user_doc = await db.users.find_one({"id": user_id}, {"_id": 0}) or {}
                real_plan = _resolve_subscription_plan(user_doc)
                row["real_plan"] = real_plan
                row["effective_plan"] = gift_plan_service.effective_plan(real_plan, user_doc)
                if real_plan == "max":
                    row["note"] = "Already pays for Pro; the gift changes nothing for them."
        except Exception as exc:
            logging.error(f"Pro gift failed for user {user_id}: {exc}")
            row = {"user_id": user_id, "status": "error"}
        results.append(row)
    logging.info(
        f"Admin {current_user.get('id')} gifted Pro for {request.days} days to "
        f"{sum(1 for r in results if r.get('status') in {'granted', 'extended', 'kept_longer_gift'})} of {len(user_ids)} users"
    )
    return {"success": True, "days": request.days, "results": results}


class AdminSpotlightFeatureRequest(BaseModel):
    featured: bool


@api_router.post("/admin/users/{user_id}/spotlight-feature")
async def admin_feature_on_spotlight(user_id: str, request: AdminSpotlightFeatureRequest, current_user: dict = Depends(get_current_user)):
    """Admin: put a producer in Spotlight's Featured row (up to 3 show), or take them out."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")
    safe_user_id = str(user_id or "").strip()
    result = await db.producer_profiles.update_one(
        {"user_id": safe_user_id},
        {"$set": {"featured": bool(request.featured), "updated_at": datetime.now(timezone.utc)}},
    )
    if not int(getattr(result, "matched_count", 0) or 0):
        raise HTTPException(status_code=404, detail="This account has no Spotlight profile yet.")
    # Mark the cached list stale so the next Spotlight visit rebuilds it with the change.
    await db.spotlight_cache.update_one(
        {"key": "global"},
        {"$set": {"payload_built_at": datetime(1970, 1, 1, tzinfo=timezone.utc)}},
    )
    return {"success": True, "user_id": safe_user_id, "featured": bool(request.featured)}


@api_router.get("/admin/growth")
async def get_admin_growth(current_user: dict = Depends(get_current_user)):
    """DAU, tag quality mix, and short improvement tips for the Growth admin board."""
    _require_admin(current_user)
    report = await growth_metrics_service.build_growth_report(db)
    report["visits"] = await last_seen_service.build_visits_report(db)
    return report


@api_router.get("/admin/costs")
async def get_admin_costs(current_user: dict = Depends(get_current_user)):
    """Get estimated backend costs for the current month"""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")

    # Calculate start of current month
    now = datetime.now(timezone.utc)
    start_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    # Aggregate usage logs
    pipeline = [
        {
            "$match": {
                "timestamp": {"$gte": start_of_month}
            }
        },
        {
            "$group": {
                "_id": "$usage_type",
                "total_tokens_in": {"$sum": "$tokens_in"},
                "total_tokens_out": {"$sum": "$tokens_out"},
                "total_cost": {"$sum": "$cost"},
                "count": {"$sum": 1}
            }
        }
    ]

    usage_stats = await db.usage_logs.aggregate(pipeline).to_list(None)

    llm_total = sum(stat["total_cost"] for stat in usage_stats)
    per_user_stats = await db.usage_logs.aggregate([
        {"$match": {"timestamp": {"$gte": start_of_month}}},
        {"$group": {
            "_id": "$user_id",
            "total_cost": {"$sum": "$cost"},
            "requests": {"$sum": 1},
            "tokens_in": {"$sum": "$tokens_in"},
            "tokens_out": {"$sum": "$tokens_out"},
        }},
        {"$sort": {"total_cost": -1}},
        {"$limit": 25},
    ]).to_list(None)

    user_ids = [row.get("_id") for row in per_user_stats if row.get("_id") and row.get("_id") != "system"]
    users = await db.users.find({"id": {"$in": user_ids}}, {"_id": 0, "id": 1, "username": 1, "subscription_plan": 1, "subscription_status": 1}).to_list(None)
    users_by_id = {u["id"]: u for u in users}
    top_user_costs = []
    for row in per_user_stats:
        uid = row.get("_id")
        user_doc = users_by_id.get(uid, {})
        plan = _resolve_subscription_plan(user_doc) if user_doc else ("system" if uid == "system" else "free")
        cost = float(row.get("total_cost") or 0.0)
        estimated_revenue = 0.0
        if plan == "plus":
            estimated_revenue = PLUS_NET_REVENUE_USD
        elif plan == "max":
            estimated_revenue = MAX_NET_REVENUE_USD
        top_user_costs.append({
            "user_id": uid,
            "username": user_doc.get("username"),
            "plan": plan,
            "requests": int(row.get("requests") or 0),
            "total_cost": round(cost, 4),
            "estimated_plan_revenue": round(estimated_revenue, 4),
            "estimated_margin": round(estimated_revenue - cost, 4),
            "unprofitable": bool(estimated_revenue > 0 and cost > estimated_revenue),
        })

    return {
        "month": now.strftime("%B %Y"),
        "hosting_cost": HOSTING_COST,
        "llm_cost": round(llm_total, 4),
        "total_estimated_cost": round(HOSTING_COST + llm_total, 4),
        "details": usage_stats,
        "top_user_costs": top_user_costs,
        "currency": "USD",
        "note": "Estimates based on usage. Hosting cost is fixed."
    }


async def _admin_job_users(jobs: list[dict]) -> dict[str, dict]:
    """Producer name and email for each user who started one of these jobs (admin pages only)."""
    user_ids = sorted({str(job.get("user_id")) for job in jobs if job.get("user_id")})
    if not user_ids:
        return {}
    users = await db.users.find(
        {"id": {"$in": user_ids}}, {"_id": 0, "id": 1, "username": 1, "email": 1}
    ).to_list(len(user_ids))
    return {
        str(u["id"]): {"id": u["id"], "username": u.get("username"), "email": u.get("email")}
        for u in users
    }


def _admin_job_row(job: dict, job_users: dict[str, dict]) -> dict:
    row = _sanitize_upload_job_doc(job) or {}
    user_id = str(job.get("user_id") or "")
    row["user"] = job_users.get(user_id) or ({"id": user_id, "username": None, "email": None} if user_id else None)
    return row


@api_router.get("/admin/ops/job/{job_id}")
async def get_admin_ops_job(job_id: str, current_user: dict = Depends(get_current_user)):
    """One job with its error and the account that started it, for the admin Ops page."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")
    job = await db.upload_jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"job": _admin_job_row(job, await _admin_job_users([job]))}


@api_router.get("/admin/ops")
async def get_admin_ops(current_user: dict = Depends(get_current_user)):
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")

    health = await _build_health_snapshot()
    recent_jobs = await db.upload_jobs.find({}, {"_id": 0}).sort("updated_at", -1).limit(25).to_list(25)
    jobs_by_type = await db.upload_jobs.aggregate(
        [
            {"$group": {"_id": {"type": "$type", "status": "$status"}, "count": {"$sum": 1}}},
            {"$sort": {"_id.type": 1, "_id.status": 1}},
        ]
    ).to_list(None)

    job_users = await _admin_job_users(recent_jobs)
    return {
        "health": health,
        "recent_jobs": [_admin_job_row(job, job_users) for job in recent_jobs],
        "jobs_by_type": [
            {
                "type": row.get("_id", {}).get("type"),
                "status": row.get("_id", {}).get("status"),
                "count": int(row.get("count") or 0),
            }
            for row in jobs_by_type
        ],
    }


@api_router.get("/admin/service-credits")
async def get_admin_service_credits(refresh: bool = False, current_user: dict = Depends(get_current_user)):
    """Credits or quota left on each outside service, for the admin Ops page. Admin only; keys never leave the server."""
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")
    return await service_credits_service.collect(db, youtube_quota=youtube_quota_service, refresh=refresh)


@api_router.put("/admin/ops/controls")
async def update_admin_ops_controls(request: OpsControlsUpdateRequest, current_user: dict = Depends(get_current_user)):
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")
    controls = await _set_ops_controls(request)
    return {"success": True, "controls": controls}


@api_router.post("/admin/ops/clear-jobs")
async def clear_admin_ops_jobs(request: AdminClearJobsRequest, current_user: dict = Depends(get_current_user)):
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")

    allowed_statuses = {"queued", "processing", "failed", "succeeded"}
    target_statuses = [status for status in (request.statuses or ["queued", "processing"]) if status in allowed_statuses]
    if not target_statuses:
        raise HTTPException(status_code=400, detail="At least one valid job status is required.")

    filter_doc: dict[str, Any] = {
        "status": {"$in": target_statuses},
    }
    safe_job_type = str(request.job_type or "").strip()
    if safe_job_type:
        filter_doc["type"] = safe_job_type
    safe_user_id = str(request.user_id or "").strip()
    if safe_user_id:
        filter_doc["user_id"] = safe_user_id

    now = _safe_iso_now()
    result = await db.upload_jobs.update_many(
        filter_doc,
        {
            "$set": {
                "status": "failed",
                "progress": 100,
                "message": "Job cleared by admin.",
                "error": "Cleared by admin.",
                "cancel_requested": True,
                "cancel_requested_by": "admin",
                "error_code": "ADMIN_CANCELLED",
                "failed_stage": "admin_clear",
                "failed_at": now,
                "last_heartbeat_at": now,
                "updated_at": now,
                "worker_id": UPLOAD_JOB_WORKER_ID,
            }
        },
    )
    return {
        "success": True,
        "cleared_count": int(getattr(result, "modified_count", 0) or 0),
        "filter": {
            "job_type": safe_job_type or None,
            "statuses": target_statuses,
            "user_id": safe_user_id or None,
        },
    }


@api_router.post("/admin/ops/clear-job/{job_id}")
async def clear_admin_ops_job(job_id: str, current_user: dict = Depends(get_current_user)):
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")

    safe_job_id = str(job_id or "").strip()
    if not safe_job_id:
        raise HTTPException(status_code=400, detail="Job id is required.")

    existing_job = await db.upload_jobs.find_one({"id": safe_job_id}, {"_id": 0, "id": 1, "status": 1, "type": 1, "user_id": 1})
    if not existing_job:
        raise HTTPException(status_code=404, detail="Job not found.")

    now = _safe_iso_now()
    result = await db.upload_jobs.update_one(
        {"id": safe_job_id},
        {
            "$set": {
                "status": "failed",
                "progress": 100,
                "message": "Job cleared by admin.",
                "error": "Cleared by admin.",
                "cancel_requested": True,
                "cancel_requested_by": "admin",
                "error_code": "ADMIN_CANCELLED",
                "failed_stage": "admin_clear",
                "failed_at": now,
                "last_heartbeat_at": now,
                "updated_at": now,
                "worker_id": UPLOAD_JOB_WORKER_ID,
            }
        },
    )
    return {
        "success": True,
        "cleared": bool(getattr(result, "modified_count", 0)),
        "job_id": safe_job_id,
        "previous_status": existing_job.get("status"),
        "was_processing": existing_job.get("status") == "processing",
        "job_type": existing_job.get("type"),
        "user_id": existing_job.get("user_id"),
        "warning": "If the job was already processing, any FFmpeg subprocess will stop on the next cancellation checkpoint.",
    }


# ============ Security watchdog (admin only) ============


class WatchdogBlockRequest(BaseModel):
    ip: str = Field(..., max_length=64)
    reason: str = Field("", max_length=200)
    hours: Optional[float] = None


class WatchdogUnblockRequest(BaseModel):
    ip: str = Field(..., max_length=64)


async def _watchdog_admin(request: Request, current_user: dict) -> str:
    if not _is_admin_user(current_user):
        raise HTTPException(status_code=403, detail="Admin access only")
    admin_ip = _client_ip(request)
    try:
        await watchdog_service.note_admin_ip(db, admin_ip)
    except Exception as exc:
        logging.warning(f"Watchdog: could not note admin address: {exc}")
    return admin_ip


@api_router.get("/admin/watchdog/summary")
async def get_watchdog_summary(request: Request, current_user: dict = Depends(get_current_user)):
    admin_ip = await _watchdog_admin(request, current_user)
    return await watchdog_service.summary(db, watchdog, your_ip=admin_ip)


@api_router.get("/admin/watchdog/events")
async def get_watchdog_events(
    request: Request,
    ip: Optional[str] = None,
    severity: Optional[str] = None,
    limit: int = 200,
    current_user: dict = Depends(get_current_user),
):
    await _watchdog_admin(request, current_user)
    events = await watchdog_service.list_events(db, watchdog, ip=ip or "", severity=severity or "", limit=limit)
    return {"events": events}


@api_router.get("/admin/watchdog/ips")
async def get_watchdog_ips(request: Request, days: int = 7, current_user: dict = Depends(get_current_user)):
    await _watchdog_admin(request, current_user)
    return {"ips": await watchdog_service.list_ips(db, watchdog, days=days)}


@api_router.get("/admin/watchdog/blocklist")
async def get_watchdog_blocklist(request: Request, current_user: dict = Depends(get_current_user)):
    await _watchdog_admin(request, current_user)
    return {"blocked": await watchdog_service.list_blocklist(db)}


@api_router.post("/admin/watchdog/block")
async def watchdog_block(body: WatchdogBlockRequest, request: Request, current_user: dict = Depends(get_current_user)):
    admin_ip = await _watchdog_admin(request, current_user)
    try:
        entry = await watchdog_service.block(
            db,
            watchdog,
            target=body.ip,
            reason=body.reason,
            hours=body.hours,
            admin_ip=admin_ip,
            admin_name=current_user.get("username") or "",
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    logging.warning(f"Watchdog: {current_user.get('username')} blocked {entry.get('ip')}")
    return {"success": True, "entry": entry}


@api_router.post("/admin/watchdog/unblock")
async def watchdog_unblock(body: WatchdogUnblockRequest, request: Request, current_user: dict = Depends(get_current_user)):
    await _watchdog_admin(request, current_user)
    removed = await watchdog_service.unblock(db, watchdog, target=body.ip)
    logging.warning(f"Watchdog: {current_user.get('username')} unblocked {body.ip}")
    return {"success": True, "removed": removed}


@api_router.post("/admin/watchdog/seen")
async def watchdog_mark_seen(request: Request, current_user: dict = Depends(get_current_user)):
    await _watchdog_admin(request, current_user)
    await watchdog_service.mark_seen(db)
    return {"success": True}


# Include the router in the main app
app.include_router(api_router)

# Inside CORS, so a blocked answer still carries CORS headers and the site can read it.
app.add_middleware(watchdog_service.WatchdogMiddleware, watchdog=watchdog)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)
# Leftover debugging trace. It used to append a JSON line to a file on every encode tick and
# heartbeat for every job, forever. Now it only writes when DEBUG_TRACE_LOG_PATH is set.
_AGENT_DEBUG_LOG_PATH = (os.environ.get("DEBUG_TRACE_LOG_PATH") or "").strip()


def _agent_debug_log(
    hypothesis_id: str,
    location: str,
    message: str,
    data: dict[str, Any] | None = None,
    *,
    run_id: str = "worker-media",
) -> None:
    if not _AGENT_DEBUG_LOG_PATH:
        return
    try:
        payload = {
            "hypothesisId": hypothesis_id,
            "location": location,
            "message": message,
            "data": data or {},
            "timestamp": int(time.time() * 1000),
            "runId": run_id,
        }
        with open(_AGENT_DEBUG_LOG_PATH, "a", encoding="utf-8") as debug_file:
            debug_file.write(json.dumps(payload, default=str) + "\n")
    except Exception:
        pass


def _schedule_upload_job_update(
    loop: asyncio.AbstractEventLoop,
    coro: Any,
    *,
    context: str,
) -> None:
    future = asyncio.run_coroutine_threadsafe(coro, loop)

    def _on_done(done_future: asyncio.Future) -> None:
        try:
            done_future.result()
        except Exception as exc:
            logger.error("Upload job update failed (%s): %s", context, exc)
            _agent_debug_log(
                "H2",
                "server.py:_schedule_upload_job_update",
                "async job update from ffmpeg thread failed",
                {"context": context, "error": str(exc)},
            )

    future.add_done_callback(_on_done)
background_job_service = BackgroundJobService(
    db=db,
    logger=logger,
    poll_interval_seconds=UPLOAD_JOB_POLL_INTERVAL_SECONDS,
    stale_after_seconds=UPLOAD_JOB_STALE_AFTER_SECONDS,
    worker_id=UPLOAD_JOB_WORKER_ID,
    now_factory=_safe_iso_now,
)
background_job_service.set_handlers(
    {
        "youtube_upload": _process_youtube_upload_job,
        "channel_analytics": _process_channel_analytics_job,
        "thumbnail_check": _process_thumbnail_check_job,
        "beat_analysis": _process_beat_analysis_job,
        "beat_fix": _process_beat_fix_job,
        "tag_generation": _process_tag_generation_job,
        "tag_join": _process_tag_join_job,
        "plan_assist": _process_plan_assist_job,
    }
)
spotlight_service = SpotlightService(
    db=db,
    logger=logger,
    refresh_interval_seconds=SPOTLIGHT_REFRESH_INTERVAL_SECONDS,
    spotlight_response_cls=SpotlightResponse,
    spotlight_projection=SPOTLIGHT_PROFILE_PROJECTION,
    spotlight_all_limit=SPOTLIGHT_ALL_PRODUCERS_LIMIT,
    build_profiles=_build_spotlight_profiles,
    profile_with_role_tag=_profile_with_role_tag,
    refresh_metrics_for_profiles=_refresh_spotlight_metrics_for_profiles,
    fetch_channel_top_viewed_beats=_fetch_channel_latest_uploads,
    safe_iso_now=_safe_iso_now,
)

async def _ensure_indexes() -> None:
    """Unique indexes the like/follow upserts, signup and the shared tag caches rely on. Failures are logged, not fatal:
    existing duplicate data must be cleaned up before an index can be built."""
    specs = [
        (db.producer_likes, [("user_id", 1), ("producer_id", 1)], {"unique": True}),
        (db.producer_follows, [("user_id", 1), ("producer_id", 1)], {"unique": True}),
        (db.producer_channel_history, [("user_id", 1), ("day", 1)], {"unique": True}),
        (db.users, [("username", 1)], {"unique": True}),
        (db.tag_autocomplete_cache, [("prefix", 1)], {"unique": True}),
        (db.artist_context_cache, [("artist_key", 1)], {"unique": True}),
        (db.tag_outcomes, [("video_id", 1)], {"unique": True}),
        (db.tag_outcomes, [("uploaded_at", 1)], {}),
        (db.tag_performance, [("tag_key", 1)], {"unique": True}),
        (db.style_plans, [("user_id", 1)], {"unique": True}),
        (db.pro_channel_cache, [("pro_id", 1)], {"unique": True}),
        # Lookup indexes for the hottest queries. Without them every lookup scans the whole
        # collection, and the cost grows with every user, upload and job. Not unique on purpose:
        # an index that can't be built because of old duplicate rows would just be skipped.
        (db.users, [("id", 1)], {}),  # every signed-in request (get_current_user)
        (db.users, [("stripe_customer_id", 1)], {"sparse": True}),  # Stripe webhooks
        (db.users, [("email", 1)], {"sparse": True}),  # log in with email
        (db.upload_jobs, [("id", 1)], {}),  # job status polling every few seconds
        (db.upload_jobs, [("status", 1), ("priority", 1), ("created_at", 1)], {}),  # worker claim, every 2s per lane
        (db.upload_jobs, [("user_id", 1), ("status", 1), ("type", 1), ("created_at", -1)], {}),  # active-job checks
        (db.uploads, [("id", 1)], {}),
        (db.uploads, [("user_id", 1), ("uploaded_at", -1)], {}),
        (db.tag_generations, [("id", 1)], {}),
        (db.tag_generations, [("user_id", 1), ("created_at", -1)], {}),
        (db.tag_generations, [("user_id", 1), ("query_key", 1)], {}),
        (db[tag_metrics_service.TAG_KEYWORD_CACHE_COLLECTION], [("tag_key", 1)], {}),  # ~100 lookups per tag generation
        (db.youtube_connections, [("user_id", 1)], {}),
        (db.producer_profiles, [("user_id", 1)], {}),
        (db.producer_stats_cache, [("user_id", 1)], {}),
        (db.descriptions, [("id", 1)], {}),
        (db.descriptions, [("user_id", 1), ("created_at", -1)], {}),
        (db.growth_streaks, [("user_id", 1)], {}),
        (db.push_tokens, [("user_id", 1)], {}),
        (db.push_tokens, [("token", 1)], {}),
        (db.usage_logs, [("user_id", 1), ("timestamp", -1)], {}),  # monthly LLM cost cap checks
        (db.ai_response_cache, [("key", 1)], {}),
        (db.security_rate_limits, [("key", 1)], {}),
        (db.tag_history, [("user_id", 1)], {}),
        (db.users, [("google_sub", 1)], {"sparse": True}),  # Google sign-in
        (db.users, [("active_days", 1)], {}),  # daily visitors on the Growth board
        (db.oauth_states, [("state_hash", 1)], {}),
        # Free tag run counters, one doc per key per day ("ip:<hash>:<day>", "visitor:<hash>:<day>",
        # "site:<day>"). The day keeps keys unique, so the index from the one-run-ever days stays.
        (db.free_tag_uses, [("key", 1)], {"unique": True}),
        (db.free_tag_uses, [("expires_at", 1)], {"expireAfterSeconds": 0}),  # drops old day counters
        (db[seo_trending_service.SNAPSHOT_COLLECTION], [("computed_at", -1)], {}),  # trending snapshots
        (db.tag_generations, [("created_at", -1)], {}),  # trending: the last two weeks of tag runs
        (db[free_uploader_service.COLLECTION], [("key", 1)], {"unique": True}),  # free uploader daily caps
    ]
    for collection, keys, options in specs:
        try:
            await collection.create_index(keys, **options)
        except Exception as exc:
            logging.error(f"Could not create index {keys} on {collection.name}: {exc}")


@app.on_event("startup")
async def startup_background_tasks():
    global _upload_job_worker_task, _job_watchdog_task, _spotlight_refresh_task, _tag_outcome_task, _job_worker_tasks
    global _trending_refresh_task
    _validate_security_configuration()
    _configure_thread_pool()
    await _ensure_indexes()
    try:
        await watchdog.start(db)
    except Exception as exc:
        logging.error(f"Watchdog failed to start (requests still flow; events stay in memory): {exc}")
    await _log_admin_id_hint()
    _log_youtube_render_timeout_configuration()
    await _requeue_stale_background_jobs()
    if not _job_worker_tasks:
        _job_worker_tasks = _start_background_job_workers()
        _upload_job_worker_task = _job_worker_tasks[0]
        logger.info(
            "Background job workers started: media=%s light=%s",
            max(1, MEDIA_JOB_WORKER_CONCURRENCY),
            max(1, LIGHT_JOB_WORKER_CONCURRENCY),
        )
    if _job_watchdog_task is None:
        _job_watchdog_task = asyncio.create_task(_background_job_watchdog_loop())
        logger.info("Background job watchdog started")
    if _spotlight_refresh_task is None:
        _spotlight_refresh_task = asyncio.create_task(_spotlight_refresh_loop())
        logger.info("Spotlight refresh loop started")
    if _tag_outcome_task is None:
        _tag_outcome_task = asyncio.create_task(tag_outcomes_service.collect_loop(db, _outcome_youtube_client))
        logger.info("Upload outcome loop started")
    if _trending_refresh_task is None:
        _trending_refresh_task = asyncio.create_task(seo_trending_service.refresh_loop(db))
        logger.info("Trending artists refresh loop started")
    _reward_backfill = asyncio.create_task(_backfill_reward_stripe_subscriptions())
    _reward_sync_tasks.add(_reward_backfill)
    _reward_backfill.add_done_callback(_reward_sync_tasks.discard)

@app.on_event("shutdown")
async def shutdown_db_client():
    global _upload_job_worker_task, _job_watchdog_task, _spotlight_refresh_task, _tag_outcome_task, _job_worker_tasks
    global _trending_refresh_task
    for task in _job_worker_tasks:
        task.cancel()
    _job_worker_tasks = []
    _upload_job_worker_task = None
    await watchdog.stop()
    if _job_watchdog_task:
        _job_watchdog_task.cancel()
        _job_watchdog_task = None
    if _spotlight_refresh_task:
        _spotlight_refresh_task.cancel()
        _spotlight_refresh_task = None
    if _tag_outcome_task:
        _tag_outcome_task.cancel()
        _tag_outcome_task = None
    if _trending_refresh_task:
        _trending_refresh_task.cancel()
        _trending_refresh_task = None
    client.close()
