import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

import { manualToMarkdown } from "./manualMarkdown";

describe("docs/user-manual.md", () => {
  it("matches the manual in the app", async () => {
    // `npx vitest run src/lib/help -u` rewrites the file after a manual edit.
    await expect(manualToMarkdown()).toMatchFileSnapshot(join(process.cwd(), "docs/user-manual.md"));
  });

  it("names every icon", () => {
    expect(manualToMarkdown()).not.toMatch(/\{\{/);
    expect(readFileSync(join(process.cwd(), "docs/user-manual.md"), "utf8")).toContain("# Sela Manual");
  });
});
