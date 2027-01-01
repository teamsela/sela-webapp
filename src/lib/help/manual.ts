/*
  The Sela user manual: one source for the Sela Manual manual (profile
  menu) and for the ⓘ pop-ups beside the toolbar groups and Smart Tools.

  Write every topic as the answer to "How do I...?":
    steps   what to click, in order (short, one action each)
    result  what the reader then sees
    details rules that are easy to miss ("hidden logic"), only when needed
  Keep it short and plain, and use the button names the tooltips show.

  A section (one tool) can also have:
    significance  "Why it matters": what the tool reveals in Hebrew poetry
    reference     legends and rules to look things up (each with a heading)
    source        where the data comes from
  The ⓘ pop-up for a tool shows its whole section, so the pop-up and the
  manual always say the same thing.

  Inline markup, in any text:
    {{line-new}}        a toolbar icon (the keys are the ManualIcon values below)
    [[he:יָשַׁב]]          Hebrew, set right-to-left
    [label](https://…)  a link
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
  "stanza-side",
  "stanza-stack",
  "width-compact",
  "width-full",
  "undo",
  "redo",
  "lang-hebrew",
  "lang-both",
  "lang-english",
  "lang-arrow",
  "heading",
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

export type ManualReference = {
  heading: string;
  /** Shown as a bulleted list. */
  items: string[];
};

export type ManualSection = {
  id: string;
  title: string;
  /** Short orientation shown above the topics: what the thing is. */
  intro?: string[];
  topics: ManualTopic[];
  /** "Why it matters": what the tool helps a reader see in the text. */
  significance?: string[];
  /** Legends and rules to look up, under their own headings. */
  reference?: ManualReference[];
  /** Longer background, folded away under an "Additional notes" button. */
  notes?: string[];
  /** Where the data comes from (may contain [label](url) links). */
  source?: string;
};

export type ManualPart = {
  id: "box-display" | "toolbar" | "smart-tools" | "layers" | "structure" | "motif" | "syntax" | "sounds";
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
  "To highlight only some labels, click them first, then click Smart Highlight.";
const LETTER_TOOL =
  "A letter tool: it leaves your colors alone, isn't saved with the study, and turns off the other letter tools.";
const PRESET_COLORS =
  "Its colors are preset: the toolbar can't change them. Labels you highlight later are added to those already showing.";

const DRAG_NEEDS = "A mouse, trackpad or pen. With a finger, use the buttons.";
const DRAG_CANCEL = "No yellow line means nothing will change there. Press Esc to cancel, or {{undo}} Undo afterwards.";

export const MANUAL: ManualPart[] = [
  /* ───────────────────────────── 1. BOX DISPLAY ───────────────────────────── */
  {
    id: "box-display",
    title: "Box Display",
    intro:
      "One box = one Hebrew word. The passage in the middle of the screen: words in boxes, boxes in lines, lines in strophes (white boxes), strophes in stanzas (grey boxes).",
    sections: [
      {
        id: "layout",
        title: "The passage",
        intro: [
          "One box = one Hebrew word. Each word box holds one Hebrew word and its English gloss, in Hebrew word order.",
          "Line: one row of boxes (a poetic line).",
          "Strophe: a white box of lines that belong together.",
          "Stanza: a grey box of strophes.",
          "A new study is one strophe in one stanza, or one stanza for each chapter if the passage has several. Divide it with the toolbar's Line, Strophe and Stanza buttons.",
        ],
        significance: [
          "One box = one Hebrew word, so you see the Hebrew as it really is, even when you read the English. A gloss of several English words, such as \"and he will be\", is still one Hebrew word ([[he:וְהָיָה]], Ps 1:3), so the box count is the true word count.",
          "Hebrew poetry is terse: parallel lines are often balanced word for word. Counting boxes lets you compare line lengths and match each word with its partner in the next line.",
          "The boxes nest the way the poem is built: words into lines, lines into strophes (thought units), strophes into stanzas (larger movements). Shaping these boxes is how you map the poem's structure.",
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
              "Over a selected word the mouse turns into a four-way arrow: dragging is a shortcut for changing lines. See the pro tip under Line.",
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
            details: ["Font color doesn't apply to a strophe; select its words instead.", "Dragging {{select}} on a selected strophe is a shortcut for changing strophes and stanzas. See the pro tips there."],
            keywords: ["strophe selector", "select icon"],
          },
          {
            id: "collapse",
            title: "How do I collapse a strophe or stanza?",
            icon: "collapse",
            steps: [
              "Click {{collapse}} at the top corner of the strophe (for a stanza, the arrow at its top).",
              "Click it again to expand.",
            ],
            result: "It folds up to save space, but still shows its heading. A stanza collapsed beside others is only a narrow column. Nothing is deleted.",
            keywords: ["hide", "fold", "chevron", "expand"],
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
      "The buttons above the passage. To change words or strophes, select them first, then click. A greyed-out button can't act on your selection: hover over or tap it to see why.",
    sections: [
      {
        id: "undo-redo",
        title: "Undo and Redo",
        topics: [
          {
            id: "undo",
            title: "How do I undo a change?",
            icon: "undo",
            button: "Undo",
            steps: ["Click {{undo}} Undo, or press Ctrl+Z (⌘Z on a Mac). Each time steps back one change."],
            result: "Colors, divisions, indents, headings, glosses, Smart Highlights and layer changes all undo in order. One click undoes everything one step changed.",
            details: [
              "Each color you pick is its own step.",
              "Undo also brings back colors removed by Smart Highlight, {{clear}} Clear color or {{clear-all}} Clear workspace color, letter colors included.",
              "Undoing a merge splits the strophes or stanzas again and puts their headings back.",
              "Undo and Redo leave the display as it is: language, word boxes, stanza layout, text width and zoom.",
              "If the change was made in another layer, Undo switches you to that layer and says so at the bottom of the screen.",
              "Layer notes have their own undo: while you type in a note, the same keys undo your typing instead.",
            ],
            needs: "A change to undo.",
            keywords: ["undo", "history", "mistake", "revert", "back"],
          },
          {
            id: "redo",
            title: "How do I redo a change I undid?",
            icon: "redo",
            button: "Redo",
            steps: ["Click {{redo}} Redo, or press Ctrl+Y or Ctrl+Shift+Z (⌘⇧Z on a Mac). Each time puts back one change you undid."],
            details: ["Making a new change after Undo clears what Redo could put back."],
            needs: "A change you just undid.",
            keywords: ["redo", "history", "forward"],
          },
        ],
      },
      {
        id: "display",
        title: "Display",
        intro: ["These only change how the passage looks, never where a line, strophe or stanza starts."],
        topics: [
          {
            id: "zoom",
            title: "How do I zoom in or out?",
            steps: ["Click + or − to change the size by 5%.", "Or click the percentage and pick 25% to 200%."],
            result: "Only the passage changes size; the toolbar and the Smart Tools panel stay the same. The strophe and stanza buttons and plain borders shrink with it but never grow past their normal size. A border you colored grows too.",
            keywords: ["zoom", "scale", "size", "enlarge", "reduce"],
          },
          {
            id: "stanza-stack",
            title: "How do I stack stanzas vertically or horizontally?",
            icon: "stanza-stack",
            button: "Stanza layout",
            steps: ["Click the stanza layout button. Its icon shows the layout in use: {{stanza-side}} horizontally (side by side) or {{stanza-stack}} vertically (one below the other)."],
            result: "Horizontally (how a study starts), you can compare stanzas. Vertically, you can read straight down the passage.",
            details: [
              "Stacked horizontally in Hebrew, the first stanza is on the right.",
              "In Parallel, stanzas always stack vertically. Your choice returns when you go back to one language.",
            ],
            needs: "Only one language showing, and at least two stanzas.",
            keywords: ["vertical", "horizontal", "side by side", "stack", "columns", "rows", "layout"],
          },
          {
            id: "text-width",
            title: "How do I make the passage wider or narrower?",
            icon: "width-compact",
            button: "Text width",
            steps: ["Click {{width-compact}} for full width, and {{width-full}} to go back to compact.", "For any width in between, drag the left or right edge of a stanza; it turns yellow under the mouse. To reset it, click {{width-full}} or double-click the edge."],
            result: "The whole passage takes the new width, and it is saved with the study. With a wide passage and a smaller zoom you can see much of a chapter at once.",
            details: [
              "With stanzas stacked horizontally, full width shares the screen equally among them, if they fit. Drag any open stanza's edge to change them all together; the row stops when it fills the screen. Dragging the outer edge of the first or last one moves both ends of the row; at the edge of the screen it becomes full width.",
              "Lines of poetry never break. A wider passage only gives them more white space, and it can't get narrower than its longest line.",
              "The Smart Tools panel (it opens on the right when you click Layer, Structure, Motif, Syntax or Sounds) pushes the passage inward as you drag it wider. Lines of poetry can't shrink, so the panel stops at the longest one; pull further to go past it.",
            ],
            needs: "Dragging needs a screen wider than a phone's.",
            keywords: ["width", "resize", "drag", "wide", "full screen", "whole chapter", "margins", "reset", "default"],
          },
          {
            id: "wrap",
            title: "Why do some lines wrap and others not?",
            steps: [],
            result: "In poetry each line stays on one row, and the boxes are as wide as the longest. Any verse divided into lines counts as poetry, and so does every verse in Psalms, Proverbs, Song of Songs and Lamentations. Narrative wraps at a comfortable reading width.",
            details: [
              "To keep part of a long verse on its own row, divide it with {{line-new}} New line.",
              "When poetry is wider than the screen, scroll sideways. The strophe and stanza buttons stay in reach, and collapsing a wide strophe gives its room back.",
              "On a phone every line wraps. In poetry, an indented row is the rest of the line above, not a new line.",
            ],
            keywords: ["wrap", "word wrap", "reader view", "read mode", "paragraph", "verse by verse", "scroll", "width"],
          },
        ],
      },
      {
        id: "language-display",
        title: "Language",
        intro: ["Three buttons choose which text is shown. They never change the study."],
        topics: [
          {
            id: "language",
            title: "How do I switch between English and Hebrew?",
            icon: "lang-both",
            steps: [
              "Click {{lang-hebrew}} Hebrew, {{lang-both}} both side by side, or {{lang-english}} English.",
              "With the Hebrew showing, click the arrow {{lang-arrow}} on the {{lang-hebrew}} button to choose Hebrew text or a transliteration.",
            ],
            result: "Your colors and divisions are the same in every view.",
            details: [
              "No arrow on {{lang-hebrew}}? It shows only while the Hebrew is on screen.",
              "Sound, letter and affix highlights show only in the Hebrew or transliteration.",
            ],
            keywords: ["english", "hebrew", "parallel", "side by side", "both", "transliteration", "OHB", "language"],
          },
        ],
      },
      {
        id: "color",
        title: "Color",
        intro: ["Mark what you notice: a repeated word, a speaker, a parallel idea. Colors belong to the current layer.", "The color palette stays open so you can try another color. Click anywhere off it to close it."],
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
            title: "How do I remove color from some words or a strophe?",
            icon: "clear",
            button: "Clear color",
            steps: ["Select the words or strophe.", "Click {{clear}} Clear color."],
            result: "Fill, border and font color are removed from the selection, and so are letter colors from the letter tools (PGN Hebrew Affixes, Sound and Letters Distribution) on those words.",
            details: [
              "The rest of the passage keeps its colors.",
              "Changing a letter tool's highlight afterwards colors every word again.",
              "Click {{undo}} Undo to bring the colors back.",
            ],
            needs: "Words or a strophe selected.",
            keywords: ["remove color", "erase", "reset", "clear color", "clear letters"],
          },
          {
            id: "clear-all",
            title: "How do I remove all color?",
            icon: "clear-all",
            button: "Clear workspace color",
            steps: ["Click {{clear-all}} Clear workspace color. No selection needed."],
            result: "Every color in the current layer is removed: word and strophe colors, Smart Highlights and letter colors from the letter tools. Other layers keep their word and strophe colors.",
            details: ["Click {{undo}} Undo to bring the colors back."],
            needs: "Some color in the passage.",
            keywords: ["erase all", "reset colors", "start over", "clear all color", "clear workspace"],
          },
        ],
      },
      {
        id: "word-box",
        title: "Word Box",
        intro: ["Change how the boxes look, line up parallel words, and edit a gloss."],
        significance: [
          "Word boxes keep the Hebrew's shape visible even when you work mainly in English: one box per Hebrew word, in Hebrew word order.",
          "Count words at a glance and compare the length of parallel lines.",
          "Match ideas and find word pairs: see which word in one line answers which word in the next (\"heavens\" // \"earth\").",
          "Spot ellipsis (gapping): a word deliberately left out of the second line because the first line supplies it, often the verb. Indent the second line so the gap shows.",
          "With uniform boxes and indents, line up concepts between lines so parallel terms sit one above the other.",
        ],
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
              "Switch to the English view: click {{lang-english}}.",
              "Click one word.",
              "Click {{gloss}} Edit English gloss.",
              "Type, then press Enter to save (Esc cancels).",
            ],
            result: "The new gloss shows in this study only. The Hebrew never changes.",
            needs: "One word selected, in the English view {{lang-english}}.",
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
        significance: [
          "The line (colon) is the basic unit of Hebrew poetry. Everything else is built from it.",
          "How you divide the lines decides what you see: which lines pair as a bicolon or tricolon, how they run parallel, and how their lengths balance. Change a line break and the analysis of the cola changes with it.",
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
          {
            id: "line-drag",
            title: "Pro tip: you can also change lines by dragging a selection",
            summary: "A shortcut once you know the buttons: select words and drag them where they should go. A yellow line shows where they will land.",
            steps: [
              "Select a word, or several next to each other in one line.",
              "Press on a selected word and drag. Over it, the mouse turns into a four-way arrow.",
              "For a new line, let go between two lines, where a short horizontal yellow line shows.",
              "To join another line, let go on the line above or below, where a vertical yellow line shows at its end or start.",
            ],
            result: "The words move when you let go, and stay selected so you can see where they went. Until then they fade where they are, and a faint copy follows the mouse.",
            details: [
              "The words of the passage never change order, so words in between come along. They fade too, before you let go.",
              "Between two lines, only the words you selected get a new line. {{line-new}} New line with one word selected takes the rest of its line down too.",
              "Words go only to the line just above or below theirs.",
              DRAG_CANCEL,
            ],
            needs: DRAG_NEEDS,
            keywords: ["drag", "drop", "move words", "new line", "split line", "join lines", "mouse"],
          },
        ],
      },
      {
        id: "strophe",
        title: "Strophe",
        intro: [
          "A strophe is a group of lines with one thought, often a bicolon or tricolon or a few of them. It ends where the grammar, image, speaker or purpose changes.",
          "Each strophe is a white box with {{select}} select, {{heading}} heading and {{collapse}} collapse at its top corner. A new study starts as one strophe, or one for each chapter.",
        ],
        significance: [
          "Strophes gather lines into thought units: each one holds a single idea or movement.",
          "Zooming out from lines to strophes helps you synthesize the passage: you can follow the major flow of ideas and see how one thought connects to the next.",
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
          {
            id: "strophe-heading",
            title: "How do I give a strophe a heading?",
            icon: "heading",
            button: "Strophe heading",
            steps: [
              "Click {{heading}} Strophe heading at the top corner of the strophe.",
              "A text box opens above the strophe's words. Type the heading.",
              "Press Enter (or click outside) to save. Esc cancels.",
            ],
            result: "The heading shows above the strophe's words, and on the strophe when it is collapsed. Click the heading to edit it.",
            details: [
              "To remove a heading, click it, delete the text and press Enter.",
              "Each layer has its own strophe headings.",
              "Merging strophes joins their headings with \" | \".",
              "Strophe notes are now headings only: older studies kept each note's heading (its first line) and the rest of the note was removed. Write longer notes in the layer notes.",
            ],
            keywords: ["title", "label", "name strophe", "strophe notes", "strophe title"],
          },
          {
            id: "strophe-drag",
            title: "Pro tip: you can also change strophes by dragging a selection",
            summary: "A shortcut once you know the buttons: drag words or whole lines to start a strophe or move them to another one, or drag a whole strophe to merge it. A yellow line shows where they will land.",
            steps: [
              "For a new strophe, select the lines at the end or start of a strophe. Drag them into the space just past that edge.",
              "To move lines to another strophe, select them and drag them into the strophe above or below.",
              "To merge two strophes, click {{select}} on one. Then press on {{select}} again and drag it onto the strophe next to it.",
            ],
            result: "What you dragged moves when you let go, and stays selected. Merged strophes join their headings with \" | \".",
            details: [
              "A selected strophe is dragged only by its {{select}}. Its words can still be selected as usual.",
              "The text never changes order, so lines in between come along. They fade too, before you let go.",
              "Unlike the buttons, dragging can also merge the last strophe of a stanza with the first strophe of the next one.",
              "What stays behind keeps its heading and color.",
              DRAG_CANCEL,
            ],
            needs: DRAG_NEEDS,
            keywords: ["drag", "drop", "move lines", "new strophe", "merge strophes", "combine", "mouse"],
          },
        ],
      },
      {
        id: "stanza",
        title: "Stanza",
        intro: [
          "A stanza is a larger section of one or more strophes, marked by a bigger shift in theme, image or speaker. It shows as a grey box, with room for a heading at the top.",
          "Stanza buttons move whole strophes, so first make at least two strophes.",
          "With one language showing, stanzas stack horizontally, or vertically if you choose. With both, they always stack vertically.",
        ],
        significance: [
          "A stanza is a larger collection of related ideas: a group of strophes that belong together.",
          "Together, lines, strophes and stanzas lay out the passage's thought units from smallest to largest, so you can trace its argument as a whole and compare one section with another.",
        ],
        topics: [
          {
            id: "stanza-new",
            title: "How do I create a new stanza?",
            icon: "stanza-new",
            button: "New stanza",
            steps: [
              "Click {{select}} on the strophe where the new stanza should start.",
              "Click {{stanza-new}} New stanza.",
            ],
            result: "That strophe and the ones after it in the stanza move into a new grey box.",
            details: [
              "To move only some strophes, select each of them (they must be next to each other). Any after them become a separate stanza.",
              "Selecting a word also works: its strophe is used.",
            ],
            needs: "A strophe that isn't the first in its stanza, or a word in it.",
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
            result: "The whole stanza joins the one before. Headings are joined with \" | \".",
            details: [
              "The selected strophe and those before it move; later strophes stay as their own stanza.",
              "In the Hebrew view {{lang-hebrew}} the two merge buttons swap sides, following the right-to-left text.",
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
            result: "The whole stanza joins the one after. Headings are joined with \" | \".",
            details: ["The selected strophe and those after it move; earlier strophes stay as their own stanza."],
            needs: "A strophe not in the last stanza.",
            keywords: ["combine stanzas", "join stanzas", "merge"],
          },
          {
            id: "stanza-heading",
            title: "How do I give a stanza a heading?",
            steps: [
              "Point to the space at the top of the stanza, just above its first strophe, and click \"Add stanza heading...\".",
              "Type the heading, then press Enter (or click outside) to save. Esc cancels.",
            ],
            result: "The heading shows at the top of the stanza, and in its bar when it is collapsed in Parallel or with stanzas stacked vertically. Click it to edit.",
            details: [
              "To remove a heading, click it, delete the text and press Enter.",
              "Each layer has its own stanza headings.",
              "Merging stanzas keeps both headings, joined with \" | \".",
            ],
            keywords: ["title", "label", "name stanza", "stanza title"],
          },
          {
            id: "stanza-drag",
            title: "Pro tip: you can also change stanzas by dragging a selection",
            summary: "A shortcut once you know the buttons: drag strophes between stanzas by their {{select}}. A yellow line shows where they will land.",
            steps: [
              "Click {{select}} on the strophe. To move several, select each of them (they must be next to each other).",
              "Press on {{select}} again and drag.",
              "For a new stanza, let go between two stanzas, or just past the first or last one.",
              "To move the strophe to another stanza, let go at the near end of that stanza, where a horizontal yellow line shows.",
            ],
            result: "The strophe moves when you let go, and stays selected. Side by side, the yellow line for a new stanza is as tall as the stanzas.",
            details: [
              "To drag into a collapsed stanza, open it first.",
              "Strophes never change order, so any in between come along. They fade too, before you let go.",
              "Let go right on the nearest strophe of the other stanza and the two strophes merge. A vertical yellow line shows beside its words.",
              "Drag a stanza's only strophe into another stanza and the two become one. Headings are joined with \" | \".",
              DRAG_CANCEL,
            ],
            needs: DRAG_NEEDS,
            keywords: ["drag", "drop", "move strophe", "new stanza", "merge stanzas", "combine", "mouse"],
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
      "The Smart Tools panel opens on the right when you click Layer, Structure, Motif, Syntax or Sounds at the top. Click the tab again to close it; drag its left edge to resize. Each tool has its own part below.",
    sections: [
      {
        id: "how-smart-tools-work",
        title: "How Smart Tools Work",
        intro: ["Each tool lists labels: small buttons with a name and a count, such as \"Verb 24\" (24 verbs in the passage). Clicking a label selects those words."],
        topics: [
          {
            id: "chips",
            title: "How do I use a label?",
            steps: [
              "Click a label. Its words are selected in the passage.",
              "Color them with {{fill}} {{border}} {{font}} in the toolbar.",
              "Click the label again to deselect.",
            ],
            result: "Once all its words share a color, the label shows that color, so the Smart Tools panel works as your legend.",
            keywords: ["chip", "label", "count", "select"],
          },
          {
            id: "smart-highlight",
            title: "How do I color everything at once?",
            steps: [
              "Click Smart Highlight at the bottom of a section.",
              "Click Clear Highlight to remove it.",
            ],
            result: "Every label's words get the tool's preset color.",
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
              "{{clear}} Clear color takes them off the selected words; {{clear-all}} Clear workspace color turns them off.",
              "They show only on Hebrew text: Sound Distribution and PGN Hebrew Affixes also in transliteration, Letters Distribution in Hebrew only.",
            ],
            keywords: ["letters", "affixes", "sounds", "preset colors"],
          },
        ],
      },
    ],
  },

  /* ───────────────────────────── 4. LAYERS ───────────────────────────── */
  {
    id: "layers",
    title: "Layers",
    intro:
      "Separate copies of your work on the same passage. Open the Layer tab at the top.",
    sections: [
      {
        id: "layers",
        title: "Layers",
        intro: [
          "A layer is a separate copy of your work on the passage: its own colors, divisions, indents, headings and notes. Use one per question and switch freely.",
        ],
        significance: [
          "Keep separate questions apart: one layer for repeated roots, one for verbs, one for a different strophe division.",
          "Switching between layers lets you compare two readings of the same passage side by side in time.",
        ],
        topics: [
          {
            id: "layer-new",
            title: "How do I create a layer?",
            steps: ["Open the Layer tab.", "Click {{plus}} below the layers.", "Type a name and press Enter."],
            result: "The new layer copies the current lines, strophes, stanzas and indents, without colors, headings or notes.",
            details: [
              "After that, layers are independent: editing one never changes another.",
              "Click {{undo}} Undo to remove a layer you just created.",
            ],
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
            details: ["Layer notes are the place for notes on a strophe too: strophes have headings only."],
            keywords: ["layer note", "summary", "strophe notes", "commentary"],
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
    ],
  },

  /* ───────────────────────────── 5. SMART TOOL: STRUCTURE ───────────────────────────── */
  {
    id: "structure",
    title: "Smart Tool: Structure",
    intro:
      "How the passage is put together: accent breaks, pausal forms, and word and line counts. Open the Structure tab at the top.",
    sections: [
      {
        id: "accents",
        title: "Accents in Poetry",
        intro: [
          "Accent marks show how each verse divides. The poetic books rank them from the strongest break (Level 1) to the weakest (Level 4); conjunctive accents join words.",
        ],
        significance: [
          "A disjunctive accent tells you to pause after its word, as if there were a comma. Reading the pauses shows how the Masoretes grouped each verse into clauses and phrases.",
          "Level 1 and Level 2 are the major disjunctives: the biggest pauses in the verse. They usually fall where parallel lines meet, so they are a strong guide for your line breaks.",
          "Where your line break and the accents disagree, look again: one of you is seeing something the other is not.",
        ],
        reference: [
          {
            heading: "Disjunctive accents (they divide)",
            items: [
              "Level 1, strongest: Silluq (ends the verse)",
              "Level 2: Etnachta, Ole Veyored, Revi'i Mugrash, Geresh, Shalshelet Gedolah",
              "Level 3: Revi'i, Dechi, Sinnor",
              "Level 4, weakest: Azla Legarmeh, Mahpakh Legarmeh, Pazer",
            ],
          },
          {
            heading: "Conjunctive accents (they join)",
            items: [
              "Azla, Mahpakh, Munach, Mer'kha, Tarcha, Ole, Illuy, Galgal, Shalshelet, Sinnorit, Sinnorit Mahpakh, Paseq",
            ],
          },
        ],
        topics: [
          {
            id: "accents-use",
            title: "How do I see where a verse divides?",
            steps: [
              "Open a study in Psalms, Job or Proverbs.",
              "Open Structure > Accents in Poetry.",
              "Click a level label (such as \"Level 2\") to select its words, or click Smart Highlight to color all levels.",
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
        title: "Pausal Forms",
        intro: [
          "A pausal form is a word whose vowels or stress change because it falls at a major break in the verse. The list covers Psalms only.",
          "The list names a verse and an accent, not a word. A psalm's title is matched against its own Masoretic verse. Where the accent falls on more than one word and the vowels show which one is pausal, only that word is highlighted; where they do not, every candidate is.",
        ],
        significance: [
          "Pausal forms are a second witness to the verse's breaks, written into the vowels themselves.",
          "They usually end a verse or its main half. A pausal form in the middle of one of your lines hints that the line may divide there.",
        ],
        source:
          "E. J. Revell, [“A List of Pausal Forms in the TeNaK”](http://www.pericope.net/Assets/pericope_texts/Pausal_Forms_Revell/PausalTNK.pdf) (Pericope), accompanying E. J. Revell, The Pausal System: Divisions in the Hebrew Biblical Text as Marked by Voweling and Stress Position, ed. R. de Hoop and P. Sanders, Pericope 10 (Sheffield Phoenix Press, 2015).",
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
        title: "Word and Line Counter",
        intro: ["Count words and lines to compare the balance of parallel lines."],
        significance: [
          "Hebrew poetic lines are short, usually two to four stressed words, and parallel lines tend to match in length.",
          "A line clearly shorter or longer than its partner often marks the end of a strophe. Laments often pair a long line with a short one (3 + 2, the qinah rhythm).",
          "Prosodic Units is closer to how a line sounds, because words joined by a maqqef share one stress.",
        ],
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
    ],
  },

  /* ───────────────────────────── 6. SMART TOOL: MOTIF ───────────────────────────── */
  {
    id: "motif",
    title: "Smart Tool: Motif",
    intro:
      "Repeated roots and word categories that tie the poem together. Open the Motif tab at the top.",
    sections: [
      {
        id: "repeated-roots",
        title: "Repeated Roots",
        intro: [
          "Finds words built on the same Hebrew root, such as [[he:יָשַׁב]] \"sit\" and [[he:מוֹשָׁב]] \"seat\".",
        ],
        significance: [
          "Repeated roots often show the poem's structure. The same root at the beginning and end of a strophe or stanza marks its edges (an inclusio): Psalm 8 opens and closes with \"how majestic is your name in all the earth\".",
          "They can also form the framework of a chiasm, where roots repeat in mirror order (A B C … C' B' A') around a center.",
          "They highlight the important ideas and link the two places they appear, inviting you to compare them. Ask what changed between the first use and the second: that's where rich insights are found.",
        ],
        reference: [
          {
            heading: "Reading a root label",
            items: [
              "The label shows the root's letters ([[he:ישׁב]]) and how many times it appears.",
              "The English label is the meaning the passage uses most: \"month\" for [[he:חֹדֶשׁ]], \"new\" for [[he:חָדָשׁ]].",
              "When two labels look alike, vowels or a short note tell them apart: [[he:אַל]] \"not\" and [[he:אֶל]] \"to\"; \"gather (assemble)\" and \"gather (glean)\".",
            ],
          },
          {
            heading: "What counts as the same root",
            items: [
              "Words that only look alike stay apart: [[he:דָּבָר]] \"word\" and [[he:דֶּבֶר]] \"plague\".",
              "Small words such as [[he:כִּי]] and [[he:אֵת]] only match themselves.",
              "Proper names of people and places are matched only with the same name, so [[he:עֲזַרְיָה]] \"Azariah\" is not grouped with [[he:עֵזֶר]] \"help\". God's names are grouped: [[he:יהוה]] with [[he:יָהּ]], and [[he:אֱלֹהִים]] with [[he:אֵל]].",
              "A word written as two ([[he:אַל־תַּשְׁחֵת]]) counts once.",
            ],
          },
        ],
        notes: [
          "The goal: a label should help you see a real repetition in the passage, one a Hebrew reader would notice and that means something. A link that would only distract is left out, even when a dictionary makes it.",
          "The core rules follow from that: group words by meaning, keep homonyms apart, and don't treat words spelled completely differently as one root.",
          "Grouped by meaning: homonyms stay apart ([[he:דָּבָר]] \"word\", [[he:דֶּבֶר]] \"plague\"), and so do words whose meanings are unrelated, even when dictionaries trace them to one root.",
          "One word, several spellings: other spellings of a word join it ([[he:קוֹבַע]] / [[he:כּוֹבַע]] \"helmet\"), as do forms of one root with a weak or doubled letter and the same meaning ([[he:חבה]] / [[he:חבא]] \"hide\", [[he:עול]] / [[he:עולל]]). Words spelled completely differently are not one root.",
          "Aramaic: an Aramaic word joins the same Hebrew word ([[he:צְלֵם]] / [[he:צֶלֶם]] \"image\") and keeps its own English label. Aramaic synonyms from another root stay apart ([[he:בַּר]] / [[he:בֵּן]] \"son\").",
          "Names are decided word by word, not for a whole dictionary entry: Haggedolim (Nehemiah 11:14) is a name, but [[he:גָּדוֹל]] \"great\" in Isaiah 9:2 still joins [[he:הִגְדַּלְתָּ]] \"you increased\" in 9:3. A name the text reads as an ordinary word joins its root: Naomi's [[he:מָרָא]] \"Mara\" with [[he:הֵמַר]] \"dealt bitterly\" (Ruth 1:20), and each half of [[he:מָגוֹר מִסָּבִיב]] \"Terror on every side\" (Jeremiah 20:3). A few stay names where the link would mislead, such as Asherah, whose root would tie it to [[he:אַשְׁרֵי]] \"blessed\".",
          "Names (people, places, peoples, months) match only the same name. One name's Hebrew and Aramaic forms and its long and short spellings count as one ([[he:יְהוֹנָתָן]] / [[he:יוֹנָתָן]] \"Jonathan\"); different names that English spells alike stay apart ([[he:חָם]] / [[he:הָם]] \"Ham\"). English names use common modern spellings (Joshua, Absalom).",
          "Chip letters: Hebrew and Aramaic labels show bare letters; vowels appear only to tell two labels with the same letters apart.",
          "English labels are reviewed plain English for the word the passage uses most, without \"to\" on verbs, and never show Hebrew.",
        ],
        source:
          "Root data from the [Open Scriptures Hebrew Lexicon](https://github.com/openscriptures/HebrewLexicon) (Brown-Driver-Briggs index and Strong's Hebrew Dictionary) and the [Open Scriptures Hebrew Bible](https://hb.openscriptures.org) morphology, CC BY 4.0, with groupings adapted by BiblePoetry. English spellings of names from [STEPBible.org](https://github.com/STEPBible/STEPBible-Data) TBESH, CC BY 4.0.",
        topics: [
          {
            id: "roots-use",
            title: "How do I find repeated roots?",
            steps: [
              "Open Motif > Repeated Roots.",
              "Hover over a label to see the word and its meaning.",
              "Click a label to select its words, or Smart Highlight to color every root.",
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
        id: "semantic-domains",
        title: "Semantic Domains",
        intro: [
          "See which words in a passage share an area of meaning, such as \"Tools\", \"Trees\" or \"Move\". The groups come from Hebrew scholar Reinier de Blois's research, not from guesswork or loose synonyms.",
        ],
        significance: [
          "Poets paint pictures with related words. In Psalm 23:4, [[he:שֵׁבֶט]] \"rod\" and [[he:מִשְׁעֶנֶת]] \"staff\" are both Tools; in Psalm 1:3, [[he:עֵץ]] \"tree\" and [[he:עָלֶה]] \"leaf\" are both Trees. This tool finds those clusters even when no word repeats.",
          "Categories is different: it's Sela's own hand-made list of themes.",
        ],
        reference: [
          {
            heading: "Reading a label",
            items: [
              "The label shows the area of meaning and how many words in the passage belong to it.",
              "Hover over it to see where it sits in de Blois's scheme (\"Objects › Natural World › Vegetation › Trees\"), de Blois's description of it, and the words it holds here.",
            ],
          },
          {
            heading: "What counts as the same area",
            items: [
              "Words share a label only when de Blois puts their meanings in the same area: [[he:שֵׁבֶט]] \"rod\" and [[he:מִשְׁעֶנֶת]] \"staff\" are both Tools.",
              "A word follows its meaning in this verse: [[he:אַגְמוֹן]] is Plants as a reed (Job 41:20), but Classes in \"palm branch and reed\", meaning everyone (Isaiah 9:14).",
              "Only nouns, verbs and adjectives get a label. Small words such as [[he:בְּ]] and [[he:לֹא]], and names, are left out.",
              "A label appears only when two or more different words share it.",
            ],
          },
        ],
        notes: [
          "The goal: a label should show you words that share an area of meaning, based on Reinier de Blois's research rather than on anyone's feeling that two words go together.",
          "The research: over twenty years (2000–2023), de Blois studied every Hebrew word in every verse where it appears, for the United Bible Societies' Semantic Dictionary of Biblical Hebrew. Each word's meanings were worked out and sorted into areas of meaning (\"semantic domains\").",
          "From de Blois: the areas themselves, their names and descriptions, how they fit inside each other from broad (\"Objects\") to specific (\"Tools\"), which meaning a word has in each verse, and which meanings belong together.",
          "A kind of meaning, not a scene: \"Move\" holds go, lead and return, while a shepherd (Professions) and a pasture (Landscapes) sit in different areas.",
          "Sela's matching: each of de Blois's verse references is placed on its word in Sela's Hebrew text, and used only when the word's Strong's number or spelling confirms it. Anything uncertain is left out.",
          "Sela's choice of words: small words (prepositions, \"not\", pronouns) and names are left out because they would link words that have nothing to do with each other.",
          "Sela's level of detail: only de Blois's most specific areas (\"Tools\", not \"Objects\"), where the groups are tightest.",
          "Coverage: de Blois's work is still growing and covers about 90% of the Hebrew Bible's words so far. Words it doesn't cover yet, such as [[he:עַל]], have no label.",
        ],
        source:
          "Areas of meaning from the [UBS Dictionary of Biblical Hebrew](https://github.com/ubsicap/ubs-open-license) by Reinier de Blois, adapted from the Semantic Dictionary of Biblical Hebrew © 2000–2023 United Bible Societies, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en). Matched to Sela's Hebrew text by BiblePoetry.",
        topics: [
          {
            id: "semantic-domains-use",
            title: "How do I find words that belong together in meaning?",
            steps: [
              "Open Motif > Semantic Domains.",
              "Hover over a label to see what that area of meaning covers.",
              "Click a label to select its words, then color them with the toolbar.",
            ],
            result: "The words of that area light up together, even when they share no root.",
            details: [
              "The most common areas in the passage come first.",
              "Color each area yourself: there's no Smart Highlight here, because one word can belong to two areas.",
            ],
            keywords: ["semantic", "meaning", "domain", "SDBH", "de Blois", "imagery", "theme", "word field"],
          },
        ],
      },
      {
        id: "categories",
        title: "Categories",
        intro: ["Group words by theme, such as \"Battle and War\", \"River and Sea\" or \"Save and Rescue\", to spot a motif carried by different words."],
        significance: [
          "A theme is often carried by different words. Categories gather them, so a motif shows up even when no single word repeats.",
          "Parallel lines often pair words from one category: \"he founded it on the seas, and established it on the rivers\" (Psalm 24:2).",
        ],
        topics: [
          {
            id: "categories-use",
            title: "How do I find words of one category?",
            steps: [
              "Open Motif > Categories.",
              "Click a label to select its words.",
              "Color them with the toolbar.",
            ],
            result: "The count shows how many words fall in that category.",
            details: [
              "Only categories with two or more different words are listed.",
              "There's no Smart Highlight here: color each category yourself.",
            ],
            keywords: ["theme", "category"],
          },
        ],
      },
    ],
  },

  /* ───────────────────────────── 7. SMART TOOL: SYNTAX ───────────────────────────── */
  {
    id: "syntax",
    title: "Smart Tool: Syntax",
    intro:
      "The grammar of each word: part of speech, verb conjugation and stem, and person, gender and number. Open the Syntax tab at the top.",
    sections: [
      {
        id: "parts-of-speech",
        title: "Parts of Speech",
        intro: ["Label each word as verb, noun, preposition and so on, to see how lines are built."],
        significance: [
          "Parallel lines often repeat their grammar as well as their meaning. Coloring the parts of speech shows the pattern, and shows when the second line reverses it (A B // B A, a chiasm).",
          "A line with no verb states something as simply true. \"The LORD is my shepherd\" (Psalm 23:1) has no verb in Hebrew.",
        ],
        topics: [
          {
            id: "pos-use",
            title: "How do I color by part of speech?",
            steps: [
              "Open Syntax > Parts of Speech.",
              "Click a label to select those words, or Smart Highlight to color all.",
            ],
            result: "Matching patterns, like verb + noun in both lines of a bicolon, stand out.",
            details: [CHIPS_THEN_HIGHLIGHT, SMART_HIGHLIGHT_REPLACES],
            keywords: ["noun", "verb", "adjective", "preposition", "grammar"],
          },
        ],
      },
      {
        id: "verb-conjugations",
        title: "Verb Conjugations",
        intro: [
          "Colors each verb by its form: perfect, imperfect, imperative and so on.",
        ],
        significance: [
          "Look for runs of one form, such as a chain of imperfects looking ahead to what God will do.",
          "Look for shifts between forms, such as description turning into a call to praise (imperfect to imperative). A shift often marks a new strophe or stanza.",
        ],
        reference: [
          {
            heading: "Legend",
            items: [
              "Perfect (qatal): action viewed as complete. Loosely corresponds to the English past tense (\"he made\"); with verbs of state it is often present (\"I know\").",
              "Imperfect (yiqtol): action viewed as incomplete. Loosely corresponds to the future (\"he will gather\"). It can also describe repeated or customary action (\"he would go up year by year\"), or what may, could or should happen, called its modal use (\"may he gather\").",
              "Consecutive imperfect (wayyiqtol): joined by [[he:וַ]], it carries a narrative forward in the past (\"and he said\"). Colored like the Perfect.",
              "Consecutive perfect (weqatal): joined by [[he:וְ]], it continues a sequence in the future or in instructions (\"and you shall love\"). Colored like the Imperfect.",
              "Participle: a verbal adjective, often for ongoing action (\"the one who builds\").",
              "Infinitive: a verbal noun (\"to build\").",
              "Imperative: a command to \"you\" (\"praise!\").",
              "Cohortative: a first-person wish or resolve (\"let me sing\", \"let us go\").",
              "Jussive: a third-person wish or command (\"let him reign\", \"may he bless you\").",
              "Imperative, cohortative and jussive (the volitives) are all yellow.",
            ],
          },
          {
            heading: "Notes",
            items: [
              "Jussive is left out of Smart Highlight by default. The tag marks a short spelling, not a wish, so many \"jussives\" are plain statements (\"he causes his wind to blow\", Psalm 147:18). To include them, select Imperative, Cohortative and Jussive, then click Smart Highlight.",
              "Cohortatives are counted under Cohortative only, not under Imperfect.",
              "Scholars still debate whether these forms mark time (tense), viewpoint (aspect) or both. Read the legend as a loose guide to translation, not a strict rule; context decides.",
            ],
          },
        ],
        topics: [
          {
            id: "conj-use",
            title: "How do I color verbs by form?",
            steps: [
              "Open Syntax > Verb Conjugations.",
              "Click a label to select those verbs, or Smart Highlight to color all.",
            ],
            result: "A color change down the passage shows a shift, e.g. from describing to commanding.",
            details: [
              SMART_HIGHLIGHT_REPLACES,
            ],
            keywords: ["perfect", "imperfect", "wayyiqtol", "weqatal", "imperative", "jussive", "cohortative", "participle", "infinitive", "tense"],
          },
        ],
      },
      {
        id: "verbal-stems",
        title: "Verbal Stems",
        intro: [
          "Colors each verb by its stem (Qal, Niphal, Piel, Pual, Hifil, Hofal, Hitpael). The stem shows the kind of action.",
        ],
        significance: [
          "The stem changes what a root means: [[he:קדשׁ]] is \"be holy\" in the Qal but \"make holy\" in the Piel.",
          "Causative stems show who makes things happen. In Psalm 23:2, \"he makes me lie down\" ([[he:יַרְבִּיצֵנִי]]) is a Hifil: the LORD causes the rest.",
        ],
        reference: [
          {
            heading: "Legend",
            items: [
              "Qal: simple action (\"he kept\").",
              "Niphal: passive or reflexive of the Qal (\"it was kept\").",
              "Piel: intensive, or bringing about a state (\"he made holy\").",
              "Pual: passive of the Piel.",
              "Hifil: causative (\"he made me lie down\").",
              "Hofal: passive of the Hifil.",
              "Hitpael: reflexive, reciprocal or repeated action (\"he made himself holy\", \"he walked about\").",
            ],
          },
        ],
        topics: [
          {
            id: "stems-use",
            title: "How do I color verbs by stem?",
            steps: [
              "Open Syntax > Verbal Stems.",
              "Click a label to select those verbs, or Smart Highlight to color all.",
            ],
            result: "Repeated or contrasting stems stand out.",
            details: [CHIPS_THEN_HIGHLIGHT, SMART_HIGHLIGHT_REPLACES],
            keywords: ["binyan", "qal", "niphal", "piel", "hifil", "hiphil", "hitpael", "stem"],
          },
        ],
      },
      {
        id: "pgn",
        title: "Person, Gender, Number",
        intro: [
          "Colors every verb, pronoun and pronoun suffix by who it refers to, in both the English and the Hebrew. A code like 3ms means 3rd person, masculine, singular (\"he\").",
        ],
        significance: [
          "It supports participant tracking, a basic step in exegesis: following each person in the text (the speaker, God, the enemies, the people) from verse to verse, so you always know who is doing what to whom. Hebrew often names a person once and then refers to them only by a verb ending or a suffix, which English hides; the colors keep each participant in view.",
          "Shifts in who speaks and who is addressed often mark a new strophe or stanza.",
          "Watch for the speaker becoming the community (\"I will praise\" to \"let us praise\"), and for God addressed as \"you\" and then described as \"he\", a classic turn in hymns.",
        ],
        reference: [
          {
            heading: "Legend",
            items: [
              "Each code is Person, Gender, Number.",
              "Person: 1st (speaker), 2nd (addressee), 3rd (other).",
              "Gender: m (masculine), f (feminine), c (common, unmarked for gender).",
              "Number: s (singular), p (plural).",
              "Example: 2ms is 2nd person, masculine, singular: \"you\", addressing one man.",
            ],
          },
          {
            heading: "Notes",
            items: [
              "Commands are listed under 2nd person (Imp-ms appears under 2ms).",
              "3cp (perfect verbs) is grouped with 3mp, so it may include feminine subjects.",
            ],
          },
        ],
        topics: [
          {
            id: "pgn-use",
            title: "How do I see who is speaking to whom?",
            steps: [
              "Open Syntax > Person, Gender, Number.",
              "Click a label to select those words, or Smart Highlight to color all.",
            ],
            result: "Whole words are colored by person, in English and Hebrew.",
            details: [
              "A verb with an object (\"he will bless us\") is colored by its subject.",
              SMART_HIGHLIGHT_REPLACES,
            ],
            keywords: ["person", "gender", "number", "speaker", "addressee", "pronoun", "3ms", "pgn", "participant tracking", "participants"],
          },
        ],
      },
      {
        id: "pgn-affixes",
        title: "PGN Hebrew Affixes",
        intro: [
          "Colors only the letters that mark person, gender and number, inside each Hebrew word.",
        ],
        significance: [
          "One Hebrew word can name two people. In [[he:יַרְבִּיצֵנִי]] \"he makes me lie down\" (Psalm 23:2), [[he:י]] marks \"he\" (3ms) and [[he:נִי]] marks \"me\" (1cs). Highlight both labels to see both in one word.",
        ],
        reference: [
          {
            heading: "Where the letters are",
            items: [
              "A verb's prefix and ending: [[he:תִּשְׁמְרוּ]] \"you will keep\".",
              "A pronoun suffix: [[he:שְׁמוֹ]] \"his name\".",
              "An independent pronoun: [[he:אֲנִי]] \"I\".",
            ],
          },
          {
            heading: "Legend",
            items: [
              "Codes read Person, Gender, Number, as in the Person, Gender, Number tool.",
              "Solid color: the affix letters themselves.",
              "Framed: a form with no affix letter (3ms perfect [[he:קָטַל]], imperative ms [[he:שְׁמַע]]). The bare root is outlined as one unit ([[he:בָּא]], [[he:לֵךְ]]).",
            ],
          },
          {
            heading: "Notes",
            items: [
              "Shows in Hebrew and transliteration only. To follow people in the English, use Person, Gender, Number, which colors whole word boxes.",
              "Imperatives count as 2nd person. 3cp (the perfect's [[he:־וּ]], \"they\") has its own label here.",
              "Letters are found from each word's morphology (Open Scriptures Hebrew Bible) and checked against its spelling. Forms that can't be matched are left plain. Counts are words with highlighted letters.",
            ],
          },
        ],
        topics: [
          {
            id: "affixes-use",
            title: "How do I highlight affix letters?",
            steps: [
              "Show the Hebrew: click {{lang-hebrew}} or {{lang-both}}.",
              "Open Syntax > PGN Hebrew Affixes.",
              "Click the labels you want, then Smart Highlight. With no label selected, it highlights them all. Clear Highlight removes them.",
            ],
            result: "The affix letters are colored inside the words.",
            details: [LETTER_TOOL, PRESET_COLORS],
            needs: "Hebrew text on screen.",
            keywords: ["affix", "suffix", "prefix", "ending", "letters", "participant tracking"],
          },
        ],
      },
    ],
  },

  /* ───────────────────────────── 8. SMART TOOL: SOUNDS ───────────────────────────── */
  {
    id: "sounds",
    title: "Smart Tool: Sounds",
    intro:
      "How the Hebrew sounds: listen to it and see which sounds and letters repeat. Open the Sounds tab at the top.",
    sections: [
      {
        id: "read-aloud",
        title: "Read Aloud",
        intro: ["Hear the Hebrew to catch rhythm and sound play."],
        significance: [
          "Hebrew poetry was written to be heard. Listening brings out rhythm, rhyme and sound play that are easy to miss on the page.",
        ],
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
        title: "Hebrew Sound Distribution",
        intro: [
          "Groups letters by how they sound: כ and ק both make a \"k\" sound.",
        ],
        significance: [
          "Poets link words that sound alike even when they're spelled differently: [[he:קוֹל]] \"voice\" and [[he:כֹּל]] \"all\" in Psalm 29:9.",
          "Sound echoes bind lines together and draw the ear to key words.",
        ],
        topics: [
          {
            id: "sound-use",
            title: "How do I find sound patterns?",
            steps: [
              "Show the Hebrew or a transliteration: click {{lang-hebrew}} or {{lang-both}}.",
              "Open Sounds > Hebrew Sound Distribution.",
              "Click the labels you want, then Smart Highlight. With no label selected, it highlights them all. Clear Highlight removes them.",
            ],
            result: "Letters with the chosen sounds are colored, so repeats stand out.",
            details: [LETTER_TOOL, PRESET_COLORS],
            needs: "Hebrew or transliteration on screen.",
            keywords: ["alliteration", "assonance", "sound play", "rhyme", "phonetic"],
          },
        ],
      },
      {
        id: "letter-distribution",
        title: "Hebrew Letters Distribution",
        intro: [
          "Groups letters by how they're written: ב is one letter whether it sounds \"b\" or \"v\".",
        ],
        significance: [
          "Some wordplay is seen rather than heard: [[he:קֶבֶר]] \"grave\" and [[he:בֹּקֶר]] \"morning\" share letters in a different order (Psalm 88:12, 14 in Hebrew; 88:11, 13 in English).",
        ],
        topics: [
          {
            id: "letters-use",
            title: "How do I find letter patterns?",
            steps: [
              "Show the Hebrew: click {{lang-hebrew}} or {{lang-both}}.",
              "Open Sounds > Hebrew Letters Distribution.",
              "Click the labels you want, then Smart Highlight. With no label selected, it highlights them all. Clear Highlight removes them.",
            ],
            result: "The chosen letters are colored inside the Hebrew words.",
            details: [LETTER_TOOL, PRESET_COLORS],
            needs: "Hebrew text on screen.",
            keywords: ["letters", "spelling", "anagram", "wordplay"],
          },
        ],
      },
    ],
  },
];

/* ───────────────────────────── lookups and search ───────────────────────────── */

const INLINE_TOKEN = /\{\{([a-z-]+)\}\}|\[\[he:([^\]]+)\]\]|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;

export type ManualInline = string | { icon: ManualIcon } | { he: string } | { link: string; label: string };

/** Split text into plain strings, icons, Hebrew and links (see the markup note at the top). */
export const splitIconTokens = (text: string): ManualInline[] => {
  const out: ManualInline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE_TOKEN)) {
    let part: ManualInline;
    if (m[1] !== undefined) {
      if (!(MANUAL_ICONS as readonly string[]).includes(m[1])) continue;
      part = { icon: m[1] as ManualIcon };
    } else if (m[2] !== undefined) {
      part = { he: m[2] };
    } else {
      part = { link: m[4], label: m[3] };
    }
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(part);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

/** Plain text: icons dropped, Hebrew and link labels kept (for search). */
export const stripIconTokens = (text: string) =>
  text
    .replace(INLINE_TOKEN, (_m, _icon, he?: string, label?: string) => he ?? label ?? "")
    .replace(/\s{2,}/g, " ")
    .trim();

/** All the section-level text (significance, reference, notes, source), for search. */
const sectionExtras = (section: ManualSection) => [
  ...(section.significance ?? []),
  ...(section.reference ?? []).flatMap((r) => [r.heading, ...r.items]),
  ...(section.notes ?? []),
  section.source ?? "",
];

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
      ...sectionExtras(section),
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
