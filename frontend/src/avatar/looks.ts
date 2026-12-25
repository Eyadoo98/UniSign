"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Cosmetic variations of the procedural avatar. Every look shares the same skeleton
 * (shoulder width, arm lengths, head position) so signs land in identical locations
 * whichever avatar is chosen.
 */
export interface AvatarLook {
  id: string;
  name: string;
  description: string;
  body: "masculine" | "feminine";
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
  hairStyle: "short" | "long" | "curly";
  iris: string;
  lips: string;
  glasses: boolean;
  earrings: boolean;
}

export const AVATAR_LOOKS: AvatarLook[] = [
  {
    id: "alex",
    name: "Alex",
    description: "Short dark hair, navy sweater",
    body: "masculine",
    skin: "#d9a47e",
    shirt: "#1b2559",
    pants: "#2a2f45",
    hair: "#2b1d16",
    hairStyle: "short",
    iris: "#3b2a20",
    lips: "#a4554f",
    glasses: false,
    earrings: false,
  },
  {
    id: "maya",
    name: "Maya",
    description: "Long hair, purple top",
    body: "feminine",
    skin: "#e8b896",
    shirt: "#5b3fa8",
    pants: "#262a40",
    hair: "#3a2116",
    hairStyle: "long",
    iris: "#4a6b3a",
    lips: "#b84a5a",
    glasses: false,
    earrings: true,
  },
  {
    id: "sam",
    name: "Sam",
    description: "Curly hair, glasses, teal shirt",
    body: "masculine",
    skin: "#8d5a3b",
    shirt: "#0f6b6b",
    pants: "#23283a",
    hair: "#141010",
    hairStyle: "curly",
    iris: "#2a1a12",
    lips: "#6e3a32",
    glasses: true,
    earrings: false,
  },
];

const STORAGE_KEY = "signova.avatar";
const DEFAULT_LOOK = AVATAR_LOOKS[0];
const listeners = new Set<() => void>();

export function getLook(id: string | null | undefined): AvatarLook {
  return AVATAR_LOOKS.find((l) => l.id === id) ?? DEFAULT_LOOK;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The user's chosen avatar, shared by every viewer on the page and remembered in this browser. */
export function useAvatarLook(): [AvatarLook, (id: string) => void] {
  const id = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(STORAGE_KEY) ?? DEFAULT_LOOK.id,
    () => DEFAULT_LOOK.id,
  );
  const setLook = useCallback((next: string) => {
    window.localStorage.setItem(STORAGE_KEY, next);
    listeners.forEach((l) => l());
  }, []);
  return [getLook(id), setLook];
}
