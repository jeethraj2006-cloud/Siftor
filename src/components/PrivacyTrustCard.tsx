import {
  ArrowUpRight,
  Cpu,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { getVisibleStudioApps } from '../config/studioPromos';
import { haptics } from '../logic/haptics';
import type { DataSourceMode } from '../types';

interface PrivacyTrustCardProps {
  isFirstLaunch: boolean;
  sourceMode: DataSourceMode;
  gmailEmail: string | null;
  gmailError: string | null;
  isConnectingGmail: boolean;
  isLoadingGmail: boolean;
  syncGmailActions: boolean;
  mutedCount: number;
  onToggleSyncGmailActions: () => void;
  onConnectGmail: () => void;
  onDisconnectGmail: () => void;
  onRefreshGmail: () => void;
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

function GoogleMark() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-4.5 w-4.5 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function PrivacyTrustCard({
  isFirstLaunch,
  sourceMode,
  gmailEmail,
  gmailError,
  isConnectingGmail,
  isLoadingGmail,
  syncGmailActions,
  mutedCount,
  onToggleSyncGmailActions,
  onConnectGmail,
  onDisconnectGmail,
  onRefreshGmail,
  onTryDemoMode,
  onDismiss,
}: PrivacyTrustCardProps) {
  const isConnected = sourceMode === 'gmail';
  const studioApps = getVisibleStudioApps();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="siftor-privacy-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181715]/60 p-4 backdrop-blur-[2px] dark:bg-[#0E0D0B]/70"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isConnectingGmail) onDismiss();
      }}
    >
      <div className="animate-modal-pop siftor-scroll relative max-h-[92dvh] w-full max-w-[460px] overflow-y-auto rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] p-6 shadow-xl dark:border-[#38332D] dark:bg-[#25221E] sm:p-7">
        {/* Top Skip / Close action */}
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onDismiss();
          }}
          aria-label={isFirstLaunch ? 'Skip privacy introduction' : 'Close privacy card'}
          className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-[#6B6860] transition-colors hover:border-[#DCD7CB] hover:bg-[#F3F0E8] hover:text-[#181715] dark:text-[#9C968B] dark:hover:border-[#38332D] dark:hover:bg-[#1C1A17] dark:hover:text-[#F3F0E8]"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {/* Shield mark */}
        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E05A2B]/30 bg-[#E05A2B]/10 text-[#E05A2B]">
          <ShieldCheck className="h-5.5 w-5.5 stroke-[1.9]" />
        </div>

        <h2
          id="siftor-privacy-title"
          className="mt-5 font-serif text-[34px] leading-[1.1] tracking-[-0.01em] text-[#181715] dark:text-[#F3F0E8]"
          style={{ textWrap: 'balance' }}
        >
          Zero-Server <em className="italic text-[#E05A2B]">Privacy</em>
        </h2>

        <p className="mt-2 font-sans text-sm leading-relaxed text-[#6B6860] dark:text-[#9C968B]">
          Built so your inbox stays exclusively yours—from the very first swipe.
        </p>

        {/* Three exact privacy promises */}
        <ul className="mt-5 space-y-3.5 border-t border-[#DCD7CB] pt-5 dark:border-[#38332D]">
          {PRIVACY_BULLETS.map(({ icon: Icon, text }, index) => (
            <li key={index} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCD7CB] bg-[#F3F0E8] text-[#181715] dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#F3F0E8]">
                <Icon className="h-4 w-4 stroke-[1.8]" />
              </span>
              <p className="font-sans text-[13.5px] leading-relaxed text-[#35322C] dark:text-[#D9D4C9]">
                {text}
              </p>
            </li>
          ))}
        </ul>

        {/* Connected Gmail Testing Mode panel */}
        {isConnected && (
          <div className="mt-5 rounded-lg border border-[#2E6F4E]/35 bg-[#2E6F4E]/8 p-4 dark:border-[#78C097]/30 dark:bg-[#78C097]/10">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#245A3F] dark:text-[#8FD1AA]">
                  Gmail Connected · Testing Mode
                </p>
                <p className="mt-1 truncate font-mono text-xs text-[#181715] dark:text-[#F3F0E8]">
                  {gmailEmail || 'Your Gmail inbox'}
                </p>
              </div>
              <button
                type="button"
                disabled={isLoadingGmail}
                onClick={() => {
                  haptics.tap();
                  onRefreshGmail();
                }}
                aria-label="Refresh Gmail inbox"
                title="Refresh Gmail inbox"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCD7CB] bg-[#FAF8F3] text-[#181715] transition-colors hover:border-[#E05A2B] hover:text-[#E05A2B] disabled:opacity-50 dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#F3F0E8]"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isLoadingGmail ? 'animate-spin' : ''}`}
                />
              </button>
            </div>

            <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-[#2E6F4E]/20 pt-3 dark:border-[#78C097]/20">
              <div className="min-w-0">
                <p className="font-sans text-xs font-semibold text-[#181715] dark:text-[#F3F0E8]">
                  Sync actions to Gmail
                </p>
                <p className="font-sans text-[11.5px] leading-snug text-[#6B6860] dark:text-[#9C968B]">
                  {syncGmailActions
                    ? 'On: Done/Unsub removes the INBOX label.'
                    : 'Safe dry-run: swipes stay local only.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={syncGmailActions}
                onClick={() => {
                  haptics.tap();
                  onToggleSyncGmailActions();
                }}
                className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors ${
                  syncGmailActions
                    ? 'border-[#245A3F] bg-[#2E6F4E] dark:border-[#78C097] dark:bg-[#78C097]'
                    : 'border-[#DCD7CB] bg-[#E6E1D6] dark:border-[#38332D] dark:bg-[#1C1A17]'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-[#FAF8F3] transition-transform duration-150 ${
                    syncGmailActions ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {mutedCount > 0 && (
              <p className="mt-2.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#6B6860] dark:text-[#9C968B]">
                {mutedCount} {mutedCount === 1 ? 'Sender' : 'Senders'} Muted Locally
              </p>
            )}
          </div>
        )}

        {/* Inline OAuth / API error feedback */}
        {gmailError && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-[#9E3424]/35 bg-[#9E3424]/10 px-3.5 py-2.5 font-sans text-xs leading-relaxed text-[#9E3424] dark:border-[#E07868]/35 dark:bg-[#E07868]/12 dark:text-[#E99082]"
          >
            {gmailError}
          </p>
        )}

        {/* Action buttons */}
        <div className="mt-6 flex flex-col gap-2.5">
          {!isConnected ? (
            <>
              <button
                type="button"
                disabled={isConnectingGmail}
                onClick={() => {
                  haptics.tap();
                  onConnectGmail();
                }}
                className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-[#DCD7CB] bg-white px-5 font-sans text-sm font-semibold text-[#181715] transition-colors duration-150 hover:bg-[#F3F0E8] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#4A443C] dark:bg-[#FAF8F3] dark:text-[#181715] dark:hover:bg-white"
              >
                {isConnectingGmail ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#6B6860]" />
                    <span>Connecting Gmail...</span>
                  </>
                ) : (
                  <>
                    <GoogleMark />
                    <span>Connect Gmail</span>
                  </>
                )}
              </button>

              <p className="text-center font-mono text-[10px] uppercase tracking-[0.06em] text-[#6B6860] dark:text-[#9C968B]">
                Testing Mode · Token kept in memory only
              </p>

              <button
                type="button"
                disabled={isConnectingGmail}
                onClick={() => {
                  haptics.commit();
                  onTryDemoMode();
                }}
                className="mt-1 flex h-11 w-full items-center justify-center rounded-lg bg-[#E05A2B] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FAF8F3] transition-colors duration-150 hover:bg-[#C84C21] active:scale-[0.985] disabled:opacity-60"
              >
                Try Demo Mode
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onDisconnectGmail();
              }}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#9E3424]/40 bg-[#9E3424]/10 px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9E3424] transition-colors hover:bg-[#9E3424]/18 dark:border-[#E07868]/40 dark:bg-[#E07868]/12 dark:text-[#E99082]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Disconnect Gmail</span>
            </button>
          )}

          <button
            type="button"
            disabled={isConnectingGmail}
            onClick={() => {
              haptics.tap();
              onDismiss();
            }}
            className="flex h-10 w-full items-center justify-center rounded-lg px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B6860] transition-colors hover:bg-[#F3F0E8] hover:text-[#181715] dark:text-[#9C968B] dark:hover:bg-[#1C1A17] dark:hover:text-[#F3F0E8]"
          >
            {isFirstLaunch ? 'Start Swiping' : 'Back to Inbox'}
          </button>
        </div>

        {/* Slot B: Compact Studio & Tools row list at the bottom of the sheet */}
        {studioApps.length > 0 && (
          <div className="mt-6 border-t border-[#DCD7CB] pt-5 dark:border-[#38332D]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]">
              Studio &amp; Tools
            </p>
            <ul className="mt-2.5 divide-y divide-[#DCD7CB] rounded-lg border border-[#DCD7CB] bg-[#F3F0E8]/60 dark:divide-[#38332D] dark:border-[#38332D] dark:bg-[#1C1A17]/50">
              {studioApps.map((app) => (
                <li key={app.id}>
                  <a
                    href={app.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-[#EAE5DA] dark:hover:bg-[#2B2823]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-serif text-[19px] leading-tight text-[#181715] dark:text-[#F3F0E8]">
                          {app.name}
                        </span>
                        {app.badge && (
                          <span className="shrink-0 rounded border border-[#E05A2B]/35 bg-[#E05A2B]/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-[#C84C21] dark:text-[#F07A50]">
                            {app.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate font-sans text-xs text-[#6B6860] dark:text-[#9C968B]">
                        {app.tagline}
                      </p>
                    </div>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-[#6B6860] transition-colors group-hover:text-[#E05A2B] dark:text-[#9C968B]"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
