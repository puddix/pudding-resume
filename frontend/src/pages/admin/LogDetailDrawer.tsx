import { useState } from 'react';
import { Braces, Copy, FileText, ListTree, ScrollText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AdminLogEntry } from '../../types/admin';
import { useToast } from '../../components/common/Toast';
import { AdminButton, AdminFormDrawer } from './adminStyles';
import { RecordHeading } from './AdminListControls';

export function LogLevel({ level }: { level: AdminLogEntry['level'] }) {
  return <span className={`log-level is-${level}`}>{level.toUpperCase()}</span>;
}

export function LogMessage({ entry }: { entry: AdminLogEntry }) {
  const { method, path, status } = entry.attributes ?? {};
  if (entry.source !== 'http' || entry.message !== 'http_request' || !method || !path) {
    return <span className="log-text">{entry.message}</span>;
  }
  return (
    <span className="log-http">
      <strong>{String(method)}</strong>{' '}
      <span className="log-text">{String(path)}</span>
      {status != null && <span className="log-status"> · {String(status)}</span>}
    </span>
  );
}

export function LogDetailDrawer({ entry, raw, onExited }: {
  entry: AdminLogEntry;
  raw: string;
  onExited: () => void;
}) {
  const { t } = useTranslation('admin', { keyPrefix: 'logs' });
  const { t: common } = useTranslation('common');
  const { showToast } = useToast();
  const [open, setOpen] = useState(true);
  const close = () => setOpen(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      showToast(t('copied'), 'success');
    } catch {
      showToast(t('copyFailed'), 'error');
    }
  };
  const attributes = Object.entries(entry.attributes ?? {});
  return (
    <AdminFormDrawer open={open} onClose={close} onExited={onExited}
      ariaLabel={t('detail')} className="admin-list admin-record log-detail-drawer">
      <header>
        <RecordHeading
          icon={<span className="admin-record-icon"><ScrollText size={18} /></span>}
          title={`${t('detail')} #${entry.id}`}
          subtitle={`${t(`source.${entry.source}`)} · ${new Date(entry.timestamp).toLocaleString([], { hour12: false })}`}
          badge={<LogLevel level={entry.level} />}
          onClose={close}
        />
      </header>
      <div className="admin-record-body">
        <section>
          <h3 className="admin-section-title"><FileText />{t('content')}</h3>
          <p className="log-detail-message"><LogMessage entry={entry} /></p>
        </section>
        {attributes.length > 0 && (
          <section>
            <h3 className="admin-section-title"><ListTree />{t('attrs')}</h3>
            <dl className="log-attributes">
              {attributes.map(([key, value]) => (
                <div key={key}><dt>{key}</dt><dd>{typeof value === 'string' ? value : JSON.stringify(value, null, 2)}</dd></div>
              ))}
            </dl>
          </section>
        )}
        <section>
          <h3 className="admin-section-title"><Braces />{t('raw')}</h3>
          <pre className="log-detail-raw">{raw}</pre>
        </section>
      </div>
      <footer>
        <AdminButton onClick={close}>{common('button.close')}</AdminButton>
        <AdminButton variant="primary" onClick={copy}><Copy size={15} />{t('copy')}</AdminButton>
      </footer>
    </AdminFormDrawer>
  );
}
