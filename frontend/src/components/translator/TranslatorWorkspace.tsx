"use client";

import { Eraser, Languages, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { AvatarViewer, type AvatarViewerHandle } from "@/avatar/AvatarViewer";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useSignLanguages, useSpokenLanguages } from "@/lib/hooks";
import type { Transcript, TranslationResult } from "@/lib/types";
import { Alert, Button, Card, Label, Select, Spinner, Textarea, Toggle } from "../ui";
import { ResultPanel } from "./ResultPanel";
import { VoiceInput } from "./VoiceInput";

const MAX_CHARS = 2000;
export const PREFILL_KEY = "signova.prefill";

export function TranslatorWorkspace({ mode }: { mode: "text" | "voice" }) {
  const { user } = useAuth();
  const signLangs = useSignLanguages();
  const spokenLangs = useSpokenLanguages();
  const viewer = useRef<AvatarViewerHandle>(null);

  const [text, setText] = useState("");
  const [spoken, setSpoken] = useState("auto");
  const [signLang, setSignLang] = useState("ase");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [share, setShare] = useState(false);
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [resultTranscript, setResultTranscript] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSegment, setActiveSegment] = useState<number | null>(null);

  const [prefsAppliedFor, setPrefsAppliedFor] = useState<number | null>(null);
  const [prefilledSignLang, setPrefilledSignLang] = useState(false);

  if (user && prefsAppliedFor !== user.id) {
    setPrefsAppliedFor(user.id);
    setSpoken(user.preferred_spoken_language || "auto");
    if (!prefilledSignLang) setSignLang(user.preferred_sign_language || "ase");
  }

  useEffect(() => {
    const raw = window.sessionStorage.getItem(PREFILL_KEY);
    if (!raw) return;
    window.sessionStorage.removeItem(PREFILL_KEY);
    try {
      const prefill = JSON.parse(raw) as { text: string; sign_language?: string };
      // sessionStorage is only readable after hydration, so this one-shot sync has to happen in an effect.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setText(prefill.text);
      if (prefill.sign_language) {
        setSignLang(prefill.sign_language);
        setPrefilledSignLang(true);
      }
    } catch {
      /* ignore malformed prefill */
    }
  }, []);

  const selectedLang = signLangs.data?.find((l) => l.code === signLang);
  const transcriptActive = transcript !== null && text.trim().length > 0;

  const translate = async () => {
    const value = text.trim();
    if (!value) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.translate({
        text: value,
        source_language: spoken,
        sign_language: signLang,
        verified_only: verifiedOnly,
        input_type: transcriptActive ? "audio" : "text",
        share_for_review: share,
      });
      setResult(res);
      setResultTranscript(transcriptActive ? transcript!.text : null);
      setActiveSegment(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const onTranscript = (t: Transcript) => {
    setTranscript(t);
    setText(t.text);
    if (t.language && spoken === "auto" && spokenLangs.data?.some((l) => l.code === t.language)) setSpoken(t.language);
  };

  const clear = () => {
    setText("");
    setTranscript(null);
    setResult(null);
    setError(null);
  };

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card className="flex flex-col gap-5 p-5">
          {signLangs.error && <Alert tone="error">{signLangs.error}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="spoken-lang">Spoken language</Label>
              <Select id="spoken-lang" value={spoken} onChange={(e) => setSpoken(e.target.value)}>
                <option value="auto">Auto-detect</option>
                {spokenLangs.data?.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} · {l.native_name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="sign-lang">Sign language</Label>
              <Select id="sign-lang" value={signLang} onChange={(e) => setSignLang(e.target.value)}>
                {signLangs.data?.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                    {l.status !== "active" ? " (in development)" : ""}
                  </option>
                ))}
                {!signLangs.data && <option value="ase">American Sign Language</option>}
              </Select>
            </div>
          </div>
          {selectedLang && selectedLang.status !== "active" && (
            <Alert tone="info">
              {selectedLang.name} has no reviewed dictionary yet, so translations will be reported as unsupported until signs are
              added.
            </Alert>
          )}

          {mode === "voice" && (
            <div>
              <Label>Speak or upload audio</Label>
              <VoiceInput language={spoken} onTranscript={onTranscript} large />
            </div>
          )}

          <div>
            <Label htmlFor="source-text" hint={mode === "voice" ? "(edit the transcript before translating)" : undefined}>
              {mode === "voice" ? "Transcript" : "Text to translate"}
            </Label>
            <Textarea
              id="source-text"
              rows={mode === "voice" ? 4 : 6}
              maxLength={MAX_CHARS}
              dir="auto"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) translate();
              }}
              placeholder={mode === "voice" ? "Your recognized speech will appear here." : "Type a sentence, e.g. “Hello, what is your name?”"}
            />
            <div className="mt-1 flex justify-between text-xs text-slate-500">
              <span>
                {transcript && transcriptActive
                  ? `Recognized by ${transcript.provider}${transcript.language ? ` · language: ${transcript.language}` : ""}`
                  : "Ctrl/⌘ + Enter to translate"}
              </span>
              <span>
                {text.length}/{MAX_CHARS}
              </span>
            </div>
          </div>

          {mode === "text" && <VoiceInput language={spoken} onTranscript={onTranscript} />}

          <div className="space-y-3 rounded-xl bg-slate-50 p-3">
            <Toggle
              id="verified-only"
              checked={verifiedOnly}
              onChange={setVerifiedOnly}
              label="Verified signs only"
              description="Skip signs that have not been approved by a qualified reviewer."
            />
            {user && (
              <Toggle
                id="share-review"
                checked={share}
                onChange={setShare}
                label="Share with reviewers"
                description="Let sign-language reviewers see this sentence so they can correct and approve it."
              />
            )}
          </div>

          <div className="flex gap-2">
            <Button onClick={translate} disabled={!text.trim()} loading={loading} size="lg" className="flex-1">
              <Sparkles className="size-4" /> Translate
            </Button>
            <Button onClick={clear} variant="outline" size="lg" aria-label="Clear">
              <Eraser className="size-4" />
            </Button>
          </div>
          {error && <Alert tone="error">{error}</Alert>}
        </Card>

        <div className="flex min-h-[460px] flex-col lg:min-h-[620px]">
          <AvatarViewer
            key={user?.id ?? "guest"}
            segments={result?.segments ?? []}
            handleRef={viewer}
            initialSpeed={user?.playback_speed ?? 1}
            onActiveSegmentChange={setActiveSegment}
            className="flex-1"
          />
        </div>
      </div>

      <section aria-live="polite">
        {loading && <Spinner label="Translating…" />}
        {!loading && result && (
          <ResultPanel
            result={result}
            transcript={resultTranscript}
            activeSegment={activeSegment}
            onPlaySegment={(i) => viewer.current?.playSegment(i)}
          />
        )}
        {!loading && !result && (
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">
            <Languages className="size-5 text-slate-400" />
            The original sentence, transcript, translation status and each individual sign will appear here.
          </div>
        )}
      </section>
    </div>
  );
}
