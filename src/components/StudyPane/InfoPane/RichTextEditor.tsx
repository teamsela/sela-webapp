"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Editor, EditorContent, useEditor } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import { Highlight } from "@tiptap/extension-highlight";
import {
  FaBold,
  FaItalic,
  FaStrikethrough,
  FaListUl,
  FaListOl,
  FaHighlighter,
  FaPalette,
  FaFont,
} from "react-icons/fa";

import { SwatchesPicker } from "react-color";

import { CLEAR_SWATCH, FALLBACK_SWATCH_GROUPS } from "@/lib/colors";
import { FONT_SIZE_OPTIONS, RichDoc, toRichDoc } from "@/lib/richText";

// ---------------------------------------------------------------------------
// Custom font-size extension: registers a `fontSize` attribute on the built-in
// `textStyle` mark so it renders as an inline `font-size` style and parses back.
// Values are constrained by the toolbar (and re-validated server-side).
// ---------------------------------------------------------------------------
const FontSize = Extension.create<{ types: string[] }>({
  name: "fontSize",
  addOptions() {
    return { types: ["textStyle"] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element: HTMLElement) => element.style.fontSize || null,
            renderHTML: (attributes: Record<string, any>) =>
              attributes.fontSize ? { style: `font-size: ${attributes.fontSize}` } : {},
          },
        },
      },
    ];
  },
});

const buildExtensions = () => [
  // Keep the schema minimal: only the marks/nodes the prototype supports, so
  // markdown-shortcut paste can't smuggle in headings/code blocks/etc.
  StarterKit.configure({
    heading: false,
    blockquote: false,
    codeBlock: false,
    horizontalRule: false,
  }),
  TextStyle,
  Color,
  Highlight.configure({ multicolor: true }),
  FontSize,
];

type ToolbarButtonProps = {
  onClick: () => void;
  active?: boolean;
  title: string;
  children: React.ReactNode;
};

const ToolbarButton = ({ onClick, active, title, children }: ToolbarButtonProps) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    aria-pressed={active}
    // Use onMouseDown + preventDefault so the editor keeps its selection.
    onMouseDown={(e) => {
      e.preventDefault();
      onClick();
    }}
    className={`flex h-8 w-8 items-center justify-center rounded text-sm transition hover:bg-gray-2 dark:hover:bg-meta-4 ${
      active ? "bg-primary text-white hover:bg-primary" : "text-black dark:text-white"
    }`}
  >
    {children}
  </button>
);

type ColorMenuProps = {
  icon: React.ReactNode;
  title: string;
  /** The selected text's current colour, ticked in the palette (none = no tick). */
  current?: string | null;
  onSelect: (hex: string) => void;
  onClear: () => void;
};

// A colour that is not a swatch, so nothing is ticked when the text has no colour
// (same as the toolbar picker).
const NO_TICK_PICKER_COLOR = "#FFFFFE";

// Text colour / highlight dropdown: the same palette as the toolbar colour tools,
// including its "No color" box.
const ColorMenu = ({ icon, title, current, onSelect, onClear }: ColorMenuProps) => {
  const [open, setOpen] = useState(false);
  const [shift, setShift] = useState({ x: 0, flipUp: false });
  const menuRef = useRef<HTMLDivElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    // Capture phase so outside-click detection works even when a parent
    // wrapper calls stopPropagation() (e.g. a note area inside the passage).
    document.addEventListener("mousedown", onDocMouseDown, true);
    return () => document.removeEventListener("mousedown", onDocMouseDown, true);
  }, [open]);

  // Keep the (wide) palette inside the window, and give the "no color" swatch
  // its icon and a readable tooltip, as in the toolbar.
  useLayoutEffect(() => {
    if (!open) {
      setShift({ x: 0, flipUp: false });
      return;
    }
    const el = pickerRef.current;
    if (!el) return;
    el.querySelectorAll<HTMLElement>(`[title="${CLEAR_SWATCH}"]`).forEach((swatch) => {
      swatch.dataset.noColor = "true";
      swatch.title = "No color";
    });
    const rect = el.getBoundingClientRect();
    const margin = 8;
    setShift({
      x: Math.min(0, window.innerWidth - margin - rect.right),
      flipUp: rect.bottom > window.innerHeight - margin,
    });
  }, [open]);

  return (
    <div ref={menuRef} className="relative">
      <ToolbarButton onClick={() => setOpen((v) => !v)} active={open} title={title}>
        {icon}
      </ToolbarButton>
      {open && (
        <div
          ref={pickerRef}
          className={`selaSwatches absolute left-0 z-50 ${shift.flipUp ? "bottom-9" : "top-9"}`}
          style={{ transform: `translateX(${shift.x}px)` }}
          // Keep the editor's text selection while choosing a colour.
          onMouseDown={(e) => e.preventDefault()}
        >
          <SwatchesPicker
            width={580}
            height={210}
            colors={FALLBACK_SWATCH_GROUPS}
            color={current ?? NO_TICK_PICKER_COLOR}
            onChange={(color) => {
              if (color.hex === CLEAR_SWATCH) onClear();
              else onSelect(color.hex.toUpperCase());
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
};

const Divider = () => <span className="mx-1 h-5 w-px bg-stroke dark:bg-strokedark" />;

// The formatting controls, shared by the floating menu.
const FormatControls = ({ editor }: { editor: Editor }) => (
  <div className="flex flex-wrap items-center gap-1">
    <ToolbarButton
      onClick={() => editor.chain().focus().toggleBold().run()}
      active={editor.isActive("bold")}
      title="Bold"
    >
      <FaBold />
    </ToolbarButton>
    <ToolbarButton
      onClick={() => editor.chain().focus().toggleItalic().run()}
      active={editor.isActive("italic")}
      title="Italic"
    >
      <FaItalic />
    </ToolbarButton>
    <ToolbarButton
      onClick={() => editor.chain().focus().toggleStrike().run()}
      active={editor.isActive("strike")}
      title="Strikethrough"
    >
      <FaStrikethrough />
    </ToolbarButton>

    <Divider />

    <ToolbarButton
      onClick={() => editor.chain().focus().toggleBulletList().run()}
      active={editor.isActive("bulletList")}
      title="Bullet list"
    >
      <FaListUl />
    </ToolbarButton>
    <ToolbarButton
      onClick={() => editor.chain().focus().toggleOrderedList().run()}
      active={editor.isActive("orderedList")}
      title="Numbered list"
    >
      <FaListOl />
    </ToolbarButton>

    <Divider />

    <ColorMenu
      icon={<FaPalette />}
      title="Text color"
      current={editor.getAttributes("textStyle").color}
      onSelect={(hex) => editor.chain().focus().setColor(hex).run()}
      onClear={() => editor.chain().focus().unsetColor().run()}
    />
    <ColorMenu
      icon={<FaHighlighter />}
      title="Highlight"
      current={editor.getAttributes("highlight").color}
      onSelect={(hex) => editor.chain().focus().setHighlight({ color: hex }).run()}
      onClear={() => editor.chain().focus().unsetHighlight().run()}
    />

    <Divider />

    <select
      title="Font size"
      aria-label="Font size"
      value={editor.getAttributes("textStyle").fontSize ?? "1rem"}
      onChange={(e) => editor.chain().focus().setMark("textStyle", { fontSize: e.target.value }).run()}
      className="h-8 rounded border border-stroke bg-transparent px-1 text-sm text-black dark:border-strokedark dark:text-white"
    >
      {FONT_SIZE_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </div>
);

// Floating formatting menu. Opened by the corner icon or by right-clicking inside
// the editor; closes on outside click / Escape / scroll.
//
// It is rendered in a portal on document.body so an ancestor CSS transform does
// NOT reposition it: the zoomable passage sets `transform: scale()` on its
// container, and a position:fixed element inside a transformed ancestor is placed
// relative to that ancestor rather than the viewport — which is what made the
// menu appear in the wrong place for editors inside the passage. It then self-measures and
// nudges back inside the window so it is never clipped by an edge.
const FloatingFormatMenu = ({
  editor,
  anchor,
  onClose,
}: {
  editor: Editor;
  anchor: { x: number; y: number };
  onClose: () => void;
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: anchor.x, top: anchor.y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const margin = 8;
    // Prefer the anchor (cursor), but keep the whole menu on-screen.
    const left = Math.max(margin, Math.min(anchor.x, window.innerWidth - width - margin));
    const top = Math.max(margin, Math.min(anchor.y, window.innerHeight - height - margin));
    setPos({ left, top });
  }, [anchor.x, anchor.y]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    // Use capture phase so this fires before any stopPropagation() in
    // child wrappers (e.g. onMouseDown handlers that stop propagation).
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={ref}
      role="menu"
      className="fixed z-[1000] rounded-md border border-stroke bg-white p-2 shadow-lg dark:border-strokedark dark:bg-boxdark"
      // Shrink-wrap to the controls (no dead space), but never exceed the viewport.
      style={{ left: pos.left, top: pos.top, width: "max-content", maxWidth: "calc(100vw - 16px)" }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <FormatControls editor={editor} />
    </div>,
    document.body,
  );
};

export type RichTextEditorProps = {
  value: RichDoc | string | undefined;
  onChange: (doc: RichDoc) => void;
  editable?: boolean;
  placeholder?: string;
  dir?: "ltr" | "rtl" | "auto";
  className?: string;
  // When true, the editor stretches to fill its parent's height and scrolls
  // internally (used where the note box should span the whole container).
  fill?: boolean;
  // When false, the right-click formatting menu is disabled.
  allowContextMenu?: boolean;
  // When true, focus the editor as soon as it mounts (used for expand-to-edit).
  autoFocus?: boolean;
};

const RichTextEditor = ({
  value,
  onChange,
  editable = true,
  placeholder = "Your notes here...",
  dir = "ltr",
  className = "",
  fill = false,
  allowContextMenu = true,
  autoFocus = false,
}: RichTextEditorProps) => {
  // JSON of the doc currently reflected in the editor. It is the single source
  // of truth for "did the content actually change?" and guards against two
  // feedback hazards:
  //   1. Tiptap (with immediatelyRender:false) emits an onUpdate for its INITIAL
  //      content on mount. Without this guard that empty/initial doc is sent to
  //      onChange and can wipe freshly-hydrated parent state.
  //   2. Programmatic setContent() during re-hydration must not echo back to the
  //      parent, and the parent's own edits must not be re-applied to the editor.
  const appliedRef = useRef<string>(JSON.stringify(toRichDoc(value)));

  const editor = useEditor({
    extensions: buildExtensions(),
    content: toRichDoc(value),
    editable,
    autofocus: autoFocus ? "end" : false,
    // Avoid SSR/hydration mismatch in Next.js (editor is a client-only widget).
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: `tiptap-prose w-full px-5 py-3 outline-none ${fill ? "min-h-full" : "min-h-[8rem]"}`,
        dir,
      },
    },
    onUpdate: ({ editor: e }) => {
      const json = e.getJSON();
      const str = JSON.stringify(json);
      // Only a genuine, user-driven divergence from the applied doc is a change.
      if (str === appliedRef.current) return;
      appliedRef.current = str;
      onChange(json as RichDoc);
    },
  });

  // Raw anchor (viewport coords) for the formatting menu; the menu clamps itself
  // to stay on-screen. getBoundingClientRect / clientX already account for any
  // ancestor transform, so these are true viewport coordinates.
  const [menuAnchor, setMenuAnchor] = useState<{ x: number; y: number } | null>(null);
  const cornerRef = useRef<HTMLButtonElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollbarWidth, setScrollbarWidth] = useState(0);
  const closeMenu = useCallback(() => setMenuAnchor(null), []);

  const openAtEvent = (e: React.MouseEvent) => {
    if (!editable) return;
    e.preventDefault();
    setMenuAnchor({ x: e.clientX, y: e.clientY });
  };

  const toggleFromCorner = () => {
    if (menuAnchor) {
      setMenuAnchor(null);
      return;
    }
    const rect = cornerRef.current?.getBoundingClientRect();
    if (rect) setMenuAnchor({ x: rect.left, y: rect.top });
    else setMenuAnchor({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  };

  // Keep the corner button clear of a native scrollbar. Windows/Linux render a
  // persistent ~15-17px bar that would sit under the button; macOS overlay
  // scrollbars measure 0, so the button stays flush. offsetWidth - clientWidth
  // is the real rendered width; the ResizeObserver re-measures whenever the bar
  // appears/disappears (content grows past the box) or the editor is resized.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => setScrollbarWidth(el.offsetWidth - el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [editor]);

  // Keep editability in sync if the surrounding view toggles view/edit mode.
  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  // Re-hydrate when the source doc is swapped externally (e.g. switching study),
  // but never while the user is actively editing this instance.
  useEffect(() => {
    if (!editor) return;
    const incoming = JSON.stringify(toRichDoc(value));
    if (incoming === appliedRef.current) return;
    if (editor.isFocused) return;
    appliedRef.current = incoming;
    editor.commands.setContent(toRichDoc(value), false);
  }, [editor, value]);

  if (!editor) return null;

  return (
    <div
      className={`relative rounded-lg bg-transparent focus-within:border-primary dark:border-form-strokedark ${
        fill ? "flex h-full flex-col" : ""
      } ${className}`}
    >
      <div
        ref={scrollRef}
        // pb-10 reserves a row of space at the bottom so the last line of text
        // never scrolls under the corner formatting button (bottom-2 + h-7).
        className={`relative ${fill ? "min-h-0 flex-1 overflow-y-auto" : ""} ${
          editable ? "pb-10" : ""
        }`}
        onContextMenu={allowContextMenu ? openAtEvent : undefined}
        // The text itself may be a line or two tall inside a larger panel (a
        // strophe's note fills the strophe): a click or tap on the empty space
        // puts the cursor at the end, so the whole panel is the place to type.
        onClick={(e) => {
          if (!editable || editor.isFocused) return;
          if ((e.target as HTMLElement).closest(".ProseMirror")) return;
          editor.chain().focus("end").run();
        }}
      >
        {editable && editor.isEmpty && (
          <span className="pointer-events-none absolute left-5 top-3 text-black/40 dark:text-white/40">
            {placeholder}
          </span>
        )}
        <EditorContent editor={editor} />
      </div>

      {editable && (
        <button
          ref={cornerRef}
          type="button"
          title="Formatting options (or right-click)"
          aria-label="Formatting options"
          onMouseDown={(e) => {
            // Keep editor selection and don't trigger passage drag-select.
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={toggleFromCorner}
          style={{ right: scrollbarWidth + 12 }}
          className="absolute bottom-2 z-20 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-stroke bg-white/80 text-black/60 opacity-60 shadow-sm backdrop-blur transition hover:opacity-100 dark:border-strokedark dark:bg-boxdark/80 dark:text-white/70"
        >
          <FaFont size={12} />
        </button>
      )}

      {editable && menuAnchor && (
        <FloatingFormatMenu editor={editor} anchor={menuAnchor} onClose={closeMenu} />
      )}
    </div>
  );
};

export default RichTextEditor;
