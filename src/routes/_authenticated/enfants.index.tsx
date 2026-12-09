import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useState } from "react";

import { AccountBar } from "@/components/journal/AccountBar";
import { Fanions } from "@/components/journal/Fanions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { childrenQuery } from "@/lib/journal-data";

export const Route = createFileRoute("/_authenticated/enfants/")({
  head: () => ({
    meta: [
      { title: "Mes enfants — Mon Petit Journal" },
      { name: "description", content: "Les journaux auxquels vous avez accès." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Mes enfants — Mon Petit Journal" },
      { property: "og:description", content: "Les journaux auxquels vous avez accès." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(childrenQuery()),
  pendingComponent: () => <p className="p-8 text-center text-muted-foreground">Chargement…</p>,
  errorComponent: ({ reset }: ErrorComponentProps) => (
    <div className="p-8 text-center">
      <p>Impossible de charger vos journaux.</p>
      <Button className="mt-4" onClick={reset}>
        Réessayer
      </Button>
    </div>
  ),
  notFoundComponent: () => <p className="p-8 text-center">Page introuvable.</p>,
  component: ChildrenPage,
});

function ChildrenPage() {
  const { user } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { data: children } = useSuspenseQuery(childrenQuery());
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const add = useMutation({
    mutationFn: async (firstName: string) => {
      const { data, error: e } = await supabase
        .from("children")
        .insert({ first_name: firstName })
        .select("id")
        .single();
      if (e) throw e;
      return data.id;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: ["children"] });
      await navigate({ to: "/enfants/$childId", params: { childId: id } });
    },
    onError: () => setError("L'ajout n'a pas fonctionné. Réessayez."),
  });

  return (
    <div className="min-h-screen bg-background">
      <Fanions />
      <main className="mx-auto max-w-xl px-4 pt-4 pb-16">
        <header className="text-center">
          <h1 className="text-2xl font-extrabold text-titre">Mon Petit Journal</h1>
          <AccountBar email={user.email} />
        </header>

        <h2 className="mt-6 mb-2 px-1 text-sm font-bold tracking-wider text-muted-foreground uppercase">
          Mes enfants
        </h2>
        {children.length === 0 ? (
          <div className="rounded-2xl border border-bleu-line bg-bleu-soft p-4 text-bleu-ink">
            <p className="font-bold">Aucun journal n'est encore relié à votre adresse.</p>
            <p className="mt-1">
              Vous êtes parent ? Demandez à votre assistante maternelle de vous donner l'accès avec
              l'adresse <b className="break-all">{user.email}</b>. Le journal apparaîtra ici.
            </p>
          </div>
        ) : (
          <ul className="grid gap-2">
            {children.map((c) => {
              const equipe = c.child_members.some(
                (m) => m.email === user.email && m.role === "equipe",
              );
              return (
                <li key={c.id}>
                  <Link
                    to="/enfants/$childId"
                    params={{ childId: c.id }}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-4"
                  >
                    <span className="min-w-0 truncate text-xl font-bold">{c.first_name}</span>
                    <span
                      className={
                        equipe
                          ? "shrink-0 rounded-full bg-vert/40 px-3 py-1 text-sm"
                          : "shrink-0 rounded-full bg-rose/40 px-3 py-1 text-sm"
                      }
                    >
                      {equipe ? "Équipe" : "Parent"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-8 rounded-2xl border bg-card p-4 text-center">
          <p className="text-muted-foreground">Vous êtes assistante maternelle ?</p>
          <Button
            className="mt-2 h-12 rounded-full px-6 text-base font-bold"
            onClick={() => {
              setName("");
              setError("");
              setAdding(true);
            }}
          >
            Ajouter un enfant
          </Button>
        </div>
      </main>

      {adding && (
        <Dialog open onOpenChange={(o) => !o && setAdding(false)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-xl">Ajouter un enfant</DialogTitle>
              <DialogDescription>
                Vous pourrez ensuite inviter ses parents avec leur adresse e-mail.
              </DialogDescription>
            </DialogHeader>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const n = name.trim();
                if (!n) {
                  setError("Merci d'indiquer le prénom.");
                  return;
                }
                setError("");
                add.mutate(n);
              }}
            >
              <label htmlFor="prenom-enfant" className="block text-sm text-muted-foreground">
                Prénom de l'enfant
              </label>
              <Input
                id="prenom-enfant"
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                className="h-11 text-base"
              />
              <p role="alert" className="min-h-5 text-sm text-alerte">
                {error}
              </p>
              <Button type="submit" className="h-12 w-full text-base font-bold" disabled={add.isPending}>
                Créer le journal
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
