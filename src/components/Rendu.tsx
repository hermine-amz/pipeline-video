"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FORMES, lignes, STYLE_DEFAUT, versASS, versSRT, versVTT, type Style } from "@/lib/soustitres";
import type { Resultat } from "@/lib/voix";

const COULEURS = ["#FFD27A", "#FF5A1F", "#7CF2C8", "#8EC5FF", "#F7A8D8", "#FFFFFF"];
const FONDS = [
  { nom: "Nuit", css: "linear-gradient(160deg,#2b2b2b,#0f0f0f)" },
  { nom: "Aube", css: "linear-gradient(160deg,#ffb88a,#e0603a)" },
  { nom: "Lagune", css: "linear-gradient(160deg,#4fb3a9,#1d4e5f)" },
  { nom: "Papier", css: "linear-gradient(160deg,#f4f1ea,#d8d0c0)" },
];

function telecharger(nom: string, contenu: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Rendu({ resultat, nomFichier }: { resultat: Resultat; nomFichier: string }) {
  const [style, setStyle] = useState<Style>(STYLE_DEFAUT);
  const [fond, setFond] = useState(0);
  const [temps, setTemps] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  
  useEffect(() => {
    const octets = Uint8Array.from(atob(resultat.audio), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([octets], { type: "audio/mpeg" }));
    if (audio.current) audio.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [resultat.audio]);

  const ls = useMemo(() => lignes(resultat, style.motsParLigne), [resultat, style.motsParLigne]);

  // Suivi précis de la lecture (timeupdate est trop lent pour surligner chaque mot).
  useEffect(() => {
    let id = 0;
    const boucle = () => {
      if (audio.current) setTemps(audio.current.currentTime);
      id = requestAnimationFrame(boucle);
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, []);

  const ligne = ls.find((l) => temps >= l.debut && temps < l.fin);
  const maj = (k: keyof Style, v: Style[keyof Style]) => setStyle((s) => ({ ...s, [k]: v }));
  const choisirForme = (id: Style["forme"]) => setStyle((s) => ({ ...s, ...FORMES.find((f) => f.id === id)!.defaut, forme: id }));

  const position = { haut: "top-[14%]", milieu: "top-1/2 -translate-y-1/2", bas: "bottom-[16%]" }[style.position];
  const formeCss = {
    reels: "font-extrabold [text-shadow:0_0_6px_#000,0_3px_0_#000] [-webkit-text-stroke:1.5px_#141414] [paint-order:stroke]",
    karaoke: "font-bold [text-shadow:0_2px_8px_rgba(0,0,0,.8)]",
    classique: "font-semibold rounded-md bg-black/70 px-3 py-1.5",
    minimal: "font-medium opacity-95",
  }[style.forme];

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
      {/* Aperçu 9:16 */}
      <div className="mx-auto w-full max-w-[300px]">
        <div className="relative aspect-[9/16] overflow-hidden rounded-[28px] border-[8px] border-encre shadow-2xl" style={{ background: FONDS[fond].css }}>
          <div className={`absolute inset-x-4 ${position} text-center leading-tight text-white`} style={{ fontSize: `${style.taille * 5.3}px` }}>
            {ligne && (
              <span className={`inline ${formeCss}`}>
                {ligne.mots.map((m, i) => {
                  const actif = temps >= m.debut && (ligne.mots[i + 1] ? temps < ligne.mots[i + 1].debut : true);
                  const dit = temps >= m.debut;
                  const couleur = style.forme === "reels" ? (actif ? style.couleur : undefined) : style.forme === "karaoke" ? (dit ? style.couleur : undefined) : undefined;
                  return (
                    <span key={i} style={{ color: couleur, transition: "color .08s" }}>
                      {style.majuscules ? m.mot.toUpperCase() : m.mot}
                      {i < ligne.mots.length - 1 ? " " : ""}
                    </span>
                  );
                })}
              </span>
            )}
          </div>
        </div>
        <audio ref={audio} controls className="mt-4 w-full" />
        <div className="mt-3 flex justify-center gap-2" role="radiogroup" aria-label="Fond de l'aperçu">
          {FONDS.map((f, i) => (
            <button key={f.nom} role="radio" aria-checked={fond === i} title={f.nom} onClick={() => setFond(i)} className={`size-7 rounded-full border-2 ${fond === i ? "border-signal" : "border-transparent"}`} style={{ background: f.css }} />
          ))}
        </div>
      </div>

      {/* Réglages */}
      <div className="flex flex-col gap-6">
        <fieldset>
          <legend className="etiquette">Forme des sous-titres</legend>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {FORMES.map((f) => (
              <button key={f.id} onClick={() => choisirForme(f.id)} aria-pressed={style.forme === f.id} className={`rounded-2xl border-[1.5px] p-3 text-left transition ${style.forme === f.id ? "border-encre bg-encre text-papier" : "border-trait hover:border-encre"}`}>
                <span className="block font-semibold">{f.nom}</span>
                <span className={`text-xs ${style.forme === f.id ? "text-papier/70" : "text-gris"}`}>{f.detail}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <fieldset>
            <legend className="etiquette">Position</legend>
            <div className="mt-2 flex gap-2">
              {(["haut", "milieu", "bas"] as const).map((p) => (
                <button key={p} onClick={() => maj("position", p)} aria-pressed={style.position === p} className={`pastille ${style.position === p ? "pastille-active" : ""}`}>
                  {p}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="etiquette">Couleur d&apos;accent</legend>
            <div className="mt-2 flex gap-2">
              {COULEURS.map((c) => (
                <button key={c} onClick={() => maj("couleur", c)} aria-label={`Couleur ${c}`} aria-pressed={style.couleur === c} className={`size-8 rounded-full border-2 ${style.couleur === c ? "border-encre" : "border-trait"}`} style={{ background: c }} />
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="etiquette">Mots par ligne : {style.motsParLigne}</span>
            <input type="range" min={1} max={10} value={style.motsParLigne} onChange={(e) => maj("motsParLigne", Number(e.target.value))} className="mt-2 w-full accent-signal" />
          </label>
          <label className="block">
            <span className="etiquette">Taille : {Math.round(style.taille * 10) / 10}</span>
            <input type="range" min={2.4} max={7} step={0.2} value={style.taille} onChange={(e) => maj("taille", Number(e.target.value))} className="mt-2 w-full accent-signal" />
          </label>
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={style.majuscules} onChange={(e) => maj("majuscules", e.target.checked)} className="size-4 accent-signal" />
            <span className="text-sm">Tout en majuscules</span>
          </label>
        </div>

        <div>
          <p className="etiquette">Télécharger</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="bouton" onClick={() => telecharger(`${nomFichier}.mp3`, Uint8Array.from(atob(resultat.audio), (c) => c.charCodeAt(0)), "audio/mpeg")}>
              Voix off · MP3
            </button>
            <button className="bouton-contour" onClick={() => telecharger(`${nomFichier}.ass`, versASS(ls, style), "text/plain")}>
              Sous-titres stylés · ASS
            </button>
            <button className="bouton-contour" onClick={() => telecharger(`${nomFichier}.srt`, versSRT(ls, style), "text/plain")}>
              SRT
            </button>
            <button className="bouton-contour" onClick={() => telecharger(`${nomFichier}.vtt`, versVTT(ls, style), "text/vtt")}>
              VTT
            </button>
          </div>
          <p className="mt-2 text-xs text-gris">
            L&apos;ASS garde la forme, la couleur et la position choisies (CapCut, Premiere, DaVinci, FFmpeg). SRT et VTT gardent le texte et le minutage.
          </p>
        </div>
      </div>
    </div>
  );
}
