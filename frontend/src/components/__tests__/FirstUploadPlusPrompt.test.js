import { maybeShowFirstUploadPlusPrompt, markFirstUploadPlusPromptSeen } from "@/components/FirstUploadPlusPrompt";

describe("maybeShowFirstUploadPlusPrompt", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("skips paid users and already-seen browsers", () => {
    expect(maybeShowFirstUploadPlusPrompt({ isSubscribed: true, onShow: () => {} })).toBe(false);
    markFirstUploadPlusPromptSeen();
    expect(maybeShowFirstUploadPlusPrompt({ isSubscribed: false, onShow: () => {} })).toBe(false);
  });

  it("shows once for a free user", () => {
    let shown = false;
    expect(
      maybeShowFirstUploadPlusPrompt({
        isSubscribed: false,
        onShow: () => {
          shown = true;
        },
      }),
    ).toBe(true);
    expect(shown).toBe(true);
  });
});
