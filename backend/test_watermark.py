"""The watermark the browser draws into visualizer videos, and the server's check of it."""
import base64
import shutil
import subprocess
import tempfile
import unittest
from io import BytesIO
from pathlib import Path

try:
    from backend.services import watermark
except ImportError:  # run from backend/
    from services import watermark

FFMPEG = shutil.which("ffmpeg")
FONT_OK = Path(watermark.WATERMARK_FONT_FILE).exists()


class TestWatermarkGeometry(unittest.TestCase):
    @unittest.skipUnless(FONT_OK, "DejaVu Sans Bold required")
    def test_1080p_geometry_and_strip(self):
        spec = watermark.watermark_spec(1920, 1080)
        self.assertTrue(spec["font_available"])
        self.assertEqual((spec["width"], spec["height"]), (1920, 1080))
        self.assertEqual(spec["font_size"], 30)
        box = spec["box"]
        self.assertEqual((box["x"], box["y"]), (18, 18))
        self.assertEqual(box["w"] % 2, 0)
        self.assertEqual(box["h"] % 2, 0)
        self.assertGreater(spec["period"], box["w"] - 2 * spec["pad"])  # the gap shows between copies
        from PIL import Image

        png = base64.b64decode(spec["strip_png"].split(",", 1)[1])
        strip = Image.open(BytesIO(png))
        self.assertEqual(strip.size, (spec["strip_w"], box["h"]))
        self.assertEqual(strip.mode, "RGBA")
        self.assertGreater(strip.getchannel("A").getextrema()[1], 200)

    def test_missing_font_means_no_strip(self):
        spec = watermark.watermark_spec(1920, 1080, font_file="__missing_font__")
        self.assertFalse(spec["font_available"])
        self.assertIsNone(spec["strip_png"])

    def test_offset_is_integer_maths(self):
        geometry = {"speed": 105, "period": 950}
        self.assertEqual(watermark.text_offset_for_frame(geometry, 0, 60), 0)
        self.assertEqual(watermark.text_offset_for_frame(geometry, 72, 60), 126)
        self.assertEqual(watermark.text_offset_for_frame(geometry, 1, 60), 1)  # 1.75 -> 1
        self.assertEqual(watermark.text_offset_for_frame(geometry, 600, 60), 1050 % 950)


@unittest.skipUnless(FFMPEG and FONT_OK, "FFmpeg and DejaVu Sans Bold required")
class TestBakedWatermarkCheck(unittest.TestCase):
    W, H, FPS, SECONDS = 1280, 720, 30, 4

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.geometry = watermark.watermark_geometry(self.W, self.H)
        strip = watermark.strip_alpha(self.geometry)
        from PIL import Image

        rgba = Image.new("RGBA", strip.size, (255, 255, 255, 0))
        rgba.putalpha(strip)
        self.strip_path = self.root / "strip.png"
        rgba.save(self.strip_path)

    def make_video(self, name, *, baked, frame_shift=0):
        """A busy background with, when baked, the watermark drawn the way the browser draws it."""
        g = self.geometry
        box = g["box"]
        path = self.root / name
        base = f"testsrc2=size={self.W}x{self.H}:rate={self.FPS}"
        args = [FFMPEG, "-nostdin", "-y", "-v", "error", "-f", "lavfi", "-i", base]
        if baked:
            x = f"{g['text_x'] - box['x']}-mod(floor((n+{frame_shift})*{g['speed']}/{self.FPS})\\,{g['period']})"
            graph = (
                f"color=c=black@{g['box_opacity']}:s={box['w']}x{box['h']}:r={self.FPS},format=rgba[box];"
                f"[1:v]format=rgba,split[s1][s2];"
                f"[box][s1]overlay=x='{x}':y=0:eval=frame[b1];"
                f"[b1][s2]overlay=x='{x}+{g['period']}':y=0:eval=frame[wm];"
                f"[0:v][wm]overlay=x={box['x']}:y={box['y']}:shortest=1,format=yuv420p[v]"
            )
            args += ["-loop", "1", "-i", str(self.strip_path), "-filter_complex", graph, "-map", "[v]"]
        args += ["-t", str(self.SECONDS), "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23", "-pix_fmt", "yuv420p", str(path)]
        subprocess.run(args, check=True, capture_output=True, timeout=120)
        return path

    def check(self, path):
        return watermark.verify_baked_watermark(
            path, self.geometry, fps=self.FPS, duration_seconds=self.SECONDS, ffmpeg_bin=FFMPEG,
        )

    def test_baked_watermark_passes(self):
        ok, info = self.check(self.make_video("baked.mp4", baked=True))
        self.assertTrue(ok, info)
        self.assertEqual(len(info["samples"]), 3)

    def test_plain_video_fails(self):
        ok, info = self.check(self.make_video("plain.mp4", baked=False))
        self.assertFalse(ok)
        self.assertEqual(info["reason"], "mismatch")

    def test_watermark_at_the_wrong_time_fails(self):
        ok, info = self.check(self.make_video("late.mp4", baked=True, frame_shift=15))
        self.assertFalse(ok)

    def test_missing_font_never_passes(self):
        path = self.make_video("baked2.mp4", baked=True)
        geometry = watermark.watermark_geometry(self.W, self.H, font_file="__missing_font__")
        ok, info = watermark.verify_baked_watermark(path, geometry, fps=self.FPS, duration_seconds=self.SECONDS, ffmpeg_bin=FFMPEG)
        self.assertFalse(ok)
        self.assertEqual(info["reason"], "font_missing")


if __name__ == "__main__":
    unittest.main()
