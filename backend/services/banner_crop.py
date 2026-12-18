"""Profile banners: crop the part of a photo the producer picked and save it as a 4:1 banner.

The web and phone croppers send the chosen rectangle as fractions (0..1) of the photo as it
looks upright (EXIF orientation applied). Banners are shown in 4:1 boxes everywhere, so the
saved banner shows exactly that part at every width.
"""

from __future__ import annotations

import base64
from io import BytesIO
from typing import Optional

from PIL import Image, ImageOps

BANNER_SIZE = (1500, 375)  # 4:1
BANNER_QUALITY = 80


class BannerCropError(ValueError):
    """The picture or the crop can't be used."""


def parse_crop(
    x: Optional[float], y: Optional[float], w: Optional[float], h: Optional[float]
) -> Optional[tuple[float, float, float, float]]:
    """Return a clamped (x, y, w, h) crop, or None when no crop was sent (older apps)."""
    values = (x, y, w, h)
    if all(v is None for v in values):
        return None
    if any(v is None for v in values):
        raise BannerCropError("Send all four crop values or none.")
    try:
        fx, fy, fw, fh = (float(v) for v in values)
    except (TypeError, ValueError) as exc:
        raise BannerCropError("Crop values must be numbers.") from exc
    if any(v != v for v in (fx, fy, fw, fh)):  # NaN
        raise BannerCropError("Crop values must be numbers.")
    fx, fy = min(max(fx, 0.0), 1.0), min(max(fy, 0.0), 1.0)
    fw, fh = min(max(fw, 0.0), 1.0 - fx), min(max(fh, 0.0), 1.0 - fy)
    if fw <= 0.001 or fh <= 0.001:
        raise BannerCropError("Pick a bigger part of the picture for your banner.")
    return fx, fy, fw, fh


def _open_upright(image_bytes: bytes) -> Image.Image:
    try:
        image = Image.open(BytesIO(image_bytes))
        image = ImageOps.exif_transpose(image)
        image.load()
    except Exception as exc:  # Pillow raises many kinds of errors for bad files
        raise BannerCropError("Invalid image file.") from exc
    return image


def cropped_banner_data_url(image_bytes: bytes, crop: tuple[float, float, float, float]) -> str:
    """Cut the chosen part out of the original photo and save it as a 1500x375 WEBP data URL."""
    image = _open_upright(image_bytes)
    width, height = image.size
    fx, fy, fw, fh = crop
    left = int(round(fx * width))
    top = int(round(fy * height))
    right = max(left + 1, min(width, int(round((fx + fw) * width))))
    bottom = max(top + 1, min(height, int(round((fy + fh) * height))))
    image = image.crop((left, top, right, bottom))
    # The cropper keeps the rectangle at 4:1; fit() trims any rounding difference from the centre.
    image = ImageOps.fit(image, BANNER_SIZE, method=Image.Resampling.LANCZOS)
    if image.mode not in ("RGB", "RGBA"):
        image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
    output = BytesIO()
    image.save(output, format="WEBP", quality=BANNER_QUALITY, method=6)
    return f"data:image/webp;base64,{base64.b64encode(output.getvalue()).decode('utf-8')}"
