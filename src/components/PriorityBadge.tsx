import { AlertCircle, Mail, MessageSquareReply, Newspaper, ShieldAlert } from 'lucide-react';
import type { PriorityResult } from '../types';

interface PriorityBadgeProps {
  priority: PriorityResult;
  compact?: boolean;
}

const TONE_STYLES = {
  human:
    'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/12 dark:text-emerald-300 border-emerald-500/20',
  replied:
    'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300 border-indigo-500/25',
  urgent:
    'bg-amber-500/12 text-amber-800 dark:bg-amber-400/14 dark:text-amber-300 border-amber-500/25',
  newsletter:
    'bg-slate-500/10 text-slate-600 dark:bg-slate-400/12 dark:text-slate-300 border-slate-500/20',
  automated:
    'bg-rose-500/10 text-rose-700 dark:bg-rose-400/12 dark:text-rose-300 border-rose-500/20',
} as const;

export function PriorityBadge({ priority, compact = false }: PriorityBadgeProps) {
  const Icon =
    priority.tone === 'replied'
      ? MessageSquareReply
      : priority.tone === 'urgent'
        ? AlertCircle
        : priority.tone === 'newsletter'
          ? Newspaper
          : priority.tone === 'automated'
            ? ShieldAlert
            : Mail;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap shrink-0 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${TONE_STYLES[priority.tone]}`}
    >
      <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
      <span>{priority.label}</span>
    </span>
  );
}
