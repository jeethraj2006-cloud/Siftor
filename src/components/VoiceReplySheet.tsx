import { useEffect, useRef, useState } from 'react';
import { Mic, Send, Square, Wand2, X } from 'lucide-react';
import { haptics } from '../logic/haptics';
import { polishNoteIntoEmail } from '../logic/localReplyPolisher';
import type { ScoredEmail } from '../types';

interface VoiceReplySheetProps {
  email: ScoredEmail;
  autoStartRecording: boolean;
  onClose: () => void;
  onSendReply: (email: ScoredEmail, draft: string) => void;
}

export function VoiceReplySheet({
  email,
  autoStartRecording,
  onClose,
  onSendReply,
}: VoiceReplySheetProps) {
  const [isRecording, setIsRecording] = useState(autoStartRecording);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [roughNote, setRoughNote] = useState('');
  const [polishedDraft, setPolishedDraft] = useState('');
  const [justPolished, setJustPolished] = useState(false);

  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const toggleRecording = () => {
    haptics.tap();
    if (isRecording) {
      setIsRecording(false);
      setRoughNote((current) =>
        current.trim().length > 0 ? current : email.suggestedVoiceNote
      );
      setJustPolished(false);
      window.setTimeout(() => noteInputRef.current?.focus(), 60);
    } else {
      setRecordSeconds(0);
      setIsRecording(true);
    }
  };

  const handlePolish = () => {
    const source = roughNote.trim() || email.suggestedVoiceNote;
    if (!roughNote.trim()) {
      setRoughNote(source);
    }
    haptics.tap();
    setIsRecording(false);
    const result = polishNoteIntoEmail(source, email);
    setPolishedDraft(result);
    setJustPolished(true);
  };

  const handleSend = () => {
    const finalDraft = polishedDraft.trim() || polishNoteIntoEmail(roughNote, email);
    if (!finalDraft) return;
    haptics.commit();
    onSendReply(email, finalDraft);
  };

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins}:${rem.toString().padStart(2, '0')}`;
  };

  const canSend = polishedDraft.trim().length > 0 || roughNote.trim().length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-reply-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#181715]/60 backdrop-blur-[2px] sm:items-center sm:p-4 dark:bg-[#0E0D0B]/70"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-up siftor-scroll flex max-h-[90dvh] w-full max-w-[490px] flex-col overflow-y-auto rounded-t-xl border border-[#DCD7CB] bg-[#FAF8F3] shadow-xl sm:rounded-xl dark:border-[#38332D] dark:bg-[#25221E]">
        {/* Mobile grab handle */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-[#DCD7CB] dark:bg-[#38332D]" />
        </div>

        {/* Sheet header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-4 sm:px-6 sm:pt-5">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-black/10 font-mono text-xs font-semibold text-[#FAF8F3] dark:border-white/10"
              style={{ backgroundColor: email.avatarColor }}
            >
              {email.avatarInitials}
            </div>
            <div className="min-w-0">
              <h2
                id="voice-reply-title"
                className="truncate font-serif text-2xl leading-tight text-[#181715] dark:text-[#F3F0E8]"
              >
                Reply to {email.senderName?.trim() || email.senderEmail || 'Sender'}
              </h2>
              <p className="truncate font-mono text-[11px] uppercase tracking-[0.06em] text-[#6B6860] dark:text-[#9C968B]">
                Re: {email.subject || '(No subject)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onClose();
            }}
            aria-label="Close voice reply sheet"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#6B6860] transition-colors hover:bg-[#F3F0E8] hover:text-[#181715] dark:text-[#9C968B] dark:hover:bg-[#1C1A17] dark:hover:text-[#F3F0E8]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="mx-5 h-px bg-[#DCD7CB] dark:bg-[#38332D] sm:mx-6" />

        <div className="space-y-5 px-5 py-5 sm:px-6">
          {/* Simulated voice recorder */}
          <div className="flex items-center gap-4 rounded-lg border border-[#DCD7CB] bg-[#F3F0E8] p-4 dark:border-[#38332D] dark:bg-[#1C1A17]">
            <div className="relative flex h-13 w-13 shrink-0 items-center justify-center">
              {isRecording && (
                <>
                  <span
                    aria-hidden="true"
                    className="animate-mic-ring absolute inset-0 rounded-xl bg-[#E05A2B]/40"
                  />
                  <span
                    aria-hidden="true"
                    className="animate-mic-ring absolute inset-0 rounded-xl bg-[#E05A2B]/20"
                    style={{ animationDelay: '0.45s' }}
                  />
                </>
              )}
              <button
                type="button"
                onClick={toggleRecording}
                aria-label={isRecording ? 'Stop simulated recording' : 'Start simulated voice recording'}
                className={`relative z-10 flex h-13 w-13 items-center justify-center rounded-xl text-[#FAF8F3] transition-colors active:scale-95 ${
                  isRecording
                    ? 'bg-[#9E3424] hover:bg-[#822A1D]'
                    : 'bg-[#E05A2B] hover:bg-[#C84C21]'
                }`}
              >
                {isRecording ? (
                  <Square className="h-4.5 w-4.5 fill-current" />
                ) : (
                  <Mic className="h-5.5 w-5.5" />
                )}
              </button>
            </div>

            <div className="min-w-0 flex-1">
              {isRecording ? (
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-4 items-center gap-1" aria-hidden="true">
                      {[0, 0.15, 0.3, 0.1, 0.25].map((delay, i) => (
                        <span
                          key={i}
                          className="animate-wave-bar h-full w-1 rounded-sm bg-[#E05A2B]"
                          style={{ animationDelay: `${delay}s` }}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] tabular-nums text-[#9E3424] dark:text-[#E07868]">
                      Listening · {formatTimer(recordSeconds)}
                    </span>
                  </div>
                  <p className="mt-1 font-sans text-xs text-[#6B6860] dark:text-[#9C968B]">
                    Tap stop to turn your voice note into text.
                  </p>
                </div>
              ) : (
                <div>
                  <p className="font-sans text-sm font-semibold text-[#181715] dark:text-[#F3F0E8]">
                    Tap to dictate a rough note
                  </p>
                  <p className="mt-0.5 font-sans text-xs text-[#6B6860] dark:text-[#9C968B]">
                    On-device demo — or type your note below.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Rough note input */}
          <div>
            <label
              htmlFor="siftor-rough-note"
              className="mb-1.5 flex items-center justify-between font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]"
            >
              <span>Rough note</span>
              {!roughNote.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setRoughNote(email.suggestedVoiceNote);
                    setJustPolished(false);
                  }}
                  className="font-semibold text-[#E05A2B] hover:opacity-80"
                >
                  Use example
                </button>
              )}
            </label>
            <textarea
              ref={noteInputRef}
              id="siftor-rough-note"
              rows={2}
              value={roughNote}
              onChange={(e) => {
                setRoughNote(e.target.value);
                setJustPolished(false);
              }}
              placeholder="e.g., tell her I'm free Tuesday at 3pm"
              className="w-full resize-none rounded-lg border border-[#DCD7CB] bg-[#F3F0E8]/60 px-3.5 py-2.5 font-sans text-sm leading-relaxed text-[#181715] placeholder:text-[#6B6860] focus:border-[#E05A2B] focus:outline-none dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#F3F0E8] dark:placeholder:text-[#9C968B]"
            />
          </div>

          {/* Polish button */}
          <button
            type="button"
            onClick={handlePolish}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#E05A2B]/40 bg-[#E05A2B]/10 px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#C84C21] transition-colors hover:bg-[#E05A2B]/18 active:scale-[0.985] dark:text-[#F28C65]"
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>Polish into Email</span>
          </button>

          {/* Editable polished draft */}
          {polishedDraft && (
            <div>
              <label
                htmlFor="siftor-polished-draft"
                className="mb-1.5 flex items-center justify-between font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]"
              >
                <span>Editable draft</span>
                {justPolished && (
                  <span className="text-[#2E6F4E] dark:text-[#78C097]">
                    Polished locally
                  </span>
                )}
              </label>
              <textarea
                id="siftor-polished-draft"
                rows={6}
                value={polishedDraft}
                onChange={(e) => setPolishedDraft(e.target.value)}
                className="siftor-scroll w-full rounded-lg border border-[#DCD7CB] bg-[#F3F0E8]/60 px-3.5 py-2.5 font-sans text-sm leading-relaxed text-[#181715] focus:border-[#E05A2B] focus:outline-none dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#F3F0E8]"
              />
            </div>
          )}
        </div>

        {/* Pinned bottom footer actions */}
        <div className="flex items-center gap-2.5 border-t border-[#DCD7CB] px-5 pt-3.5 pb-safe dark:border-[#38332D] sm:px-6 sm:pb-5">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onClose();
            }}
            className="flex h-11 items-center justify-center rounded-lg border border-[#DCD7CB] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6B6860] transition-colors hover:bg-[#F3F0E8] hover:text-[#181715] dark:border-[#38332D] dark:text-[#9C968B] dark:hover:bg-[#1C1A17] dark:hover:text-[#F3F0E8]"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={!canSend}
            onClick={handleSend}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#E05A2B] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FAF8F3] transition-colors hover:bg-[#C84C21] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send Reply</span>
          </button>
        </div>
      </div>
    </div>
  );
}
