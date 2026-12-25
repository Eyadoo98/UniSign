"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, type RefObject } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

import { sampleTimeline, type Timeline } from "./engine";
import type { AvatarLook } from "./looks";
import { ProceduralAvatar } from "./ProceduralAvatar";

export interface PlayerState {
  time: number;
  playing: boolean;
  speed: number;
  stopAt: number | null;
}

/** Advances the shared, mutable playback clock. Lives outside React state so the render loop stays allocation-free. */
function advance(p: PlayerState, dtMs: number, duration: number) {
  if (!p.playing) return;
  p.time += dtMs * p.speed;
  const stop = p.stopAt ?? duration;
  if (p.time >= stop) {
    p.time = stop;
    p.playing = false;
    p.stopAt = null;
  }
}

const ORBIT_TARGET: [number, number, number] = [0, 1.36, 0];

export interface TickInfo {
  active: number;
  time: number;
  playing: boolean;
}

function AvatarRig({
  timeline,
  player,
  onTick,
  look,
}: {
  timeline: Timeline;
  player: RefObject<PlayerState>;
  onTick: (info: TickInfo) => void;
  look: AvatarLook;
}) {
  const avatar = useMemo(() => new ProceduralAvatar(look), [look]);
  useEffect(() => () => avatar.dispose(), [avatar]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = player.current;
    advance(p, dt * 1000, timeline.duration);
    const frame = sampleTimeline(timeline, p.time);
    avatar.update(frame, dt);
    onTick({ active: frame.active, time: p.time, playing: p.playing });
  });

  return <primitive object={avatar.group} />;
}

export default function AvatarCanvas({
  timeline,
  player,
  onTick,
  controlsRef,
  look,
}: {
  timeline: Timeline;
  player: RefObject<PlayerState>;
  onTick: (info: TickInfo) => void;
  controlsRef: RefObject<OrbitControlsImpl | null>;
  look: AvatarLook;
}) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 1.42, 2.05], fov: 30, near: 0.05, far: 20 }}
      gl={{ antialias: true, alpha: true }}
      aria-label="3D sign language avatar"
    >
      <hemisphereLight args={["#ffffff", "#c9cfe8", 1.15]} />
      <directionalLight
        position={[1.6, 3, 2.5]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-1}
        shadow-camera-right={1}
        shadow-camera-top={2}
        shadow-camera-bottom={0}
      />
      <directionalLight position={[-2, 1.8, 1.5]} intensity={0.55} color="#c8d6ff" />
      <directionalLight position={[0, 2, -2.5]} intensity={0.6} color="#b9a8ff" />
      <AvatarRig timeline={timeline} player={player} onTick={onTick} look={look} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[1.2, 48]} />
        <shadowMaterial opacity={0.12} />
      </mesh>
      <OrbitControls
        ref={controlsRef}
        target={ORBIT_TARGET}
        enablePan={false}
        minDistance={0.9}
        maxDistance={3.6}
        minPolarAngle={Math.PI * 0.25}
        maxPolarAngle={Math.PI * 0.6}
        minAzimuthAngle={-Math.PI * 0.45}
        maxAzimuthAngle={Math.PI * 0.45}
      />
    </Canvas>
  );
}
