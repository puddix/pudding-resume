import { format, subDays } from 'date-fns';
import type { DashboardData } from '../../types/admin';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

export function formatTokens(value: number) {
  return compact.format(value);
}

export interface DashboardDay {
  date: string;
  users: number;
  tokens: number;
}

// The API groups by date and omits days without activity. Keep both charts
// on the same 30 calendar days, including today and trailing zeroes.
export function buildDashboardDays(
  data: Pick<DashboardData, 'daily_new_users' | 'daily_tokens'>,
  today = new Date(),
): DashboardDay[] {
  const users = new Map(data.daily_new_users.map(item => [item.date, item.count]));
  const tokens = new Map(data.daily_tokens.map(item => [item.date, item.tokens]));

  return Array.from({ length: 30 }, (_, index) => {
    const date = format(subDays(today, 29 - index), 'yyyy-MM-dd');
    return { date, users: users.get(date) ?? 0, tokens: tokens.get(date) ?? 0 };
  });
}

export function formatDateAxisTick(date: string) {
  const [, month, day] = date.split('-');
  return `${Number(month)}/${Number(day)}`;
}

export function dateTicks(days: DashboardDay[]) {
  const count = days.length === 7 ? 4 : 5;
  return Array.from({ length: count }, (_, index) => {
    const position = Math.round(index * (days.length - 1) / (count - 1));
    return days[position].date;
  });
}
