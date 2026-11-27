"use client";

// Generic table + form editor for one admin resource. English only (internal tool, see DECISIONS.md).
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Input, Label, Select } from "@/components/ui";

export type FieldType = "text" | "textarea" | "number" | "checkbox" | "select" | "list" | "date" | "time";

export interface Field {
  name: string;
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
  optional?: boolean;
  hint?: string;
}

export interface ResourceConfig {
  title: string;
  endpoint: string;
  listKey: string;
  fields: Field[];
  columns: { label: string; render: (item: Item) => React.ReactNode }[];
  defaults: Record<string, unknown>;
}

export type Item = Record<string, unknown> & { id: string };
type Values = Record<string, string | boolean>;

function toValues(fields: Field[], src: Record<string, unknown>): Values {
  const v: Values = {};
  for (const f of fields) {
    const raw = src[f.name];
    if (f.type === "checkbox") v[f.name] = Boolean(raw);
    else if (f.type === "list") v[f.name] = Array.isArray(raw) ? raw.join(", ") : "";
    else if (f.type === "date") v[f.name] = typeof raw === "string" ? raw.slice(0, 10) : "";
    else v[f.name] = raw === null || raw === undefined ? "" : String(raw);
  }
  return v;
}

function toPayload(fields: Field[], v: Values): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const raw = v[f.name];
    if (f.type === "checkbox") out[f.name] = Boolean(raw);
    else if (f.type === "number") out[f.name] = raw === "" ? (f.optional ? null : NaN) : Number(raw);
    else if (f.type === "list") out[f.name] = String(raw).split(",").map((s) => s.trim()).filter(Boolean);
    else out[f.name] = raw === "" && f.optional ? null : String(raw);
  }
  return out;
}

export function ResourceEditor({ config }: { config: ResourceConfig }) {
  const [items, setItems] = useState<Item[]>([]);
  const [editing, setEditing] = useState<{ id: string | null; values: Values } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(config.endpoint);
    if (res.ok) setItems(((await res.json()) as Record<string, Item[]>)[config.listKey] ?? []);
  }, [config.endpoint, config.listKey]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setError(null);
    const data = toPayload(config.fields, editing.values);
    const res = await fetch(config.endpoint, {
      method: editing.id ? "PUT" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(editing.id ? { id: editing.id, data } : data),
    });
    setBusy(false);
    if (res.ok) {
      setEditing(null);
      await load();
      return;
    }
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string; details?: { path: string; message: string }[] } };
    const details = body.error?.details?.map((d) => `${d.path.replace(/^data\./, "")}: ${d.message}`).join(" · ");
    setError(details || body.error?.message || "Could not save");
  }

  async function remove(item: Item) {
    if (!window.confirm("Delete this row? This cannot be undone.")) return;
    const res = await fetch(`${config.endpoint}?id=${item.id}`, { method: "DELETE" });
    if (res.ok) await load();
    else setError("Could not delete");
  }

  const set = (name: string, value: string | boolean) =>
    setEditing((e) => (e ? { ...e, values: { ...e.values, [name]: value } } : e));

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold">
          {config.title} <span className="text-base font-semibold text-muted">({items.length})</span>
        </h2>
        <Button onClick={() => setEditing({ id: null, values: toValues(config.fields, config.defaults) })}>+ Add</Button>
      </div>

      {error ? <div className="mb-3"><Alert>{error}</Alert></div> : null}

      {editing ? (
        <form onSubmit={save} className="mb-5 rounded-2xl border border-teal/40 bg-card p-5">
          <h3 className="mb-4 font-extrabold">{editing.id ? "Edit" : "Add"}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {config.fields.map((f) => {
              const id = `f-${f.name}`;
              const v = editing.values[f.name];
              if (f.type === "checkbox") {
                return (
                  <label key={f.name} className="flex min-h-11 items-center gap-3 rounded-xl bg-paper px-3">
                    <input type="checkbox" checked={Boolean(v)} onChange={(e) => set(f.name, e.target.checked)} className="h-5 w-5 accent-teal" />
                    <span className="font-bold">{f.label}</span>
                  </label>
                );
              }
              return (
                <div key={f.name} className={f.type === "textarea" ? "md:col-span-2" : ""}>
                  <Label htmlFor={id}>
                    {f.label}
                    {f.optional ? <span className="font-normal text-muted"> (optional)</span> : null}
                  </Label>
                  {f.type === "select" ? (
                    <Select id={id} value={String(v)} onChange={(e) => set(f.name, e.target.value)}>
                      {f.options?.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </Select>
                  ) : f.type === "textarea" ? (
                    <textarea
                      id={id}
                      value={String(v)}
                      onChange={(e) => set(f.name, e.target.value)}
                      rows={3}
                      className="block w-full rounded-xl border border-line bg-white px-3.5 py-2.5 focus:border-teal focus:outline-none"
                    />
                  ) : (
                    <Input
                      id={id}
                      type={f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "time" ? "time" : "text"}
                      step={f.type === "number" ? "any" : undefined}
                      value={String(v)}
                      onChange={(e) => set(f.name, e.target.value)}
                    />
                  )}
                  {f.hint ? <p className="mt-1 text-xs text-muted">{f.hint}</p> : null}
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex gap-2">
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
            <Button type="button" variant="secondary" onClick={() => { setEditing(null); setError(null); }}>Cancel</Button>
          </div>
        </form>
      ) : null}

      <div className="relative overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              {config.columns.map((c) => (
                <th key={c.label} scope="col" className="px-4 py-3 font-bold">{c.label}</th>
              ))}
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-line/70 align-top last:border-0">
                {config.columns.map((c) => (
                  <td key={c.label} className="px-4 py-3">{c.render(item)}</td>
                ))}
                <td className="px-2 py-1.5 text-right whitespace-nowrap">
                  <Button variant="ghost" className="px-3" onClick={() => setEditing({ id: item.id, values: toValues(config.fields, item) })}>Edit</Button>
                  <Button variant="ghost" className="px-3 text-warm-ink hover:bg-warm" onClick={() => remove(item)}>Delete</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
