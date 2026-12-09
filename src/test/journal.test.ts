import { describe, expect, it } from "vitest";

import {
  FIELDS,
  buildChoiceValue,
  buildEntryValues,
  summarize,
  type Entry,
  type FieldState,
} from "@/lib/journal";

const blank = (patch: Partial<FieldState> = {}): FieldState => ({
  text: "",
  selected: [],
  qtys: {},
  libre: "",
  checked: false,
  ...patch,
});
const entry = (type: string, heure: string, valeur: string, detail = ""): Entry => ({
  id: `${type}-${heure}-${valeur}`,
  type,
  heure,
  valeur,
  detail,
  author_id: "u",
});

describe("cases à cocher", () => {
  it("le repas propose purée, biberon de lait et compote", () => {
    const opts = FIELDS.repas.find((f) => f.t === "multi")?.opts ?? [];
    expect(opts).toEqual(expect.arrayContaining(["Purée", "Biberon de lait", "Compote"]));
  });

  it("le change propose urine, selles, urine + selles et selles liquides", () => {
    const opts = FIELDS.change.find((f) => f.t === "chips")?.opts ?? [];
    expect(opts).toEqual(
      expect.arrayContaining(["Urine", "Selles", "Urine + selles", "Selles liquides"]),
    );
  });

  it("réunit les cases cochées, leurs quantités et le texte libre", () => {
    expect(
      buildChoiceValue(
        ["Biberon de lait", "Purée", "Compote"],
        ["Compote", "Biberon de lait"],
        { "Biberon de lait": "180 ml" },
        "fromage",
      ),
    ).toBe("Biberon de lait (180 ml), Compote, fromage");
  });

  it("refuse un repas sans aucune case cochée", () => {
    const res = buildEntryValues("repas", [blank({ text: "12:00" }), blank(), blank()]);
    expect(res.ok).toBe(false);
  });

  it("enregistre un change avec la case choisie", () => {
    const res = buildEntryValues("change", [
      blank({ text: "10:15" }),
      blank({ selected: ["Selles liquides"] }),
      blank({ text: "crème mise" }),
    ]);
    expect(res).toEqual({
      ok: true,
      values: { heure: "10:15", valeur: "Selles liquides", detail: "crème mise" },
    });
  });

  it("refuse une sieste qui finit avant de commencer", () => {
    const res = buildEntryValues("sieste", [blank({ text: "14:00" }), blank({ text: "13:00" })]);
    expect(res.ok).toBe(false);
  });
});

describe("résumé de la journée", () => {
  it("additionne le lait, le sommeil et repère la fièvre", () => {
    const s = summarize([
      entry("arrivee", "08:30", ""),
      entry("repas", "09:00", "Biberon de lait (180 ml)"),
      entry("repas", "12:00", "Purée, Biberon de lait (120 ml)"),
      entry("sieste", "13:00", "14:30"),
      entry("sieste", "16:00", ""),
      entry("change", "10:00", "Urine"),
      entry("temperature", "11:00", "38.4"),
      entry("ramener", "", "Couches, Doudou"),
      entry("ramener", "", "Couches"),
    ]);
    expect(s.arrivee).toBe("08:30");
    expect(s.ml).toBe(300);
    expect(s.nbRepas).toBe(2);
    expect(s.sommeilMin).toBe(90);
    expect(s.enSieste).toBe(true);
    expect(s.nbChanges).toBe(1);
    expect(s.tmax).toBe(38.4);
    expect(s.ramener).toEqual(["Couches", "Doudou"]);
  });
});
