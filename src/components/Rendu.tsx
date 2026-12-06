"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FORMES, lignes, STYLE_DEFAUT, versASS, versSRT, versVTT, type Style } from "@/lib/soustitres";
import { exporterVideo, FONDS } from "@/lib/video";
import type { Resultat } from "@/lib/voix";

const COULEURS = ["#FFD27A", "#FF5A1F", "#7CF2C8", "#8EC5FF", "#F7A8D8", "#FFFFFF"];
const DAMIER = "repeating-conic-gradient(#3a3a3a 0% 25%, #2a2a2a 0% 50%) 50% / 24px 24px";
const degrade = (i: number) => `linear-gradient(160deg,${FONDS[i].haut},${FONDS[i].bas})`;

function telecharger(nom: string, contenu: BlobPart, type: string) {
  const url = URL.createObjectURL(contenu instanceof Blob ? contenu : new Blob([contenu], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Rendu({ resultat, nomFichier }: { resultat: Resultat; nomFichier: string }) {
  const [style, setStyle] = useState<Style>(STYLE_DEFAUT);
  const [fond, setFond] = useState(0);
  const [avecFond, setAvecFond] = useState(true);
  const [temps, setTemps] = useState(0);
  const [export_, setExport] = useState<number | null>(null);
  const [erreur, setErreur] = useState("");
  const audio = useRef<HTMLAudioElement>(null);

  const mp3 = useMemo(() => Uint8Array.from(atob(resultat.audio), (c) => c.charCodeAt(0)), [resultat.audio]);
  useEffect(() => {
    const url = URL.createObjectURL(new Blob([mp3], { type: "audio/mpeg" }));
    if (audio.current) audio.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [mp3]);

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

  async function exporter() {
    setErreur("");
    setExport(0);
    try {
      const { blob, extension } = await exporterVideo({ mp3, lignes: ls, style, fond: avecFond ? FONDS[fond] : null, onProgres: setExport });
      telecharger(`${nomFichier}-${avecFond ? "avec-fond" : "sans-fond"}.${extension}`, blob, blob.type);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "L'export vidéo a échoué.");
    } finally {
      setExport(null);
    }
  }

  const position = { haut: "top-[14%]", milieu: "top-1/2 -translate-y-1/2", bas: "bottom-[16%]" }[style.position];
  const formeCss = {
    reels: "font-extrabold [text-shadow:0_0_6px_#000,0_3px_0_#000] [-webkit-text-stroke:1.5px_#141414] [paint-order:stroke]",
    karaoke: "font-bold [text-shadow:0_2px_8px_rgba(0,0,0,.8)]",
    classique: "font-semibold rounded-md bg-black/70 px-3 py-1.5 [box-decoration-break:clone]",
    minimal: "font-medium [text-shadow:0_1px_6px_rgba(0,0,0,.45)]",
  }[style.forme];

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
      {/* Aperçu 9:16 */}
      <div className="mx-auto w-full max-w-[300px]">
        <div className="relative aspect-[9/16] overflow-hidden rounded-[28px] border-[8px] border-encre shadow-2xl" style={{ background: avecFond ? degrade(fond) : DAMIER }}>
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

        {/* Vidéo sous-titrée */}
        <div className="rounded-2xl bg-papier p-5">
          <p className="etiquette">Vidéo sous-titrée · 1080×1920</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div className="flex gap-1 rounded-full bg-white p-1" role="radiogroup" aria-label="Fond de la vidéo">
              {[
                [true, "Avec fond"],
                [false, "Sans fond"],
              ].map(([v, nom]) => (
                <button key={String(v)} role="radio" aria-checked={avecFond === v} onClick={() => setAvecFond(v as boolean)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${avecFond === v ? "bg-encre text-papier" : "hover:bg-papier-2"}`}>
                  {nom}
                </button>
              ))}
            </div>
            {avecFond && (
              <div className="flex gap-2" role="radiogroup" aria-label="Couleur du fond">
                {FONDS.map((f, i) => (
                  <button key={f.nom} role="radio" aria-checked={fond === i} title={f.nom} aria-label={`Fond ${f.nom}`} onClick={() => setFond(i)} className={`size-8 rounded-full border-2 ${fond === i ? "border-signal" : "border-transparent"}`} style={{ background: degrade(i) }} />
                ))}
              </div>
            )}
          </div>
          <button className="bouton mt-4" onClick={exporter} disabled={export_ !== null}>
            {export_ !== null ? `Enregistrement… ${export_} %` : "Télécharger la vidéo"}
          </button>
          <p className="mt-2 text-xs text-gris">
            {avecFond
              ? "MP4 avec la voix et les sous-titres, prêt à publier."
              : "WebM à fond transparent, avec la voix : pose-le par-dessus ta propre vidéo dans ton logiciel de montage."}{" "}
            L&apos;enregistrement dure le temps de la voix : garde l&apos;onglet ouvert.
          </p>
          {erreur && <p className="mt-2 text-sm text-signal" role="alert">{erreur}</p>}
        </div>

        <div>
          <p className="etiquette">Fichiers séparés</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="bouton-contour" onClick={() => telecharger(`${nomFichier}.mp3`, mp3, "audio/mpeg")}>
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
            L&apos;ASS garde la forme, la couleur et la position choisies (CapCut, Premiere, DaVinci). SRT et VTT gardent le texte et le minutage.
          </p>
        </div>
      </div>
    </div>
  );
}
