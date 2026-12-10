import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import logo from "@/assets/logo-au-reve-d-enfant.webp.asset.json";
import { Fanions } from "@/components/journal/Fanions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mon Petit Journal — transmissions assistante maternelle et parents" },
      {
        name: "description",
        content:
          "Repas, siestes, changes, humeur : l'assistante maternelle note la journée en quelques cases à cocher, les parents la lisent en privé.",
      },
      { property: "og:title", content: "Mon Petit Journal" },
      {
        property: "og:description",
        content:
          "Le journal de transmission entre l'assistante maternelle et les parents, privé pour chaque enfant.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const ATOUTS = [
  {
    ico: "☑️",
    titre: "Des cases à cocher",
    texte: "Purée, biberon, compote, urine, selles… la journée se note en deux gestes.",
  },
  {
    ico: "🔒",
    titre: "Privé pour chaque famille",
    texte: "Seuls les parents invités par l'assistante voient le journal de leur enfant.",
  },
  {
    ico: "💌",
    titre: "Un mot dans les deux sens",
    texte: "Les parents préviennent le matin, l'assistante raconte la journée.",
  },
];

function Index() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Fanions />
      <main className="mx-auto max-w-xl px-4 pt-10 pb-16 text-center">
        <img
          src={logo.url}
          alt="Au rêve d'enfant"
          width={720}
          height={491}
          fetchPriority="high"
          className="mx-auto h-auto w-full max-w-xs"
        />
        <h1 className="mt-5 text-4xl font-extrabold text-titre">Mon Petit Journal</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Les transmissions du jour entre l'assistante maternelle et les parents, simples et
          privées.
        </p>

        <div className="mt-8 grid gap-2 sm:grid-cols-2">
          {signedIn ? (
            <Link
              to="/enfants"
              className="rounded-2xl bg-primary px-5 py-4 text-lg font-bold text-primary-foreground sm:col-span-2"
            >
              Ouvrir mon journal
            </Link>
          ) : (
            <>
              <Link
                to="/auth"
                className="rounded-2xl bg-primary px-5 py-4 text-lg font-bold text-primary-foreground"
              >
                Se connecter
              </Link>
              <Link
                to="/auth"
                search={{ mode: "inscription" }}
                className="rounded-2xl border bg-card px-5 py-4 text-lg font-bold text-foreground"
              >
                Créer un compte
              </Link>
            </>
          )}
        </div>

        <ul className="mt-10 grid gap-3 text-left">
          {ATOUTS.map((a) => (
            <li key={a.titre} className="flex gap-3 rounded-2xl border bg-card p-4">
              <span className="text-2xl" aria-hidden="true">
                {a.ico}
              </span>
              <div className="min-w-0">
                <h2 className="font-bold">{a.titre}</h2>
                <p className="text-muted-foreground">{a.texte}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
