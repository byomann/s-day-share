// Journal rules shared by the screens and the tests: note kinds, form fields and day summary.

export const ENTRY_TYPES = [
  "arrivee",
  "depart",
  "repas",
  "sieste",
  "change",
  "humeur",
  "activite",
  "temperature",
  "soin",
  "observation",
  "ramener",
  "mot",
] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

export function isEntryType(v: string): v is EntryType {
  return (ENTRY_TYPES as readonly string[]).includes(v);
}

export interface Entry {
  id: string;
  type: string;
  heure: string;
  valeur: string;
  detail: string;
  author_id: string;
}

export const TYPES: Record<EntryType, { ico: string; lbl: string; court: string; color: string }> =
  {
    arrivee: { ico: "🚪", lbl: "Arrivée", court: "Arrivée", color: "vert" },
    depart: { ico: "👋", lbl: "Départ", court: "Départ", color: "vert" },
    repas: { ico: "🍼", lbl: "Repas", court: "Repas", color: "orange" },
    sieste: { ico: "😴", lbl: "Sieste", court: "Sieste", color: "bleu" },
    change: { ico: "🧷", lbl: "Change", court: "Change", color: "jaune" },
    humeur: { ico: "🙂", lbl: "Humeur", court: "Humeur", color: "rose" },
    activite: { ico: "🎨", lbl: "Activité", court: "Activité", color: "violet" },
    temperature: { ico: "🌡️", lbl: "Température", court: "Température", color: "alerte" },
    soin: { ico: "💊", lbl: "Soin / médicament", court: "Soin", color: "alerte" },
    observation: { ico: "📝", lbl: "Observation", court: "Observation", color: "violet" },
    ramener: { ico: "🎒", lbl: "À ramener", court: "À ramener", color: "jaune" },
    mot: { ico: "💌", lbl: "Mot des parents", court: "Mot", color: "bleu" },
  };

export const TEAM_BUTTONS: EntryType[] = [
  "arrivee",
  "repas",
  "sieste",
  "change",
  "humeur",
  "activite",
  "temperature",
  "soin",
  "observation",
  "ramener",
  "depart",
];

export type FieldKey = "heure" | "valeur" | "detail";
export interface Field {
  k: FieldKey;
  /** chips = one box to tick, multi = several boxes. */
  t: "time" | "text" | "textarea" | "number" | "chips" | "multi" | "check";
  l: string;
  ph?: string;
  opts?: string[];
  /** Adds a free "Autre…" text next to the boxes. */
  libre?: boolean;
  req?: boolean;
  /** Adds a quantity text for each ticked box. */
  qte?: boolean;
  /** Time field that starts empty instead of "now". */
  vide?: boolean;
  /** Value stored when a check field is ticked. */
  val?: string;
}

const H: Field = { k: "heure", t: "time", l: "Heure" };

export const FIELDS: Record<EntryType, Field[]> = {
  arrivee: [H],
  depart: [H],
  repas: [
    H,
    {
      k: "valeur",
      t: "multi",
      l: "Quoi ? (plusieurs choix possibles, avec la quantité de chacun)",
      opts: [
        "Biberon de lait",
        "Purée",
        "Compote",
        "Yaourt",
        "Laitage",
        "Petit pot",
        "Fruit",
        "Goûter",
        "Eau",
      ],
      libre: true,
      req: true,
      qte: true,
    },
    { k: "detail", t: "text", l: "Remarque", ph: "ex : a tout mangé, a laissé la compote" },
  ],
  sieste: [
    { k: "heure", t: "time", l: "Début" },
    { k: "valeur", t: "time", l: "Fin (laisser vide si la sieste continue)", vide: true },
  ],
  change: [
    H,
    {
      k: "valeur",
      t: "chips",
      l: "Type",
      opts: ["Urine", "Selles", "Urine + selles", "Selles liquides", "Couche sèche"],
      req: true,
    },
    { k: "detail", t: "text", l: "Remarque", ph: "ex : rougeurs, crème mise" },
  ],
  humeur: [
    H,
    {
      k: "valeur",
      t: "chips",
      l: "Humeur",
      opts: ["😊 Content(e)", "😐 Bof", "😣 Grognon", "🥱 Fatigué(e)"],
      req: true,
    },
    { k: "detail", t: "text", l: "Précision", ph: "ex : beaucoup de pleurs le matin" },
  ],
  activite: [
    H,
    {
      k: "valeur",
      t: "textarea",
      l: "Activité",
      ph: "ex : peinture, balade, jeux dans le jardin",
      req: true,
    },
  ],
  temperature: [
    H,
    { k: "valeur", t: "number", l: "Température (°C)", ph: "38.4", req: true },
    {
      k: "detail",
      t: "text",
      l: "Ce qui a été fait",
      ph: "ex : Doliprane à 9 h 20, parents appelés",
    },
  ],
  soin: [
    H,
    {
      k: "valeur",
      t: "text",
      l: "Soin ou médicament",
      ph: "ex : Doliprane, lavage de nez",
      req: true,
    },
    { k: "detail", t: "text", l: "Dose / précision" },
  ],
  observation: [
    H,
    { k: "valeur", t: "textarea", l: "Observation", req: true },
    { k: "detail", t: "check", l: "Important : prévenir les parents", val: "important" },
  ],
  ramener: [
    {
      k: "valeur",
      t: "multi",
      l: "Que faut-il ramener ?",
      opts: ["Lait en poudre", "Couches", "Crème", "Lingettes", "Rechanges", "Doudou", "Tétine"],
      libre: true,
      req: true,
    },
  ],
  mot: [
    H,
    {
      k: "valeur",
      t: "textarea",
      l: "Message pour l'assistante maternelle",
      ph: "ex : mauvaise nuit, Doliprane donné à 7 h, papa vient la chercher",
      req: true,
    },
  ],
};

export function p2(n: number): string {
  return String(n).padStart(2, "0");
}
function ymd(d: Date): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}
export function today(): string {
  return ymd(new Date());
}
export function nowHM(): string {
  const d = new Date();
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
export function isDay(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
}
function parseDay(day: string): Date {
  const [y = 1970, m = 1, d = 1] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function shiftDay(day: string, n: number): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return ymd(d);
}
export function prettyDay(day: string): string {
  const s = parseDay(day).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function minutes(h: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(h)) return null;
  const [a = 0, b = 0] = h.split(":").map(Number);
  return a * 60 + b;
}
export function duree(m: number | null): string {
  if (m == null || m < 0) return "";
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? `${h} h${r ? ` ${p2(r)}` : ""}` : `${r} min`;
}
export function parseTemp(v: string): number | null {
  const x = parseFloat(v.replace(",", "."));
  return Number.isNaN(x) ? null : x;
}
export function fmtTemp(v: string | number): string {
  return String(v).replace(".", ",");
}
/** "d'Éléonore", "de Léo". */
export function de(prenom: string): string {
  return /^[aeiouyhàâäéèêëîïôöùûü]/i.test(prenom.trim()) ? `d'${prenom}` : `de ${prenom}`;
}

/** Ticked boxes, in the order of the list, each with its quantity, then the free text. */
export function buildChoiceValue(
  opts: string[],
  selected: string[],
  qtys: Record<string, string>,
  libre: string,
): string {
  const pris = opts
    .filter((o) => selected.includes(o))
    .map((o) => {
      const q = (qtys[o] ?? "").trim();
      return q ? `${o} (${q})` : o;
    });
  if (libre.trim()) pris.push(libre.trim());
  return pris.join(", ");
}

export interface FieldState {
  text: string;
  selected: string[];
  qtys: Record<string, string>;
  libre: string;
  checked: boolean;
}
export type EntryValues = Record<FieldKey, string>;

/** Turns the filled form into what gets saved, or says what is missing. */
export function buildEntryValues(
  type: EntryType,
  state: FieldState[],
  now: string = nowHM(),
): { ok: true; values: EntryValues } | { ok: false; error: string } {
  const values: EntryValues = { heure: "", valeur: "", detail: "" };
  const fields = FIELDS[type];
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    const s = state[i];
    if (!f || !s) continue;
    let v: string;
    if (f.t === "chips" || f.t === "multi") {
      v = buildChoiceValue(f.opts ?? [], s.selected, s.qtys, f.libre ? s.libre : "");
    } else if (f.t === "check") {
      v = s.checked ? (f.val ?? "oui") : "";
    } else {
      v = s.text.trim();
    }
    if (f.req && !v) return { ok: false, error: `Merci de remplir : ${f.l}` };
    values[f.k] = v;
  }
  if (type === "sieste" && values.valeur) {
    const a = minutes(values.heure);
    const b = minutes(values.valeur);
    if (a == null || b == null || b <= a) {
      return { ok: false, error: "La fin doit être après le début." };
    }
  }
  if (type === "temperature") {
    const t = parseTemp(values.valeur);
    if (t == null || t < 34 || t > 43) {
      return { ok: false, error: "La température doit être entre 34 et 43 °C." };
    }
    values.valeur = String(t);
  }
  if (!values.heure && type !== "ramener") values.heure = now;
  return { ok: true, values };
}

export interface Summary {
  arrivee: string | null;
  depart: string | null;
  nbRepas: number;
  ml: number;
  sommeilMin: number;
  enSieste: boolean;
  nbChanges: number;
  tmax: number | null;
  humeur: string | null;
  ramener: string[];
  importants: Entry[];
  mots: Entry[];
}

export function summarize(entries: Entry[]): Summary {
  const g = (t: EntryType) => entries.filter((e) => e.type === t);
  const repas = g("repas");
  const siestes = g("sieste");
  const temps = g("temperature")
    .map((e) => parseTemp(e.valeur))
    .filter((x): x is number => x != null);
  return {
    arrivee: g("arrivee")[0]?.heure ?? null,
    depart: g("depart").at(-1)?.heure ?? null,
    nbRepas: repas.length,
    ml: repas.reduce(
      (s, e) =>
        s +
        [...`${e.detail} ${e.valeur}`.matchAll(/(\d+)\s*ml/gi)].reduce(
          (t, m) => t + Number(m[1] ?? 0),
          0,
        ),
      0,
    ),
    sommeilMin: siestes.reduce((s, e) => {
      const a = minutes(e.heure);
      const b = minutes(e.valeur);
      return s + (a != null && b != null && b > a ? b - a : 0);
    }, 0),
    enSieste: siestes.some((e) => !e.valeur),
    nbChanges: g("change").length,
    tmax: temps.length ? Math.max(...temps) : null,
    humeur: g("humeur").at(-1)?.valeur ?? null,
    ramener: [
      ...new Set(
        g("ramener").flatMap((e) =>
          e.valeur
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ),
    ],
    importants: g("observation").filter((e) => e.detail === "important"),
    mots: g("mot"),
  };
}
