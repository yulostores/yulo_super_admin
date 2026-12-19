import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockMutation, renderScreen } from "../utils";

const m = vi.hoisted(() => ({}));
vi.mock("@/screens/AdminLayout", async () => ({ default: (await import("../utils")).FakeLayout }));
vi.mock("@/hooks/admin/useTrainingVideos", () => ({
  useTrainingVideos: () => ({ data: m.videos, isLoading: false, isError: false }),
  useSaveTrainingVideo: () => m.save,
  useRemoveTrainingVideo: () => m.remove,
  useReorderTrainingVideos: () => m.reorder,
}));

import TrainingVideos from "@/screens/deliveryPartners/TrainingVideos";

const video = (n, extra = {}) => ({
  _id: `v${n}`,
  title: `Video ${n}`,
  description: "",
  youtubeId: `aaaaaaaaaa${n}`,
  url: `https://www.youtube.com/watch?v=aaaaaaaaaa${n}`,
  isActive: true,
  ...extra,
});

beforeEach(() => {
  for (const k of ["save", "remove", "reorder"]) m[k] = mockMutation();
  m.videos = [video(1), video(2, { isActive: false })];
});

describe("Training videos", () => {
  it("adds a pasted link, with the title left to YouTube", async () => {
    const user = userEvent.setup();
    renderScreen(<TrainingVideos />);
    await user.click(screen.getByRole("button", { name: "Add video" }));
    await user.click(screen.getByRole("button", { name: "Add video" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Paste the video's YouTube link.");
    await user.type(screen.getByLabelText("YouTube link"), "https://youtu.be/M7lc1UVf-VE");
    await user.click(screen.getByRole("button", { name: "Add video" }));
    expect(m.save.mutateAsync).toHaveBeenCalledWith({ id: undefined, body: { url: "https://youtu.be/M7lc1UVf-VE", description: "" } });
    expect(screen.queryByLabelText("YouTube link")).toBeNull();
  });

  it("shows the server's reason and keeps the form open", async () => {
    m.save.mutateAsync = vi.fn().mockRejectedValue(new Error("This video is private"));
    const user = userEvent.setup();
    renderScreen(<TrainingVideos />);
    await user.click(screen.getByRole("button", { name: "Add video" }));
    await user.type(screen.getByLabelText("YouTube link"), "https://youtu.be/M7lc1UVf-VE");
    await user.click(screen.getByRole("button", { name: "Add video" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This video is private");
    expect(screen.getByLabelText("YouTube link")).toHaveValue("https://youtu.be/M7lc1UVf-VE");
  });

  it("reorders, shows or hides, and asks before removing", async () => {
    const user = userEvent.setup();
    renderScreen(<TrainingVideos />);
    expect(screen.getByRole("button", { name: "Move Video 1 up" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Move Video 1 down" }));
    expect(m.reorder.mutate.mock.calls[0][0]).toEqual(["v2", "v1"]);
    await user.click(screen.getByRole("switch", { name: "Show Video 2 to riders" }));
    expect(m.save.mutate.mock.calls[0][0]).toEqual({ id: "v2", body: { isActive: true } });
    await user.click(screen.getByRole("button", { name: "Remove Video 1" }));
    expect(m.remove.mutateAsync).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Remove" }));
    expect(m.remove.mutateAsync.mock.calls[0][0]).toBe("v1");
  });
});
