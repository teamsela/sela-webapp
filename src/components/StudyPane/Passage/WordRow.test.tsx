import { describe, expect, it } from "vitest";
import { SELECTION_BUMP as B, selectionShifts } from "./WordRow";

const word = (top: number, end: number, selected = false) => ({ top, end, selected });

describe("selectionShifts", () => {
  it("moves a selected word clear of the one before it, and the rest of the row clear of it", () => {
    expect(selectionShifts([word(0, 50), word(0, 100, true), word(0, 150)], 400)).toEqual([0, B, 2 * B]);
  });

  it("keeps two selected neighbors apart", () => {
    expect(selectionShifts([word(0, 50, true), word(0, 100, true)], 400)).toEqual([B, 3 * B]);
  });

  it("leaves other rows alone", () => {
    expect(selectionShifts([word(0, 50, true), word(30, 50)], 400)).toEqual([B, 0]);
  });

  it("never moves a word out of the strophe or under its buttons", () => {
    const full = Array.from({ length: 10 }, (_, i) => word(0, (i + 1) * 40, true));
    expect(selectionShifts(full, 400)).toEqual(full.map(() => 0));
    expect(selectionShifts([word(0, 344, true)], 400)).toEqual([B]);
    expect(selectionShifts([word(0, 344, true)], 400, 56)).toEqual([1.5]);
  });
});
