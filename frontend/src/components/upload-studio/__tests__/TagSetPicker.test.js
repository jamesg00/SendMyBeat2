import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import { toast } from "sonner";
import MetadataEditor from "../MetadataEditor";
import { resetTagTemplateCache, templateMatchesText } from "../TagSetPicker";

jest.mock("axios");
jest.mock("sonner", () => ({ toast: { error: jest.fn(), success: jest.fn() } }));
jest.mock("@/components/workflow/TitleHelper", () => () => <div data-testid="title-helper" />);
jest.mock("@/components/upload-studio/PublishOptions", () => () => <div data-testid="publish-options" />);

// Radix positions the popover with these; jsdom has neither.
beforeAll(() => {
  global.ResizeObserver =
    global.ResizeObserver ||
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
});

const TEMPLATES = {
  year: 2026,
  templates: [
    { slug: "drake", name: "Drake", kind: "artist", researched: true, tags: ["drake type beat", "drake type beat 2026"] },
    { slug: "j-cole", name: "J. Cole", kind: "artist", researched: true, tags: ["j cole type beat"] },
    { slug: "drakeo-the-ruler", name: "Drakeo the Ruler", kind: "artist", researched: false, tags: ["drakeo type beat"] },
    { slug: "trap", name: "Trap", kind: "style", researched: true, tags: ["trap beat", "trap type beat", "hard trap beat"] },
  ],
};

const baseProps = {
  uploadTitle: "",
  setUploadTitle: jest.fn(),
  descriptions: [],
  selectedDescriptionId: "",
  setSelectedDescriptionId: jest.fn(),
  tagHistory: [
    { id: "t1", query: "dark type beat (pluggnb)", tags: ["dark type beat", "pluggnb"] },
    { id: "t2", query: "Drake", template_slug: "drake", tags: ["drake type beat"] },
  ],
  selectedTagsId: "",
  setSelectedTagsId: jest.fn(),
  uploadDescriptionText: "",
  setUploadDescriptionText: jest.fn(),
  privacyStatus: "public",
  setPrivacyStatus: jest.fn(),
  api: "/api",
};

const renderEditor = (props = {}) => render(<MetadataEditor {...baseProps} {...props} />);

const openPicker = () => fireEvent.click(screen.getByTestId("tag-set-trigger"));

const openTemplatesTab = async () => {
  openPicker();
  // Radix tabs switch on mouse down, not click.
  fireEvent.mouseDown(await screen.findByRole("tab", { name: "Templates" }));
  await screen.findByRole("button", { name: /Trap/ });
};

beforeEach(() => {
  jest.clearAllMocks();
  resetTagTemplateCache();
  axios.get.mockResolvedValue({ data: TEMPLATES });
});

test("my tag sets list the history, with a Template badge on template copies", async () => {
  const setSelectedTagsId = jest.fn();
  renderEditor({ setSelectedTagsId });
  openPicker();
  const mine = await screen.findByRole("tabpanel");
  const rows = within(mine).getAllByRole("button");
  expect(rows).toHaveLength(2);
  expect(rows[0]).toHaveTextContent("dark type beat");
  expect(rows[0]).not.toHaveTextContent("Template");
  expect(rows[1]).toHaveTextContent("Template");
  expect(rows[1]).toHaveTextContent("1 tags");
  // Templates load only when that tab opens.
  expect(axios.get).not.toHaveBeenCalled();

  fireEvent.click(rows[0]);
  expect(setSelectedTagsId).toHaveBeenCalledWith("t1");
});

test("the templates tab loads once from the API and shows kind and tag count", async () => {
  const { unmount } = renderEditor();
  await openTemplatesTab();
  expect(axios.get).toHaveBeenCalledWith("/api/tags/templates");
  const trap = screen.getByRole("button", { name: /Trap/ });
  expect(trap).toHaveTextContent("Style");
  expect(trap).toHaveTextContent("3 tags");
  expect(screen.getByRole("button", { name: /J\. Cole/ })).toHaveTextContent("Artist");
  expect(screen.getByText("Researched tags for 2026")).toBeInTheDocument();
  unmount();

  // Cached for the session: a second studio doesn't fetch again.
  renderEditor();
  await openTemplatesTab();
  expect(axios.get).toHaveBeenCalledTimes(1);
});

test("search filters by name and slug, case-insensitively", async () => {
  renderEditor();
  await openTemplatesTab();
  const search = screen.getByPlaceholderText("Search artists and styles");

  fireEvent.change(search, { target: { value: "DRAKE" } });
  expect(screen.getByRole("button", { name: /^Drake Artist/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Drakeo the Ruler/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Trap/ })).not.toBeInTheDocument();

  fireEvent.change(search, { target: { value: "j-co" } });
  expect(screen.getByRole("button", { name: /J\. Cole/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Drake Artist/ })).not.toBeInTheDocument();

  fireEvent.change(search, { target: { value: "zzz" } });
  expect(screen.getByText('No templates match "zzz".')).toBeInTheDocument();
});

test("templates named in the title or beat name come first, whole words only", async () => {
  renderEditor({ uploadTitle: "Drake Type Beat - Night", beatName: "j cole sample" });
  await openTemplatesTab();
  const matches = screen.getByRole("group", { name: "Matches your title" });
  const names = within(matches).getAllByRole("button").map((b) => b.textContent);
  expect(names).toHaveLength(2);
  expect(names[0]).toMatch(/^Drake/);
  expect(names[1]).toMatch(/^J\. Cole/);
  // "Drakeo" is not a whole-word match for "Drake", so it stays in the full list.
  const all = screen.getByRole("group", { name: "All templates" });
  expect(within(all).getByRole("button", { name: /Drakeo the Ruler/ })).toBeInTheDocument();
  expect(within(all).queryByRole("button", { name: /^Drake Artist/ })).not.toBeInTheDocument();
});

test("whole-word title matching", () => {
  const drake = TEMPLATES.templates[0];
  expect(templateMatchesText(drake, "Drake Type Beat - Night")).toBe(true);
  expect(templateMatchesText(drake, "(drake) x future")).toBe(true);
  expect(templateMatchesText(drake, "Drakeo type beat")).toBe(false);
  expect(templateMatchesText(drake, "")).toBe(false);
  expect(templateMatchesText({ slug: "a-ap-rocky", name: "A$AP Rocky" }, "A$AP Rocky type beat")).toBe(true);
});

test("picking a template posts it, adds the returned run and selects it", async () => {
  const run = { id: "run-9", query: "Trap", template_slug: "trap", tags: ["trap beat"], created_at: "2026-12-06" };
  let resolvePost;
  axios.post.mockReturnValue(new Promise((resolve) => (resolvePost = resolve)));
  const onTagRunAdded = jest.fn();
  const setSelectedTagsId = jest.fn();
  renderEditor({ onTagRunAdded, setSelectedTagsId });
  await openTemplatesTab();

  const trap = screen.getByRole("button", { name: /Trap/ });
  fireEvent.click(trap);
  expect(axios.post).toHaveBeenCalledWith("/api/tags/templates/trap");
  // Busy on that row; the other rows wait.
  expect(trap).toHaveAttribute("aria-busy", "true");
  expect(trap).toHaveTextContent("Adding…");
  expect(screen.getByRole("button", { name: /J\. Cole/ })).toBeDisabled();

  await act(async () => resolvePost({ data: run }));
  expect(onTagRunAdded).toHaveBeenCalledWith(run);
  expect(setSelectedTagsId).toHaveBeenCalledWith("run-9");
  await waitFor(() => expect(screen.queryByRole("tab", { name: "Templates" })).not.toBeInTheDocument());
});

test("a failed pick shows a translated toast and selects nothing", async () => {
  axios.post.mockRejectedValue(new Error("boom"));
  const setSelectedTagsId = jest.fn();
  renderEditor({ setSelectedTagsId });
  await openTemplatesTab();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /Trap/ }));
  });
  expect(toast.error).toHaveBeenCalledWith("Couldn't add the Trap template. Try again.");
  expect(setSelectedTagsId).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: /Trap/ })).not.toBeDisabled();
});

test("the selected template run shows its label and badge on the field", () => {
  renderEditor({ selectedTagsId: "t2" });
  const trigger = screen.getByTestId("tag-set-trigger");
  expect(trigger).toHaveTextContent("Drake");
  expect(trigger).toHaveTextContent("Template");
  expect(screen.getByRole("button", { name: /1 tags/ })).toBeInTheDocument();
});

test("locked details disable the picker", () => {
  renderEditor({ detailsLocked: true, selectedTagsId: "t1" });
  const trigger = screen.getByTestId("tag-set-trigger");
  expect(trigger).toBeDisabled();
  fireEvent.click(trigger);
  expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  expect(axios.get).not.toHaveBeenCalled();
});
