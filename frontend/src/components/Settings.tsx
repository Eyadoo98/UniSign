"use client";

import { useState } from "react";

import clsx from "clsx";

import { SPEEDS } from "@/avatar/AvatarViewer";
import { AVATAR_LOOKS, useAvatarLook } from "@/avatar/looks";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useSignLanguages, useSpokenLanguages } from "@/lib/hooks";
import type { User } from "@/lib/types";
import { RequireAuth } from "./RequireAuth";
import { Alert, Button, Card, Container, Input, Label, PageHeader, Select } from "./ui";

export function SettingsScreen() {
  return <RequireAuth>{(user) => <Settings user={user} />}</RequireAuth>;
}

export function Settings({ user }: { user: User }) {
  const { setUser } = useAuth();
  const [look, setLook] = useAvatarLook();
  const signLangs = useSignLanguages();
  const spokenLangs = useSpokenLanguages();

  const [profile, setProfile] = useState({
    full_name: user.full_name,
    preferred_spoken_language: user.preferred_spoken_language,
    preferred_sign_language: user.preferred_sign_language,
    playback_speed: user.playback_speed,
  });
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProfileMsg(null);
    try {
      setUser(await api.updateMe(profile));
      setProfileMsg({ tone: "success", text: "Settings saved." });
    } catch (err) {
      setProfileMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (pw.next.length < 8) return setPwMsg({ tone: "error", text: "New password must be at least 8 characters." });
    if (pw.next !== pw.confirm) return setPwMsg({ tone: "error", text: "Passwords do not match." });
    setPwSaving(true);
    try {
      await api.changePassword(pw.current, pw.next);
      setPw({ current: "", next: "", confirm: "" });
      setPwMsg({ tone: "success", text: "Password updated." });
    } catch (err) {
      setPwMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <Container className="py-10">
      <PageHeader eyebrow="Account" title="Account settings" description={user.email} />
      <div className="max-w-3xl space-y-6">
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-semibold text-navy-900">Profile & preferences</h2>
          <form onSubmit={saveProfile} className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Label htmlFor="full-name">Full name</Label>
              <Input id="full-name" value={profile.full_name} maxLength={120} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="pref-spoken">Default spoken language</Label>
              <Select id="pref-spoken" value={profile.preferred_spoken_language} onChange={(e) => setProfile({ ...profile, preferred_spoken_language: e.target.value })}>
                <option value="auto">Auto-detect</option>
                {spokenLangs.data?.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="pref-sign">Default sign language</Label>
              <Select id="pref-sign" value={profile.preferred_sign_language} onChange={(e) => setProfile({ ...profile, preferred_sign_language: e.target.value })}>
                {signLangs.data?.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="pref-speed">Default signing speed</Label>
              <Select id="pref-speed" value={profile.playback_speed} onChange={(e) => setProfile({ ...profile, playback_speed: Number(e.target.value) })}>
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}×
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex items-end">
              <Button type="submit" loading={saving}>
                Save changes
              </Button>
            </div>
            {profileMsg && (
              <Alert tone={profileMsg.tone} className="md:col-span-2">
                {profileMsg.text}
              </Alert>
            )}
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-navy-900">Signing avatar</h2>
          <p className="mt-1 mb-4 text-sm text-slate-500">
            All avatars perform the same sign data. You can also switch from any avatar viewer. The choice is saved in this browser.
          </p>
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Signing avatar">
            {AVATAR_LOOKS.map((l) => (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={look.id === l.id}
                onClick={() => setLook(l.id)}
                className={clsx(
                  "flex items-center gap-3 rounded-xl border p-3 text-left transition",
                  look.id === l.id ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/20" : "border-slate-200 hover:border-brand-300",
                )}
              >
                <span className="relative flex size-10 shrink-0 items-end justify-center overflow-hidden rounded-full" style={{ background: l.shirt }}>
                  <span className="absolute top-1.5 size-5 rounded-full" style={{ background: l.skin, boxShadow: `0 -3px 0 1px ${l.hair}` }} />
                </span>
                <span>
                  <span className="block font-medium text-navy-900">{l.name}</span>
                  <span className="block text-xs text-slate-500">{l.description}</span>
                </span>
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 text-lg font-semibold text-navy-900">Change password</h2>
          <form onSubmit={savePassword} className="grid gap-4 md:grid-cols-3">
            <div>
              <Label htmlFor="pw-current">Current password</Label>
              <Input id="pw-current" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="pw-new">New password</Label>
              <Input id="pw-new" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="pw-confirm">Confirm</Label>
              <Input id="pw-confirm" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </div>
            <div className="md:col-span-3">
              <Button type="submit" variant="secondary" loading={pwSaving} disabled={!pw.current || !pw.next}>
                Update password
              </Button>
            </div>
            {pwMsg && (
              <Alert tone={pwMsg.tone} className="md:col-span-3">
                {pwMsg.text}
              </Alert>
            )}
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-navy-900">Account details</h2>
          <dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">
            <div>
              <dt className="text-slate-500">Role</dt>
              <dd className="font-medium capitalize text-navy-900">{user.role}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Member since</dt>
              <dd className="font-medium text-navy-900">{new Date(user.created_at).toLocaleDateString()}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </Container>
  );
}
