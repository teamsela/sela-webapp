import { describe, expect, it } from "vitest";

import { historyShortcut, isTextEntry } from "@/lib/historyShortcuts";

const press = (key: string, mods: Partial<Record<"metaKey" | "ctrlKey" | "shiftKey" | "altKey", boolean>> = {}, target: EventTarget | null = document.body) =>
  historyShortcut({ key, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...mods, target });

describe("historyShortcut", () => {
  it("undoes with Cmd+Z and Ctrl+Z", () => {
    expect(press("z", { metaKey: true })).toBe("undo");
    expect(press("z", { ctrlKey: true })).toBe("undo");
  });

  it("redoes with Cmd+Shift+Z, Ctrl+Shift+Z and Ctrl+Y", () => {
    expect(press("Z", { metaKey: true, shiftKey: true })).toBe("redo");
    expect(press("Z", { ctrlKey: true, shiftKey: true })).toBe("redo");
    expect(press("y", { ctrlKey: true })).toBe("redo");
  });

  it("ignores other keys and plain or Alt presses", () => {
    expect(press("z")).toBeNull();
    expect(press("z", { metaKey: true, altKey: true })).toBeNull();
    expect(press("y", { metaKey: true })).toBeNull();
    expect(press("a", { metaKey: true })).toBeNull();
  });

  it("leaves the keys to text boxes, notes and titles", () => {
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    const editor = document.createElement("div");
    editor.setAttribute("contenteditable", "true");
    const inside = document.createElement("p");
    editor.appendChild(inside);
    document.body.append(input, textarea, editor);
    [input, textarea, inside].forEach((target) => expect(press("z", { metaKey: true }, target)).toBeNull());
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    expect(isTextEntry(checkbox)).toBe(false);
    expect(press("z", { metaKey: true }, checkbox)).toBe("undo");
  });
});
