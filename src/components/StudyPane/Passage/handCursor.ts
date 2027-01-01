/*
  The open and closed hand for dragging in the passage. Each computer draws its own
  "grab" and "grabbing" hands, some of them hard to see or unlike each other, so these
  are ours: always solid white with a dark outline.
*/
const cursor = (body: string, fingers: string, fallback: string) => {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="-1 -1 26 26" stroke="#1C2434" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
    `<path fill="#FFFFFF" d="${body}"/><path fill="none" d="${fingers}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 13 13, ${fallback}`;
};

export const OPEN_HAND = cursor(
  "M6 14V6a2 2 0 0 1 4 0V4a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0V8a2 2 0 0 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L6 14z",
  "M10 5.5v5M14 5.5v5M18 7.5v3.5",
  "grab"
);

export const CLOSED_HAND = cursor(
  "M6 14a2 2 0 0 0-4 0a8 8 0 0 0 8 8h4a8 8 0 0 0 8-8v-3a2 2 0 0 0-4 0V9a2 2 0 0 0-4 0V8a2 2 0 0 0-4 0V9a2 2 0 0 0-4 0z",
  "M10 8.5v2M14 8.5v2M18 10.5v1.5",
  "grabbing"
);
