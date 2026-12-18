import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_THEME } from '../../types/resume';
import { createEmptyResumeData } from '../../utils/resumeDraft';
import { ResumePreview } from './ResumePreview';

const resumeData = createEmptyResumeData();
resumeData.sectionConfig.order = [];

vi.mock('react-i18next', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'zh-CN' } }),
}));

vi.mock('../../context/ResumeContext', () => ({
  useResume: () => ({ data: resumeData }),
  useAppUI: () => ({ ui: { theme: DEFAULT_THEME } }),
}));

describe('ResumePreview visibility and pagination', () => {
  const formatPageLabel = (page: number, total: number) => `${page}/${total}`;
  const originalScrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');

  afterEach(() => {
    if (originalScrollHeight) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', originalScrollHeight);
    vi.unstubAllGlobals();
  });

  it('keeps optional page labels outside the paper and compensates for canvas zoom', () => {
    const { container, rerender, getByText } = render(<ResumePreview isActive={false} />);
    expect(container.querySelector('.resume-paper[data-pagination-state]')?.previousElementSibling?.textContent).not.toBe('1/1');
    rerender(<ResumePreview isActive={false} zoom={0.5} formatPageLabel={formatPageLabel} />);
    const label = getByText('1/1');
    expect(label.nextElementSibling).toBe(container.querySelector('.resume-paper[data-pagination-state]'));
    expect(label.classList.contains('no-print')).toBe(true);
    expect(label.style.fontSize).toBe('24px');
    expect(label.style.lineHeight).toBe('64px');
  });

  it('paginates when the mobile preview becomes visible after opening on Edit', async () => {
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get() {
        const element = this as HTMLElement;
        const preview = element.closest<HTMLElement>('[data-test-preview]');
        return preview && getComputedStyle(preview).display !== 'none' ? 1800 : 0;
      },
    });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => window.setTimeout(() => callback(0), 0));
    vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id));

    const onPageCountChange = vi.fn();
    const { container, rerender } = render(
      <div data-test-preview style={{ display: 'none' }}>
        <ResumePreview isActive={false} onPageCountChange={onPageCountChange} />
      </div>,
    );

    await new Promise((resolve) => window.setTimeout(resolve, 20));
    expect(container.querySelector('[data-pagination-state="measuring"]')).not.toBeNull();
    rerender(
      <div data-test-preview style={{ display: 'block' }}>
        <ResumePreview isActive onPageCountChange={onPageCountChange} formatPageLabel={formatPageLabel} />
      </div>,
    );

    await waitFor(() => expect(container.querySelectorAll('.resume-pages-wrapper .resume-paper')).toHaveLength(2));
    expect(onPageCountChange).toHaveBeenLastCalledWith(2);
    expect(Array.from(container.querySelectorAll('.resume-pages-wrapper .resume-paper'),
      paper => paper.previousElementSibling?.textContent)).toEqual(['1/2', '2/2']);
  });
});
