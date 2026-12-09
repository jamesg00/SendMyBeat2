import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import Unsubscribe from "../Unsubscribe";

let mockToken = "tok123";

jest.mock("axios");
jest.mock("react-router-dom", () => ({
  useSearchParams: () => [new URLSearchParams(mockToken ? `token=${mockToken}` : "")],
  Link: ({ to, children }) => <a href={to}>{children}</a>,
}));
jest.mock("@/App", () => ({ API: "http://api.test" }));
jest.mock("@/components/ui/button", () => ({
  Button: ({ children, onClick, ...props }) => (
    <button type="button" onClick={onClick} {...props}>{children}</button>
  ),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockToken = "tok123";
});

test("unsubscribes once on load (strict mode too) and can turn emails back on", async () => {
  axios.post.mockResolvedValue({ data: { success: true, email_opt_in: false } });
  render(
    <React.StrictMode>
      <Unsubscribe />
    </React.StrictMode>,
  );
  expect(await screen.findByText("You're unsubscribed")).toBeInTheDocument();
  expect(screen.getByText(/won't get news emails from SendMyBeat anymore/)).toBeInTheDocument();
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledWith("http://api.test/email/unsubscribe", null, { params: { token: "tok123" } });

  axios.post.mockResolvedValueOnce({ data: { success: true, email_opt_in: true } });
  fireEvent.click(screen.getByRole("button", { name: "Turn emails back on" }));
  expect(await screen.findByText("Emails are back on")).toBeInTheDocument();
  expect(axios.post).toHaveBeenLastCalledWith("http://api.test/email/resubscribe", null, { params: { token: "tok123" } });
  expect(screen.getByText("Log in to SendMyBeat").closest("a")).toHaveAttribute("href", "/?login=1");
});

test("a bad link shows the problem and no turn-back-on button", async () => {
  axios.post.mockRejectedValue({ response: { status: 400, data: { detail: "This link doesn't work." } } });
  render(<Unsubscribe isAuthenticated />);
  expect(await screen.findByText("That link didn't work")).toBeInTheDocument();
  expect(screen.getByText(/Change your email choice in Settings/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Turn emails back on" })).not.toBeInTheDocument();
  expect(screen.getByText("Open Settings").closest("a")).toHaveAttribute("href", "/dashboard?tab=settings");
});

test("a link with no token sends nothing", async () => {
  mockToken = "";
  render(<Unsubscribe />);
  expect(screen.getByText(/missing its code/)).toBeInTheDocument();
  await waitFor(() => expect(axios.post).not.toHaveBeenCalled());
});
