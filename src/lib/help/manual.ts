/*
  The Sela user manual: one source for the Sela Manual manual (profile
  menu) and for the ⓘ pop-ups beside the toolbar groups and Smart Tools.

  Write every topic as the answer to "How do I...?":
    steps   what to click, in order (short, one action each)
    result  what the reader then sees
    details rules that are easy to miss ("hidden logic"), only when needed
  Keep it short and plain, and use the button names the tooltips show.

  Write {{icon}} inside any text to draw that toolbar icon inline, e.g.
  "Click {{line-new}} New line". The keys are the ManualIcon values below.
*/

/** Icons the manual can draw (in a topic title, or inline as {{key}}). */
export const MANUAL_ICONS = [
  "fill",
  "border",
  "font",
  "clear",
  "clear-all",
  "boxes",
  "uniform",
  "indent-add",
  "indent-remove",
  "gloss",
  "line-new",
  "line-prev",
  "line-next",
  "strophe-new",
  "strophe-prev",
  "strophe-next",
  "stanza-new",
  "stanza-prev",
  "stanza-next",
  "undo",
  "redo",
  "reader",
  "notes",
  "select",
  "collapse",
  "trash",
  "plus",
  "info",
  "play",
] as const;
export type ManualIcon = (typeof MANUAL_ICONS)[number];

export type ManualTopic = {
  id: string;
  /** The question the topic answers, e.g. "How do I create a new line?" */
  title: string;
  icon?: ManualIcon;
  /** The button's name as its tooltip shows it, when the topic is about one button. */
  button?: string;
  /** One or two sentences: what this is or does. */
  summary?: string;
  /** What to click, in order. */
  steps?: string[];
  /** What the reader sees afterwards. */
  result?: string;
  /** Rules that are easy to miss ("hidden logic"), tips and exceptions. */
  details?: string[];
  /** When the button can be used (otherwise it is greyed out). */
  needs?: string;
  /** Extra search words. */
  keywords?: string[];
};

export type ManualSection = {
  id: string;
  title: string;
  /** Short orientation shown above the topics: what the thing is. */
  intro?: string[];
  topics: ManualTopic[];
};

export type ManualPart = {
  id: "box-display" | "toolbar" | "smart-tools";
  title: string;
  intro: string;
  sections: ManualSection[];
};

// Shared notes, used by several tools.
const SMART_HIGHLIGHT_REPLACES =
  "Smart Highlight replaces your colors: it first removes every color in the current layer, and Clear Highlight does not bring them back. Click {{undo}} Undo to restore them, or use a separate layer for Smart Highlights.";
const ONE_HIGHLIGHT_AT_A_TIME =
  "Only one Smart Highlight shows at a time. Turning one on clears the last one.";
const CHIPS_THEN_HIGHLIGHT =
  "To highlight only some chips, click them first, then click Smart Highlight.";
const LETTER_TOOL =
  "A letter tool: it leaves your colors alone, isn't saved with the study, and turns off the other letter tools.";

export const MANUAL: ManualPart[] = [
  /* ───────────────────────────── 1. BOX DISPLAY ───────────────────────────── */
  {
    id: "box-display",
    title: "Box Display",
    intro:
      "The passage in the middle of the screen: words in boxes, boxes in lines, lines in strophes (white boxes), strophes in stanzas (grey boxes).",
    sections: [
      {
        id: "layout",
        title: "The passage",
        intro: [
          "Word box: one Hebrew word and its English gloss, in Hebrew word order.",
          "Line: one row of boxes (a poetic line).",
          "Strophe: a white box of lines that belong together.",
          "Stanza: a grey box of strophes.",
          "A new study is one strophe in one stanza. Divide it with the toolbar's Line, Strophe and Stanza buttons.",
        ],
        topics: [
          {
            id: "select-words",
            title: "How do I select words?",
            steps: [
              "Click a word. It gets a yellow outline.",
              "Click more words to add them. No Shift or Ctrl needed.",
              "Or drag across empty space to select every word the blue box touches.",
              "Click a selected word to deselect it. Click empty space to deselect everything.",
            ],
            result: "Selected words are outlined in yellow, and the toolbar buttons that apply light up.",
            details: [
              "You select either words or strophes, not both: picking one clears the other.",
              "Some buttons depend on which word you click first or last. The Line, Strophe and Stanza topics say which.",
            ],
            keywords: ["click", "drag", "deselect", "selection"],
          },
          {
            id: "select-root",
            title: "How do I select every word from the same root?",
            steps: ["Double-click a word.", "Double-click again to deselect."],
            result: "Every word from that Hebrew root is selected, ready to color.",
            keywords: ["double click", "repeated root", "same word"],
          },
          {
            id: "select-strophe",
            title: "How do I select a whole strophe?",
            icon: "select",
            button: "Select strophe",
            steps: [
              "Click {{select}} at the top corner of the strophe.",
              "Click another strophe's {{select}} to add it. Click again to deselect.",
            ],
            result: "The strophe is outlined in yellow. Color and Strophe/Stanza buttons now act on the whole strophe.",
            details: ["Font color doesn't apply to a strophe; select its words instead."],
            keywords: ["strophe selector", "select icon"],
          },
          {
            id: "collapse",
            title: "How do I collapse a strophe or stanza?",
            icon: "collapse",
            steps: [
              "Click {{collapse}} at the top corner of the strophe (for a stanza, the sideways arrow at its top).",
              "Click it again to expand.",
            ],
            result: "It folds up to save space; a collapsed strophe still shows its notes title. Nothing is deleted.",
            keywords: ["hide", "fold", "chevron", "expand"],
          },
          {
            id: "stanza-title",
            title: "How do I title a stanza?",
            steps: ["Click \"Add title\" at the top of the grey box.", "Type, then press Enter (or click outside) to save. Esc cancels."],
            result: "The title shows at the top of the stanza. Click it to edit.",
            details: ["Merging stanzas keeps both titles, joined with \" | \"."],
            keywords: ["heading", "name stanza"],
          },
          {
            id: "strophe-notes",
            title: "How do I add notes to a strophe?",
            icon: "notes",
            steps: [
              "Click {{notes}} at the top corner of the strophe.",
              "Type a title on the first line, and your notes beneath it. They save as you type.",
              "Click {{notes}} again to close.",
            ],
            result: "The first line becomes the strophe's title, shown on the strophe (even when it is collapsed).",
            details: [
              "Each layer has its own strophe notes.",
              "Merging strophes combines their notes and joins the titles with \" | \".",
            ],
            keywords: ["comment", "heading", "label", "annotation"],
          },
          {
            id: "verse-esv",
            title: "How do I read a verse in the ESV?",
            steps: ["Click a verse number."],
            result: "The verse opens in a small window. Click outside to close.",
            keywords: ["translation", "verse number", "english bible"],
          },
          {
            id: "word-info",
            title: "How do I look up a word?",
            steps: [
              "Click the word.",
              "Click {{info}} Word Information at the bottom of the screen.",
              "Click {{info}} at the end of the bar for the full entry.",
            ],
            result: "You see the Hebrew, transliteration, gloss, morphology, meaning and Strong's number.",
            details: ["With several words selected, it shows the last one you clicked."],
            keywords: ["lexicon", "strong's", "morphology", "parse", "definition", "footer"],
          },
          {
            id: "display-settings",
            title: "How do I change the Hebrew font or vowel marks?",
            steps: [
              "Click your profile picture (top right).",
              "Under Display, choose a Hebrew font or Vocalization.",
            ],
            result: "Vocalization: Niqqud + cantillation (all marks), Niqqud only (vowels), or Consonants only.",
            details: ["A personal setting: it doesn't change the study for others."],
            keywords: ["font", "niqqud", "vowels", "accents", "consonants", "settings", "profile"],
          },
        ],
      },
    ],
  },

  /* ─────────────────────────────── 2. TOOLBAR ─────────────────────────────── */
  {
    id: "toolbar",
    title: "Toolbar",
    intro:
      "The buttons above the passage. Select first, then click. A greyed-out button can't act on your selection: hover over or tap it to see why.",
    sections: [
      {
        id: "zoom",
        title: "Zoom",
        topics: [
          {
            id: "zoom",
            title: "How do I zoom in or out?",
            steps: ["Click + or − to change the size by 5%.", "Or click the percentage and pick 25% to 200%."],
            result: "Only the passage changes size; the toolbar and panels stay the same.",
            keywords: ["zoom", "scale", "size", "enlarge", "reduce"],
          },
        ],
      },
      {
        id: "undo-redo",
        title: "Undo and Redo",
        topics: [
          {
            id: "undo",
            title: "How do I undo a change?",
            icon: "undo",
            button: "Undo",
            steps: ["Click {{undo}} Undo. Each click steps back one change."],
            result: "Colors, divisions, indents, Smart Highlights and layer changes all undo in order.",
            details: ["Undo also brings back colors removed by Smart Highlight or {{clear-all}} Clear all color."],
            needs: "A change to undo.",
            keywords: ["undo", "mistake", "revert", "back"],
          },
          {
            id: "redo",
            title: "How do I redo a change I undid?",
            icon: "redo",
            button: "Redo",
            steps: ["Click {{redo}} Redo. Each click puts back one change you undid."],
            details: ["Making a new change after Undo clears what Redo could put back."],
            needs: "A change you just undid.",
            keywords: ["redo", "forward"],
          },
        ],
      },
      {
        id: "color",
        title: "Color",
        intro: ["Mark what you notice: a repeated word, a speaker, a parallel idea. Colors belong to the current layer."],
        topics: [
          {
            id: "fill",
            title: "How do I color words?",
            icon: "fill",
            button: "Fill color",
            steps: ["Select the words.", "Click {{fill}} Fill color.", "Pick a color."],
            result: "The boxes fill with that color. The bar under the icon shows the current color.",
            needs: "Words or a strophe selected.",
            keywords: ["background", "paint", "highlight", "colour"],
          },
          {
            id: "border",
            title: "How do I outline words?",
            icon: "border",
            button: "Border color",
            steps: ["Select the words.", "Click {{border}} Border color.", "Pick a color."],
            result: "The boxes get a colored border. Combine with a fill to mark two things on one word.",
            needs: "Words or a strophe selected.",
            keywords: ["outline", "frame"],
          },
          {
            id: "font",
            title: "How do I color the letters?",
            icon: "font",
            button: "Font color",
            steps: ["Select the words.", "Click {{font}} Font color.", "Pick a color."],
            needs: "Words selected (not a strophe).",
            keywords: ["text color", "letters"],
          },
          {
            id: "strophe-color",
            title: "How do I color a whole strophe?",
            steps: ["Click the strophe's {{select}}.", "Click {{fill}} Fill color or {{border}} Border color.", "Pick a color."],
            result: "The strophe's box is colored, not its words.",
            keywords: ["strophe background", "section color"],
          },
          {
            id: "clear",
            title: "How do I remove color from some words?",
            icon: "clear",
            button: "Clear color",
            steps: ["Select the words or strophe.", "Click {{clear}} Clear color."],
            result: "Fill, border and font color are removed from the selection.",
            needs: "Words or a strophe selected.",
            keywords: ["remove color", "erase", "reset"],
          },
          {
            id: "clear-all",
            title: "How do I remove all color?",
            icon: "clear-all",
            button: "Clear all color",
            steps: ["Click {{clear-all}} Clear all color. No selection needed."],
            result: "Every color in the current layer is removed. Other layers keep theirs.",
            details: ["Click {{undo}} Undo to bring the colors back."],
            needs: "Some color in the passage.",
            keywords: ["erase all", "reset colors", "start over"],
          },
        ],
      },
      {
        id: "word-box",
        title: "Word Box",
        intro: ["Change how the boxes look, line up parallel words, and edit a gloss."],
        topics: [
          {
            id: "boxes",
            title: "How do I show or hide the boxes?",
            icon: "boxes",
            button: "Enable boxes",
            steps: ["Click {{boxes}} to switch boxes off or on."],
            result: "With boxes off, words run on as plain text. Your markings stay.",
            keywords: ["boxless", "plain text", "hide boxes"],
          },
          {
            id: "uniform",
            title: "How do I make every box the same width?",
            icon: "uniform",
            button: "Enable uniform boxes",
            steps: ["Click {{uniform}}. Click again to turn it off."],
            result: "All boxes are one width, so you can compare line lengths and see which words line up.",
            details: ["Needed for indenting."],
            keywords: ["same width", "equal", "align", "word count"],
          },
          {
            id: "indent",
            title: "How do I indent a word?",
            icon: "indent-add",
            button: "Add indent",
            steps: [
              "Turn on {{uniform}} uniform boxes.",
              "Click one word, usually the first in a line.",
              "Click {{indent-add}} Add indent (up to 3 times).",
            ],
            result: "The word and the rest of its line shift over one box per click, to sit under the word it parallels.",
            needs: "Uniform boxes on and exactly one word selected.",
            keywords: ["indent", "align", "shift", "parallelism", "tab"],
          },
          {
            id: "indent-remove",
            title: "How do I remove an indent?",
            icon: "indent-remove",
            button: "Remove indent",
            steps: ["Click the indented word.", "Click {{indent-remove}} Remove indent."],
            needs: "Uniform boxes on and one indented word selected.",
            keywords: ["outdent", "unindent"],
          },
          {
            id: "gloss",
            title: "How do I edit an English gloss?",
            icon: "gloss",
            button: "Edit English gloss",
            steps: [
              "Switch to the English view (A).",
              "Click one word.",
              "Click {{gloss}} Edit English gloss.",
              "Type, then press Enter to save (Esc cancels).",
            ],
            result: "The new gloss shows in this study only. The Hebrew never changes.",
            needs: "One word selected, in the English view (A).",
            keywords: ["translation", "edit english"],
          },
        ],
      },
      {
        id: "line",
        title: "Line",
        intro: [
          "A line is one row of boxes: a single poetic line. Two or three parallel lines form a bicolon or tricolon.",
          "Line buttons split and join lines inside a strophe. Which words move depends on the word you click.",
        ],
        topics: [
          {
            id: "line-new",
            title: "How do I create a new line?",
            icon: "line-new",
            button: "New line",
            steps: ["Click the word that should start the new line.", "Click {{line-new}} New line."],
            result: "That word and the rest of its line move down to a new line.",
            details: [
              "Select a phrase (adjacent words) instead to make just that phrase its own line. The words after it go to another new line.",
            ],
            needs: "A word that doesn't already start a line.",
            keywords: ["split line", "break", "line break", "colon"],
          },
          {
            id: "line-prev",
            title: "How do I join a line to the line above?",
            icon: "line-prev",
            button: "Merge with previous line",
            steps: ["Click the LAST word of the line.", "Click {{line-prev}} Merge with previous line."],
            result: "The whole line joins the line above.",
            details: [
              "Only words up to the one you click move up. Click a middle word and the rest stay on their own line.",
              "On the first line of a strophe, use {{strophe-prev}} Merge with previous strophe instead.",
            ],
            needs: "A word not on the first line of its strophe.",
            keywords: ["join lines", "combine lines", "merge up"],
          },
          {
            id: "line-next",
            title: "How do I join a line to the line below?",
            icon: "line-next",
            button: "Merge with next line",
            steps: ["Click the FIRST word of the line.", "Click {{line-next}} Merge with next line."],
            result: "The whole line joins the line below.",
            details: [
              "Only words from the one you click onward move down. Click a middle word and the words before it stay.",
              "On the last line of a strophe, use {{strophe-next}} Merge with next strophe instead.",
            ],
            needs: "A word not on the last line of its strophe.",
            keywords: ["join lines", "combine lines", "merge down"],
          },
        ],
      },
      {
        id: "strophe",
        title: "Strophe",
        intro: [
          "A strophe is a group of lines with one thought, often a bicolon or tricolon or a few of them. It ends where the grammar, image, speaker or purpose changes.",
          "Each strophe is a white box with {{select}} select, {{notes}} notes and {{collapse}} collapse at its top corner. A new study starts as one strophe.",
        ],
        topics: [
          {
            id: "strophe-new",
            title: "How do I create a new strophe?",
            icon: "strophe-new",
            button: "New strophe",
            steps: [
              "Click the word that should begin the new strophe (usually the first word of a line).",
              "Click {{strophe-new}} New strophe.",
            ],
            result: "A new white box starts at that word, holding everything to the end of the old strophe.",
            details: [
              "Select several adjacent words instead to make just those words a strophe. The words after them become another strophe.",
            ],
            needs: "A word, or adjacent words.",
            keywords: ["split strophe", "divide", "section", "break"],
          },
          {
            id: "strophe-prev",
            title: "How do I join a strophe to the one above?",
            icon: "strophe-prev",
            button: "Merge with previous strophe",
            steps: [
              "Click the strophe's {{select}} (or any one word in it).",
              "Click {{strophe-prev}} Merge with previous strophe.",
            ],
            result: "The whole strophe joins the one above.",
            details: [
              "With several words selected, only the part up to the last selected word moves up.",
              "Strophes merge only within a stanza. Merge the stanzas first if needed.",
            ],
            needs: "A strophe (or a word in it) that isn't first in its stanza.",
            keywords: ["combine strophes", "join strophes", "merge up"],
          },
          {
            id: "strophe-next",
            title: "How do I join a strophe to the one below?",
            icon: "strophe-next",
            button: "Merge with next strophe",
            steps: [
              "Click the strophe's {{select}} (or its FIRST word).",
              "Click {{strophe-next}} Merge with next strophe.",
            ],
            result: "The whole strophe joins the one below.",
            details: [
              "With a word selected, only that word and the words after it move down.",
              "Strophes merge only within a stanza. Merge the stanzas first if needed.",
            ],
            needs: "A strophe (or a word in it) that isn't last in its stanza.",
            keywords: ["combine strophes", "join strophes", "merge down"],
          },
        ],
      },
      {
        id: "stanza",
        title: "Stanza",
        intro: [
          "A stanza is a larger section of one or more strophes, marked by a bigger shift in theme, image or speaker. It shows as a grey box.",
          "Stanza buttons move whole strophes, so first make at least two strophes.",
          "In the A and א views stanzas sit side by side; in Aא they stack.",
        ],
        topics: [
          {
            id: "stanza-new",
            title: "How do I create a new stanza?",
            icon: "stanza-new",
            button: "New stanza",
            steps: [
              "Click {{select}} on each strophe that belongs in the new stanza (adjacent strophes).",
              "Click {{stanza-new}} New stanza.",
            ],
            result: "Those strophes move into a new grey box.",
            details: [
              "Only the selected strophes move. Strophes after them become a separate stanza.",
              "Selecting a word also works: its strophe is used.",
            ],
            needs: "A strophe or a word in it, and at least two strophes in the passage.",
            keywords: ["split stanza", "section", "divide", "column"],
          },
          {
            id: "stanza-prev",
            title: "How do I join a stanza to the one before?",
            icon: "stanza-prev",
            button: "Merge with previous stanza",
            steps: [
              "Click {{select}} on the LAST strophe of the stanza.",
              "Click {{stanza-prev}} Merge with previous stanza.",
            ],
            result: "The whole stanza joins the one before. Titles are joined with \" | \".",
            details: [
              "The selected strophe and those before it move; later strophes stay as their own stanza.",
              "In the Hebrew view (א) the two merge buttons swap sides, following the right-to-left text.",
            ],
            needs: "A strophe not in the first stanza.",
            keywords: ["combine stanzas", "join stanzas", "merge"],
          },
          {
            id: "stanza-next",
            title: "How do I join a stanza to the one after?",
            icon: "stanza-next",
            button: "Merge with next stanza",
            steps: [
              "Click {{select}} on the FIRST strophe of the stanza.",
              "Click {{stanza-next}} Merge with next stanza.",
            ],
            result: "The whole stanza joins the one after. Titles are joined with \" | \".",
            details: ["The selected strophe and those after it move; earlier strophes stay as their own stanza."],
            needs: "A strophe not in the last stanza.",
            keywords: ["combine stanzas", "join stanzas", "merge"],
          },
        ],
      },
      {
        id: "view-options",
        title: "Reader View, Notes and Language",
        intro: ["The buttons at the right end of the toolbar change the view, not the study."],
        topics: [
          {
            id: "reader",
            title: "How do I read the passage as plain text?",
            icon: "reader",
            button: "Reader view",
            steps: ["Click {{reader}} Reader view. Click again to return."],
            result: "The passage follows the translation's own line and paragraph breaks, with stanzas stacked.",
            keywords: ["read mode", "readme", "book", "paragraph"],
          },
          {
            id: "notes-toggle",
            title: "How do I see all strophe notes at once?",
            icon: "notes",
            button: "Strophe notes",
            steps: ["Click {{notes}} Strophe notes. Click again to hide."],
            result: "Every strophe's notes open beside it.",
            needs: "The A or א view (not Aא).",
            keywords: ["notes", "commentary"],
          },
          {
            id: "language",
            title: "How do I switch between English and Hebrew?",
            steps: [
              "Click A (English), Aא (both) or א (Hebrew).",
              "Click the arrow beside Aא or א to show Hebrew text or a transliteration.",
            ],
            result: "Your colors and divisions are the same in every view.",
            details: ["Sound, letter and affix highlights show only in the Hebrew or transliteration."],
            keywords: ["english", "hebrew", "parallel", "transliteration", "OHB", "language"],
          },
        ],
      },
    ],
  },

  /* ───────────────────────────── 3. SMART TOOLS ───────────────────────────── */
  {
    id: "smart-tools",
    title: "Smart Tools",
    intro:
      "The panel that opens when you click Layer, Structure, Motif, Syntax or Sounds at the top. Click the tab again to close it; drag its left edge to resize.",
    sections: [
      {
        id: "how-smart-tools-work",
        title: "How Smart Tools Work",
        intro: ["Most tools list chips: a label and a count, such as \"Verb 24\"."],
        topics: [
          {
            id: "chips",
            title: "How do I use a chip?",
            steps: [
              "Click a chip. Its words are selected in the passage.",
              "Color them with {{fill}} {{border}} {{font}} in the toolbar.",
              "Click the chip again to deselect.",
            ],
            result: "Once all its words share a color, the chip shows that color, so the panel works as your legend.",
            keywords: ["chip", "label", "count", "select"],
          },
          {
            id: "smart-highlight",
            title: "How do I color everything at once?",
            steps: [
              "Click Smart Highlight at the bottom of a section.",
              "Click Clear Highlight to remove it.",
            ],
            result: "Every chip's words get the tool's preset color.",
            details: [CHIPS_THEN_HIGHLIGHT, SMART_HIGHLIGHT_REPLACES, ONE_HIGHLIGHT_AT_A_TIME],
            keywords: ["auto color", "preset", "clear highlight"],
          },
          {
            id: "letter-tools",
            title: "How are the letter tools different?",
            summary:
              "PGN Hebrew Affixes, Hebrew Sound Distribution and Hebrew Letters Distribution color single letters inside words.",
            details: [
              "They use fixed colors and leave yours alone.",
              "Only one shows at a time, and it isn't saved with the study.",
              "They show only in the Hebrew or transliteration.",
            ],
            keywords: ["letters", "affixes", "sounds", "preset colors"],
          },
        ],
      },
      {
        id: "layers",
        title: "Layer",
        intro: [
          "A layer is a separate copy of your work on the passage: its own colors, divisions, indents and notes. Use one per question and switch freely.",
        ],
        topics: [
          {
            id: "layer-new",
            title: "How do I create a layer?",
            steps: ["Open the Layer tab.", "Click {{plus}} below the layers.", "Type a name and press Enter."],
            result: "The new layer copies the current lines, strophes, stanzas and indents, without colors or notes.",
            details: ["After that, layers are independent: editing one never changes another."],
            keywords: ["add layer", "new layer"],
          },
          {
            id: "layer-switch",
            title: "How do I switch layers?",
            steps: ["Click a layer's name."],
            result: "The passage shows that layer. The active layer has a blue dot.",
            keywords: ["change layer", "active layer"],
          },
          {
            id: "layer-rename",
            title: "How do I rename, reorder or color a layer?",
            steps: [
              "Rename: double-click the name, type, press Enter.",
              "Reorder: drag the layer up or down.",
              "Color: click the layer, click {{select}} Customize layer, then pick a toolbar color.",
            ],
            keywords: ["rename layer", "move layer", "layer color"],
          },
          {
            id: "layer-notes",
            title: "How do I add layer notes?",
            steps: [
              "Click the layer.",
              "Click \"Click here to add notes\" and type. Notes save as you type.",
              "Click outside the note to close it.",
            ],
            keywords: ["layer note", "summary"],
          },
          {
            id: "layer-delete",
            title: "How do I delete a layer?",
            steps: ["Click the layer.", "Click {{trash}} and confirm."],
            result: "The layer, its colors and notes are deleted.",
            details: ["The last layer can't be deleted."],
            keywords: ["remove layer"],
          },
        ],
      },
      {
        id: "accents",
        title: "Structure: Accents in Poetry",
        intro: [
          "Accent marks show how each verse divides. The poetic books rank them from the strongest break (Level 1) to the weakest (Level 4); conjunctive accents join words.",
        ],
        topics: [
          {
            id: "accents-use",
            title: "How do I see where a verse divides?",
            steps: [
              "Open a study in Psalms, Job or Proverbs.",
              "Open Structure > Accents in Poetry.",
              "Click a level chip to select its words, or click Smart Highlight to color all levels.",
            ],
            result: "Level 1 ends the verse; Level 2 marks its main division, often a line break.",
            details: [
              "An accent spread over two words gives the first word a border instead of a fill.",
              SMART_HIGHLIGHT_REPLACES,
            ],
            needs: "A study in Psalms, Job or Proverbs.",
            keywords: ["cantillation", "silluq", "etnachta", "disjunctive", "conjunctive"],
          },
        ],
      },
      {
        id: "pausal",
        title: "Structure: Pausal Forms",
        intro: ["A pausal form is a word whose vowels or stress change at a major pause, confirming a strong break."],
        topics: [
          {
            id: "pausal-use",
            title: "How do I find pausal forms?",
            steps: [
              "Open a study in Psalms.",
              "Open Structure > Pausal Forms.",
              "Click All Pausal Forms to select them, or Smart Highlight to color them yellow.",
            ],
            result: "Compare the pausal words with your line and strophe breaks.",
            details: [SMART_HIGHLIGHT_REPLACES],
            needs: "A study in Psalms.",
            keywords: ["pause", "pausal", "revell"],
          },
        ],
      },
      {
        id: "counter",
        title: "Structure: Word and Line Counter",
        intro: ["Count words and lines to compare the balance of parallel lines."],
        topics: [
          {
            id: "counter-selected",
            title: "How do I count what I select?",
            steps: ["Open Structure > Word and Line Counter.", "Select words or strophes."],
            result: "Selected Words and Selected Lines update as you select.",
            details: ["A line counts if any of its words is selected."],
            keywords: ["count", "word count", "how many"],
          },
          {
            id: "counter-in-text",
            title: "How do I show a count beside every line?",
            steps: ["Set In-Text Counter to On.", "Choose Word Count or Prosodic Units."],
            result: "A number appears beside each line.",
            details: [
              "Word Count counts boxes. Prosodic Units counts beats: words joined by a maqqef (Hebrew hyphen) count once.",
            ],
            keywords: ["maqqef", "beats", "stress", "units", "line length", "meter"],
          },
        ],
      },
      {
        id: "repeated-roots",
        title: "Motif: Repeated Roots",
        intro: ["Find words that share a Hebrew root. Repeated roots often mark a theme or frame a passage."],
        topics: [
          {
            id: "roots-use",
            title: "How do I find repeated roots?",
            steps: [
              "Open Motif > Repeated Roots.",
              "Hover over a chip to see the word and its meaning.",
              "Click a chip to select its words, or Smart Highlight to color every root.",
            ],
            result: "Each root's words light up together.",
            details: [
              "Tip: double-click any word in the passage to select its root. Double-click again to deselect.",
              SMART_HIGHLIGHT_REPLACES,
            ],
            keywords: ["root", "repetition", "inclusio", "keyword", "lexeme"],
          },
        ],
      },
      {
        id: "categories",
        title: "Motif: Categories",
        intro: ["Group words by theme, such as \"Battle and War\", \"River and Sea\" or \"Save and Rescue\", to spot a motif carried by different words."],
        topics: [
          {
            id: "categories-use",
            title: "How do I find words of one category?",
            steps: [
              "Open Motif > Categories.",
              "Click a chip to select its words.",
              "Color them with the toolbar.",
            ],
            result: "The count shows how many words fall in that category.",
            details: [
              "Only categories with two or more different words are listed.",
              "There's no Smart Highlight here: color each category yourself.",
            ],
            keywords: ["semantic", "theme", "domain", "category"],
          },
        ],
      },
      {
        id: "parts-of-speech",
        title: "Syntax: Parts of Speech",
        intro: ["Label each word as verb, noun, preposition and so on, to see how lines are built."],
        topics: [
          {
            id: "pos-use",
            title: "How do I color by part of speech?",
            steps: [
              "Open Syntax > Parts of Speech.",
              "Click a chip to select those words, or Smart Highlight to color all.",
            ],
            result: "Matching patterns, like verb + noun in both lines of a bicolon, stand out.",
            details: [CHIPS_THEN_HIGHLIGHT, SMART_HIGHLIGHT_REPLACES],
            keywords: ["noun", "verb", "adjective", "preposition", "grammar"],
          },
        ],
      },
      {
        id: "verb-conjugations",
        title: "Syntax: Verb Conjugations",
        intro: ["Color verbs by form to follow time and mood. A shift in form often marks a new strophe or stanza."],
        topics: [
          {
            id: "conj-use",
            title: "How do I color verbs by form?",
            steps: [
              "Open Syntax > Verb Conjugations.",
              "Click a chip to select those verbs, or Smart Highlight to color all.",
            ],
            result: "A color change down the passage shows a shift, e.g. from describing to commanding.",
            details: [
              "Jussive is left out of Smart Highlight unless you select it first.",
              SMART_HIGHLIGHT_REPLACES,
            ],
            keywords: ["perfect", "imperfect", "wayyiqtol", "weqatal", "imperative", "jussive", "cohortative", "participle", "infinitive", "tense"],
          },
        ],
      },
      {
        id: "verbal-stems",
        title: "Syntax: Verbal Stems",
        intro: ["Color verbs by stem: Qal, Niphal, Piel, Pual, Hifil, Hofal, Hitpael. The stem shows the kind of action (simple, passive, intensive, causative...)."],
        topics: [
          {
            id: "stems-use",
            title: "How do I color verbs by stem?",
            steps: [
              "Open Syntax > Verbal Stems.",
              "Click a chip to select those verbs, or Smart Highlight to color all.",
            ],
            result: "Repeated or contrasting stems stand out.",
            details: [CHIPS_THEN_HIGHLIGHT, SMART_HIGHLIGHT_REPLACES],
            keywords: ["binyan", "qal", "niphal", "piel", "hifil", "hiphil", "hitpael", "stem"],
          },
        ],
      },
      {
        id: "pgn",
        title: "Syntax: Person, Gender, Number",
        intro: [
          "Follow who speaks and who is addressed. A code like 3ms means 3rd person, masculine, singular (\"he\"). Shifts between I, you and he often mark breaks.",
        ],
        topics: [
          {
            id: "pgn-use",
            title: "How do I see who is speaking to whom?",
            steps: [
              "Open Syntax > Person, Gender, Number.",
              "Click a chip to select those words, or Smart Highlight to color all.",
            ],
            result: "Whole words are colored by person, in English and Hebrew.",
            details: [
              "A verb with an object (\"he will bless us\") is colored by its subject.",
              SMART_HIGHLIGHT_REPLACES,
            ],
            keywords: ["person", "gender", "number", "speaker", "addressee", "pronoun", "3ms", "pgn"],
          },
        ],
      },
      {
        id: "pgn-affixes",
        title: "Syntax: PGN Hebrew Affixes",
        intro: ["Color just the letters that mark person, gender and number inside each Hebrew word."],
        topics: [
          {
            id: "affixes-use",
            title: "How do I highlight affix letters?",
            steps: [
              "Switch to the Aא or א view.",
              "Open Syntax > PGN Hebrew Affixes.",
              "Click chips, then Smart Highlight (no chips = all). Clear Highlight removes them.",
            ],
            result: "The affix letters are colored inside the words.",
            details: [LETTER_TOOL],
            needs: "Hebrew text on screen.",
            keywords: ["affix", "suffix", "prefix", "ending", "letters"],
          },
        ],
      },
      {
        id: "read-aloud",
        title: "Sounds: Read Aloud",
        intro: ["Hear the Hebrew to catch rhythm and sound play."],
        topics: [
          {
            id: "read-aloud-use",
            title: "How do I hear the Hebrew?",
            steps: [
              "Select words or a strophe.",
              "Open Sounds > Read Aloud.",
              "Click {{play}} to play; click again to stop.",
              "Click the speed (1.0x) to set 0.5x–1.5x.",
            ],
            result: "Each word is underlined in yellow as it is read.",
            needs: "Words or a strophe selected.",
            keywords: ["audio", "listen", "pronounce", "speech", "tts"],
          },
        ],
      },
      {
        id: "sound-distribution",
        title: "Sounds: Hebrew Sound Distribution",
        intro: ["Groups letters by sound (כ and ק are both \"k\") to find echoes between words spelled differently."],
        topics: [
          {
            id: "sound-use",
            title: "How do I find sound patterns?",
            steps: [
              "Switch to a Hebrew or transliteration view.",
              "Open Sounds > Hebrew Sound Distribution.",
              "Click chips, then Smart Highlight (no chips = all). Clear Highlight removes them.",
            ],
            result: "Letters with the chosen sounds are colored, so repeats stand out.",
            details: [LETTER_TOOL],
            needs: "Hebrew or transliteration on screen.",
            keywords: ["alliteration", "assonance", "sound play", "rhyme", "phonetic"],
          },
        ],
      },
      {
        id: "letter-distribution",
        title: "Sounds: Hebrew Letters Distribution",
        intro: ["Groups by spelling, not sound (ב can be \"b\" or \"v\"), to find visual letter play."],
        topics: [
          {
            id: "letters-use",
            title: "How do I find letter patterns?",
            steps: [
              "Switch to the Aא or א view.",
              "Open Sounds > Hebrew Letters Distribution.",
              "Click chips, then Smart Highlight (no chips = all). Clear Highlight removes them.",
            ],
            result: "The chosen letters are colored inside the Hebrew words.",
            details: [LETTER_TOOL],
            needs: "Hebrew text on screen.",
            keywords: ["letters", "spelling", "anagram", "wordplay"],
          },
        ],
      },
    ],
  },
];

/* ───────────────────────────── lookups and search ───────────────────────────── */

const ICON_TOKEN = /\{\{([a-z-]+)\}\}/g;

/** Split text into plain strings and icon keys, for inline icons. */
export const splitIconTokens = (text: string): (string | { icon: ManualIcon })[] => {
  const out: (string | { icon: ManualIcon })[] = [];
  let last = 0;
  for (const m of text.matchAll(ICON_TOKEN)) {
    const key = m[1] as ManualIcon;
    if (!(MANUAL_ICONS as readonly string[]).includes(key)) continue;
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push({ icon: key });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

/** The text without its icon tokens (for search and plain-text export). */
export const stripIconTokens = (text: string) => text.replace(ICON_TOKEN, "").replace(/\s{2,}/g, " ").trim();

export type ManualSectionRef = { part: ManualPart; section: ManualSection };
export type ManualTopicRef = ManualSectionRef & { topic: ManualTopic };

export const findSection = (sectionId: string): ManualSectionRef | undefined => {
  for (const part of MANUAL) {
    const section = part.sections.find((s) => s.id === sectionId);
    if (section) return { part, section };
  }
  return undefined;
};

export const findTopic = (topicId: string): ManualTopicRef | undefined => {
  for (const part of MANUAL) {
    for (const section of part.sections) {
      const topic = section.topics.find((t) => t.id === topicId);
      if (topic) return { part, section, topic };
    }
  }
  return undefined;
};

const topicText = (part: ManualPart, section: ManualSection, topic: ManualTopic) =>
  stripIconTokens(
    [
      part.title,
      section.title,
      ...(section.intro ?? []),
      topic.title,
      topic.button ?? "",
      topic.summary ?? "",
      ...(topic.steps ?? []),
      topic.result ?? "",
      ...(topic.details ?? []),
      topic.needs ?? "",
      ...(topic.keywords ?? []),
    ].join(" "),
  ).toLowerCase();

/**
 * Topics matching every word of the query (case ignored), best first: a match
 * in the question, button name, section or keywords ranks above one in the body.
 */
export const searchManual = (query: string): ManualTopicRef[] => {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const hits: { ref: ManualTopicRef; score: number; order: number }[] = [];
  let order = 0;
  MANUAL.forEach((part) =>
    part.sections.forEach((section) =>
      section.topics.forEach((topic) => {
        order += 1;
        const text = topicText(part, section, topic);
        if (!terms.every((t) => text.includes(t))) return;
        const head = `${topic.title} ${topic.button ?? ""} ${section.title} ${(topic.keywords ?? []).join(" ")}`.toLowerCase();
        const score = terms.filter((t) => head.includes(t)).length;
        hits.push({ ref: { part, section, topic }, score, order });
      }),
    ),
  );
  return hits.sort((a, b) => b.score - a.score || a.order - b.order).map((h) => h.ref);
};
