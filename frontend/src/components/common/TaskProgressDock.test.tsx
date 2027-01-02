import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TaskProgressDock } from './TaskProgressDock';
import { ExportProgressDock } from './ExportProgressDock';
import '../../utils/i18n';

describe('TaskProgressDock', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.getElementById('progress-pill-root')?.remove();
    document.getElementById('task-progress-dock-root')?.remove();
  });

  it.each(['pdf', 'png', 'wordFixed', 'wordEditable', 'md', 'json'] as const)('replaces %s progress with just the completion message', (format) => {
    const progress = { active: true, format, progress: 68, message: '', status: 'running' as const };
    const { rerender } = render(<ExportProgressDock progress={progress} />);
    expect(screen.getByRole('status').textContent).toContain('68%');
    const message = '导出完成';
    rerender(<ExportProgressDock progress={{ ...progress, status: 'success', progress: 100, message }} />);
    expect(screen.getByRole('status').textContent).toBe(message);
  });

  it.each([false, true])('centers translation progress at the top (mobile=%s)', (mobile) => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: mobile && query === '(max-width: 1023px)',
    }));
    const { rerender } = render(
      <TaskProgressDock visible taskType="translate" status="loading" title="Translating" description="Wait" progress={18} />,
    );
    const root = document.getElementById('progress-pill-root');
    expect(root?.classList.contains('items-center')).toBe(true);
    expect(root?.className).toContain('top-[var(--global-editor-topbar-height)]');
    expect(screen.queryByText('Wait')).toBeNull();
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
    const retry = vi.fn();
    render(<>
      <TaskProgressDock visible taskType="diagnosis" status="loading" title="Diagnosis" description="Scanning" />
      <TaskProgressDock visible taskType="ats" status="error" title="Failed" description="Connection lost"
        actions={[{ label: 'Retry', onClick: retry }]} />
    </>);
    expect(document.querySelectorAll('#progress-pill-root > .progress-pill')).toHaveLength(2);
    expect(screen.getByText('Connection lost')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
