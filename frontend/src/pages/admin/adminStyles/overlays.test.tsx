import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminBottomSheet, AdminFormDrawer, AdminFormModal, AdminModal } from './overlays';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove('modal-scroll-lock');
  document.documentElement.classList.remove('modal-scroll-lock--no-gutter');
  document.documentElement.style.removeProperty('--modal-scrollbar-width');
  document.body.style.overflow = '';
  document.body.style.paddingRight = '';
});

describe('AdminFormDrawer', () => {
  it('keeps the drawer open when backdrop dismissal is disabled', () => {
    const onClose = vi.fn();

    render(
      <AdminFormDrawer open onClose={onClose} closeOnBackdrop={false}>
        <div>Drawer content</div>
      </AdminFormDrawer>,
    );

    const dialog = screen.getByRole('dialog');
    fireEvent.click(dialog.parentElement!);

    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('admin overlays', () => {
  it.each([
    ['modal', <AdminModal open onClose={vi.fn()}><div>Modal</div></AdminModal>],
    ['form modal', <AdminFormModal open onClose={vi.fn()}><div>Form modal</div></AdminFormModal>],
    ['bottom sheet', <AdminBottomSheet open onClose={vi.fn()}><div>Sheet</div></AdminBottomSheet>],
  ])('removes the root scrollbar gutter for the %s', (_name, overlay) => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(992);

    render(overlay);

    expect(document.documentElement.classList.contains('modal-scroll-lock')).toBe(true);
    expect(document.documentElement.classList.contains('modal-scroll-lock--no-gutter')).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.style.paddingRight).toBe('8px');
  });

  it('keeps the stable gutter for the form drawer so its right edge does not shift', () => {
    vi.stubGlobal('CSS', { supports: () => true });
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(992);

    render(<AdminFormDrawer open onClose={vi.fn()}><div>Drawer</div></AdminFormDrawer>);

    expect(document.documentElement.classList.contains('modal-scroll-lock')).toBe(true);
    expect(document.documentElement.classList.contains('modal-scroll-lock--no-gutter')).toBe(false);
    expect(document.body.style.paddingRight).toBe('');
    expect(document.documentElement.style.getPropertyValue('--modal-scroll-gutter-background')).toBe('var(--admin-drawer-surface)');
  });
});
