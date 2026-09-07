import { useTranslation } from 'react-i18next';
import type { WorkEntry } from '../../../types/resume';
import { EntrySortList } from './EntrySortList';

export function WorkExperienceSortList({ entries, onMove }: { entries: WorkEntry[]; onMove: (activeId: string, overId: string) => void }) {
  const { t } = useTranslation('editor');
  return <EntrySortList label={t('workSort.start')} entries={entries.map((entry) => ({
    ...entry,
    title: entry.company || t('workSort.untitled'),
    subtitle: [entry.position, entry.location].filter(Boolean).join(' · ') || t('workSort.noPosition'),
  }))} onMove={onMove} />;
}