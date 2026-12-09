import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import MetadataEditor from "../MetadataEditor";

jest.mock("@/components/ui/input", () => ({
  Input: ({ value, onChange, disabled, placeholder, className }) => (
    <input aria-label={placeholder || "Title"} value={value} onChange={onChange} disabled={disabled} className={className} />
  ),
}));
jest.mock("@/components/ui/textarea", () => ({
  Textarea: ({ value, onChange, disabled, "aria-label": ariaLabel }) => (
    <textarea aria-label={ariaLabel} value={value} onChange={onChange} disabled={disabled} />
  ),
}));
jest.mock("@/components/ui/select", () => ({
  Select: ({ children, disabled, value, onValueChange }) => (
    <div data-testid="select" data-disabled={disabled ? "true" : "false"} data-value={value}>
      <button type="button" disabled={disabled} onClick={() => onValueChange?.("next")}>
        change
      </button>
      {children}
    </div>
  ),
  SelectTrigger: ({ children }) => <div>{children}</div>,
  SelectValue: ({ placeholder }) => <span>{placeholder}</span>,
  SelectContent: ({ children }) => <div>{children}</div>,
  SelectItem: ({ children, value }) => <div data-value={value}>{children}</div>,
  SelectGroup: ({ children }) => <div>{children}</div>,
  SelectLabel: ({ children }) => <div>{children}</div>,
  SelectSeparator: () => <hr />,
}));
jest.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }) => <div>{children}</div>,
  DialogContent: ({ children }) => <div>{children}</div>,
  DialogHeader: ({ children }) => <div>{children}</div>,
  DialogTitle: ({ children }) => <div>{children}</div>,
  DialogDescription: ({ children }) => <div>{children}</div>,
}));
jest.mock("@/components/workflow/TitleHelper", () => () => <div data-testid="title-helper" />);
jest.mock("@/components/upload-studio/PublishOptions", () => () => <div data-testid="publish-options">Publish options</div>);

const baseProps = {
  uploadTitle: "dark type beat",
  setUploadTitle: jest.fn(),
  descriptions: [{ id: "d1", title: "Template A" }],
  selectedDescriptionId: "d1",
  setSelectedDescriptionId: jest.fn(),
  tagHistory: [{ id: "t1", query: "drake type beat", tags: ["drake type beat", "dark type beat"] }],
  selectedTagsId: "t1",
  setSelectedTagsId: jest.fn(),
  uploadDescriptionText: "desc",
  setUploadDescriptionText: jest.fn(),
  privacyStatus: "public",
  setPrivacyStatus: jest.fn(),
  publishOptions: {
    publishAt: "",
    setPublishAt: jest.fn(),
    playlistMode: "none",
    setPlaylistMode: jest.fn(),
    defaultLanguage: "en",
    setDefaultLanguage: jest.fn(),
    thumbnailName: "",
    onPickThumbnail: jest.fn(),
    onClearThumbnail: jest.fn(),
    uploadingThumbnail: false,
    playlistsAllowed: false,
    customThumbnailsAllowed: false,
    onAllowPlaylists: jest.fn(),
  },
};

test("keeps title editable while collapsing visibility/publish during a locked job", () => {
  const setUploadTitle = jest.fn();
  const { container } = render(
    <MetadataEditor {...baseProps} setUploadTitle={setUploadTitle} locked notice={<div>Locked note</div>} />,
  );

  const title = screen.getByDisplayValue("dark type beat");
  expect(title).not.toBeDisabled();
  fireEvent.change(title, { target: { value: "new title" } });
  expect(setUploadTitle).toHaveBeenCalled();

  const collapse = container.querySelector(".us-job-collapse");
  expect(collapse).toBeTruthy();
  expect(collapse).toHaveAttribute("aria-hidden", "true");
  expect(screen.getByText("Visibility")).toBeInTheDocument();
  expect(screen.getByTestId("publish-options")).toBeInTheDocument();
  expect(screen.getByText("Locked note")).toBeInTheDocument();
});

test("disables details fields only after details are sent to YouTube", () => {
  const { rerender } = render(<MetadataEditor {...baseProps} locked />);
  expect(screen.getByDisplayValue("dark type beat")).not.toBeDisabled();

  rerender(<MetadataEditor {...baseProps} locked detailsLocked />);
  expect(screen.getByDisplayValue("dark type beat")).toBeDisabled();
});
