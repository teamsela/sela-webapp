/*
  The Hebrew fonts the exports name and draw with. Files name the font
  rather than carry it (Word, PowerPoint, Keynote and the Google apps don't
  use fonts carried in a file): SBL Hebrew shows only where it is installed
  (free from the SBL), and the Google apps offer only Google Fonts, so Noto
  Serif Hebrew (a Google Font with every vowel point and accent) is the
  choice for Google Docs and Slides. Previews, printed pages and pictures
  use Sela's own copy of either font.
*/
export type HebrewFont = "sbl" | "noto";
export const HEBREW_FONTS: Record<HebrewFont, { name: string; css: string; file: string; format: string; local: string[] }> = {
  sbl: { name: "SBL Hebrew", css: "'Sela SBL Hebrew','SBL Hebrew','Times New Roman',serif", file: "/fonts/SBL_BLit.ttf", format: "truetype", local: ["SBL Hebrew", "SBLHebrew", "SBL BibLit"] },
  noto: { name: "Noto Serif Hebrew", css: "'Sela Noto Serif Hebrew','Noto Serif Hebrew','Times New Roman',serif", file: "/fonts/NotoSerifHebrew-Regular.woff2", format: "woff2", local: ["Noto Serif Hebrew", "NotoSerifHebrew-Regular"] },
};
/** The @font-face for a Hebrew font, from Sela's own copy at `origin` (installed copies first). */
export const hebrewFontFace = (f: HebrewFont, origin: string) => {
  const h = HEBREW_FONTS[f];
  return `@font-face{font-family:'Sela ${h.name}';src:${h.local.map((l) => `local('${l}')`).join(",")},url('${origin}${h.file}') format('${h.format}');unicode-range:U+0590-05FF,U+FB1D-FB4F;}`;
};
/** Where to get SBL Hebrew (free for non-commercial use). */
export const SBL_HEBREW_URL = "https://sbl-site.org/educational/BiblicalFonts_SBLHebrew.aspx";
