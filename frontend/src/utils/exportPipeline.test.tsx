import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ResumeCardPreviewProvider } from '../components/preview/ResumeCardPreviewProvider';
import { ResumePreview } from '../components/preview/ResumePreview';
import { extractPNGSelfContainedHTML, extractSelfContainedHTML, processContinuousPNGPageHTML, processElementHTML } from './exportHTML';
import { createExportSnapshot } from './exportPipeline';
import { createEmptyResumeData, createInitialThemeSettings } from './resumeDraft';

function renderPreview(isActive = true) {
  const content = createEmptyResumeData();
  content.summary = '简历正文';
  return render(
    <ResumeCardPreviewProvider content={content}>
      <ResumePreview isActive={isActive} zoom={0.5} formatPageLabel={() => '第 1 页 / 共 1 页'} />
    </ResumeCardPreviewProvider>,
  );
}

describe('createExportSnapshot', () => {
  afterEach(cleanup);

  it('keeps custom list markers in PDF, fixed Word and PNG page HTML', async () => {
    const content = createEmptyResumeData();
    content.skills = '- 志愿服务';
    content.customSections = [{
      id: 'custom-awards', name: '技能证书与荣誉',
      content: '- **技能**：Excel\n- **证书**：普通话\n- **荣誉**：奖学金',
    }];
    content.sectionConfig.order.push('custom-awards');
    content.sectionConfig.hidden = ['honors', 'projects'];
    const theme = createInitialThemeSettings('skyveil');
    theme.typography = { ...theme.typography, fontFamily: 'misans', bodyFontSize: 14, lineSpacing: 1.2 };
    const { container } = render(
      <ResumeCardPreviewProvider content={content} theme={theme}>
        <ResumePreview isActive zoom={1} formatPageLabel={() => ''} />
      </ResumeCardPreviewProvider>,
    );
    await waitFor(() => expect(container.querySelector('[data-pagination-state="ready"]')).not.toBeNull());
    const { snapshot, dispose } = createExportSnapshot(container);
    try {
      const page = snapshot.querySelector<HTMLElement>('.resume-paper')!;
      for (const html of [
        await extractSelfContainedHTML(snapshot, ''),
        await extractPNGSelfContainedHTML(snapshot, ''),
        await processElementHTML(page),
        await processContinuousPNGPageHTML(page, 0, 2),
      ]) {
        const { body } = new DOMParser().parseFromString(html, 'text/html');
        const items = body.querySelectorAll('[data-section-field="markdown-ul"].list-none > li');
        expect(Array.from(items, item => item.textContent)).toEqual(['• 技能：Excel', '• 证书：普通话', '• 荣誉：奖学金']);
        expect(body.querySelectorAll('.resume-list-marker--bullet + strong')).toHaveLength(3);
        expect(body.textContent).toContain('• 志愿服务');
      }
    } finally {
      dispose();
    }
  });

  it.each([
    ['PDF', extractSelfContainedHTML],
    ['PNG', extractPNGSelfContainedHTML],
  ] as const)('keeps the editor page label out of single-page %s exports', async (_, extract) => {
    const { container } = renderPreview();
    await waitFor(() => expect(container.querySelector('[data-pagination-state="ready"]')).not.toBeNull());

    const { snapshot, dispose } = createExportSnapshot(container);
    try {
      const html = await extract(snapshot, '');
      const { body } = new DOMParser().parseFromString(html, 'text/html');
      expect(body.querySelector('.resume-paper')?.textContent).toContain('简历正文');
      expect(body.textContent).not.toContain('第 1 页 / 共 1 页');
      expect(container.textContent).toContain('第 1 页 / 共 1 页');
    } finally {
      dispose();
    }
  });

  it('does not count the hidden measurement paper as an export page', () => {
    const { container } = renderPreview(false);
    const { snapshot, dispose } = createExportSnapshot(container);
    try {
      expect(snapshot.querySelectorAll('.resume-paper')).toHaveLength(1);
      expect(snapshot.querySelector('.resume-paper[data-pagination-state]')?.textContent).toContain('简历正文');
    } finally {
      dispose();
    }
  });
});
