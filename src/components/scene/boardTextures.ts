import * as THREE from 'three';
import { COLOR_GROUP_META } from '../../data/megaRomaniaBoard';
import type { BoardSpace } from '../../types/game';

const CREAM = '#F6F5F0';
const SAGE = '#DCEAD9';
const EMERALD = '#1D5B3A';
const INK = '#1E2A22';
const MUTED = '#4C5B51';
const FONT_FAMILY = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

function configureTexture(canvas: HTMLCanvasElement, maxAnisotropy = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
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
    // Stylized flame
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
    // Stylized lightning bolt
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
    // Stylized water droplet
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
  ctx.fillStyle = '#1D5B3A';
  ctx.beginPath();
  ctx.roundRect(-size * 0.46, -size * 0.26, size * 0.92, size * 0.48, 12);
  ctx.fill();
  ctx.fillStyle = '#DCEAD9';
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
    ctx.fillStyle = '#DCEAD9';
    ctx.fillRect(18, 18, size - 36, size - 36);

    ctx.fillStyle = '#D02E2A';
    ctx.font = `800 94px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('START', size / 2, size * 0.38);

    ctx.fillStyle = EMERALD;
    ctx.font = `700 34px ${FONT_FAMILY}`;
    ctx.fillText('PRIMEȘTI M200', size / 2, size * 0.54);

    // Classic red arrow pointing left (toward tile 1)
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
    // Orange cell positioned at top-right (inward edge)
    const cellX = size * 0.3;
    const cellY = 18;
    const cellS = size * 0.66;
    ctx.fillStyle = '#E67A2E';
    ctx.fillRect(cellX, cellY, cellS, cellS);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.strokeRect(cellX, cellY, cellS, cellS);

    // White inner box + jail bars
    ctx.fillStyle = CREAM;
    ctx.fillRect(cellX + 36, cellY + 36, cellS - 72, cellS - 72);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    for (let i = 1; i <= 3; i++) {
      const bx = cellX + 36 + ((cellS - 72) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(bx, cellY + 36);
      ctx.lineTo(bx, cellY + cellS - 36);
      ctx.stroke();
    }

    ctx.fillStyle = INK;
    ctx.font = `800 32px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ÎNCHISOARE', cellX + cellS / 2, cellY + cellS - 18);

    ctx.fillStyle = EMERALD;
    ctx.font = `800 38px ${FONT_FAMILY}`;
    ctx.fillText('ÎN VIZITĂ', size * 0.5, size * 0.86);

    ctx.save();
    ctx.translate(size * 0.14, size * 0.44);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('DOAR', 0, 0);
    ctx.restore();
    return;
  }

  if (space.kind === 'free_parking') {
    ctx.fillStyle = '#DCEAD9';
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

  ctx.fillStyle = '#B91C1C';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 46px ${FONT_FAMILY}`;
  ctx.fillText('DU-TE LA', size / 2, size * 0.18);
  ctx.fillText('ÎNCHISOARE', size / 2, size * 0.76);
}

export function createTileTexture(space: BoardSpace, maxAnisotropy = 4): THREE.CanvasTexture {
  const isCorner =
    space.kind === 'start' ||
    space.kind === 'jail' ||
    space.kind === 'free_parking' ||
    space.kind === 'go_to_jail';

  const w = isCorner ? 512 : 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (isCorner) {
    drawCornerTexture(ctx, space, w);
    return configureTexture(canvas, maxAnisotropy);
  }

  // Base background & classic emerald border
  ctx.fillStyle = CREAM;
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

    // City label inside or just below band
    if (space.city) {
      ctx.fillStyle = meta.textHex;
      ctx.font = `800 21px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(space.city.toUpperCase(), w / 2, bandH * 0.55 + 6);
    }

    // Street name
    ctx.fillStyle = INK;
    ctx.font = `700 28px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, space.shortName, w / 2, bandH + 38, w - 34, 34, 4);

    // Price
    ctx.fillStyle = EMERALD;
    ctx.font = `800 34px ${FONT_FAMILY}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(`M${space.price}`, w / 2, h - 28);
  } else if (space.kind === 'airport') {
    ctx.fillStyle = '#E8EFE7';
    ctx.fillRect(8, 8, w - 16, 108);
    ctx.fillStyle = EMERALD;
    ctx.font = `800 20px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AEROPORT', w / 2, 62);

    drawAirplane(ctx, w / 2, 238, 128);

    ctx.fillStyle = INK;
    ctx.font = `700 26px ${FONT_FAMILY}`;
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, space.shortName, w / 2, 318, w - 32, 32, 3);

    ctx.fillStyle = EMERALD;
    ctx.font = `800 34px ${FONT_FAMILY}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(`M${space.price}`, w / 2, h - 26);
  } else if (space.kind === 'utility') {
    ctx.fillStyle = '#ECEFE9';
    ctx.fillRect(8, 8, w - 16, 96);
    ctx.fillStyle = MUTED;
    ctx.font = `800 19px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UTILITATE', w / 2, 56);

    drawUtilityIcon(ctx, space.utilityIcon ?? 'gas', w / 2, 224, 126);

    ctx.fillStyle = INK;
    ctx.font = `700 27px ${FONT_FAMILY}`;
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, space.shortName, w / 2, 318, w - 32, 33, 3);

    ctx.fillStyle = EMERALD;
    ctx.font = `800 34px ${FONT_FAMILY}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(`M${space.price}`, w / 2, h - 26);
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

    // Diamond emblem
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(w / 2, 184);
    ctx.lineTo(w / 2 + 44, 240);
    ctx.lineTo(w / 2, 296);
    ctx.lineTo(w / 2 - 44, 240);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#B91C1C';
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
    ctx.fillStyle = '#B91C1C';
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

  return configureTexture(canvas, maxAnisotropy);
}

export function createCenterBoardTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft sage Monopoly felt-paper base
  ctx.fillStyle = SAGE;
  ctx.fillRect(0, 0, size, size);

  // Subtle paper grain specks (cheap 1-time draw)
  ctx.fillStyle = 'rgba(29, 91, 58, 0.03)';
  for (let i = 0; i < 600; i++) {
    const x = (i * 197) % size;
    const y = (i * 389) % size;
    ctx.fillRect(x, y, 2, 2);
  }

  // Double classic emerald border
  ctx.strokeStyle = EMERALD;
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, size - 40, size - 40);
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, size - 72, size - 72);

  // Deck placement guides matching Deck3D coordinates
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

  // Diagonal classic Monopoly Mega Romania emblem
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-Math.PI / 4);

  // Subtle ribbon shadow
  ctx.fillStyle = 'rgba(29, 43, 33, 0.14)';
  ctx.beginPath();
  ctx.roundRect(-306, -80, 612, 168, 16);
  ctx.fill();

  // Red banner box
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

  // Subtitle pill below banner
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

  // Subtle bottom corner mark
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

  // Warm matte oak grain lines
  for (let y = 0; y < size; y += 2) {
    const shade = Math.sin(y * 0.09) * 8 + Math.sin(y * 0.31) * 4;
    const r = Math.min(255, Math.max(0, Math.round(201 + shade)));
    const g = Math.min(255, Math.max(0, Math.round(172 + shade * 0.85)));
    const b = Math.min(255, Math.max(0, Math.round(135 + shade * 0.7)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, 2);
  }

  // Plank seams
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
