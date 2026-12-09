import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Fanions } from "@/components/journal/Fanions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nouveau mot de passe — Mon Petit Journal" },
      { name: "description", content: "Choisissez un nouveau mot de passe pour votre compte." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Nouveau mot de passe — Mon Petit Journal" },
      { property: "og:description", content: "Choisissez un nouveau mot de passe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"attente" | "ok" | "invalide">("attente");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // The e-mail link opens this page with a recovery session; without one the link is not valid.
  useEffect(() => {
    const recovery = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => {
      setReady(data.session ? "ok" : recovery ? "attente" : "invalide");
    });
    if (!recovery) return;
    const timer = window.setInterval(() => {
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session) {
          setReady("ok");
          window.clearInterval(timer);
        }
      });
    }, 500);
    const stop = window.setTimeout(() => {
      window.clearInterval(timer);
      setReady((r) => (r === "attente" ? "invalide" : r));
    }, 8000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, []);

  async function submit() {
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    setBusy(true);
    const { error: e } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (e) {
      setError("Le changement n'a pas fonctionné. Demandez un nouveau lien et réessayez.");
      return;
    }
    await navigate({ to: "/enfants", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <Fanions />
      <main className="mx-auto max-w-md px-4 pt-8 pb-16">
        <div className="mt-6 rounded-3xl border bg-card p-5">
          <h1 className="text-xl font-bold">Nouveau mot de passe</h1>
          {ready === "attente" && <p className="mt-3 text-muted-foreground">Vérification du lien…</p>}
          {ready === "invalide" && (
            <p className="mt-3">
              Ce lien n'est plus valide.{" "}
              <Link to="/auth" className="underline">
                Demander un nouveau lien
              </Link>
            </p>
          )}
          {ready === "ok" && (
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <label htmlFor="new-password" className="block text-sm text-muted-foreground">
                Nouveau mot de passe
              </label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 text-base"
              />
              <p role="alert" className="min-h-5 text-sm text-alerte">
                {error}
              </p>
              <Button type="submit" className="h-12 w-full rounded-full text-base font-bold" disabled={busy}>
                Enregistrer
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
