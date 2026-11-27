"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { translator, type MessageKey } from "@/lib/i18n";
import type { Lang } from "@/lib/validation/auth";
import { AREAS, DIRECTIONS, INTENSITIES, TIMES } from "@/lib/validation/track";
import type { EntryRow } from "@/lib/track/sheet";
import { Alert, Button, Input, Label, Select } from "@/components/ui";

export interface BehaviourOption {
  id: string;
  name: string;
  area: (typeof AREAS)[number];
  direction: (typeof DIRECTIONS)[number];
  status: "active" | "suggested" | "paused";
}

type State = { mode: "add"; date: string; behaviourId?: string } | { mode: "edit"; entry: EntryRow };

const NEW = "__new__";

export function EntryDialog({
  lang,
  childId,
  behaviours,
  today,
  state,
  onClose,
  onSaved,
}: {
  lang: Lang;
  childId: string;
  behaviours: BehaviourOption[];
  today: string;
  state: State;
  onClose: () => void;
  onSaved: (date: string) => void;
}) {
  const t = translator(lang);
  const ref = useRef<HTMLDialogElement>(null);
  const editing = state.mode === "edit" ? state.entry : null;
  // One id per dialog: a double-click or network retry can't create a second entry.
  const [clientMessageId] = useState(() => crypto.randomUUID());

  const [behaviourId, setBehaviourId] = useState(
    state.mode === "add" ? (state.behaviourId ?? behaviours[0]?.id ?? NEW) : (editing?.trackedBehaviourId ?? ""),
  );
  const [newName, setNewName] = useState("");
  const [newArea, setNewArea] = useState<(typeof AREAS)[number]>("emotions");
  const [newDirection, setNewDirection] = useState<(typeof DIRECTIONS)[number]>("want_less");
  const [behaviourText, setBehaviourText] = useState(editing?.behaviour ?? "");
  const [date, setDate] = useState(editing?.date ?? (state.mode === "add" ? state.date : today));
  const [timeOfDay, setTimeOfDay] = useState<string>(editing?.timeOfDay ?? "");
  const [count, setCount] = useState(String(editing?.count ?? 1));
  const [intensity, setIntensity] = useState<string>(editing?.intensity ?? "");
  const [before, setBefore] = useState(editing?.before ?? "");
  const [after, setAfter] = useState(editing?.after ?? "");
  const [isNewSkill, setIsNewSkill] = useState(editing?.isNewSkill ?? false);
  const [isLostSkill, setIsLostSkill] = useState(editing?.isLostSkill ?? false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 50) {
      setError(t("track.form.countError"));
      return;
    }
    const common = {
      date,
      timeOfDay: timeOfDay || null,
      count: n,
      intensity: intensity || null,
      before,
      after,
      isNewSkill,
      isLostSkill,
    };
    const body = editing
      ? { id: editing.id, ...common, behaviourText: behaviourText.trim() || undefined }
      : {
          childId,
          clientMessageId,
          ...common,
          ...(behaviourId === NEW
            ? { newBehaviour: { name: newName, area: newArea, direction: newDirection } }
            : { trackedBehaviourId: behaviourId }),
        };
    setBusy(true);
    try {
      const res = await fetch("/api/track/entries", {
        method: editing ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        onSaved(date);
        return;
      }
      setError(res.status === 422 ? t("auth.error.invalid") : t("auth.error.generic"));
    } catch {
      setError(t("auth.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="entry-dialog-title"
      className="m-auto w-[min(100%-2rem,36rem)] rounded-2xl border border-line bg-card p-0 text-ink shadow-xl backdrop:bg-ink/40"
    >
      <form onSubmit={onSubmit} noValidate className="max-h-[85vh] space-y-4 overflow-y-auto p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id="entry-dialog-title" className="text-xl font-extrabold">
            {editing ? t("track.form.editTitle") : t("track.form.title")}
          </h2>
          <Button type="button" variant="ghost" className="px-3" onClick={() => ref.current?.close()}>
            {t("common.close")}
          </Button>
        </div>
        {error ? <Alert>{error}</Alert> : null}

        {editing ? (
          <div>
            <Label htmlFor="behaviourText">{t("track.form.behaviour")}</Label>
            <Input id="behaviourText" value={behaviourText} maxLength={120} onChange={(e) => setBehaviourText(e.target.value)} />
          </div>
        ) : (
          <div>
            <Label htmlFor="behaviour">{t("track.form.behaviour")}</Label>
            <Select id="behaviour" value={behaviourId} onChange={(e) => setBehaviourId(e.target.value)}>
              {behaviours.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
              <option value={NEW}>{t("track.form.newBehaviour")}</option>
            </Select>
          </div>
        )}

        {!editing && behaviourId === NEW ? (
          <fieldset className="space-y-4 rounded-xl bg-paper p-4">
            <div>
              <Label htmlFor="newName">{t("track.form.name")}</Label>
              <Input id="newName" value={newName} maxLength={60} required placeholder={t("track.form.namePlaceholder")} onChange={(e) => setNewName(e.target.value)} aria-describedby="newName-hint" />
              <p id="newName-hint" className="mt-1.5 text-xs text-muted">{t("track.form.nameHint")}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="newArea">{t("track.form.area")}</Label>
                <Select id="newArea" value={newArea} onChange={(e) => setNewArea(e.target.value as (typeof AREAS)[number])}>
                  {AREAS.map((a) => (
                    <option key={a} value={a}>{t(`area.${a}` as MessageKey)}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="newDirection">{t("track.form.direction")}</Label>
                <Select id="newDirection" value={newDirection} onChange={(e) => setNewDirection(e.target.value as (typeof DIRECTIONS)[number])}>
                  {DIRECTIONS.map((d) => (
                    <option key={d} value={d}>{t(`dir.${d}` as MessageKey)}</option>
                  ))}
                </Select>
              </div>
            </div>
          </fieldset>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="date">{t("track.form.date")}</Label>
            <Input id="date" type="date" value={date} max={today} required onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="timeOfDay">{t("track.form.timeOfDay")}</Label>
            <Select id="timeOfDay" value={timeOfDay} onChange={(e) => setTimeOfDay(e.target.value)}>
              <option value="">{t("track.form.notSure")}</option>
              {TIMES.map((x) => (
                <option key={x} value={x}>{t(`time.${x}` as MessageKey)}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="count">{t("track.form.count")}</Label>
            <Input id="count" type="number" inputMode="numeric" min={1} max={50} value={count} onChange={(e) => setCount(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="intensity">{t("track.form.intensity")}</Label>
            <Select id="intensity" value={intensity} onChange={(e) => setIntensity(e.target.value)}>
              <option value="">{t("track.form.notSure")}</option>
              {INTENSITIES.map((x) => (
                <option key={x} value={x}>{t(`intensity.${x}` as MessageKey)}</option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <Label htmlFor="before">{t("track.form.before")}</Label>
          <Input id="before" value={before} maxLength={200} onChange={(e) => setBefore(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="after">{t("track.form.after")}</Label>
          <Input id="after" value={after} maxLength={200} onChange={(e) => setAfter(e.target.value)} />
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-teal-soft px-3">
          <input type="checkbox" checked={isNewSkill} onChange={(e) => setIsNewSkill(e.target.checked)} className="h-5 w-5 accent-teal" />
          <span className="text-sm font-bold text-teal-dark">⭐ {t("track.form.isNewSkill")}</span>
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-paper px-3">
          <input type="checkbox" checked={isLostSkill} onChange={(e) => setIsLostSkill(e.target.checked)} className="h-5 w-5 accent-teal" />
          <span className="text-sm font-semibold">{t("track.form.isLostSkill")}</span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => ref.current?.close()}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={busy || (!editing && behaviourId === NEW && !newName.trim())}>
            {busy ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
