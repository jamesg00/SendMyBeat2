"""The Upload Studio watermark: one geometry shared by the server renderer and the browser.

The watermark is bold white "Upload your beats online: https://sendmybeat.com" in a dark box at
the top left. The box stays put and the line scrolls on a loop inside it.

Visualizer videos are rendered in the browser. Re-encoding a whole 1080p60 video on the server
just to draw this box took longer than the beat itself on the small server, so the browser now
draws the watermark into its frames (using `watermark_spec`, served to it as JSON, with the text
line as a picture) and the server
checks a few frames with `verify_baked_watermark`. When the check passes the server copies the
video stream as is and only encodes the audio. When it fails, the server draws the watermark
itself, exactly as before.
"""

from __future__ import annotations

import base64
import math
import subprocess
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from typing import Any

WATERMARK_TEXT = "Upload your beats online: https://sendmybeat.com"
WATERMARK_FONT_FILE = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
WATERMARK_BOX_OPACITY = 0.6

# Where in the video the check looks, as fractions of its length.
VERIFY_SAMPLE_FRACTIONS = (0.12, 0.5, 0.88)
# Bright text pixels must be at least this bright (Y plane, 16-235), and the box around the text
# at most this bright (the 60% black box keeps even a white picture under about 105).
VERIFY_TEXT_MIN_LUMA = 165
VERIFY_BOX_MAX_LUMA = 140
VERIFY_MIN_TEXT_HIT = 0.85
VERIFY_MIN_BOX_HIT = 0.90


def _load_font(font_size: int, font_file: str = WATERMARK_FONT_FILE):
    from PIL import ImageFont

    return ImageFont.truetype(font_file, font_size)


def _text_metrics(font_size: int, font_file: str, text: str) -> tuple[int, int, int, float, bool]:
    """(text width, ascent, descent, advance, font found) for the watermark line."""
    try:
        font = _load_font(font_size, font_file)
        left, _top, right, _bottom = font.getbbox(text)
        ascent, descent = font.getmetrics()
        return int(right - left), int(ascent), int(descent), float(font.getlength(text)), True
    except Exception:
        text_w = int(len(text) * font_size * 0.66)
        return text_w, int(round(font_size * 0.93)), int(round(font_size * 0.24)), float(text_w), False


def watermark_geometry(target_w: int, target_h: int, *, font_file: str = WATERMARK_FONT_FILE, text: str = WATERMARK_TEXT) -> dict[str, Any]:
    """Pixel geometry of the watermark for one output size. All positions are frame pixels.

    For frame n of a video at fps frames per second, the line (the strip image) is drawn with its
    left edge at text_x - offset and at text_x - offset + period, top at box.y, clipped to the box,
    where offset = floor(n * speed / fps) mod period. Integer maths, so browser and server agree.
    """
    target_w = int(target_w)
    target_h = int(target_h)
    # Drawn at 20px on a 1280x720 frame originally; keep the same proportions.
    scale = max(1.0, target_w / 1280.0)
    font_size = int(round(20 * scale))
    pad = int(round(8 * scale))
    margin = int(round(20 * scale))
    gap = int(round(60 * scale))
    speed = int(round(70 * scale))  # pixels per second

    text_w, ascent, descent, advance, font_available = _text_metrics(font_size, font_file, text)
    line_h = ascent + descent

    box_x = max(0, margin - pad)
    box_y = max(0, margin - pad)
    box_w = min(text_w + 2 * pad, max(2, target_w - 2 * box_x))
    box_w += box_w % 2
    box_h = line_h + 2 * pad
    box_h += box_h % 2

    return {
        "version": 2,
        "text": text,
        "font_size": font_size,
        "font_available": font_available,
        "width": target_w,
        "height": target_h,
        "box": {"x": box_x, "y": box_y, "w": box_w, "h": box_h},
        "box_opacity": WATERMARK_BOX_OPACITY,
        "pad": pad,
        "text_x": box_x + pad,
        "baseline_y": box_y + pad + ascent,
        "speed": speed,
        "period": int(round(advance)) + gap,
        "strip_w": int(math.ceil(advance)) + 2,
    }


@lru_cache(maxsize=16)
def _strip_image_cached(font_size: int, strip_w: int, strip_h: int, baseline: int, font_file: str, text: str):
    from PIL import Image, ImageDraw

    image = Image.new("L", (strip_w, strip_h), 0)
    ImageDraw.Draw(image).text((0, baseline), text, fill=255, font=_load_font(font_size, font_file), anchor="ls")
    return image


def strip_alpha(geometry: dict[str, Any], *, font_file: str = WATERMARK_FONT_FILE):
    """The text line as an alpha mask (PIL "L"), box height, baseline where the box puts it."""
    return _strip_image_cached(
        int(geometry["font_size"]), int(geometry["strip_w"]), int(geometry["box"]["h"]),
        int(geometry["baseline_y"]) - int(geometry["box"]["y"]), font_file, str(geometry["text"]),
    )


def watermark_spec(target_w: int, target_h: int, *, font_file: str = WATERMARK_FONT_FILE, text: str = WATERMARK_TEXT) -> dict[str, Any]:
    """Geometry plus the text line as a white PNG (data URL) that the browser draws as a picture.

    The browser draws this picture rather than typing the text itself, so fonts, hinting and
    kerning on the viewer's device can't move a pixel.
    """
    from PIL import Image

    geometry = watermark_geometry(target_w, target_h, font_file=font_file, text=text)
    if not geometry["font_available"]:
        return {**geometry, "strip_png": None}
    alpha = strip_alpha(geometry, font_file=font_file)
    white = Image.new("RGBA", alpha.size, (255, 255, 255, 0))
    white.putalpha(alpha)
    buffer = BytesIO()
    white.save(buffer, "PNG", optimize=True)
    return {**geometry, "strip_png": "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")}


def text_offset_for_frame(geometry: dict[str, Any], frame_index: int, fps: int) -> int:
    """How far the line has scrolled left on frame n."""
    period = max(1, int(geometry["period"]))
    return (int(frame_index) * int(geometry["speed"]) // max(1, int(fps))) % period


def render_reference_mask(geometry: dict[str, Any], frame_index: int, fps: int, *, font_file: str = WATERMARK_FONT_FILE):
    """The box region with the text white on black on frame n (PIL "L" image, box size)."""
    from PIL import Image

    box = geometry["box"]
    image = Image.new("L", (int(box["w"]), int(box["h"])), 0)
    alpha = strip_alpha(geometry, font_file=font_file)
    x0 = int(geometry["text_x"]) - int(box["x"]) - text_offset_for_frame(geometry, frame_index, fps)
    for x in (x0, x0 + int(geometry["period"])):
        image.paste(255, (x, 0), alpha)
    return image


def _grab_box_luma(ffmpeg_bin: str, video_path: Path, spec: dict[str, Any], seek_seconds: float, timeout: int) -> bytes | None:
    box = spec["box"]
    command = [
        ffmpeg_bin, "-nostdin", "-v", "error",
        "-ss", f"{max(0.0, seek_seconds):.6f}", "-i", str(video_path),
        "-frames:v", "1",
        "-vf", f"crop={int(box['w'])}:{int(box['h'])}:{int(box['x'])}:{int(box['y'])},format=gray",
        "-f", "rawvideo", "-",
    ]
    try:
        completed = subprocess.run(command, capture_output=True, timeout=timeout, check=False)
    except (OSError, subprocess.SubprocessError):
        return None
    expected = int(box["w"]) * int(box["h"])
    if completed.returncode != 0 or len(completed.stdout) < expected:
        return None
    return completed.stdout[:expected]


def score_frame(frame_luma: bytes, reference) -> dict[str, float]:
    """Compare one decoded box region with the reference text mask."""
    import numpy as np
    from PIL import ImageFilter

    w, h = reference.size
    frame = np.frombuffer(frame_luma, dtype=np.uint8).reshape(h, w)
    # Text cores, shrunk by a pixel so a sub-pixel shift or a different rasteriser still lines up.
    text_core = np.asarray(reference.point(lambda v: 255 if v >= 200 else 0).filter(ImageFilter.MinFilter(3))) > 0
    # Box pixels at least 3 px away from any ink.
    near_ink = np.asarray(reference.point(lambda v: 255 if v >= 16 else 0).filter(ImageFilter.MaxFilter(7))) > 0
    box_core = ~near_ink
    text_count = int(text_core.sum())
    box_count = int(box_core.sum())
    text_hit = float((frame[text_core] >= VERIFY_TEXT_MIN_LUMA).mean()) if text_count else 0.0
    box_hit = float((frame[box_core] <= VERIFY_BOX_MAX_LUMA).mean()) if box_count else 0.0
    return {"text_hit": round(text_hit, 4), "box_hit": round(box_hit, 4), "text_px": text_count, "box_px": box_count}


def verify_baked_watermark(
    video_path: Path,
    spec: dict[str, Any],
    *,
    fps: int,
    duration_seconds: float,
    ffmpeg_bin: str = "ffmpeg",
    font_file: str = WATERMARK_FONT_FILE,
    timeout: int = 20,
) -> tuple[bool, dict[str, Any]]:
    """True when sampled frames of the video already carry the watermark at the right place and time."""
    info: dict[str, Any] = {"samples": []}
    if not spec.get("font_available"):
        info["reason"] = "font_missing"
        return False, info
    fps = max(1, int(fps))
    total_frames = int(float(duration_seconds) * fps)
    if total_frames < 3:
        info["reason"] = "too_short"
        return False, info
    for fraction in VERIFY_SAMPLE_FRACTIONS:
        frame_index = max(1, min(total_frames - 2, int(total_frames * fraction)))
        # Accurate seek returns the first frame at or after the seek time; aim a bit before frame N.
        frame_luma = _grab_box_luma(ffmpeg_bin, video_path, spec, (frame_index - 0.4) / fps, timeout)
        if frame_luma is None:
            info["reason"] = "decode_failed"
            return False, info
        # A seek can land a frame early or late on some files; take the best of the neighbours.
        scores = max(
            (
                {**score_frame(frame_luma, render_reference_mask(spec, frame_index + delta, fps, font_file=font_file)), "frame": frame_index + delta}
                for delta in (0, -1, 1)
            ),
            key=lambda item: (item["text_hit"], item["box_hit"]),
        )
        info["samples"].append(scores)
        if scores["text_hit"] < VERIFY_MIN_TEXT_HIT or scores["box_hit"] < VERIFY_MIN_BOX_HIT:
            info["reason"] = "mismatch"
            return False, info
    info["reason"] = "ok"
    return True, info
