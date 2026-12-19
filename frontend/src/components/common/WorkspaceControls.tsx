import { useId, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react';
import { useOutsideClick } from '../../hooks/useOutsideClick';

export const workspaceCardClass =
  'rounded-2xl border border-gray-100 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.035)] transition-[border-color,box-shadow] duration-200 dark:border-white/[0.08] dark:bg-white/[0.045]';

export function ListDropdown({ label, trigger, children, listboxId }: {
  label: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  listboxId?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  useOutsideClick({ open, refs: [root], onOutsideClick: () => setOpen(false) });
  const close = () => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  };

  return (
    <div
      ref={root}
      className={listboxId ? 'relative admin-list-select' : 'relative'}
      onKeyDown={event => { if (open && event.key === 'Escape') { event.stopPropagation(); close(); } }}
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    >
      <button
        type="button"
        ref={button}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup={listboxId ? 'listbox' : undefined}
        aria-controls={open ? listboxId : undefined}
        title={label}
        className="admin-list-control"
        onKeyDown={event => {
          if (listboxId && !open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            event.currentTarget.click();
          }
        }}
        onClick={event => {
          const rect = event.currentTarget.getBoundingClientRect();
          const bounds = root.current?.closest('[data-list-scroll]')?.getBoundingClientRect();
          const below = (bounds?.bottom ?? window.innerHeight) - rect.bottom;
          const above = rect.top - (bounds?.top ?? 0);
          const upwards = below < 240 && above > below;
          setAbove(upwards);
          root.current?.style.setProperty('--menu-space', `${Math.max(72, (upwards ? above : below) - 12)}px`);
          setOpen(!open);
        }}
      >
        {trigger}
      </button>
      {open && (
        <div className={`admin-list-dropdown ${above ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}>
          {children(close)}
        </div>
      )}
    </div>
  );
}

export function ListSelect<T extends string | number>({ label, buttonLabel, value, options, onChange }: {
  label: string;
  buttonLabel?: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  const id = useId();
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.find(([key]) => key === value)?.[1] ?? label;

  return (
    <ListDropdown
      label={buttonLabel ?? selected}
      listboxId={id}
      trigger={<><span className="truncate">{selected}</span><ChevronDown size={14} aria-hidden /></>}
    >
      {close => (
        <div id={id} role="listbox" aria-label={label}>
          {options.map(([key, text], index) => (
            <button
              key={key}
              ref={node => { items.current[index] = node; }}
              type="button"
              role="option"
              aria-selected={key === value}
              autoFocus={key === value || (index === 0 && !options.some(([option]) => option === value))}
              tabIndex={-1}
              onKeyDown={event => {
                const last = options.length - 1;
                let next: number;
                switch (event.key) {
                  case 'ArrowDown': next = index === last ? 0 : index + 1; break;
                  case 'ArrowUp': next = index === 0 ? last : index - 1; break;
                  case 'Home': next = 0; break;
                  case 'End': next = last; break;
                  default: return;
                }
                event.preventDefault();
                items.current[next]?.focus();
              }}
              onClick={() => {
                if (key !== value) onChange(key);
                close();
              }}
            >
              <span className="truncate">{text}</span>
              {key === value && <Check size={15} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </ListDropdown>
  );
}

export function SegmentedControl<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: [T, string, LucideIcon?][];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <div className="admin-segments" role="group" aria-label={label}>
      {options.map(([key, title, Icon]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
          {Icon && <Icon size={15} aria-hidden />}{title}
        </button>
      ))}
    </div>
  );
}
