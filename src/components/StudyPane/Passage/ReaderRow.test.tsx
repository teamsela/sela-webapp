import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { ReaderRow, RowLockContext, createRowLock } from "./ReaderRow";

let resize: (heights: Map<Element, number>) => void;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: ResizeObserverCallback) {
      resize = (heights) => callback(
        Array.from(heights, ([target, blockSize]) => ({ target, borderBoxSize: [{ blockSize }] })) as never,
        this as never,
      );
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});
afterEach(() => vi.unstubAllGlobals());

it("gives each verse the height of its taller side, and lets it shrink again", () => {
  const rowLock = createRowLock();
  const Columns = ({ english }: { english: boolean }) => (
    <RowLockContext.Provider value={rowLock}>
      {[1, 9].map((key) => <ReaderRow key={key} rowKey={key}>heb</ReaderRow>)}
      {english && [1, 9].map((key) => <ReaderRow key={key} rowKey={key}>eng</ReaderRow>)}
    </RowLockContext.Provider>
  );
  const { container, rerender } = render(<Columns english />);
  const rows = Array.from(container.querySelectorAll<HTMLElement>("[data-reader-row]"));
  const heights = () => rows.map((row) => row.style.minHeight);
  const inner = rows.map((row) => row.firstElementChild!);

  resize(new Map([[inner[0], 28], [inner[1], 56], [inner[2], 83.5], [inner[3], 28]]));
  expect(heights()).toEqual(["84px", "56px", "84px", "56px"]);

  resize(new Map([[inner[2], 28]]));
  expect(heights()).toEqual(["28px", "56px", "28px", "56px"]);

  // One language alone needs no lock.
  rerender(<Columns english={false} />);
  expect(heights().slice(0, 2)).toEqual(["", ""]);
});
