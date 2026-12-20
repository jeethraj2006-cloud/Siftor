import { AlertTriangle } from 'lucide-react';
import { haptics } from '../logic/haptics';

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  tone = 'primary',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="siftor-confirm-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#181715]/60 p-4 backdrop-blur-[2px] dark:bg-[#0E0D0B]/70"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="animate-modal-pop w-full max-w-[390px] rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] p-6 shadow-xl dark:border-[#38332D] dark:bg-[#25221E]">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
            tone === 'danger'
              ? 'border-[#9E3424]/30 bg-[#9E3424]/10 text-[#9E3424] dark:border-[#E07868]/30 dark:bg-[#E07868]/12 dark:text-[#E07868]'
              : 'border-[#E05A2B]/30 bg-[#E05A2B]/10 text-[#E05A2B]'
          }`}
        >
          <AlertTriangle className="h-5 w-5 stroke-[1.8]" />
        </div>

        <h2
          id="siftor-confirm-title"
          className="mt-4 font-serif text-2xl leading-tight text-[#181715] dark:text-[#F3F0E8]"
        >
          {title}
        </h2>

        <p className="mt-2 font-sans text-sm leading-relaxed text-[#6B6860] dark:text-[#9C968B]">
          {description}
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onCancel();
            }}
            className="flex h-10 items-center justify-center rounded-lg border border-[#DCD7CB] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6B6860] transition-colors hover:bg-[#F3F0E8] hover:text-[#181715] dark:border-[#38332D] dark:text-[#9C968B] dark:hover:bg-[#1C1A17] dark:hover:text-[#F3F0E8]"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => {
              haptics.commit();
              onConfirm();
            }}
            className={`flex h-10 items-center justify-center rounded-lg px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FAF8F3] transition-colors active:scale-[0.98] ${
              tone === 'danger'
                ? 'bg-[#9E3424] hover:bg-[#822A1D]'
                : 'bg-[#E05A2B] hover:bg-[#C84C21]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
