import {
  AlignmentType, BorderStyle, convertMillimetersToTwip as mm, Document, ExternalHyperlink,
  HeadingLevel, ImageRun, LineRuleType, Packer, Paragraph, Table, TableBorders, TableCell,
  TableLayoutType, TableRow, TextRun, WidthType, type ParagraphChild,
} from 'docx';
import { getFontStack } from '../../config/fonts';
import { resolveThemeColor, type ThemeSettings } from '../../types/resume';
import { removeDiagnosisMarks, removeExportExcluded } from '../exportHTML/domStyles';
import { isSafeLinkUrl } from '../markdown/editableHtml';
import { a4Size, portrait, renderIcons, watermarkHeader } from './images';

type Block = Paragraph | Table;
type Column = { width: number; children: Block[]; fill?: string; inset?: number };

function columns(cells: Column[]) {
  return new Table({
    layout: TableLayoutType.FIXED,
    width: { size: cells.reduce((sum, c) => sum + c.width, 0), type: WidthType.DXA },
    columnWidths: cells.map(c => c.width),
    borders: TableBorders.NONE,
    rows: [new TableRow({
      children: cells.map(({ width, children, fill, inset = 0 }) => new TableCell({
        width: { size: width, type: WidthType.DXA },
        shading: fill ? { fill } : undefined,
        margins: { left: inset, right: inset, top: 0, bottom: 0 },
        children: children.length ? children : [new Paragraph('')],
      })),
    })],
  });
}

function color(value: string) {
  if (!value || value === 'transparent' || value === 'rgba(0, 0, 0, 0)') return undefined;
  const channels = value.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!channels) return undefined;
  return channels.slice(1).map(n => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase();
}

const twips = (pixels: string) => Math.max(0, Math.round((parseFloat(pixels) || 0) * 15));

export async function editableDocument(snapshot: HTMLElement, theme: ThemeSettings) {
  // Each clipped page contains the same complete flow translated to its page offset.
  // Use it once, allowing Word to paginate when the user edits their text.
  const paper = snapshot.querySelector<HTMLElement>('.resume-paper');
  if (!paper) throw new Error('Missing resume preview');
  removeExportExcluded(paper);
  removeDiagnosisMarks(paper);
  paper.querySelectorAll('[data-section-hidden="true"], .no-print, [hidden]').forEach(el => el.remove());
  const flow = paper.querySelector<HTMLElement>('[data-page-flow-root]');
  if (!flow) throw new Error('Missing resume content');
  const sidebar = flow.querySelector<HTMLElement>('aside');
  const main = flow.querySelector<HTMLElement>('main');
  const accent = resolveThemeColor(theme).slice(1);
  const font = getFontStack(theme.typography.fontFamily).split(',')[0].replace(/'/g, '');
  const [icons, photo, headers] = await Promise.all([
    renderIcons(paper),
    flow.querySelector('[data-page-section="personal"]') ? portrait(paper) : undefined,
    watermarkHeader(theme.watermark),
  ]);

  function text(value: string, el: Element) {
    const style = getComputedStyle(el);
    const size = parseFloat(style.fontSize) || theme.typography.bodyFontSize;
    return new TextRun({
      // XML 1.0 does not allow control characters pasted from other editors.
      text: value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''), // eslint-disable-line no-control-regex
      font, size: Math.round(size * 1.5),
      bold: Number(style.fontWeight) >= 600 || style.fontWeight === 'bold' || !!el.closest('strong,b'),
      italics: style.fontStyle === 'italic' || !!el.closest('i,em'),
      underline: style.textDecorationLine?.includes('underline') || el.closest('u,a') ? {} : undefined,
      color: color(style.color) ?? '333333',
    });
  }

  function inline(el: Element): ParagraphChild[] {
    const runs: ParagraphChild[] = [];
    const contactRow = el.matches('.flex-wrap') && el.closest('[data-page-section="personal"]');
    for (const node of el.childNodes) {
      if (node instanceof Text) {
        if (node.data) runs.push(text(node.data, el));
        continue;
      }
      if (!(node instanceof Element) || getComputedStyle(node).display === 'none') continue;
      const icon = icons.get(node);
      if (icon) {
        runs.push(icon, text(' ', el));
      } else if (node.matches('br')) {
        runs.push(new TextRun({ break: 1 }));
      } else if (node.matches('a') && isSafeLinkUrl(node.getAttribute('href') ?? '')) {
        runs.push(new ExternalHyperlink({ link: node.getAttribute('href')!, children: inline(node) }));
      } else if (node instanceof HTMLElement) {
        if (runs.length && (contactRow || node.hasAttribute('data-entry-title-secondary'))) runs.push(text('  ', el));
        runs.push(...inline(node));
      }
    }
    return runs;
  }

  function paragraph(el: HTMLElement, align?: 'left' | 'center' | 'right') {
    const style = getComputedStyle(el);
    const heading = el.matches('.section-header, h2, h3, h4, h5, h6');
    const name = el.matches('h1');
    const title = el.matches('.section-header');
    const fill = color(style.backgroundColor) || (title && color(style.color) === 'FFFFFF' ? accent : undefined);
    const alignment = align ?? (style.justifyContent === 'center' || style.textAlign === 'center'
      ? 'center' : style.justifyContent === 'flex-end' || style.textAlign === 'right' ? 'right' : 'left');
    const runs = inline(el);
    if (el.matches('ol > li')) {
      const number = Array.from(el.parentElement!.children).indexOf(el) + 1;
      runs.unshift(text(number + '. ', el));
    }
    const line = twips(style.lineHeight);
    return new Paragraph({
      children: runs,
      alignment,
      heading: name ? HeadingLevel.TITLE : heading ? HeadingLevel.HEADING_1 : undefined,
      keepNext: heading || name,
      bullet: el.matches('ul.list-disc > li') ? { level: 0 } : undefined,
      shading: fill ? { fill } : undefined,
      border: title && !fill ? { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent, space: 2 } } : undefined,
      spacing: {
        before: Math.max(twips(style.marginTop), heading ? 100 : 0),
        after: Math.max(twips(style.marginBottom), heading ? 70 : 20),
        line: line || Math.round(theme.typography.lineSpacing * 240),
        lineRule: line ? LineRuleType.AT_LEAST : LineRuleType.AUTO,
      },
    });
  }

  function entry(el: HTMLElement, width: number) {
    const fields = Array.from(el.children) as HTMLElement[];
    const third = Math.round(width / 3);
    const dateWidth = fields.length === 3 ? third : Math.min(Math.round(width * 0.42), mm(49));
    return columns(fields.map((field, i) => {
      const last = i === fields.length - 1;
      const parts = last && field.childElementCount ? Array.from(field.children) as HTMLElement[] : [field];
      return {
        width: last ? dateWidth : i === 1 ? third : width - dateWidth - (fields.length === 3 ? third : 0),
        children: parts.map(part => paragraph(part, last ? 'right' : i ? 'center' : 'left')),
      };
    }));
  }

  function blocks(el: HTMLElement, width: number): Block[] {
    if (el.matches('.personal-photo, img, [aria-hidden="true"]') || getComputedStyle(el).display === 'none') return [];
    if (el.matches('.entry-title-row, [data-section="honors"][data-page-entry]')) return [entry(el, width)];
    const row = el.matches('.section-header, h1, h2, [data-page-atom], .flex-wrap, .azure-sidebar-contact-item, .left-sidebar-two-column-contact-item');
    const children = Array.from(el.children).filter((child): child is HTMLElement => child instanceof HTMLElement);
    if (row || !children.some(child => child.matches('div, ul, ol, li, p, h1, h2, [data-page-atom]'))) {
      return el.textContent?.trim() ? [paragraph(el)] : [];
    }
    return children.flatMap(child => blocks(child, width));
  }

  function sectionBlocks(parent: HTMLElement, width: number): Block[] {
    return Array.from(parent.querySelectorAll<HTMLElement>('[data-page-section]')).flatMap((section): Block[] => {
      if (section.dataset.pageSection !== 'personal') return blocks(section, width);
      const banner = theme.layoutId === 'blue-banner-icons' ? accent : undefined;
      if (!photo && !banner) return blocks(section, width);
      const inset = banner ? mm(3) : 0;
      const picWidth = photo ? Math.min(Math.round(photo.w * 15), sidebar ? width : Math.round(width / 3)) : 0;
      const pic = photo && new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new ImageRun({
          type: 'png', data: photo.data,
          transformation: { width: picWidth / 15, height: picWidth / 15 * photo.h / photo.w },
        })],
      });
      if (sidebar) return [...(pic ? [pic] : []), ...blocks(section, width)];
      const infoWidth = width - (pic ? picWidth + mm(3) : 0);
      const info = { width: infoWidth, children: blocks(section, infoWidth - 2 * inset), fill: banner, inset };
      if (!pic) return [columns([info])];
      const image = { width: width - infoWidth, children: [pic], fill: banner };
      return [columns(photo.left ? [image, info] : [info, image])];
    });
  }

  const vertical = mm(theme.pageMargin);
  const horizontal = sidebar ? 0 : vertical;
  const children = sidebar && main ? [columns([
    { width: mm(52), inset: mm(4), fill: theme.layoutId === 'azure-sidebar' ? accent : 'EEF3FB', children: sectionBlocks(sidebar, mm(44)) },
    { width: mm(158), inset: mm(9), children: sectionBlocks(main, mm(140)) },
  ])] : sectionBlocks(flow, mm(210) - 2 * horizontal);

  return new Document({
    sections: [{
      properties: { page: {
        size: a4Size,
        margin: { top: vertical, bottom: vertical, left: horizontal, right: horizontal, header: 0, footer: 0 },
      } },
      headers, children,
    }],
  });
}

export async function exportEditableWord(snapshot: HTMLElement, theme: ThemeSettings) {
  return Packer.toBlob(await editableDocument(snapshot, theme));
}
