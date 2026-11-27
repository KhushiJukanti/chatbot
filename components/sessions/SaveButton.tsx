"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SaveButton({
  sessionId,
  initialSaved,
  labels,
}: {
  sessionId: string;
  initialSaved: boolean;
  labels: { save: string; saved: string };
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    const next = !saved;
    const res = await fetch(`/api/cdc/saved/${sessionId}`, { method: next ? "POST" : "DELETE" });
    setBusy(false);
    if (res.ok) {
      setSaved(next);
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={saved}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-4 font-bold transition-colors disabled:opacity-60 ${
        saved ? "border-teal bg-teal-soft text-teal-dark" : "border-line bg-white hover:border-teal hover:text-teal"
      }`}
    >
      <span aria-hidden>{saved ? "★" : "☆"}</span>
      {saved ? labels.saved : labels.save}
    </button>
  );
}
