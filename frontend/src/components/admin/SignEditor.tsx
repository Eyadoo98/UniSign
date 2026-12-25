"use client";

import { X } from "lucide-react";
import { useMemo, useState } from "react";

import { AvatarViewer } from "@/avatar/AvatarViewer";
import { api } from "@/lib/api";
import { ANIMATION_TEMPLATE, signToSegment } from "@/lib/segments";
import type { Sign, SignAnimation, SignLanguage } from "@/lib/types";
import { Alert, Button, Input, Label, Textarea } from "../ui";

const lines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

export function SignEditor({
  language,
  sign,
  onClose,
  onSaved,
}: {
  language: SignLanguage;
  sign: Sign | null;
  onClose: () => void;
  onSaved: (sign: Sign) => void;
}) {
  const [form, setForm] = useState({
    gloss: sign?.gloss ?? "",
    meaning: sign?.meaning ?? "",
    alternative_meanings: sign?.alternative_meanings.join("\n") ?? "",
    category: sign?.category ?? "general",
    handshape: sign?.handshape ?? "",
    hand_position: sign?.hand_position ?? "",
    movement_description: sign?.movement_description ?? "",
    facial_expression: sign?.facial_expression ?? "",
    example_sentences: sign?.example_sentences.join("\n") ?? "",
    source: sign?.source ?? "",
    license: sign?.license ?? "",
    notes: sign?.notes ?? "",
  });
  const [animText, setAnimText] = useState(JSON.stringify(sign?.animation ?? ANIMATION_TEMPLATE, null, 2));
  const [noAnimation, setNoAnimation] = useState(sign ? !sign.animation : false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = useMemo((): { anim: SignAnimation | null; error: string | null } => {
    if (noAnimation) return { anim: null, error: null };
    try {
      const anim = JSON.parse(animText) as SignAnimation;
      if (!anim?.dominant?.keyframes?.length) return { anim: null, error: "Animation needs dominant.keyframes." };
      return { anim, error: null };
    } catch (err) {
      return { anim: null, error: `Invalid JSON: ${(err as Error).message}` };
    }
  }, [animText, noAnimation]);

  const preview = useMemo(
    () =>
      parsed.anim
        ? [
            signToSegment({
              id: 0,
              gloss: "PREVIEW",
              meaning: "",
              category: "",
              verification_status: "draft",
              facial_expression: "",
              asset_url: null,
              animation: parsed.anim,
            }),
          ]
        : [],
    [parsed.anim],
  );

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsed.error) return setError(parsed.error);
    setSaving(true);
    setError(null);
    const body = {
      ...form,
      alternative_meanings: lines(form.alternative_meanings),
      example_sentences: lines(form.example_sentences),
      animation: parsed.anim,
    };
    try {
      const saved = sign ? await api.admin.updateSign(sign.id, body) : await api.admin.createSign({ ...body, sign_language: language.code });
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy-950/40 backdrop-blur-sm" role="dialog" aria-modal aria-label="Sign editor">
      <form onSubmit={save} className="flex h-full w-full max-w-5xl flex-col overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="text-lg font-bold text-navy-900">{sign ? `Edit ${sign.gloss}` : `New ${language.name} sign`}</p>
            <p className="text-xs text-slate-500">
              {sign?.verification_status === "verified"
                ? "Saving changes sends this verified sign back to review."
                : "New and edited signs enter the review queue. Another reviewer must approve them."}
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="submit" loading={saving}>
              Save
            </Button>
            <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Close">
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div className="grid gap-6 p-5 lg:grid-cols-2">
          <div className="space-y-4">
            {error && <Alert tone="error">{error}</Alert>}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="se-gloss">Gloss</Label>
                <Input id="se-gloss" required value={form.gloss} onChange={set("gloss")} className="font-mono uppercase" />
              </div>
              <div>
                <Label htmlFor="se-cat">Category</Label>
                <Input id="se-cat" value={form.category} onChange={set("category")} />
              </div>
            </div>
            <div>
              <Label htmlFor="se-meaning">Meaning</Label>
              <Input id="se-meaning" required value={form.meaning} onChange={set("meaning")} />
            </div>
            <div>
              <Label htmlFor="se-alt" hint="(one per line, used for matching words)">
                Alternative meanings
              </Label>
              <Textarea id="se-alt" rows={2} value={form.alternative_meanings} onChange={set("alternative_meanings")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="se-hs">Handshape</Label>
                <Input id="se-hs" value={form.handshape} onChange={set("handshape")} />
              </div>
              <div>
                <Label htmlFor="se-pos">Hand position</Label>
                <Input id="se-pos" value={form.hand_position} onChange={set("hand_position")} />
              </div>
            </div>
            <div>
              <Label htmlFor="se-mov">Movement description</Label>
              <Textarea id="se-mov" rows={2} value={form.movement_description} onChange={set("movement_description")} />
            </div>
            <div>
              <Label htmlFor="se-face">Facial expression</Label>
              <Input id="se-face" value={form.facial_expression} onChange={set("facial_expression")} />
            </div>
            <div>
              <Label htmlFor="se-ex" hint="(one per line)">
                Example sentences
              </Label>
              <Textarea id="se-ex" rows={2} value={form.example_sentences} onChange={set("example_sentences")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="se-src">Source</Label>
                <Input id="se-src" required value={form.source} onChange={set("source")} placeholder="Dataset, signer, publication" />
              </div>
              <div>
                <Label htmlFor="se-lic">Licence</Label>
                <Input id="se-lic" required value={form.license} onChange={set("license")} placeholder="e.g. CC-BY-4.0" />
              </div>
            </div>
            <div>
              <Label htmlFor="se-notes">Reviewer notes</Label>
              <Textarea id="se-notes" rows={2} value={form.notes} onChange={set("notes")} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="se-anim">Animation (phonological JSON)</Label>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={noAnimation} onChange={(e) => setNoAnimation(e.target.checked)} />
                No animation data yet
              </label>
            </div>
            {!noAnimation && (
              <>
                {preview.length > 0 ? (
                  <AvatarViewer segments={preview} loop compact className="h-[320px]" />
                ) : (
                  <Alert tone="warning">{parsed.error}</Alert>
                )}
                <Textarea
                  id="se-anim"
                  rows={18}
                  value={animText}
                  onChange={(e) => setAnimText(e.target.value)}
                  spellCheck={false}
                  className="font-mono text-xs"
                />
                <p className="text-xs leading-relaxed text-slate-500">
                  Keyframes use handshape codes (A–Z, 1, 5, flat_O, claw_5…), locations (neutral, chin, forehead, chest, nd_palm…),
                  and palm and finger directions (up, down, forward, back, in, out, combinable with “+”). The server validates every
                  code on save.
                </p>
              </>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
