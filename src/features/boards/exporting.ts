"use client";

import type { SvgResult } from "@/engine";

export const download = (blob: Blob, name: string) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
};

const dataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Inlines the web fonts in use, since an SVG drawn to an image cannot load them itself. */
export async function embedFonts(svg: string): Promise<string> {
  const sheets = [...document.querySelectorAll<HTMLLinkElement>('link[href*="fonts.googleapis.com"]')];
  const used = sheets.filter((link) => {
    const family = new URL(link.href).searchParams.get("family")?.split(":")[0];
    return family && svg.includes(family);
  });
  let css = "";
  for (const link of used) {
    try {
      let sheet = await (await fetch(link.href)).text();
      for (const [, url] of sheet.matchAll(/url\((https:[^)]+)\)/g)) {
        sheet = sheet.replace(url, await dataUrl(await (await fetch(url)).blob()));
      }
      css += sheet;
    } catch {
      // Offline: the text falls back to a system font.
    }
  }
  return css ? svg.replace(/(<svg[^>]*>)/, `$1<style><![CDATA[${css}]]></style>`) : svg;
}

async function rasterize(picture: SvgResult, scale: number, type: "image/png" | "image/jpeg") {
  const factor = Math.min(scale, 8000 / Math.max(picture.width, picture.height));
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await embedFonts(picture.svg))}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * factor));
  canvas.height = Math.max(1, Math.round(picture.height * factor));
  const context = canvas.getContext("2d")!;
  // JPEG and PDF have no transparency.
  if (type === "image/jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Image too large to export"))), type, 0.95),
  );
  return { blob, width: canvas.width, height: canvas.height };
}

interface PdfPage {
  jpeg: Uint8Array<ArrayBuffer>;
  pixels: { width: number; height: number };
  width: number;
  height: number;
}

/** A PDF with one image per page; 1 px of the board is 0.75 pt. */
function toPdf(pages: PdfPage[]): Blob {
  const encoder = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (part: string | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (body: string, stream?: Uint8Array<ArrayBuffer>) => {
    offsets.push(length);
    push(`${offsets.length} 0 obj\n${body}\n`);
    if (stream) {
      push("stream\n");
      push(stream);
      push("\nendstream\n");
    }
    push("endobj\n");
  };
  push("%PDF-1.4\n");
  object("<</Type/Catalog/Pages 2 0 R>>");
  // Each page takes three objects: the page, its drawing command and its image.
  object(`<</Type/Pages/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}]/Count ${pages.length}>>`);
  pages.forEach((page, i) => {
    const id = 3 + i * 3;
    const w = page.width * 0.75;
    const h = page.height * 0.75;
    const draw = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
    object(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I ${id + 2} 0 R>>>>/Contents ${id + 1} 0 R>>`);
    object(`<</Length ${draw.length}>>`, encoder.encode(draw));
    object(`<</Type/XObject/Subtype/Image/Width ${page.pixels.width}/Height ${page.pixels.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${page.jpeg.length}>>`, page.jpeg);
  });
  const xref = length;
  push(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`);
  push(`trailer\n<</Size ${offsets.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

export type PictureFormat = "png" | "jpg" | "svg" | "pdf";

/** Writes the pictures to a file. Only PDF holds more than one. */
export async function savePictures(pictures: SvgResult[], format: PictureFormat, scale: number, name: string) {
  if (format === "svg") {
    download(new Blob([await embedFonts(pictures[0].svg)], { type: "image/svg+xml" }), `${name}.svg`);
  } else if (format === "pdf") {
    const pages: PdfPage[] = [];
    for (const picture of pictures) {
      const image = await rasterize(picture, 2, "image/jpeg");
      pages.push({
        jpeg: new Uint8Array(await image.blob.arrayBuffer()),
        pixels: image,
        width: picture.width,
        height: picture.height,
      });
    }
    download(toPdf(pages), `${name}.pdf`);
  } else {
    const image = await rasterize(pictures[0], scale, format === "png" ? "image/png" : "image/jpeg");
    download(image.blob, `${name}.${format}`);
  }
}
