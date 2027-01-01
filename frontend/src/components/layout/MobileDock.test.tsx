import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MobileDock } from './MobileDock';

const dispatch = vi.fn();
const ui = { mobileDockMode: 'edit', rightPanelTab: 'ats' };
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../context/ResumeContext', () => ({
  useAppUI: () => ({ ui, uiDispatch: dispatch }),
}));

afterEach(() => {
  cleanup();
  ui.mobileDockMode = 'edit';
  dispatch.mockClear();
});

describe('MobileDock', () => {
  it('keeps the tools host mounted across all dock modes', () => {
    const toolbarRef = { current: null as HTMLDivElement | null };
    const { rerender } = render(<MobileDock toolbarRef={toolbarRef} />);
    const host = toolbarRef.current;
    expect(host).toBeInstanceOf(HTMLDivElement);
    for (const mode of ['settings', 'preview', 'edit']) {
      ui.mobileDockMode = mode;
      rerender(<MobileDock toolbarRef={toolbarRef} />);
      expect(toolbarRef.current).toBe(host);
    }
  });

  it('keeps the style tab when the desktop panel was last set to ATS', () => {
    ui.mobileDockMode = 'settings';
    render(<MobileDock />);
    expect(screen.getByRole('button', { name: 'mobileDock.settings' }).getAttribute('aria-current')).toBe('page');
  });

  it('opens settings from the keyboard', async () => {
    const user = userEvent.setup();
    render(<MobileDock />);
    screen.getByRole('button', { name: 'mobileDock.settings' }).focus();
    await user.keyboard('{Enter}');
    expect(dispatch.mock.calls).toEqual([
      [{ type: 'SET_MOBILE_DOCK_MODE', payload: 'settings' }],
    ]);
  });

  it('returns the lens to the active button when a gesture is cancelled', async () => {
    const user = userEvent.setup();
    const { container } = render(<MobileDock />);
    const edit = screen.getByRole('button', { name: 'mobileDock.edit' });
    edit.setPointerCapture = vi.fn();
    vi.spyOn(edit, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 86, 46));
    await user.pointer([
      { keys: '[MouseLeft>]', target: edit, coords: { x: 43 } },
      { target: edit, coords: { x: 129 } },
    ]);
    expect(container.querySelector('[data-dragging]')).not.toBeNull();
    fireEvent(edit, Object.assign(new Event('pointercancel', { bubbles: true }), { pointerId: 1 }));
    expect(container.querySelector('[data-dragging]')).toBeNull();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('suppresses the click on the starting button after a drag', async () => {
    const user = userEvent.setup();
    render(<MobileDock />);
    const settings = screen.getByRole('button', { name: 'mobileDock.settings' });
    settings.setPointerCapture = vi.fn();
    vi.spyOn(settings, 'getBoundingClientRect').mockReturnValue(new DOMRect(86, 0, 86, 46));
    await user.pointer([
      { keys: '[MouseLeft>]', target: settings, coords: { x: 129 } },
      { target: settings, coords: { x: 215 } },
      { keys: '[/MouseLeft]', target: settings, coords: { x: 215 } },
    ]);
    expect(dispatch.mock.calls).toEqual([[{ type: 'SET_MOBILE_DOCK_MODE', payload: 'preview' }]]);
  });

  it('commits only the release target when dragging across settings', async () => {
    const user = userEvent.setup();
    render(<MobileDock />);
    const edit = screen.getByRole('button', { name: 'mobileDock.edit' });
    edit.setPointerCapture = vi.fn();
    vi.spyOn(edit, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 86, 46));
    await user.pointer([
      { keys: '[MouseLeft>]', target: edit, coords: { x: 43 } },
      { target: edit, coords: { x: 129 } },
    ]);
    expect(dispatch).not.toHaveBeenCalled();
    await user.pointer([
      { target: edit, coords: { x: 210 } },
      { keys: '[/MouseLeft]', target: edit, coords: { x: 210 } },
    ]);
    expect(dispatch.mock.calls).toEqual([[{ type: 'SET_MOBILE_DOCK_MODE', payload: 'preview' }]]);
  });
});
