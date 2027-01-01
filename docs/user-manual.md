# Sela Manual

<!-- Generated from src/lib/help/manual.ts. Edit that file, then run: npx vitest run src/lib/help -u -->

The same text appears in the app under profile menu › Sela Manual, and in the ⓘ pop-ups. Names in `code` are buttons; the app shows their icons.

## 1. Box Display

One box = one Hebrew word. The passage in the middle of the screen: words in boxes, boxes in lines, lines in strophes (white boxes), strophes in stanzas (grey boxes).

### The passage

One box = one Hebrew word. Each word box holds one Hebrew word and its English gloss, in Hebrew word order.

Line: one row of boxes (a poetic line).

Strophe: a white box of lines that belong together.

Stanza: a grey box of strophes.

A new study is one strophe in one stanza, or one stanza for each chapter if the passage has several. Divide it with the toolbar's Line, Strophe and Stanza buttons.

#### Why it matters

- One box = one Hebrew word, so you see the Hebrew as it really is, even when you read the English. A gloss of several English words, such as "and he will be", is still one Hebrew word (וְהָיָה, Ps 1:3), so the box count is the true word count.
- Hebrew poetry is terse: parallel lines are often balanced word for word. Counting boxes lets you compare line lengths and match each word with its partner in the next line.
- The boxes nest the way the poem is built: words into lines, lines into strophes (thought units), strophes into stanzas (larger movements). Shaping these boxes is how you map the poem's structure.

#### How do I select words?

1. Click a word. It gets a yellow outline.
2. Click more words to add them. No Shift or Ctrl needed.
3. Or drag across empty space to select every word the blue box touches.
4. Click a selected word to deselect it. Click empty space to deselect everything.

**You'll see:** Selected words are outlined in yellow, and the toolbar buttons that apply light up.

**Good to know:**

- You select either words or strophes, not both: picking one clears the other.
- Over a selected word the mouse turns into a four-way arrow: dragging is a shortcut for changing lines. See the pro tip under Line.
- Some buttons depend on which word you click first or last. The Line, Strophe and Stanza topics say which.

#### How do I select every word from the same root?

1. Double-click a word.
2. Double-click again to deselect.

**You'll see:** Every word from that Hebrew root is selected, ready to color.

#### How do I select a whole strophe?

1. Click `Select` at the top corner of the strophe.
2. Click another strophe's `Select` to add it. Click again to deselect.

**You'll see:** The strophe is outlined in yellow. Color and Strophe/Stanza buttons now act on the whole strophe.

**Good to know:**

- Font color doesn't apply to a strophe; select its words instead.
- Dragging `Select` on a selected strophe is a shortcut for changing strophes and stanzas. See the pro tips there.

#### How do I collapse a strophe or stanza?

1. Click `Collapse` at the top corner of the strophe (for a stanza, the arrow at its top).
2. Click it again to expand.

**You'll see:** It folds up to save space, but still shows its heading. A stanza collapsed beside others is only a narrow column. Nothing is deleted.

#### How do I read a verse in the ESV?

1. Click a verse number.

**You'll see:** The verse opens in a small window. Click outside to close.

#### How do I look up a word?

1. Click the word.
2. Click `ⓘ` Word Information at the bottom of the screen.
3. Click `ⓘ` at the end of the bar for the full entry.

**You'll see:** You see the Hebrew, transliteration, gloss, morphology, meaning and Strong's number.

**Good to know:**

- With several words selected, it shows the last one you clicked.

#### How do I change the Hebrew font or vowel marks?

1. Click your profile picture (top right).
2. Under Display, choose a Hebrew font or Vocalization.

**You'll see:** Vocalization: Niqqud + cantillation (all marks), Niqqud only (vowels), or Consonants only.

**Good to know:**

- A personal setting: it doesn't change the study for others.

## 2. Toolbar

The buttons above the passage. To change words or strophes, select them first, then click. A greyed-out button can't act on your selection: hover over or tap it to see why.

### Undo and Redo

#### How do I undo a change?

1. Click `Undo`, or press Ctrl+Z (⌘Z on a Mac). Each time steps back one change.

**You'll see:** Colors, divisions, indents, headings, glosses, Smart Highlights and layer changes all undo in order. One click undoes everything one step changed.

**Good to know:**

- Each color you pick is its own step.
- Undo also brings back colors removed by Smart Highlight, `Clear color` or `Clear workspace color`, letter colors included.
- Undoing a merge splits the strophes or stanzas again and puts their headings back.
- Undo and Redo leave the display as it is: language, word boxes, stanza layout, text width and zoom.
- If the change was made in another layer, Undo switches you to that layer and says so at the bottom of the screen.
- Layer notes have their own undo: while you type in a note, the same keys undo your typing instead.

**Works when:** A change to undo.

#### How do I redo a change I undid?

1. Click `Redo`, or press Ctrl+Y or Ctrl+Shift+Z (⌘⇧Z on a Mac). Each time puts back one change you undid.

**Good to know:**

- Making a new change after Undo clears what Redo could put back.

**Works when:** A change you just undid.

### Display

These only change how the passage looks, never where a line, strophe or stanza starts.

#### How do I zoom in or out?

1. Click + or − to change the size by 5%.
2. Or click the percentage and pick 25% to 200%.

**You'll see:** Only the passage changes size; the toolbar and the Smart Tools panel stay the same. The strophe and stanza buttons and plain borders shrink with it but never grow past their normal size. A border you colored grows too.

#### How do I stack stanzas vertically or horizontally?

1. Click the stanza layout button. Its icon shows the layout in use: `Two columns` horizontally (side by side) or `Two rows` vertically (one below the other).

**You'll see:** Horizontally (how a study starts), you can compare stanzas. Vertically, you can read straight down the passage.

**Good to know:**

- Stacked horizontally in Hebrew, the first stanza is on the right.
- In Parallel, stanzas always stack vertically. Your choice returns when you go back to one language.

**Works when:** Only one language showing, and at least two stanzas.

#### How do I make the passage wider or narrower?

1. Click `Arrows outward` for full width, and `Arrows inward` to go back to compact.
2. For any width in between, drag the left or right edge of a stanza; it turns yellow under the mouse. To reset it, click `Arrows inward` or double-click the edge.

**You'll see:** The whole passage takes the new width, and it is saved with the study. With a wide passage and a smaller zoom you can see much of a chapter at once.

**Good to know:**

- With stanzas stacked horizontally, full width shares the screen equally among them, if they fit. Drag any open stanza's edge to change them all together; the row stops when it fills the screen. Dragging the outer edge of the first or last one moves both ends of the row; at the edge of the screen it becomes full width.
- Lines of poetry never break. A wider passage only gives them more white space, and it can't get narrower than its longest line.
- The Smart Tools panel (it opens on the right when you click Layer, Structure, Motif, Syntax or Sounds) pushes the passage inward as you drag it wider. Lines of poetry can't shrink, so the panel stops at the longest one; pull further to go past it.

**Works when:** Dragging needs a screen wider than a phone's.

#### Why do some lines wrap and others not?

**You'll see:** In poetry each line stays on one row, and the boxes are as wide as the longest. Any verse divided into lines counts as poetry, and so does every verse in Psalms, Proverbs, Song of Songs and Lamentations. Narrative wraps at a comfortable reading width.

**Good to know:**

- To keep part of a long verse on its own row, divide it with `New line`.
- When poetry is wider than the screen, scroll sideways. The strophe and stanza buttons stay in reach, and collapsing a wide strophe gives its room back.
- On a phone every line wraps. In poetry, an indented row is the rest of the line above, not a new line.

### Language

Three buttons choose which text is shown. They never change the study.

#### How do I switch between English and Hebrew?

1. Click `א` Hebrew, `אA` both side by side, or `A` English.
2. With the Hebrew showing, click the arrow `⌄` on the `א` button to choose Hebrew text or a transliteration.

**You'll see:** Your colors and divisions are the same in every view.

**Good to know:**

- No arrow on `א`? It shows only while the Hebrew is on screen.
- Sound, letter and affix highlights show only in the Hebrew or transliteration.

### Color

Mark what you notice: a repeated word, a speaker, a parallel idea. Colors belong to the current layer.

The color palette stays open so you can try another color. Click anywhere off it to close it.

#### How do I color words?

1. Select the words.
2. Click `Fill color`.
3. Pick a color.

**You'll see:** The boxes fill with that color. The bar under the icon shows the current color.

**Works when:** Words or a strophe selected.

#### How do I outline words?

1. Select the words.
2. Click `Border color`.
3. Pick a color.

**You'll see:** The boxes get a colored border. Combine with a fill to mark two things on one word.

**Works when:** Words or a strophe selected.

#### How do I color the letters?

1. Select the words.
2. Click `Font color`.
3. Pick a color.

**Works when:** Words selected (not a strophe).

#### How do I color a whole strophe?

1. Click the strophe's `Select`.
2. Click `Fill color` or `Border color`.
3. Pick a color.

**You'll see:** The strophe's box is colored, not its words.

#### How do I remove color from some words or a strophe?

1. Select the words or strophe.
2. Click `Clear color`.

**You'll see:** Fill, border and font color are removed from the selection, and so are letter colors from the letter tools (PGN Hebrew Affixes, Sound and Letters Distribution) on those words.

**Good to know:**

- The rest of the passage keeps its colors.
- Changing a letter tool's highlight afterwards colors every word again.
- Click `Undo` to bring the colors back.

**Works when:** Words or a strophe selected.

#### How do I remove all color?

1. Click `Clear workspace color`. No selection needed.

**You'll see:** Every color in the current layer is removed: word and strophe colors, Smart Highlights and letter colors from the letter tools. Other layers keep their word and strophe colors.

**Good to know:**

- Click `Undo` to bring the colors back.

**Works when:** Some color in the passage.

### Word Box

Change how the boxes look, line up parallel words, and edit a gloss.

#### Why it matters

- Word boxes keep the Hebrew's shape visible even when you work mainly in English: one box per Hebrew word, in Hebrew word order.
- Count words at a glance and compare the length of parallel lines.
- Match ideas and find word pairs: see which word in one line answers which word in the next ("heavens" // "earth").
- Spot ellipsis (gapping): a word deliberately left out of the second line because the first line supplies it, often the verb. Indent the second line so the gap shows.
- With uniform boxes and indents, line up concepts between lines so parallel terms sit one above the other.

#### How do I show or hide the boxes?

1. Click `Boxes` to switch boxes off or on.

**You'll see:** With boxes off, words run on as plain text. Your markings stay.

#### How do I make every box the same width?

1. Click `Uniform boxes`. Click again to turn it off.

**You'll see:** All boxes are one width, so you can compare line lengths and see which words line up.

**Good to know:**

- Needed for indenting.

#### How do I indent a word?

1. Turn on `Uniform boxes` uniform boxes.
2. Click one word, usually the first in a line.
3. Click `Add indent` (up to 3 times).

**You'll see:** The word and the rest of its line shift over one box per click, to sit under the word it parallels.

**Works when:** Uniform boxes on and exactly one word selected.

#### How do I remove an indent?

1. Click the indented word.
2. Click `Remove indent`.

**Works when:** Uniform boxes on and one indented word selected.

#### How do I edit an English gloss?

1. Switch to the English view: click `A`.
2. Click one word.
3. Click `Edit gloss` Edit English gloss.
4. Type, then press Enter to save (Esc cancels).

**You'll see:** The new gloss shows in this study only. The Hebrew never changes.

**Works when:** One word selected, in the English view `A`.

### Line

A line is one row of boxes: a single poetic line. Two or three parallel lines form a bicolon or tricolon.

Line buttons split and join lines inside a strophe. Which words move depends on the word you click.

#### Why it matters

- The line (colon) is the basic unit of Hebrew poetry. Everything else is built from it.
- How you divide the lines decides what you see: which lines pair as a bicolon or tricolon, how they run parallel, and how their lengths balance. Change a line break and the analysis of the cola changes with it.

#### How do I create a new line?

1. Click the word that should start the new line.
2. Click `New line`.

**You'll see:** That word and the rest of its line move down to a new line.

**Good to know:**

- Select a phrase (adjacent words) instead to make just that phrase its own line. The words after it go to another new line.

**Works when:** A word that doesn't already start a line.

#### How do I join a line to the line above?

1. Click the LAST word of the line.
2. Click `Merge with previous line`.

**You'll see:** The whole line joins the line above.

**Good to know:**

- Only words up to the one you click move up. Click a middle word and the rest stay on their own line.
- On the first line of a strophe, use `Merge with previous strophe` instead.

**Works when:** A word not on the first line of its strophe.

#### How do I join a line to the line below?

1. Click the FIRST word of the line.
2. Click `Merge with next line`.

**You'll see:** The whole line joins the line below.

**Good to know:**

- Only words from the one you click onward move down. Click a middle word and the words before it stay.
- On the last line of a strophe, use `Merge with next strophe` instead.

**Works when:** A word not on the last line of its strophe.

#### Pro tip: you can also change lines by dragging a selection

A shortcut once you know the buttons: select words and drag them where they should go. A yellow line shows where they will land.

1. Select a word, or several next to each other in one line.
2. Press on a selected word and drag. Over it, the mouse turns into a four-way arrow.
3. For a new line, let go between two lines, where a short horizontal yellow line shows.
4. To join another line, let go on the line above or below, where a vertical yellow line shows at its end or start.

**You'll see:** The words move when you let go, and stay selected so you can see where they went. Until then they fade where they are, and a faint copy follows the mouse.

**Good to know:**

- The words of the passage never change order, so words in between come along. They fade too, before you let go.
- Between two lines, only the words you selected get a new line. `New line` with one word selected takes the rest of its line down too.
- Words go only to the line just above or below theirs.
- No yellow line means nothing will change there. Press Esc to cancel, or `Undo` afterwards.

**Works when:** A mouse, trackpad or pen. With a finger, use the buttons.

### Strophe

A strophe is a group of lines with one thought, often a bicolon or tricolon or a few of them. It ends where the grammar, image, speaker or purpose changes.

Each strophe is a white box with `Select` select, `Strophe heading` heading and `Collapse` collapse at its top corner. A new study starts as one strophe, or one for each chapter.

#### Why it matters

- Strophes gather lines into thought units: each one holds a single idea or movement.
- Zooming out from lines to strophes helps you synthesize the passage: you can follow the major flow of ideas and see how one thought connects to the next.

#### How do I create a new strophe?

1. Click the word that should begin the new strophe (usually the first word of a line).
2. Click `New strophe`.

**You'll see:** A new white box starts at that word, holding everything to the end of the old strophe.

**Good to know:**

- Select several adjacent words instead to make just those words a strophe. The words after them become another strophe.

**Works when:** A word, or adjacent words.

#### How do I join a strophe to the one above?

1. Click the strophe's `Select` (or any one word in it).
2. Click `Merge with previous strophe`.

**You'll see:** The whole strophe joins the one above.

**Good to know:**

- With several words selected, only the part up to the last selected word moves up.
- Strophes merge only within a stanza. Merge the stanzas first if needed.

**Works when:** A strophe (or a word in it) that isn't first in its stanza.

#### How do I join a strophe to the one below?

1. Click the strophe's `Select` (or its FIRST word).
2. Click `Merge with next strophe`.

**You'll see:** The whole strophe joins the one below.

**Good to know:**

- With a word selected, only that word and the words after it move down.
- Strophes merge only within a stanza. Merge the stanzas first if needed.

**Works when:** A strophe (or a word in it) that isn't last in its stanza.

#### How do I give a strophe a heading?

1. Click `Strophe heading` at the top corner of the strophe.
2. A text box opens above the strophe's words. Type the heading.
3. Press Enter (or click outside) to save. Esc cancels.

**You'll see:** The heading shows above the strophe's words, and on the strophe when it is collapsed. Click the heading to edit it.

**Good to know:**

- To remove a heading, click it, delete the text and press Enter.
- Each layer has its own strophe headings.
- Merging strophes joins their headings with " | ".
- Strophe notes are now headings only: older studies kept each note's heading (its first line) and the rest of the note was removed. Write longer notes in the layer notes.

#### Pro tip: you can also change strophes by dragging a selection

A shortcut once you know the buttons: drag words or whole lines to start a strophe or move them to another one, or drag a whole strophe to merge it. A yellow line shows where they will land.

1. For a new strophe, select the lines at the end or start of a strophe. Drag them into the space just past that edge.
2. To move lines to another strophe, select them and drag them into the strophe above or below.
3. To merge two strophes, click `Select` on one. Then press on `Select` again and drag it onto the strophe next to it.

**You'll see:** What you dragged moves when you let go, and stays selected. Merged strophes join their headings with " | ".

**Good to know:**

- A selected strophe is dragged only by its `Select`. Its words can still be selected as usual.
- The text never changes order, so lines in between come along. They fade too, before you let go.
- Unlike the buttons, dragging can also merge the last strophe of a stanza with the first strophe of the next one.
- What stays behind keeps its heading and color.
- No yellow line means nothing will change there. Press Esc to cancel, or `Undo` afterwards.

**Works when:** A mouse, trackpad or pen. With a finger, use the buttons.

### Stanza

A stanza is a larger section of one or more strophes, marked by a bigger shift in theme, image or speaker. It shows as a grey box, with room for a heading at the top.

Stanza buttons move whole strophes, so first make at least two strophes.

With one language showing, stanzas stack horizontally, or vertically if you choose. With both, they always stack vertically.

#### Why it matters

- A stanza is a larger collection of related ideas: a group of strophes that belong together.
- Together, lines, strophes and stanzas lay out the passage's thought units from smallest to largest, so you can trace its argument as a whole and compare one section with another.

#### How do I create a new stanza?

1. Click `Select` on the strophe where the new stanza should start.
2. Click `New stanza`.

**You'll see:** That strophe and the ones after it in the stanza move into a new grey box.

**Good to know:**

- To move only some strophes, select each of them (they must be next to each other). Any after them become a separate stanza.
- Selecting a word also works: its strophe is used.

**Works when:** A strophe that isn't the first in its stanza, or a word in it.

#### How do I join a stanza to the one before?

1. Click `Select` on the LAST strophe of the stanza.
2. Click `Merge with previous stanza`.

**You'll see:** The whole stanza joins the one before. Headings are joined with " | ".

**Good to know:**

- The selected strophe and those before it move; later strophes stay as their own stanza.
- In the Hebrew view `א` the two merge buttons swap sides, following the right-to-left text.

**Works when:** A strophe not in the first stanza.

#### How do I join a stanza to the one after?

1. Click `Select` on the FIRST strophe of the stanza.
2. Click `Merge with next stanza`.

**You'll see:** The whole stanza joins the one after. Headings are joined with " | ".

**Good to know:**

- The selected strophe and those after it move; earlier strophes stay as their own stanza.

**Works when:** A strophe not in the last stanza.

#### How do I give a stanza a heading?

1. Point to the space at the top of the stanza, just above its first strophe, and click "Add stanza heading...".
2. Type the heading, then press Enter (or click outside) to save. Esc cancels.

**You'll see:** The heading shows at the top of the stanza, and in its bar when it is collapsed in Parallel or with stanzas stacked vertically. Click it to edit.

**Good to know:**

- To remove a heading, click it, delete the text and press Enter.
- Each layer has its own stanza headings.
- Merging stanzas keeps both headings, joined with " | ".

#### Pro tip: you can also change stanzas by dragging a selection

A shortcut once you know the buttons: drag strophes between stanzas by their `Select`. A yellow line shows where they will land.

1. Click `Select` on the strophe. To move several, select each of them (they must be next to each other).
2. Press on `Select` again and drag.
3. For a new stanza, let go between two stanzas, or just past the first or last one.
4. To move the strophe to another stanza, let go at the near end of that stanza, where a horizontal yellow line shows.

**You'll see:** The strophe moves when you let go, and stays selected. Side by side, the yellow line for a new stanza is as tall as the stanzas.

**Good to know:**

- To drag into a collapsed stanza, open it first.
- Strophes never change order, so any in between come along. They fade too, before you let go.
- Let go right on the nearest strophe of the other stanza and the two strophes merge. A vertical yellow line shows beside its words.
- Drag a stanza's only strophe into another stanza and the two become one. Headings are joined with " | ".
- No yellow line means nothing will change there. Press Esc to cancel, or `Undo` afterwards.

**Works when:** A mouse, trackpad or pen. With a finger, use the buttons.

## 3. Smart Tools

The Smart Tools panel opens on the right when you click Layer, Structure, Motif, Syntax or Sounds at the top. Click the tab again to close it; drag its left edge to resize. Each tool has its own part below.

### How Smart Tools Work

Each tool lists labels: small buttons with a name and a count, such as "Verb 24" (24 verbs in the passage). Clicking a label selects those words.

#### How do I use a label?

1. Click a label. Its words are selected in the passage.
2. Color them with `Fill color` `Border color` `Font color` in the toolbar.
3. Click the label again to deselect.

**You'll see:** Once all its words share a color, the label shows that color, so the Smart Tools panel works as your legend.

#### How do I color everything at once?

1. Click Smart Highlight at the bottom of a section.
2. Click Clear Highlight to remove it.

**You'll see:** Every label's words get the tool's preset color.

**Good to know:**

- To highlight only some labels, click them first, then click Smart Highlight.
- Smart Highlight replaces your colors: it first removes every color in the current layer, and Clear Highlight does not bring them back. Click `Undo` to restore them, or use a separate layer for Smart Highlights.
- Only one Smart Highlight shows at a time. Turning one on clears the last one.

#### How are the letter tools different?

PGN Hebrew Affixes, Hebrew Sound Distribution and Hebrew Letters Distribution color single letters inside words.

**Good to know:**

- They use fixed colors and leave yours alone.
- Only one shows at a time, and it isn't saved with the study.
- `Clear color` takes them off the selected words; `Clear workspace color` turns them off.
- They show only on Hebrew text: Sound Distribution and PGN Hebrew Affixes also in transliteration, Letters Distribution in Hebrew only.

## 4. Layers

Separate copies of your work on the same passage. Open the Layer tab at the top.

### Layers

A layer is a separate copy of your work on the passage: its own colors, divisions, indents, headings and notes. Use one per question and switch freely.

#### Why it matters

- Keep separate questions apart: one layer for repeated roots, one for verbs, one for a different strophe division.
- Switching between layers lets you compare two readings of the same passage side by side in time.

#### How do I create a layer?

1. Open the Layer tab.
2. Click `+` below the layers.
3. Type a name and press Enter.

**You'll see:** The new layer copies the current lines, strophes, stanzas and indents, without colors, headings or notes.

**Good to know:**

- After that, layers are independent: editing one never changes another.
- Click `Undo` to remove a layer you just created.

#### How do I switch layers?

1. Click a layer's name.

**You'll see:** The passage shows that layer. The active layer has a blue dot.

#### How do I rename, reorder or color a layer?

1. Rename: double-click the name, type, press Enter.
2. Reorder: drag the layer up or down.
3. Color: click the layer, click `Select` Customize layer, then pick a toolbar color.

#### How do I add layer notes?

1. Click the layer.
2. Click "Click here to add notes" and type. Notes save as you type.
3. Click outside the note to close it.

**Good to know:**

- Layer notes are the place for notes on a strophe too: strophes have headings only.

#### How do I delete a layer?

1. Click the layer.
2. Click `Trash` and confirm.

**You'll see:** The layer, its colors and notes are deleted.

**Good to know:**

- The last layer can't be deleted.

## 5. Smart Tool: Structure

How the passage is put together: accent breaks, pausal forms, and word and line counts. Open the Structure tab at the top.

### Accents in Poetry

Accent marks show how each verse divides. The poetic books rank them from the strongest break (Level 1) to the weakest (Level 4); conjunctive accents join words.

#### Why it matters

- A disjunctive accent tells you to pause after its word, as if there were a comma. Reading the pauses shows how the Masoretes grouped each verse into clauses and phrases.
- Level 1 and Level 2 are the major disjunctives: the biggest pauses in the verse. They usually fall where parallel lines meet, so they are a strong guide for your line breaks.
- Where your line break and the accents disagree, look again: one of you is seeing something the other is not.

#### How do I see where a verse divides?

1. Open a study in Psalms, Job or Proverbs.
2. Open Structure > Accents in Poetry.
3. Click a level label (such as "Level 2") to select its words, or click Smart Highlight to color all levels.

**You'll see:** Level 1 ends the verse; Level 2 marks its main division, often a line break.

**Good to know:**

- An accent spread over two words gives the first word a border instead of a fill.
- Smart Highlight replaces your colors: it first removes every color in the current layer, and Clear Highlight does not bring them back. Click `Undo` to restore them, or use a separate layer for Smart Highlights.

**Works when:** A study in Psalms, Job or Proverbs.

#### Disjunctive accents (they divide)

- Level 1, strongest: Silluq (ends the verse)
- Level 2: Etnachta, Ole Veyored, Revi'i Mugrash, Geresh, Shalshelet Gedolah
- Level 3: Revi'i, Dechi, Sinnor
- Level 4, weakest: Azla Legarmeh, Mahpakh Legarmeh, Pazer

#### Conjunctive accents (they join)

- Azla, Mahpakh, Munach, Mer'kha, Tarcha, Ole, Illuy, Galgal, Shalshelet, Sinnorit, Sinnorit Mahpakh, Paseq

### Pausal Forms

A pausal form is a word whose vowels or stress change because it falls at a major break in the verse. The list covers Psalms only.

The list names a verse and an accent, not a word. A psalm's title is matched against its own Masoretic verse. Where the accent falls on more than one word and the vowels show which one is pausal, only that word is highlighted; where they do not, every candidate is.

#### Why it matters

- Pausal forms are a second witness to the verse's breaks, written into the vowels themselves.
- They usually end a verse or its main half. A pausal form in the middle of one of your lines hints that the line may divide there.

#### How do I find pausal forms?

1. Open a study in Psalms.
2. Open Structure > Pausal Forms.
3. Click All Pausal Forms to select them, or Smart Highlight to color them yellow.

**You'll see:** Compare the pausal words with your line and strophe breaks.

**Good to know:**

- Smart Highlight replaces your colors: it first removes every color in the current layer, and Clear Highlight does not bring them back. Click `Undo` to restore them, or use a separate layer for Smart Highlights.

**Works when:** A study in Psalms.

*Source: E. J. Revell, [“A List of Pausal Forms in the TeNaK”](http://www.pericope.net/Assets/pericope_texts/Pausal_Forms_Revell/PausalTNK.pdf) (Pericope), accompanying E. J. Revell, The Pausal System: Divisions in the Hebrew Biblical Text as Marked by Voweling and Stress Position, ed. R. de Hoop and P. Sanders, Pericope 10 (Sheffield Phoenix Press, 2015).*

### Word and Line Counter

Count words and lines to compare the balance of parallel lines.

#### Why it matters

- Hebrew poetic lines are short, usually two to four stressed words, and parallel lines tend to match in length.
- A line clearly shorter or longer than its partner often marks the end of a strophe. Laments often pair a long line with a short one (3 + 2, the qinah rhythm).
- Prosodic Units is closer to how a line sounds, because words joined by a maqqef share one stress.

#### How do I count what I select?

1. Open Structure > Word and Line Counter.
2. Select words or strophes.

**You'll see:** Selected Words and Selected Lines update as you select.

**Good to know:**

- A line counts if any of its words is selected.

#### How do I show a count beside every line?

1. Set In-Text Counter to On.
2. Choose Word Count or Prosodic Units.

**You'll see:** A number appears beside each line.

**Good to know:**

- Word Count counts boxes. Prosodic Units counts beats: words joined by a maqqef (Hebrew hyphen) count once.

## 6. Smart Tool: Motif

Repeated roots and word categories that tie the poem together. Open the Motif tab at the top.

### Repeated Roots

Finds words built on the same Hebrew root, such as יָשַׁב "sit" and מוֹשָׁב "seat".

#### Why it matters

- Repeated roots often show the poem's structure. The same root at the beginning and end of a strophe or stanza marks its edges (an inclusio): Psalm 8 opens and closes with "how majestic is your name in all the earth".
- They can also form the framework of a chiasm, where roots repeat in mirror order (A B C … C' B' A') around a center.
- They highlight the important ideas and link the two places they appear, inviting you to compare them. Ask what changed between the first use and the second: that's where rich insights are found.

#### How do I find repeated roots?

1. Open Motif > Repeated Roots.
2. Hover over a label to see the word and its meaning.
3. Click a label to select its words, or Smart Highlight to color every root.

**You'll see:** Each root's words light up together.

**Good to know:**

- Tip: double-click any word in the passage to select its root. Double-click again to deselect.
- Smart Highlight replaces your colors: it first removes every color in the current layer, and Clear Highlight does not bring them back. Click `Undo` to restore them, or use a separate layer for Smart Highlights.

#### Reading a root label

- The label shows the root's letters (ישׁב) and how many times it appears.
- The English label is the meaning the passage uses most: "month" for חֹדֶשׁ, "new" for חָדָשׁ.
- When two labels look alike, vowels or a short note tell them apart: אַל "not" and אֶל "to"; "gather (assemble)" and "gather (glean)".

#### What counts as the same root

- Words that only look alike stay apart: דָּבָר "word" and דֶּבֶר "plague".
- Small words such as כִּי and אֵת only match themselves.
- Proper names of people and places are matched only with the same name, so עֲזַרְיָה "Azariah" is not grouped with עֵזֶר "help". God's names are grouped: יהוה with יָהּ, and אֱלֹהִים with אֵל.
- A word written as two (אַל־תַּשְׁחֵת) counts once.

#### Additional notes

- The goal: a label should help you see a real repetition in the passage, one a Hebrew reader would notice and that means something. A link that would only distract is left out, even when a dictionary makes it.
- The core rules follow from that: group words by meaning, keep homonyms apart, and don't treat words spelled completely differently as one root.
- Grouped by meaning: homonyms stay apart (דָּבָר "word", דֶּבֶר "plague"), and so do words whose meanings are unrelated, even when dictionaries trace them to one root.
- One word, several spellings: other spellings of a word join it (קוֹבַע / כּוֹבַע "helmet"), as do forms of one root with a weak or doubled letter and the same meaning (חבה / חבא "hide", עול / עולל). Words spelled completely differently are not one root.
- Aramaic: an Aramaic word joins the same Hebrew word (צְלֵם / צֶלֶם "image") and keeps its own English label. Aramaic synonyms from another root stay apart (בַּר / בֵּן "son").
- Names are decided word by word, not for a whole dictionary entry: Haggedolim (Nehemiah 11:14) is a name, but גָּדוֹל "great" in Isaiah 9:2 still joins הִגְדַּלְתָּ "you increased" in 9:3. A name the text reads as an ordinary word joins its root: Naomi's מָרָא "Mara" with הֵמַר "dealt bitterly" (Ruth 1:20), and each half of מָגוֹר מִסָּבִיב "Terror on every side" (Jeremiah 20:3). A few stay names where the link would mislead, such as Asherah, whose root would tie it to אַשְׁרֵי "blessed".
- Names (people, places, peoples, months) match only the same name. One name's Hebrew and Aramaic forms and its long and short spellings count as one (יְהוֹנָתָן / יוֹנָתָן "Jonathan"); different names that English spells alike stay apart (חָם / הָם "Ham"). English names use common modern spellings (Joshua, Absalom).
- Chip letters: Hebrew and Aramaic labels show bare letters; vowels appear only to tell two labels with the same letters apart.
- English labels are reviewed plain English for the word the passage uses most, without "to" on verbs, and never show Hebrew.

*Source: Root data from the [Open Scriptures Hebrew Lexicon](https://github.com/openscriptures/HebrewLexicon) (Brown-Driver-Briggs index and Strong's Hebrew Dictionary) and the [Open Scriptures Hebrew Bible](https://hb.openscriptures.org) morphology, CC BY 4.0, with groupings adapted by BiblePoetry. English spellings of names from [STEPBible.org](https://github.com/STEPBible/STEPBible-Data) TBESH, CC BY 4.0.*

### Semantic Domains

See which words in a passage share an area of meaning, such as "Tools", "Trees" or "Move". The groups come from Hebrew scholar Reinier de Blois's research, not from guesswork or loose synonyms.

#### Why it matters

- Poets paint pictures with related words. In Psalm 23:4, שֵׁבֶט "rod" and מִשְׁעֶנֶת "staff" are both Tools; in Psalm 1:3, עֵץ "tree" and עָלֶה "leaf" are both Trees. This tool finds those clusters even when no word repeats.
- Categories is different: it's Sela's own hand-made list of themes.

#### How do I find words that belong together in meaning?

1. Open Motif > Semantic Domains.
2. Hover over a label to see what that area of meaning covers.
3. Click a label to select its words, then color them with the toolbar.

**You'll see:** The words of that area light up together, even when they share no root.

**Good to know:**

- The most common areas in the passage come first.
- Color each area yourself: there's no Smart Highlight here, because one word can belong to two areas.

#### Reading a label

- The label shows the area of meaning and how many words in the passage belong to it.
- Hover over it to see where it sits in de Blois's scheme ("Objects › Natural World › Vegetation › Trees"), de Blois's description of it, and the words it holds here.

#### What counts as the same area

- Words share a label only when de Blois puts their meanings in the same area: שֵׁבֶט "rod" and מִשְׁעֶנֶת "staff" are both Tools.
- A word follows its meaning in this verse: אַגְמוֹן is Plants as a reed (Job 41:20), but Classes in "palm branch and reed", meaning everyone (Isaiah 9:14).
- Only nouns, verbs and adjectives get a label. Small words such as בְּ and לֹא, and names, are left out.
- A label appears only when two or more different words share it.

#### Additional notes

- The goal: a label should show you words that share an area of meaning, based on Reinier de Blois's research rather than on anyone's feeling that two words go together.
- The research: over twenty years (2000–2023), de Blois studied every Hebrew word in every verse where it appears, for the United Bible Societies' Semantic Dictionary of Biblical Hebrew. Each word's meanings were worked out and sorted into areas of meaning ("semantic domains").
- From de Blois: the areas themselves, their names and descriptions, how they fit inside each other from broad ("Objects") to specific ("Tools"), which meaning a word has in each verse, and which meanings belong together.
- A kind of meaning, not a scene: "Move" holds go, lead and return, while a shepherd (Professions) and a pasture (Landscapes) sit in different areas.
- Sela's matching: each of de Blois's verse references is placed on its word in Sela's Hebrew text, and used only when the word's Strong's number or spelling confirms it. Anything uncertain is left out.
- Sela's choice of words: small words (prepositions, "not", pronouns) and names are left out because they would link words that have nothing to do with each other.
- Sela's level of detail: only de Blois's most specific areas ("Tools", not "Objects"), where the groups are tightest.
- Coverage: de Blois's work is still growing and covers about 90% of the Hebrew Bible's words so far. Words it doesn't cover yet, such as עַל, have no label.

*Source: Areas of meaning from the [UBS Dictionary of Biblical Hebrew](https://github.com/ubsicap/ubs-open-license) by Reinier de Blois, adapted from the Semantic Dictionary of Biblical Hebrew © 2000–2023 United Bible Societies, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en). Matched to Sela's Hebrew text by BiblePoetry.*

### Categories

Group words by theme, such as "Battle and War", "River and Sea" or "Save and Rescue", to spot a motif carried by different words.

#### Why it matters

- A theme is often carried by different words. Categories gather them, so a motif shows up even when no single word repeats.
- Parallel lines often pair words from one category: "he founded it on the seas, and established it on the rivers" (Psalm 24:2).

#### How do I find words of one category?

1. Open Motif > Categories.
2. Click a label to select its words.
3. Color them with the toolbar.

**You'll see:** The count shows how many words fall in that category.

**Good to know:**

- Only categories with two or more different words are listed.
- There's no Smart Highlight here: color each category yourself.

## 7. Smart Tool: Syntax

The grammar of each word: part of speech, verb conjugation and stem, and person, gender and number. Open the Syntax tab at the top.

### Parts of Speech

Label each word as verb, noun, preposition and so on, to see how lines are built.

#### Why it matters

- Parallel lines often repeat their grammar as well as their meaning. Coloring the parts of speech shows the pattern, and shows when the second line reverses it (A B // B A, a chiasm).
- A line with no verb states something as simply true. "The LORD is my shepherd" (Psalm 23:1) has no verb in Hebrew.

#### How do I color by part of speech?

1. Open Syntax > Parts of Speech.
2. Click a label to select those words, or Smart Highlight to color all.

**You'll see:** Matching patterns, like verb + noun in both lines of a bicolon, stand out.

**Good to know:**

- To highlight only some labels, click them first, then click Smart Highlight.
- Smart Highlight replaces your colors: it first removes every color in the current layer, and Clear Highlight does not bring them back. Click `Undo` to restore them, or use a separate layer for Smart Highlights.

### Verb Conjugations

Colors each verb by its form: perfect, imperfect, imperative and so on.

#### Why it matters

- Look for runs of one form, such as a chain of imperfects looking ahead to what God will do.
- Look for shifts between forms, such as description turning into a call to praise (imperfect to imperative). A shift often marks a new strophe or stanza.

#### How do I color verbs by form?

1. Open Syntax > Verb Conjugations.
2. Click a label to select those verbs, or Smart Highlight to color all.

**You'll see:** A color change down the passage shows a shift, e.g. from describing to commanding.

**Good to know:**

- Smart Highlight replaces your colors: it first removes every color in the current layer, and Clear Highlight does not bring them back. Click `Undo` to restore them, or use a separate layer for Smart Highlights.

#### Legend

- Perfect (qatal): action viewed as complete. Loosely corresponds to the English past tense ("he made"); with verbs of state it is often present ("I know").
- Imperfect (yiqtol): action viewed as incomplete. Loosely corresponds to the future ("he will gather"). It can also describe repeated or customary action ("he would go up year by year"), or what may, could or should happen, called its modal use ("may he gather").
- Consecutive imperfect (wayyiqtol): joined by וַ, it carries a narrative forward in the past ("and he said"). Colored like the Perfect.
- Consecutive perfect (weqatal): joined by וְ, it continues a sequence in the future or in instructions ("and you shall love"). Colored like the Imperfect.
- Participle: a verbal adjective, often for ongoing action ("the one who builds").
- Infinitive: a verbal noun ("to build").
- Imperative: a command to "you" ("praise!").
- Cohortative: a first-person wish or resolve ("let me sing", "let us go").
- Jussive: a third-person wish or command ("let him reign", "may he bless you").
- Imperative, cohortative and jussive (the volitives) are all yellow.

#### Notes

- Jussive is left out of Smart Highlight by default. The tag marks a short spelling, not a wish, so many "jussives" are plain statements ("he causes his wind to blow", Psalm 147:18). To include them, select Imperative, Cohortative and Jussive, then click Smart Highlight.
- Cohortatives are counted under Cohortative only, not under Imperfect.
- Scholars still debate whether these forms mark time (tense), viewpoint (aspect) or both. Read the legend as a loose guide to translation, not a strict rule; context decides.

### Verbal Stems

Colors each verb by its stem (Qal, Niphal, Piel, Pual, Hifil, Hofal, Hitpael). The stem shows the kind of action.

#### Why it matters

- The stem changes what a root means: קדשׁ is "be holy" in the Qal but "make holy" in the Piel.
- Causative stems show who makes things happen. In Psalm 23:2, "he makes me lie down" (יַרְבִּיצֵנִי) is a Hifil: the LORD causes the rest.

#### How do I color verbs by stem?

1. Open Syntax > Verbal Stems.
2. Click a label to select those verbs, or Smart Highlight to color all.

**You'll see:** Repeated or contrasting stems stand out.

**Good to know:**

- To highlight only some labels, click them first, then click Smart Highlight.
- Smart Highlight replaces your colors: it first removes every color in the current layer, and Clear Highlight does not bring them back. Click `Undo` to restore them, or use a separate layer for Smart Highlights.

#### Legend

- Qal: simple action ("he kept").
- Niphal: passive or reflexive of the Qal ("it was kept").
- Piel: intensive, or bringing about a state ("he made holy").
- Pual: passive of the Piel.
- Hifil: causative ("he made me lie down").
- Hofal: passive of the Hifil.
- Hitpael: reflexive, reciprocal or repeated action ("he made himself holy", "he walked about").

### Person, Gender, Number

Colors every verb, pronoun and pronoun suffix by who it refers to, in both the English and the Hebrew. A code like 3ms means 3rd person, masculine, singular ("he").

#### Why it matters

- It supports participant tracking, a basic step in exegesis: following each person in the text (the speaker, God, the enemies, the people) from verse to verse, so you always know who is doing what to whom. Hebrew often names a person once and then refers to them only by a verb ending or a suffix, which English hides; the colors keep each participant in view.
- Shifts in who speaks and who is addressed often mark a new strophe or stanza.
- Watch for the speaker becoming the community ("I will praise" to "let us praise"), and for God addressed as "you" and then described as "he", a classic turn in hymns.

#### How do I see who is speaking to whom?

1. Open Syntax > Person, Gender, Number.
2. Click a label to select those words, or Smart Highlight to color all.

**You'll see:** Whole words are colored by person, in English and Hebrew.

**Good to know:**

- A verb with an object ("he will bless us") is colored by its subject.
- Smart Highlight replaces your colors: it first removes every color in the current layer, and Clear Highlight does not bring them back. Click `Undo` to restore them, or use a separate layer for Smart Highlights.

#### Legend

- Each code is Person, Gender, Number.
- Person: 1st (speaker), 2nd (addressee), 3rd (other).
- Gender: m (masculine), f (feminine), c (common, unmarked for gender).
- Number: s (singular), p (plural).
- Example: 2ms is 2nd person, masculine, singular: "you", addressing one man.

#### Notes

- Commands are listed under 2nd person (Imp-ms appears under 2ms).
- 3cp (perfect verbs) is grouped with 3mp, so it may include feminine subjects.

### PGN Hebrew Affixes

Colors only the letters that mark person, gender and number, inside each Hebrew word.

#### Why it matters

- One Hebrew word can name two people. In יַרְבִּיצֵנִי "he makes me lie down" (Psalm 23:2), י marks "he" (3ms) and נִי marks "me" (1cs). Highlight both labels to see both in one word.

#### How do I highlight affix letters?

1. Show the Hebrew: click `א` or `אA`.
2. Open Syntax > PGN Hebrew Affixes.
3. Click the labels you want, then Smart Highlight. With no label selected, it highlights them all. Clear Highlight removes them.

**You'll see:** The affix letters are colored inside the words.

**Good to know:**

- A letter tool: it leaves your colors alone, isn't saved with the study, and turns off the other letter tools.
- Its colors are preset: the toolbar can't change them. Labels you highlight later are added to those already showing.

**Works when:** Hebrew text on screen.

#### Where the letters are

- A verb's prefix and ending: תִּשְׁמְרוּ "you will keep".
- A pronoun suffix: שְׁמוֹ "his name".
- An independent pronoun: אֲנִי "I".

#### Legend

- Codes read Person, Gender, Number, as in the Person, Gender, Number tool.
- Solid color: the affix letters themselves.
- Framed: a form with no affix letter (3ms perfect קָטַל, imperative ms שְׁמַע). The bare root is outlined as one unit (בָּא, לֵךְ).

#### Notes

- Shows in Hebrew and transliteration only. To follow people in the English, use Person, Gender, Number, which colors whole word boxes.
- Imperatives count as 2nd person. 3cp (the perfect's ־וּ, "they") has its own label here.
- Letters are found from each word's morphology (Open Scriptures Hebrew Bible) and checked against its spelling. Forms that can't be matched are left plain. Counts are words with highlighted letters.

## 8. Smart Tool: Sounds

How the Hebrew sounds: listen to it and see which sounds and letters repeat. Open the Sounds tab at the top.

### Read Aloud

Hear the Hebrew to catch rhythm and sound play.

#### Why it matters

- Hebrew poetry was written to be heard. Listening brings out rhythm, rhyme and sound play that are easy to miss on the page.

#### How do I hear the Hebrew?

1. Select words or a strophe.
2. Open Sounds > Read Aloud.
3. Click `Play` to play; click again to stop.
4. Click the speed (1.0x) to set 0.5x–1.5x.

**You'll see:** Each word is underlined in yellow as it is read.

**Works when:** Words or a strophe selected.

### Hebrew Sound Distribution

Groups letters by how they sound: כ and ק both make a "k" sound.

#### Why it matters

- Poets link words that sound alike even when they're spelled differently: קוֹל "voice" and כֹּל "all" in Psalm 29:9.
- Sound echoes bind lines together and draw the ear to key words.

#### How do I find sound patterns?

1. Show the Hebrew or a transliteration: click `א` or `אA`.
2. Open Sounds > Hebrew Sound Distribution.
3. Click the labels you want, then Smart Highlight. With no label selected, it highlights them all. Clear Highlight removes them.

**You'll see:** Letters with the chosen sounds are colored, so repeats stand out.

**Good to know:**

- A letter tool: it leaves your colors alone, isn't saved with the study, and turns off the other letter tools.
- Its colors are preset: the toolbar can't change them. Labels you highlight later are added to those already showing.

**Works when:** Hebrew or transliteration on screen.

### Hebrew Letters Distribution

Groups letters by how they're written: ב is one letter whether it sounds "b" or "v".

#### Why it matters

- Some wordplay is seen rather than heard: קֶבֶר "grave" and בֹּקֶר "morning" share letters in a different order (Psalm 88:12, 14 in Hebrew; 88:11, 13 in English).

#### How do I find letter patterns?

1. Show the Hebrew: click `א` or `אA`.
2. Open Sounds > Hebrew Letters Distribution.
3. Click the labels you want, then Smart Highlight. With no label selected, it highlights them all. Clear Highlight removes them.

**You'll see:** The chosen letters are colored inside the Hebrew words.

**Good to know:**

- A letter tool: it leaves your colors alone, isn't saved with the study, and turns off the other letter tools.
- Its colors are preset: the toolbar can't change them. Labels you highlight later are added to those already showing.

**Works when:** Hebrew text on screen.
