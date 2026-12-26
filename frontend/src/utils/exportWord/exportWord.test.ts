import { describe, expect, it, vi } from 'vitest';
import { Document, Packer } from 'docx';
import JSZip from 'jszip';
import { DEFAULT_THEME } from '../../types/resume';
import { editableDocument } from './editable';
import { fixedPage } from './images';

async function unpack(doc: Document) {
  const zip = await JSZip.loadAsync(await Packer.toBuffer(doc));
  const xml = await zip.file('word/document.xml')!.async('string');
  const parsed = new DOMParser().parseFromString(xml, 'application/xml');
  expect(parsed.querySelector('parsererror')).toBeNull();
  return { xml, zip, text: Array.from(parsed.getElementsByTagName('w:t'), node => node.textContent).join('') };
}

function preview(body: string) {
  const snapshot = document.createElement('div');
  snapshot.innerHTML = `<div class="resume-paper"><div data-page-flow-root>${body}</div></div>`.repeat(2);
  return snapshot;
}

const theme = { ...DEFAULT_THEME, watermark: { ...DEFAULT_THEME.watermark, enabled: false } };

describe('Word resume export', () => {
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

  it('anchors one image per sheet with no trailing page break', async () => {
    const pages = [1, 2].map(n => fixedPage(Uint8Array.of(n), n));
    const { xml, text } = await unpack(new Document({ sections: [{ children: pages }] }));
    expect(xml.match(/<wp:anchor /g)).toHaveLength(2);
    expect(xml.match(/relativeFrom="page"/g)).toHaveLength(4);
    expect(xml.match(/<w:pageBreakBefore\/>/g)).toHaveLength(1);
    expect(text).toBe('');
  });
});
