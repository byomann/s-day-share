import { useState } from "react";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  FIELDS,
  TYPES,
  buildEntryValues,
  nowHM,
  type EntryType,
  type EntryValues,
  type Field,
  type FieldState,
} from "@/lib/journal";
import { cn } from "@/lib/utils";

export interface EntryFormInit {
  heure?: string;
  valeur?: string;
  /** Id of the note this form changes instead of adding a new one. */
  remplace?: string;
}

interface Props {
  type: EntryType;
  init?: EntryFormInit;
  onClose: () => void;
  onSave: (values: EntryValues, remplace: string | undefined) => Promise<void>;
}

function initialText(f: Field, init: EntryFormInit | undefined): string {
  if (f.t !== "time") return "";
  const given = f.k === "heure" ? init?.heure : f.k === "valeur" ? init?.valeur : undefined;
  if (given != null) return given;
  return f.vide ? "" : nowHM();
}

export function EntryForm({ type, init, onClose, onSave }: Props) {
  const fields = FIELDS[type];
  const meta = TYPES[type];
  const [state, setState] = useState<FieldState[]>(() =>
    fields.map((f) => ({
      text: initialText(f, init),
      selected: [],
      qtys: {},
      libre: "",
      checked: false,
    })),
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const upd = (i: number, patch: Partial<FieldState>) =>
    setState((prev) => prev.map((s, k) => (k === i ? { ...s, ...patch } : s)));

  async function submit() {
    const res = buildEntryValues(type, state);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave(res.values, init?.remplace);
      onClose();
    } catch {
      setError("L'enregistrement n'a pas fonctionné. Vérifiez la connexion et réessayez.");
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {meta.ico} {init?.remplace ? `Modifier : ${meta.lbl.toLowerCase()}` : meta.lbl}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Formulaire pour noter : {meta.lbl}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {fields.map((f, i) => {
            const s = state[i];
            if (!s) return null;
            const id = `champ-${type}-${i}`;
            if (f.t === "check") {
              return (
                <label key={i} className="flex items-center gap-2 text-base">
                  <input
                    type="checkbox"
                    className="size-5 accent-primary"
                    checked={s.checked}
                    onChange={(e) => upd(i, { checked: e.target.checked })}
                  />
                  {f.l}
                </label>
              );
            }
            if (f.t === "chips" || f.t === "multi") {
              const multi = f.t === "multi";
              const opts = f.opts ?? [];
              const toggle = (o: string) => {
                const on = s.selected.includes(o);
                upd(i, {
                  selected: on
                    ? s.selected.filter((x) => x !== o)
                    : multi
                      ? [...s.selected, o]
                      : [o],
                });
              };
              return (
                <fieldset key={i} className="space-y-2">
                  <legend className="mb-1 text-sm text-muted-foreground">{f.l}</legend>
                  <div className="flex flex-wrap gap-2">
                    {opts.map((o) => {
                      const on = s.selected.includes(o);
                      return (
                        <button
                          key={o}
                          type="button"
                          role={multi ? "checkbox" : "radio"}
                          aria-checked={on}
                          onClick={() => toggle(o)}
                          className={cn(
                            "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-2 text-base transition-colors",
                            on
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-card text-foreground hover:bg-accent",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "flex size-5 shrink-0 items-center justify-center border",
                              multi ? "rounded-md" : "rounded-full",
                              on ? "border-primary-foreground" : "border-input",
                            )}
                          >
                            {on && <Check className="size-3.5" />}
                          </span>
                          {o}
                        </button>
                      );
                    })}
                  </div>
                  {f.qte &&
                    opts
                      .filter((o) => s.selected.includes(o))
                      .map((o) => (
                        <div key={o} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-center gap-2">
                          <label htmlFor={`${id}-q-${o}`} className="min-w-0 truncate text-sm">
                            {o}
                          </label>
                          <Input
                            id={`${id}-q-${o}`}
                            value={s.qtys[o] ?? ""}
                            onChange={(e) => upd(i, { qtys: { ...s.qtys, [o]: e.target.value } })}
                            placeholder="quantité (ex : 180 ml)"
                            maxLength={40}
                            className="h-11 text-base"
                          />
                        </div>
                      ))}
                  {f.libre && (
                    <Input
                      aria-label="Autre"
                      value={s.libre}
                      onChange={(e) => upd(i, { libre: e.target.value })}
                      placeholder="Autre… (ex : fromage, 2 cuillères)"
                      maxLength={200}
                      className="h-11 text-base"
                    />
                  )}
                </fieldset>
              );
            }
            return (
              <div key={i} className="space-y-1">
                <label htmlFor={id} className="block text-sm text-muted-foreground">
                  {f.l}
                </label>
                {f.t === "textarea" ? (
                  <Textarea
                    id={id}
                    value={s.text}
                    onChange={(e) => upd(i, { text: e.target.value })}
                    placeholder={f.ph}
                    maxLength={1500}
                    className="min-h-24 text-base"
                  />
                ) : (
                  <Input
                    id={id}
                    type={f.t === "time" ? "time" : f.t === "number" ? "number" : "text"}
                    {...(f.t === "number"
                      ? { inputMode: "decimal" as const, step: "0.1", min: 34, max: 43 }
                      : {})}
                    value={s.text}
                    onChange={(e) => upd(i, { text: e.target.value })}
                    placeholder={f.ph}
                    maxLength={300}
                    className="h-11 text-base"
                  />
                )}
              </div>
            );
          })}
          <p role="alert" className="min-h-5 text-sm text-alerte">
            {error}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" className="h-12 text-base" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" className="h-12 text-base font-bold" disabled={saving}>
              {saving ? "Envoi…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
