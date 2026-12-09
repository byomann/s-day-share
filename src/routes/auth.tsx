import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Fanions } from "@/components/journal/Fanions";
import { GoogleButton } from "@/components/journal/GoogleButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

type Mode = "connexion" | "inscription" | "oubli";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "inscription" } =>
    s["mode"] === "inscription" ? { mode: "inscription" } : {},
  head: () => ({
    meta: [
      { title: "Connexion — Mon Petit Journal" },
      {
        name: "description",
        content: "Connectez-vous pour lire ou remplir le journal de la journée de votre enfant.",
      },
      { property: "og:title", content: "Connexion — Mon Petit Journal" },
      {
        property: "og:description",
        content: "Connectez-vous pour lire ou remplir le journal de la journée de votre enfant.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const TITRES: Record<Mode, string> = {
  connexion: "Se connecter",
  inscription: "Créer un compte",
  oubli: "Mot de passe oublié",
};

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>(search.mode ?? "connexion");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const entrer = () => navigate({ to: "/enfants", replace: true });

  // Someone already signed in (or coming back from Google) goes straight to the journal.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/enfants", replace: true });
    });
  }, [navigate]);

  function changer(m: Mode) {
    setMode(m);
    setError("");
    setInfo("");
  }

  async function submit() {
    setError("");
    setInfo("");
    const mail = email.trim().toLowerCase();
    if (!mail) return;
    setBusy(true);
    try {
      if (mode === "connexion") {
        const { error: e } = await supabase.auth.signInWithPassword({ email: mail, password });
        if (e) {
          setError(
            e.message.toLowerCase().includes("confirm")
              ? "Votre adresse n'est pas encore confirmée : cliquez sur le lien reçu par e-mail."
              : "Adresse e-mail ou mot de passe incorrect.",
          );
          return;
        }
        await entrer();
      } else if (mode === "inscription") {
        if (password.length < 8) {
          setError("Le mot de passe doit contenir au moins 8 caractères.");
          return;
        }
        const { data, error: e } = await supabase.auth.signUp({
          email: mail,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (e) {
          setError("La création du compte n'a pas fonctionné. Vérifiez l'adresse et le mot de passe.");
          return;
        }
        if (data.session) await entrer();
        else
          setInfo(
            "Presque fini ! Ouvrez l'e-mail que nous venons de vous envoyer et cliquez sur le lien pour confirmer votre adresse.",
          );
      } else {
        const { error: e } = await supabase.auth.resetPasswordForEmail(mail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (e) {
          setError("L'envoi n'a pas fonctionné. Réessayez dans un instant.");
          return;
        }
        setInfo("Si un compte existe avec cette adresse, un e-mail vient de vous être envoyé.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <Fanions />
      <main className="mx-auto max-w-md px-4 pt-8 pb-16">
        <p className="text-center">
          <Link to="/" className="text-2xl font-extrabold text-titre">
            Mon Petit Journal
          </Link>
        </p>
        <div className="mt-6 rounded-3xl border bg-card p-5">
          <h1 className="text-xl font-bold">{TITRES[mode]}</h1>
          {mode === "inscription" && (
            <p className="mt-1 text-sm text-muted-foreground">
              Parents : utilisez l'adresse e-mail que vous avez donnée à votre assistante
              maternelle.
            </p>
          )}

          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="space-y-1">
              <label htmlFor="email" className="block text-sm text-muted-foreground">
                Adresse e-mail
              </label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                maxLength={255}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 text-base"
              />
            </div>
            {mode !== "oubli" && (
              <div className="space-y-1">
                <label htmlFor="password" className="block text-sm text-muted-foreground">
                  Mot de passe
                </label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "connexion" ? "current-password" : "new-password"}
                  required
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 text-base"
                />
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-alerte">
                {error}
              </p>
            )}
            {info && (
              <p
                role="status"
                className="rounded-xl border border-bleu-line bg-bleu-soft p-3 text-sm text-bleu-ink"
              >
                {info}
              </p>
            )}
            <Button type="submit" className="h-12 w-full rounded-full text-base font-bold" disabled={busy}>
              {mode === "connexion"
                ? "Entrer"
                : mode === "inscription"
                  ? "Créer mon compte"
                  : "Recevoir le lien"}
            </Button>
          </form>

          {mode !== "oubli" && (
            <>
              <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                ou
                <span className="h-px flex-1 bg-border" />
              </div>
              <GoogleButton onSignedIn={() => void entrer()} />
            </>
          )}

          <div className="mt-5 flex flex-col items-center gap-2 text-sm">
            {mode === "connexion" && (
              <>
                <button type="button" className="underline" onClick={() => changer("inscription")}>
                  Pas encore de compte ? Créer un compte
                </button>
                <button
                  type="button"
                  className="text-muted-foreground underline"
                  onClick={() => changer("oubli")}
                >
                  Mot de passe oublié ?
                </button>
              </>
            )}
            {mode !== "connexion" && (
              <button type="button" className="underline" onClick={() => changer("connexion")}>
                J'ai déjà un compte : me connecter
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
