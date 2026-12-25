"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { Review, Sign, User } from "@/lib/types";
import { Alert, Button, Card, Input, Label, Textarea } from "../ui";

export function SignReviewPanel({
  sign,
  user,
  onChanged,
  onEdit,
  onDeleted,
}: {
  sign: Sign;
  user: User;
  onChanged: (sign: Sign) => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [assetSource, setAssetSource] = useState(sign.source);
  const [assetLicense, setAssetLicense] = useState(sign.license);

  useEffect(() => {
    api.admin.signReviews(sign.id).then(setReviews).catch(() => setReviews([]));
  }, [sign.id, sign.verification_status]);

  const run = async (key: string, fn: () => Promise<Sign | void>) => {
    setBusy(key);
    setError(null);
    try {
      const result = await fn();
      if (result) onChanged(result);
      setNotes("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const review = (decision: string) => run(decision, () => api.admin.reviewSign(sign.id, decision, notes));

  const upload = () =>
    run("upload", async () => {
      if (!file) return;
      const form = new FormData();
      form.append("file", file);
      form.append("source", assetSource);
      form.append("license", assetLicense);
      form.append("sign_language", sign.sign_language_code);
      form.append("sign_id", String(sign.id));
      await api.admin.uploadAsset(form);
      setFile(null);
      return api.sign(sign.id);
    });

  const remove = async () => {
    if (!window.confirm(`Delete ${sign.gloss} permanently?`)) return;
    setBusy("delete");
    try {
      await api.admin.deleteSign(sign.id);
      onDeleted();
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  };

  return (
    <Card className="space-y-4 border-brand-200 bg-brand-50/40 p-4">
      <p className="font-semibold text-navy-900">Reviewer actions</p>
      {error && <Alert tone="error">{error}</Alert>}

      <div>
        <Label htmlFor="rv-notes">Review notes</Label>
        <Textarea id="rv-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you check? What needs changing?" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => review("approved")} loading={busy === "approved"} disabled={sign.verification_status === "verified"}>
          Approve as verified
        </Button>
        <Button size="sm" variant="outline" onClick={() => review("changes_requested")} loading={busy === "changes_requested"}>
          Request changes
        </Button>
        <Button size="sm" variant="danger" onClick={() => review("rejected")} loading={busy === "rejected"} disabled={sign.verification_status === "rejected"}>
          Reject
        </Button>
        {(sign.verification_status === "draft" || sign.verification_status === "rejected") && (
          <Button size="sm" variant="secondary" onClick={() => run("submit", () => api.admin.submitSign(sign.id))} loading={busy === "submit"}>
            Submit for review
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={onEdit}>
          Edit
        </Button>
        {user.role === "admin" && (
          <Button size="sm" variant="ghost" onClick={remove} loading={busy === "delete"} className="text-red-600">
            Delete
          </Button>
        )}
      </div>
      <p className="text-xs text-slate-500">
        Approval requires animation data, a source and a licence. You can&apos;t approve signs you created yourself unless
        you&apos;re an administrator.
      </p>

      <div className="space-y-2 border-t border-brand-100 pt-4">
        <p className="text-sm font-medium text-navy-900">Attach a 3D animation file</p>
        <input
          type="file"
          accept=".glb,.gltf,.fbx,.bvh,.sigml,.xml,.json"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium"
          aria-label="Animation file"
        />
        <div className="grid grid-cols-2 gap-2">
          <Input value={assetSource} onChange={(e) => setAssetSource(e.target.value)} placeholder="Source" aria-label="Asset source" />
          <Input value={assetLicense} onChange={(e) => setAssetLicense(e.target.value)} placeholder="Licence" aria-label="Asset licence" />
        </div>
        <Button size="sm" variant="outline" onClick={upload} disabled={!file || !assetSource || !assetLicense} loading={busy === "upload"}>
          Upload and attach
        </Button>
      </div>

      {reviews.length > 0 && (
        <div className="space-y-2 border-t border-brand-100 pt-4">
          <p className="text-sm font-medium text-navy-900">Review history</p>
          <ul className="space-y-2 text-sm">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-lg bg-white p-2">
                <span className="font-medium">{r.reviewer_name}</span> · {r.decision.replace("_", " ")} ·{" "}
                <span className="text-slate-500">{new Date(r.created_at).toLocaleString()}</span>
                {r.notes && <p className="mt-1 text-slate-600">{r.notes}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
