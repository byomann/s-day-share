import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  notFound,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { AccessDialog } from "@/components/journal/AccessDialog";
import { AccountBar } from "@/components/journal/AccountBar";
import { EntryForm, type EntryFormInit } from "@/components/journal/EntryForm";
import { Fanions } from "@/components/journal/Fanions";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  TEAM_BUTTONS,
  TYPES,
  de,
  duree,
  fmtTemp,
  isDay,
  isEntryType,
  minutes,
  nowHM,
  parseTemp,
  prettyDay,
  shiftDay,
  summarize,
  today,
  type Entry,
  type EntryType,
  type EntryValues,
} from "@/lib/journal";
import { childQuery, entriesQuery } from "@/lib/journal-data";
import { cn } from "@/lib/utils";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_authenticated/enfants/$childId")({
  validateSearch: (s: Record<string, unknown>): { jour?: string } => {
    const j = s["jour"];
    return isDay(j) ? { jour: j } : {};
  },
  loaderDeps: ({ search }) => ({ jour: search.jour }),
  loader: async ({ context, params, deps }) => {
    if (!UUID.test(params.childId)) throw notFound();
    await Promise.all([
      context.queryClient.ensureQueryData(childQuery(params.childId)),
      context.queryClient.ensureQueryData(entriesQuery(params.childId, deps.jour ?? today())),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Journal du jour — Mon Petit Journal" },
      { name: "description", content: "La journée de l'enfant, notée par l'assistante maternelle." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Journal du jour — Mon Petit Journal" },
      { property: "og:description", content: "La journée de l'enfant." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  pendingComponent: () => <p className="p-8 text-center text-muted-foreground">Chargement…</p>,
  errorComponent: JournalError,
  notFoundComponent: () => (
    <div className="p-8 text-center">
      <p className="text-lg font-bold">Ce journal n'existe pas ou ne vous est pas ouvert.</p>
      <Link to="/enfants" className="mt-4 inline-block underline">
        Retour à mes enfants
      </Link>
    </div>
  ),
  component: JournalPage,
});

function JournalError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="p-8 text-center">
      <p>Impossible de charger le journal.</p>
      <Button
        className="mt-4"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Réessayer
      </Button>
    </div>
  );
}

function Bandeau({ ton, children }: { ton: "rouge" | "jaune" | "bleu"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "my-2 rounded-2xl border px-3 py-2.5",
        ton === "rouge" && "border-alerte-line bg-alerte-soft text-alerte-ink",
        ton === "jaune" && "border-jaune-line bg-jaune-soft text-jaune-ink",
        ton === "bleu" && "border-bleu-line bg-bleu-soft text-bleu-ink",
      )}
    >
      {children}
    </div>
  );
}

function Tuile({ ico, v, l, chaud }: { ico: string; v: string; l: string; chaud?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-2xl border bg-card px-2 py-2.5 text-center",
        chaud && "border-alerte-line bg-alerte-soft",
      )}
    >
      <div className="text-xl" aria-hidden="true">
        {ico}
      </div>
      <div className={cn("mt-0.5 font-bold", chaud && "text-alerte")}>{v}</div>
      <div className="text-xs text-muted-foreground">{l}</div>
    </div>
  );
}

function JournalPage() {
  const { childId } = Route.useParams();
  const { jour } = Route.useSearch();
  const { user } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();

  const day = jour ?? today();
  const isToday = day === today();
  const { data: child } = useSuspenseQuery(childQuery(childId));
  const {
    data: entries,
    dataUpdatedAt,
    refetch,
    isFetching,
  } = useSuspenseQuery({
    ...entriesQuery(childId, day),
    refetchInterval: isToday ? 30_000 : false,
  });

  const equipe = child.child_members.some((m) => m.email === user.email && m.role === "equipe");
  const [form, setForm] = useState<{ type: EntryType; init?: EntryFormInit } | null>(null);
  const [acces, setAcces] = useState(false);

  const refreshEntries = () => queryClient.invalidateQueries({ queryKey: ["entries", childId, day] });

  const save = useMutation({
    mutationFn: async (input: { type: EntryType; values: EntryValues; remplace?: string }) => {
      const res = input.remplace
        ? await supabase.from("entries").update(input.values).eq("id", input.remplace)
        : await supabase
            .from("entries")
            .insert({ child_id: childId, day, type: input.type, ...input.values });
      if (res.error) throw res.error;
    },
    onSuccess: refreshEntries,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("entries").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refreshEntries,
    onError: () => toast.error("La suppression n'a pas fonctionné."),
  });

  const goTo = (d: string) => navigate({ to: ".", search: d === today() ? {} : { jour: d } });

  /** One arrival, one departure and one running nap per day: the button edits the existing one. */
  function ouvrir(type: EntryType) {
    if (type === "arrivee" || type === "depart") {
      const ex = entries.filter((e) => e.type === type);
      const e = type === "arrivee" ? ex[0] : ex.at(-1);
      if (e) return setForm({ type, init: { heure: e.heure, remplace: e.id } });
    }
    if (type === "sieste") {
      const enCours = entries.find((e) => e.type === "sieste" && !e.valeur);
      if (enCours) {
        return setForm({
          type,
          init: { heure: enCours.heure, valeur: nowHM(), remplace: enCours.id },
        });
      }
    }
    setForm({ type });
  }

  const s = summarize(entries);
  const fil = entries.filter((e) => e.type !== "mot");
  const humeurIco = s.humeur?.split(" ")[0] ?? "—";
  const humeurTxt = s.humeur?.split(" ").slice(1).join(" ") ?? "";
  const maj = new Date(dataUpdatedAt).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="min-h-screen bg-background">
      <Fanions />
      <header className="px-4 pt-1 pb-2.5 text-center">
        <h1 className="mt-1.5 text-2xl font-extrabold text-titre">La journée {de(child.first_name)}</h1>
        <AccountBar email={user.email}>
          {" · "}
          <Link to="/enfants" className="underline">
            mes enfants
          </Link>
        </AccountBar>
      </header>

      <div className="mx-auto flex max-w-xl items-center justify-between gap-2 px-3 pb-2">
        <button
          type="button"
          aria-label="Jour précédent"
          onClick={() => void goTo(shiftDay(day, -1))}
          className="h-10 w-11 shrink-0 rounded-xl border bg-card text-lg"
        >
          ‹
        </button>
        <div className="min-w-0 flex-1 text-center font-semibold">
          {prettyDay(day)}
          <small className="block h-4 text-xs font-normal text-muted-foreground">
            {isToday ? "Aujourd'hui" : ""}
          </small>
        </div>
        <button
          type="button"
          aria-label="Jour suivant"
          onClick={() => void goTo(shiftDay(day, 1))}
          className={cn("h-10 w-11 shrink-0 rounded-xl border bg-card text-lg", isToday && "invisible")}
        >
          ›
        </button>
      </div>

      <main className={cn("mx-auto max-w-xl px-3", equipe ? "pb-72" : "pb-32")}>
        {equipe && (
          <button
            type="button"
            onClick={() => setAcces(true)}
            className="mb-1 w-full rounded-2xl border bg-card px-3 py-2.5 text-left"
          >
            🔒 <b>Accès au journal</b>{" "}
            <span className="text-muted-foreground">
              — {child.child_members.filter((m) => m.role === "parent").length} parent(s) invité(s)
            </span>
          </button>
        )}

        {s.tmax != null && s.tmax >= 38 && (
          <Bandeau ton="rouge">
            🌡️ <b>Fièvre : {fmtTemp(s.tmax)} °C</b> ce jour.
          </Bandeau>
        )}
        {s.importants.map((e) => (
          <Bandeau key={e.id} ton="rouge">
            ⚠️ <b>{e.heure}</b> — {e.valeur}
          </Bandeau>
        ))}
        {s.ramener.length > 0 && (
          <Bandeau ton="jaune">
            🎒 <b>À ramener :</b> {s.ramener.join(", ")}
          </Bandeau>
        )}
        {s.mots.map((e) => (
          <Bandeau key={e.id} ton="bleu">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <span className="min-w-0 whitespace-pre-wrap">
                💌 <b>Mot des parents</b> ({e.heure}) : {e.valeur}
              </span>
              {(equipe || e.author_id === user.id) && (
                <DeleteButton onConfirm={() => remove.mutate(e.id)} />
              )}
            </div>
          </Bandeau>
        ))}
        {s.enSieste && (
          <Bandeau ton="bleu">😴 {child.first_name} fait la sieste en ce moment.</Bandeau>
        )}

        <div className="mt-1.5 mb-3 grid grid-cols-3 gap-2">
          <Tuile ico="🚪" v={s.arrivee ?? "—"} l="Arrivée" />
          <Tuile ico="👋" v={s.depart ?? "—"} l="Départ" />
          <Tuile
            ico="🍼"
            v={s.ml ? `${s.ml} ml` : String(s.nbRepas)}
            l={s.ml ? `${s.nbRepas} repas` : "Repas"}
          />
          <Tuile
            ico="😴"
            v={s.sommeilMin ? duree(s.sommeilMin) : s.enSieste ? "en cours" : "—"}
            l="Sommeil"
          />
          <Tuile ico="🧷" v={String(s.nbChanges)} l="Changes" />
          {s.tmax != null ? (
            <Tuile ico="🌡️" v={`${fmtTemp(s.tmax)} °C`} l="Température max" chaud={s.tmax >= 38} />
          ) : (
            <Tuile ico={humeurIco} v={humeurTxt} l="Humeur" />
          )}
        </div>

        <h2 className="mx-1 mt-4 mb-2 text-sm font-bold tracking-wider text-muted-foreground uppercase">
          Fil de la journée
        </h2>
        {fil.length === 0 ? (
          <p className="px-2 py-6 text-center text-muted-foreground">
            Rien de noté pour ce jour{isToday ? " pour le moment" : ""}.
          </p>
        ) : (
          <ul className="space-y-2">
            {fil.map((e) => (
              <Ligne
                key={e.id}
                e={e}
                equipe={equipe}
                onDelete={() => remove.mutate(e.id)}
                onSieste={() =>
                  setForm({
                    type: "sieste",
                    init: { heure: e.heure, valeur: e.valeur || nowHM(), remplace: e.id },
                  })
                }
              />
            ))}
          </ul>
        )}
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Mis à jour à {maj}
          {isToday ? " · actualisation automatique toutes les 30 s" : ""}
        </p>
      </main>

      <nav
        aria-label="Noter"
        className="fixed inset-x-0 bottom-0 border-t bg-background/95 p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto grid max-w-xl grid-cols-4 gap-1.5">
          {equipe ? (
            <>
              {TEAM_BUTTONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => ouvrir(t)}
                  className="rounded-xl border bg-card px-0.5 py-1.5 text-xs"
                >
                  <span className="block text-xl" aria-hidden="true">
                    {TYPES[t].ico}
                  </span>
                  {TYPES[t].court}
                </button>
              ))}
              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                className="rounded-xl border bg-card px-0.5 py-1.5 text-xs disabled:opacity-60"
              >
                <span className="block text-xl" aria-hidden="true">
                  🔄
                </span>
                Actualiser
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => ouvrir("mot")}
              className="col-span-4 rounded-xl bg-rose-fort p-3 text-base font-bold text-primary-foreground"
            >
              💌 Envoyer un mot à l'assistante maternelle
            </button>
          )}
        </div>
      </nav>

      {form && (
        <EntryForm
          key={`${form.type}-${form.init?.remplace ?? "new"}`}
          type={form.type}
          {...(form.init ? { init: form.init } : {})}
          onClose={() => setForm(null)}
          onSave={async (values, remplace) => {
            await save.mutateAsync({
              type: form.type,
              values,
              ...(remplace ? { remplace } : {}),
            });
          }}
        />
      )}
      {acces && (
        <AccessDialog
          childId={childId}
          childName={child.first_name}
          members={child.child_members}
          myEmail={user.email}
          onClose={() => setAcces(false)}
          onDeleted={() => void navigate({ to: "/enfants", replace: true })}
        />
      )}
    </div>
  );
}

function DeleteButton({ onConfirm }: { onConfirm: () => void }) {
  return (
    <button
      type="button"
      aria-label="Supprimer"
      className="shrink-0 self-start px-1 text-lg text-muted-foreground"
      onClick={() => {
        if (window.confirm("Supprimer cette ligne ?")) onConfirm();
      }}
    >
      ✕
    </button>
  );
}

function Ligne({
  e,
  equipe,
  onDelete,
  onSieste,
}: {
  e: Entry;
  equipe: boolean;
  onDelete: () => void;
  onSieste: () => void;
}) {
  const meta = isEntryType(e.type) ? TYPES[e.type] : { ico: "•", color: "border" };
  const detail =
    e.detail && e.detail !== "important" ? (
      <span className="text-sm text-muted-foreground"> — {e.detail}</span>
    ) : null;

  let corps: React.ReactNode;
  switch (e.type) {
    case "arrivee":
      corps = <b>Arrivée</b>;
      break;
    case "depart":
      corps = <b>Départ</b>;
      break;
    case "sieste": {
      const a = minutes(e.heure);
      const b = minutes(e.valeur);
      corps = (
        <>
          {e.valeur ? (
            <>
              <b>Sieste</b> {e.heure} → {e.valeur}{" "}
              <span className="text-sm text-muted-foreground">
                ({duree(a != null && b != null ? b - a : null)})
              </span>
            </>
          ) : (
            <>
              <b>Sieste en cours</b> depuis {e.heure}
            </>
          )}
          {equipe && (
            <>
              <br />
              <button
                type="button"
                onClick={onSieste}
                className="mt-1 rounded-lg border border-bleu bg-bleu-soft px-2 py-1 text-sm text-bleu-ink"
              >
                {e.valeur ? "Modifier les heures" : "Noter le réveil"}
              </button>
            </>
          )}
        </>
      );
      break;
    }
    case "temperature": {
      const t = parseTemp(e.valeur);
      corps = (
        <>
          <b className={cn(t != null && t >= 38 && "text-alerte")}>{fmtTemp(e.valeur)} °C</b>
          {detail}
        </>
      );
      break;
    }
    case "observation":
      corps = (
        <span className="whitespace-pre-wrap">
          {e.detail === "important" ? "⚠️ " : ""}
          {e.valeur}
        </span>
      );
      break;
    case "ramener":
      corps = (
        <>
          <b>À ramener :</b> {e.valeur}
        </>
      );
      break;
    case "change":
    case "repas":
    case "humeur":
    case "soin":
      corps = (
        <>
          <b>{e.valeur}</b>
          {detail}
        </>
      );
      break;
    default:
      corps = (
        <span className="whitespace-pre-wrap">
          {e.valeur}
          {detail}
        </span>
      );
  }

  return (
    <li
      className="flex items-start gap-2.5 rounded-xl border border-l-[5px] bg-card p-2.5"
      style={{ borderLeftColor: `var(--${meta.color})` }}
    >
      <div className="min-w-12 font-bold tabular-nums">{e.heure}</div>
      <div className="min-w-0 flex-1 leading-snug">
        {e.type === "humeur" ? "" : `${meta.ico} `}
        {corps}
      </div>
      {equipe && <DeleteButton onConfirm={onDelete} />}
    </li>
  );
}
