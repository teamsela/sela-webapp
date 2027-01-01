/*
  The letters on the language buttons, matched in height. In the app's fonts a
  capital A is taller than an alef of the same size (0.72em against 0.56em), so
  the English letter is set smaller. The Hebrew is always the app's own SBL
  font, whatever the reader's Hebrew font setting, so that they match everywhere.
  On its own, the A is nudged down to sit on the same line as the other two.
*/
const LanguageLetters = ({ letters }: { letters: string }) => (
  <span dir="ltr" className={`flex items-baseline gap-[0.05em] font-medium leading-none ${letters === "A" ? "translate-y-[0.05em]" : ""}`}>
    {Array.from(letters, (letter) =>
      letter === "A" ? (
        <span key={letter} className="text-[0.77em]">{letter}</span>
      ) : (
        <span key={letter} style={{ fontFamily: "'Sela SBL Hebrew', sans-serif" }}>{letter}</span>
      )
    )}
  </span>
);

export default LanguageLetters;
