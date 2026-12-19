import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ResumeCardPreviewProvider } from '../components/preview/ResumeCardPreviewProvider';
import { ResumePreview } from '../components/preview/ResumePreview';
import { extractPNGSelfContainedHTML, extractSelfContainedHTML } from './exportHTML';
import { createExportSnapshot } from './exportPipeline';
import { createEmptyResumeData } from './resumeDraft';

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
