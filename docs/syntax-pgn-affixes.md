# PGN Hebrew Affixes

A Syntax tool directly below **Person, Gender, Number**. That tool colors whole
word boxes (so it also works in English); this one colors only the **Hebrew
letters** that carry person, gender and number, like the Sounds tab's Sound and
Letters distributions. It shows in the Hebrew text and the transliteration only;
the English display is unchanged, which the panel and its info popup say (with a
yellow notice when the study is in English-only mode).

## Chips and colors

Eleven chips: the ten Person, Gender, Number codes plus **3cp** on its own (the
perfect's ־וּ). Colors are the Person, Gender, Number hues one swatch darker in
the toolbar palette (`FALLBACK_SWATCH_GROUPS`), because a few letters need more
saturation than a whole box. 1cs goes one more step (#FFEB3B) so it stands out
on the PGN tool's light yellow box. 1cp sits one step below the PGN tool's
base-yellow 1cp box (#E8BB06 on #FFDB08). 3cp is one step darker than 3mp on the pink
row, so it sits well on the PGN tool's 3mp box; smart color can still recolor it.

| Code | Fill | Was (word box) |
| --- | --- | --- |
| 3ms | #64B5F6 | #D7EBFD |
| 3mp | #F06292 | #FCE0EA |
| 2ms | #1A237E | #7986CB |
| 2mp | #C2185B | #F06292 |
| 1cs | #FFEB3B | #FFF9C4 |
| 1cp | #E8BB06 | #FFDB08 |
| 2fs | #7B1FA2 | #BA68C8 |
| 2fp | #455A64 | #90A4AE |
| 3fs | #BA68C8 | #EFE4F5 |
| 3fp | #90A4AE | #DFE5E7 |
| 3cp | #E91E63 | (grouped with 3mp) |

Counters are the number of words with at least one highlighted letter for that
code. Zero-count chips are muted and disabled.

## Interaction (same as Sound/Letters distributions)

- Clicking chips selects them (yellow outline). Clicking blank space or outside
  the section deselects.
- **Smart Highlight** adds the selected chips to the current highlight; with no
  chips selected it highlights every available chip. With nothing selected and a
  highlight on, the button reads **Clear Highlight**.
- Chips show their color while highlighted.
- Only one letter tool at a time: turning this on clears Sound/Letters
  highlights and vice versa.
- Like Sounds/Letters, highlights live in the browser and are not saved to the
  study.

## Which letters

`src/lib/pgnAffixes.ts` reads the word's OSHB morphology (`heb_bible.morphology`,
morphemes separated by ` | `) and locates each morpheme in the written word. Every
rule checks the actual letters, so anything unrecognised is left unhighlighted.

- **Verb subject**
  - Imperfect/wayyiqtol/weyiqtol: prefix א/ת/י/נ (after any ו or other prefix,
    allowing an interrogative הֲ) plus endings ־ִי (2fs), ־וּ (2mp/3mp), ־נָה
    (2fp/3fp), with paragogic nun ־וּן/־ִין.
  - Perfect/weqatal: ־ָה/־ַת (3fs), ־תָּ(ה) (2ms), ־תְּ (2fs), ־תִּי (1cs), ־וּ (3cp),
    ־תֶּם/־תוּ (2mp), ־תֶּן (2fp), ־נוּ (1cp).
  - Imperative: ־ִי (fs), ־וּ (mp), ־נָה (fp).
- **Pronominal suffix** (object on verbs, possessive on nouns, on prepositions,
  infinitives, participles, את, הִנֵּה …): ־נִי/־ִי, ־נוּ, ־ךָ, ־ךְ, ־כֶם, ־כֶן,
  ־וֹ/־הוּ/־ָיו, ־הּ/־ֶיהָ, ־ם/־הֶם/־ֵיהֶם/־מוֹ/־ֵימוֹ, ־ן/־הֶן/־ָנָה, including the plural-noun
  forms with yod (־ֶיךָ, ־ֵינוּ …) and energic nun (־ֶנּוּ, מִמֶּנָּה).
- When the plural ־וּ is written without its ו (defective, יְנַחֲמֻנִי), the letter
  carrying the qubbuts "u" is colored, so 3mp/2mp/3cp never look like 3ms.
- A verb with both shows both, in their own colors: יַרְבִּיצֵנִי → י (3ms) + נִי (1cs).
- **Independent pronouns** (אֲנִי, הוּא, אַתֶּם …): every letter.
- **Unmarked forms** (3ms perfect קָטַל, imperative ms שְׁמַע) have no affix letter;
  the bare root is the form, so the root is framed as one unit rather than filled,
  from its first letter to its last (letters inside, like the Hifil yod in
  הִ[סְגִּיר], are included). Solid fill stays reserved for the exact affix letters;
  a frame means "no ending", the same convention as the Accents tool's boxed
  border for a unit. The frame is a solid 2px border in the chip's own color
  (3ms light blue #64B5F6, 2ms dark blue #1A237E) with no fill, so the two read
  apart at a glance and the frame never blends with a box color.
- Affix letters are always darker than the English PGN box behind them. If a
  letter's color is on the same palette row as the box and not at least two
  shades darker (a 3mp suffix #F06292 on a 2mp verb box #F06292, 3fs on 2fs,
  3fp on 2fp), it is shown two shades darker than the box instead.
- Framed roots get 3px of padding on each side (the 2px frame plus a 1px gap)
  and a -2px side margin, so the frame clears the letters while the word keeps
  its normal width and still reads as one word.
- Affix letters are a solid fill with no edge; a border appears only on the
  framed unmarked roots (3ms, 2ms), where it is the indicator.
- Every letter coloring, solid affix or framed root, is a closed box filling
  the word box's inside height, reaching through the text's padding and the
  box's padding to the inside edge of its border. An equal negative margin keeps
  every word box exactly the same size. Sounds and Letters use the same rule.
- Hebrew text is lifted 1.25px inside its box (padding moves from top to
  bottom; the box size is unchanged). The glyphs sat low: the lamed, the tallest
  mark, left 6.5px above while the lowest pointing left 4px below in box style.
  Centred, the closed boxes clear the pointing in box style; without boxes there
  is only about 1px each side, so a frame can touch the deepest marks.
- The root comes from the word's lexical form (STEP Bible) and is
  matched right to left: בָּרָא → ברא, הִגְדִּיל → גדל. Weak roots show only the letters
  they keep (בָּא, לֵךְ, תֵּן, הַט), and stem letters are skipped (Hifil ה, Nifal נ,
  Hitpael הת). With no lexical form, the last two stem letters carrying full vowels are
  outlined instead (קָ and טַ in קָטַל; a vocal shewa only when needed, as in שְׁמַע).
- A bare ־ָה on a noun or adverb tagged 3fs is the directional ending
  (הַמִּדְבָּרָה) and is not highlighted.

Transliteration uses the same analysis on the Hebrew it was made from
(`passageTransliterationSource`: OHB, else WLC) and maps letters to characters
via `transliterateHebrewWithSources`, whose text output is identical to
`transliterateHebrew`.
