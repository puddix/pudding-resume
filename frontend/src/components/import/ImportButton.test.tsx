import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';

vi.mock('../common/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('../../utils/importResume', () => ({
  importFromJSON: vi.fn(),
  importFromPDF: vi.fn(),
  importFromWord: vi.fn(),
  importFromMarkdown: vi.fn(),
}));

import { ImportButton } from './ImportButton';

describe('ImportButton', () => {
  afterEach(() => cleanup());

  it('explains parsing and restores focus after Escape', () => {
    render(<ImportButton onImportComplete={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: '导入简历' });
    trigger.focus();
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: '选择导入格式' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '收起导入面板' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('data-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: '展开导入面板' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByText(/扫描件/)).toBeVisible();
    expect(screen.getByText(/AI 解析/)).toBeVisible();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it.each([
    ['PDF', '.pdf'],
    ['JSON', '.json'],
    ['Word', '.doc,.docx'],
    ['Markdown', '.md,.markdown'],
  ])('opens the %s file picker and keeps the dialog available on cancel', (label, accept) => {
    const { container } = render(<ImportButton onImportComplete={vi.fn()} />);
    const input = container.querySelector<HTMLInputElement>(`input[accept="${accept}"]`)!;
    const click = vi.spyOn(input, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: '导入简历' }));
    fireEvent.click(screen.getByRole('button', { name: new RegExp(label + ' 导入') }));
    expect(click).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
