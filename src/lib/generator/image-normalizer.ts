/** Browser-only logo normalisation: PNG/JPEG magic bytes, 4096 px ceiling, flattened onto white → opaque JPEG (no soft mask for PDF/A). */
export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export function sniffImage(b: Uint8Array): "png" | "jpeg" | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  return null;
}

export async function normalizeLogo(file: File): Promise<string> {
  if (file.size > MAX_LOGO_BYTES) throw new Error("Das Logo ist größer als 2 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) throw new Error("Bitte ein PNG- oder JPEG-Bild wählen.");
  const bmp = await createImageBitmap(new Blob([bytes], { type: `image/${kind}` }), { imageOrientation: "from-image" });
  try {
    if (bmp.width > 4096 || bmp.height > 4096) throw new Error("Das Logo darf höchstens 4096 Pixel breit/hoch sein.");
    const scale = Math.min(1, 600 / bmp.width, 180 / bmp.height);
    const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Bild konnte nicht verarbeitet werden.");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally { bmp.close(); }
}

export function dataUrlToBytes(url: string): Uint8Array | null {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(url);
  if (!m?.[1]) return null;
  const bin = atob(m[1]);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
