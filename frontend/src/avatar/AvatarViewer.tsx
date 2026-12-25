"use client";

import clsx from "clsx";
import { Maximize2, Minimize2, Pause, Play, RotateCcw, ScanFace } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

import { StatusBadge } from "@/components/ui";
import type { Segment } from "@/lib/types";
import type { PlayerState, TickInfo } from "./AvatarCanvas";
import { buildTimeline } from "./engine";
import { AVATAR_LOOKS, useAvatarLook } from "./looks";

const AvatarCanvas = dynamic(() => import("./AvatarCanvas"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-slate-500">Loading 3D avatar…</div>,
});

export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5];

export interface AvatarViewerHandle {
  playAll: () => void;
  playSegment: (segmentIndex: number) => void;
}

interface Props {
  segments: Segment[];
  autoPlay?: boolean;
  initialSpeed?: number;
  loop?: boolean;
  compact?: boolean;
  className?: string;
  handleRef?: Ref<AvatarViewerHandle>;
  onActiveSegmentChange?: (segmentIndex: number | null) => void;
}

export function AvatarViewer({
  segments,
  autoPlay = true,
  initialSpeed = 1,
  loop = false,
  compact = false,
  className,
  handleRef,
  onActiveSegmentChange,
}: Props) {
  const timeline = useMemo(() => buildTimeline(segments), [segments]);
  const [look, setLook] = useAvatarLook();
  const player = useRef<PlayerState>({ time: 0, playing: false, speed: initialSpeed, stopAt: null });
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(initialSpeed);
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(-1);
  const [fullscreen, setFullscreen] = useState(false);
  const lastTick = useRef({ active: -1, playing: false, progress: 0 });

  useEffect(() => {
    player.current.speed = speed;
  }, [speed]);

  useEffect(() => {
    player.current.time = 0;
    player.current.stopAt = null;
    player.current.playing = autoPlay && timeline.items.length > 0;
  }, [timeline, autoPlay]);

  const onTick = useCallback(
    ({ active: a, time, playing: p }: TickInfo) => {
      const prog = timeline.duration ? time / timeline.duration : 0;
      const last = lastTick.current;
      if (a !== last.active) {
        last.active = a;
        setActive(a);
        onActiveSegmentChange?.(a >= 0 ? timeline.items[a].segmentIndex : null);
      }
      if (p !== last.playing) {
        last.playing = p;
        setPlaying(p);
        if (!p && loop && prog >= 0.999) {
          player.current.time = 0;
          player.current.playing = true;
        }
      }
      if (Math.abs(prog - last.progress) > 0.004 || (prog >= 1 && last.progress < 1)) {
        last.progress = prog;
        setProgress(prog);
      }
    },
    [timeline, loop, onActiveSegmentChange],
  );

  const playAll = useCallback(() => {
    player.current.time = 0;
    player.current.stopAt = null;
    player.current.playing = timeline.items.length > 0;
  }, [timeline]);

  const playSegment = useCallback(
    (segmentIndex: number) => {
      const items = timeline.items.filter((it) => it.segmentIndex === segmentIndex);
      if (!items.length) return;
      player.current.time = Math.max(0, items[0].start - 250);
      player.current.stopAt = Math.min(timeline.duration, items[items.length - 1].end + 250);
      player.current.playing = true;
    },
    [timeline],
  );

  useImperativeHandle(handleRef, () => ({ playAll, playSegment }), [playAll, playSegment]);

  const togglePlay = () => {
    const p = player.current;
    if (p.playing) {
      p.playing = false;
    } else {
      if (p.time >= timeline.duration - 1) p.time = 0;
      p.playing = timeline.items.length > 0;
    }
  };

  const seek = (value: number) => {
    player.current.time = value * timeline.duration;
    player.current.stopAt = null;
    setProgress(value);
  };

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await containerRef.current?.requestFullscreen?.();
  };

  const current = active >= 0 ? timeline.items[active] : null;
  const hasContent = timeline.items.length > 0;

  return (
    <div
      ref={containerRef}
      className={clsx("avatar-stage relative flex flex-col overflow-hidden rounded-2xl border border-slate-200", fullscreen && "rounded-none", className)}
    >
      <div className={clsx("relative min-h-0 flex-1", compact ? "min-h-[260px]" : "min-h-[380px]")}>
        <AvatarCanvas timeline={timeline} player={player} onTick={onTick} controlsRef={controlsRef} look={look} />

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3">
          {current ? (
            <div className="rounded-xl bg-white/90 px-3 py-2 shadow-sm backdrop-blur">
              <p className="font-mono text-lg font-semibold tracking-wide text-navy-900">{current.label}</p>
              <div className="mt-1 flex items-center gap-1.5">
                <StatusBadge status={current.sign.verification_status === "verified" ? "verified" : "unverified"} />
                {current.letterIndex !== null && <StatusBadge status="fingerspelled" />}
              </div>
            </div>
          ) : (
            <span />
          )}
          <div className="pointer-events-auto flex items-center gap-2">
            <select
              value={look.id}
              onChange={(e) => setLook(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white/90 px-2 text-sm font-medium text-navy-800 shadow-sm"
              aria-label="Avatar"
              title="Choose avatar"
            >
              {AVATAR_LOOKS.map((l) => (
                <option key={l.id} value={l.id}>
                  Avatar: {l.name}
                </option>
              ))}
            </select>
            <button
              className="rounded-lg bg-white/80 p-2 text-navy-700 shadow-sm hover:bg-white"
              onClick={() => controlsRef.current?.reset()}
              aria-label="Reset camera"
              title="Reset camera"
            >
              <ScanFace className="size-4" />
            </button>
          </div>
        </div>

        {!hasContent && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-sm text-slate-500">
            {segments.length ? "Nothing in this result can be animated." : "Translate something to see it signed."}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/80 bg-white/90 px-3 py-2 backdrop-blur">
        <button
          onClick={togglePlay}
          disabled={!hasContent}
          className="flex size-9 items-center justify-center rounded-full bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause className="size-4" /> : <Play className="ml-0.5 size-4" />}
        </button>
        <button
          onClick={playAll}
          disabled={!hasContent}
          className="flex size-9 items-center justify-center rounded-full text-navy-700 hover:bg-slate-100 disabled:opacity-40"
          aria-label="Replay from start"
          title="Replay"
        >
          <RotateCcw className="size-4" />
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.001}
          value={progress}
          onChange={(e) => seek(Number(e.target.value))}
          disabled={!hasContent}
          className="h-1.5 min-w-24 flex-1 cursor-pointer accent-brand-600"
          aria-label="Playback position"
        />
        <select
          aria-label="Playback speed"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-sm text-navy-800"
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
        <button
          onClick={toggleFullscreen}
          className="flex size-9 items-center justify-center rounded-full text-navy-700 hover:bg-slate-100"
          aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
        >
          {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      </div>
    </div>
  );
}
