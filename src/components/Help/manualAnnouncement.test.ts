import { describe, it, expect } from "vitest";
import { shouldAnnounceManual } from "./manualAnnouncement";

describe("shouldAnnounceManual", () => {
  it("announces once, not during a tutorial", () => {
    expect(shouldAnnounceManual({ metadata: {}, seenHere: false, tutorialRunning: false })).toBe(true);
    expect(shouldAnnounceManual({ metadata: { helpManualAnnounced: "x" }, seenHere: false, tutorialRunning: false })).toBe(false);
    expect(shouldAnnounceManual({ metadata: {}, seenHere: true, tutorialRunning: false })).toBe(false);
    expect(shouldAnnounceManual({ metadata: {}, seenHere: false, tutorialRunning: true })).toBe(false);
  });
});
