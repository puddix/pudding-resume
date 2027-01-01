import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { CreateResumeModal } from './CreateResumeModal';

vi.mock('../common/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove('modal-scroll-lock');
  document.documentElement.classList.remove('modal-scroll-lock--no-gutter');
  document.documentElement.style.removeProperty('--modal-scrollbar-width');
  document.documentElement.style.removeProperty('--modal-scroll-gutter-background');
  document.body.style.overflow = '';
  document.body.style.paddingRight = '';
});

describe('CreateResumeModal', () => {
  it('offers both actions and closes on Escape', () => {
    const onClose = vi.fn();
    render(<MemoryRouter><CreateResumeModal open onClose={onClose} /></MemoryRouter>);
    expect(screen.getByRole('dialog', { name: '新建简历' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '收起新建简历面板' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('data-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: '展开新建简历面板' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByRole('button', { name: /立即创建/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /选择模板/ })).toBeVisible();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the stable root gutter so opening the modal does not shift the resume list', () => {
    vi.stubGlobal('CSS', { supports: () => true });
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(992);

    render(
      <MemoryRouter>
        <CreateResumeModal open onClose={vi.fn()} />
      </MemoryRouter>,
    );

    expect(document.documentElement.classList.contains('modal-scroll-lock')).toBe(true);
    expect(document.documentElement.classList.contains('modal-scroll-lock--no-gutter')).toBe(false);
    expect(document.body.style.paddingRight).toBe('');
    expect(document.documentElement.style.getPropertyValue('--modal-scroll-gutter-background')).toContain('rgb(2 6 23) 35%');
  });
});
