"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FORMES, lignes, STYLE_DEFAUT, versASS, versSRT, versVTT, type Style } from "@/lib/soustitres";
import { exporterVideo, FONDS, mimeVideo, type Fond, type FormatVideo } from "@/lib/video";
import type { Resultat } from "@/lib/voix";
import { mp3VersWav } from "@/lib/wav";
import { CADRAGES, type Cadrage } from "@/lib/cadrages";
import ChoixCouleur from "./ChoixCouleur";

const COULEURS = ["#FFD27A", "#FF5A1F", "#7CF2C8", "#8EC5FF", "#F7A8D8", "#FFFFFF"];
const DAMIER = "repeating-conic-gradient(#3a3a3a 0% 25%, #2a2a2a 0% 50%) 50% / 24px 24px";
const degrade = (f: Fond) => `linear-gradient(160deg,${f.haut},${f.bas})`;

type Format = "mp3" | "wav" | "ass" | "srt" | "vtt" | "txt" | FormatVideo;
const FORMATS: { groupe: string; options: { id: Format; nom: string; aide: string }[] }[] = [
  {
    groupe: "Vidéo sous-titrée (avec la voix, au format choisi)",
    options: [
      { id: "mp4", nom: "Vidéo MP4", aide: "Le format le plus compatible : Instagram, TikTok, WhatsApp, CapCut. Toujours avec fond." },
      { id: "webm", nom: "Vidéo WebM", aide: "Un format plus léger. C'est le seul qui peut être transparent : choisis « Sans fond » pour mettre les sous-titres sur tes propres images." },
    ],
  },
  {
    groupe: "Voix off seule",
    options: [
      { id: "mp3", nom: "Audio MP3", aide: "Léger, lu partout." },
      { id: "wav", nom: "Audio WAV", aide: "Meilleure qualité pour le montage, mais fichier plus lourd." },
    ],
  },
  {
    groupe: "Sous-titres seuls",
    options: [
      { id: "ass", nom: "Sous-titres avec style (ASS)", aide: "Garde la forme, la couleur et la position choisies (CapCut, Premiere, DaVinci, VLC)." },
      { id: "srt", nom: "Sous-titres simples (SRT)", aide: "Le format le plus courant : le texte et le minutage, sans style." },
      { id: "vtt", nom: "Sous-titres pour le web (VTT)", aide: "Pour les lecteurs vidéo des sites web et YouTube." },
      { id: "txt", nom: "Texte seul (TXT)", aide: "Le texte, sans minutage." },
    ],
  },
];
const TOUTES = FORMATS.flatMap((g) => g.options);

function telecharger(nom: string, contenu: BlobPart, type: string) {
  const url = URL.createObjectURL(contenu instanceof Blob ? contenu : new Blob([contenu], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Rendu({ resultat, nomFichier, texte }: { resultat: Resultat; nomFichier: string; texte: string }) {
  const [style, setStyle] = useState<Style>(STYLE_DEFAUT);
  const [fond, setFond] = useState<Fond>(FONDS[0]);
  const [avecFond, setAvecFond] = useState(true);
  const [format, setFormat] = useState<Format>("mp4");
  const [cadrage, setCadrage] = useState<Cadrage>(CADRAGES[0]);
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

  const paysage = cadrage.l > cadrage.h;
  const video = format === "mp4" || format === "webm";
  const transparent = video && !avecFond;
  const choisirFormat = (f: Format) => {
    setFormat(f);
    if (f === "mp4") setAvecFond(true); // le MP4 ne sait pas être transparent
  };
  const choisirAvecFond = (v: boolean) => {
    setAvecFond(v);
    if (!v && format === "mp4") setFormat("webm");
  };
  const choisirFond = (hex: string) => setFond(FONDS.find((f) => f.bas === hex) ?? { nom: "Perso", haut: hex, bas: hex });

  async function telechargerFormat() {
    setErreur("");
    try {
      if (format === "mp3") return telecharger(`${nomFichier}.mp3`, mp3, "audio/mpeg");
      if (format === "wav") return telecharger(`${nomFichier}.wav`, await mp3VersWav(mp3), "audio/wav");
      if (format === "ass") return telecharger(`${nomFichier}.ass`, versASS(ls, style, cadrage), "text/plain");
      if (format === "srt") return telecharger(`${nomFichier}.srt`, versSRT(ls, style), "text/plain");
      if (format === "vtt") return telecharger(`${nomFichier}.vtt`, versVTT(ls, style), "text/vtt");
      if (format === "txt") return telecharger(`${nomFichier}.txt`, texte.trim() + "\n", "text/plain");
      setExport(0);
      const blob = await exporterVideo({ mp3, lignes: ls, style, fond: avecFond ? fond : null, format, cadrage, onProgres: setExport });
      telecharger(`${nomFichier}-${cadrage.id.replace(":", "x")}-${avecFond ? "avec-fond" : "sans-fond"}.${format}`, blob, blob.type);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Le téléchargement a échoué.");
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
    <div className={`grid gap-8 ${paysage ? "" : "lg:grid-cols-[300px_1fr]"}`}>
      {/* Aperçu au format choisi */}
      <div className={`mx-auto w-full ${paysage ? "max-w-[620px]" : cadrage.id === "9:16" ? "max-w-[300px]" : "max-w-[340px]"}`}>
        <div
          className="relative overflow-hidden rounded-[22px] border-[6px] border-encre shadow-2xl [container-type:inline-size]"
          style={{ aspectRatio: `${cadrage.l} / ${cadrage.h}`, background: transparent ? DAMIER : degrade(fond) }}
        >
          <div className={`absolute inset-x-[7%] ${position} text-center leading-tight text-white`} style={{ fontSize: `${((style.taille * cadrage.echelle) / cadrage.l) * 100}cqw` }}>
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
          <legend className="etiquette">Format de l&apos;image</legend>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CADRAGES.map((c) => {
              const actif = c.id === cadrage.id;
              const echelle = 26 / Math.max(c.l, c.h);
              return (
                <button key={c.id} onClick={() => setCadrage(c)} aria-pressed={actif} className={`flex flex-col gap-2 rounded-2xl border-[1.5px] p-3 text-left transition ${actif ? "border-encre bg-encre text-papier" : "border-trait hover:border-encre"}`}>
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" className={`inline-block rounded-[3px] border-2 ${actif ? "border-papier" : "border-encre"}`} style={{ width: c.l * echelle, height: c.h * echelle }} />
                    <span className="font-semibold">{c.id}</span>
                  </span>
                  <span className={`text-xs leading-snug ${actif ? "text-papier/75" : "text-gris"}`}>{c.reseaux}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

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
            <div className="mt-2">
              <ChoixCouleur nom="Couleur d'accent" valeur={style.couleur} onChange={(c) => maj("couleur", c)} presets={COULEURS.map((c) => ({ couleur: c }))} />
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

        {/* Téléchargement */}
        <div className="rounded-2xl bg-papier p-5">
          <label className="block">
            <span className="etiquette">Télécharger : choisis le format</span>
            <select value={format} onChange={(e) => choisirFormat(e.target.value as Format)} className="champ mt-2 bg-white">
              {FORMATS.map((g) => (
                <optgroup key={g.groupe} label={g.groupe}>
                  {g.options.map((o) => (
                    <option key={o.id} value={o.id} disabled={(o.id === "mp4" || o.id === "webm") && !mimeVideo(o.id, false)}>
                      {o.nom}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <p className="mt-2 text-xs text-gris">{TOUTES.find((o) => o.id === format)!.aide}</p>

          {video && (
            <div className="mt-4 flex flex-col gap-3">
              <div className="flex w-fit gap-1 rounded-full bg-white p-1" role="radiogroup" aria-label="Fond de la vidéo">
                {[
                  [true, "Avec fond"],
                  [false, "Sans fond (transparent)"],
                ].map(([v, nom]) => (
                  <button key={String(v)} role="radio" aria-checked={avecFond === v} onClick={() => choisirAvecFond(v as boolean)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${avecFond === v ? "bg-encre text-papier" : "hover:bg-papier-2"}`}>
                    {nom}
                  </button>
                ))}
              </div>
              {avecFond ? (
                <div>
                  <span className="etiquette mb-2">Couleur du fond</span>
                  <ChoixCouleur nom="Couleur du fond" valeur={fond.bas} onChange={choisirFond} presets={FONDS.map((f) => ({ couleur: f.bas, titre: f.nom, fond: degrade(f) }))} />
                </div>
              ) : (
                <p className="text-xs text-gris">Seuls les sous-titres sont visibles, le reste de l&apos;image est transparent (fichier WebM).</p>
              )}
            </div>
          )}

          <button className="bouton mt-4" onClick={telechargerFormat} disabled={export_ !== null}>
            {export_ !== null ? `Enregistrement de la vidéo… ${export_} %` : `Télécharger en .${format}`}
          </button>
          {video && export_ === null && <p className="mt-2 text-xs text-gris">La vidéo s&apos;enregistre pendant la durée de la voix : garde l&apos;onglet ouvert.</p>}
          {erreur && <p className="mt-2 text-sm text-signal" role="alert">{erreur}</p>}
        </div>
      </div>
    </div>
  );
}
