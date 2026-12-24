/** Text (or an attribute value) for HTML, SVG or XML: the five characters that would break it, escaped. */
export const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
