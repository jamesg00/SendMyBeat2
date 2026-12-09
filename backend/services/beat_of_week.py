"""Beat of the Week: the admin picks one SendMyBeat producer and one of their YouTube videos.
Spotlight shows the video at the top with a shout-out, and the producer gets a congrats email.

Pure helpers only; the routes live in server.py.
"""
from __future__ import annotations

import html
import re
from datetime import datetime
from typing import Any, Optional
from urllib.parse import parse_qs, urlparse

COLLECTION = "beat_of_week"

TITLE_MAX = 100
NOTE_MAX = 300

_VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
_YOUTUBE_HOSTS = {"youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"}


def youtube_video_id(url: str) -> Optional[str]:
    """The 11-character video id of a YouTube video link, or None when it isn't one.

    Takes youtube.com/watch?v=, youtu.be/, /shorts/, /embed/, /live/ and /v/ links, with or without
    https:// and www. Channels, playlists and other sites return None."""
    text = (url or "").strip()
    if not text or len(text) > 500:
        return None
    if not re.match(r"^[a-z][a-z0-9+.-]*://", text, re.IGNORECASE):
        text = f"https://{text}"
    try:
        parsed = urlparse(text)
    except ValueError:
        return None
    if parsed.scheme.lower() not in {"http", "https"}:
        return None
    host = (parsed.hostname or "").lower()
    if host.startswith("www."):
        host = host[4:]
    parts = [p for p in parsed.path.split("/") if p]
    candidate = None
    if host == "youtu.be":
        candidate = parts[0] if parts else None
    elif host in _YOUTUBE_HOSTS:
        if parts[:1] == ["watch"]:
            candidate = (parse_qs(parsed.query).get("v") or [None])[0]
        elif len(parts) >= 2 and parts[0] in {"shorts", "embed", "live", "v"}:
            candidate = parts[1]
    if candidate and _VIDEO_ID_RE.match(candidate):
        return candidate
    return None


def watch_url(video_id: str) -> str:
    return f"https://www.youtube.com/watch?v={video_id}"


def embed_url(video_id: str) -> str:
    return f"https://www.youtube-nocookie.com/embed/{video_id}"


def thumbnail_url(video_id: str) -> str:
    return f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"


def wide_thumbnail_url(video_id: str) -> str:
    """16:9 with no black bars, for the email, where the image can't be cropped."""
    return f"https://i.ytimg.com/vi/{video_id}/mqdefault.jpg"


def clean_text(value: Optional[str], limit: int) -> str:
    return " ".join((value or "").split())[:limit]


def _iso(value: Any) -> Any:
    return value.isoformat() if isinstance(value, datetime) else value


def public_view(doc: Optional[dict], producer: Optional[dict] = None) -> Optional[dict]:
    """What Spotlight shows. `producer` is the producer's live Spotlight profile, when they still have one."""
    if not doc or not doc.get("video_id"):
        return None
    producer = producer or {}
    video_id = doc["video_id"]
    return {
        "id": doc.get("id"),
        "user_id": doc.get("user_id"),
        "username": (producer.get("username") or doc.get("username") or "producer").strip(),
        "avatar_url": producer.get("avatar_url") or None,
        "title": doc.get("title") or "",
        "note": doc.get("note") or "",
        "video_id": video_id,
        "youtube_url": watch_url(video_id),
        "embed_url": embed_url(video_id),
        "thumbnail_url": thumbnail_url(video_id),
        "started_at": _iso(doc.get("created_at")),
    }


def admin_view(doc: dict) -> dict:
    out = public_view(doc) or {}
    out.update({
        "email_status": doc.get("email_status") or "skipped",
        "email_to": doc.get("email_to") or None,
        "ended_at": _iso(doc.get("ended_at")),
        "active": not doc.get("ended_at"),
    })
    return out


def mask_email(email: Optional[str]) -> Optional[str]:
    """j***@gmail.com: enough for the admin to recognise it without showing the whole address."""
    if not email or "@" not in email:
        return None
    local, domain = email.split("@", 1)
    return f"{local[:1]}***@{domain}"


def congrats_email(
    *,
    username: str,
    video_id: str,
    title: str = "",
    note: str = "",
    site_url: str = "https://www.sendmybeat.com",
    unsubscribe_url: str = "",
) -> dict:
    """Subject, plain text and HTML for the email the producer gets when their beat is picked.
    unsubscribe_url, when given, goes in the footer so they can stop emails from SendMyBeat."""
    site = (site_url or "https://www.sendmybeat.com").rstrip("/")
    name = clean_text(username, 60) or "producer"
    beat = clean_text(title, TITLE_MAX)
    note = clean_text(note, NOTE_MAX)
    video = watch_url(video_id)
    thumb = wide_thumbnail_url(video_id)
    spotlight = f"{site}/spotlight"
    logo = f"{site}/icon-512.png"
    beat_phrase = f'your beat "{beat}"' if beat else "your beat"
    subject = f"Congratulations! {('“' + beat + '” is') if beat else 'Your beat is'} SendMyBeat's Beat of the Week"

    text_lines = [
        f"Hi {name},",
        "",
        f"Congratulations! The SendMyBeat team picked {beat_phrase} specifically to feature as this week's Beat of the Week.",
        "",
        "It's playing at the top of Producer Spotlight right now, with a shout-out to you, for every producer and artist who visits this week.",
        "",
    ]
    if note:
        text_lines += [f"A note from the team: {note}", ""]
    text_lines += [
        f"Watch it on YouTube: {video}",
        f"See it on Spotlight: {spotlight}",
        "",
        "Keep making heat. We'll be listening.",
        "",
        "The SendMyBeat Team",
        site.replace("https://", ""),
        "",
        "You're getting this email because you said yes to emails from SendMyBeat. Questions? Just reply to this email.",
    ]
    if unsubscribe_url:
        text_lines.append(f"Don't want emails like this? Unsubscribe: {unsubscribe_url}")
    text = "\n".join(text_lines)

    e = html.escape
    note_block = (
        f'<tr><td style="padding:0 32px 8px 32px;">'
        f'<div style="border-left:3px solid #7c5cff;background:#f5f3ff;padding:12px 16px;border-radius:6px;'
        f'font-size:14px;line-height:21px;color:#3b3355;"><b>A note from the team:</b> {e(note)}</div></td></tr>'
        if note else ""
    )
    beat_line = f"<b>&ldquo;{e(beat)}&rdquo;</b>" if beat else "your beat"
    unsubscribe_block = (
        f' &middot; <a href="{e(unsubscribe_url)}" style="color:#6b7280;">Unsubscribe</a>'
        if unsubscribe_url else ""
    )
    body = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>{e(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f4f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">The SendMyBeat team picked {e(beat_phrase)} as Beat of the Week.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f7;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
<tr><td style="background:#0d0d14;padding:20px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle;"><img src="{e(logo)}" width="40" height="40" alt="SendMyBeat" style="display:block;border-radius:9px;border:0;"></td>
<td style="vertical-align:middle;padding-left:12px;font-size:18px;font-weight:700;letter-spacing:0.5px;color:#ffffff;">SendMyBeat</td>
</tr></table></td></tr>
<tr><td style="padding:32px 32px 8px 32px;">
<div style="font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#7c5cff;">Beat of the Week</div>
<h1 style="margin:8px 0 0 0;font-size:26px;line-height:32px;color:#111827;">Congratulations, {e(name)}!</h1>
</td></tr>
<tr><td style="padding:12px 32px 16px 32px;font-size:15px;line-height:23px;color:#374151;">
The SendMyBeat team picked {beat_line} specifically to feature as this week's <b>Beat of the Week</b>.
It's playing at the top of Producer Spotlight right now, with a shout-out to you, for every producer and artist who visits this week.
</td></tr>
{note_block}
<tr><td style="padding:8px 32px 0 32px;">
<a href="{e(video)}" style="display:block;text-decoration:none;"><img src="{e(thumb)}" width="496" alt="Watch {e(beat or 'the beat')} on YouTube" style="display:block;width:100%;max-width:496px;height:auto;border-radius:10px;border:0;"></a>
</td></tr>
<tr><td align="center" style="padding:24px 32px 8px 32px;">
<a href="{e(video)}" style="display:inline-block;background:#7c5cff;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:8px;">Watch on YouTube</a>
</td></tr>
<tr><td align="center" style="padding:4px 32px 28px 32px;font-size:14px;">
<a href="{e(spotlight)}" style="color:#7c5cff;text-decoration:underline;">See it on Spotlight</a>
</td></tr>
<tr><td style="padding:0 32px 28px 32px;font-size:15px;line-height:23px;color:#374151;">
Keep making heat. We'll be listening.<br><br>The SendMyBeat Team
</td></tr>
<tr><td style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:18px 32px;font-size:12px;line-height:18px;color:#6b7280;">
You're getting this email because you said yes to emails from SendMyBeat. Questions? Just reply to this email.<br>
<a href="{e(site)}" style="color:#6b7280;">{e(site.replace('https://', ''))}</a>{unsubscribe_block}
</td></tr>
</table>
</td></tr></table>
</body></html>"""
    return {"subject": subject, "text": text, "html": body}
