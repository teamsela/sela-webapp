// How much of the Masoretic pointing to show on passage Hebrew.
//
//   full       — consonants + niqqud + cantillation (the source text as-is)
//   niqqud     — consonants + vowel points; cantillation hidden
//   consonants — bare consonantal text
//
// Display only: stored text and every analysis (accents, pausal forms,
// sounds) keep reading the full wlcWord.
//
// Maqqef (U+05BE) and sof pasuq (U+05C3) are punctuation and stay in every
// mode. Meteg (U+05BD) is grouped with cantillation: in the poetic books it
// often marks silluq, and it is not a vowel.

export type Vocalization = "full" | "niqqud" | "consonants";

export const DEFAULT_VOCALIZATION: Vocalization = "full";

export const VOCALIZATION_OPTIONS: { value: Vocalization; label: string; sample: string }[] = [
  { value: "full", label: "Niqqud + cantillation", sample: "רֹ֝עִ֗י" },
  { value: "niqqud", label: "Niqqud only", sample: "רֹעִי" },
  { value: "consonants", label: "Consonants only", sample: "רעי" },
];

export function isVocalization(value: unknown): value is Vocalization {
  return value === "full" || value === "niqqud" || value === "consonants";
}

// Accents U+0591–U+05AF, meteg U+05BD, paseq U+05C0.
const CANTILLATION_MARKS = /[֑-ֽ֯׀]/g;
// Sheva…qubuts, dagesh/mappiq U+05B0–U+05BC, rafe U+05BF, shin/sin dots
// U+05C1–U+05C2, upper/lower dots U+05C4–U+05C5, qamats qatan U+05C7,
// and the combining grapheme joiner some source words carry.
const NIQQUD_MARKS = /[ְ-ׇּֿׁׂׅׄ͏]/g;

export function applyVocalization(hebrew: string, mode: Vocalization): string {
  if (mode === "full" || !hebrew) return hebrew;
  let out = hebrew.normalize("NFD").replace(CANTILLATION_MARKS, "");
  if (mode === "consonants") out = out.replace(NIQQUD_MARKS, "");
  return out.normalize("NFC");
}
