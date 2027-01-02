import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast, type ToastType } from './Toast';
import { ExportProgressDock } from './ExportProgressDock';
import '../../utils/i18n';

function ToastTrigger({ type }: { type: ToastType }) {
  const { showToast } = useToast();
  useEffect(() => showToast(type, type), [showToast, type]);
  return null;
}

describe('ToastProvider', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => {
    cleanup();
    document.getElementById('progress-pill-root')?.remove();
    vi.useRealTimers();
  });

  it.each(['success', 'error', 'info'] as const)('renders %s in the shared progress stack', type => {
    render(<ToastProvider><ToastTrigger type={type} /></ToastProvider>);
    const message = screen.getByRole(type === 'error' ? 'alert' : 'status');
    expect(message.textContent).toBe(type);
    const pill = message.closest('.progress-pill');
    expect(pill?.getAttribute('data-complete')).toBe(String(type === 'success'));
    expect(pill?.getAttribute('data-error')).toBe(String(type === 'error'));
    expect(pill?.parentElement?.id).toBe('progress-pill-root');
    expect(pill?.parentElement?.classList.contains('z-[10100]')).toBe(true);
    expect(screen.getByText(type).classList.contains('whitespace-pre-wrap')).toBe(true);

    act(() => vi.advanceTimersByTime(type === 'success' ? 2400 : 5000));
    expect(pill?.getAttribute('data-exiting')).toBe('true');
    act(() => vi.advanceTimersByTime(190));
    expect(screen.queryByText(type)).toBeNull();
  });

  it('dismisses only the selected notice while an export is running', () => {
    render(
      <ToastProvider>
        <ExportProgressDock progress={{ active: true, format: 'pdf', status: 'running', progress: 50, message: '' }} />
        <ToastTrigger type="info" />
        <ToastTrigger type="error" />
      </ToastProvider>,
    );
    expect(document.querySelectorAll('#progress-pill-root > .progress-pill')).toHaveLength(3);
    fireEvent.click(screen.getAllByRole('button')[0]);
    act(() => vi.advanceTimersByTime(190));
    expect(screen.queryByText('info')).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('error');
    expect(screen.getByRole('status').textContent).toContain('50%');
  });
});
