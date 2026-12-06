import { describe, expect, it } from "vitest";
import { applyVocalization } from "./vocalization";

// Psalm 23:1 words, as they appear in the WLC source.
const RO_I = "רֹ֝עִ֗י";
const ECHSAR = "אֶחְסָֽר׃";

describe("applyVocalization", () => {
  it("leaves text untouched in full mode", () => {
    expect(applyVocalization(RO_I, "full")).toBe(RO_I);
  });

  it("removes cantillation but keeps vowels in niqqud mode", () => {
    expect(applyVocalization(RO_I, "niqqud")).toBe("רֹעִי".normalize("NFC"));
  });

  it("removes meteg/silluq with cantillation and keeps sof pasuq", () => {
    expect(applyVocalization(ECHSAR, "niqqud")).toBe("אֶחְסָר׃".normalize("NFC"));
  });

  it("strips to consonants, keeping maqqef and sof pasuq", () => {
    expect(applyVocalization(ECHSAR, "consonants")).toBe("אחסר׃");
    expect(applyVocalization("עַל־מֵ֖י", "consonants")).toBe("על־מי");
  });

  it("removes shin/sin dots and dagesh in consonants mode", () => {
    expect(applyVocalization("נַפְשִׁ֥י", "consonants")).toBe("נפשי");
    expect(applyVocalization("דֶּ֭שֶׁא", "consonants")).toBe("דשא");
  });

  it("keeps the shin dot in niqqud mode", () => {
    expect(applyVocalization("נַפְשִׁ֥י", "niqqud")).toBe("נַפְשִׁי".normalize("NFC"));
  });

  it("handles empty input", () => {
    expect(applyVocalization("", "consonants")).toBe("");
  });
});
