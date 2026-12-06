import type { CountdownSnapshot } from '../core/timeEngine';
import type { Lang } from '../core/i18n';

export interface GreetingCardOptions {
  snapshotCanvas: HTMLCanvasElement;
  message: string;
  from: string;
  countdown: CountdownSnapshot;
  stageName: string;
  lang: Lang;
}

/**
 * Renders an editorial poster-grade Christmas greeting card onto targetCanvas (900x1200).
 */
export function renderGreetingCard(targetCanvas: HTMLCanvasElement, opts: GreetingCardOptions): void {
  const w = targetCanvas.width;
  const h = targetCanvas.height;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  // 1. Deep midnight cinema base
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#030816');
  bgGrad.addColorStop(0.55, '#07142b');
  bgGrad.addColorStop(1, '#020611');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // 2. Draw captured 3D scene centered with cover crop into upper artwork frame
  const src = opts.snapshotCanvas;
  if (src.width > 0 && src.height > 0) {
    const frameX = 48;
    const frameY = 48;
    const frameW = w - 96;
    const frameH = Math.floor(h * 0.67);

    ctx.save();
    ctx.beginPath();
    ctx.rect(frameX, frameY, frameW, frameH);
    ctx.clip();

    const srcAspect = src.width / src.height;
    const dstAspect = frameW / frameH;
    let drawW = frameW;
    let drawH = frameH;
    let drawX = frameX;
    let drawY = frameY;

    if (srcAspect > dstAspect) {
      drawH = frameH;
      drawW = frameH * srcAspect;
      drawX = frameX - (drawW - frameW) * 0.5;
    } else {
      drawW = frameW;
      drawH = frameW / srcAspect;
      drawY = frameY - (drawH - frameH) * 0.45;
    }

    ctx.drawImage(src, drawX, drawY, drawW, drawH);

    // Seamless cinematic bottom melt gradient into editorial typography area
    const melt = ctx.createLinearGradient(0, frameY + frameH * 0.58, 0, frameY + frameH);
    melt.addColorStop(0, 'rgba(3, 8, 22, 0)');
    melt.addColorStop(0.7, 'rgba(3, 8, 22, 0.58)');
    melt.addColorStop(1, 'rgba(3, 8, 22, 0.98)');
    ctx.fillStyle = melt;
    ctx.fillRect(frameX, frameY, frameW, frameH);
    ctx.restore();
  }

  // 3. Delicate gold editorial double-hairline frame & corner stars
  ctx.strokeStyle = 'rgba(245, 215, 155, 0.34)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  ctx.strokeStyle = 'rgba(245, 215, 155, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  drawTinyStar(ctx, 48, 48, 7, 'rgba(255, 232, 182, 0.72)');
  drawTinyStar(ctx, w - 48, 48, 7, 'rgba(255, 232, 182, 0.72)');
  drawTinyStar(ctx, 48, h - 48, 7, 'rgba(255, 232, 182, 0.72)');
  drawTinyStar(ctx, w - 48, h - 48, 7, 'rgba(255, 232, 182, 0.72)');

  // 4. Top subtle watermark inside frame
  ctx.fillStyle = 'rgba(245, 215, 155, 0.85)';
  ctx.font = '400 18px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`UNTIL CHRISTMAS  ·  ${opts.countdown.beijing.formattedDate}`, w / 2, 86);

  // 5. Lower editorial message area
  const textTop = Math.floor(h * 0.725);

  // Gold divider with center star
  ctx.strokeStyle = 'rgba(245, 215, 155, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w * 0.24, textTop - 26);
  ctx.lineTo(w * 0.46, textTop - 26);
  ctx.moveTo(w * 0.54, textTop - 26);
  ctx.lineTo(w * 0.76, textTop - 26);
  ctx.stroke();
  drawTinyStar(ctx, w / 2, textTop - 26, 8, '#f5d79b');

  // Greeting message (auto-wrapped cleanly for Chinese & English)
  const msg = (opts.message || '').trim() ||
    (opts.lang === 'zh'
      ? '愿冬夜的星光与温暖，照亮你前行的每一程。'
      : 'May winter starlight and warmth guide every step ahead.');

  ctx.fillStyle = '#f4f7ff';
  ctx.font = '400 32px "Noto Serif SC", "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  const lines = wrapMixedText(ctx, msg, w - 180, 3);
  lines.forEach((line, idx) => {
    ctx.fillText(line, w / 2, textTop + 26 + idx * 46);
  });

  // Sender signature
  const from = (opts.from || '').trim();
  if (from) {
    ctx.fillStyle = '#f5d79b';
    ctx.font = 'italic 400 24px "Cormorant Garamond", "Noto Serif SC", Georgia, serif';
    ctx.fillText(`— ${from}`, w / 2, textTop + 42 + lines.length * 46);
  }

  // Bottom countdown & project mark
  const statusLine = opts.countdown.isChristmasDay
    ? opts.lang === 'zh'
      ? 'Merry Christmas · 奇迹已至'
      : 'Merry Christmas · The Miracle Is Here'
    : opts.lang === 'zh'
      ? `${opts.stageName} · 距离圣诞节还有 ${opts.countdown.days} 天`
      : `${opts.stageName} · ${opts.countdown.days} Days Until Christmas`;

  ctx.fillStyle = 'rgba(220, 232, 255, 0.62)';
  ctx.font = '400 18px "Noto Serif SC", "Cormorant Garamond", sans-serif';
  ctx.fillText(statusLine, w / 2, h - 98);

  ctx.fillStyle = 'rgba(245, 215, 155, 0.78)';
  ctx.font = '500 20px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Until Christmas · 等待圣诞', w / 2, h - 64);
}

function drawTinyStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.fill();
  ctx.restore();
}

function wrapMixedText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  let current = '';

  for (const ch of Array.from(text)) {
    if (ch === '\n') {
      lines.push(current);
      current = '';
      if (lines.length >= maxLines) break;
      continue;
    }
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function downloadGreetingCard(canvas: HTMLCanvasElement, dateStr: string): void {
  const link = document.createElement('a');
  link.download = `Until-Christmas-${dateStr.replace(/\./g, '-')}.png`;
  link.href = canvas.toDataURL('image/png', 1.0);
  link.click();
}
