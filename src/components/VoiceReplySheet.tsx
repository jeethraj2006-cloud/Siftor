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

  // Escape key closes sheet cleanly
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  // Simulated voice recording timer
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
      // Populate simulated transcription when user stops recording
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

  const canPolish = true;
  const canSend = polishedDraft.trim().length > 0 || roughNote.trim().length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-reply-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-up siftor-scroll flex max-h-[90dvh] w-full max-w-[480px] flex-col overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/80 dark:bg-[#141C24] sm:rounded-3xl">
        {/* Mobile grab handle */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sheet header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-4 sm:px-6 sm:pt-5">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold text-white"
              style={{ backgroundColor: email.avatarColor }}
            >
              {email.avatarInitials}
            </div>
            <div className="min-w-0">
              <h2
                id="voice-reply-title"
                className="truncate font-display text-base font-bold text-slate-900 dark:text-slate-50"
              >
                Reply to {email.senderName}
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Re: {email.subject}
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
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-5 h-px bg-slate-200/80 dark:bg-slate-700/60 sm:mx-6" />

        <div className="space-y-5 px-5 py-5 sm:px-6">
          {/* Simulated voice recorder */}
          <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4 dark:bg-[#0F161D]">
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
              {isRecording && (
                <>
                  <span
                    aria-hidden="true"
                    className="animate-mic-ring absolute inset-0 rounded-full bg-indigo-500/45"
                  />
                  <span
                    aria-hidden="true"
                    className="animate-mic-ring absolute inset-0 rounded-full bg-indigo-500/25"
                    style={{ animationDelay: '0.45s' }}
                  />
                </>
              )}
              <button
                type="button"
                onClick={toggleRecording}
                aria-label={isRecording ? 'Stop simulated recording' : 'Start simulated voice recording'}
                className={`relative z-10 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-md transition-transform active:scale-95 ${
                  isRecording
                    ? 'bg-rose-500 hover:bg-rose-600'
                    : 'bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400'
                }`}
              >
                {isRecording ? (
                  <Square className="h-5 w-5 fill-current" />
                ) : (
                  <Mic className="h-6 w-6" />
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
                          className="animate-wave-bar h-full w-1 rounded-full bg-indigo-500 dark:bg-indigo-400"
                          style={{ animationDelay: `${delay}s` }}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-xs font-medium tabular-nums text-rose-600 dark:text-rose-400">
                      Listening · {formatTimer(recordSeconds)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Tap stop to turn your voice note into text.
                  </p>
                </div>
              ) : (
                <div>
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Tap to dictate a rough note
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Simulated on-device demo — or type your note below.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Rough note input */}
          <div>
            <label
              htmlFor="siftor-rough-note"
              className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400"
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
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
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
              className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700/80 dark:bg-[#0F161D] dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          {/* Polish button */}
          <button
            type="button"
            disabled={!canPolish}
            onClick={handlePolish}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 px-4 font-display text-sm font-semibold text-indigo-700 transition-all hover:bg-indigo-500/18 active:scale-[0.985] dark:border-indigo-400/30 dark:bg-indigo-400/12 dark:text-indigo-300 dark:hover:bg-indigo-400/20"
          >
            <Wand2 className="h-4 w-4" />
            <span>Polish into Email</span>
          </button>

          {/* Editable polished draft */}
          {polishedDraft && (
            <div>
              <label
                htmlFor="siftor-polished-draft"
                className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                <span>Editable email draft</span>
                {justPolished && (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    Polished locally
                  </span>
                )}
              </label>
              <textarea
                id="siftor-polished-draft"
                rows={6}
                value={polishedDraft}
                onChange={(e) => setPolishedDraft(e.target.value)}
                className="siftor-scroll w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700/80 dark:bg-[#0F161D] dark:text-slate-100"
              />
            </div>
          )}
        </div>

        {/* Pinned bottom footer actions */}
        <div className="flex items-center gap-2.5 border-t border-slate-200/80 px-5 pt-3.5 pb-safe dark:border-slate-700/60 sm:px-6 sm:pb-5">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onClose();
            }}
            className="flex h-12 items-center justify-center rounded-2xl border border-slate-200 px-5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={!canSend}
            onClick={handleSend}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 font-display text-sm font-semibold text-white shadow-md shadow-emerald-600/20 transition-all hover:bg-emerald-500 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-emerald-500 dark:shadow-emerald-500/20 dark:hover:bg-emerald-400"
          >
            <Send className="h-4 w-4" />
            <span>Send Reply</span>
          </button>
        </div>
      </div>
    </div>
  );
}
