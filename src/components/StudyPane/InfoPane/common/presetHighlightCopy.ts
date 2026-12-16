// Copy shared by the letter-level tools (PGN Hebrew Affixes, Hebrew Sound
// Distribution, Hebrew Letters Distribution). Unlike the other Smart tools,
// their chips can't be recoloured with the toolbar: they use preset colours
// and are applied only through Smart Highlight.

/** One-liner shown in the open panel, under the visibility note. */
export const PRESET_HIGHLIGHT_HINT =
  "Select chips, then press Smart Highlight (or press it with none selected to color all). Toolbar colors don't apply here.";

/** Full instructions for the info pop-up. */
export const PRESET_HIGHLIGHT_HOW_TO =
  "This tool uses preset colors and can't be recolored with the toolbar's color tools. Select one or more chips, then press Smart Highlight to color their letters; chips you select later are added to what is already highlighted. Press Smart Highlight with no chips selected to color every chip at once, and Clear Highlight to remove them all. Only one of PGN Hebrew Affixes, Hebrew Sound Distribution and Hebrew Letters Distribution can be shown at a time: turning one on turns the others off.";
