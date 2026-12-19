import { Cpu, EyeOff, Lock, ShieldCheck, X } from 'lucide-react';
import { haptics } from '../logic/haptics';

interface PrivacyTrustCardProps {
  isFirstLaunch: boolean;
  onTryDemoMode: () => void;
  onDismiss: () => void;
}

const PRIVACY_BULLETS = [
  {
    icon: Lock,
    text: "We literally can't read your emails. Siftor connects directly from your phone to your inbox—no middleman servers.",
  },
  {
    icon: Cpu,
    text: 'Smart sorting happens 100% on your device using sender rules, never by uploading your inbox to the cloud.',
  },
  {
    icon: EyeOff,
    text: 'No tracking, no ads, no AI training on your emails.',
  },
];

export function PrivacyTrustCard({
  isFirstLaunch,
  onTryDemoMode,
  onDismiss,
}: PrivacyTrustCardProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="siftor-privacy-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    >
      <div className="animate-modal-pop relative w-full max-w-[440px] rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xl dark:border-slate-700/80 dark:bg-[#141C24] sm:p-7">
        {/* Top Skip / Close action */}
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onDismiss();
          }}
          aria-label={isFirstLaunch ? 'Skip privacy introduction' : 'Close privacy card'}
          className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Shield mark */}
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300">
          <ShieldCheck className="h-6 w-6" />
        </div>

        <h2
          id="siftor-privacy-title"
          className="mt-5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50"
          style={{ textWrap: 'balance' }}
        >
          Zero-Server Privacy
        </h2>

        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Built so your inbox stays exclusively yours—from the very first swipe.
        </p>

        {/* Three exact privacy promises */}
        <ul className="mt-6 space-y-4">
          {PRIVACY_BULLETS.map(({ icon: Icon, text }, index) => (
            <li key={index} className="flex items-start gap-3.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800/90 dark:text-slate-200">
                <Icon className="h-4 w-4" />
              </span>
              <p className="text-[14px] leading-relaxed text-slate-700 dark:text-slate-300">
                {text}
              </p>
            </li>
          ))}
        </ul>

        {/* Actions */}
        <div className="mt-7 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              haptics.commit();
              onTryDemoMode();
            }}
            className="flex h-12 w-full items-center justify-center rounded-2xl bg-indigo-600 px-5 font-display text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all duration-150 hover:bg-indigo-500 active:scale-[0.985] dark:bg-indigo-500 dark:shadow-indigo-500/20 dark:hover:bg-indigo-400"
          >
            Try Demo Mode
          </button>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onDismiss();
            }}
            className="flex h-11 w-full items-center justify-center rounded-2xl px-4 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100"
          >
            {isFirstLaunch ? 'Start Swiping' : 'Back to Inbox'}
          </button>
        </div>
      </div>
    </div>
  );
}
