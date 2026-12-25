"use client";

import clsx from "clsx";
import { Camera, CameraOff, ClipboardCopy, Delete, Eraser, Languages, Space, Volume2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { api } from "@/lib/api";
import { useSignLanguages } from "@/lib/hooks";
import { classify, DEFAULT_CLASSIFIER, Speller, type Candidate } from "@/recognition/classifier";
import { fromMediaPipe, handFeatures } from "@/recognition/features";
import { HAND_CONNECTIONS, loadHandTracker, nextFrameTimestamp } from "@/recognition/handTracker";
import { buildTemplates, type TemplateSet } from "@/recognition/templates";
import { PREFILL_KEY } from "../translator/TranslatorWorkspace";
import { Alert, Badge, Button, Card, Label, Select, Spinner, Textarea, Toggle } from "../ui";

const SPEECH_LANG: Record<string, string> = {
  ase: "en-US", bfi: "en-GB", ils: "he-IL", sdl: "ar-SA", jos: "ar-JO", esl: "ar-EG", fsl: "fr-FR", ssp: "es-ES",
};
const UI_UPDATE_MS = 80;

interface Detection {
  hand: boolean;
  candidates: Candidate[];
  accepted: string | null;
  confidence: number;
  progress: number;
}

const NO_DETECTION: Detection = { hand: false, candidates: [], accepted: null, confidence: 0, progress: 0 };

type TemplateResult = { key: string; set: TemplateSet | null; error: string | null };

const subscribeNoop = () => () => {};
const useSpeechSupported = () =>
  useSyncExternalStore(subscribeNoop, () => "speechSynthesis" in window, () => false);

function speak(text: string, lang: string | undefined) {
  if (!text.trim() || !("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  if (lang) utterance.lang = lang;
  window.speechSynthesis.speak(utterance);
}

function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError") return "Camera permission was denied. Allow camera access in your browser's site settings and try again.";
  if (name === "NotFoundError") return "No camera was found on this device.";
  if (name === "NotReadableError") return "The camera is being used by another application.";
  return `Could not start the camera: ${err instanceof Error ? err.message : String(err)}`;
}

export function SignCamera() {
  const router = useRouter();
  const signLangs = useSignLanguages();
  const speechSupported = useSpeechSupported();

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spellerRef = useRef(new Speller());
  const wordRef = useRef("");

  const [signLang, setSignLang] = useState("ase");
  const [templates, setTemplates] = useState<TemplateResult | null>(null);
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detection, setDetection] = useState<Detection>(NO_DETECTION);
  const [text, setText] = useState("");
  const [leftHanded, setLeftHanded] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [maxDistance, setMaxDistance] = useState(DEFAULT_CLASSIFIER.maxDistance);
  const [copied, setCopied] = useState(false);

  const speechLang = SPEECH_LANG[signLang];
  const templatesLoading = templates?.key !== signLang;
  const templateSet = templatesLoading ? null : templates?.set ?? null;

  useEffect(() => {
    let cancelled = false;
    api
      .signs({ language: signLang, category: "fingerspelling", limit: 100 })
      .then((page) => {
        if (!cancelled) setTemplates({ key: signLang, set: buildTemplates(page.items), error: null });
      })
      .catch((err: Error) => {
        if (!cancelled) setTemplates({ key: signLang, set: null, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [signLang]);

  useEffect(() => {
    if (!running) return;
    const video = videoRef.current!;
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" }, audio: false })
      .then(async (s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        video.srcObject = s;
        await video.play();
      })
      .catch((err) => {
        if (cancelled) return;
        setCameraError(cameraErrorMessage(err));
        setRunning(false);
      })
      .finally(() => setStarting(false));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    };
  }, [running]);

  useEffect(() => {
    if (!running || !templateSet?.templates.length) return;
    const video = videoRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const speller = spellerRef.current;
    const options = { ...DEFAULT_CLASSIFIER, maxDistance };
    let raf = 0;
    let stopped = false;
    let lastVideoTime = -1;
    let lastUi = 0;

    const applyEvents = (events: ReturnType<Speller["observe"]>["events"]) => {
      for (const e of events) {
        if (e.type === "letter") {
          wordRef.current += e.letter;
          setText((t) => t + e.letter);
        } else {
          const word = wordRef.current;
          wordRef.current = "";
          setText((t) => (t && !t.endsWith(" ") ? `${t} ` : t));
          if (autoSpeak && word) speak(word, speechLang);
        }
      }
    };

    loadHandTracker()
      .then((tracker) => {
        const tick = () => {
          if (stopped) return;
          raf = requestAnimationFrame(tick);
          if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
          lastVideoTime = video.currentTime;
          const now = nextFrameTimestamp();
          const result = tracker.detectForVideo(video, now);

          if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
          if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          const image = result.landmarks[0];
          const world = result.worldLandmarks[0];
          let detected: Detection = NO_DETECTION;
          let letter: string | null | undefined;
          if (image && world) {
            const c = classify(handFeatures(fromMediaPipe(world, leftHanded)), templateSet.templates, options);
            letter = c.accepted?.letter ?? null;
            detected = { hand: true, candidates: c.candidates, accepted: letter, confidence: c.confidence, progress: 0 };

            ctx.lineWidth = 3;
            ctx.strokeStyle = letter ? "rgba(124, 92, 255, 0.95)" : "rgba(255, 255, 255, 0.85)";
            for (const [a, b] of HAND_CONNECTIONS) {
              ctx.beginPath();
              ctx.moveTo(image[a].x * canvas.width, image[a].y * canvas.height);
              ctx.lineTo(image[b].x * canvas.width, image[b].y * canvas.height);
              ctx.stroke();
            }
            ctx.fillStyle = "#ffffff";
            for (const p of image) {
              ctx.beginPath();
              ctx.arc(p.x * canvas.width, p.y * canvas.height, 3.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          const { events, progress } = speller.observe(letter, now);
          applyEvents(events);
          if (events.length || now - lastUi > UI_UPDATE_MS) {
            lastUi = now;
            setDetection({ ...detected, progress });
          }
        };
        tick();
      })
      .catch((err: Error) => {
        if (!stopped) {
          setCameraError(err.message);
          setRunning(false);
        }
      });

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setDetection(NO_DETECTION);
    };
  }, [running, templateSet, leftHanded, maxDistance, autoSpeak, speechLang]);

  const start = () => {
    setCameraError(null);
    setStarting(true);
    spellerRef.current.reset();
    setRunning(true);
  };

  const stop = () => setRunning(false);

  const editText = (next: string) => {
    setText(next);
    wordRef.current = next.endsWith(" ") ? "" : (next.split(" ").pop() ?? "");
    spellerRef.current.reset();
  };

  const copy = async () => {
    await navigator.clipboard.writeText(text.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const sendToTranslator = () => {
    window.sessionStorage.setItem(PREFILL_KEY, JSON.stringify({ text: text.trim(), sign_language: signLang }));
    router.push("/translate");
  };

  const best = detection.candidates[0];
  const fingerspellingLanguages = signLangs.data?.filter((l) => l.status === "active") ?? [];

  return (
    <div className="space-y-6">
      <Alert tone="warning" title="Experimental — not a verified interpreter">
        This recognises <strong>static fingerspelled letters only</strong>, one hand at a time. Its reference shapes are generated from
        the same letter records the avatar uses, and those are{" "}
        {templateSet && templateSet.templates.every((t) => !t.verified) ? "still unverified drafts" : "only partly verified"}.
        Full signs, movement, facial grammar and sentences are not recognised. Always check the text before relying on it.
      </Alert>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card className="self-start overflow-hidden">
          <div className="relative aspect-[4/3] bg-navy-950">
            <video ref={videoRef} className="absolute inset-0 size-full -scale-x-100 object-cover" playsInline muted aria-label="Camera preview" />
            <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 size-full -scale-x-100 object-cover" aria-hidden />
            {!running && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-white">
                <Camera className="size-12 text-white/60" aria-hidden />
                <p className="max-w-sm text-sm text-white/80">
                  Video is processed on this device and never uploaded. Keep one hand in view, palm toward the camera, with good lighting.
                </p>
                <Button onClick={start} loading={starting} disabled={templatesLoading || !templateSet?.templates.length} size="lg">
                  <Camera className="size-4" /> Start camera
                </Button>
              </div>
            )}
            {running && (
              <>
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <Badge tone={detection.hand ? "green" : "slate"}>{detection.hand ? "Hand detected" : "Looking for a hand…"}</Badge>
                </div>
                <Button onClick={stop} variant="secondary" size="sm" className="absolute top-3 right-3">
                  <CameraOff className="size-4" /> Stop
                </Button>
                {detection.hand && (
                  <div className="absolute bottom-3 left-3 flex items-center gap-3 rounded-2xl bg-navy-950/75 px-4 py-3 text-white backdrop-blur">
                    <HoldRing progress={detection.accepted ? detection.progress : 0}>
                      <span className="text-3xl font-bold">{detection.accepted ?? "?"}</span>
                    </HoldRing>
                    <div className="text-xs text-white/80">
                      {detection.accepted ? "Hold steady to type" : "Not sure — adjust your hand"}
                      <div className="mt-1 flex gap-2">
                        {detection.candidates.map((c) => (
                          <span key={c.letter} className={clsx("font-mono", c === best && "font-bold text-white")}>
                            {c.letter} {c.distance.toFixed(2)}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
          {cameraError && (
            <div className="p-4">
              <Alert tone="error">{cameraError}</Alert>
            </div>
          )}
        </Card>

        <Card className="flex flex-col gap-5 p-5">
          <div>
            <Label htmlFor="camera-sign-lang">Sign language</Label>
            <Select id="camera-sign-lang" value={signLang} onChange={(e) => setSignLang(e.target.value)} disabled={running}>
              {fingerspellingLanguages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
              {!fingerspellingLanguages.length && <option value="ase">American Sign Language</option>}
            </Select>
            <div className="mt-2 text-xs text-slate-500">
              {templatesLoading && <Spinner label="Preparing letter shapes…" />}
              {templates?.error && !templatesLoading && <span className="text-red-600">{templates.error}</span>}
              {templateSet && (
                <>
                  {templateSet.templates.length ? (
                    <span>
                      Recognises {templateSet.templates.length} letters: {templateSet.templates.map((t) => t.letter).join(" ")}.
                    </span>
                  ) : (
                    <span>This sign language has no static fingerspelling letters with animation data yet.</span>
                  )}
                  {templateSet.motionLetters.length > 0 && (
                    <span> Letters with movement ({templateSet.motionLetters.join(", ")}) are not supported yet — type them below.</span>
                  )}
                </>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="recognised-text" hint="(edit freely)">
              Recognised text
            </Label>
            <Textarea
              id="recognised-text"
              rows={4}
              value={text}
              onChange={(e) => editText(e.target.value)}
              placeholder="Letters appear here as you hold each handshape. Lower your hand for a moment to end a word."
              className="font-mono text-lg tracking-wide"
              aria-live="polite"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => editText(`${text.trimEnd()} `)} disabled={!text.trim()}>
                <Space className="size-4" /> Space
              </Button>
              <Button variant="outline" size="sm" onClick={() => editText(text.slice(0, -1))} disabled={!text}>
                <Delete className="size-4" /> Backspace
              </Button>
              <Button variant="outline" size="sm" onClick={() => editText("")} disabled={!text}>
                <Eraser className="size-4" /> Clear
              </Button>
              <Button variant="outline" size="sm" onClick={copy} disabled={!text.trim()}>
                <ClipboardCopy className="size-4" /> {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={() => speak(text, speechLang)} disabled={!text.trim() || !speechSupported} className="flex-1">
              <Volume2 className="size-4" /> Speak text
            </Button>
            <Button onClick={sendToTranslator} variant="outline" disabled={!text.trim()} className="flex-1">
              <Languages className="size-4" /> Sign it back
            </Button>
          </div>
          {!speechSupported && <Alert tone="info">This browser has no speech synthesis, so text can&apos;t be read aloud.</Alert>}

          <div className="space-y-3 rounded-xl bg-slate-50 p-3">
            <Toggle
              id="auto-speak"
              checked={autoSpeak && speechSupported}
              onChange={setAutoSpeak}
              label="Speak each word"
              description="Read a word aloud when you lower your hand to finish it."
            />
            <Toggle
              id="left-handed"
              checked={leftHanded}
              onChange={setLeftHanded}
              label="I fingerspell with my left hand"
              description="Mirrors your hand so it can be compared with the right-handed reference shapes."
            />
            <div>
              <Label htmlFor="strictness" hint={`(${maxDistance.toFixed(1)})`}>
                Match tolerance
              </Label>
              <input
                id="strictness"
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={maxDistance}
                onChange={(e) => setMaxDistance(Number(e.target.value))}
                className="w-full accent-brand-600"
              />
              <p className="text-xs text-slate-500">Lower is stricter (fewer wrong letters, more “not sure”). Raise it if nothing is accepted.</p>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Not matching well? Compare your handshape with the letter in the{" "}
            <Link href="/library" className="font-medium text-brand-700 hover:underline">
              Language Library
            </Link>
            . Corrections reviewers make to letter data there also update what this page recognises.
          </p>
        </Card>
      </div>
    </div>
  );
}

function HoldRing({ progress, children }: { progress: number; children: React.ReactNode }) {
  const r = 26;
  const circumference = 2 * Math.PI * r;
  return (
    <div className="relative grid size-16 place-items-center">
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="5" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="#8b6cff"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - Math.min(1, progress))}
        />
      </svg>
      {children}
    </div>
  );
}
