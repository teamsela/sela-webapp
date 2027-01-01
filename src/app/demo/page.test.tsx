import { expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

const { pane } = vi.hoisted(() => ({ pane: vi.fn((_props: Record<string, unknown>) => null) }));
vi.mock("@/components/StudyPane", () => ({ default: pane }));
vi.mock("@/lib/actions", () => ({
  fetchPassageData: async (id: string) => ({ study: { id, metadata: { words: {} } }, bibleData: [] }),
}));

vi.mock("@/lib/sampleStudyChoice", () => ({ getSampleStudy: async () => ({ id: "rec_picked", name: "" }) }));

import DemoPage, { dynamic } from "./page";

it("shows the picked study as its owner last saved it, with every tool", async () => {
  // Without this the page would be a copy made when the site was deployed.
  expect(dynamic).toBe("force-dynamic");
  render(await DemoPage());
  expect(pane.mock.calls[0][0]).toMatchObject({
    isDemo: true, inViewMode: false, passageData: { study: { id: "rec_picked" } },
  });
});
