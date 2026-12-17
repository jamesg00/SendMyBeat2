import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import { toast } from "sonner";
import QuickUpload, { countQuickTags, mergeQuickTags, quickUploadPath, titleFromFileName } from "../QuickUpload";
import { builtinDescriptionValue } from "@/lib/descriptionChoices";
import { DESCRIPTION_TEMPLATES } from "@/lib/descriptionTemplates";

jest.mock("axios");
jest.mock("sonner", () => ({ toast: { error: jest.fn(), success: jest.fn(), info: jest.fn() } }));
jest.mock("@/lib/analytics", () => ({ track: jest.fn(), trackOnce: jest.fn() }));
jest.mock("@/components/upload-studio/TagSetPicker", () => ({ onSelect }) => (
  <button type="button" data-testid="tag-set-picker" onClick={() => onSelect("run1")}>Pick tag run</button>
));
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

  test("typed tags come first, then the tag run, without repeats", () => {
    expect(mergeQuickTags(["dark trap", "Travis Scott Type Beat"], "travis scott type beat, 808, <x>")).toEqual([
      "travis scott type beat",
      "808",
      "x",
      "dark trap",
    ]);
  });

  test("tags follow the server's limits: 30 characters each, 450 in all counting 2 per tag", () => {
    const many = Array.from({ length: 80 }, (_, i) => `tag number ${i}`);
    const out = mergeQuickTags(many, "");
    expect(out.reduce((sum, tag) => sum + tag.length + 2, 0)).toBeLessThanOrEqual(450);
    expect(out.length).toBeLessThan(many.length);
    expect(countQuickTags(many, "")).toBe(80);
    expect(mergeQuickTags([], "a".repeat(31) + ", ok, it's")).toEqual(["ok", "its"]);
  });

  test("typed tags survive when the tag run alone would fill the limit", () => {
    const many = Array.from({ length: 80 }, (_, i) => `tag number ${i}`);
    expect(mergeQuickTags(many, "mine")[0]).toBe("mine");
  });

  test("a still picture is free while free uploads are left", () => {
    expect(quickUploadPath({ freeStatus: { left_today: 2 } })).toBe("free");
    expect(quickUploadPath({ freeStatus: { left_today: 0 } })).toBe("credit");
    expect(quickUploadPath({ freeStatus: { left_today: 2, slots_full: true } })).toBe("credit");
    expect(quickUploadPath({ freeStatus: null })).toBe("credit");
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
    expect(form.get("remove_watermark")).toBe("false");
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

  test("quick upload takes still pictures only: a GIF points to the moving upload", async () => {
    const { container, onOpenStudio } = setup();
    expect(container.querySelector('input[type="file"]').getAttribute("accept")).not.toMatch(/gif/i);
    toast.info.mockClear();
    await pickFiles(container, "loop.gif", "image/gif");
    // The GIF isn't uploaded here, and the card can't upload without a picture.
    expect(axios.post.mock.calls.some(([url]) => url.endsWith("/upload/image"))).toBe(false);
    expect(screen.getByRole("button", { name: /upload to youtube/i })).toBeDisabled();
    expect(toast.info).toHaveBeenCalledTimes(1);
    const [message, options] = toast.info.mock.calls[0];
    expect(message).toMatch(/moving video upload/);
    // Its button carries the GIF and the beat over to the moving upload.
    await act(async () => {
      await options.action.onClick();
    });
    expect(onOpenStudio).toHaveBeenCalledWith(
      expect.objectContaining({ audioFileId: "aud1", imageFileId: "img1", isGif: true }),
    );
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
    expect(form.get("remove_watermark")).toBe("false"); // on until the switch turns it off
  });

  test("Plus and Max can switch the watermark off, on the free path too", async () => {
    URL.createObjectURL.mockReturnValue("blob:preview");
    const { container } = setup({}, { daily_limit: 3, used_today: 0, left_today: 3, watermark: false, slots_full: false });
    await pickFiles(container);
    await screen.findByText("Hide the SendMyBeat link at the top of the video.");
    fireEvent.click(screen.getByRole("button", { name: /preview the video/i }));
    const frame = screen.getByRole("img", { name: "Preview of your video" });
    expect(frame).toHaveTextContent("sendmybeat.com");
    const toggle = screen.getByRole("switch", { name: "Remove watermark" });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(frame).not.toHaveTextContent("sendmybeat.com");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /upload to youtube/i }));
    });
    const [url, form] = lastPost();
    expect(url).toBe("/api/free-upload/youtube");
    expect(form.get("remove_watermark")).toBe("true");
  });

  test("other plans keep the watermark, and the switch shows the upgrade", async () => {
    const onUpgrade = jest.fn();
    const { container } = setup({ onUpgrade });
    await pickFiles(container);
    expect(await screen.findByText("On Plus and Max. Free uploads show a small SendMyBeat link.")).toBeInTheDocument();
    const toggle = screen.getByRole("switch", { name: "Remove watermark" });
    fireEvent.click(toggle);
    expect(onUpgrade).toHaveBeenCalled();
    expect(toggle).toHaveAttribute("aria-checked", "false");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /upload to youtube/i }));
    });
    expect(lastPost()[1].get("remove_watermark")).toBe("false");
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

  test("Enter in the template name saves the template and never starts an upload", async () => {
    const { container } = setup();
    await pickFiles(container);
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "Links: store" } });
    fireEvent.click(screen.getByRole("button", { name: /save as a template/i }));
    const name = screen.getByRole("textbox", { name: "Template name" });
    expect(name).toHaveFocus();
    fireEvent.change(name, { target: { value: "Store links" } });
    axios.post.mockResolvedValueOnce({ data: { id: "d9", title: "Store links", content: "Links: store" } });
    await act(async () => {
      fireEvent.keyDown(name, { key: "Enter" });
    });
    expect(axios.post).toHaveBeenCalledWith("/api/descriptions", { title: "Store links", content: "Links: store" });
    expect(lastPost()).toBeUndefined();
  });

  test("an empty value from the picker never wipes the description", () => {
    setup();
    const box = screen.getByRole("textbox", { name: "Description" });
    fireEvent.change(box, { target: { value: "Keep me" } });
    fireEvent.change(screen.getByLabelText("Description template"), { target: { value: "" } });
    expect(box.value).toBe("Keep me");
  });

  test("Escape closes the template name box", () => {
    setup();
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "Links: store" } });
    fireEvent.click(screen.getByRole("button", { name: /save as a template/i }));
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Template name" }), { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "Template name" })).not.toBeInTheDocument();
  });

  test("Enter in the title or tags box doesn't start an upload", async () => {
    const { container } = setup();
    await pickFiles(container);
    const tagsBox = screen.getByPlaceholderText(/type your own tags/i);
    fireEvent.change(tagsBox, { target: { value: "dark trap" } });
    const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    await act(async () => {
      tagsBox.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    await act(async () => {
      fireEvent.keyDown(screen.getByDisplayValue("night drive"), { key: "Enter" });
    });
    expect(lastPost()).toBeUndefined();
  });

  test("a picked tag run and typed tags both go up on the credit path", async () => {
    const tagHistory = [{ id: "run1", query: "travis scott", tags: ["travis scott type beat", "dark trap"] }];
    const { container } = setup({ tagHistory }, { daily_limit: 3, used_today: 3, left_today: 0, watermark: true, slots_full: false });
    await pickFiles(container);
    fireEvent.click(screen.getByRole("button", { name: "Pick tag run" }));
    fireEvent.change(screen.getByPlaceholderText(/type your own tags/i), { target: { value: "mine, Dark Trap" } });
    expect(screen.getByText(/3 tags/)).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /upload to youtube/i }));
    });
    const [url, form] = lastPost();
    expect(url).toBe("/api/youtube/upload");
    expect(form.get("tags_id")).toBe("run1");
    expect(JSON.parse(form.get("tags"))).toEqual(["mine", "Dark Trap"]);
  });

  test("a picked tag run alone sends only its id", async () => {
    const tagHistory = [{ id: "run1", query: "travis scott", tags: ["dark trap"] }];
    const { container } = setup({ tagHistory }, { daily_limit: 3, used_today: 3, left_today: 0, watermark: true, slots_full: false });
    await pickFiles(container);
    fireEvent.click(screen.getByRole("button", { name: "Pick tag run" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /upload to youtube/i }));
    });
    const form = lastPost()[1];
    expect(form.get("tags_id")).toBe("run1");
    expect(form.get("tags")).toBeNull();
  });

  test("it says when some tags don't fit", async () => {
    const tagHistory = [{ id: "run1", query: "x", tags: Array.from({ length: 60 }, (_, i) => `tag number ${i}`) }];
    setup({ tagHistory });
    fireEvent.click(screen.getByRole("button", { name: "Pick tag run" }));
    expect(screen.getByText(/of your 60 tags fit YouTube's limits/)).toBeInTheDocument();
  });

  test("the handoff to the Studio keeps typed tags beside a picked tag run", async () => {
    const tagHistory = [{ id: "run1", query: "x", tags: ["dark trap"] }];
    const { container, onOpenStudio } = setup({ tagHistory });
    await pickFiles(container);
    fireEvent.click(screen.getByRole("button", { name: "Pick tag run" }));
    fireEvent.change(screen.getByPlaceholderText(/type your own tags/i), { target: { value: "mine" } });
    fireEvent.click(screen.getByRole("button", { name: /make it move/i }));
    fireEvent.click(screen.getByRole("button", { name: /open the full studio/i }));
    expect(onOpenStudio).toHaveBeenCalledWith(expect.objectContaining({ tagsId: "run1", typedTags: ["mine"] }));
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

  test("the preview shows the picture with the watermark and plays the beat", async () => {
    URL.createObjectURL.mockReturnValue("blob:preview");
    const { container } = setup();
    expect(screen.queryByRole("button", { name: /preview the video/i })).not.toBeInTheDocument();
    await pickFiles(container);
    fireEvent.click(screen.getByRole("button", { name: /preview the video/i }));
    const frame = screen.getByRole("img", { name: "Preview of your video" });
    expect(frame.querySelector("img")).toHaveAttribute("src", "blob:preview");
    expect(frame).toHaveTextContent("Upload your beats online: https://sendmybeat.com");
    expect(container.querySelector("audio")).toHaveAttribute("src", "blob:preview");
    fireEvent.click(screen.getByRole("button", { name: /hide preview/i }));
    expect(screen.queryByRole("img", { name: "Preview of your video" })).not.toBeInTheDocument();
  });

  test("the preview asks for the beat when only the picture is picked", async () => {
    URL.createObjectURL.mockReturnValue("blob:preview");
    const { container } = setup({}, { daily_limit: 3, used_today: 0, left_today: 3, watermark: false, slots_full: false });
    const [imageInput] = container.querySelectorAll('input[type="file"]');
    await act(async () => {
      fireEvent.change(imageInput, { target: { files: [new File(["x"], "cover.jpg", { type: "image/jpeg" })] } });
    });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /preview the video/i }));
    expect(screen.getByRole("img", { name: "Preview of your video" })).toHaveTextContent("sendmybeat.com");
    expect(screen.getByText("Pick your beat to hear it with the picture.")).toBeInTheDocument();
    expect(container.querySelector("audio")).toBeNull();
  });

  test("Open the full Studio waits while a file is still uploading", async () => {
    const { container } = setup();
    let finish;
    axios.post.mockImplementation((url) =>
      url.endsWith("/upload/image") ? new Promise((resolve) => { finish = resolve; }) : Promise.resolve({ data: {} }),
    );
    const [imageInput] = container.querySelectorAll('input[type="file"]');
    await act(async () => {
      fireEvent.change(imageInput, { target: { files: [new File(["x"], "cover.jpg", { type: "image/jpeg" })] } });
    });
    fireEvent.click(screen.getByRole("button", { name: /make it move/i }));
    expect(screen.getByRole("button", { name: /open the full studio/i })).toBeDisabled();
    await act(async () => finish({ data: { file_id: "img1" } }));
    expect(screen.getByRole("button", { name: /open the full studio/i })).toBeEnabled();
  });

  test("without YouTube connected, picking a file asks to connect", async () => {
    const onConnectYouTube = jest.fn();
    const { container } = render(<QuickUpload API={API} youtubeConnected={false} onConnectYouTube={onConnectYouTube} />);
    const [imageInput] = container.querySelectorAll('input[type="file"]');
    fireEvent.change(imageInput, { target: { files: [new File(["x"], "cover.jpg", { type: "image/jpeg" })] } });
    expect(onConnectYouTube).toHaveBeenCalled();
    expect(axios.post).not.toHaveBeenCalled();
  });

  test("without YouTube connected, the bottom line says to connect it", () => {
    render(<QuickUpload API={API} youtubeConnected={false} onConnectYouTube={jest.fn()} />);
    expect(screen.getByText("Connect YouTube to upload.")).toBeInTheDocument();
  });
});
