"use client";

import clsx from "clsx";
import { Mic, Square, Upload } from "lucide-react";
import { useRef, useState } from "react";

import { api } from "@/lib/api";
import { useCapabilities } from "@/lib/hooks";
import { useRecorder } from "@/lib/recorder";
import type { Transcript } from "@/lib/types";
import { Alert, Button, Spinner } from "../ui";

const MAX_UPLOAD_MB = 25;

export function VoiceInput({
  language,
  onTranscript,
  large = false,
}: {
  language: string;
  onTranscript: (t: Transcript) => void;
  large?: boolean;
}) {
  const caps = useCapabilities();
  const recorder = useRecorder();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const available = caps.data?.speech_recognition.available ?? false;

  const transcribe = async (blob: Blob, filename: string) => {
    setBusy(true);
    setError(null);
    try {
      onTranscript(await api.transcribe(blob, filename, language));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const toggleRecording = async () => {
    if (recorder.recording) {
      recorder.stop();
      return;
    }
    const rec = await recorder.start();
    if (rec) await transcribe(rec.blob, rec.filename);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setError(`Audio files must be smaller than ${MAX_UPLOAD_MB} MB.`);
      return;
    }
    await transcribe(file, file.name);
  };

  const mm = String(Math.floor(recorder.seconds / 60)).padStart(1, "0");
  const ss = String(recorder.seconds % 60).padStart(2, "0");

  return (
    <div className="space-y-3">
      <div className={clsx("flex flex-wrap items-center gap-3", large && "flex-col py-4")}>
        <button
          type="button"
          onClick={toggleRecording}
          disabled={!available || busy}
          className={clsx(
            "relative flex items-center justify-center rounded-full font-medium text-white transition-all disabled:cursor-not-allowed disabled:opacity-40",
            large ? "size-24" : "h-10 gap-2 px-4 text-sm",
            recorder.recording ? "bg-red-600 hover:bg-red-700" : "bg-navy-800 hover:bg-navy-700",
          )}
          aria-label={recorder.recording ? "Stop recording" : "Record with microphone"}
        >
          {recorder.recording && large && <span className="absolute inset-0 animate-ping rounded-full bg-red-500/40" />}
          {recorder.recording ? <Square className={large ? "size-8" : "size-4"} /> : <Mic className={large ? "size-9" : "size-4"} />}
          {!large && (recorder.recording ? `Stop · ${mm}:${ss}` : "Record")}
        </button>
        {large && (
          <p className="text-sm text-slate-600">
            {recorder.recording ? `Recording… ${mm}:${ss} (max ${recorder.maxSeconds / 60} min)` : "Tap to start speaking"}
          </p>
        )}
        <Button type="button" variant="outline" size={large ? "md" : "md"} onClick={() => fileRef.current?.click()} disabled={!available || busy || recorder.recording}>
          <Upload className="size-4" /> Upload audio
        </Button>
        <input ref={fileRef} type="file" accept="audio/*,video/webm,video/mp4" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        {busy && <Spinner label="Transcribing…" />}
      </div>

      {caps.data && !available && (
        <Alert tone="info" title="Speech recognition is not configured">
          This server has no speech-to-text provider. An administrator can enable OpenAI Whisper
          (<code>SPEECH_PROVIDER=openai</code>) or a local faster-whisper model (<code>SPEECH_PROVIDER=local</code>). You can still
          type text.
        </Alert>
      )}
      {caps.error && <Alert tone="error">{caps.error}</Alert>}
      {(error || recorder.error) && <Alert tone="error">{error || recorder.error}</Alert>}
    </div>
  );
}
