"use client";

import { useState } from "react";

/** Lit « #F80 », « #FF8800 », « FF8800 », « rgb(255, 136, 0) » ou « 255, 136, 0 ». Renvoie « #FF8800 » ou null. */
export function lireCouleur(saisie: string): string | null {
  const s = saisie.trim().toLowerCase();
  const hex = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    return `#${h.toUpperCase()}`;
  }
  const rgb = s.match(/^(?:rgba?\()?\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*(?:[,/]\s*[\d.]+%?\s*)?\)?$/);
  if (rgb) {
    const v = rgb.slice(1, 4).map(Number);
    if (v.every((n) => n <= 255)) return `#${v.map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  }
  return null;
}

const versRgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

export default function ChoixCouleur({
  valeur,
  onChange,
  presets,
  nom,
}: {
  valeur: string;
  onChange: (hex: string) => void;
  presets: { couleur: string; titre?: string; fond?: string }[];
  nom: string;
}) {
  const [invalide, setInvalide] = useState(false);
  const perso = !presets.some((p) => p.couleur.toUpperCase() === valeur.toUpperCase());

  const appliquer = (texte: string) => {
    const c = lireCouleur(texte);
    setInvalide(!c);
    if (c) onChange(c);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={nom}>
        {presets.map((p) => {
          const actif = p.couleur.toUpperCase() === valeur.toUpperCase();
          return (
            <button
              key={p.couleur}
              role="radio"
              aria-checked={actif}
              aria-label={p.titre ?? p.couleur}
              title={p.titre ?? p.couleur}
              onClick={() => onChange(p.couleur.toUpperCase())}
              className={`size-8 rounded-full border-2 transition ${actif ? "border-signal ring-2 ring-signal/30" : "border-trait"}`}
              style={{ background: p.fond ?? p.couleur }}
            />
          );
        })}
        {/* Toutes les couleurs : la palette native du navigateur (avec saisie hex / RGB / HSL). */}
        <label
          title="Toutes les couleurs"
          className={`relative size-8 cursor-pointer overflow-hidden rounded-full border-2 ${perso ? "border-signal ring-2 ring-signal/30" : "border-trait"}`}
          style={{
            background: `${perso ? `radial-gradient(${valeur} 52%, transparent 54%), ` : ""}conic-gradient(red, yellow, lime, cyan, blue, magenta, red)`,
          }}
        >
          <input
            type="color"
            value={valeur}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            aria-label={`${nom} : toutes les couleurs`}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
      <input
        key={valeur}
        defaultValue={valeur}
        onBlur={(e) => appliquer(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && appliquer(e.currentTarget.value)}
        onChange={() => invalide && setInvalide(false)}
        spellCheck={false}
        aria-label={`${nom} en hexadécimal ou RGB`}
        aria-invalid={invalide}
        placeholder="#FF5A1F ou rgb(255, 90, 31)"
        className={`w-full max-w-[260px] rounded-lg border-[1.5px] bg-white px-3 py-1.5 font-mono text-sm outline-none transition focus:border-encre ${invalide ? "border-signal" : "border-trait"}`}
      />
      <span className={`font-mono text-[11px] ${invalide ? "text-signal" : "text-gris"}`}>
        {invalide ? "Format non reconnu : essaie #FF5A1F ou rgb(255, 90, 31)" : `${versRgb(valeur)}, appuie sur Entrée pour valider`}
      </span>
    </div>
  );
}
