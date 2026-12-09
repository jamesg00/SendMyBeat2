import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import QuickUpload, { mergeQuickTags, quickUploadPath, titleFromFileName } from "../QuickUpload";
import { builtinDescriptionValue } from "@/lib/descriptionChoices";
import { DESCRIPTION_TEMPLATES } from "@/lib/descriptionTemplates";

jest.mock("axios");
jest.mock("sonner", () => ({ toast: { error: jest.fn(), success: jest.fn() } }));
jest.mock("@/lib/analytics", () => ({ track: jest.fn(), trackOnce: jest.fn() }));
jest.mock("@/components/upload-studio/TagSetPicker", () => () => <div data-testid="tag-set-picker" />);
// A native select stands in for the Radix one, which jsdom can't open.
jest.mock("@/components/upload-studio/DescriptionTemplateSelect", () => ({ value, onChange, descriptions = [] }) => (
  <select aria-label="Description template" value={value || ""} onChange={(e) => onChange(e.target.value)}>
    <option value="">Pick</option>
    <option value="__new__">New</option>
    {descriptions.map((d) => (
      <option key={d.id} value={d.id}>{d.title}</option>
    ))}
    <option value="builtin:beat-sales">Beat Sales</option>
  </select>
));

beforeAll(() => {
  global.URL.createObjectURL = jest.fn(() => "blob:preview");
  global.URL.revokeObjectURL = jest.fn();
});

const API = "/api";

const setup = (props = {}, freeStatus = { daily_limit: 3, used_today: 0, left_today: 3, watermark: true, slots_full: false }) => {
  axios.get.mockImplementation((url) => {
    if (url.endsWith("/free-upload/status")) return Promise.resolve({ data: freeStatus });
    return Promise.resolve({ data: {} });
  });
  axios.post.mockImplementation((url) => {
    if (url.endsWith("/upload/audio")) return Promise.resolve({ data: { file_id: "aud1" } });
    if (url.endsWith("/upload/image")) return Promise.resolve({ data: { file_id: "img1" } });
    return Promise.resolve({ data: { job: { id: "job1", status: "queued" }, left_today: 2 } });
  });
  const onOpenStudio = jest.fn();
  const utils = render(
    <QuickUpload API={API} youtubeConnected descriptions={[{ id: "d1", title: "My links", content: "Buy: store" }]} onOpenStudio={onOpenStudio} {...props} />,
  );
  return { ...utils, onOpenStudio };
};

const pickFiles = async (container, imageName = "cover.jpg", imageType = "image/jpeg") => {
  const [imageInput, audioInput] = container.querySelectorAll('input[type="file"]');
  await act(async () => {
    fireEvent.change(imageInput, { target: { files: [new File(["x"], imageName, { type: imageType })] } });
  });
  await act(async () => {
    fireEvent.change(audioInput, { target: { files: [new File(["x"], "night_drive.mp3", { type: "audio/mpeg" })] } });
  });
};

const lastPost = () => {
  const calls = axios.post.mock.calls.filter(([url]) => url.includes("youtube"));
  return calls[calls.length - 1];
};

describe("quick upload helpers", () => {
  test("title comes from the beat's file name", () => {
    expect(titleFromFileName("night_drive <final>.mp3")).toBe("night drive final");
  });

  test("tags merge the tag run and typed ones without repeats", () => {
    expect(mergeQuickTags(["dark trap", "Travis Scott Type Beat"], "travis scott type beat, 808, <x>")).toEqual([
      "dark trap",
      "Travis Scott Type Beat",
      "808",
      "x",
    ]);
  });

  test("tags stop at YouTube's 500 characters", () => {
    const many = Array.from({ length: 80 }, (_, i) => `tag number ${i}`);
    const out = mergeQuickTags(many, "");
    const cost = out.reduce((sum, tag, i) => sum + tag.length + 2 + (i ? 1 : 0), 0);
    expect(cost).toBeLessThanOrEqual(500);
    expect(out.length).toBeLessThan(many.length);
  });

  test("a still picture is free while free uploads are left; a GIF always takes a credit", () => {
    expect(quickUploadPath({ isGif: false, freeStatus: { left_today: 2 } })).toBe("free");
    expect(quickUploadPath({ isGif: false, freeStatus: { left_today: 0 } })).toBe("credit");
    expect(quickUploadPath({ isGif: false, freeStatus: { left_today: 2, slots_full: true } })).toBe("credit");
    expect(quickUploadPath({ isGif: false, freeStatus: null })).toBe("credit");
    expect(quickUploadPath({ isGif: true, freeStatus: { left_today: 3 } })).toBe("credit");
  });
});

describe("QuickUpload", () => {
  beforeEach(() => jest.clearAllMocks());

  test("a still picture goes up free, with the edited built-in template and typed tags", async () => {
    const { container } = setup();
    await pickFiles(container);
    expect(screen.getByDisplayValue("night drive")).toBeInTheDocument();
    expect(await screen.findByText(/3 of 3 left today/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Description template"), { target: { value: builtinDescriptionValue("beat-sales") } });
    const box = screen.getByRole("textbox", { name: "Description" });
    expect(box.value).toBe(DESCRIPTION_TEMPLATES.find((tpl) => tpl.id === "beat-sales").content);
    fireEvent.change(box, { target: { value: "My own words" } });
    fireEvent.change(screen.getByPlaceholderText(/type your own tags/i), { target: { value: "dark trap, 808" } });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /upload to youtube/i }));
    });
    const [url, form] = lastPost();
    expect(url).toBe("/api/free-upload/youtube");
    expect(form.get("title")).toBe("night drive");
    expect(form.get("description")).toBe("My own words");
    expect(JSON.parse(form.get("tags"))).toEqual(["dark trap", "808"]);
    expect(form.get("audio_file_id")).toBe("aud1");
    expect(form.get("image_file_id")).toBe("img1");
    expect(await screen.findByText("Making your video")).toBeInTheDocument();
  });

  test("a new account can upload with a blank description", async () => {
    const { container } = setup({ descriptions: [] });
    await pickFiles(container);
    await waitFor(() => expect(screen.getByRole("button", { name: /upload to youtube/i })).toBeEnabled());
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /upload to youtube/i }));
    });
    expect(lastPost()[1].get("description")).toBe("");
  });

  test("a GIF takes the credit path with a quick upload flag", async () => {
    const { container } = setup();
    await pickFiles(container, "loop.gif", "image/gif");
    expect(screen.getByText(/GIF uploads use 1 upload credit/)).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /upload to youtube/i }));
    });
    const [url, form] = lastPost();
    expect(url).toBe("/api/youtube/upload");
    expect(form.get("quick_upload")).toBe("true");
    expect(form.get("render_fps")).toBe("30");
    expect(form.get("remove_watermark")).toBe("false");
  });

  test("once today's free uploads are used, a still picture says it takes a credit", async () => {
    const { container } = setup({}, { daily_limit: 3, used_today: 3, left_today: 0, watermark: false, slots_full: false });
    await pickFiles(container);
    expect(await screen.findByText(/used today's 3 free picture uploads/)).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /upload to youtube/i }));
    });
    const [url, form] = lastPost();
    expect(url).toBe("/api/youtube/upload");
    expect(form.get("render_fps")).toBe("2");
    expect(form.get("remove_watermark")).toBe("true"); // this plan may remove it
  });

  test("a description can be saved as a template", async () => {
    const onDescriptionSaved = jest.fn();
    setup({ onDescriptionSaved });
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "Links: store" } });
    fireEvent.click(screen.getByRole("button", { name: /save as a template/i }));
    fireEvent.change(screen.getByRole("textbox", { name: "Template name" }), { target: { value: "Store links" } });
    axios.post.mockResolvedValueOnce({ data: { id: "d9", title: "Store links", content: "Links: store" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^save$/i }));
    });
    expect(axios.post).toHaveBeenCalledWith("/api/descriptions", { title: "Store links", content: "Links: store" });
    expect(onDescriptionSaved).toHaveBeenCalledWith({ id: "d9", title: "Store links", content: "Links: store" });
  });

  test("Make it move hands files and details to the full Studio", async () => {
    const { container, onOpenStudio } = setup();
    await pickFiles(container);
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "Prod. me" } });
    fireEvent.click(screen.getByRole("button", { name: /make it move/i }));
    fireEvent.click(screen.getByRole("button", { name: /open the full studio/i }));
    expect(onOpenStudio).toHaveBeenCalledWith(
      expect.objectContaining({ audioFileId: "aud1", imageFileId: "img1", title: "night drive", description: "Prod. me", isGif: false }),
    );
  });

  test("without YouTube connected, picking a file asks to connect", async () => {
    const onConnectYouTube = jest.fn();
    const { container } = render(<QuickUpload API={API} youtubeConnected={false} onConnectYouTube={onConnectYouTube} />);
    const [imageInput] = container.querySelectorAll('input[type="file"]');
    fireEvent.change(imageInput, { target: { files: [new File(["x"], "cover.jpg", { type: "image/jpeg" })] } });
    expect(onConnectYouTube).toHaveBeenCalled();
    expect(axios.post).not.toHaveBeenCalled();
  });
});
