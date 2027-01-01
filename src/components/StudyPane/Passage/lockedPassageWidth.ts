/**
 * How much of the screen the passage can't do without, in pixels: poetry is as wide as
 * its longest line, once the white space the user gave it is gone. Undefined for prose,
 * which fits whatever room there is.
 */
export const lockedPassageWidth = () => {
  const passage = document.getElementById("selaPassage");
  const content = passage?.firstElementChild;
  if (!passage || !content) return undefined;
  const added = ["--stanza-min", "--row-min"].map((name) => [name, passage.style.getPropertyValue(name)]);
  added.forEach(([name]) => passage.style.setProperty(name, "0px"));
  const width = content.getBoundingClientRect().width;
  added.forEach(([name, value]) => passage.style.setProperty(name, value));
  const fillsScreen = width >= passage.getBoundingClientRect().width - 1 && content.classList.contains("w-full");
  return fillsScreen ? undefined : width;
};
