const COULEURS = ["rose", "orange", "jaune", "vert", "bleu", "violet"];

/** The little row of party flags at the top of every screen. */
export function Fanions() {
  return (
    <div className="flex justify-center gap-1 pt-1.5" aria-hidden="true">
      {[...COULEURS, ...COULEURS].map((c, i) => (
        <i
          key={i}
          className="block h-[18px] w-4"
          style={{ background: `var(--${c})`, clipPath: "polygon(0 0,100% 0,50% 100%)" }}
        />
      ))}
    </div>
  );
}
