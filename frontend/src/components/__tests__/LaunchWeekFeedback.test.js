import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import LaunchWeekFeedback from "../LaunchWeekFeedback";

jest.mock("axios");
const props = { API: "/api", userId: "u1" };
beforeEach(() => { jest.clearAllMocks(); axios.get.mockResolvedValue({ data: { eligible: true } }); axios.post.mockResolvedValue({ data: { ok: true } }); });

test("eligible user can submit and gets confirmation", async () => {
  render(<LaunchWeekFeedback {...props} />);
  const field = await screen.findByLabelText(/What could be better/);
  expect(screen.getByRole("button", { name: "Send feedback" })).toBeDisabled();
  fireEvent.change(field, { target: { value: "Make uploading clearer" } });
  fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
  expect(await screen.findByText("Thanks for your feedback!")).toBeInTheDocument();
  expect(axios.post).toHaveBeenCalledWith("/api/feedback/launch-week", { worked: "", improve: "Make uploading clearer", broken: "" });
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("ineligible users and unavailable API do not see a popup", async () => {
  axios.get.mockResolvedValueOnce({ data: { eligible: false } });
  const { unmount } = render(<LaunchWeekFeedback {...props} />);
  await waitFor(() => expect(axios.get).toHaveBeenCalled());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  unmount();
  axios.get.mockRejectedValueOnce(new Error("offline"));
  render(<LaunchWeekFeedback {...props} />);
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("does not interrupt a busy dashboard and remembers dismissal", async () => {
  const { rerender } = render(<LaunchWeekFeedback {...props} paused />);
  await waitFor(() => expect(axios.get).toHaveBeenCalled());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  rerender(<LaunchWeekFeedback {...props} />);
  fireEvent.click(await screen.findByRole("button", { name: "No thanks" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(axios.post).toHaveBeenCalledWith("/api/feedback/launch-week/dismiss");
});

test("failed submit preserves answers and permits retry", async () => {
  axios.post.mockRejectedValueOnce(new Error("offline"));
  render(<LaunchWeekFeedback {...props} />);
  fireEvent.change(await screen.findByLabelText("What broke or needs fixing?"), { target: { value: "Upload stuck" } });
  fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save");
  expect(screen.getByLabelText("What broke or needs fixing?")).toHaveValue("Upload stuck");
  fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
  expect(await screen.findByText("Thanks for your feedback!")).toBeInTheDocument();
});

test("Escape dismisses the popup even when persistence is unavailable", async () => {
  axios.post.mockRejectedValueOnce(new Error("offline"));
  render(<LaunchWeekFeedback {...props} />);
  await screen.findByRole("dialog");
  fireEvent.keyDown(document, { key: "Escape", code: "Escape", keyCode: 27 });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(axios.post).toHaveBeenCalledWith("/api/feedback/launch-week/dismiss");
});

test("prevents duplicate submissions while the first save is pending", async () => {
  let finish;
  axios.post.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  render(<LaunchWeekFeedback {...props} />);
  fireEvent.change(await screen.findByLabelText("What worked well?"), { target: { value: "Easy uploads" } });
  fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
  expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Saving…" }));
  expect(axios.post).toHaveBeenCalledTimes(1);
  finish({ data: { ok: true } });
  expect(await screen.findByText("Thanks for your feedback!")).toBeInTheDocument();
});
