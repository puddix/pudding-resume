import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { GripVertical } from 'lucide-react';
import { closestCenter, DndContext, DragOverlay, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
export interface SortableEntrySummary {
  id: string;
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
}
import { formatDateRange } from '../../../utils/dateRange';

function EntrySummary({ entry }: { entry: SortableEntrySummary }) {
  const { t } = useTranslation('editor');
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <div className="truncate text-sm font-medium text-[var(--text-primary)] dark:text-gray-100">{entry.title}</div>
      {entry.subtitle && <div className="truncate text-xs text-[var(--text-secondary)] dark:text-gray-400">{entry.subtitle}</div>}
      <div className="truncate text-xs text-[var(--text-muted)]">{formatDateRange(entry.startDate, entry.endDate) || t('entrySort.noDates')}</div>
    </div>
  );
}

interface SortListProps {
  entries: SortableEntrySummary[];
  label: string;
  onMove: (activeId: string, overId: string) => void;
}

function SortableEntry({ entry, index }: { entry: SortableEntrySummary; index: number }) {
  const { t } = useTranslation('editor');
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: entry.id });
  const name = entry.title;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex w-full min-w-0 max-w-full items-center gap-2 rounded-2xl border border-[var(--border-soft)] dark:border-gray-700 bg-white p-3 dark:bg-[var(--bg-card)] ${isDragging ? 'opacity-30 border-dashed' : ''}`}
    >
      <button ref={setActivatorNodeRef} type="button" {...attributes} {...listeners}
        aria-label={t('entrySort.drag', { name, index: index + 1 })}
        className="shrink-0 touch-none cursor-grab rounded py-3 text-[var(--text-muted)] hover:text-[var(--theme-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--theme-accent)] active:cursor-grabbing">
        <GripVertical className="h-4 w-4" />
      </button>
      <EntrySummary entry={entry} />
    </li>
  );
}

export function EntrySortList({ entries, onMove, label }: SortListProps) {
  const { t } = useTranslation('editor');
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const activeEntry = entries.find((entry) => entry.id === activeId);
  const describe = (id: string | number) => {
    const index = entries.findIndex((entry) => entry.id === id);
    return { name: entries[index]?.title || '', index: index + 1, count: entries.length };
  };
  return (
    <div className="w-full min-w-0 max-w-full space-y-3">
      <p className="break-words text-xs leading-5 text-[var(--text-secondary)]">{t('entrySort.hint')}</p>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        accessibility={{
          screenReaderInstructions: { draggable: t('entrySort.keyboard') },
          announcements: {
            onDragStart: ({ active }) => t('entrySort.pickedUp', describe(active.id)),
            onDragOver: ({ over }) => over ? t('entrySort.target', describe(over.id)) : undefined,
            onDragEnd: ({ over }) => over ? t('entrySort.dropped', describe(over.id)) : t('entrySort.cancelled'),
            onDragCancel: () => t('entrySort.cancelled'),
          },
        }}
        onDragStart={({ active }) => setActiveId(String(active.id))}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={({ active, over }) => {
          setActiveId(null);
          if (over && active.id !== over.id) onMove(String(active.id), String(over.id));
        }}
      >
        <SortableContext items={entries.map((entry) => entry.id)} strategy={verticalListSortingStrategy}>
          <ul aria-label={label} className="w-full min-w-0 space-y-2">
            {entries.map((entry, index) => <SortableEntry key={entry.id} entry={entry} index={index} />)}
          </ul>
        </SortableContext>
        {createPortal(<DragOverlay dropAnimation={null}>
          {activeEntry ? <div aria-hidden="true" className="flex items-center gap-2 rounded-2xl border border-[var(--border-soft)] dark:border-gray-700 bg-white p-3 shadow-xl dark:bg-[var(--bg-card)]"><GripVertical className="h-4 w-4 text-[var(--text-muted)]" /><EntrySummary entry={activeEntry} /></div> : null}
        </DragOverlay>, document.body)}
      </DndContext>
    </div>
  );
}
