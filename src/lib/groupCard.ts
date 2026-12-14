export type CardMember = {
  nickname: string;
  name: string;
  imageUrl: string | null;
  traits: { label: string; value: string }[];
  clues: string[];
};

const W = 1080;
const PAD = 56;
const STICKER = 200;
const INK = "#161616";
const PAPER = "#fffdf6";
const DISPLAY = "Jua, 'Gowun Dodum', sans-serif";
const BODY = "'Gowun Dodum', sans-serif";
const PILL_COLORS = ["#ffe14d", "#7cc6ff", "#ff9db0", "#9be15d"];

async function loadImage(url: string): Promise<HTMLImageElement | null> {
  try {
    const blob = await (await fetch(url)).blob();
    const src = URL.createObjectURL(blob);
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/(\s+)/)) {
    const next = line + word;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line.trim()) lines.push(line.trim());
    line = "";
    for (const ch of word.trimStart()) {
      if (ctx.measureText(line + ch).width > width && line) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function card(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
  roundRect(ctx, x + 6, y + 6, w, h, 24);
  ctx.fillStyle = INK;
  ctx.fill();
  roundRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawMember(ctx: CanvasRenderingContext2D, m: CardMember, img: HTMLImageElement | null, top: number, dry: boolean): number {
  const x = PAD + 28;
  const textX = x + STICKER + 32;
  const textW = W - textX - PAD - 28;
  let y = top + 28;

  if (!dry && img) {
    ctx.save();
    roundRect(ctx, x, y, STICKER, STICKER, 40);
    ctx.clip();
    ctx.fillStyle = "#fff";
    ctx.fillRect(x, y, STICKER, STICKER);
    ctx.drawImage(img, x, y, STICKER, STICKER);
    ctx.restore();
    roundRect(ctx, x, y, STICKER, STICKER, 40);
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  ctx.fillStyle = INK;
  ctx.font = `46px ${DISPLAY}`;
  if (!dry) ctx.fillText(m.nickname, textX, y + 44);
  y += 62;
  ctx.font = `26px ${BODY}`;
  for (const line of wrap(ctx, m.name, textW)) {
    if (!dry) ctx.fillText(line, textX, y + 26);
    y += 34;
  }
  y += 12;

  ctx.font = `24px ${BODY}`;
  let px = textX;
  m.traits.forEach((t, i) => {
    const text = `${t.label} ${t.value}`;
    const w = Math.min(ctx.measureText(text).width + 32, textW);
    if (px + w > textX + textW) {
      px = textX;
      y += 52;
    }
    if (!dry) {
      roundRect(ctx, px, y, w, 42, 21);
      ctx.fillStyle = PILL_COLORS[i % PILL_COLORS.length];
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, y, w - 14, 42);
      ctx.clip();
      ctx.fillText(text, px + 16, y + 30);
      ctx.restore();
    }
    px += w + 10;
  });
  if (m.traits.length) y += 60;

  const clueTop = Math.max(y, top + 28 + STICKER + 20);
  y = clueTop;
  ctx.font = `25px ${BODY}`;
  m.clues.forEach((clue, i) => {
    const lines = wrap(ctx, clue, W - 2 * PAD - 56 - 44);
    lines.forEach((line, k) => {
      if (!dry) {
        ctx.fillStyle = INK;
        if (k === 0) {
          ctx.font = `25px ${DISPLAY}`;
          ctx.fillText(`${i + 1}`, x, y + 26);
          ctx.font = `25px ${BODY}`;
        }
        ctx.fillText(line, x + 40, y + 26);
      }
      y += 36;
    });
    y += 6;
  });
  return y + 22 - top;
}

/** Draws the whole group as one shareable PNG. */
export async function drawGroupCard(title: string, subtitle: string, members: CardMember[]): Promise<Blob> {
  await Promise.all([document.fonts.load(`46px Jua`), document.fonts.load(`26px "Gowun Dodum"`)]).catch(() => {});
  const images = await Promise.all(members.map((m) => (m.imageUrl ? loadImage(m.imageUrl) : null)));

  const measure = document.createElement("canvas").getContext("2d")!;
  const heights = members.map((m) => drawMember(measure, m, null, 0, true));
  const headerH = 190;
  const H = headerH + heights.reduce((a, h) => a + h + 32, 0) + PAD;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#e6eef8";
  ctx.lineWidth = 1.5;
  for (let gx = 0; gx < W; gx += 36) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 36) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  ctx.fillStyle = INK;
  ctx.font = `72px ${DISPLAY}`;
  ctx.fillText(title, PAD, PAD + 70);
  ctx.font = `28px ${BODY}`;
  ctx.fillStyle = "#4f5862";
  ctx.fillText(subtitle, PAD, PAD + 118);

  let y = headerH;
  members.forEach((m, i) => {
    card(ctx, PAD, y, W - 2 * PAD, heights[i], "#fff");
    drawMember(ctx, m, images[i], y, false);
    y += heights[i] + 32;
  });

  for (const img of images) if (img) URL.revokeObjectURL(img.src);
  return await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"));
}
