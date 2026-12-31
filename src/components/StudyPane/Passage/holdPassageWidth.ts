/**
 * Keeps the passage at the width it has now, whatever room there is, until the
 * function it returns is called: its text then wraps once instead of all along.
 */
export const holdPassageWidth = () => {
  const passage = document.getElementById("selaPassage");
  const scroller = passage?.closest("main");
  if (!passage || !scroller) return undefined;
  const width = `${passage.offsetWidth}px`;
  passage.style.minWidth = width;
  passage.style.maxWidth = width;
  scroller.style.overflowX = "hidden"; // no scroll bar for the part under the panel
  return () => {
    passage.style.minWidth = "";
    passage.style.maxWidth = "";
    scroller.style.overflowX = "";
  };
};
