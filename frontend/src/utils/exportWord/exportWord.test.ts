import { describe, expect, it, vi } from 'vitest';
import { Document, Packer } from 'docx';
import JSZip from 'jszip';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderMarkdownContent } from '../markdown/render';
import { DEFAULT_THEME } from '../../types/resume';
import { editableDocument } from './editable';
import * as images from './images';

async function unpack(doc: Document) {
  const zip = await JSZip.loadAsync(await Packer.toBuffer(doc));
  const xml = await zip.file('word/document.xml')!.async('string');
  const parsed = new DOMParser().parseFromString(xml, 'application/xml');
  expect(parsed.querySelector('parsererror')).toBeNull();
  return { xml, zip, parsed, text: Array.from(parsed.getElementsByTagName('w:t'), node => node.textContent).join('') };
}

function preview(body: string) {
  const snapshot = document.createElement('div');
  snapshot.innerHTML = `<div class="resume-paper"><div data-page-flow-root>${body}</div></div>`.repeat(2);
  return snapshot;
}

const theme = { ...DEFAULT_THEME, watermark: { ...DEFAULT_THEME.watermark, enabled: false } };

describe('Word resume export', () => {
  it.each([true, false])('places the centerline divider below the entire profile (photo: %s)', async withPhoto => {
    const snapshot = preview(`
      <div data-page-section="personal"><h1>Name</h1></div>
      <div data-page-section="education"><div class="section-header">Education</div></div>`);
    const portrait = vi.spyOn(images, 'portrait').mockResolvedValue(withPhoto ? {
      data: new Uint8Array([1]), w: 90, h: 120, left: false, x: 600, y: 0,
    } : undefined);
    try {
      const { parsed } = await unpack(await editableDocument(snapshot, {
        ...theme, layoutId: 'centerline', themeColor: '#248F83',
      }));
      const [profile, divider, heading] = parsed.getElementsByTagName('w:body')[0].children;
      expect(profile.localName).toBe(withPhoto ? 'tbl' : 'p');
      expect(profile.textContent).toContain('Name');
      expect(divider.localName).toBe('p');
      const border = divider.getElementsByTagName('w:bottom')[0];
      expect(border?.getAttribute('w:sz')).toBe('12');
      expect(border.getAttribute('w:color')).toBe('248F83');
      expect(heading.textContent).toBe('Education');
    } finally {
      portrait.mockRestore();
    }
  });


  it('exports the teal ribbon wave with centered portrait and compact editable section ribbons', async () => {
    const snapshot = preview(`
      <div data-page-section="personal">
        <div class="personal-photo"><img src="portrait.png"></div>
        <h1>郭亚婷</h1><div class="flex-wrap" style="font-size:14px;line-height:18px"><span>手机</span><span>邮箱</span></div><div class="flex-wrap" style="font-size:14px;line-height:18px"><span>电话</span><span>地址</span></div>
      </div>
      <div data-page-section="education"><div class="section-header"><span>教育经历</span></div></div>`);
    const portrait = vi.spyOn(images, 'portrait').mockResolvedValue({
      data: new Uint8Array([1]), w: 90, h: 90, left: false, x: 600, y: 20,
    });
    const context = {
      scale: vi.fn(), rect: vi.fn(), ellipse: vi.fn(), fill: vi.fn(),
      moveTo: vi.fn(), lineTo: vi.fn(), fillRect: vi.fn(),
    };
    const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
    const png = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(cb => cb({ arrayBuffer: async () => new ArrayBuffer(1) } as Blob));
    Object.assign(context, { canvas: document.createElement('canvas') });
    try {
      const { parsed, text } = await unpack(await editableDocument(snapshot, {
        ...theme, layoutId: 'teal-ribbon-wave', themeColor: '#248F83',
      }));
      expect(text).toContain('郭亚婷');
      expect(text).toContain('教育经历');
      const [wave, photo, ribbon] = parsed.getElementsByTagName('wp:anchor');
      expect(wave.getElementsByTagName('wp:posOffset')[0].textContent).toBe('0');
      expect(Number(wave.getElementsByTagName('wp:extent')[0].getAttribute('cy'))).toBeCloseTo(24 * 36000, -1);
      expect(photo.getElementsByTagName('wp:posOffset')[1].textContent).toBe(String(20 * 9525));
      expect(ribbon.getElementsByTagName('wp:positionV')[0].getAttribute('relativeFrom')).toBe('line');
      const spacing = Array.from(parsed.getElementsByTagName('w:p')).find(p => p.textContent?.includes('教育经历'))!.getElementsByTagName('w:spacing')[0];
      expect(Number(ribbon.getElementsByTagName('wp:posOffset')[1].textContent)).toBe(Number(spacing.getAttribute('w:before')) * 635);
      expect(parsed.getElementsByTagName('w:keepNext')).toHaveLength(0);
      const contactParagraphs = Array.from(parsed.getElementsByTagName('w:p'))
        .filter(p => /手机|电话/.test(p.textContent ?? ''));
      expect(contactParagraphs).toHaveLength(2);
      for (const contact of contactParagraphs) {
        const pPr = contact.getElementsByTagName('w:pPr')[0];
        const indent = pPr.getElementsByTagName('w:ind')[0];
        const rowSpacing = pPr.getElementsByTagName('w:spacing')[0];
        expect(Number(indent.getAttribute('w:left'))).toBeGreaterThan(0);
        expect(Number(indent.getAttribute('w:right'))).toBeGreaterThan(0);
        expect(Number(rowSpacing.getAttribute('w:line'))).toBeGreaterThan(300);
        expect(Number(rowSpacing.getAttribute('w:after'))).toBeGreaterThan(0);
      }
      expect(context.ellipse).toHaveBeenCalledOnce();
      expect(context.lineTo).toHaveBeenCalledTimes(3);
    } finally {
      portrait.mockRestore();
      canvas.mockRestore();
      png.mockRestore();
    }
  });

  it('exports the monochrome section title background and accent bar', async () => {
    const snapshot = preview(`
      <div data-page-section="education">
        <div class="section-header" style="background:transparent;color:#000">
          <span class="section-header-bar" style="display:block;width:4px;height:24px;background:#000"></span>
          <span>教育经历</span>
        </div>
      </div>`);
    const { parsed } = await unpack(await editableDocument(snapshot, {
      ...theme, layoutId: 'monochrome-rings', themeColor: '#000000',
    }));
    const row = parsed.getElementsByTagName('w:tr')[0];
    const cells = row.getElementsByTagName('w:tc');
    expect(cells).toHaveLength(3);
    expect(cells[0].getElementsByTagName('w:shd')[0]?.getAttribute('w:fill')).toBe('000000');
    expect(cells[0].getElementsByTagName('w:tcW')[0]?.getAttribute('w:w')).toBe('62');
    expect(cells[1].getElementsByTagName('w:shd')[0]?.getAttribute('w:fill')).toBe('E8E8E8');
    expect(cells[2].getElementsByTagName('w:shd')[0]?.getAttribute('w:fill')).toBe('E8E8E8');
    expect(cells[2].textContent).toContain('教育经历');
    expect(parsed.getElementsByTagName('wp:anchor').length).toBe(0);
  });

  it.each(['MiSans', 'Microsoft YaHei'])('chooses the available local font %s for editable text', async available => {
    vi.stubGlobal('FontFace', class {
      constructor(_name: string, private source: string) {}
      async load() {
        if (this.source !== `local("${available}")`) throw new Error('Missing font');
      }
    });
    try {
      const snapshot = preview(`<div data-page-section="education">
        <div class="section-header" style="background-color:#dbeafe;padding:6px 12px;font-size:16px;line-height:19.2px"><span
          class="section-header-bar"></span>教育经历</div></div>`);
      const { xml } = await unpack(await editableDocument(snapshot, {
        ...theme, typography: { ...theme.typography, fontFamily: 'misans' },
      }));
      expect(xml).toContain(`w:eastAsia="${available}"`);
      expect(xml).toMatch(new RegExp(`<w:top [^>]*w:sz="${available === 'MiSans' ? 36 : 12}"`));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('exports the visible skyveil title bar before editable custom heading text', async () => {
    const snapshot = preview(`
      <div data-page-section="custom-example">
        <div class="section-header" style="background-color:#dbeafe;padding:6px 12px;column-gap:8px;font-size:16px;line-height:19.2px"><span
          class="section-header-bar" style="width:4px;height:18px;background-color:#3b82f6"></span><span
          style="font-size:16px;font-weight:700;color:#3b82f6">自定义模块</span></div>
      </div>`);
    const { xml } = await unpack(await editableDocument(snapshot, { ...theme, layoutId: 'skyveil' }));
    expect(xml.match(/prst="roundRect"/g)).toHaveLength(1);
    expect(xml).toContain('<wp:extent cx="38100" cy="171450"');
    expect(xml).toContain('<a:srgbClr val="3B82F6"');
    expect(xml).toMatch(/prst="roundRect".*<w:tab\/>.*<w:b\/>.*<w:t[^>]*>自定义模块<\/w:t>/s);
    expect(xml).toContain('w:firstLine="180"');
    expect(xml).toContain('w:pos="360"');
    for (const edge of ['top', 'bottom']) {
      expect(xml).toMatch(new RegExp(`<w:${edge} (?=[^>]*w:sz="36")(?=[^>]*w:color="DBEAFE")`));
    }
  });

  it('matches built-in bullets without adding Word list indentation', async () => {
    const snapshot = preview(`
      <div data-page-section="custom">
        <ul class="list-none"><li data-page-atom><span class="resume-list-marker--bullet">• </span>Work</li></ul>
        ${renderToStaticMarkup(renderMarkdownContent('- **Skills**'))}
        <ol><li data-page-atom>Education</li></ol>
      </div>`);
    const { xml, text, parsed } = await unpack(await editableDocument(snapshot, theme));
    expect(text).toBe('• Work• Skills1. Education');
    expect(xml).not.toMatch(/<w:numPr|w:hanging=/);
    const bullets = Array.from(parsed.getElementsByTagName('w:r')).filter(run => run.textContent === '• ');
    expect(bullets).toHaveLength(2);
    expect(bullets[1].isEqualNode(bullets[0])).toBe(true);
    expect(xml).toContain('<w:b/>');
  });

  it.each([
    { iconSize: 16, fontSize: 12, position: '-3pt' },
    { iconSize: 16, fontSize: 14, position: '-2.5pt' },
    { iconSize: 14, fontSize: 14, position: '-1.5pt' },
  ])('aligns a $iconSize px contact icon with $fontSize px text and preserves the section badge', async ({ iconSize, fontSize, position }) => {
    const snapshot = preview(`
      <div data-page-section="personal"><div class="flex-wrap">
        <div><svg></svg><span style="font-size: ${fontSize}px">求职意向</span></div>
      </div></div>
      <div data-page-section="education"><div class="section-header">
        <span class="section-header-icon" style="background-color: #1e3a5f"><svg stroke="white"></svg></span><span>教育经历</span>
      </div></div>`);
    const paper = snapshot.querySelector('.resume-paper')!;
    const [contact, glyph] = paper.querySelectorAll('svg');
    const badge = paper.querySelector('.section-header-icon')!;
    contact.getBoundingClientRect = () => new DOMRect(0, 0, iconSize, iconSize);
    badge.getBoundingClientRect = () => new DOMRect(10, 30, 24, 24);
    glyph.getBoundingClientRect = () => new DOMRect(15, 35, 14, 14);

    const ctx = { scale: vi.fn(), ellipse: vi.fn(), fill: vi.fn(), drawImage: vi.fn(), fillStyle: '',
      canvas: { toBlob: (done: BlobCallback) => done({ arrayBuffer: async () => new ArrayBuffer(1) } as Blob) } };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    vi.stubGlobal('Image', class { async decode() {} });
    try {
      const { xml, text } = await unpack(await editableDocument(snapshot, theme));
      expect(ctx.fillStyle).toBe('rgb(30, 58, 95)');
      expect(ctx.ellipse).toHaveBeenCalledWith(12, 12, 12, 12, 0, 0, 2 * Math.PI);
      expect(ctx.fill).toHaveBeenCalledTimes(1);
      expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 5, 5, 14, 14);
      expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, iconSize, iconSize);
      expect(xml.match(/<w:position [^>]+>/g)).toEqual([
        `<w:position w:val="${position}"/>`,
        '<w:position w:val="-4pt"/>',
      ]);
      expect(xml).toContain('<wp:extent cx="228600" cy="228600"');
      expect(text).toContain('教育经历');
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  it('uses only one copy of the full flow, with formatting, links and no excluded content', async () => {
    const snapshot = preview(`
      <div data-section-hidden="true"><div data-page-section="skills">private</div></div>
      <div data-page-section="personal"><h1>陈一</h1><div class="flex-wrap"><span>email</span><span>phone</span></div></div>
      <div data-page-section="custom">
        <div class="section-header"><span>作品</span></div>
        <p data-page-atom><strong>设计</strong><br><a href="https://example.org/">项目</a></p>
        <p data-page-atom><span class="diagnosis-mark">C++ &amp; Go</span><span data-export-exclude>tool</span></p>
        <p data-page-atom><a href="javascript:alert(1)">plain</a></p>
      </div>`);
    const { xml, zip, text } = await unpack(await editableDocument(snapshot, theme));
    expect(text).toBe('陈一email  phone作品设计项目C++ & Goplain');
    expect(xml).toContain('<w:b/>');
    expect(xml).toContain('<w:br/>');
    expect(xml).toContain('<w:hyperlink');
    const rels = await zip.file('word/_rels/document.xml.rels')!.async('string');
    expect(rels).toContain('https://example.org/');
    expect(rels).not.toContain('javascript:');
  });

  it('keeps sidebar content and three-column entries as editable table cells', async () => {
    const snapshot = preview(`
      <aside><div data-page-section="skills"><p data-page-atom>SQL</p></div></aside>
      <main><div data-page-section="work"><div class="entry-title-row"><span>Company</span><span>Role</span><span>2025</span></div>
        <ul><li data-page-atom>Achievement</li></ul></div></main>`);
    const { xml, text } = await unpack(await editableDocument(snapshot, { ...theme, layoutId: 'azure-sidebar' }));
    expect(xml.match(/<w:tbl>/g)).toHaveLength(2);
    expect(xml.match(/<w:tc>/g)).toHaveLength(5);
    expect(text).toBe('SQLCompanyRole2025Achievement');
  });

  it.each([
    { layoutId: 'left-sidebar-two-column', fill: 'EEF3FB', bar: true },
    { layoutId: 'azure-sidebar', fill: '248F83', bar: false },
  ])('repeats a full-height strip and uses the correct heading decoration for $layoutId', async ({ layoutId, fill, bar }) => {
    const snapshot = preview(`
      <aside style="padding: 72px 0 0 24px">
        <div data-page-section="personal"><h1>姓名</h1><h2>联系方式</h2></div>
      </aside>
      <main><div data-page-section="education"><div class="section-header"><span class="section-header-bar" style="display:${bar ? 'inline-block' : 'none'}"></span><span>教育经历</span></div></div></main>`);
    const { xml, zip, text } = await unpack(await editableDocument(snapshot, {
      ...theme, layoutId, pageMargin: 10, themeColor: '#248F83',
    }));
    expect(text.replace(/\s/g, '')).toBe('姓名联系方式教育经历');
    const header = await zip.file('word/header1.xml')!.async('string');
    expect(xml).toContain('<w:headerReference w:type="default"');
    expect(header).toContain('behindDoc="1"');
    expect(header.match(/relativeFrom="page"/g)).toHaveLength(2);
    expect(header).toContain('<wp:extent cx="1872000" cy="10692000"/>');
    expect(header).toContain(`<a:srgbClr val="${fill}"/>`);
    expect(xml).toContain('<w:left w:type="dxa" w:w="360"/>');
    expect(xml).not.toMatch(/<w:tcMar><w:top [^>]*w:w="[1-9]/);
    const paragraphs = xml.match(/<w:p>.*?<\/w:p>/g)!;
    const contact = paragraphs.find(p => p.includes('联系方式'))!;
    const education = paragraphs.find(p => p.includes('教育经历'))!;
    expect(contact.includes('<w:pBdr>')).toBe(bar);
    expect(education.includes('prst="roundRect"')).toBe(bar);
    expect(education.includes('<w:pBdr>')).toBe(!bar);
  });

  it('keeps a wrapping employer, role and dates together without locking the full sidebar row', async () => {
    const snapshot = preview(`
      <aside></aside><main><div data-page-section="work"><div data-page-entry style="margin-bottom:12px">
        <div class="entry-title-row"><div><span data-entry-title-primary>公司</span><span data-entry-title-secondary>岗位</span></div><span>2026</span></div>
        <ul><li data-page-atom>工作内容</li></ul>
      </div></div></main>`);
    const primary = snapshot.querySelector('[data-entry-title-primary]')!;
    const secondary = snapshot.querySelector('[data-entry-title-secondary]')!;
    Object.defineProperty(primary, 'offsetHeight', { value: 40 });
    Object.defineProperties(secondary, { offsetHeight: { value: 20 }, offsetWidth: { value: 120 } });
    const { xml, text } = await unpack(await editableDocument(snapshot, { ...theme, layoutId: 'azure-sidebar' }));
    expect(text).toBe('公司岗位2026工作内容');
    expect(xml.match(/<w:tc>/g)).toHaveLength(5);
    expect(xml.match(/<w:cantSplit\/>/g)).toHaveLength(1);
    expect(xml).toContain('w:after="180"');
  });

  it('anchors one image per sheet with no trailing page break', async () => {
    const pages = [1, 2].map(n => images.fixedPage(Uint8Array.of(n), n));
    const { xml, text } = await unpack(new Document({ sections: [{ children: pages }] }));
    expect(xml.match(/<wp:anchor /g)).toHaveLength(2);
    expect(xml.match(/relativeFrom="page"/g)).toHaveLength(4);
    expect(xml.match(/<w:pageBreakBefore\/>/g)).toHaveLength(1);
    expect(text).toBe('');
  });
});
