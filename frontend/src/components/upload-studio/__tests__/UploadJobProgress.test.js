import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import UploadJobProgress from "../UploadJobProgress";

test("keeps encode/meta rows while stage text changes", () => {
  const { rerender, container } = render(
    <UploadJobProgress
      title="Upload Job Progress"
      stageText="Queued — waiting for a worker"
      progress={12}
      stageKey="queued"
      onCancel={() => {}}
    />,
  );

  expect(container.querySelector(".up-job.us-job-progress")).toBeInTheDocument();
  expect(container.querySelector(".us-job-stage")).toHaveTextContent("Queued — waiting for a worker");
  expect(container.querySelector(".us-job-encode")).not.toBeInTheDocument();
  expect(container.querySelector(".us-job-pipe")).toBeInTheDocument();
  expect(screen.getByText("Queued")).toHaveClass("is-active");
  expect(container.querySelector(".smb-bar-fill--acc")).toBeInTheDocument();
  expect(container.querySelector(".us-job-pct")).toHaveTextContent("12%");

  rerender(
    <UploadJobProgress
      title="Upload Job Progress"
      stageText="Encoding — building your YouTube video from the beat and artwork"
      progress={48}
      encodeProgress={61}
      showEncode
      elapsed="1m 12s"
      stageKey="ffmpeg_render"
      onCancel={() => {}}
    />,
  );

  expect(container.querySelector(".us-job-encode")).toBeInTheDocument();
  expect(container.querySelector(".us-job-sub").children).toHaveLength(2);
  expect(screen.getByText("Encode")).toHaveClass("is-active");
  expect(screen.getByText("Running 1m 12s")).toBeInTheDocument();
  expect(screen.getByText("Encode 61%")).toBeInTheDocument();
});

test("cancel button stays clickable and does not submit twice while cancelling", () => {
  const onCancel = jest.fn();
  const { rerender } = render(
    <UploadJobProgress title="Uploading…" stageText="Preparing" progress={5} onCancel={onCancel} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel upload" }));
  expect(onCancel).toHaveBeenCalledTimes(1);

  rerender(
    <UploadJobProgress title="Uploading…" stageText="Preparing" progress={5} onCancel={onCancel} cancelling />,
  );
  expect(screen.getByRole("button", { name: "Cancelling…" })).toBeDisabled();
});

test("local bake stays compact without the server pipe", () => {
  const { container } = render(
    <UploadJobProgress
      title="Rendering visualizer"
      stageText="Building frames on this device…"
      progress={8}
      showPipe={false}
      onCancel={() => {}}
    />,
  );
  expect(container.querySelector(".us-job-progress")).toHaveClass("is-compact");
  expect(container.querySelector(".us-job-pipe")).not.toBeInTheDocument();
  expect(container.querySelector(".us-job-encode")).not.toBeInTheDocument();
  expect(container.querySelector(".us-job-title")).toHaveTextContent("Rendering visualizer");
  expect(container.querySelector(".us-job-stage")).toHaveTextContent("Building frames on this device…");
  expect(container.querySelector(".us-job-pct")).toHaveTextContent("8%");
  expect(container.querySelector(".us-job-title")).not.toHaveTextContent("%");
});

test("uses existing Create meter classes for the site look", () => {
  const { container } = render(
    <UploadJobProgress title="Upload Job Progress" stageText="Queued" progress={20} stageKey="queued" />,
  );
  expect(container.querySelector(".up-job.us-job-progress")).toBeInTheDocument();
  expect(container.querySelector(".smb-bar")).toBeInTheDocument();
  expect(container.querySelector(".smb-bar-fill--acc")).toBeInTheDocument();
  expect(container.querySelector(".us-job-pct")).toHaveTextContent("20%");
});
