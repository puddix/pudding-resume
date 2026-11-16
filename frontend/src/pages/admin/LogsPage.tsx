import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, History, Radio, RefreshCw } from 'lucide-react';
import { downloadAdminLogs, fetchAdminLogs } from '../../api/admin';
import type { AdminLogEntry } from '../../types/admin';
import { getErrorMessage } from '../../utils/errors';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminIconButton,
  AdminPage,
  AdminPageHeader,
  AdminSelect,
  cn,
} from './adminStyles';

type LogMode = 'live' | 'history';

const MAX_VISIBLE_LOGS = 800;

function fallbackRawLog(entry: AdminLogEntry): string {
  const payload: Record<string, unknown> = {
    time: entry.timestamp,
    level: entry.level.toUpperCase(),
    source: entry.source,
    msg: entry.message,
  };
  Object.entries(entry.attributes ?? {}).forEach(([key, value]) => {
    payload[key in payload ? `attr.${key}` : key] = value;
  });
  return JSON.stringify(payload);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function downloadFilename() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `pudding-backend-logs-${stamp}.log`;
}

export default function LogsPage() {
  const { t } = useTranslation('admin');
  const [mode, setMode] = useState<LogMode>('live');
  const [entries, setEntries] = useState<AdminLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [dropped, setDropped] = useState(0);
  const [level, setLevel] = useState('');
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const requestNumber = useRef(0);
  const cursor = useRef(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const followsTail = useRef(true);

  const load = useCallback(async (incremental = false) => {
    const currentRequest = ++requestNumber.current;
    if (!incremental) setLoading(true);
    try {
      const result = await fetchAdminLogs({
        limit: incremental ? 200 : mode === 'history' ? 2000 : 500,
        after: incremental ? cursor.current : undefined,
        level,
      });
      if (currentRequest !== requestNumber.current) return;
      const incoming = result.entries ?? [];
      const processRestarted = incremental && (result.next_cursor ?? 0) < cursor.current;
      setEntries((current) => (
        incremental && !processRestarted
          ? [...current, ...incoming].slice(-MAX_VISIBLE_LOGS)
          : incoming
      ));
      setTotal(result.total ?? 0);
      setDropped(result.dropped ?? 0);
      cursor.current = result.next_cursor ?? result.total ?? cursor.current;
      setLastUpdatedAt(new Date());
      setError('');
    } catch (loadError) {
      if (currentRequest !== requestNumber.current) return;
      setError(getErrorMessage(loadError, t('logs.loadFailed')));
    } finally {
      if (currentRequest === requestNumber.current) setLoading(false);
    }
  }, [level, mode, t]);

  useEffect(() => {
    requestNumber.current += 1;
    cursor.current = 0;
    followsTail.current = mode === 'live';
    setEntries([]);
    setError('');
    void load(false);
  }, [level, load, mode]);

  useEffect(() => {
    if (mode !== 'live') return;
    const timer = window.setInterval(() => void load(true), 2500);
    return () => window.clearInterval(timer);
  }, [load, mode]);

  useEffect(() => {
    if (mode !== 'live' || !followsTail.current || entries.length === 0) return;
    const viewport = viewportRef.current;
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, [entries, mode]);

  const rawLines = useMemo(
    () => entries.map((entry) => ({ id: entry.id, text: entry.raw || fallbackRawLog(entry) })),
    [entries],
  );

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob = await downloadAdminLogs({ level });
      downloadBlob(blob, downloadFilename());
      setError('');
    } catch (downloadError) {
      setError(getErrorMessage(downloadError, t('logs.downloadFailed')));
    } finally {
      setDownloading(false);
    }
  };

  const modes: Array<{ value: LogMode; icon: typeof Radio }> = [
    { value: 'live', icon: Radio },
    { value: 'history', icon: History },
  ];

  return (
    <AdminPage className="-mt-3 sm:-mt-4">
      <AdminPageHeader
        title={t('logs.title')}
        description={t('logs.subtitle')}
        meta={(
          <AdminBadge tone={mode === 'live' ? 'success' : 'neutral'}>
            {mode === 'live' && <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse" />}
            {t(`logs.tabs.${mode}`)}
          </AdminBadge>
        )}
      />

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div
          role="tablist"
          aria-label={t('logs.tabs.label')}
          className="inline-flex w-full shrink-0 rounded-2xl border border-gray-100 bg-white p-2 shadow-[0_8px_30px_rgba(15,23,42,0.035)] dark:border-white/[0.08] dark:bg-white/[0.045] sm:w-auto"
        >
          {modes.map(({ value, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              onClick={() => setMode(value)}
              className={cn(
                'flex h-10 flex-1 items-center justify-center gap-2 rounded-[10px] px-5 text-sm font-medium transition-colors sm:flex-none',
                mode === value
                  ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-200',
              )}
            >
              <Icon size={16} />
              {t(`logs.tabs.${value}`)}
            </button>
          ))}
        </div>
        <AdminCard className="flex min-w-0 flex-1 flex-col gap-2 p-2 sm:flex-row sm:items-center">
          <AdminSelect
            value={level}
            onChange={setLevel}
            className="w-full shrink-0 sm:w-44"
            ariaLabel={t('logs.level.label')}
            options={['', 'debug', 'info', 'warn', 'error'].map((value) => ({
              value,
              label: t(`logs.level.${value || 'all'}`),
            }))}
          />
          <p className="min-w-0 flex-1 px-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            {t(`logs.tabs.${mode}Hint`)}
          </p>
          <AdminButton
            variant="primary"
            onClick={() => void handleDownload()}
            disabled={downloading}
            className="w-full shrink-0 sm:w-auto"
          >
            <Download size={16} />
            {t(downloading ? 'logs.downloading' : 'logs.download')}
          </AdminButton>
        </AdminCard>
      </div>

      {dropped > 0 && (
        <p className="text-xs text-amber-600 dark:text-amber-300">
          {t('logs.dropped', { count: dropped })}
        </p>
      )}
      {error && (
        <AdminCard className="border-red-200 p-4 text-sm text-red-600 dark:border-red-900/50 dark:text-red-300">
          {error}
        </AdminCard>
      )}

      <AdminCard className="overflow-hidden">
        <div className="flex min-h-12 items-center justify-between gap-3 border-b border-gray-100 bg-slate-50/70 px-4 dark:border-white/[0.08] dark:bg-white/[0.025]">
          <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--theme-accent)]" />
            <span className="font-medium text-slate-700 dark:text-slate-200">{t(`logs.tabs.${mode}`)}</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="truncate">{t('logs.visible', { count: entries.length, total })}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {lastUpdatedAt && (
              <span className="hidden text-[11px] text-slate-400 sm:inline">
                {t('logs.updatedAt', { time: lastUpdatedAt.toLocaleTimeString([], { hour12: false }) })}
              </span>
            )}
            <AdminIconButton
              aria-label={t('logs.refresh')}
              title={t('logs.refresh')}
              onClick={() => void load(false)}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </AdminIconButton>
          </div>
        </div>

        <div
          ref={viewportRef}
          onScroll={(event) => {
            const element = event.currentTarget;
            followsTail.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
          }}
          className="min-h-[430px] max-h-[calc(100vh-390px)] overflow-auto bg-[#FCFCFD] dark:bg-[#0B0F19]"
        >
          {!loading && rawLines.length === 0 && (
            <div className="flex min-h-[430px] items-center justify-center px-6 text-center text-sm text-slate-400">
              {t('logs.empty')}
            </div>
          )}
          {loading && rawLines.length === 0 && (
            <div className="flex min-h-[430px] items-center justify-center text-sm text-slate-400">
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              {t('logs.loading')}
            </div>
          )}
          {rawLines.length > 0 && (
            <pre className="min-w-full w-max p-4 font-mono text-[12px] leading-6 text-slate-700 dark:text-slate-300 sm:p-5 sm:text-[12.5px]">
              {rawLines.map((line) => (
                <span key={line.id} className="block whitespace-pre">{line.text}</span>
              ))}
            </pre>
          )}
        </div>
      </AdminCard>
    </AdminPage>
  );
}
