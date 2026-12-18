import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import TagsSection from "../TagsSection";

jest.mock("@/components/ui/button", () => ({
  Button: ({ children, onClick, disabled, ...props }) => (
    <button type="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));
jest.mock("@/components/ui/card", () => ({
  Card: ({ children }) => <div>{children}</div>,
  CardHeader: ({ children }) => <div>{children}</div>,
  CardTitle: ({ children }) => <div>{children}</div>,
  CardDescription: ({ children }) => <div>{children}</div>,
  CardContent: ({ children }) => <div>{children}</div>,
}));
jest.mock("@/components/ui/input", () => ({ Input: (props) => <input {...props} /> }));
jest.mock("@/components/ui/label", () => ({ Label: ({ children }) => <label>{children}</label> }));
jest.mock("@/components/ui/textarea", () => ({ Textarea: (props) => <textarea {...props} /> }));
jest.mock("lucide-react", () => new Proxy({}, { get: () => () => null }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/components/workflow/TagInsights", () => ({
  DemandLegend: () => null,
  TagDetailDialog: () => null,
  TagLimitMeter: () => <div>meter</div>,
  TagRanking: () => null,
  TagViewToggle: () => null,
}));

const baseProps = {
  mode: "results",
  tagHistory: [],
  selectedTagHistoryIds: [],
  joiningTagsLoading: false,
  joiningTagsProgress: 0,
  handleJoinSelectedTagHistory: jest.fn(),
  handleClearTagSelection: jest.fn(),
  formatTagHistoryLabel: (q) => q,
  activeTagHistoryId: "run-1",
  handleTagHistoryTileClick: jest.fn(),
  handleDeleteTagHistoryItem: jest.fn(),
  generatedTags: ["drake type beat", "dark type beat"],
  loadingTags: false,
  handleGenerateTags: jest.fn(),
  copyTags: jest.fn(),
  generatedTagScores: {},
  normalizeTagKey: (tag) => String(tag || "").toLowerCase(),
  handleRemoveGeneratedTag: jest.fn(),
  additionalTags: "",
  setAdditionalTags: jest.fn(),
  tagLimit: 120,
  handleAddMoreTags: jest.fn(),
  canViewTagDebug: false,
  tagDebug: null,
  showTagDebug: false,
  setShowTagDebug: jest.fn(),
  tagQuery: "drake",
  setTagQuery: jest.fn(),
};

test("signed-in results can rate a tag run good fair or bad", () => {
  const handleRateTagQuality = jest.fn();
  render(<TagsSection {...baseProps} handleRateTagQuality={handleRateTagQuality} qualityRating={null} />);
  expect(screen.getByText("Are these tags good?")).toBeInTheDocument();
  fireEvent.click(screen.getByTestId("tag-quality-good"));
  expect(handleRateTagQuality).toHaveBeenCalledWith("good");
});

test("hides Good Fair Bad after a rating is saved", () => {
  render(<TagsSection {...baseProps} handleRateTagQuality={jest.fn()} qualityRating="fair" />);
  expect(screen.queryByTestId("tag-quality-rating")).not.toBeInTheDocument();
  expect(screen.queryByTestId("tag-quality-good")).not.toBeInTheDocument();
});

test("hides rating control without an active saved run", () => {
  render(<TagsSection {...baseProps} activeTagHistoryId={null} handleRateTagQuality={jest.fn()} />);
  expect(screen.queryByTestId("tag-quality-rating")).not.toBeInTheDocument();
});

test("opens generated tags and shows New after a generate finishes", () => {
  const onFreshTagRunSeen = jest.fn();
  const { rerender } = render(
    <TagsSection
      {...baseProps}
      loadingTags
      generatedTags={[]}
      activeTagHistoryId={null}
      freshTagRunId={null}
      onFreshTagRunSeen={onFreshTagRunSeen}
    />
  );

  rerender(
    <TagsSection
      {...baseProps}
      loadingTags={false}
      generatedTags={["drake type beat", "dark type beat"]}
      activeTagHistoryId="run-1"
      freshTagRunId="run-1"
      onFreshTagRunSeen={onFreshTagRunSeen}
    />
  );

  expect(screen.getByTestId("tags-new-indicator")).toHaveTextContent("New");
  expect(screen.getByTestId("generated-tags-section")).toHaveAttribute("data-fresh", "true");
  expect(screen.getByTestId("tags-list")).toBeInTheDocument();
  expect(screen.getByTestId("tags-results-toggle")).toHaveAttribute("aria-expanded", "true");
});

test("marks a fresh recent run in the editor list", () => {
  render(
    <TagsSection
      {...baseProps}
      mode="editor"
      showInlineOutput={false}
      tagHistory={[{ id: "run-1", query: "drake", tags: ["a", "b"] }]}
      freshTagRunId="run-1"
    />
  );
  expect(screen.getByTestId("tag-run-new-indicator")).toHaveTextContent("New");
});
