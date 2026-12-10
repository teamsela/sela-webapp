import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import TourOverlay from "./TourOverlay";

describe("TourOverlay", () => {
  it("never covers the page when its target can't be found", () => {
    const clicked = vi.fn();
    render(
      <>
        <main data-tour="passage-area"><button onClick={clicked}>Yahweh</button></main>
        <TourOverlay target='[data-word-id="404"]' allow='[data-tour="passage-area"]' title="Find a word" body="Double-click it." onClose={() => {}} actions={null} />
      </>
    );
    fireEvent.click(screen.getByText("Yahweh"));
    expect(clicked).toHaveBeenCalled();
    expect(document.querySelector(".bg-black\\/60")).toBeNull();
  });

  it("shows a lead in a green box under the title, before the body", () => {
    render(<TourOverlay title="What are word boxes?" lead="One word box equals one Hebrew word." body="These word boxes…" onClose={() => {}} actions={null} />);
    const lead = screen.getByText("One word box equals one Hebrew word.");
    const body = screen.getByText("These word boxes…");
    expect(lead.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows a callout in a green box under the text, until the step is done", () => {
    const { rerender } = render(<TourOverlay title="Tabs" body="Here they are." callout="Take a look, then click Next." onClose={() => {}} actions={null} />);
    const box = screen.getByText("Take a look, then click Next.").closest("[role=status]") as HTMLElement;
    expect(box.style.background).toBeTruthy();
    expect(screen.getByText("Here they are.")).toBeTruthy();
    rerender(<TourOverlay title="Tabs" body="Here they are." done doneText="Done." onClose={() => {}} actions={null} />);
    expect(screen.queryByText("Take a look, then click Next.")).toBeNull();
  });

  it("puts the green box below the checklist, and keeps the text once done", () => {
    const checklist = [{ label: "Color a word", done: true }];
    const { rerender } = render(<TourOverlay title="T" body="Why it matters." checklist={checklist} callout="Look at this." onClose={() => {}} actions={null} />);
    const order = (a: string, b: string) =>
      screen.getByText(a, { exact: false }).compareDocumentPosition(screen.getByText(b, { exact: false })) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(order("Color a word", "Look at this.")).toBeTruthy();
    rerender(<TourOverlay title="T" body="Why it matters." checklist={checklist} done doneText="All colored." onClose={() => {}} actions={null} />);
    expect(screen.getByText("Why it matters.")).toBeTruthy();
    expect(order("Why it matters.", "Color a word")).toBeTruthy();
    expect(order("Color a word", "All colored.")).toBeTruthy();
  });

  it("lets the user click the target of an action step, and nothing else", () => {
    const target = vi.fn();
    const other = vi.fn();
    render(
      <>
        <button data-tour="boxes" onClick={target}>Boxes</button>
        <button onClick={other}>Bold</button>
        <TourOverlay target='[data-tour="boxes"]' title="Box button" body="Click it." onClose={() => {}} actions={null} />
      </>
    );
    fireEvent.click(screen.getByText("Boxes"));
    fireEvent.click(screen.getByText("Bold"));
    expect(target).toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
  });

  it("makes what to click glow after a click the step blocks (missGlow)", async () => {
    render(
      <>
        <div data-tour="layer-card" data-layer-id="0">Default</div>
        <div data-tour="layer-card" data-layer-id="1">Observations</div>
        <TourOverlay
          target='[data-tour="layer-card"][data-layer-id="0"]'
          missGlow='[data-tour="layer-card"][data-layer-id="0"]'
          title="Layers"
          body="Switch back."
          onClose={() => {}}
          actions={null}
        />
      </>
    );
    expect(document.querySelector(".tour-miss-glow")).toBeNull();
    fireEvent.pointerDown(screen.getByText("Observations"));
    await waitFor(() => expect(document.querySelectorAll(".tour-miss-glow")).toHaveLength(1));
  });

  it("only points at the target of a read-only card", () => {
    const target = vi.fn();
    render(
      <>
        <button data-tour="fill-color" onClick={target}>Fill</button>
        <TourOverlay target='[data-tour="fill-color"]' interactive={false} title="Colors" body="Look." onClose={() => {}} actions={null} />
      </>
    );
    fireEvent.click(screen.getByText("Fill"));
    expect(target).not.toHaveBeenCalled();
  });

  it("never makes a lit result clickable", () => {
    const result = vi.fn();
    render(
      <>
        <button data-tour="tab-motif">Motif</button>
        <aside data-tour="info-pane"><button onClick={result}>chip</button></aside>
        <TourOverlay target='[data-tour="tab-motif"]' highlight='[data-tour="info-pane"]' tone="result" done title="Motif" body="Done." onClose={() => {}} actions={null} />
      </>
    );
    fireEvent.click(screen.getByText("chip"));
    expect(result).not.toHaveBeenCalled();
  });

  it("dims the whole page for a card with no target", () => {
    render(<TourOverlay title="Welcome" body="Hello" onClose={() => {}} actions={null} />);
    expect(document.querySelector(".bg-black\\/60")).not.toBeNull();
  });

  it("keeps the bubble left of an open side panel", () => {
    const rect = (left: number, top: number, width: number, height: number) =>
      ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }) as DOMRect;
    render(
      <>
        <aside data-tour="info-pane">panel</aside>
        <button data-tour="tab-motif">Motif</button>
        <TourOverlay target='[data-tour="tab-motif"]' title="Motif" body="Open it." onClose={() => {}} actions={null} />
      </>
    );
    Object.defineProperty(window, "innerWidth", { value: 1400, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 860, configurable: true });
    (document.querySelector('[data-tour="info-pane"]') as HTMLElement).getBoundingClientRect = () => rect(1040, 170, 360, 630);
    // The target sits above the panel, near the right edge.
    (document.querySelector('[data-tour="tab-motif"]') as HTMLElement).getBoundingClientRect = () => rect(1100, 20, 80, 36);
    return new Promise<void>((done) => setTimeout(() => {
      const bubble = screen.getByRole("dialog");
      const left = parseFloat(bubble.style.left);
      expect(left + 340).toBeLessThanOrEqual(1040 - 16);
      done();
    }, 600));
  });
});

describe("tourMeasure", () => {
  const rect = (left: number, top: number, width: number, height: number) =>
    ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

  it("fits a fit: part to what is drawn inside it (the swatches, not the card)", async () => {
    const { measure } = await import("./tourMeasure");
    const card = document.createElement("div");
    card.setAttribute("data-tour", "palette");
    card.innerHTML = '<div><span class="a"></span><span class="b"></span></div><div class="clear"></div>';
    document.body.appendChild(card);
    card.getBoundingClientRect = () => rect(100, 100, 580, 210);
    (card.querySelector(".a") as HTMLElement).getBoundingClientRect = () => rect(116, 116, 24, 24);
    (card.querySelector(".b") as HTMLElement).getBoundingClientRect = () => rect(600, 116, 24, 168);
    (card.querySelector(".clear") as HTMLElement).getBoundingClientRect = () => rect(100, 300, 580, 0);
    expect(measure('fit:[data-tour="palette"]').rect).toEqual({ top: 116, left: 116, width: 508, height: 168 });
    expect(measure('[data-tour="palette"]').rect).toEqual({ top: 100, left: 100, width: 580, height: 210 });
    card.remove();
  });
});
