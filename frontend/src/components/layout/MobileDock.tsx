import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, Palette, PencilLine, Target } from 'lucide-react';
import { useAppUI } from '../../context/ResumeContext';
import type { MobileDockMode } from '../../types/resume';

const MOBILE_DOCK_ITEMS: Array<{ id: MobileDockMode; labelKey: string; icon: typeof PencilLine }> = [
  { id: 'edit', labelKey: 'mobileDock.edit', icon: PencilLine },
  { id: 'settings', labelKey: 'mobileDock.settings', icon: Palette },
  { id: 'preview', labelKey: 'mobileDock.preview', icon: Eye },
];

interface DockGesture {
  pointerId: number;
  start: number;
  step: number;
  index: number;
  moved: boolean;
}

function positionAt(drag: DockGesture, x: number) {
  const position = drag.index + (x - drag.start) / drag.step;
  return Math.max(0, Math.min(MOBILE_DOCK_ITEMS.length - 1, position));
}

export function MobileDock({ toolbarRef }: { toolbarRef?: React.Ref<HTMLDivElement> }) {
  const { ui, uiDispatch } = useAppUI();
  const { t } = useTranslation('editor');
  const activeIndex = MOBILE_DOCK_ITEMS.findIndex(item => item.id === ui.mobileDockMode);
  const [dragPosition, setDragPosition] = useState<number | null>(null);
  const gesture = useRef<DockGesture | null>(null);

  function select(id: MobileDockMode) {
    if (id === ui.mobileDockMode) return;
    if (id === 'settings') {
      uiDispatch({ type: 'SET_RIGHT_PANEL_TAB', payload: 'settings' });
    }
    uiDispatch({ type: 'SET_MOBILE_DOCK_MODE', payload: id });
  }

  return (
    <nav
      className="no-print pointer-events-none fixed flex w-max items-center gap-2 left-1/2 z-50 -translate-x-1/2 bg-transparent"
      style={{ bottom: 'max(env(safe-area-inset-bottom), 8px)' }}
      aria-label={t('mobileDock.aria')}
    >
      <div
        className="app-nav-glass theme-transition-target mobile-dock"
        data-global-toolbar-bottom-bar
        data-preview={ui.mobileDockMode === 'preview' || undefined}
        data-dragging={dragPosition !== null || undefined}
      >
        <span
          aria-hidden="true"
          className="mobile-dock-slider"
          style={{ transform: `translateX(${(dragPosition ?? activeIndex) * 100}%)` }}
        >
          <span className="mobile-dock-lens" key={ui.mobileDockMode} />
        </span>
        {MOBILE_DOCK_ITEMS.map((item, index) => {
          const active = activeIndex === index;
          const showingAtsPanel = active && item.id === 'settings' && ui.rightPanelTab === 'ats';
          const Icon = showingAtsPanel ? Target : item.icon;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              className="mobile-dock-item focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
              onPointerDown={event => {
                if (!event.isPrimary || event.button !== 0) return;
                const step = event.currentTarget.getBoundingClientRect().width;
                gesture.current = { pointerId: event.pointerId, start: event.clientX, step, index, moved: false };
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={event => {
                const drag = gesture.current;
                if (!drag || drag.pointerId !== event.pointerId || !event.buttons) return;
                if (!drag.moved && Math.abs(event.clientX - drag.start) < 6) return;
                drag.moved = true;
                setDragPosition(positionAt(drag, event.clientX));
              }}
              onPointerUp={event => {
                const drag = gesture.current;
                if (!drag || drag.pointerId !== event.pointerId || !drag.moved) return;
                select(MOBILE_DOCK_ITEMS[Math.round(positionAt(drag, event.clientX))].id);
                setDragPosition(null);
              }}
              onPointerCancel={event => {
                if (gesture.current?.pointerId !== event.pointerId) return;
                gesture.current = null;
                setDragPosition(null);
              }}
              onClick={event => {
                // Pointer capture sends the release click to the original button.
                if (!event.detail || !gesture.current?.moved) select(item.id);
              }}
            >
              <Icon className="h-5 w-5" />
              <span>{t(showingAtsPanel ? 'mobileDock.ats' : item.labelKey)}</span>
            </button>
          );
        })}
      </div>
      {ui.mobileDockMode === 'preview' && <div className="contents" ref={toolbarRef} />}
    </nav>
  );
}
