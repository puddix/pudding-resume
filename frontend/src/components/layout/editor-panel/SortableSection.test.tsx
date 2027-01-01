import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useAppUI } from '../../../context/ResumeContext';
import { saveSettings } from '../../../utils/localSettings';
import { SortableSection } from './SortableSection';
import '../../../utils/i18n';

function Editor() {
  const [expanded, setExpanded] = useState(false);
  const { uiDispatch } = useAppUI();
  return (
    <div className="overflow-y-auto">
      <button onClick={() => uiDispatch({ type: 'SET_ACTIVE_SECTION', payload: 'education' })}>Locate</button>
      <SortableSection sectionKey="education" title="Education" isExpanded={expanded}
        onToggle={() => setExpanded(value => !value)} onBlockedDrag={vi.fn()}>
        {expanded && 'Expanded'}
      </SortableSection>
    </div>
  );
}

function setup() {
  vi.useFakeTimers();
  const { container } = render(<AppProvider><Editor /></AppProvider>);
  const scrollTo = vi.fn();
  container.querySelector<HTMLElement>('.overflow-y-auto')!.scrollTo = scrollTo;
  return scrollTo;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

describe('section scroll preference', () => {
  it('scrolls by default and respects changes on the next manual expansion', () => {
    const scrollTo = setup();
    const header = screen.getByText('Education');
    fireEvent.click(header);
    act(() => vi.advanceTimersByTime(400));
    expect(scrollTo).toHaveBeenCalledOnce();
    fireEvent.click(header);
    saveSettings({ auto_scroll_section: false });
    fireEvent.click(header);
    act(() => vi.advanceTimersByTime(400));
    expect(screen.getByText('Expanded')).toBeTruthy();
    expect(scrollTo).toHaveBeenCalledOnce();
  });

  it.each(['Education', 'Locate'])('only scrolls for external navigation when off (%s)', trigger => {
    saveSettings({ auto_scroll_section: false });
    const scrollTo = setup();
    fireEvent.click(screen.getByText(trigger));
    act(() => vi.advanceTimersByTime(400));
    expect(screen.getByText('Expanded')).toBeTruthy();
    expect(scrollTo).toHaveBeenCalledTimes(trigger === 'Locate' ? 1 : 0);
  });
});
