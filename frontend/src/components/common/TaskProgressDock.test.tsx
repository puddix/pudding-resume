import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TaskProgressDock } from './TaskProgressDock';

describe('TaskProgressDock', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.getElementById('mobile-progress-root')?.remove();
    document.getElementById('task-progress-dock-root')?.remove();
  });

  it('keeps the desktop dock at the bottom right', () => {
    render(
      <TaskProgressDock
        visible
        status="loading"
        title="Translating resume"
        description="Please wait"
      />,
    );

    const root = document.getElementById('task-progress-dock-root');

    expect(root?.classList.contains('bottom-6')).toBe(true);
    expect(root?.classList.contains('right-6')).toBe(true);
  });

  function mobileViewport() {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(max-width: 1023px)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  }

  it('shows translation progress and completes without action buttons', () => {
    mobileViewport();
    const { rerender } = render(
      <TaskProgressDock visible taskType="translate" status="loading" title="Translating" description="Wait" progress={18} />,
    );
    const root = document.getElementById('mobile-progress-root');
    expect(root?.textContent).toContain('18%');
    expect(root?.querySelector('[stroke-dashoffset]')?.getAttribute('stroke-dashoffset')).toBe('82');
    expect(document.getElementById('task-progress-dock-root')).toBeNull();
    rerender(
      <TaskProgressDock visible taskType="translate" status="success" title="Translated" description="Done" />,
    );
    expect(screen.getByRole('status').textContent).toBe('Translated');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('stacks simultaneous tasks and keeps error details and retry available', () => {
    mobileViewport();
    const retry = vi.fn();
    render(<>
      <TaskProgressDock visible taskType="diagnosis" status="loading" title="Diagnosis" description="Scanning" />
      <TaskProgressDock visible taskType="ats" status="error" title="Failed" description="Connection lost"
        actions={[{ label: 'Retry', onClick: retry }]} />
    </>);
    expect(document.querySelectorAll('#mobile-progress-root > .progress-pill')).toHaveLength(2);
    expect(screen.getByText('Connection lost')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
