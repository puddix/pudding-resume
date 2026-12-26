import {
  AlignmentType, BorderStyle, convertMillimetersToTwip as mm, Document, ExternalHyperlink,
  HeightRule,
  HeadingLevel, HorizontalPositionRelativeFrom, ImageRun, LineRuleType, Packer, Paragraph, Table, TableBorders, TableCell,
  TableLayoutType, TableRow, Tab, TabStopType, TextRun, VerticalAlign, VerticalPositionRelativeFrom, WidthType, type ParagraphChild,
} from 'docx';
import { ShapeRun } from 'docx/shapes';
import { getFontStack } from '../../config/fonts';
import { resolveThemeColor, type ThemeSettings } from '../../types/resume';
import { removeDiagnosisMarks, removeExportExcluded } from '../exportHTML/domStyles';
import { isSafeLinkUrl } from '../markdown/editableHtml';
import { a4Size, pageHeader, portrait, renderIcons, sidebarWidthMm, tealRibbon, tealWave } from './images';

type Block = Paragraph | Table;
type Column = { width: number; children: Block[]; fill?: string; inset?: number; right?: number };

function columns(cells: Column[], keepTogether = false, banner?: { margin: number; minHeight: number }) {
  return new Table({
    layout: TableLayoutType.FIXED,
    width: { size: cells.reduce((sum, c) => sum + c.width, 0), type: WidthType.DXA },
    indent: banner && { size: -banner.margin, type: WidthType.DXA },
    columnWidths: cells.map(c => c.width),
    borders: TableBorders.NONE,
    rows: [new TableRow({
      cantSplit: keepTogether,
      height: banner && { value: banner.minHeight, rule: HeightRule.ATLEAST },
      children: cells.map(({ width, children, fill, inset = 0, right = inset }) => new TableCell({
        width: { size: width, type: WidthType.DXA },
        verticalAlign: banner && VerticalAlign.CENTER,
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
  const monochromeHeaderFill = accent.match(/.{2}/g)!.map(channel =>
    Math.round(255 * 0.91 + parseInt(channel, 16) * 0.09).toString(16).padStart(2, '0'),
  ).join('').toUpperCase();
  const lightSidebar = theme.layoutId === 'left-sidebar-two-column';
  const sidebarFill = sidebar && main ? (lightSidebar ? 'EEF3FB' : accent) : undefined;
  const vertical = mm(theme.pageMargin);
  const sideInset = sidebar ? twips(getComputedStyle(sidebar).paddingLeft) || mm(6.5) : 0;
  const teal = theme.layoutId === 'teal-ribbon-wave';
  const contentWidth = a4Size.width - 2 * vertical;
  const ribbons = new Map<HTMLElement, ImageRun>();
  const ribbonHeight = mm(7.3);
  const ribbonBefore = mm(4.5);
  const [font, icons, photo, headers, wave] = await Promise.all([
    editableFont(theme.typography.fontFamily),
    renderIcons(paper),
    flow.querySelector('[data-page-section="personal"]') ? portrait(paper) : undefined,
    pageHeader(theme.watermark, sidebarFill),
    teal ? tealWave(accent) : undefined,
    teal && Promise.all(Array.from(flow.querySelectorAll<HTMLElement>('.section-header'), async el => {
      // The measured span already includes both sides of the CSS padding.
      const label = el.querySelector<HTMLElement>(':scope > span:last-child');
      const measured = label?.getBoundingClientRect().width || 0;
      const labelWidth = Math.min(contentWidth, Math.max(mm(28), measured * 15));
      ribbons.set(el, await tealRibbon(accent, contentWidth / 15, labelWidth / 15, ribbonHeight / 15, ribbonBefore));
    })),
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
    const contactRow = teal && el.matches('.flex-wrap') && !!el.closest('[data-page-section="personal"]');
    const fill = (title && theme.layoutId === 'monochrome-rings' ? monochromeHeaderFill : color(style.backgroundColor))
      || (title && color(style.color) === 'FFFFFF' ? accent : undefined);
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
      heading: teal && name ? undefined : name ? HeadingLevel.TITLE : heading ? HeadingLevel.HEADING_1 : undefined,
      keepNext: teal ? undefined : heading || name,
      shading: fill ? { fill } : undefined,
      tabStops: gap ? [{ type: TabStopType.LEFT, position: inset + Math.round(barWidth * 15) + gap }] : undefined,
      indent: contactRow ? { left: mm(2.5), right: mm(2.5) } : inset ? { firstLine: inset } : sideRule || (inSidebar && lightSidebar && !el.closest('[data-page-section="personal"]'))
        ? { right: mm(8) } : undefined,
      border: paddedBar ? {
        top: paddingBorder(style.paddingTop), bottom: paddingBorder(style.paddingBottom),
      } : underline ? { bottom: {
        style: BorderStyle.SINGLE, size: sideRule ? 9 : 6, color: accent,
        space: sidebar ? Math.round(twips(style.paddingBottom) / 20) : 2,
      } } : undefined,
      spacing: {
        before: Math.max(twips(style.marginTop), gaps.before, startGap, heading && !sidebar ? 100 : 0),
        after: Math.max(twips(style.marginBottom), gaps.after, contactRow ? mm(1.2) : 0, heading ? 70 : 20) + (sidebar && underline ? twips(style.paddingBottom) : 0),
        line: contactRow ? Math.max(line, mm(5.5)) : line || Math.round(theme.typography.lineSpacing * 240),
        lineRule: line ? (teal ? LineRuleType.EXACT : LineRuleType.AT_LEAST) : LineRuleType.AUTO,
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
    const ribbon = ribbons.get(el);
    if (ribbon) {
      const label = el.querySelector<HTMLElement>(':scope > span:last-child') ?? el;
      return [new Paragraph({
        children: [ribbon, text(label.textContent?.trim() || '', label)],
        indent: { left: mm(4.5) },
        spacing: {
          before: ribbonBefore, after: twips(getComputedStyle(el).marginBottom) || mm(3.2),
          line: ribbonHeight, lineRule: LineRuleType.EXACT,
        },
      })];
    }
    if (theme.layoutId === 'monochrome-rings' && el.matches('.section-header')) {
      const bar = el.querySelector<HTMLElement>(':scope > .section-header-bar');
      const titleNode = Array.from(el.children).find(child => child !== bar) as HTMLElement | undefined;
      const title = titleNode?.textContent?.trim() || '';
      const style = getComputedStyle(el);
      const barWidth = mm(1.1);
      const titleInset = mm(5);
      const titleParagraph = new Paragraph({
        children: [text(title, titleNode ?? el)],
        spacing: { before: 0, after: 0, line: twips(style.lineHeight) || 240, lineRule: LineRuleType.AT_LEAST },
        keepNext: true,
      });
      const gapWidth = titleInset - barWidth;
      const available = Math.max(1, width - titleInset);
      return [new Table({
        layout: TableLayoutType.FIXED,
        width: { size: width, type: WidthType.DXA },
        columnWidths: [barWidth, gapWidth, available],
        borders: TableBorders.NONE,
        rows: [new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: barWidth, type: WidthType.DXA },
              shading: { fill: accent },
              margins: { top: 0, bottom: 0, left: 0, right: 0 },
              verticalAlign: VerticalAlign.CENTER,
              children: [new Paragraph({ text: '', spacing: { before: 0, after: 0, line: twips(style.lineHeight) || 240, lineRule: LineRuleType.AT_LEAST } })],
            }),
            new TableCell({
              width: { size: gapWidth, type: WidthType.DXA },
              shading: { fill: monochromeHeaderFill },
              margins: { top: 0, bottom: 0, left: 0, right: 0 },
              verticalAlign: VerticalAlign.CENTER,
              children: [new Paragraph({ text: '', spacing: { before: 0, after: 0, line: twips(style.lineHeight) || 240, lineRule: LineRuleType.AT_LEAST } })],
            }),
            new TableCell({
              width: { size: available, type: WidthType.DXA },
              shading: { fill: monochromeHeaderFill },
              margins: { top: mm(0.5), bottom: mm(0.5), left: 0, right: mm(4) },
              verticalAlign: VerticalAlign.CENTER,
              children: [titleParagraph],
            }),
          ],
        })],
      })];
    }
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
      // Keep the 2px rule outside the photo table so it spans the full text width.
      const divider = theme.layoutId === 'centerline' ? [new Paragraph({
        border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: accent, space: 0 } },
        spacing: { before: 0, line: mm(4), lineRule: LineRuleType.EXACT, after: mm(4) },
        keepNext: true,
      })] : [];
      if (teal || (!photo && !banner)) return [...blocks(section, width), ...divider];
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
      if (banner) {
        // Extend the shaded row through both margins. Matching side columns
        // keep the profile centered on the sheet even with a portrait.
        const slot = pic ? picWidth + mm(3) : 0;
        const cells: Column[] = [{
          width: a4Size.width - 2 * slot, fill: banner, inset: vertical,
          children: blocks(section, width - 2 * slot),
        }];
        if (photo && pic) {
          cells[0].width -= 2 * vertical;
          cells[0].inset = 0;
          const side = { width: vertical + slot, fill: banner };
          cells.unshift({ ...side, inset: vertical, right: mm(3), children: photo.left ? [pic] : [] });
          cells.push({ ...side, inset: mm(3), right: vertical, children: photo.left ? [] : [pic] });
        }
        // Anchor the top bleed in the body so it only appears on page one.
        const top = new Paragraph({
          keepNext: true,
          spacing: { before: 0, after: 0, line: 20, lineRule: LineRuleType.EXACT },
          children: [new ShapeRun({
            type: 'rectangle', fill: banner, line: 'none',
            transformation: { width: a4Size.width / 15, height: (vertical + mm(2)) / 15 },
            floating: {
              horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
              verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
              behindDocument: true, allowOverlap: true,
            },
          })],
        });
        const minHeight = Math.max(mm(35), Math.round((photo?.h ?? 0) * 15) + mm(5));
        return [top, columns(cells, true, { margin: vertical, minHeight }),
          new Paragraph({ spacing: { before: 0, after: 0, line: mm(4), lineRule: LineRuleType.EXACT } })];
      }
      const infoWidth = width - (pic ? picWidth + mm(3) : 0);
      const info = { width: infoWidth, children: blocks(section, infoWidth) };
      if (!pic) return [columns([info])];
      const image = { width: width - infoWidth, children: [pic] };
      return [columns(photo.left ? [image, info] : [info, image]), ...divider];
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
  const children = sidebar && main ? [sidebarTable(sidebar, main)] : sectionBlocks(flow, contentWidth);
  if (wave) {
    const layers = [wave];
    // Page offsets use EMUs, while paragraph spacing uses twips.
    const top = photo && photo.y > 0 ? photo.y : mm(5) / 15;
    if (photo) {
      layers.push(new ImageRun({
        type: 'png', data: photo.data, transformation: { width: photo.w, height: photo.h },
        floating: {
          horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: Math.round((a4Size.width / 15 - photo.w) * 9525 / 2) },
          verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: Math.round(top * 9525) },
          allowOverlap: true,
        },
      }));
    }
    const profileTop = Math.max(mm(28), photo ? Math.round((top + photo.h) * 15) + mm(4) : 0);
    children.unshift(new Paragraph({
      children: layers,
      spacing: { before: 0, after: 0, line: Math.max(20, profileTop - vertical), lineRule: LineRuleType.EXACT },
    }));
  }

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
