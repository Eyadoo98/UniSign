import type {
  Capabilities,
  ImportResult,
  Review,
  Sign,
  SignLanguage,
  SignPage,
  SpokenLanguage,
  Transcript,
  TranslationRecord,
  TranslationResult,
  User,
} from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const TOKEN_KEY = "signova.token";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const tokenStore = {
  get: () => (typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY)),
  set: (token: string) => window.localStorage.setItem(TOKEN_KEY, token),
  clear: () => window.localStorage.removeItem(TOKEN_KEY),
};

function errorMessage(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const item = d as { loc?: (string | number)[]; msg?: string };
        const field = item.loc?.filter((p) => p !== "body").join(".");
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join("; ");
  }
  return fallback;
}

interface RequestOptions {
  method?: string;
  json?: unknown;
  form?: FormData;
  signal?: AbortSignal;
}

async function request<T>(path: string, { method = "GET", json, form, signal }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, {
      method,
      headers,
      body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError(0, `Cannot reach the Signova API at ${API_URL}. Is the backend running?`);
  }

  if (!res.ok) {
    let detail: unknown;
    try {
      detail = (await res.json()).detail;
    } catch {
      detail = undefined;
    }
    throw new ApiError(res.status, errorMessage(detail, `Request failed (${res.status})`));
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function query(params: Record<string, string | number | undefined | null>) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  });
  const s = q.toString();
  return s ? `?${s}` : "";
}

export interface TranslateRequest {
  text: string;
  source_language: string;
  sign_language: string;
  verified_only?: boolean;
  input_type?: "text" | "audio";
  share_for_review?: boolean;
}

export const api = {
  capabilities: () => request<Capabilities>("/capabilities"),
  signLanguages: () => request<SignLanguage[]>("/languages/sign"),
  spokenLanguages: () => request<SpokenLanguage[]>("/languages/spoken"),

  translate: (body: TranslateRequest, signal?: AbortSignal) =>
    request<TranslationResult>("/translate", { method: "POST", json: body, signal }),
  transcribe: (audio: Blob, filename: string, language?: string) => {
    const form = new FormData();
    form.append("file", audio, filename);
    if (language && language !== "auto") form.append("language", language);
    return request<Transcript>("/speech/transcribe", { method: "POST", form });
  },

  signs: (params: { language?: string; q?: string; category?: string; status?: string; limit?: number; offset?: number }) =>
    request<SignPage>(`/signs${query(params)}`),
  sign: (id: number) => request<Sign>(`/signs/${id}`),
  categories: (language?: string) => request<{ category: string; count: number }[]>(`/signs/categories${query({ language })}`),

  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>("/auth/login", { method: "POST", json: { email, password } }),
  register: (email: string, password: string, full_name: string) =>
    request<{ access_token: string; user: User }>("/auth/register", { method: "POST", json: { email, password, full_name } }),
  me: () => request<User>("/auth/me"),
  updateMe: (body: Partial<Pick<User, "full_name" | "preferred_spoken_language" | "preferred_sign_language" | "playback_speed">>) =>
    request<User>("/users/me", { method: "PATCH", json: body }),
  changePassword: (current_password: string, new_password: string) =>
    request<void>("/users/me/password", { method: "POST", json: { current_password, new_password } }),
  myTranslations: (limit = 20, offset = 0) => request<TranslationRecord[]>(`/users/me/translations${query({ limit, offset })}`),
  deleteTranslation: (id: number) => request<void>(`/users/me/translations/${id}`, { method: "DELETE" }),
  myStats: () => request<{ total: number; by_status: Record<string, number>; by_input_type: Record<string, number> }>("/users/me/stats"),

  admin: {
    stats: () =>
      request<{ signs_by_status: Record<string, number>; pending_translation_reviews: number; users: number; translations: number }>("/admin/stats"),
    createSign: (body: Record<string, unknown>) => request<Sign>("/admin/signs", { method: "POST", json: body }),
    updateSign: (id: number, body: Record<string, unknown>) => request<Sign>(`/admin/signs/${id}`, { method: "PUT", json: body }),
    deleteSign: (id: number) => request<void>(`/admin/signs/${id}`, { method: "DELETE" }),
    submitSign: (id: number) => request<Sign>(`/admin/signs/${id}/submit`, { method: "POST" }),
    reviewSign: (id: number, decision: string, notes: string) =>
      request<Sign>(`/admin/signs/${id}/review`, { method: "POST", json: { decision, notes } }),
    signReviews: (id: number) => request<Review[]>(`/admin/signs/${id}/reviews`),
    uploadAsset: (form: FormData) => request<{ id: number; url: string; filename: string }>("/admin/assets", { method: "POST", form }),
    assets: () =>
      request<{ id: number; filename: string; format: string; url: string; size_bytes: number; source: string; license: string; created_at: string }[]>(
        "/admin/assets",
      ),
    importFile: (kind: "json" | "sigml", form: FormData) => request<ImportResult>(`/admin/import/${kind}`, { method: "POST", form }),
    translationQueue: (review_status = "unreviewed") => request<TranslationRecord[]>(`/admin/translations${query({ review_status })}`),
    reviewTranslation: (id: number, body: { decision: string; corrected_glosses?: string[]; notes?: string }) =>
      request<TranslationRecord>(`/admin/translations/${id}/review`, { method: "POST", json: body }),
    addMemory: (body: { text: string; sign_language: string; glosses: string[]; notes?: string }) =>
      request<TranslationRecord>("/admin/translation-memory", { method: "POST", json: body }),
    users: () => request<User[]>("/admin/users"),
    setRole: (id: number, role: string) => request<User>(`/admin/users/${id}/role`, { method: "PATCH", json: { role } }),
  },
};
