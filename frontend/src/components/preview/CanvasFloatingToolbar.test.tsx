import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CanvasFloatingToolbar } from './CanvasFloatingToolbar';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const storageKey = 'test_canvas_toolbar_dock';

function renderToolbar() {
  const onClick = vi.fn();
  const viewport = document.body.appendChild(document.createElement('div'));
  const { container } = render(
    <CanvasFloatingToolbar viewportRef={{ current: viewport }} storageKey={storageKey}>
      {({ buttonClass }) => (
        <button type="button" className={buttonClass()} onClick={onClick}>Zoom</button>
      )}
    </CanvasFloatingToolbar>,
    { container: viewport },
  );
  const toolbar = screen.getByRole('toolbar');
  const dock = container.querySelector<HTMLElement>('[data-dock]')!;
  const button = screen.getByRole('button', { name: 'Zoom' });
  const capture = vi.fn();
  Object.assign(toolbar, { setPointerCapture: capture });
  Object.assign(button, { setPointerCapture: capture });
  Object.assign(dock, { setPointerCapture: capture });
  return { toolbar, button, dock, onClick };
}

describe('CanvasFloatingToolbar', () => {
  beforeEach(() => {
    class TestPointerEvent extends MouseEvent {
      pointerId: number;
      isPrimary: boolean;

      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
        this.isPrimary = init.isPrimary ?? true;
      }
    }

    vi.stubGlobal('PointerEvent', TestPointerEvent);
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(180);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(48);
  });

  afterEach(() => {
    cleanup();
    localStorage.removeItem(storageKey);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps a button clickable after movement below the drag threshold', () => {
    const { toolbar, button, onClick } = renderToolbar();
    expect(screen.getAllByRole('button')).toEqual([button]);

    fireEvent.pointerDown(button, { clientX: 460, clientY: 560 });
    fireEvent.pointerMove(button, { clientX: 463, clientY: 561 });
    fireEvent.pointerUp(button, { clientX: 463, clientY: 561 });
    fireEvent.click(button, { detail: 1 });

    expect(toolbar.classList.contains('hidden')).toBe(false);
    expect(onClick).toHaveBeenCalledOnce();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it.each(['button', 'gap'] as const)('collapses during a drag from a %s and expands at the new dock', (source) => {
    const { toolbar, button, dock, onClick } = renderToolbar();
    const target = source === 'button' ? button : toolbar;

    fireEvent.pointerDown(target, { clientX: 460, clientY: 560 });
    fireEvent.pointerMove(target, { clientX: 60, clientY: 300 });

    expect(toolbar.classList.contains('hidden')).toBe(true);
    expect(dock.style.transform).toBe('translate3d(38px, 278px, 0)');

    fireEvent.pointerUp(dock, { clientX: 60, clientY: 300 });
    fireEvent.click(target, { detail: 1 });

    expect(toolbar.classList.contains('hidden')).toBe(false);
    expect(toolbar.getAttribute('aria-orientation')).toBe('vertical');
    expect(dock.getAttribute('data-dock')).toBe('left');
    expect(localStorage.getItem(storageKey)).toBe('left');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('unfolds from the release point even when returning to the centered bottom dock', () => {
    const { toolbar, dock } = renderToolbar();
    const cancel = vi.fn();
    const animate = vi.fn(() => ({ cancel }));
    Object.assign(toolbar, { animate });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));

    fireEvent.pointerDown(toolbar, { clientX: 460, clientY: 560 });
    fireEvent.pointerMove(toolbar, { clientX: 420, clientY: 480 });
    expect(animate).not.toHaveBeenCalled();
    fireEvent.pointerUp(dock, { clientX: 440, clientY: 490 });

    expect(dock.dataset.dock).toBe('bottom');
    expect(animate).toHaveBeenCalledWith([
      { translate: '-60px -68px', clipPath: 'inset(2px 68px round 24px)' },
      expect.objectContaining({ translate: '0px 0px' }),
    ], expect.any(Object));

    fireEvent.pointerDown(toolbar, { clientX: 460, clientY: 560 });
    fireEvent.pointerMove(toolbar, { clientX: 60, clientY: 300 });
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('skips the drop animation for reduced motion', () => {
    const { toolbar, dock } = renderToolbar();
    const animate = vi.fn();
    Object.assign(toolbar, { animate });
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    fireEvent.pointerDown(toolbar, { clientX: 460, clientY: 560 });
    fireEvent.pointerMove(toolbar, { clientX: 60, clientY: 300 });
    fireEvent.pointerUp(dock, { clientX: 60, clientY: 300 });
    expect(dock.dataset.dock).toBe('left');
    expect(animate).not.toHaveBeenCalled();
  });

  it('returns to the original dock if the pointer is cancelled', () => {
    const { toolbar, button, dock } = renderToolbar();
    const animate = vi.fn();
    Object.assign(toolbar, { animate });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));

    fireEvent.pointerDown(button, { clientX: 460, clientY: 560 });
    fireEvent.pointerMove(button, { clientX: 60, clientY: 300 });
    fireEvent.pointerCancel(dock);

    expect(animate).toHaveBeenCalledOnce();
    expect(toolbar.classList.contains('hidden')).toBe(false);
    expect(dock.getAttribute('data-dock')).toBe('bottom');
    expect(localStorage.getItem(storageKey)).toBeNull();
  });
});
