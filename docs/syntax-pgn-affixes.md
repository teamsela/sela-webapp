# PGN Affixes (Hebrew)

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
on the PGN tool's light yellow box. 3cp is one step darker than 3mp on the pink
row, so it sits well on the PGN tool's 3mp box; smart color can still recolor it.

| Code | Fill | Was (word box) |
| --- | --- | --- |
| 3ms | #64B5F6 | #BBDEFB |
| 3mp | #F06292 | #F8BBD0 |
| 2ms | #303F9F | #3F51B5 |
| 2mp | #C2185B | #E91E63 |
| 1cs | #FFEB3B | #FFF9C4 |
| 1cp | #FFDB08 | #FFE678 |
| 2fs | #7B1FA2 | #9C27B0 |
| 2fp | #455A64 | #607D8B |
| 3fs | #BA68C8 | #E1BEE7 |
| 3fp | #90A4AE | #CFD8DC |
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
  the bare root is the form, so the root gets one continuous dashed outline and light
  tint in the chip color, from its first letter to its last (letters inside, like the
  Hifil yod in הִ[סְגִּיר], are included). Solid color stays reserved for the exact
  affix letters; dashed means "no ending". The dash is 1.5px and its color
  adapts to the word box behind it, so it reads in tandem with the English PGN
  fills: dark chips (2ms) take mid grey (#9CA3AF) on light boxes and light grey
  (#D1D5DB) on dark ones; light chips keep their own color unless it would melt
  into the box (contrast under 2:1, e.g. a 3ms dash on the English 3ms fill),
  when a deeper shade of it is used (lighter on dark boxes).
- Letter coloring fills the word box's full height, reaching through the text's
  padding and the box's padding and border, so a colored column has no top or
  bottom edge across a vowel or accent (the box clips what lies under its
  border). In box styles the dashed outline of unmarked forms stops at the box's
  inside edge so all four sides show. Without boxes there is no room above or
  below the pointing, so the unmarked tint runs full height and is dashed on its
  left and right sides only. An equal negative margin keeps every word box
  exactly the same size. Sounds and Letters use the same rule.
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
