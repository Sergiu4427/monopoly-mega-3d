import * as THREE from 'three';
import { COLOR_GROUP_META } from '../../data/megaRomaniaBoard';
import type { CityBannerDisplay } from '../../engine/boardDisplay';
import type { BoardSpace } from '../../types/game';

const CREAM = '#F6F5F0';
const MORTGAGED_BG = '#EFECE4';
const SAGE = '#DCEAD9';
const EMERALD = '#1D5B3A';
const TERRACOTTA = '#B91C1C';
const INK = '#1E2A22';
const MUTED = '#4C5B51';
const FONT_FAMILY = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

export interface TileVisualState {
  ownerLabel: string | null;
  ownerColor: string | null;
  isMortgaged: boolean;
  hasGroupMonopoly: boolean;
}

const DEFAULT_TILE_VISUAL: TileVisualState = {
  ownerLabel: null,
  ownerColor: null,
  isMortgaged: false,
  hasGroupMonopoly: false,
};

function configureTexture(canvas: HTMLCanvasElement, maxAnisotropy = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  startPx: number,
  minPx: number,
  weight = 800,
): void {
  let size = startPx;
  ctx.font = `${weight} ${size}px ${FONT_FAMILY}`;
  while (size > minPx && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = `${weight} ${size}px ${FONT_FAMILY}`;
  }
  ctx.fillText(text, cx, cy);
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }

  const finalLines = lines.slice(0, maxLines);
  finalLines.forEach((line, idx) => {
    ctx.fillText(line, cx, startY + idx * lineHeight);
  });
  return startY + finalLines.length * lineHeight;
}

function drawMortgageOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  // Subtle diagonal hatch on body area only (keeps street name & color band 100% legible)
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(185, 28, 28, 0.065)';
  ctx.lineWidth = 4;
  for (let offset = -h; offset < w + h; offset += 24) {
    ctx.beginPath();
    ctx.moveTo(x + offset, y);
    ctx.lineTo(x + offset - h * 0.65, y + h);
    ctx.stroke();
  }
  ctx.restore();

  // Clean dashed terracotta inner border
  ctx.save();
  ctx.strokeStyle = TERRACOTTA;
  ctx.lineWidth = 5;
  ctx.setLineDash([12, 9]);
  ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
  ctx.restore();
}

function drawMortgageStamp(ctx: CanvasRenderingContext2D, w: number, cy: number): void {
  const stampW = w - 42;
  const stampH = 42;
  ctx.save();
  ctx.fillStyle = '#FDF2F2';
  ctx.strokeStyle = TERRACOTTA;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect((w - stampW) / 2, cy - stampH / 2, stampW, stampH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = TERRACOTTA;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawFittedText(ctx, 'IPOTECAT', w / 2, cy + 1, stampW - 14, 23, 14, 800);
  ctx.restore();
}

function drawOwnerPill(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  ownerLabel: string,
  ownerColor: string,
): void {
  const pillW = w - 28;
  const pillH = 42;
  const py = h - pillH - 18;
  ctx.save();
  ctx.fillStyle = ownerColor;
  ctx.beginPath();
  ctx.roundRect((w - pillW) / 2, py, pillW, pillH, 11);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawFittedText(ctx, ownerLabel.toUpperCase(), w / 2, py + pillH / 2 + 1, pillW - 16, 22, 11, 800);
  ctx.restore();
}

function drawAirplane(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.42);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(size * 0.52, 0);
  ctx.lineTo(size * 0.14, -size * 0.08);
  ctx.lineTo(-size * 0.08, -size * 0.48);
  ctx.lineTo(-size * 0.22, -size * 0.44);
  ctx.lineTo(-size * 0.08, -size * 0.08);
  ctx.lineTo(-size * 0.34, -size * 0.07);
  ctx.lineTo(-size * 0.46, -size * 0.24);
  ctx.lineTo(-size * 0.54, -size * 0.2);
  ctx.lineTo(-size * 0.44, 0);
  ctx.lineTo(-size * 0.54, size * 0.2);
  ctx.lineTo(-size * 0.46, size * 0.24);
  ctx.lineTo(-size * 0.34, size * 0.07);
  ctx.lineTo(-size * 0.08, size * 0.08);
  ctx.lineTo(-size * 0.22, size * 0.44);
  ctx.lineTo(-size * 0.08, size * 0.48);
  ctx.lineTo(size * 0.14, size * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawUtilityIcon(
  ctx: CanvasRenderingContext2D,
  kind: 'gas' | 'electric' | 'water',
  cx: number,
  cy: number,
  size: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (kind === 'gas') {
    ctx.fillStyle = '#D95B26';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.5);
    ctx.bezierCurveTo(size * 0.42, -size * 0.08, size * 0.4, size * 0.46, 0, size * 0.48);
    ctx.bezierCurveTo(-size * 0.4, size * 0.46, -size * 0.42, -size * 0.08, 0, -size * 0.5);
    ctx.fill();
    ctx.fillStyle = '#F6C445';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.12);
    ctx.bezierCurveTo(size * 0.18, size * 0.1, size * 0.16, size * 0.36, 0, size * 0.38);
    ctx.bezierCurveTo(-size * 0.16, size * 0.36, -size * 0.18, size * 0.1, 0, -size * 0.12);
    ctx.fill();
  } else if (kind === 'electric') {
    ctx.fillStyle = '#D49A12';
    ctx.beginPath();
    ctx.moveTo(size * 0.12, -size * 0.5);
    ctx.lineTo(-size * 0.28, size * 0.06);
    ctx.lineTo(size * 0.02, size * 0.06);
    ctx.lineTo(-size * 0.12, size * 0.5);
    ctx.lineTo(size * 0.3, -size * 0.08);
    ctx.lineTo(-size * 0.02, -size * 0.08);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#1E78B4';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.48);
    ctx.bezierCurveTo(size * 0.38, -size * 0.02, size * 0.38, size * 0.44, 0, size * 0.46);
    ctx.bezierCurveTo(-size * 0.38, size * 0.44, -size * 0.38, -size * 0.02, 0, -size * 0.48);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.11, size * 0.12, size * 0.06, size * 0.14, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawChestIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#1B6698';
  ctx.strokeStyle = '#124264';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-size * 0.42, -size * 0.16, size * 0.84, size * 0.5, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2B7EB5';
  ctx.beginPath();
  ctx.roundRect(-size * 0.44, -size * 0.38, size * 0.88, size * 0.26, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#EAB308';
  ctx.fillRect(-size * 0.09, -size * 0.2, size * 0.18, size * 0.2);
  ctx.restore();
}

function drawGavelIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#7C4A2D';
  ctx.save();
  ctx.rotate(-0.65);
  ctx.fillRect(-size * 0.38, -size * 0.18, size * 0.76, size * 0.28);
  ctx.fillStyle = '#5B341E';
  ctx.fillRect(-size * 0.42, -size * 0.2, size * 0.12, size * 0.32);
  ctx.fillRect(size * 0.3, -size * 0.2, size * 0.12, size * 0.32);
  ctx.fillStyle = '#9E6B47';
  ctx.fillRect(-size * 0.06, size * 0.1, size * 0.12, size * 0.48);
  ctx.restore();
  ctx.fillStyle = '#432515';
  ctx.fillRect(-size * 0.38, size * 0.34, size * 0.76, size * 0.11);
  ctx.restore();
}

function drawBusIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = EMERALD;
  ctx.beginPath();
  ctx.roundRect(-size * 0.46, -size * 0.26, size * 0.92, size * 0.48, 12);
  ctx.fill();
  ctx.fillStyle = SAGE;
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(-size * 0.36 + i * size * 0.25, -size * 0.16, size * 0.18, size * 0.18);
  }
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-size * 0.26, size * 0.24, size * 0.11, 0, Math.PI * 2);
  ctx.arc(size * 0.26, size * 0.24, size * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGiftIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#D02E2A';
  ctx.beginPath();
  ctx.roundRect(-size * 0.36, -size * 0.12, size * 0.72, size * 0.48, 6);
  ctx.fill();
  ctx.fillStyle = '#E04843';
  ctx.fillRect(-size * 0.42, -size * 0.28, size * 0.84, size * 0.18);
  ctx.fillStyle = '#F2C94C';
  ctx.fillRect(-size * 0.08, -size * 0.28, size * 0.16, size * 0.64);
  ctx.beginPath();
  ctx.arc(-size * 0.14, -size * 0.34, size * 0.11, 0, Math.PI * 2);
  ctx.arc(size * 0.14, -size * 0.34, size * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCornerTexture(ctx: CanvasRenderingContext2D, space: BoardSpace, size: number): void {
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = EMERALD;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  if (space.kind === 'start') {
    ctx.fillStyle = SAGE;
    ctx.fillRect(18, 18, size - 36, size - 36);

    ctx.fillStyle = '#D02E2A';
    ctx.font = `800 94px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('START', size / 2, size * 0.38);

    ctx.fillStyle = EMERALD;
    ctx.font = `700 34px ${FONT_FAMILY}`;
    ctx.fillText('PRIMEȘTI M200', size / 2, size * 0.54);

    ctx.fillStyle = '#D02E2A';
    ctx.beginPath();
    ctx.moveTo(size * 0.18, size * 0.75);
    ctx.lineTo(size * 0.36, size * 0.64);
    ctx.lineTo(size * 0.36, size * 0.71);
    ctx.lineTo(size * 0.8, size * 0.71);
    ctx.lineTo(size * 0.8, size * 0.79);
    ctx.lineTo(size * 0.36, size * 0.79);
    ctx.lineTo(size * 0.36, size * 0.86);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (space.kind === 'jail') {
    // Orange jail cell at top-right (inward edge) with clean centered ÎNCHISOARE label
    const cellX = size * 0.28;
    const cellY = 18;
    const cellS = size * 0.68;
    ctx.fillStyle = '#E67A2E';
    ctx.fillRect(cellX, cellY, cellS, cellS);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.strokeRect(cellX, cellY, cellS, cellS);

    const barsTop = cellY + 28;
    const barsHeight = cellS - 114;
    ctx.fillStyle = CREAM;
    ctx.fillRect(cellX + 34, barsTop, cellS - 68, barsHeight);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    for (let i = 1; i <= 3; i++) {
      const bx = cellX + 34 + ((cellS - 68) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(bx, barsTop);
      ctx.lineTo(bx, barsTop + barsHeight);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.strokeRect(cellX + 34, barsTop, cellS - 68, barsHeight);

    ctx.fillStyle = CREAM;
    ctx.fillRect(cellX + 16, cellY + cellS - 66, cellS - 32, 48);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawFittedText(ctx, 'ÎNCHISOARE', cellX + cellS / 2, cellY + cellS - 41, cellS - 44, 34, 20, 800);

    // Clean visiting label without awkward separated "DOAR"
    ctx.fillStyle = EMERALD;
    drawFittedText(ctx, 'ÎN VIZITĂ', size * 0.56, size * 0.87, size * 0.68, 40, 26, 800);
    return;
  }

  if (space.kind === 'free_parking') {
    ctx.fillStyle = SAGE;
    ctx.fillRect(18, 18, size - 36, size - 36);

    ctx.fillStyle = '#D02E2A';
    ctx.beginPath();
    ctx.roundRect(size * 0.25, size * 0.37, size * 0.5, size * 0.2, 20);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.roundRect(size * 0.34, size * 0.27, size * 0.32, size * 0.16, 14);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(size * 0.36, size * 0.58, 26, 0, Math.PI * 2);
    ctx.arc(size * 0.64, size * 0.58, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = EMERALD;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 50px ${FONT_FAMILY}`;
    ctx.fillText('PARCARE', size / 2, size * 0.18);
    ctx.fillText('GRATUITĂ', size / 2, size * 0.78);
    return;
  }

  // go_to_jail
  ctx.fillStyle = '#FCE8E6';
  ctx.fillRect(18, 18, size - 36, size - 36);

  ctx.fillStyle = '#1B439B';
  ctx.beginPath();
  ctx.arc(size / 2, size * 0.44, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(size / 2 - 36, size * 0.44);
  ctx.lineTo(size / 2 + 36, size * 0.44);
  ctx.moveTo(size / 2 + 12, size * 0.44 - 24);
  ctx.lineTo(size / 2 + 36, size * 0.44);
  ctx.lineTo(size / 2 + 12, size * 0.44 + 24);
  ctx.stroke();

  ctx.fillStyle = TERRACOTTA;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 46px ${FONT_FAMILY}`;
  ctx.fillText('DU-TE LA', size / 2, size * 0.18);
  ctx.fillText('ÎNCHISOARE', size / 2, size * 0.76);
}

export function drawTileToCanvas(
  canvas: HTMLCanvasElement,
  space: BoardSpace,
  visual: TileVisualState = DEFAULT_TILE_VISUAL,
): void {
  const isCorner =
    space.kind === 'start' ||
    space.kind === 'jail' ||
    space.kind === 'free_parking' ||
    space.kind === 'go_to_jail';

  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  if (isCorner) {
    drawCornerTexture(ctx, space, w);
    return;
  }

  const hasOwnerPill = Boolean(visual.ownerLabel && visual.ownerColor && !visual.hasGroupMonopoly);

  // Base background & classic emerald border
  ctx.fillStyle = visual.isMortgaged ? MORTGAGED_BG : CREAM;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = EMERALD;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  if (space.kind === 'street' && space.colorGroup) {
    const meta = COLOR_GROUP_META[space.colorGroup];
    const bandH = Math.round(h * 0.24);
    ctx.fillStyle = meta.hex;
    ctx.fillRect(8, 8, w - 16, bandH);
    ctx.strokeStyle = EMERALD;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(4, bandH + 8);
    ctx.lineTo(w - 4, bandH + 8);
    ctx.stroke();

    if (visual.isMortgaged) {
      drawMortgageOverlay(ctx, 8, bandH + 11, w - 16, h - bandH - 19);
    }

    if (space.city) {
      ctx.fillStyle = meta.textHex;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      drawFittedText(ctx, space.city.toUpperCase(), w / 2, bandH * 0.55 + 6, w - 26, 22, 13, 800);
    }

    // Street name stays crisp & readable even when mortgaged
    ctx.fillStyle = INK;
    ctx.font = `700 28px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, space.shortName, w / 2, bandH + 34, w - 34, 34, 4);

    if (visual.isMortgaged) {
      drawMortgageStamp(ctx, w, hasOwnerPill ? h - 98 : h - 54);
    } else {
      ctx.fillStyle = EMERALD;
      ctx.font = `800 34px ${FONT_FAMILY}`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(`M${space.price}`, w / 2, hasOwnerPill ? h - 72 : h - 26);
    }

    if (hasOwnerPill) {
      drawOwnerPill(ctx, w, h, visual.ownerLabel!, visual.ownerColor!);
    }
  } else if (space.kind === 'airport') {
    const bandH = 108;
    ctx.fillStyle = '#E8EFE7';
    ctx.fillRect(8, 8, w - 16, bandH);
    if (visual.isMortgaged) {
      drawMortgageOverlay(ctx, 8, bandH + 8, w - 16, h - bandH - 16);
    }
    ctx.fillStyle = EMERALD;
    ctx.font = `800 20px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AEROPORT', w / 2, 62);

    drawAirplane(ctx, w / 2, hasOwnerPill ? 212 : 232, hasOwnerPill ? 112 : 124);

    ctx.fillStyle = INK;
    ctx.font = `700 26px ${FONT_FAMILY}`;
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, space.shortName, w / 2, hasOwnerPill ? 286 : 310, w - 32, 31, 3);

    if (visual.isMortgaged) {
      drawMortgageStamp(ctx, w, hasOwnerPill ? h - 96 : h - 52);
    } else {
      ctx.fillStyle = EMERALD;
      ctx.font = `800 33px ${FONT_FAMILY}`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(`M${space.price}`, w / 2, hasOwnerPill ? h - 70 : h - 24);
    }

    if (hasOwnerPill) {
      drawOwnerPill(ctx, w, h, visual.ownerLabel!, visual.ownerColor!);
    }
  } else if (space.kind === 'utility') {
    const bandH = 96;
    ctx.fillStyle = '#ECEFE9';
    ctx.fillRect(8, 8, w - 16, bandH);
    if (visual.isMortgaged) {
      drawMortgageOverlay(ctx, 8, bandH + 8, w - 16, h - bandH - 16);
    }
    ctx.fillStyle = MUTED;
    ctx.font = `800 19px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UTILITATE', w / 2, 56);

    drawUtilityIcon(ctx, space.utilityIcon ?? 'gas', w / 2, hasOwnerPill ? 202 : 220, hasOwnerPill ? 110 : 124);

    ctx.fillStyle = INK;
    ctx.font = `700 27px ${FONT_FAMILY}`;
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, space.shortName, w / 2, hasOwnerPill ? 286 : 312, w - 32, 32, 3);

    if (visual.isMortgaged) {
      drawMortgageStamp(ctx, w, hasOwnerPill ? h - 96 : h - 52);
    } else {
      ctx.fillStyle = EMERALD;
      ctx.font = `800 33px ${FONT_FAMILY}`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(`M${space.price}`, w / 2, hasOwnerPill ? h - 70 : h - 24);
    }

    if (hasOwnerPill) {
      drawOwnerPill(ctx, w, h, visual.ownerLabel!, visual.ownerColor!);
    }
  } else if (space.kind === 'chance') {
    ctx.fillStyle = '#FBF1E3';
    ctx.fillRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#D96B27';
    ctx.font = `800 210px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', w / 2, h * 0.56);

    ctx.fillStyle = INK;
    ctx.font = `800 30px ${FONT_FAMILY}`;
    ctx.fillText('ȘANSĂ', w / 2, 76);
  } else if (space.kind === 'community') {
    ctx.fillStyle = '#E8F2F7';
    ctx.fillRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#1B4F72';
    ctx.font = `800 25px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, 'CUFĂRUL\nCOMUNITĂȚII', w / 2, 48, w - 28, 30, 2);
    drawChestIcon(ctx, w / 2, 278, 152);
  } else if (space.kind === 'tax') {
    ctx.fillStyle = '#F7EFEF';
    ctx.fillRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = INK;
    ctx.font = `800 27px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, 'IMPOZIT\nPE VENIT', w / 2, 54, w - 28, 32, 2);

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(w / 2, 184);
    ctx.lineTo(w / 2 + 44, 240);
    ctx.lineTo(w / 2, 296);
    ctx.lineTo(w / 2 - 44, 240);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = TERRACOTTA;
    ctx.font = `800 32px ${FONT_FAMILY}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Plătești M${space.taxAmount}`, w / 2, h - 42);
  } else if (space.kind === 'auction') {
    ctx.fillStyle = '#F4EFE6';
    ctx.fillRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#7C4A2D';
    ctx.font = `800 28px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('LICITAȚIE', w / 2, 58);
    drawGavelIcon(ctx, w / 2, 276, 146);
  } else if (space.kind === 'bus_ticket') {
    ctx.fillStyle = '#E6F1E8';
    ctx.fillRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = EMERALD;
    ctx.font = `800 25px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, 'BILET DE\nAUTOBUZ', w / 2, 50, w - 28, 30, 2);
    drawBusIcon(ctx, w / 2, 286, 152);
  } else if (space.kind === 'birthday') {
    ctx.fillStyle = '#F9ECEB';
    ctx.fillRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = TERRACOTTA;
    ctx.font = `800 23px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, 'CADOU ZI\nDE NAȘTERE', w / 2, 46, w - 24, 28, 2);
    drawGiftIcon(ctx, w / 2, 260, 138);
    ctx.fillStyle = EMERALD;
    ctx.font = `700 21px ${FONT_FAMILY}`;
    ctx.textBaseline = 'bottom';
    drawWrappedText(ctx, 'M100 sau\nBilet Autobuz', w / 2, h - 92, w - 24, 26, 2);
  }
}

export function createTileCanvasTexture(
  space: BoardSpace,
  maxAnisotropy = 4,
): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  const isCorner =
    space.kind === 'start' ||
    space.kind === 'jail' ||
    space.kind === 'free_parking' ||
    space.kind === 'go_to_jail';
  const canvas = document.createElement('canvas');
  canvas.width = isCorner ? 512 : 256;
  canvas.height = 512;
  drawTileToCanvas(canvas, space, DEFAULT_TILE_VISUAL);
  const texture = configureTexture(canvas, maxAnisotropy);
  return { canvas, texture };
}

export function createTileTexture(space: BoardSpace, maxAnisotropy = 4): THREE.CanvasTexture {
  return createTileCanvasTexture(space, maxAnisotropy).texture;
}

function drawGoldStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#FDE047';
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.46;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawCityBannerToCanvas(
  canvas: HTMLCanvasElement,
  banner: CityBannerDisplay,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const hasMonopoly = Boolean(banner.monopolyOwnerName && banner.monopolyOwnerColor);
  const pad = 6;
  const r = (h - pad * 2) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, r);
  if (hasMonopoly) {
    ctx.fillStyle = banner.monopolyOwnerColor!;
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 5;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(246, 245, 240, 0.96)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(29, 91, 58, 0.45)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.restore();

  // Saturated city color dot on the left
  const dotX = pad + 34;
  const dotY = h / 2;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 17, 0, Math.PI * 2);
  ctx.fillStyle = banner.groupHex;
  ctx.fill();
  ctx.strokeStyle = hasMonopoly ? '#FFFFFF' : 'rgba(30, 42, 34, 0.25)';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (hasMonopoly) {
    drawGoldStar(ctx, w - pad - 30, dotY, 15);
    const label = `${banner.city.toUpperCase()} · ${banner.monopolyOwnerName!.toUpperCase()}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawFittedText(ctx, label, w / 2 + 4, dotY + 1, w - 134, 30, 16, 800);
  } else {
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawFittedText(ctx, banner.city.toUpperCase(), w / 2 + 16, dotY + 1, w - 104, 30, 18, 800);
  }
}

export function createCityBannerCanvasTexture(
  maxAnisotropy = 4,
): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 92;
  const texture = configureTexture(canvas, maxAnisotropy);
  return { canvas, texture };
}

export function createCenterBoardTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = SAGE;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(29, 91, 58, 0.03)';
  for (let i = 0; i < 600; i++) {
    const x = (i * 197) % size;
    const y = (i * 389) % size;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = EMERALD;
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, size - 40, size - 40);
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, size - 72, size - 72);

  const drawDeckOutline = (cx: number, cy: number, angle: number, label: string, color: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(-124, -76, 248, 152);
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.font = `800 18px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  };

  drawDeckOutline(270, 260, -0.785, 'CUFĂRUL COMUNITĂȚII', 'rgba(27, 79, 114, 0.6)');
  drawDeckOutline(754, 764, -0.785, 'ȘANSĂ', 'rgba(180, 83, 9, 0.65)');
  drawDeckOutline(754, 260, 0.785, 'BILETE DE AUTOBUZ', 'rgba(29, 91, 58, 0.65)');

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-Math.PI / 4);

  ctx.fillStyle = 'rgba(29, 43, 33, 0.14)';
  ctx.beginPath();
  ctx.roundRect(-306, -80, 612, 168, 16);
  ctx.fill();

  ctx.fillStyle = '#CE2424';
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(-304, -88, 608, 168, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 84px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MONOPOLY', 0, -10);

  ctx.fillStyle = CREAM;
  ctx.strokeStyle = EMERALD;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(-195, 50, 390, 52, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = EMERALD;
  ctx.font = `800 24px ${FONT_FAMILY}`;
  ctx.fillText('EDIȚIA MEGA · ROMÂNIA', 0, 77);

  ctx.restore();

  ctx.fillStyle = 'rgba(29, 91, 58, 0.55)';
  ctx.font = `700 20px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.fillText('52 DE SPAȚII · 37 PROPRIETĂȚI', 270, 815);

  return configureTexture(canvas, maxAnisotropy);
}

export function createCardDeckTopTexture(
  kind: 'chance' | 'community' | 'bus',
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const w = 384;
  const h = 240;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'chance') {
    ctx.fillStyle = '#E07A2F';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = CREAM;
    ctx.font = `800 40px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ȘANSĂ', w / 2, h * 0.34);
    ctx.font = `800 84px ${FONT_FAMILY}`;
    ctx.fillText('?', w / 2, h * 0.69);
  } else if (kind === 'community') {
    ctx.fillStyle = '#1D5C87';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = CREAM;
    ctx.font = `800 24px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('CUFĂRUL', w / 2, 36);
    ctx.fillText('COMUNITĂȚII', w / 2, 66);
    drawChestIcon(ctx, w / 2, 154, 84);
  } else {
    ctx.fillStyle = EMERALD;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = CREAM;
    ctx.font = `800 24px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('BILETE DE', w / 2, 36);
    ctx.fillText('AUTOBUZ', w / 2, 66);
    drawBusIcon(ctx, w / 2, 154, 90);
  }

  return configureTexture(canvas, maxAnisotropy);
}

export function createStudioWoodTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C9AC87';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const shade = Math.sin(y * 0.09) * 8 + Math.sin(y * 0.31) * 4;
    const r = Math.min(255, Math.max(0, Math.round(201 + shade)));
    const g = Math.min(255, Math.max(0, Math.round(172 + shade * 0.85)));
    const b = Math.min(255, Math.max(0, Math.round(135 + shade * 0.7)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, 2);
  }

  ctx.strokeStyle = 'rgba(116, 86, 54, 0.22)';
  ctx.lineWidth = 2;
  for (let y = 128; y < size; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  return tex;
}
