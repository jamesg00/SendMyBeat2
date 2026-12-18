import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import ProducerNameStep from "../ProducerNameStep";

jest.mock("axios");
jest.mock("@/App", () => ({ API: "http://api.test" }));
jest.mock("@/lib/auth", () => ({ setAuthToken: jest.fn() }));
jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  axios.post.mockResolvedValue({ data: { user: { username: "beatmaker" } } });
});

const fillAndSubmit = () => {
  fireEvent.change(screen.getByTestId("producer-name-input"), { target: { value: "Beat Maker" } });
  fireEvent.click(screen.getByTestId("producer-name-submit"));
};

test("the email box starts unticked and sends no consent by default", async () => {
  const onDone = jest.fn();
  render(<ProducerNameStep open onDone={onDone} />);
  const box = screen.getByRole("checkbox", { name: /Email me SendMyBeat news/ });
  expect(box).not.toBeChecked();
  fillAndSubmit();
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(axios.post).toHaveBeenCalledWith("http://api.test/auth/producer-name", { name: "beatmaker", email_opt_in: false });
});

test("ticking the box sends yes", async () => {
  render(<ProducerNameStep open onDone={jest.fn()} />);
  fireEvent.click(screen.getByRole("checkbox", { name: /Email me SendMyBeat news/ }));
  fillAndSubmit();
  await waitFor(() => expect(axios.post).toHaveBeenCalledWith("http://api.test/auth/producer-name", { name: "beatmaker", email_opt_in: true }));
});
