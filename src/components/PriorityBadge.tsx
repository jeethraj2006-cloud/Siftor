import {
  AlertCircle,
  BellRing,
  Inbox,
  Mail,
  MessageSquareReply,
  Newspaper,
  Tag,
} from 'lucide-react';
import type { PriorityResult } from '../types';

interface PriorityBadgeProps {
  priority: PriorityResult;
  compact?: boolean;
}

// Harmonized muted editorial tones for warm paper & espresso charcoal surfaces
const TONE_STYLES = {
  human:
    'border-[#2E6F4E]/30 bg-[#2E6F4E]/8 text-[#245A3F] dark:border-[#78C097]/30 dark:bg-[#78C097]/10 dark:text-[#8FD1AA]',
  replied:
    'border-[#3F5E7A]/30 bg-[#3F5E7A]/8 text-[#2F4A63] dark:border-[#8AB0D0]/30 dark:bg-[#8AB0D0]/10 dark:text-[#9FC0DC]',
  urgent:
    'border-[#B63E26]/35 bg-[#B63E26]/10 text-[#962F1B] dark:border-[#E07868]/35 dark:bg-[#E07868]/12 dark:text-[#E99082]',
  important:
    'border-[#A46D1B]/35 bg-[#A46D1B]/10 text-[#865812] dark:border-[#DCA852]/35 dark:bg-[#DCA852]/12 dark:text-[#E6BA70]',
  general:
    'border-[#DCD7CB] bg-[#F3F0E8] text-[#524F48] dark:border-[#3E3932] dark:bg-[#1C1A17] dark:text-[#B5AFA4]',
  newsletter:
    'border-[#DCD7CB] bg-transparent text-[#6B6860] dark:border-[#38332D] dark:bg-transparent dark:text-[#9C968B]',
  promo:
    'border-[#DCD7CB] bg-transparent text-[#6B6860] dark:border-[#38332D] dark:bg-transparent dark:text-[#9C968B]',
} as const;

export function PriorityBadge({ priority, compact = false }: PriorityBadgeProps) {
  const Icon =
    priority.tone === 'replied'
      ? MessageSquareReply
      : priority.tone === 'urgent'
        ? AlertCircle
        : priority.tone === 'important'
          ? BellRing
          : priority.tone === 'general'
            ? Inbox
            : priority.tone === 'newsletter'
              ? Newspaper
              : priority.tone === 'promo'
                ? Tag
                : Mail;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-mono uppercase tracking-[0.08em] font-medium whitespace-nowrap shrink-0 ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      } ${TONE_STYLES[priority.tone]}`}
    >
      <Icon className="h-3 w-3 shrink-0 stroke-[1.8]" />
      <span>{priority.label}</span>
    </span>
  );
}
