import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import type { ToolbarHelpers } from '../../preview/CanvasFloatingToolbar';

interface MobilePreviewToolbarProps {
  dockHost?: HTMLDivElement | null;
  mobileCollapsed: boolean;
  onMobileCollapsedChange: (collapsed: boolean) => void;
  children: (helpers: ToolbarHelpers) => React.ReactNode;
}

const helpers: ToolbarHelpers = {
  isCompactHorizontal: true,
  isVertical: false,
  dividerClass: 'hidden',
  buttonClass: active => [
    'flex h-11 items-center justify-center rounded-full disabled:opacity-35',
    active
      ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] dark:text-[color:var(--caramel)]'
      : 'text-[var(--text-secondary)] active:bg-[var(--bg-hover)]',
  ].join(' '),
};

export function MobilePreviewToolbar({
  dockHost, mobileCollapsed, onMobileCollapsedChange, children,
}: MobilePreviewToolbarProps) {
  const { t } = useTranslation('editor');
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  if (!dockHost) return null;

  const close = () => {
    onMobileCollapsedChange(true);
    trigger.current?.focus();
  };

  return createPortal(
    <div className="contents" onKeyDown={event => {
      if (event.key === 'Escape' && !mobileCollapsed) close();
    }}>
      <button
        type="button"
        ref={trigger}
        className="app-nav-glass flex h-[60px] w-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
        aria-label={t(mobileCollapsed ? 'previewToolbar.expand' : 'previewToolbar.collapse')}
        aria-expanded={!mobileCollapsed}
        aria-controls={mobileCollapsed ? undefined : panelId}
        onClick={() => onMobileCollapsedChange(!mobileCollapsed)}
      >
        <SlidersHorizontal className="h-5 w-5" />
        {t('mobileDock.tools')}
      </button>
      {!mobileCollapsed && (
        <div className="absolute inset-x-0 bottom-full mb-2">
          <div
            id={panelId}
            role="group"
            aria-label={t('mobileDock.tools')}
            className="app-nav-glass mobile-preview-tools grid grid-cols-6 p-2"
          >
            {children(helpers)}
            <button type="button" className={helpers.buttonClass()} aria-label={t('previewToolbar.collapse')} onClick={close}>
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </div>,
    dockHost,
  );
}
