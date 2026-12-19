
export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ');
}


export const adminTokens = {
  brand: 'var(--theme-accent)',
  brandHover: 'var(--primary-hover)',
  brandText: 'var(--theme-accent)',
  brandSoft: 'var(--theme-accent-soft)',
  pageBg: 'var(--bg-page)',
  border: 'var(--border-soft)',
  title: 'var(--text-primary)',
  body: 'var(--text-secondary)',
  muted: 'var(--text-secondary)',
  subtle: 'var(--text-muted)',
  hover: 'var(--bg-hover)',
  chartGrid: 'var(--admin-chart-grid)',
  chartAxis: 'var(--admin-chart-axis)',
  chartUsers: 'var(--admin-chart-users)',
  chartTokens: 'var(--admin-chart-tokens)',
};


export { workspaceCardClass as adminCardClass } from '../../../components/common/WorkspaceControls';


export const adminInputClass =
  'h-10 w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3 text-sm text-slate-700 transition-colors duration-200 placeholder:text-[#98A2B3] dark:border-white/[0.1] dark:bg-white/[0.045] dark:text-slate-200';


export const adminTableHeadClass =
  'bg-[#F9FAFB] text-xs font-semibold text-slate-500 dark:bg-white/[0.035] dark:text-slate-400';


export const adminTableRowClass =
  'transition-colors hover:bg-[var(--theme-accent-soft)] dark:hover:bg-white/[0.035]';
