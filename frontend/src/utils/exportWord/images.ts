import { convertMillimetersToTwip, Header, HorizontalPositionRelativeFrom, ImageRun, LineRuleType, Paragraph, VerticalPositionRelativeFrom } from 'docx';
import { ShapeRun } from 'docx/shapes';
import type { WatermarkSettings } from '../../types/resume';

const width = 210 * 96 / 25.4;
const height = 297 * 96 / 25.4;
export const a4Size = { width: convertMillimetersToTwip(210), height: convertMillimetersToTwip(297) };
export const sidebarWidthMm = 52;

export function fixedPage(data: Uint8Array, pageNumber: number) {
  // Inline full-page images leave space for a baseline and may add a blank page.
  return new Paragraph({
    pageBreakBefore: pageNumber > 1,
    spacing: { before: 0, after: 0, line: 20, lineRule: LineRuleType.EXACT },
    children: [new ImageRun({
      type: 'png', data, transformation: { width, height },
      floating: {
        horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
        verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
        behindDocument: true, allowOverlap: true,
      },
    })],
  });
}

export async function pngBytes(canvas: HTMLCanvasElement) {
  const png = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png');
  });
  return new Uint8Array(await png.arrayBuffer());
}

function drawing(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * 2);
  canvas.height = Math.ceil(h * 2);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.scale(2, 2);
  return ctx;
}

const pxPerMm = 96 / 25.4;

export async function tealWave(fill: string) {
  // Clip the CSS rounded bottom corners before export. Word processors
  // may move an oversized floating ellipse back inside the page.
  const h = 24 * pxPerMm;
  const ctx = drawing(width, h);
  const ry = 52 * 0.28 * pxPerMm;
  ctx.fillStyle = '#' + fill;
  ctx.rect(0, 0, width, h - ry);
  ctx.ellipse(width / 2, h - ry, 123 * pxPerMm, ry, 0, 0, Math.PI);
  ctx.fill();
  return new ImageRun({
    type: 'png', data: await pngBytes(ctx.canvas), transformation: { width, height: h },
    floating: {
      horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
      verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
      behindDocument: true, allowOverlap: true,
    },
  });
}

export async function tealRibbon(fill: string, w: number, labelWidth: number, h: number, beforeTwips: number) {
  const ctx = drawing(w, h);
  ctx.fillStyle = '#' + fill;
  ctx.moveTo(0, 0);
  ctx.lineTo(labelWidth - 3.2 * pxPerMm, 0);
  ctx.lineTo(labelWidth, h);
  ctx.lineTo(0, h);
  ctx.fill();
  ctx.globalAlpha = 0.18;
  ctx.fillRect(labelWidth, h / 2 - 0.5, w - labelWidth, 1);
  return new ImageRun({
    type: 'png', data: await pngBytes(ctx.canvas), transformation: { width: w, height: h },
    floating: {
      horizontalPosition: { relative: HorizontalPositionRelativeFrom.COLUMN, offset: 0 },
      // Word measures from the line box before paragraph spacing.
      verticalPosition: { relative: VerticalPositionRelativeFrom.LINE, offset: beforeTwips * 635 },
      behindDocument: true, allowOverlap: true,
    },
  });
}

export async function pageHeader(settings: WatermarkSettings, sidebarFill?: string) {
  const children: Paragraph[] = [];
  if (sidebarFill) {
    // A table's shading stops at the last row and cannot cover page margins.
    // Anchor the strip to the paper so it repeats when Word repaginates.
    children.push(new Paragraph({
      spacing: { before: 0, after: 0, line: 20, lineRule: LineRuleType.EXACT },
      children: [new ShapeRun({
        type: 'rectangle', fill: sidebarFill, line: 'none',
        transformation: { width: sidebarWidthMm * 96 / 25.4, height },
        floating: {
          horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
          verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
          behindDocument: true, allowOverlap: true, zIndex: 1,
        },
      })],
    }));
  }
  const watermark = await watermarkLayer(settings);
  if (watermark) children.push(watermark);
  return children.length ? { default: new Header({ children }) } : undefined;
}

async function watermarkLayer(settings: WatermarkSettings) {
  if (!settings.enabled || !settings.content.trim()) return undefined;
  const ctx = drawing(width, height);
  const [cols, rows] = { low: [3, 3], medium: [4, 4], high: [5, 6] }[settings.density];
  ctx.font = `600 ${settings.fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = settings.color;
  ctx.globalAlpha = settings.opacity;
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      ctx.save();
      ctx.translate(col * width / (cols - 1), row * height / (rows - 1));
      ctx.rotate(settings.rotation * Math.PI / 180);
      ctx.fillText(settings.content, 0, 0);
      ctx.restore();
    }
  }
  return fixedPage(await pngBytes(ctx.canvas), 1);
}

export async function portrait(paper: HTMLElement) {
  const photo = paper.querySelector<HTMLImageElement>('.personal-photo img');
  if (!photo) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = photo.src;
  await img.decode();
  const frame = photo.parentElement!;
  const w = frame.offsetWidth || 90;
  const h = frame.offsetHeight || 120;
  const ctx = drawing(w, h);
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = img.naturalWidth * scale;
  const sh = img.naturalHeight * scale;
  const radius = getComputedStyle(frame).borderTopLeftRadius;
  ctx.roundRect(0, 0, w, h, radius.endsWith('%') ? Math.min(w, h) / 2 : parseFloat(radius) || 0);
  ctx.clip();
  ctx.drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh);
  const rect = frame.getBoundingClientRect();
  const page = paper.getBoundingClientRect();
  const x = rect.left - page.left;
  return { data: await pngBytes(ctx.canvas), w, h, left: x < paper.offsetWidth / 2, x, y: rect.top - page.top };
}

function contactIconOffset(svg: SVGSVGElement, height: number) {
  const label = svg.nextElementSibling ?? svg.parentElement!;
  const fontSize = parseFloat(getComputedStyle(label).fontSize) || height;
  // Word places the bottom of an inline image on the baseline. The visual
  // center of digits and CJK text sits approximately 0.35 em above it.
  // Convert CSS pixels to points, rounding to Word's half-point increments.
  return Math.round((fontSize * 0.35 - height / 2) * 1.5) / 2;
}

export async function renderIcons(paper: HTMLElement) {
  const icons = new Map<Element, ImageRun>();
  const elements = paper.querySelectorAll<SVGSVGElement>('[data-page-section] svg');
  await Promise.all(Array.from(elements, async svg => {
    const glyph = svg.getBoundingClientRect();
    if (!glyph.width || !glyph.height) return;
    // Section SVGs have white strokes. The surrounding span supplies the
    // theme-colored circle, which serializing the SVG alone would discard.
    const badge = svg.closest<HTMLElement>('.section-header-icon');
    const frame = badge?.getBoundingClientRect() ?? glyph;
    const { width: w, height: h } = frame;
    const ctx = drawing(w, h);
    if (badge) {
      ctx.fillStyle = getComputedStyle(badge).backgroundColor;
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.style.color = getComputedStyle(svg).color;
    clone.setAttribute('width', String(glyph.width * 2));
    clone.setAttribute('height', String(glyph.height * 2));
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    await img.decode();
    ctx.drawImage(img, glyph.left - frame.left, glyph.top - frame.top, glyph.width, glyph.height);
    const offset = badge ? -Math.round(h / 6)
      : svg.closest('[data-page-section="personal"]') ? contactIconOffset(svg, h) : 0;
    icons.set(svg, new ImageRun({
      type: 'png', data: await pngBytes(ctx.canvas), transformation: { width: w, height: h },
      run: offset ? { position: `${offset}pt` } : undefined,
    }));
  }));
  return icons;
}
