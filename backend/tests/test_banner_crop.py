import base64
from io import BytesIO

import pytest
from PIL import Image

try:
    from backend.services import banner_crop
except ImportError:  # running from backend/
    from services import banner_crop


def _png(width, height, color=(200, 40, 40)):
    image = Image.new("RGB", (width, height), color)
    # Right half blue, so we can tell which part was kept.
    image.paste((20, 40, 220), (width // 2, 0, width, height))
    out = BytesIO()
    image.save(out, format="PNG")
    return out.getvalue()


def _decode(data_url):
    assert data_url.startswith("data:image/webp;base64,")
    return Image.open(BytesIO(base64.b64decode(data_url.split(",", 1)[1]))).convert("RGB")


def test_no_crop_means_old_behaviour():
    assert banner_crop.parse_crop(None, None, None, None) is None


def test_partial_crop_is_rejected():
    with pytest.raises(banner_crop.BannerCropError):
        banner_crop.parse_crop(0.1, None, 0.5, 0.2)


def test_crop_is_clamped_inside_the_photo():
    assert banner_crop.parse_crop(-0.2, 0.9, 1.5, 0.5) == pytest.approx((0.0, 0.9, 1.0, 0.1))


def test_tiny_crop_is_rejected():
    with pytest.raises(banner_crop.BannerCropError):
        banner_crop.parse_crop(0.5, 0.5, 0.0, 0.0)


def test_crop_keeps_the_chosen_part_at_4_to_1():
    # 2000x1000 photo; pick the right half's top band (blue).
    url = banner_crop.cropped_banner_data_url(_png(2000, 1000), (0.5, 0.0, 0.5, 0.25))
    banner = _decode(url)
    assert banner.size == banner_crop.BANNER_SIZE
    r, g, b = banner.getpixel((750, 187))
    assert b > 150 and r < 100


def test_left_part_stays_red():
    banner = _decode(banner_crop.cropped_banner_data_url(_png(2000, 1000), (0.0, 0.5, 0.5, 0.25)))
    r, g, b = banner.getpixel((750, 187))
    assert r > 150 and b < 100


def test_bad_file_is_rejected():
    with pytest.raises(banner_crop.BannerCropError):
        banner_crop.cropped_banner_data_url(b"not an image", (0, 0, 1, 0.25))


def test_upload_route_crops_and_old_clients_still_work(monkeypatch):
    import asyncio
    import os
    from unittest.mock import AsyncMock, MagicMock

    for key, value in {
        "MONGO_URL": "mongodb://localhost:27017", "JWT_SECRET_KEY": "test_secret", "JWT_ALGORITHM": "HS256",
        "JWT_EXPIRATION_MINUTES": "60", "STRIPE_SECRET_KEY": "sk_test_123", "GOOGLE_CLIENT_ID": "x",
        "GOOGLE_CLIENT_SECRET": "y", "DB_NAME": "test_db",
    }.items():
        os.environ.setdefault(key, value)
    try:
        from backend import server
    except ImportError:
        import server
    from starlette.datastructures import Headers, UploadFile

    fake_db = MagicMock()
    fake_db.producer_profiles.update_one = AsyncMock()
    fake_db.producer_stats_cache.delete_many = AsyncMock()
    monkeypatch.setattr(server, "db", fake_db)
    monkeypatch.setattr(server, "_patch_spotlight_cache_profile", AsyncMock())

    def upload():
        return UploadFile(BytesIO(_png(2000, 1000)), filename="b.png", headers=Headers({"content-type": "image/png"}))

    user = {"id": "u1"}
    cropped = asyncio.run(server.upload_producer_banner(upload(), 0.5, 0.0, 0.5, 0.25, user))
    assert _decode(cropped["banner_url"]).size == banner_crop.BANNER_SIZE
    old = asyncio.run(server.upload_producer_banner(upload(), None, None, None, None, user))
    assert _decode(old["banner_url"]).size == (720, 360)  # old shrink-to-fit keeps the photo's shape
