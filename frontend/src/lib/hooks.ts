"use client";

import { useEffect, useState } from "react";

import { api } from "./api";
import type { Capabilities, SignLanguage, SpokenLanguage } from "./types";

interface Loadable<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

const cache = new Map<string, Promise<unknown>>();

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) {
    const promise = load().catch((err) => {
      cache.delete(key);
      throw err;
    });
    cache.set(key, promise);
  }
  return cache.get(key) as Promise<T>;
}

function useCached<T>(key: string, load: () => Promise<T>): Loadable<T> {
  const [state, setState] = useState<Loadable<T>>({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    cached(key, load)
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((err: Error) => alive && setState({ data: null, error: err.message, loading: false }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

export const useSignLanguages = () => useCached<SignLanguage[]>("sign-languages", api.signLanguages);
export const useSpokenLanguages = () => useCached<SpokenLanguage[]>("spoken-languages", api.spokenLanguages);
export const useCapabilities = () => useCached<Capabilities>("capabilities", api.capabilities);

export function invalidateLanguageCache() {
  cache.delete("sign-languages");
}
