import {
  AlignmentType, BorderStyle, convertMillimetersToTwip as mm, Document, ExternalHyperlink,
  HeadingLevel, ImageRun, LineRuleType, Packer, Paragraph, Table, TableBorders, TableCell,
  TableLayoutType, TableRow, Tab, TabStopType, TextRun, WidthType, type ParagraphChild,
} from 'docx';
import { ShapeRun } from 'docx/shapes';
import { getFontStack } from '../../config/fonts';
import { resolveThemeColor, type ThemeSettings } from '../../types/resume';
import { removeDiagnosisMarks, removeExportExcluded } from '../exportHTML/domStyles';
import { isSafeLinkUrl } from '../markdown/editableHtml';
import { a4Size, pageHeader, portrait, renderIcons, sidebarWidthMm } from './images';

type Block = Paragraph | Table;
type Column = { width: number; children: Block[]; fill?: string; inset?: number; right?: number };

function columns(cells: Column[], keepTogether = false) {
  return new Table({
    layout: TableLayoutType.FIXED,
    width: { size: cells.reduce((sum, c) => sum + c.width, 0), type: WidthType.DXA },
    columnWidths: cells.map(c => c.width),
    borders: TableBorders.NONE,
    rows: [new TableRow({
      cantSplit: keepTogether,
      children: cells.map(({ width, children, fill, inset = 0, right = inset }) => new TableCell({
        width: { size: width, type: WidthType.DXA },
        shading: fill ? { fill } : undefined,
        margins: { left: inset, right, top: 0, bottom: 0 },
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

// Word cannot use the preview's downloaded web fonts or a CSS fallback list.
async function editableFont(id: string) {
  const families = getFontStack(id).split(',').map(name => name.trim().replace(/'/g, ''));
  if (typeof FontFace !== 'undefined') {
    for (const family of families) {
      if (family === 'sans-serif' || family === 'serif') break;
      try {
        await new FontFace('WordExportProbe', `local("${family}")`).load();
        return family;
      } catch {
        // Local font access can also be limited by browser privacy settings.
      }
    }
  }
  return families[0];
}

// The preview uses grid gaps and wrapper margins which disappear when its
// contents are flattened into Word paragraphs.
function sidebarSpacing(el: HTMLElement, title: boolean, entryField: boolean) {
  const block = el.matches('h2') && el.closest('.left-sidebar-two-column-sidebar-block, .azure-sidebar-block');
  const section = title && el.closest('[data-page-section]');
  const group = el.matches('li:last-child') && el.closest('[data-page-entry]');
  const row = entryField && el.closest('.entry-title-row');
  return {
    before: Math.max(
      block ? twips(getComputedStyle(block).marginTop) : 0,
      !entryField && el.previousElementSibling && el.parentElement ? twips(getComputedStyle(el.parentElement).rowGap) : 0,
      section && section.closest('[data-animated-section]')?.previousElementSibling ? twips(getComputedStyle(section).marginBottom) : 0,
    ),
    after: group ? twips(getComputedStyle(group).marginBottom) : row ? twips(getComputedStyle(row).marginBottom) : 0,
  };
}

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
  const lightSidebar = theme.layoutId === 'left-sidebar-two-column';
  const sidebarFill = sidebar && main ? (lightSidebar ? 'EEF3FB' : accent) : undefined;
  const vertical = mm(theme.pageMargin);
  const sideInset = sidebar ? twips(getComputedStyle(sidebar).paddingLeft) || mm(6.5) : 0;
  const [font, icons, photo, headers] = await Promise.all([
    editableFont(theme.typography.fontFamily),
    renderIcons(paper),
    flow.querySelector('[data-page-section="personal"]') ? portrait(paper) : undefined,
    pageHeader(theme.watermark, sidebarFill),
  ]);
  // Word applies the tallest cell's top margin to the entire row. Keep the
  // sidebar's extra space on its first paragraph so the main column stays put.
  const sideTop = photo ? Math.round(photo.y * 15) : sidebar ? twips(getComputedStyle(sidebar).paddingTop) : 0;
  const sideBefore = Math.max(0, sideTop - vertical);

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
    const inSidebar = sidebar?.contains(el);
    // The preview bar is an empty CSS box, so inline() has no text or SVG to copy.
    const bar = title ? el.querySelector(':scope > .section-header-bar') : null;
    const barStyle = bar && getComputedStyle(bar);
    const barTitle = barStyle && barStyle.display !== 'none' && barStyle.visibility !== 'hidden';
    const paddedBar = barTitle && fill && !inSidebar;
    const inset = paddedBar ? twips(style.paddingLeft) : 0;
    const gap = paddedBar ? twips(style.columnGap) : 0;
    const barWidth = parseFloat(barStyle?.width ?? '') || 4;
    const line = twips(style.lineHeight);
    // Word's minimum line box for bold Microsoft YaHei is about 1.7em.
    const extraLeading = font === 'Microsoft YaHei' && line
      ? Math.max(0, twips(style.fontSize) * 1.7 - line) : 0;
    // Word paragraph spacing sits outside the shading. Extend the fill with
    // matching borders to keep the padding inside the heading background.
    function paddingBorder(padding: string) {
      const size = Math.round((twips(padding) - extraLeading / 2) * 8 / 20);
      return size >= 2 ? { style: BorderStyle.SINGLE, size, color: fill, space: 0 } : undefined;
    }
    if (barTitle) {
      runs.unshift(new ShapeRun({
        type: 'roundedRectangle', adjustments: { cornerRadius: 50 },
        transformation: { width: barWidth, height: parseFloat(barStyle.height) || 18 },
        fill: color(barStyle.backgroundColor) ?? accent, line: 'none', run: { position: '-3pt' },
      }), gap ? new TextRun({ children: [new Tab()] }) : text('  ', el));
    }
    const sideRule = inSidebar && lightSidebar && (title || el.matches('h2'));
    const underline = sideRule || (title && !fill && !barTitle);
    const gaps = sidebar ? sidebarSpacing(el, title, !!align) : { before: 0, after: 0 };
    const startGap = inSidebar && name && !photo ? sideBefore : 0;
    if (el.matches('ol > li')) {
      const number = Array.from(el.parentElement!.children).indexOf(el) + 1;
      runs.unshift(text(number + '. ', el));
    }
    return new Paragraph({
      children: runs,
      alignment,
      heading: name ? HeadingLevel.TITLE : heading ? HeadingLevel.HEADING_1 : undefined,
      keepNext: heading || name,
      shading: fill ? { fill } : undefined,
      tabStops: gap ? [{ type: TabStopType.LEFT, position: inset + Math.round(barWidth * 15) + gap }] : undefined,
      indent: inset ? { firstLine: inset } : sideRule || (inSidebar && lightSidebar && !el.closest('[data-page-section="personal"]'))
        ? { right: mm(8) } : undefined,
      border: paddedBar ? {
        top: paddingBorder(style.paddingTop), bottom: paddingBorder(style.paddingBottom),
      } : underline ? { bottom: {
        style: BorderStyle.SINGLE, size: sideRule ? 9 : 6, color: accent,
        space: sidebar ? Math.round(twips(style.paddingBottom) / 20) : 2,
      } } : undefined,
      spacing: {
        before: Math.max(twips(style.marginTop), gaps.before, startGap, heading && !sidebar ? 100 : 0),
        after: Math.max(twips(style.marginBottom), gaps.after, heading ? 70 : 20) + (sidebar && underline ? twips(style.paddingBottom) : 0),
        line: line || Math.round(theme.typography.lineSpacing * 240),
        lineRule: line ? LineRuleType.AT_LEAST : LineRuleType.AUTO,
      },
    });
  }

  function entry(el: HTMLElement, width: number) {
    const fields = Array.from(el.children) as HTMLElement[];
    const third = Math.round(width / 3);
    const date = fields.pop()!;
    const measured = sidebar && date.getBoundingClientRect().width;
    const dateWidth = fields.length === 2 ? third : Math.min(
      Math.round(width * 0.42), measured ? Math.round(measured * 15) + mm(4) : mm(49),
    );
    const parts = date.childElementCount ? Array.from(date.children) as HTMLElement[] : [date];
    const dateCell = { width: dateWidth, children: parts.map(part => paragraph(part, 'right')) };
    // The compact preview wraps a long employer, keeping the role and
    // dates alongside its first line. Give the role its own cell in this case.
    const primary = fields[0]?.querySelector<HTMLElement>('[data-entry-title-primary]');
    const secondary = fields[0]?.querySelector<HTMLElement>('[data-entry-title-secondary]');
    if (sidebar && fields.length === 1 && primary && secondary && primary.offsetHeight > secondary.offsetHeight * 1.5) {
      const roleWidth = Math.min(Math.round(secondary.offsetWidth * 15) + mm(3), Math.round((width - dateWidth) * 0.6));
      return columns([
        { width: width - roleWidth - dateWidth, right: mm(2), children: [paragraph(primary, 'left')] },
        { width: roleWidth, children: [paragraph(secondary, 'left')] },
        dateCell,
      ], true);
    }
    const cells = fields.map((field, i) => ({
      width: i === 1 ? third : width - dateWidth - (fields.length === 2 ? third : 0),
      children: [paragraph(field, i ? 'center' : 'left')],
    }));
    return columns([...cells, dateCell], !!sidebar);
  }

  function blocks(el: HTMLElement, width: number): Block[] {
    if (el.matches('.personal-photo, img, [aria-hidden="true"]') || getComputedStyle(el).display === 'none') return [];
    if (el.matches('.entry-title-row, [data-section="honors"][data-page-entry]')) return el.childElementCount ? [entry(el, width)] : [];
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
      const photoSlot = section.querySelector('.azure-sidebar-photo, .left-sidebar-two-column-photo');
      const pic = photo && new Paragraph({
        alignment: sidebar ? AlignmentType.LEFT : AlignmentType.CENTER,
        indent: sidebar ? { left: Math.max(0, Math.min(width - picWidth, Math.round(photo.x * 15) - sideInset)) } : undefined,
        spacing: sidebar ? { before: sideBefore, after: photoSlot ? twips(getComputedStyle(photoSlot).marginBottom) : mm(7) } : undefined,
        keepNext: !!sidebar,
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

  const horizontal = sidebar ? 0 : vertical;
  function sidebarTable(side: HTMLElement, body: HTMLElement) {
    const width = mm(sidebarWidthMm);
    const mainWidth = a4Size.width - width;
    const style = getComputedStyle(body);
    const inset = twips(style.paddingLeft) || mm(9);
    const right = twips(style.paddingRight) || mm(lightSidebar ? 11 : 8);
    return columns([
      { width, inset: sideInset, right: 0, fill: sidebarFill,
        children: sectionBlocks(side, width - sideInset) },
      { width: mainWidth, inset, right, children: sectionBlocks(body, mainWidth - inset - right) },
    ]);
  }
  const children = sidebar && main ? [sidebarTable(sidebar, main)] : sectionBlocks(flow, mm(210) - 2 * horizontal);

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
