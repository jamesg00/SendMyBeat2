import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import SpotlightCard from "../SpotlightCard";

jest.mock("lucide-react", () => new Proxy({}, { get: () => () => null }));

test("industry underground cards skip hollow zero-beat stats", () => {
  render(
    <SpotlightCard
      producer={{
        underground: true,
        username: "ok",
        bio: "Charlotte producer",
        verification_status: "approved",
        samples: [],
        top_beat_url: "",
      }}
    />
  );
  expect(screen.getByText("Industry pick")).toBeInTheDocument();
  expect(screen.getByText("View profile")).toBeInTheDocument();
  expect(screen.queryByText(/0\s+beats/i)).not.toBeInTheDocument();
});

test("underground cards with a top beat still show beat affordance", () => {
  render(
    <SpotlightCard
      preview
      producer={{
        underground: true,
        username: "ok",
        bio: "Charlotte producer",
        verification_status: "approved",
        samples: [],
        top_beat_url: "https://www.youtube.com/watch?v=abc",
      }}
    />
  );
  expect(screen.getByText("Top beat")).toBeInTheDocument();
  expect(screen.getByText((_, node) => node?.textContent?.replace(/\s+/g, " ").trim() === "1 beat")).toBeInTheDocument();
});
