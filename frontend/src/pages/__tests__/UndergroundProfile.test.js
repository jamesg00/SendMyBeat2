import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import UndergroundProfile from "../UndergroundProfile";

const mockNavigate = jest.fn();

jest.mock("axios");
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ slug: "ok" }),
}));
jest.mock("@/App", () => ({ API: "http://api.test" }));
jest.mock("@/lib/auth", () => ({ getAuthToken: () => null }));
jest.mock("@/components/AppShell", () => ({ children }) => <div>{children}</div>);
jest.mock("@/components/BrandLogo", () => () => <div>logo</div>);
jest.mock("@/components/SpotlightParticles", () => () => null);
jest.mock("@/components/ui/button", () => ({
  Button: ({ children, onClick, ...props }) => (
    <button type="button" onClick={onClick} {...props}>{children}</button>
  ),
}));
jest.mock("@/components/ui/input", () => ({ Input: (props) => <input {...props} /> }));
jest.mock("@/components/ui/textarea", () => ({ Textarea: (props) => <textarea {...props} /> }));
jest.mock("lucide-react", () => new Proxy({}, { get: () => () => null }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const profile = {
  username: "ok",
  bio: "American record producer from Charlotte.",
  banner_url: "https://img.example/banner.jpg",
  avatar_url: "https://img.example/avatar.jpg",
  top_beat_url: "https://www.youtube.com/watch?v=abc123",
  samples: [],
  social_links: { instagram: "https://instagram.com/ok" },
  tags: [],
  claimed: false,
};

beforeEach(() => {
  mockNavigate.mockReset();
  axios.get.mockResolvedValue({ data: { profile } });
});

test("backs to Spotlight and links the producer name to the top beat", async () => {
  render(<UndergroundProfile />);
  await waitFor(() => expect(screen.getByTestId("ug-top-beat-name")).toBeInTheDocument());
  const nameLink = screen.getByTestId("ug-top-beat-name");
  expect(nameLink).toHaveAttribute("href", "https://www.youtube.com/watch?v=abc123");
  expect(nameLink).toHaveTextContent("ok");
  expect(screen.queryByText("Top beat")).not.toBeInTheDocument();
  expect(screen.getByText("American record producer from Charlotte.")).toBeInTheDocument();
  fireEvent.click(screen.getByTestId("ug-back-spotlight"));
  expect(mockNavigate).toHaveBeenCalledWith("/spotlight");
});

test("keeps a plain name when there is no top beat", async () => {
  axios.get.mockResolvedValue({
    data: { profile: { ...profile, top_beat_url: "", top_beat: null } },
  });
  render(<UndergroundProfile />);
  await waitFor(() => expect(screen.getByRole("heading", { name: /ok/i })).toBeInTheDocument());
  expect(screen.queryByTestId("ug-top-beat-name")).not.toBeInTheDocument();
  expect(screen.queryByText(/opens their top beat/i)).not.toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: /beats/i })).not.toBeInTheDocument();
});
