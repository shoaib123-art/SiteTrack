"use client";

import * as React from "react";
import { Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export interface VoiceTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> {
  label?: string;
  value: string;
  onChange: (value: string) => void;
}

const emptySubscribe = () => () => {};

export function VoiceTextarea({
  label,
  value,
  onChange,
  className,
  id,
  ...props
}: VoiceTextareaProps) {
  const generatedId = React.useId();
  const inputId = id || generatedId;
  const [listening, setListening] = React.useState(false);
  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const toggleVoice = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        onChange(value ? `${value.trim()} ${transcript}` : transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const hasSpeechSupport =
    mounted &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );

  return (
    <div className="w-full">
      {label && (
        <div className="mb-1.5 flex items-center justify-between">
          <label
            htmlFor={inputId}
            className="text-[13px] font-semibold text-[var(--st-text)]"
          >
            {label}
          </label>
          {hasSpeechSupport && (
            <button
              type="button"
              onClick={toggleVoice}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors",
                listening
                  ? "bg-[var(--st-danger-soft)] text-[var(--st-danger)] animate-pulse"
                  : "bg-[var(--st-orange-soft)] text-[var(--st-orange)] hover:brightness-95"
              )}
            >
              {listening ? (
                <>
                  <MicOff className="h-3.5 w-3.5" />
                  Stop Voice
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" />
                  Voice Note
                </>
              )}
            </button>
          )}
        </div>
      )}
      <textarea
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "flex min-h-[88px] w-full rounded-xl border border-[var(--st-border)] bg-[var(--st-surface)] px-3.5 py-2.5 text-base text-[var(--st-text)] placeholder:text-[var(--st-text-secondary)] transition-colors focus:border-[var(--st-orange)] focus:outline-none focus:ring-2 focus:ring-[var(--st-orange)]/25 sm:text-sm",
          className
        )}
        {...props}
      />
    </div>
  );
}
