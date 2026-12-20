import { crc32 } from "./zip";
import { HEBREW_FONTS, type HebrewFont } from "./slides";

/*
  The figure's files in the browser: the Hebrew font carried inside the SVG
  (so it looks the same wherever it is opened as a picture), and a PNG at
  print resolution, marked with its resolution so Word and the publisher's
  tools size it right.
*/

const fontCache = new Map<HebrewFont, Promise<string>>();

/** An @font-face carrying Sela's copy of the Hebrew font in the file itself. */
export const embeddedFontFace = (f: HebrewFont, origin: string): Promise<string> => {
  if (!fontCache.has(f)) {
    const h = HEBREW_FONTS[f];
    fontCache.set(
      f,
      fetch(origin + h.file)
        .then((r) => r.blob())
        .then(
          (blob) =>
            new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(`@font-face{font-family:'Sela ${h.name}';src:url(${reader.result as string}) format('${h.format}');}`);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            })
        )
        // A failed fetch isn't kept: the next try fetches again.
        .catch((e) => {
          fontCache.delete(f);
          throw e;
        })
    );
  }
  return fontCache.get(f)!;
};

/** Adds a pHYs chunk (pixels per metre) after the PNG's header, so it opens at the right size. */
export const withDpi = (png: Uint8Array, dpi: number): Uint8Array => {
  const ppm = Math.round(dpi / 0.0254);
  const body = new Uint8Array(13);
  body.set([0x70, 0x48, 0x59, 0x73]); // "pHYs"
  const dv = new DataView(body.buffer);
  dv.setUint32(4, ppm);
  dv.setUint32(8, ppm);
  body[12] = 1; // metres
  const chunk = new Uint8Array(4 + 13 + 4);
  const cv = new DataView(chunk.buffer);
  cv.setUint32(0, 9);
  chunk.set(body, 4);
  cv.setUint32(17, crc32(body) >>> 0);
  // Signature (8) + IHDR (25), then the new chunk.
  const out = new Uint8Array(png.length + chunk.length);
  out.set(png.subarray(0, 33));
  out.set(chunk, 33);
  out.set(png.subarray(33), 33 + chunk.length);
  return out;
};

/** The SVG with its width and height in pixels (its viewBox keeps the drawing the same). */
export const atPixelSize = (svg: string, w: number, h: number) =>
  svg.replace(/^<svg([^>]*?) width="[^"]*" height="[^"]*"/, `<svg$1 width="${w}" height="${h}"`);

/** The largest picture to copy (Google Docs takes images up to 25 megapixels). */
export const COPY_MAX_PIXELS = 24e6;
/** The resolution to copy a figure at: 600 dpi, or less for a large figure. */
export const copyDpi = (widthPt: number, heightPt: number) =>
  Math.min(600, Math.floor(Math.sqrt(COPY_MAX_PIXELS / ((widthPt / 72) * (heightPt / 72)))));

/** The SVG drawn as a PNG at `dpi` (its size in points sets the size in pixels). */
export const svgToPng = async (svg: string, widthPt: number, heightPt: number, dpi: number): Promise<Blob> => {
  const scale = dpi / 72;
  const w = Math.round(widthPt * scale), h = Math.round(heightPt * scale);
  // The picture at its full size in pixels: Safari draws an SVG at its own size and then scales
  // the pixels (blurring them), so the SVG is given the size it is drawn at.
  const sized = atPixelSize(svg, w, h);
  const url = URL.createObjectURL(new Blob([sized], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "sync";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("The figure couldn't be drawn"));
      img.src = url;
    });
    // Give the font inside the picture a moment to be used.
    await new Promise((r) => setTimeout(r, 50));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No PNG"))), "image/png"));
    return new Blob([withDpi(new Uint8Array(await blob.arrayBuffer()), dpi) as BlobPart], { type: "image/png" });
  } finally {
    URL.revokeObjectURL(url);
  }
};
