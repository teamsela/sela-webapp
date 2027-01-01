import { MANUAL, type ManualIcon } from "./manual";

// Names for the icons in the Markdown copy (the app draws the icon itself).
const ICON_NAME: Record<ManualIcon, string> = {
  fill: "Fill color",
  border: "Border color",
  font: "Font color",
  clear: "Clear color",
  "clear-all": "Clear workspace color",
  boxes: "Boxes",
  uniform: "Uniform boxes",
  "indent-add": "Add indent",
  "indent-remove": "Remove indent",
  gloss: "Edit gloss",
  "line-new": "New line",
  "line-prev": "Merge with previous line",
  "line-next": "Merge with next line",
  "strophe-new": "New strophe",
  "strophe-prev": "Merge with previous strophe",
  "strophe-next": "Merge with next strophe",
  "stanza-new": "New stanza",
  "stanza-prev": "Merge with previous stanza",
  "stanza-next": "Merge with next stanza",
  "stanza-side": "Two columns",
  "stanza-stack": "Two rows",
  "width-compact": "Arrows outward",
  "width-full": "Arrows inward",
  undo: "Undo",
  redo: "Redo",
  "lang-hebrew": "א",
  "lang-both": "אA",
  "lang-english": "A",
  "lang-arrow": "⌄",
  heading: "Strophe heading",
  select: "Select",
  collapse: "Collapse",
  trash: "Trash",
  plus: "+",
  info: "ⓘ",
  play: "Play",
};

const text = (t: string) =>
  t.replace(/\[\[he:([^\]]+)\]\]/g, "$1").replace(/\{\{([a-z-]+)\}\}(\s+)?/g, (_m, key: ManualIcon, space?: string) => `\`${ICON_NAME[key] ?? key}\`${space ?? ""}`)
    // "Click `New line` New line." reads twice: drop the repeated name.
    .replace(/`([^`]+)` \1/g, "`$1`");

/** The whole manual as Markdown (docs/user-manual.md), for reading outside the app. */
export const manualToMarkdown = (): string => {
  const out: string[] = [
    "# Sela Manual",
    "",
    "<!-- Generated from src/lib/help/manual.ts. Edit that file, then run: npx vitest run src/lib/help -u -->",
    "",
    "The same text appears in the app under profile menu › Sela Manual, and in the ⓘ pop-ups. Names in `code` are buttons; the app shows their icons.",
    "",
  ];
  MANUAL.forEach((part, i) => {
    out.push(`## ${i + 1}. ${part.title}`, "", part.intro, "");
    part.sections.forEach((s) => {
      out.push(`### ${s.title}`, "");
      if (s.intro?.length) {
        s.intro.forEach((p) => out.push(text(p), ""));
      }
      if (s.significance?.length) {
        out.push("#### Why it matters", "");
        s.significance.forEach((x) => out.push(`- ${text(x)}`));
        out.push("");
      }
      s.topics.forEach((t) => {
        out.push(`#### ${t.title}`, "");
        if (t.summary) out.push(text(t.summary), "");
        if (t.steps?.length) {
          t.steps.forEach((st, n) => out.push(`${n + 1}. ${text(st)}`));
          out.push("");
        }
        if (t.result) out.push(`**You'll see:** ${text(t.result)}`, "");
        if (t.details?.length) {
          out.push("**Good to know:**", "");
          t.details.forEach((d) => out.push(`- ${text(d)}`));
          out.push("");
        }
        if (t.needs) out.push(`**Works when:** ${text(t.needs)}`, "");
      });
      s.reference?.forEach((r) => {
        out.push(`#### ${r.heading}`, "");
        r.items.forEach((x) => out.push(`- ${text(x)}`));
        out.push("");
      });
      if (s.notes?.length) {
        out.push("#### Additional notes", "");
        s.notes.forEach((x) => out.push(`- ${text(x)}`));
        out.push("");
      }
      if (s.source) out.push(`*Source: ${text(s.source)}*`, "");
    });
  });
  return out.join("\n");
};
