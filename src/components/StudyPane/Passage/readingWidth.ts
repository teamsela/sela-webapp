// With wrapped text the passage stops at a comfortable reading width and sits in
// the middle of a wide screen: long lines make it hard to find the next one.
export const READING_WIDTH = 800;
/**
 * Both languages side by side share the same width, so the stanzas don't change
 * size with the language. The passage has 8px of padding on each side in parallel.
 */
export const PARALLEL_READING_WIDTH = READING_WIDTH + 16;
