import { useState } from 'react';
import { Columns2, FlaskConical, Info, LoaderCircle, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { previewPrompt, type PreviewResult, type PromptItem } from '../../api/aiPrompts';
import { getAIConfig } from '../../utils/aiConfig';
import { getErrorMessage } from '../../utils/errors';
import { AdminButton, AdminInput, AdminSelect } from './adminStyles';

function sample(key: string) {
  const summary = key.endsWith('-en')
    ? 'Responsible for frontend development. Built an order dashboard using React and TypeScript.'
    : '负责前端开发，使用 React 和 TypeScript 搭建订单管理看板。';
  return key.startsWith('ats-') || key === 'translate'
    ? JSON.stringify({ personalInfo: { targetRole: key.endsWith('-en') ? 'Frontend Engineer' : '前端工程师' }, summary }, null, 2)
    : summary;
}

interface Run {
  live: boolean;
  result?: PreviewResult;
  error?: string;
}

export function PromptPreview({ item, content, officialModel }: {
  item: PromptItem;
  content: string;
  officialModel: string;
}) {
  const { t } = useTranslation('admin', { keyPrefix: 'prompts' });
  const ats = item.key.startsWith('ats-');
  const [source, setSource] = useState(officialModel ? 'official' : 'custom');
  const [input, setInput] = useState(() => sample(item.key));
  const [section, setSection] = useState('');
  const [job, setJob] = useState(ats ? (item.key.endsWith('-en')
    ? 'Frontend engineer with React, TypeScript and data visualization experience.'
    : '招聘前端工程师，熟悉 React、TypeScript，具备数据可视化经验。') : '');
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<{ signature: string; runs: Run[] }>();
  const signature = JSON.stringify([input, job, section, source, item.version, content]);
  const custom = getAIConfig().modelName;
  const options = [
    ...(officialModel ? [{ value: 'official', label: t('official') + ' · ' + officialModel }] : []),
    { value: 'custom', label: t('personal') + (custom ? ' · ' + custom : '') },
  ];
  const run = async (compare: boolean) => {
    setBusy(true);
    setReport(undefined);
    const test = async (live: boolean): Promise<Run> => {
      try {
        const result = await previewPrompt(item.key, {
          input, job, section, content: live ? item.published : content.trim(), official: source === 'official',
        });
        return { live, result };
      } catch (error) {
        return { live, error: getErrorMessage(error, t('failed')) };
      }
    };
    const runs = await Promise.all(compare ? [test(true), test(false)] : [test(false)]);
    setReport({ signature, runs });
    setBusy(false);
  };
  const disabled = busy || !input.trim() || !content.trim() || (ats && !job.trim());

  return (
    <section className="prompt-panel prompt-preview">
      <div className="prompt-heading">
        <span className="admin-record-icon"><FlaskConical size={17} /></span>
        <div>
          <h3>{t('test')}</h3>
          <p className="admin-caption">{t('testHint')}</p>
        </div>
      </div>
      <div>
        <span className="admin-label">{t('model')}</span>
        <AdminSelect ariaLabel={t('model')} options={options} value={source} onChange={setSource} />
      </div>
      <label>
        <span className="admin-label">{t(ats || item.key === 'translate' ? 'json' : 'sample')}</span>
        <textarea spellCheck={false} rows={ats ? 5 : item.key === 'polish' ? 6 : 9} value={input}
          className="prompt-area" onChange={e => setInput(e.target.value)} />
      </label>
      {ats && <label>
        <span className="admin-label">{t('job')}</span>
        <textarea rows={3} value={job} className="prompt-area" spellCheck={false} onChange={e => setJob(e.target.value)} />
      </label>}
      {item.key === 'polish' && <label>
        <span className="admin-label">{t('section')}</span>
        <AdminInput value={section} placeholder="projects" onChange={e => setSection(e.target.value)} />
      </label>}
      <div className="prompt-test-actions">
        <AdminButton variant="primary" onClick={() => run(false)} disabled={disabled}>
          {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Play size={15} />}{t(busy ? 'running' : 'run')}
        </AdminButton>
        <AdminButton onClick={() => run(true)} disabled={disabled || content.trim() === item.published}>
          <Columns2 size={15} />{t('compare')}
        </AdminButton>
      </div>
      <p className="admin-caption prompt-cost"><Info size={14} />{t('cost')}</p>
      <div aria-live="polite" aria-busy={busy} className="space-y-3 empty:hidden">
        {report && report.signature !== signature && <p className="text-xs text-amber-600 dark:text-amber-400">{t('stale')}</p>}
        {report?.runs.map(({ live, result, error }) => (
          <section key={String(live)} className="prompt-result">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold">{t(live ? 'online' : 'edited')}</h4>
              {result && <span className={'admin-pill ' + (result.valid ? 'is-green' : 'is-amber')}>
                {t(result.valid ? 'pass' : 'invalid')}
              </span>}
            </div>
            {error && <p role="alert" className="mt-2 text-sm text-red-500">{error}</p>}
            {result && <>
              <p className="admin-caption mt-1 break-words tabular-nums">{result.model} · {result.latency_ms} ms · {result.usage_known ? result.total_tokens : '—'} tokens</p>
              <pre>{result.output}</pre>
            </>}
          </section>
        ))}
      </div>
    </section>
  );
}
