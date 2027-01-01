import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { addDays, addMonths, addYears, format, startOfMonth, startOfWeek } from 'date-fns';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useOutsideClick } from '../../hooks/useOutsideClick';
import { ListSelect } from './AdminListControls';

type View = 'days' | 'months' | 'years';
const clockOptions = (count: number) => Array.from({ length: count }, (_, index): [string, string] => {
  const text = String(index).padStart(2, '0');
  return [text, text];
});
const hours = clockOptions(24);
const minutes = clockOptions(60);

export function localMinute(value?: string | Date | null) {
  return value ? format(new Date(value), "yyyy-MM-dd'T'HH:mm") : '';
}

export function isLocalMinute(value: string) {
  // A round trip also rejects impossible dates and skipped local hours.
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && localMinute(value) === value;
}

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}

export function AdminDateTimePicker({ label, value, onChange, invalid }: Props) {
  const { t, i18n } = useTranslation('admin', { keyPrefix: 'dateTime' });
  const { t: common } = useTranslation('common');
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const focusCell = useRef(false);
  const [view, setView] = useState<View>('days');
  const [draft, setDraft] = useState('');
  const open = Boolean(draft);

  const show = (trigger: HTMLElement, keyboard = false) => {
    opener.current = trigger;
    focusCell.current = keyboard;
    setView('days');
    setDraft(isLocalMinute(value) ? value : localMinute(new Date()));
  };
  const close = () => {
    setDraft('');
    opener.current?.focus({ preventScroll: true });
  };
  useOutsideClick({ open, refs: [root, panel], onOutsideClick: () => setDraft('') });

  // The drawer scrolls independently. Keep the popover outside its clipping region.
  useLayoutEffect(() => {
    const anchor = input.current;
    const popup = panel.current;
    if (!open || !anchor || !popup) return;
    const scroller = anchor.closest('[data-list-scroll]');
    const viewport = window.visualViewport;
    const position = () => {
      const rect = anchor.getBoundingClientRect();
      const bounds = scroller?.getBoundingClientRect();
      if (bounds && (rect.bottom < bounds.top || rect.top > bounds.bottom)) {
        setDraft('');
        return;
      }
      const minTop = (viewport?.offsetTop ?? 0) + 8;
      const available = (viewport?.height ?? window.innerHeight) - 16;
      popup.style.maxHeight = available + 'px';
      const { offsetHeight: height, offsetWidth: width } = popup;
      const below = minTop + available - rect.bottom;
      const above = below < height + 6 && rect.top - minTop > below;
      const top = above ? rect.top - height - 6 : rect.bottom + 6;
      const left = rect.left + width > window.innerWidth - 8 ? rect.right - width : rect.left;
      popup.style.left = Math.max(8, Math.min(left, window.innerWidth - width - 8)) + 'px';
      popup.style.top = Math.max(minTop, Math.min(top, minTop + available - height)) + 'px';
    };
    position();
    scroller?.addEventListener('scroll', position);
    window.addEventListener('resize', position);
    viewport?.addEventListener('resize', position);
    viewport?.addEventListener('scroll', position);
    return () => {
      scroller?.removeEventListener('scroll', position);
      window.removeEventListener('resize', position);
      viewport?.removeEventListener('resize', position);
      viewport?.removeEventListener('scroll', position);
    };
  }, [open, view]);

  useLayoutEffect(() => {
    if (!open || !focusCell.current) return;
    panel.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    focusCell.current = false;
  }, [open, draft, view]);

  const calendar = () => {
    const locale = i18n.resolvedLanguage || i18n.language;
    const [date, time] = draft.split('T');
    const [hour, minute] = time.split(':');
    const current = new Date(date + 'T12:00');
    const year = current.getFullYear();
    const firstYear = Math.floor(year / 12) * 12;
    const firstDay = startOfWeek(addDays(startOfMonth(current), -1));
    const today = format(new Date(), 'yyyy-MM-dd');
    const dayLabel = new Intl.DateTimeFormat(locale, { dateStyle: 'long' });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
    const monthLabel = new Intl.DateTimeFormat(locale, { month: 'short' });
    const heading = view === 'days' ? current.toLocaleDateString(locale, { year: 'numeric', month: 'long' })
      : view === 'months' ? common('date.yearLabel', { year })
      : Math.max(1, firstYear) + ' – ' + Math.min(9999, firstYear + 11);
    const inRange = (day: Date) => day.getFullYear() >= 1 && day.getFullYear() <= 9999;
    const move = (steps: number) => {
      if (view === 'days') return addMonths(current, steps);
      if (view === 'months') return addYears(current, steps);
      const target = firstYear + steps * 12;
      return addYears(current, (target === 0 ? 1 : target) - year);
    };
    const pick = (day: Date, next = view, focus = false) => {
      if (!inRange(day)) return;
      focusCell.current = focus;
      setDraft(format(day, 'yyyy-MM-dd') + 'T' + time);
      setView(next);
    };
    const navigate = (event: KeyboardEvent) => {
      const across = view === 'days' ? 7 : 4;
      const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across };
      const step = steps[event.key];
      if (!step) return;
      event.preventDefault();
      const shift = view === 'days' ? addDays : view === 'months' ? addMonths : addYears;
      pick(shift(current, step), view, true);
    };
    const valid = isLocalMinute(draft);
    return (
      <div ref={panel} id={id + '-panel'} role="dialog" tabIndex={-1} aria-label={label} data-list-scroll
        className="admin-list admin-calendar glass-panel field-more-menu-enter">
        <header>
          <button type="button" disabled={!inRange(move(-1))} aria-label={t(`${view}.previous`)}
            onClick={() => pick(move(-1))}><ChevronLeft size={16} /></button>
          <button type="button" onClick={() => pick(current, view === 'months' ? 'years' : 'months', true)}>
            {heading}<ChevronDown size={14} />
          </button>
          <button type="button" disabled={!inRange(move(1))} aria-label={t(`${view}.next`)}
            onClick={() => pick(move(1))}><ChevronRight size={16} /></button>
        </header>
        <div className={'admin-calendar-grid is-' + view} onKeyDown={navigate}>
          {view === 'days' && Array.from({ length: 7 }, (_, i) => (
            <span key={i}>{weekday.format(addDays(firstDay, i))}</span>
          ))}
          {Array.from({ length: view === 'days' ? 42 : 12 }, (_, i) => {
            const day = view === 'days' ? addDays(firstDay, i) : view === 'months'
              ? addMonths(current, i - current.getMonth()) : addYears(current, firstYear + i - year);
            if (!inRange(day)) return <span key={'empty-' + i} />;
            const key = format(day, 'yyyy-MM-dd');
            const selected = date === key;
            return (
              <button type="button" key={key} tabIndex={selected ? 0 : -1}
                aria-pressed={selected} aria-current={view === 'days' && key === today ? 'date' : undefined}
                aria-label={view === 'days' ? dayLabel.format(day) : undefined}
                className={view === 'days' && day.getMonth() !== current.getMonth() ? 'is-neighbor' : undefined}
                onClick={() => pick(day, view === 'years' ? 'months' : 'days', view !== 'days')}>
                {view === 'days' ? day.getDate() : view === 'months' ? monthLabel.format(day) : day.getFullYear()}
              </button>
            );
          })}
        </div>
        <div className="admin-calendar-clock">
          <span><Clock3 size={14} />{t('time')}</span>
          <ListSelect label={t('hour')} buttonLabel={t('hour')} options={hours} value={hour}
            onChange={h => setDraft(date + 'T' + h + ':' + minute)} />
          <b>:</b>
          <ListSelect label={t('minute')} buttonLabel={t('minute')} options={minutes} value={minute}
            onChange={m => setDraft(date + 'T' + hour + ':' + m)} />
        </div>
        {!valid && <p role="alert">{t('invalid')}</p>}
        <footer>
          <button type="button" onClick={() => { setDraft(localMinute(new Date())); setView('days'); }}>{t('now')}</button>
          <button type="button" onClick={() => { onChange(''); close(); }}><Trash2 size={13} />{common('button.clear')}</button>
          <button type="button" disabled={!valid} onClick={() => { onChange(draft); close(); }}><Check size={14} />{common('button.ok')}</button>
        </footer>
      </div>
    );
  };

  return (
    <div ref={root} className="admin-date-picker"
      onBlur={event => {
        const next = event.relatedTarget;
        if (next && !root.current?.contains(next) && !panel.current?.contains(next)) setDraft('');
      }}
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          close();
        }
      }}>
      <label className="admin-label" htmlFor={id}>{label}</label>
      <div>
        <input ref={input} id={id} type="text" className="admin-input" autoComplete="off" maxLength={16}
          aria-invalid={invalid} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id + '-panel' : undefined}
          placeholder="YYYY-MM-DD HH:mm" value={value.replace('T', ' ')}
          onChange={event => { setDraft(''); onChange(event.target.value.replace(' ', 'T').replace(/\//g, '-')); }}
          onClick={event => { if (!open) show(event.currentTarget); }}
          onKeyDown={event => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              if (!open) show(event.currentTarget, true);
              else panel.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
            } else if (open && event.key === 'Enter') close();
          }} />
        <button type="button" aria-label={t('choose', { label })} aria-haspopup="dialog" aria-expanded={open}
          onClick={event => open ? close() : show(event.currentTarget, event.detail === 0)}><Calendar size={15} /></button>
      </div>
      {open && createPortal(calendar(), document.body)}
    </div>
  );
}
