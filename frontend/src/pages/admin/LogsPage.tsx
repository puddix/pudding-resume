import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownToLine, Braces, ChevronRight, Download, History, List, Radio, RefreshCw, ScrollText } from 'lucide-react';
import { downloadAdminLogs, fetchAdminLogs } from '../../api/admin';
import type { AdminLogEntry } from '../../types/admin';
import { getErrorMessage } from '../../utils/errors';
import { useToast } from '../../components/common/Toast';
import { AdminButton, AdminCard, AdminPage, AdminPageHeader } from './adminStyles';
import { AdminSegments, ListSearch, ListSelect } from './AdminListControls';
import { LogDetailDrawer, LogLevel, LogMessage } from './LogDetailDrawer';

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
  const { showToast } = useToast();
  const [display, setDisplay] = useState<'table' | 'raw'>('table');
  const [selected, setSelected] = useState<AdminLogEntry | null>(null);
  const [source, setSource] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [away, setAway] = useState(false);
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
  const viewportRef = useRef<HTMLElement | null>(null);
  const jumpFrame = useRef<number | null>(null);
  const inFlight = useRef(false);
  const followsTail = useRef(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(async (incremental = false) => {
    if (incremental && inFlight.current) return;
    inFlight.current = true;
    const currentRequest = ++requestNumber.current;
    if (!incremental) setLoading(true);
    try {
      const result = await fetchAdminLogs({
        limit: incremental ? 200 : mode === 'history' ? 2000 : 500,
        after: incremental ? cursor.current : undefined,
        level, source, query,
      });
      if (currentRequest !== requestNumber.current) return;
      const incoming = result.entries ?? [];
      const processRestarted = incremental && (result.next_cursor ?? 0) < cursor.current;
      if (!incremental || processRestarted) setEntries(incoming);
      else if (incoming.length) setEntries(current => [...current, ...incoming].slice(-MAX_VISIBLE_LOGS));
      setTotal(result.total ?? 0);
      setDropped(result.dropped ?? 0);
      cursor.current = result.next_cursor ?? result.total ?? cursor.current;
      setLastUpdatedAt(new Date());
      setError('');
    } catch (loadError) {
      if (currentRequest !== requestNumber.current) return;
      setError(getErrorMessage(loadError, t('logs.loadFailed')));
    } finally {
      if (currentRequest === requestNumber.current) {
        inFlight.current = false;
        setLoading(false);
      }
    }
  }, [level, mode, source, query, t]);

  useEffect(() => {
    cursor.current = 0;
    followsTail.current = mode === 'live';
    setTotal(0);
    setDropped(0);
    setLastUpdatedAt(null);
    setAway(false);
    if (viewportRef.current) viewportRef.current.scrollTop = 0;
    setEntries([]);
    setError('');
    void load(false);
    return () => { requestNumber.current += 1; };
  }, [load, mode]);

  useEffect(() => {
    if (mode !== 'live') return;
    const timer = window.setInterval(() => void load(true), 2500);
    return () => window.clearInterval(timer);
  }, [load, mode]);

  useEffect(() => {
    if (mode !== 'live' || !followsTail.current || jumpFrame.current !== null || entries.length === 0) return;
    const viewport = viewportRef.current;
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, [entries, mode, display]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob = await downloadAdminLogs({ level, source, query: search.trim() });
      downloadBlob(blob, downloadFilename());
    } catch (downloadError) {
      showToast(getErrorMessage(downloadError, t('logs.downloadFailed')), 'error');
    } finally {
      setDownloading(false);
    }
  };

  const rows = useMemo(() => entries.map(entry => {
    if (display === 'raw') return <span key={entry.id}>{entry.raw || fallbackRawLog(entry)}</span>;
    const timestamp = new Date(entry.timestamp);
    return (
      <tr key={entry.id} onClick={() => setSelected(entry)}>
        <td><time dateTime={entry.timestamp} title={timestamp.toLocaleString()}>
          {timestamp.toTimeString().slice(0, 8)}<small>.{String(timestamp.getMilliseconds()).padStart(3, '0')}</small>
        </time></td>
        <td><LogLevel level={entry.level} /></td>
        <td className="log-source">{entry.source.toUpperCase()}</td>
        <td className="log-message"><LogMessage entry={entry} /></td>
        <td><button type="button" aria-label={t('logs.inspect', { id: entry.id })} title={t('logs.detail')}><ChevronRight size={15} /></button></td>
      </tr>
    );
  }), [entries, display, t]);

  const reset = () => {
    setLevel('');
    setSource('');
    setSearch('');
    setQuery('');
  };
  const updateFollowState = (viewport: HTMLElement) => {
    followsTail.current = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 60;
    setAway(!followsTail.current);
  };
  const jumpToLatest = () => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    followsTail.current = true;
    setAway(false);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      viewport.scrollTop = viewport.scrollHeight;
      return;
    }

    const start = viewport.scrollTop;
    const startedAt = performance.now();
    let lastTop = start;
    const step = (now: number) => {
      jumpFrame.current = null;
      // Let manual scrolling interrupt the jump.
      if (viewport.scrollTop !== lastTop) {
        updateFollowState(viewport);
        return;
      }
      const progress = Math.min(1, Math.max(0, now - startedAt) / 380);
      const bottom = viewport.scrollHeight - viewport.clientHeight;
      viewport.scrollTop = start + (bottom - start) * (1 - (1 - progress) ** 3);
      lastTop = viewport.scrollTop;
      if (progress < 1) jumpFrame.current = requestAnimationFrame(step);
    };
    jumpFrame.current = requestAnimationFrame(step);
  };

  const scrollProps = {
    ref: useCallback((node: HTMLElement | null) => {
      if (jumpFrame.current !== null) cancelAnimationFrame(jumpFrame.current);
      jumpFrame.current = null;
      viewportRef.current = node;
    }, []),
    onScroll: (event: React.UIEvent<HTMLElement>) => {
      if (jumpFrame.current !== null) return;
      updateFollowState(event.currentTarget);
    },
  };

  return (
    <AdminPage className="admin-workspace admin-logs">
      <AdminPageHeader title={t('logs.title')} description={t('logs.subtitle')}
        meta={<span className={`admin-pill ${error ? 'is-amber' : mode === 'live' ? 'is-green' : 'is-blue'}`}>
          <i />{t(error ? 'logs.offline' : `logs.${mode}`)}
        </span>}
        actions={<AdminButton variant="primary" title={t('logs.downloadHint')} onClick={handleDownload} disabled={downloading}>
          <Download size={16} />{t(downloading ? 'logs.downloading' : 'logs.download')}
        </AdminButton>}
      />

      <AdminCard className="admin-list log-viewer p-3 sm:p-4">
        <div className="log-modes">
          <AdminSegments label={t('logs.tabs.label')} value={mode} onChange={setMode}
            options={[[ 'live', t('logs.tabs.live'), Radio ], [ 'history', t('logs.tabs.history'), History ]]} />
          <p className="admin-caption">{t(`logs.tabs.${mode}Hint`)}</p>
        </div>
        <div className="admin-toolbar">
          <ListSearch placeholder={t('logs.search')} value={search} clearLabel={t('users.clearSearch')} onChange={setSearch} />
          <ListSelect value={level} onChange={setLevel} label={t('logs.level.label')} buttonLabel={t('logs.level.label')}
            options={['', 'debug', 'info', 'warn', 'error'].map(key => [key, t(`logs.level.${key || 'all'}`)])} />
          <ListSelect value={source} onChange={setSource} label={t('logs.source.label')} buttonLabel={t('logs.source.label')}
            options={['', 'app', 'http'].map(key => [key, t(`logs.source.${key || 'all'}`)])} />
          <div className="admin-toolbar-tools">
            <button type="button" className="admin-list-control" aria-label={t('logs.refresh')} title={t('logs.refresh')}
              disabled={loading} onClick={() => void load(false)}>
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <AdminSegments label={t('logs.display')} value={display} onChange={setDisplay}
              options={[[ 'table', t('logs.table'), List ], [ 'raw', t('logs.raw'), Braces ]]} />
          </div>
        </div>
        {error && <p role="alert" className="log-warning">{error}</p>}
        {dropped > 0 && <p className="log-warning">{t('logs.dropped', { count: dropped })}</p>}
        <div className="log-frame" aria-busy={loading}>
          {!rows.length ? (
            <div className="admin-list-empty" role="status">
              {loading ? <RefreshCw size={20} className="animate-spin" /> : <ScrollText size={26} />}
              {t(loading ? 'logs.loading' : error ? 'logs.loadFailed' : 'logs.empty')}
              {!loading && (error || source || query || level) && (
                <button type="button" className="admin-list-control" onClick={error ? () => void load() : reset}>
                  {t(error ? 'users.retry' : 'logs.reset')}
                </button>
              )}
            </div>
          ) : display === 'raw' ? <pre className="log-raw log-viewport" {...scrollProps}>{rows}</pre> : (
            <table className="admin-grid log-table" aria-label={t('logs.title')}>
              <thead><tr>
                <th scope="col">{t('logs.time')}</th>
                <th scope="col">{t('logs.levelTitle')}</th>
                <th scope="col">{t('logs.sourceTitle')}</th>
                <th scope="col">{t('logs.content')}</th>
                <th scope="col"><span className="sr-only">{t('logs.detail')}</span></th>
              </tr></thead>
              <tbody className="log-viewport" {...scrollProps}>{rows}</tbody>
            </table>
          )}
          {mode === 'live' && away && <button type="button" className="admin-list-control log-jump" onClick={jumpToLatest}>
            <ArrowDownToLine size={14} />{t('logs.latest')}
          </button>}
        </div>
        <div className="log-summary admin-caption">
          <span>{t('logs.visible', { count: entries.length, total })}</span>
          {lastUpdatedAt && <span>{t('logs.updatedAt', { time: lastUpdatedAt.toLocaleTimeString([], { hour12: false }) })}</span>}
        </div>
      </AdminCard>
      {selected && <LogDetailDrawer entry={selected} raw={selected.raw || fallbackRawLog(selected)} onExited={() => setSelected(null)} />}
    </AdminPage>
  );
}
