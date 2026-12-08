import { appendBannerCrop, canReposition, clampOffset, coverGeometry, cropFromView, fileFromDataUrl } from "@/components/profile/BannerCropper";

describe("banner cropper maths", () => {
  const photo = { naturalW: 2000, naturalH: 1000, frameW: 400, frameH: 100 };

  it("starts centred with the photo covering the frame", () => {
    expect(cropFromView({ ...photo, zoom: 1, offset: { x: 0, y: 0 } })).toEqual({ x: 0, y: 0.25, w: 1, h: 0.5 });
  });

  it("never lets an empty edge show", () => {
    const g = coverGeometry({ ...photo, zoom: 2 });
    expect(clampOffset({ x: 9999, y: -9999 }, g)).toEqual({ x: g.maxX, y: -g.maxY });
  });

  it("zooming in and dragging picks the top-left quarter", () => {
    expect(cropFromView({ ...photo, zoom: 2, offset: { x: 400, y: 999 } })).toEqual({ x: 0, y: 0, w: 0.5, h: 0.25 });
  });

  it("adds the four crop fields to the upload", () => {
    const form = new FormData();
    appendBannerCrop(form, { x: 0.1, y: 0.2, w: 0.5, h: 0.25 });
    expect(form.get("crop_x")).toBe("0.100000");
    expect(form.get("crop_h")).toBe("0.250000");
  });

  it("turns a saved banner back into a file so it can be repositioned", () => {
    const url = "data:image/webp;base64,UklGRg==";
    expect(canReposition(url)).toBe(true);
    expect(canReposition("https://example.com/b.jpg")).toBe(false);
    const file = fileFromDataUrl(url);
    expect(file.type).toBe("image/webp");
    expect(file.size).toBe(4);
  });
});
