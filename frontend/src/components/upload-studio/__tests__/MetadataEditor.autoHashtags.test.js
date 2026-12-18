import React, { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import MetadataEditor, { useAutoHashtags } from "../MetadataEditor";

jest.mock("axios");
jest.mock("sonner", () => ({ toast: { error: jest.fn(), success: jest.fn() } }));
jest.mock("@/components/workflow/TitleHelper", () => () => <div data-testid="title-helper" />);
jest.mock("@/components/upload-studio/PublishOptions", () => () => <div data-testid="publish-options" />);
jest.mock("@/components/upload-studio/TagSetPicker", () => () => <div data-testid="tag-set-picker" />);

const TAG_RUNS = [
  {
    id: "t1",
    query: "drake type beat",
    tags: ["dark type beat", "drake type beat", "toronto type beat", "sad type beat"],
    // Ranked by score, not by list order.
    scored_tags: [
      { tag: "drake type beat", score: 90 },
      { tag: "toronto type beat", score: 70 },
      { tag: "dark type beat", score: 50 },
      { tag: "sad type beat", score: 10 },
    ],
  },
  { id: "t2", query: "trap", tags: ["trap beat", "hard trap beat", "808 beat", "rage beat"] },
];

const T1_LINE = "#draketypebeat #torontotypebeat #darktypebeat";
const T2_LINE = "#trapbeat #hardtrapbeat #808beat";

// Upload Studio in miniature: it owns the state and hands the hook's result to the editor.
const Harness = ({ initialDescription = "My template text", locked = false }) => {
  const [description, setDescription] = useState(initialDescription);
  const [selectedTagsId, setSelectedTagsId] = useState("");
  const autoHashtags = useAutoHashtags({
    tagHistory: TAG_RUNS,
    selectedTagsId,
    description,
    setDescription,
    locked,
  });
  return (
    <>
      <button type="button" onClick={() => setSelectedTagsId("t1")}>pick t1</button>
      <button type="button" onClick={() => setSelectedTagsId("t2")}>pick t2</button>
      <button type="button" onClick={() => setSelectedTagsId("")}>clear pick</button>
      <button type="button" onClick={() => setDescription(autoHashtags.withHashtags("A new template"))}>apply template</button>
      <pre data-testid="desc">{description}</pre>
      <MetadataEditor
        uploadTitle=""
        setUploadTitle={jest.fn()}
        descriptions={[{ id: "d1", title: "Template A", content: "My template text" }]}
        selectedDescriptionId="d1"
        setSelectedDescriptionId={jest.fn()}
        tagHistory={TAG_RUNS}
        selectedTagsId={selectedTagsId}
        setSelectedTagsId={setSelectedTagsId}
        uploadDescriptionText={description}
        setUploadDescriptionText={setDescription}
        privacyStatus="public"
        setPrivacyStatus={jest.fn()}
        detailsLocked={locked}
        autoHashtags={autoHashtags}
      />
    </>
  );
};

const desc = () => screen.getByTestId("desc").textContent;
const toggle = () => screen.getByRole("switch", { name: "Add top 3 tags as hashtags" });

beforeEach(() => {
  window.localStorage.clear();
});

test("picking a tag run adds its top 3 hashtags to the end of the description", () => {
  render(<Harness />);
  expect(desc()).toBe("My template text");
  expect(toggle()).toHaveAttribute("aria-checked", "true");

  fireEvent.click(screen.getByText("pick t1"));
  expect(desc()).toBe(`My template text\n\n${T1_LINE}`);
  expect(screen.getByText(`Added ${T1_LINE} to the end of your description`)).toBeInTheDocument();
});

test("switching tag runs swaps the hashtags, and clearing the pick removes them", () => {
  render(<Harness />);
  fireEvent.click(screen.getByText("pick t1"));
  fireEvent.click(screen.getByText("pick t2"));
  expect(desc()).toBe(`My template text\n\n${T2_LINE}`);
  expect(desc()).not.toContain("#draketypebeat");

  fireEvent.click(screen.getByText("clear pick"));
  expect(desc()).toBe("My template text");
});

test("the switch removes the line and adds it back, and the choice is remembered", () => {
  const { unmount } = render(<Harness />);
  fireEvent.click(screen.getByText("pick t1"));

  fireEvent.click(toggle());
  expect(toggle()).toHaveAttribute("aria-checked", "false");
  expect(desc()).toBe("My template text");
  expect(window.localStorage.getItem("smb.studio.autoHashtags")).toBe("off");

  fireEvent.click(toggle());
  expect(desc()).toBe(`My template text\n\n${T1_LINE}`);

  fireEvent.click(toggle());
  unmount();
  render(<Harness />);
  expect(toggle()).toHaveAttribute("aria-checked", "false");
  fireEvent.click(screen.getByText("pick t1"));
  expect(desc()).toBe("My template text");
});

test("a new template keeps the hashtags at the end", () => {
  render(<Harness />);
  fireEvent.click(screen.getByText("pick t1"));
  fireEvent.click(screen.getByText("apply template"));
  expect(desc()).toBe(`A new template\n\n${T1_LINE}`);

  // Switching after the template still swaps instead of piling up.
  fireEvent.click(screen.getByText("pick t2"));
  expect(desc()).toBe(`A new template\n\n${T2_LINE}`);
});

test("a hand edit of the line stays until the next pick, which replaces every hashtag", () => {
  render(<Harness />);
  fireEvent.click(screen.getByText("pick t1"));
  fireEvent.click(screen.getByRole("button", { name: "Edit description" }));
  const box = screen.getByRole("textbox", { name: "Description" });

  fireEvent.change(box, { target: { value: "My template text\n\n#draketypebeat #mytag" } });
  expect(desc()).toBe("My template text\n\n#draketypebeat #mytag");
  expect(screen.getByText(/You changed the hashtag line/)).toBeInTheDocument();

  // Picking another run puts its hashtags in place of every hashtag in the description.
  fireEvent.click(screen.getByText("pick t2"));
  expect(desc()).toBe(`My template text\n\n${T2_LINE}`);
});

test("nothing changes while the details are locked", () => {
  const { rerender } = render(<Harness locked />);
  expect(toggle()).toBeDisabled();
  act(() => {
    fireEvent.click(screen.getByText("pick t1"));
  });
  expect(desc()).toBe("My template text");
  rerender(<Harness locked />);
  expect(desc()).toBe("My template text");
});
