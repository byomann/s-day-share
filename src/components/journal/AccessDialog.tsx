import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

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
import { de } from "@/lib/journal";
import { cn } from "@/lib/utils";

interface Member {
  id: string;
  email: string;
  role: string;
}
interface Props {
  childId: string;
  childName: string;
  members: Member[];
  myEmail: string;
  onClose: () => void;
  onDeleted: () => void;
}

const emailSchema = z.string().trim().toLowerCase().email().max(255);

/** Who may open this child's journal: the team manages the list of e-mail addresses. */
export function AccessDialog({ childId, childName, members, myEmail, onClose, onDeleted }: Props) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"parent" | "equipe">("parent");
  const [error, setError] = useState("");

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["child", childId] }),
      queryClient.invalidateQueries({ queryKey: ["children"] }),
    ]);

  const add = useMutation({
    mutationFn: async (input: { email: string; role: string }) => {
      const { error: e } = await supabase
        .from("child_members")
        .insert({ child_id: childId, email: input.email, role: input.role });
      if (e) throw e;
    },
    onSuccess: async () => {
      setEmail("");
      await refresh();
      toast.success("Accès ajouté");
    },
    onError: () => setError("Impossible d'ajouter cette adresse. Est-elle déjà dans la liste ?"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error: e } = await supabase.from("child_members").delete().eq("id", id);
      if (e) throw e;
    },
    onSuccess: refresh,
    onError: () => toast.error("La suppression n'a pas fonctionné."),
  });

  const removeChild = useMutation({
    mutationFn: async () => {
      const { error: e } = await supabase.from("children").delete().eq("id", childId);
      if (e) throw e;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["children"] });
      onDeleted();
    },
    onError: () => toast.error("La suppression n'a pas fonctionné."),
  });

  function submit() {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError("Cette adresse e-mail n'est pas valide.");
      return;
    }
    setError("");
    add.mutate({ email: parsed.data, role });
  }

  const groupes = [
    { role: "parent", titre: "Parents" },
    { role: "equipe", titre: "Équipe (assistantes maternelles)" },
  ];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">🔒 Qui voit le journal {de(childName)} ?</DialogTitle>
          <DialogDescription>
            Seules les adresses ci-dessous peuvent ouvrir ce journal. Chaque personne doit créer son
            compte avec exactement la même adresse.
          </DialogDescription>
        </DialogHeader>

        {groupes.map((g) => {
          const liste = members.filter((m) => m.role === g.role);
          return (
            <section key={g.role}>
              <h3 className="mb-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                {g.titre}
              </h3>
              {liste.length === 0 ? (
                <p className="text-sm text-muted-foreground">Personne pour le moment.</p>
              ) : (
                <ul className="space-y-1.5">
                  {liste.map((m) => (
                    <li
                      key={m.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border bg-card px-3 py-2"
                    >
                      <span className="min-w-0 truncate">
                        {m.email}
                        {m.email === myEmail && (
                          <span className="text-muted-foreground"> (vous)</span>
                        )}
                      </span>
                      {m.email !== myEmail && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="shrink-0 text-alerte"
                          aria-label={`Retirer ${m.email}`}
                          disabled={remove.isPending}
                          onClick={() => {
                            if (window.confirm(`Retirer l'accès de ${m.email} ?`)) remove.mutate(m.id);
                          }}
                        >
                          Retirer
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}

        <form
          className="space-y-3 rounded-2xl border bg-secondary/50 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor="acces-email" className="block text-sm font-semibold">
            Donner l'accès à une adresse e-mail
          </label>
          <Input
            id="acces-email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="parent@exemple.fr"
            className="h-11 bg-card text-base"
          />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Rôle">
            {(
              [
                ["parent", "Parent"],
                ["equipe", "Équipe"],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={role === v}
                onClick={() => setRole(v)}
                className={cn(
                  "min-h-10 rounded-full border px-4 text-sm",
                  role === v
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-card",
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Un parent lit le journal et peut envoyer un mot. L'équipe note la journée et gère les
            accès.
          </p>
          <p role="alert" className="min-h-4 text-sm text-alerte">
            {error}
          </p>
          <Button type="submit" className="h-11 w-full text-base" disabled={add.isPending}>
            Ajouter
          </Button>
        </form>

        <Button
          variant="ghost"
          className="text-alerte"
          disabled={removeChild.isPending}
          onClick={() => {
            if (
              window.confirm(
                `Supprimer définitivement le journal ${de(childName)} et toutes ses notes ?`,
              )
            )
              removeChild.mutate();
          }}
        >
          Supprimer ce journal
        </Button>
      </DialogContent>
    </Dialog>
  );
}
