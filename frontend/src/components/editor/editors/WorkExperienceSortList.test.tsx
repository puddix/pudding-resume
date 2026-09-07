import { useReducer } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DndContext } from '@dnd-kit/core';
import { resumeReducer } from '../../../features/resume/model/resumeReducer';
import { createEmptyResumeData } from '../../../utils/resumeDraft';
import { WorkExperienceSortList } from './WorkExperienceSortList';

vi.mock('react-i18next', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string, values?: { index?: number }) => `${key}${values?.index ? ` ${values.index}` : ''}` }),
}));

const entries = ['a', 'b', 'c'].map((id) => ({ id, company: `Company ${id}`, position: 'Engineer', location: 'Remote', startDate: '2020-01', endDate: '2021-01', description: `Achievements ${id}` }));

function Harness({ onOuterDrag = vi.fn() }: { onOuterDrag?: () => void }) {
  const [data, dispatch] = useReducer(resumeReducer, { ...createEmptyResumeData(), workExperience: entries });
  return <DndContext onDragEnd={onOuterDrag}>
    <WorkExperienceSortList entries={data.workExperience} onMove={(activeId, overId) => dispatch({ type: 'MOVE_WORK_EXPERIENCE', payload: { activeId, overId } })} />
    <output data-testid="data">{JSON.stringify(data.workExperience)}</output>
  </DndContext>;
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function currentEntries() {
  return JSON.parse(screen.getByTestId('data').textContent ?? '[]');
}

function mockLayout() {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const item = this.closest('li');
    const index = item ? Array.from(item.parentElement!.children).indexOf(item) : 0;
    return { x: 0, y: index * 100, top: index * 100, bottom: index * 100 + 90, left: 0, right: 220, width: 220, height: 90, toJSON: () => ({}) };
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
}

describe('work experience sorting', () => {

  it('reorders with the keyboard without triggering the outer section drag', async () => {
    mockLayout();
    const onOuterDrag = vi.fn();
    render(<Harness onOuterDrag={onOuterDrag} />);
    const handle = screen.getByRole('button', { name: 'entrySort.drag 1' });
    handle.focus();
    fireEvent.keyDown(handle, { code: 'Space' });
    await waitFor(() => expect(handle.getAttribute('aria-pressed')).toBe('true'));
    fireEvent.keyDown(document, { code: 'ArrowDown' });
    fireEvent.keyDown(document, { code: 'Space' });
    await waitFor(() => expect(currentEntries()).toEqual([entries[1], entries[0], entries[2]]));
    expect(onOuterDrag).not.toHaveBeenCalled();
  });

  it('keeps the original order when a keyboard drag is cancelled', async () => {
    mockLayout();
    render(<Harness />);
    const handle = screen.getByRole('button', { name: 'entrySort.drag 1' });
    handle.focus();
    fireEvent.keyDown(handle, { code: 'Space' });
    await waitFor(() => expect(handle.getAttribute('aria-pressed')).toBe('true'));
    fireEvent.keyDown(document, { code: 'ArrowDown' });
    fireEvent.keyDown(document, { code: 'Escape' });
    await waitFor(() => expect(handle.getAttribute('aria-pressed')).not.toBe('true'));
    expect(currentEntries()).toEqual(entries);
  });
});
