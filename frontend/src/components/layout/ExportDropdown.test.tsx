import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { ExportDropdown } from './ExportDropdown';

afterEach(cleanup);

it('resets after exporting and waits for the slide-out before closing', async () => {
  const onExportPDF = vi.fn();
  render(
    <ExportDropdown
      compact
      isExportingPDF={false}
      isExportingPNG={false}
      isExportingMD={false}
      isExportingJSON={false}
      onExportPDF={onExportPDF}
      onExportPNG={vi.fn()}
      onExportWord={vi.fn()}
      onExportMD={vi.fn()}
      onExportJSON={vi.fn()}
    />,
  );

  const trigger = screen.getByRole('button', { name: '导出' });
  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: '选择导出格式' });
  expect(dialog.dataset.expanded).toBe('true');
  fireEvent.click(screen.getByLabelText('收起导出面板'));
  expect(dialog.dataset.expanded).toBe('false');
  fireEvent.click(screen.getByLabelText('展开导出面板'));
  expect(dialog.dataset.expanded).toBe('true');
  fireEvent.click(screen.getByLabelText('收起导出面板'));
  expect(dialog.dataset.expanded).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: /导出 PDF/ }));
  expect(onExportPDF).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(trigger);
  const reopened = screen.getByRole('dialog');
  expect(reopened.dataset.expanded).toBe('true');
  vi.spyOn(reopened, 'getBoundingClientRect').mockReturnValue({ height: window.innerHeight * 0.8 } as DOMRect);
  const handle = screen.getByLabelText('收起导出面板');
  handle.setPointerCapture = vi.fn();
  let finishExit!: () => void;
  const finished = new Promise<void>(resolve => { finishExit = resolve; });
  reopened.animate = vi.fn().mockReturnValue({ finished });
  const backdrop = reopened.parentElement!.querySelector<HTMLElement>('.modal-backdrop')!;
  backdrop.animate = vi.fn();
  for (const [type, fraction] of [['pointerdown', 0.2], ['pointermove', 0.65], ['pointerup', 0.65]] as const) {
    const event = new MouseEvent(type, { bubbles: true, clientY: window.innerHeight * fraction });
    fireEvent(handle, Object.assign(event, { pointerId: 1, isPrimary: true }));
  }
  expect(reopened.isConnected).toBe(true);
  expect(reopened.dataset.dragging).toBe('true');
  expect(reopened.animate).toHaveBeenCalledTimes(1);
  expect(backdrop.animate).toHaveBeenCalledTimes(1);
  await act(async () => { finishExit(); await finished; });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(onExportPDF).toHaveBeenCalledTimes(1);
});
