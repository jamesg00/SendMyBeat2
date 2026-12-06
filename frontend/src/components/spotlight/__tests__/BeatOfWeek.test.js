import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import BeatOfWeek, { beatOfWeekVideo, youtubeVideoId } from "../BeatOfWeek";

jest.mock("lucide-react", () => new Proxy({}, { get: () => () => null }));

test("parses YouTube links and builds a 16:9-first poster", () => {
  expect(youtubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  const video = beatOfWeekVideo({ video_id: "dQw4w9WgXcQ" });
  expect(video.thumb).toContain("/maxresdefault.jpg");
  expect(video.thumbFallback).toContain("/hqdefault.jpg");
});

test("poster fills the player frame before play", () => {
  render(
    <BeatOfWeek
      preview
      feature={{
        video_id: "dQw4w9WgXcQ",
        title: "STAR",
        username: "alx.made",
        avatar_url: "",
        note: "mel goes hardd",
      }}
    />
  );
  const img = screen.getByRole("button", { name: /play the beat of the week/i }).querySelector("img");
  expect(img).toHaveAttribute("src", expect.stringContaining("maxresdefault.jpg"));
  fireEvent.error(img);
  expect(img).toHaveAttribute("src", expect.stringContaining("hqdefault.jpg"));
  expect(document.querySelector("iframe")).not.toBeInTheDocument();
});
