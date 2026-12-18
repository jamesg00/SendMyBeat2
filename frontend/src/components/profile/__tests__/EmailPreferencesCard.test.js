import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import { toast } from "sonner";
import { LOADED } from "@/locales";
import en from "@/locales/en";
import EmailPreferencesCard from "../EmailPreferencesCard";

jest.mock("axios");
jest.mock("@/App", () => ({ API: "http://api.test" }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

Object.assign(LOADED.en, en);

beforeEach(() => jest.clearAllMocks());

test("never asked counts as off; turning it on saves right away", async () => {
  const onSaved = jest.fn();
  axios.put.mockResolvedValue({ data: { success: true, email_opt_in: true, email_opt_in_at: "2026-12-09T00:00:00Z" } });
  render(<EmailPreferencesCard user={{ email: "a@b.co", email_opt_in: null }} onSaved={onSaved} />);
  const toggle = screen.getByRole("switch", { name: "Emails from SendMyBeat" });
  expect(toggle).toHaveAttribute("aria-checked", "false");
  expect(screen.queryByText(/Add an email above/)).not.toBeInTheDocument();
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-checked", "true"); // optimistic
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(true, "2026-12-09T00:00:00Z"));
  expect(axios.put).toHaveBeenCalledWith("http://api.test/auth/email-preferences", { email_opt_in: true });
  expect(toast.success).toHaveBeenCalledWith("You'll get emails from SendMyBeat.");
});

test("a failed save flips it back and says so", async () => {
  axios.put.mockRejectedValue(new Error("offline"));
  render(<EmailPreferencesCard user={{ email_opt_in: true }} />);
  expect(screen.getByText(/Add an email above/)).toBeInTheDocument();
  const toggle = screen.getByRole("switch");
  fireEvent.click(toggle);
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't save your email choice. Try again."));
  expect(toggle).toHaveAttribute("aria-checked", "true");
});
