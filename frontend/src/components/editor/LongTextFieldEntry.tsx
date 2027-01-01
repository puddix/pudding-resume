import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Maximize2 } from 'lucide-react';

interface LongTextFieldEntryProps {
  label: string;
  value: string;
  isActive: boolean;
  onOpen: (triggerRect: DOMRect) => void;
  emptyText?: string;
  /** 用于锚点追踪的唯一标识，设置到按钮的 data-floating-editor-anchor 属性 */
  anchorKey?: string;
}

function getContentLines(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function stripPreviewMarkdown(value: string) {
  return value
    .replace(/^\s*(?:[-*]\s+|\d+\.\s+)/gm, '')
    .replace(/\*\*\*|\*\*|\*|__/g, '')
    .trim();
}

export function LongTextFieldEntry({
  label,
  value,
  isActive,
  onOpen,
  emptyText,
  anchorKey,
}: LongTextFieldEntryProps) {
  const { t } = useTranslation('editor');
  const buttonRef = useRef<HTMLButtonElement>(null);
  const lines = getContentLines(value);
  const hasContent = lines.length > 0;
  const preview = hasContent ? stripPreviewMarkdown(value) : (emptyText ?? t('longTextEntry.emptyAction'));
  const statusText = isActive
    ? t('longTextEntry.editing')
    : hasContent
      ? t('longTextEntry.filledLines', { count: lines.length })
      : t('longTextEntry.empty');

  const handleClick = () => {
    if (buttonRef.current) {
      onOpen(buttonRef.current.getBoundingClientRect());
    } else {
      // Fallback: pass a zero rect if ref isn't available
      onOpen(new DOMRect());
    }
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      data-long-text-editor-trigger
      data-long-text-editor-active={isActive ? 'true' : undefined}
      data-floating-editor-anchor={anchorKey}
      onClick={handleClick}
      className={[
        'long-text-field-entry group relative w-full min-w-0 max-w-full cursor-pointer overflow-hidden rounded-[22px] border p-3 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]',
        isActive
          ? 'long-text-field-entry-active border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] ring-1 ring-[var(--theme-accent)]'
          : 'border-[var(--border-soft)] bg-[var(--bg-card-muted)] hover:border-[var(--theme-accent)] hover:bg-[var(--theme-accent-soft)]',
      ].join(' ')}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0 max-w-full overflow-hidden">
          <div className="long-text-field-entry-label text-sm font-medium text-[var(--text-secondary)]">{label}</div>
          <div className={`long-text-field-entry-status ${isActive ? 'mt-1 text-xs font-medium text-[var(--theme-accent)]' : 'mt-1 text-xs text-[var(--text-muted)]'}`}>
            {statusText}
          </div>
        </div>
        <span
          data-long-text-editor-trigger
          className={[
            'long-text-field-entry-action',
            'inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors',
            isActive
              ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] ring-1 ring-[var(--theme-accent)]'
              : 'text-[var(--theme-accent)] hover:opacity-80',
          ].join(' ')}
        >
          <Maximize2 className="h-3 w-3" />
          {isActive ? t('longTextEntry.editing') : t('longTextEntry.open')}
        </span>
      </div>

      <p
        className={[
          'long-text-field-entry-preview',
          'mt-2 w-full min-w-0 max-w-full text-xs leading-5 break-words [overflow-wrap:anywhere]',
          hasContent ? 'whitespace-pre-wrap text-[var(--text-secondary)]' : 'is-empty text-[var(--text-muted)]',
        ].join(' ')}
        style={{
          display: '-webkit-box',
          WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {preview}
      </p>
    </button>
  );
}
