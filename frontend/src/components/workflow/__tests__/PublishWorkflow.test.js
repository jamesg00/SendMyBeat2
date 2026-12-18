import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import PublishWorkflow from "../PublishWorkflow";

jest.mock("@/components/ui/button", () => ({
  Button: ({ children, onClick, className, ...props }) => (
    <button type="button" onClick={onClick} className={className} {...props}>
      {children}
    </button>
  ),
}));

jest.mock("@/components/ui/card", () => ({
  Card: ({ children, className }) => <div className={className}>{children}</div>,
  CardContent: ({ children, className }) => <div className={className}>{children}</div>,
}));

jest.mock("@/components/workflow/TagsSection", () => (props) => (
  <div data-testid={`tags-section-${props.mode}`}>Tags {props.mode}</div>
));

jest.mock("@/components/workflow/DescriptionsSection", () => (props) => (
  <div data-testid={`descriptions-section-${props.mode}`}>Descriptions {props.mode}</div>
));

jest.mock("@/components/UploadStudio", () => (props) => (
  <div data-testid="upload-studio">UploadStudio {props.handoff ? `handoff:${props.handoff.title}` : ""}</div>
));

jest.mock("@/components/upload-studio/QuickUpload", () => (props) => (
  <div data-testid="quick-upload">
    <button type="button" onClick={() => props.onOpenStudio({ key: 1, title: "Night Drive" })}>
      Open the full Studio
    </button>
  </div>
));

// The tag detail dialog isn't under test here; a plain stand-in keeps Radix out of these tests.
jest.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }) => (open ? <div role="dialog">{children}</div> : null),
  DialogContent: ({ children }) => <div>{children}</div>,
  DialogDescription: ({ children }) => <p>{children}</p>,
  DialogHeader: ({ children }) => <div>{children}</div>,
  DialogTitle: ({ children }) => <h2>{children}</h2>,
}));

jest.mock("lucide-react", () => ({
  AlertCircle: () => <span>AlertCircle</span>,
  AudioLines: () => <span>AudioLines</span>,
  Image: () => <span>Image</span>,
  Sparkles: () => <span>Sparkles</span>,
  Youtube: () => <span>Youtube</span>,
}));

const baseProps = {
  subscriptionStatus: { is_subscribed: false },
  youtubeConnected: false,
  youtubeProfilePicture: "",
  youtubeName: "",
  youtubeEmail: "",
  onConnectYouTube: jest.fn(),
  onDisconnectYouTube: jest.fn(),
  onOpenAnalytics: jest.fn(),
  onOpenUpgrade: jest.fn(),
  hasPaidAnalyticsAccess: false,
  tagsSectionProps: {},
  descriptionsSectionProps: {},
  uploadStudioProps: {},
};

describe("PublishWorkflow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    window.HTMLElement.prototype.scrollIntoView = jest.fn();
  });

  const wrapOf = (testId) => screen.getByTestId(testId).closest("[hidden]") ? "hidden" : "shown";

  test("renders workflow sections in metadata-first order", () => {
    render(<PublishWorkflow {...baseProps} />);

    expect(screen.getByText("1. Build Metadata")).toBeInTheDocument();
    expect(screen.getByTestId("tags-section-editor")).toBeInTheDocument();
    expect(screen.getByTestId("descriptions-section-editor")).toBeInTheDocument();
    expect(screen.getByText("Upload")).toBeInTheDocument();
    expect(screen.getByTestId("upload-studio")).toBeInTheDocument();
  });

  test("asks what you're posting first and shows neither upload until you pick", () => {
    render(<PublishWorkflow {...baseProps} />);

    expect(screen.getByRole("heading", { name: "What are you posting?" })).toBeInTheDocument();
    expect(wrapOf("quick-upload")).toBe("hidden");
    expect(wrapOf("upload-studio")).toBe("hidden");
  });

  test("picking a still picture shows only the quick upload card and remembers it", () => {
    render(<PublishWorkflow {...baseProps} />);
    fireEvent.click(screen.getByRole("button", { name: /a still picture/i }));

    expect(wrapOf("quick-upload")).toBe("shown");
    expect(wrapOf("upload-studio")).toBe("hidden");
    expect(screen.queryByRole("heading", { name: "What are you posting?" })).not.toBeInTheDocument();
    expect(screen.getByText("Posting a still picture")).toBeInTheDocument();
    expect(window.localStorage.getItem("smb.uploadKind")).toBe("still");
  });

  test("the switch moves between the two, and the last pick comes back next time", () => {
    const { unmount } = render(<PublishWorkflow {...baseProps} />);
    fireEvent.click(screen.getByRole("button", { name: /a moving video/i }));
    expect(wrapOf("upload-studio")).toBe("shown");
    expect(wrapOf("quick-upload")).toBe("hidden");

    fireEvent.click(screen.getByRole("button", { name: "Switch to a still picture" }));
    expect(wrapOf("quick-upload")).toBe("shown");
    expect(wrapOf("upload-studio")).toBe("hidden");
    unmount();

    render(<PublishWorkflow {...baseProps} />);
    expect(screen.getByText("Posting a still picture")).toBeInTheDocument();
    expect(wrapOf("quick-upload")).toBe("shown");
  });

  test("Make it move on the quick card switches to the Studio with its details", () => {
    window.localStorage.setItem("smb.uploadKind", "still");
    render(<PublishWorkflow {...baseProps} />);

    fireEvent.click(screen.getByRole("button", { name: /open the full studio/i }));
    expect(screen.getByTestId("upload-studio")).toHaveTextContent("handoff:Night Drive");
    expect(wrapOf("upload-studio")).toBe("shown");
    expect(wrapOf("quick-upload")).toBe("hidden");
    expect(window.localStorage.getItem("smb.uploadKind")).toBe("moving");
  });

  test("fires toolbar actions", () => {
    window.localStorage.setItem("smb.uploadKind", "moving");
    render(<PublishWorkflow {...baseProps} />);

    fireEvent.click(screen.getByRole("button", { name: /analytics/i }));
    fireEvent.click(screen.getByRole("button", { name: /upgrade/i }));
    fireEvent.click(screen.getByRole("button", { name: /connect youtube/i }));

    expect(baseProps.onOpenAnalytics).toHaveBeenCalledTimes(1);
    expect(baseProps.onOpenUpgrade).toHaveBeenCalledTimes(1);
    expect(baseProps.onConnectYouTube).toHaveBeenCalledTimes(1);
  });
});
