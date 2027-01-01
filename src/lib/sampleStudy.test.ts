import { describe, expect, it } from "vitest";
import type { StudyMetadata } from "./data";
import { openOnFirstLayer, scaleToShow } from "./sampleStudy";

describe("openOnFirstLayer", () => {
  const layer = (id: number) => ({ id, name: `Layer ${id}`, fill: "", border: "", text: "" });
  const overview = { 1: { stanzaDiv: true } };
  const latest = { 2: { stanzaDiv: true } };
  const study = {
    words: latest,
    activeLayerId: 8,
    layerDefs: [layer(0), layer(8)],
    layerWordMaps: { 0: overview, 8: {} },
    scaleValue: 0.85,
  } as unknown as StudyMetadata;

  it("shows the first layer and keeps the latest work of the one that was open", () => {
    expect(openOnFirstLayer(study)).toEqual({
      ...study, words: overview, activeLayerId: 0, layerWordMaps: { 0: overview, 8: latest },
    });
  });

  it("leaves a study already on its first layer, or without layers, alone", () => {
    const onFirst = { ...study, activeLayerId: 0 };
    expect(openOnFirstLayer(onFirst)).toBe(onFirst);
    const plain = { words: {} } as StudyMetadata;
    expect(openOnFirstLayer(plain)).toBe(plain);
  });
});

describe("scaleToShow", () => {
  const area = { width: 960, height: 730 };

  it("keeps the zoom when the stanza already fits", () => {
    expect(scaleToShow(0.85, { right: 557, bottom: 700 }, area)).toBe(0.85);
  });

  it("zooms out until its far corner is in view", () => {
    const scale = scaleToShow(0.85, { right: 557, bottom: 784 }, area);
    expect(scale).toBe(0.78);
    expect((784 * scale) / 0.85).toBeLessThan(area.height);
    expect(scaleToShow(1, { right: 1192, bottom: 100 }, area)).toBe(0.8);
  });

  it("stops while the words can still be read, and never zooms in", () => {
    expect(scaleToShow(0.85, { right: 557, bottom: 5000 }, area)).toBe(0.5);
    expect(scaleToShow(0.4, { right: 557, bottom: 5000 }, area)).toBe(0.4);
  });
});
